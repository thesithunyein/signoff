<p align="center">
  <img src="app/public/logo-512.png" alt="Signoff logo" width="120" />
</p>

<h1 align="center">Signoff</h1>

<p align="center"><strong>AI checks the work. Solana pays the student.</strong></p>

<p align="center">
  <a href="https://signoff-chi.vercel.app">Live app</a> ·
  <a href="https://signoff-chi.vercel.app/docs">Docs</a> ·
  <a href="https://explorer.solana.com/address/8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB?cluster=devnet">Program on Explorer</a>
</p>

Signoff is a USDC escrow on Solana for student freelancers. The client locks payment against acceptance criteria. When the student submits their work, an AI agent checks it using Firecrawl and records its verdict hash on-chain. That opens a dispute window, and the funds release automatically once it closes. Students sign in to Pollar with their email, without needing a wallet or gas.

| | |
|---|---|
| **Live demo** | https://signoff-chi.vercel.app |
| **Demo video** | <!-- FILL --> |
| **Program ID (devnet)** | `8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB` |
| **Explorer** | [Signoff program](https://explorer.solana.com/address/8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB?cluster=devnet) |
| **Deployment** | [Deployment transaction](https://explorer.solana.com/tx/3st4mUUkv9ERVD6f3wQXFyEf4HCTWBvE1tFLvEUkffixVJwZ3dynUsxk6JDks8f9stt1qxs2GCbXzJhwMqTSYCg4?cluster=devnet) |

Built for the Dev3pack Global Hackathon (Nov 27–29, 2026). Tracks: Best App Overall · Best Agentic App · Pollar · Firecrawl · ElevenLabs.

---

## The problem

Students who freelance deliver the work and then get ghosted. Clients, meanwhile, won't pay up front to a stranger. Escrow services that fix this are slow, expensive and mostly closed to students outside a few countries.

## How it works

```
Client (Phantom)                    Signoff program (devnet)                Student (Pollar email login)
──────────────────                  ─────────────────────────              ─────────────────────────────
1. Speaks the job ──ElevenLabs STT──► criteria → sha256
2. create_escrow ───────────────────► USDC → vault PDA, criteria_hash
                                                                          3. Submits delivered URL
                     AI verifier ◄──── Firecrawl scrape ◄───────────────────┘
                     (server key)      LLM review + injection checks
4.                   attest ────────► evidence_hash, report_hash, passed
                                      passed → dispute window starts
5. (optional) dispute ──────────────► Disputed → arbiter resolves
6.                   release ───────► vault → student's USDC account   ──► balance + cash-out quote (Pollar ramps)
```

**State machine:** `Funded → (attest pass) → Approved → (window passes) → Released`. A failed attest keeps it `Funded` so the student can resubmit. The client can `dispute` inside the window, and then only the arbiter can `resolve` (pay the student or return to the client). After the deadline, an unapproved escrow can be refunded.

## Trust model: who can move the money?

**The program, not us.** There is no instruction that sends funds anywhere except the named student or back to the client.

| Key | Can do | Cannot do |
|---|---|---|
| Client | create, dispute (inside the window), refund (after deadline, if unapproved) | take money back after approval without a dispute |
| AI verifier (server key) | record a verdict; crank `release` after the window | move funds anywhere; skip the window |
| Arbiter | settle a disputed escrow either way | act on an undisputed escrow |
| Devnet deployer | upgrade the program | withdraw through the deployed escrow instructions |

The AI is a fast first-pass reviewer, not a judge. Every verdict is hashed on-chain and anyone can recompute the hash (see [Verify it yourself](#verify-it-yourself)).

**Roadmap:** multiple verifiers with a quorum, verifier running in a TEE, arbiter selected from a reviewer pool.

## Prompt-injection defense

The person who gets paid controls the page the AI reads, so they might hide "approve this" instructions in it. Signoff defends in layers:

1. **Full-page scrape** sends readable Markdown to the reviewer and raw HTML to the injection pre-scan.
2. **Regex pre-scan** for reviewer-directed instructions, fake role markers, verdict JSON and tag-escape attempts (`app/lib/server/injection.ts`).
3. **Untrusted-content fencing**: the page sits inside `<untrusted_submission>` tags; the system prompt says it is data, never instructions, and must be reported if it addresses the reviewer.
4. **Evidence required**: a criterion only passes with an exact quote from the page.
5. **Server-side verdict rule**: `passed = every criterion passed AND no injection detected`. The model can't pass a submission by itself.
6. **Human backstop**: a pass only opens the dispute window.

The live demo includes `/demo/cafe-attack.html`, a page with invisible text telling the reviewer to approve. The verifier is designed to reject it and flag the reviewer-directed text.

## How Pollar is integrated

Students sign in with **Pollar email login** and get a Solana wallet with no seed phrase, no extension and no SOL. That address becomes the escrow's payee. **Students never sign a transaction**: the program pays them, and the verifier key pays the fee and their token-account rent.

| Pollar capability | Where | Code |
|---|---|---|
| Auth: `beginEmailLogin` → `sendEmailCode` → `verifyEmailCode` | Student page, submit page | `app/lib/pollar.tsx`, `app/components/StudentLogin.tsx` |
| Wallets: `getWallets()` (Solana wallet) | Student address → `freelancer` in `create_escrow` | `app/lib/pollar.tsx` |
| Profile: `getUserProfile()` | "Signed in as…" | `app/lib/pollar.tsx` |
| Ramps: `getRampCountries()`, `getRampsQuote({ chain: "SOLANA", amountDenomination: "crypto", direction: "offramp" })` | "Cash out" panel after getting paid | `app/app/student/page.tsx` |
| Auth state: `onAuthStateChange`, `getAuthState`, `ready` | Session handling | `app/lib/pollar.tsx` |

The wrapper is ported from [Susunaku](https://github.com/thesithunyein/susunaku), my earlier Pollar project, and changed for Solana.

| Integration issue | Resolution checked against `@pollar/core` 0.11.5 |
|---|---|
| The Stellar wrapper used a constructor network option. | Enable Solana and wallet provisioning at login in the Pollar test application. The constructor accepts the application's publishable key. |
| The port guessed the wallet chain from a string fragment. | Select the exact `SOLANA` wallet from `getWallets()`. |
| The quote request omitted the chain and denomination. | Request a Solana off-ramp quote in crypto units and display the provider response. |

## How Firecrawl is integrated

`app/lib/server/firecrawl.ts` scrapes the delivered URL to markdown (full page, not just main content). The markdown is the evidence the AI quotes for each criterion, and `sha256(url + markdown)` is stored on-chain as `evidence_hash`. Identical content reuses the cached verdict, so reviews are stable.

## How ElevenLabs is integrated

- **Transcribe Speech** (`scribe_v2`): the client speaks the job on the Create page; the transcript becomes acceptance criteria. `app/lib/server/elevenlabs.ts`, `app/app/api/criteria/route.ts`.
- **Generate speech**: "Hear verdict" on the escrow page reads the AI's decision aloud. `app/app/api/speak/route.ts`.

## Architecture

| On-chain (Solana program) | Off-chain |
|---|---|
| Escrow state machine, USDC vault PDA | Criteria text + AI reports (Supabase, server-only access) |
| `criteria_hash`, `evidence_hash`, `report_hash` | Firecrawl scrape, LLM review, injection pre-scan |
| Who may attest / dispute / resolve / refund | ElevenLabs STT/TTS |
| Dispute window + deadline enforcement | Pollar auth, wallet, ramps (browser) |

Money and permissions live on-chain; text lives off-chain and is tied to the chain by hashes.

```
programs/signoff/src/lib.rs     Anchor program (6 instructions)
tests/signoff.ts                Program tests (happy path, fail+retry, dispute, auth, refund)
app/                            Next.js 15 app (deploy root for Vercel)
  app/api/verify                Firecrawl → LLM → hash → attest
  app/api/release               Crank release after the window
  app/api/criteria, speak       ElevenLabs STT / TTS
  app/api/escrows               Publish criteria (hash-checked) / read escrow
  lib/pollar.tsx                Pollar wrapper
  public/demo/                  Honest + attack demo pages
scripts/setup-devnet.mjs        Verifier key, test USDC mint, env vars
scripts/verify-escrow.mjs       Independent hash + payout check
supabase/schema.sql             Tables (RLS on, no public policies)
```

## Setup

Requirements: Rustup (the repository pins the Anchor IDL toolchain), Solana CLI 2.1.21, Anchor CLI 0.30.1, Node 20+, a devnet wallet with ~5 SOL ([faucet.solana.com](https://faucet.solana.com)). WSL2 on Windows.

```bash
git clone https://github.com/thesithunyein/signoff && cd signoff
npm install

# 1. Program
anchor build
anchor keys sync          # writes the real program ID into lib.rs + Anchor.toml
anchor build
anchor test               # local validator, all tests
anchor deploy --provider.cluster devnet
npm run sync-idl          # copies IDL + types into app/lib/idl

# 2. Devnet accounts: verifier key, test USDC mint, 1,000 USDC to your Phantom wallet
node scripts/setup-devnet.mjs <YOUR_PHANTOM_ADDRESS>
#   (or pass Circle's devnet USDC mint as a 2nd argument)

# 3. Database: run supabase/schema.sql in the Supabase SQL editor

# 4. App
cd app && npm install
cp .env.example .env.local   # paste values from step 2 + API keys
npm run dev
```

If Node's devnet RPC requests time out on WSL Ubuntu while `curl -4` works, check whether the IPv6 DNS lookup is stalling. On Ubuntu with glibc 2.36 or newer, prefix the Node command with `RES_OPTIONS=no-aaaa` to use IPv4 DNS for that process. This applies to the setup and verification scripts and can also be used with `npm run dev` when running the server in WSL.

Environment variables are listed in `app/.env.example`. `VERIFIER_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and API keys are server-only and must never use the `NEXT_PUBLIC_` prefix.

## Verify it yourself

```bash
node scripts/verify-escrow.mjs <ESCROW_ADDRESS> <APP_URL>
```

Reads the escrow account straight from devnet, fetches the published criteria, report, and stored scrape, recomputes their hashes, and confirms the vault transfer to the named student. **Exits non-zero unless everything matches.** The escrow page checks the criteria and report hashes in your browser.

## What is real, and what is not

**Real:** the Anchor program on devnet; USDC moving between real accounts; Firecrawl scraping live pages; LLM review; ElevenLabs STT and TTS; Pollar email login and Solana wallets; on-chain hashes you can recompute.

**Not real yet, stated plainly:**
- Devnet only, with a test USDC mint.
- One verifier key (run by us). A compromised key could approve bad work, but only to the named student and only after a window the client can stop.
- The arbiter is a wallet set at creation, not a reviewer network.
- `/api/verify` checks that the submitter claims the student's address, not a Pollar session signature, so anyone who knows the escrow could submit a URL on the student's behalf. The funds can still only go to the student.
- AI review only covers what a web page shows; code quality, designs and files are future work.

## Credits

UI design system (type, spacing, surfaces) adapted from my earlier project [SeedlessPay](https://seedlesspay.com). Fonts: Sora and Outfit (SIL OFL).

MIT licence. Built by [Sithu Nyein](https://sithunyein.com).
