# Signoff — escrow where AI checks the work and code holds the money

**Live:** <!-- FILL --> · **Code:** https://github.com/thesithunyein/signoff · **Video (1:30):** <!-- FILL -->
**Built on:** Solana (Anchor program, devnet) · Pollar (`@pollar/core`) · Firecrawl · ElevenLabs · Supabase
**Program ID (devnet):** [`8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB`](https://explorer.solana.com/address/8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB?cluster=devnet)
**Deployment:** [Deployment transaction](https://explorer.solana.com/tx/3st4mUUkv9ERVD6f3wQXFyEf4HCTWBvE1tFLvEUkffixVJwZ3dynUsxk6JDks8f9stt1qxs2GCbXzJhwMqTSYCg4?cluster=devnet)
**Verified payout:** <!-- FILL: release tx link + `npm run verify:escrow` output -->

---

## The four questions

**1 · Who has the problem?**
Students who freelance (web pages, design, small dev jobs) for clients they've never met, often across borders.

**2 · What is the problem?**
Somebody has to go first. If the student delivers first, they get ghosted. If the client pays first, they risk paying for nothing. Escrow services exist, but they're slow, take a big cut, and most students can't use them.

**3 · What did you build?**
A USDC escrow on Solana. The client locks payment against acceptance criteria (spoken, then hashed on-chain). The student signs in with email through Pollar and gets a wallet with no seed phrase or gas, then submits a link to their work. An AI agent scrapes it with Firecrawl, checks every criterion with a quoted piece of evidence, and records the verdict hash on-chain. A pass opens a dispute window; if the client doesn't object, the program pays the student.

**4 · Why is it meaningfully better?**
- **The program holds the money, not us.** No instruction sends funds anywhere except the named student or back to the client.
- **The AI can't pay anyone by itself.** A pass only starts a window the client can stop.
- **Every verdict is auditable.** Criteria, evidence and report are hashed on-chain; anyone can recompute them.
- **Manipulation fails.** Hidden "approve this" text in a submission is detected and the submission is rejected.

---

## Against the judging criteria

### 1 · Working end-to-end payment flow
<!-- FILL with real values from your devnet run -->
```
escrow       <address>
create       <sig>   client → vault   25.000000 USDC
attest       <sig>   passed=true      report_hash <hex>
release      <sig>   vault → student  25.000000 USDC
student ATA  0.000000 → 25.000000
```
`npm run verify:escrow -- <escrow> <app_url>` exits 0 only if the criteria hash, report hash and evidence hash match the chain and the student received the funds.

### 2 · SDK integration quality
Pollar: email OTP auth, Solana wallet from `getWallets()`, profile, ramp corridors and live off-ramp quotes. See README → "How Pollar is integrated".
See the README integration table for the installed SDK's network configuration, wallet selection, and Solana quote parameters.

### 3 · Proof of real usage
<!-- FILL: a second real person, their own email login, paid once. Escrow + tx links. -->

### 4 · Project clarity
One sentence: **AI checks the work. Solana pays the student.**

---

## What is real, and what is not
See README → "What is real, and what is not".

## Next, in order
1. Bind submissions to a signed Pollar session, not just the student's address.
2. Several independent verifiers with a quorum.
3. Mainnet with Circle USDC.
4. Reviews beyond web pages: GitHub repos, Figma files, documents.
