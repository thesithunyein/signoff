import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createMint,
  getAccount,
  getAssociatedTokenAddressSync,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { assert } from "chai";
import { Signoff } from "../target/types/signoff";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const hash = (n: number) => Array.from({ length: 32 }, (_, i) => (i + n) % 256);
const AMOUNT = 25_000_000; // 25 USDC at 6 decimals

describe("signoff", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.Signoff as Program<Signoff>;
  const conn = provider.connection;

  const client = Keypair.generate();
  const freelancer = Keypair.generate();
  const verifier = Keypair.generate();
  const arbiter = Keypair.generate();
  const stranger = Keypair.generate();
  let mint: PublicKey;
  let clientToken: PublicKey;
  let nextId = 1;

  const airdrop = async (pk: PublicKey) => {
    const sig = await conn.requestAirdrop(pk, 5 * LAMPORTS_PER_SOL);
    await conn.confirmTransaction(sig, "confirmed");
  };

  const escrowPda = (id: BN) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), client.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)],
      program.programId
    )[0];

  const vaultOf = (escrow: PublicKey) => getAssociatedTokenAddressSync(mint, escrow, true);

  async function create(opts: { deadlineSecs?: number; windowSecs?: number } = {}) {
    const id = new BN(nextId++);
    const now = Math.floor(Date.now() / 1000);
    const escrow = escrowPda(id);
    await program.methods
      .createEscrow(
        id,
        new BN(AMOUNT),
        hash(1),
        new BN(now + (opts.deadlineSecs ?? 3600)),
        new BN(opts.windowSecs ?? 2)
      )
      .accountsPartial({
        client: client.publicKey,
        freelancer: freelancer.publicKey,
        verifier: verifier.publicKey,
        arbiter: arbiter.publicKey,
        mint,
        clientToken,
        escrow,
        vault: vaultOf(escrow),
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([client])
      .rpc();
    return escrow;
  }

  const attest = (escrow: PublicKey, passed: boolean, signer = verifier) =>
    program.methods
      .attest(hash(2), hash(3), passed)
      .accountsPartial({ verifier: signer.publicKey, escrow })
      .signers([signer])
      .rpc();

  const release = (escrow: PublicKey) =>
    program.methods
      .release()
      .accountsPartial({
        payer: stranger.publicKey,
        escrow,
        freelancer: freelancer.publicKey,
        client: client.publicKey,
        mint,
        vault: vaultOf(escrow),
        freelancerToken: getAssociatedTokenAddressSync(mint, freelancer.publicKey),
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([stranger])
      .rpc();

  const freelancerBalance = async () => {
    try {
      const acc = await getAccount(conn, getAssociatedTokenAddressSync(mint, freelancer.publicKey));
      return Number(acc.amount);
    } catch {
      return 0;
    }
  };

  const expectError = async (p: Promise<unknown>, code: string) => {
    try {
      await p;
    } catch (e: any) {
      const msg = String(e?.error?.errorCode?.code ?? e?.message ?? e);
      assert.include(msg, code);
      return;
    }
    assert.fail(`expected ${code}`);
  };

  before(async () => {
    await Promise.all([client, verifier, arbiter, stranger].map((k) => airdrop(k.publicKey)));
    mint = await createMint(conn, client, client.publicKey, null, 6);
    clientToken = (await getOrCreateAssociatedTokenAccount(conn, client, mint, client.publicKey)).address;
    await mintTo(conn, client, mint, clientToken, client, 1_000 * 1_000_000);
  });

  it("happy path: create → attest(pass) → window → release pays the freelancer", async () => {
    const before = await freelancerBalance();
    const escrow = await create();
    const vaultAcc = await getAccount(conn, vaultOf(escrow));
    assert.equal(Number(vaultAcc.amount), AMOUNT);

    await attest(escrow, true);
    let state = await program.account.escrow.fetch(escrow);
    assert.deepEqual(state.status, { approved: {} });
    assert.equal(state.attempts, 1);

    await sleep(3000);
    await release(escrow);
    state = await program.account.escrow.fetch(escrow);
    assert.deepEqual(state.status, { released: {} });
    assert.equal((await freelancerBalance()) - before, AMOUNT);
    assert.isNull(await conn.getAccountInfo(vaultOf(escrow)), "vault closed");
  });

  it("failed attest keeps it Funded; a later pass approves it", async () => {
    const escrow = await create();
    await attest(escrow, false);
    let state = await program.account.escrow.fetch(escrow);
    assert.deepEqual(state.status, { funded: {} });
    await attest(escrow, true);
    state = await program.account.escrow.fetch(escrow);
    assert.deepEqual(state.status, { approved: {} });
    assert.equal(state.attempts, 2);
  });

  it("client dispute blocks release; arbiter resolves", async () => {
    const before = await freelancerBalance();
    const escrow = await create({ windowSecs: 60 });
    await attest(escrow, true);
    await program.methods
      .dispute()
      .accountsPartial({ client: client.publicKey, escrow })
      .signers([client])
      .rpc();
    await expectError(release(escrow), "InvalidStatus");

    await program.methods
      .resolve(true)
      .accountsPartial({
        arbiter: arbiter.publicKey,
        escrow,
        freelancer: freelancer.publicKey,
        client: client.publicKey,
        mint,
        vault: vaultOf(escrow),
        freelancerToken: getAssociatedTokenAddressSync(mint, freelancer.publicKey),
        clientToken,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([arbiter])
      .rpc();
    const state = await program.account.escrow.fetch(escrow);
    assert.deepEqual(state.status, { released: {} });
    assert.equal((await freelancerBalance()) - before, AMOUNT);
  });

  it("release before the window ends fails", async () => {
    const escrow = await create({ windowSecs: 60 });
    await attest(escrow, true);
    await expectError(release(escrow), "WindowOpen");
  });

  it("attest by a non-verifier fails", async () => {
    const escrow = await create();
    await expectError(attest(escrow, true, stranger), "Unauthorized");
  });

  it("refund fails before the deadline and works after it", async () => {
    const escrow = await create({ deadlineSecs: 3 });
    const refund = () =>
      program.methods
        .refund()
        .accountsPartial({
          client: client.publicKey,
          escrow,
          mint,
          vault: vaultOf(escrow),
          clientToken,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([client])
        .rpc();
    await expectError(refund(), "DeadlineNotReached");
    await sleep(4500);
    const before = Number((await getAccount(conn, clientToken)).amount);
    await refund();
    const after = Number((await getAccount(conn, clientToken)).amount);
    assert.equal(after - before, AMOUNT);
    const state = await program.account.escrow.fetch(escrow);
    assert.deepEqual(state.status, { refunded: {} });
  });

  it("dispute after the window closes fails", async () => {
    const escrow = await create({ windowSecs: 1 });
    await attest(escrow, true);
    await sleep(2500);
    await expectError(
      program.methods
        .dispute()
        .accountsPartial({ client: client.publicKey, escrow })
        .signers([client])
        .rpc(),
      "WindowClosed"
    );
  });
});
