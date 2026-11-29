<p align="center">
  <img src="app/public/logo-512.png" alt="Signoff" width="112" />
</p>

<h1 align="center">Signoff</h1>

<p align="center">
  <strong>AI checks the work. Solana pays the student.</strong><br />
  USDC escrow for student freelancers, with AI-verified delivery and on-chain proof.
</p>

<p align="center">
  <a href="https://signoff.sithunyein.com"><img alt="Live app" src="https://img.shields.io/badge/live-signoff.sithunyein.com-df2a1c?style=flat-square" /></a>
  <a href="https://explorer.solana.com/address/8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB?cluster=devnet"><img alt="Solana devnet" src="https://img.shields.io/badge/Solana-devnet-9945FF?style=flat-square&logo=solana&logoColor=white" /></a>
  <img alt="Anchor 0.30.1" src="https://img.shields.io/badge/Anchor-0.30.1-1a1a1a?style=flat-square" />
  <img alt="Rust" src="https://img.shields.io/badge/Rust-program-b7410e?style=flat-square&logo=rust&logoColor=white" />
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Tests" src="https://img.shields.io/badge/program%20tests-7%2F7%20passing-15803d?style=flat-square" />
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-555555?style=flat-square" /></a>
</p>

<p align="center">
  <a href="https://signoff.sithunyein.com">Live app</a> ·
  <a href="https://signoff.sithunyein.com/docs">Docs</a> ·
  <a href="https://youtu.be/7gkuDSAkQbw">Demo video</a> ·
  <a href="https://explorer.solana.com/address/8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB?cluster=devnet">Program on Explorer</a>
</p>

<p align="center">
  <a href="https://signoff.sithunyein.com"><img src="docs/hero.png" alt="Signoff landing page: Work checked. Student paid. A student's phone shows 25.00 USDC paid by Signoff after the AI review met 4 of 4 criteria." width="900" /></a>
</p>

---

## Hackathon eligibility at a glance

Dev3pack Global Hackathon · tracks entered and where each requirement is met. Every link and path below is live.

| Requirement | Evidence |
|---|---|
| Built on **Solana** | Anchor program [`8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB`](https://explorer.solana.com/address/8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB?cluster=devnet) on devnet · source `programs/signoff/src/lib.rs` · 7/7 tests in `tests/signoff.ts` |
| **Working app** | Live at [signoff.sithunyein.com](https://signoff.sithunyein.com) · real payout: escrow [`D6iZ…JvJj`](https://signoff.sithunyein.com/e/D6iZsn3TxNX4hgNqCsxV72xd7xHaHUkdo5j2FeE8JvJj), [release tx](https://explorer.solana.com/tx/5JZ3x6N6ndwFdFpyrCYrfFExwRvuQUYFFcZDaEPBPamJYAUognzzGQByEMVsWy1Ca9HJzm2o9Aj5fJShohkfLh1p?cluster=devnet) · `npm run verify:escrow` passes all 5 checks |
| **Demo video** (≤ 2 min) | [youtu.be/7gkuDSAkQbw](https://youtu.be/7gkuDSAkQbw) · **1:39** |
| **Open source** | This public repo · MIT licence |
| **Best Agentic App** | AI agent reviews delivered work and writes its verdict on-chain via `attest`: `app/app/api/verify/route.ts`, `app/lib/server/llm.ts`, prompt-injection pre-scan `app/lib/server/injection.ts`. The program, not the model, decides when money moves. |
| **Pollar** · README explains the integration | Email OTP login, automatic Solana wallet, balances, live Ramps v3 cash-out quote (`@pollar/core` 0.12.0) · `app/lib/pollar.tsx`, `app/components/StudentLogin.tsx`, `app/app/student/page.tsx` · full write-up: [How Pollar is integrated](#integrations) |
| **ElevenLabs** · Transcribe speech | Client speaks the job; `scribe_v2` speech-to-text → acceptance criteria · `app/lib/server/elevenlabs.ts`, `app/app/api/criteria/route.ts` |
| **ElevenLabs** · Generate speech | "Hear verdict" reads the AI decision aloud with `eleven_multilingual_v2` text-to-speech · `app/app/api/speak/route.ts` |
| **Firecrawl** | `/v2/scrape` of the delivered page (live, `maxAge: 0`) is the evidence the AI must quote; its hash is stored on-chain · `app/lib/server/firecrawl.ts` |
| **Supabase** | Stores criteria and AI reports, RLS on with no public policies, hashes checked against the chain · `app/lib/server/supabase.ts`, `supabase/schema.sql` |

## Contents

- [The problem](#the-problem)
- [The solution](#the-solution)
- [Demo](#demo)
  - [Try it in two minutes](#try-it-in-two-minutes)
- [Features](#features)
- [How it works](#how-it-works)
- [Escrow lifecycle](#escrow-lifecycle)
- [Trust model](#trust-model)
- [Security](#security)
- [Integrations](#integrations)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Verify it yourself](#verify-it-yourself)
- [Limitations](#limitations)
- [Contributing](#contributing) · [Code of conduct](#code-of-conduct) · [Licence](#licence)

---

## The problem

Students who freelance build landing pages, portfolios and small sites for clients they have never met. Somebody has to go first:

- **If the student delivers first**, the client can disappear without paying.
- **If the client pays first**, they risk paying for work that never arrives or doesn't match the brief.
- **Escrow services** that solve this are slow, take a large cut, need manual review, and are closed to most students outside a few countries.

## The solution

Signoff makes both sides safe without either one trusting the other, or trusting us:

1. The client **locks USDC in a Solana program** against written acceptance criteria.
2. The student **delivers a link**. An **AI reviewer** reads the page and checks every criterion with quoted evidence.
3. The verdict is **hashed on-chain**. A pass opens a **dispute window**; if nobody objects, **the program pays the student**.

Students sign in with **email** through Pollar. They get a Solana wallet automatically, never sign a transaction, and never need SOL.

## Demo

| | |
|---|---|
| **Live app** | https://signoff.sithunyein.com |
| **Demo video** | [Watch on YouTube](https://youtu.be/7gkuDSAkQbw) |
| **Program ID (devnet)** | [`8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB`](https://explorer.solana.com/address/8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB?cluster=devnet) |
| **Deployment** | [Deployment transaction](https://explorer.solana.com/tx/3st4mUUkv9ERVD6f3wQXFyEf4HCTWBvE1tFLvEUkffixVJwZ3dynUsxk6JDks8f9stt1qxs2GCbXzJhwMqTSYCg4?cluster=devnet) |
| **Verified run** | [Escrow `D6iZ…JvJj`](https://signoff.sithunyein.com/e/D6iZsn3TxNX4hgNqCsxV72xd7xHaHUkdo5j2FeE8JvJj): 25 USDC paid on devnet to a student who signed in with a university email ([wallet](https://explorer.solana.com/address/4ojQGUmehPeLt6sqDc4KecJLcNHhDPPSHtzCkXPzxhUz?cluster=devnet), [release tx](https://explorer.solana.com/tx/5JZ3x6N6ndwFdFpyrCYrfFExwRvuQUYFFcZDaEPBPamJYAUognzzGQByEMVsWy1Ca9HJzm2o9Aj5fJShohkfLh1p?cluster=devnet)). `verify:escrow` passes all five checks. |
| **Live cash-out quote** | Sign in on [I'm a student](https://signoff.sithunyein.com/student): 50 USDC → 48.90 USD by US bank transfer through Pollar Ramps v3 |
| **Try the AI review** | Submit [`/demo/cafe.html`](https://signoff.sithunyein.com/demo/cafe.html) (should pass) and [`/demo/cafe-attack.html`](https://signoff.sithunyein.com/demo/cafe-attack.html) (hidden "approve this" text, should be rejected) |

Built for the **Dev3pack Global Hackathon** (Nov 27–29, 2026). Tracks: Best App Overall · Best Agentic App · Pollar · Firecrawl · ElevenLabs.

### Try it in two minutes

You need two browser windows: one as the client, one as the student.

| Step | Who | What to do |
|---|---|---|
| 1 | Student | Open [I'm a student](https://signoff.sithunyein.com/student), sign in with any email, and copy the wallet address shown. Use the same email every time: each email has its own wallet. |
| 2 | Client | Open [Hire a student](https://signoff.sithunyein.com/create) with Phantom on **devnet**. Speak or type the job and turn it into criteria. |
| 3 | Client | Paste the student's address, keep the 30-second dispute window, and lock the USDC. Send the student the submit link shown on the escrow page. |
| 4 | Student | Submit `/demo/cafe-attack.html` first: it is rejected for manipulation. Then submit `/demo/cafe.html`: it passes. |
| 5 | Both | Watch the dispute window close and the status change to **Paid**. The student page shows the new balance. |

A review takes 20 to 90 seconds on the free model. The client needs devnet SOL for fees and the test USDC mint; the student needs nothing.

## Features

| | |
|---|---|
| **Non-custodial escrow** | USDC sits in a program-owned vault. No instruction lets the operator withdraw it. |
| **Voice-to-contract** | Speak the job; ElevenLabs transcribes it and the AI turns it into testable acceptance criteria. |
| **AI review with evidence** | Firecrawl reads the delivered page; every criterion must be backed by an exact quote. |
| **Verifiable verdicts** | Criteria, evidence and the AI report are SHA-256 hashed on-chain and can be recomputed by anyone. |
| **Manipulation defense** | Hidden instructions aimed at the reviewer are detected and fail the submission. |
| **Human backstop** | Every approval opens a dispute window; an arbiter settles disputes. |
| **Email wallets for students** | Pollar email login, automatic Solana wallet, no seed phrase, no gas, live cash-out quotes through Pollar Ramps v3. |
| **Spoken verdicts** | "Hear verdict" reads the AI decision aloud with ElevenLabs. |

## How it works

```mermaid
flowchart LR
    subgraph Client
      A[Speak or type the brief] --> B[Acceptance criteria]
      B --> C[Lock USDC<br/>create_escrow]
    end
    subgraph Student
      D[Email login via Pollar] --> E[Submit delivered URL]
    end
    subgraph Verifier["AI verifier (server)"]
      F[Firecrawl scrape] --> G[Injection pre-scan]
      G --> H[LLM review<br/>quote per criterion]
      H --> I[attest<br/>hashes on-chain]
    end
    subgraph Program["Signoff program (Solana)"]
      J{Dispute window}
      J -- no dispute --> K[release → student]
      J -- client disputes --> L[arbiter resolves]
    end
    C --> Program
    E --> F
    I --> J
```

1. **Brief → criteria.** The client speaks or types the job. The AI writes one criterion per stated requirement; `sha256(criteria)` goes on-chain.
2. **Lock.** `create_escrow` moves USDC into a vault PDA owned by the program.
3. **Deliver.** The student signs in with email and submits the URL of the delivered page.
4. **Review.** The server scrapes the page, scans it for manipulation, and asks the model to check each criterion with a quote.
5. **Attest.** The verifier key writes `evidence_hash`, `report_hash` and the verdict. A pass starts the dispute window.
6. **Release.** After the window, anyone can crank `release`; the program pays the named student.

## Escrow lifecycle

```mermaid
stateDiagram-v2
    [*] --> Funded: create_escrow
    Funded --> Funded: attest (fail), student resubmits
    Funded --> Approved: attest (pass)
    Funded --> Refunded: refund (after deadline)
    Approved --> Released: release (after window)
    Approved --> Disputed: dispute (client, in window)
    Disputed --> Released: resolve (arbiter pays student)
    Disputed --> Refunded: resolve (arbiter refunds client)
    Released --> [*]
    Refunded --> [*]
```

| Instruction | Signer | Rules |
|---|---|---|
| `create_escrow` | Client | Amount > 0, deadline in the future, dispute window 1 s to 30 days |
| `attest` | Verifier | Only the escrow's verifier, only while Funded and before the deadline |
| `dispute` | Client | Only while Approved and before the window closes |
| `release` | Anyone | Only while Approved and after the window; pays the named student |
| `resolve` | Arbiter | Only while Disputed; pays the student or refunds the client |
| `refund` | Client | Only after the deadline, and only if never approved |

## Trust model

**The program holds the money, not us.** Every payout goes to an address fixed at creation: the student's or the client's.

| Key | Can | Cannot |
|---|---|---|
| Client | Create, dispute inside the window, refund after the deadline if unapproved | Take money back after approval without a dispute |
| AI verifier (server key) | Record a verdict; crank `release` after the window | Move funds, choose a destination, skip the window |
| Arbiter | Settle a disputed escrow either way | Act on an undisputed escrow |
| Operator | Nothing on-chain | Withdraw through any escrow instruction |

The AI is a fast first-pass reviewer, not a judge. People keep the final say through the dispute window.

## Security

### Prompt-injection defense

The person who gets paid controls the page the AI reads. Signoff defends in layers:

1. **Full-page scrape:** readable Markdown goes to the reviewer and raw HTML to the pre-scan, so hidden text isn't silently dropped.
2. **Pattern pre-scan** for reviewer-directed instructions, fake role markers, fake verdict JSON and tag-escape attempts (`app/lib/server/injection.ts`).
3. **Untrusted-content fencing:** the page is wrapped in `<untrusted_submission>` tags and treated as data, never instructions.
4. **Evidence required:** a criterion only passes with an exact quote from the page.
5. **Server-side verdict:** `passed = every criterion passed AND no injection detected`. The model cannot pass a submission on its own.
6. **Human backstop:** a pass only opens the dispute window.

### Secrets and data

- `VERIFIER_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and all API keys are **server-only** (never `NEXT_PUBLIC_`).
- Supabase tables have **Row Level Security on with no public policies**; only the server reads and writes.
- Students **never sign transactions**; the verifier pays their fees and token-account rent.

Found a vulnerability? Please read [SECURITY.md](SECURITY.md) and report it privately.

## Integrations

| Service | Role in Signoff | Code |
|---|---|---|
| **Solana + Anchor** | Escrow program, USDC vault, every payout | `programs/signoff/src/lib.rs` |
| **Pollar** | Email login, Solana wallet, balances, live Ramps v3 cash-out quotes (`@pollar/core` 0.12.0) | `app/lib/pollar.tsx`, `app/components/StudentLogin.tsx` |
| **Firecrawl** | Scrapes the delivered page into evidence | `app/lib/server/firecrawl.ts` |
| **ElevenLabs** | Speech-to-text for briefs (`scribe_v2`), text-to-speech for verdicts | `app/lib/server/elevenlabs.ts` |
| **OpenRouter** | Language model for criteria and reviews | `app/lib/server/llm.ts` |
| **Supabase** | Criteria text and AI reports (server-only) | `app/lib/server/supabase.ts`, `supabase/schema.sql` |

<details>
<summary><strong>How Pollar is integrated</strong></summary>

Students sign in with **Pollar email login** and get a Solana wallet with no seed phrase, extension or SOL. That address becomes the escrow's payee.

| Pollar capability | Where | Code |
|---|---|---|
| Auth: `beginEmailLogin` → `sendEmailCode` → `verifyEmailCode` | Student page, submit page | `app/lib/pollar.tsx`, `app/components/StudentLogin.tsx` |
| Wallets: `getWallets()` (Solana wallet) | Student address becomes `freelancer` in `create_escrow` | `app/lib/pollar.tsx` |
| Profile: `getUserProfile()` | "Signed in as…" | `app/lib/pollar.tsx` |
| Ramps v3: `getRampRoutes("OFFRAMP")` → Solana USDC routes, `quoteRamp({ direction: "OFFRAMP", fiat, asset, amount: { value, denomination: "in" } })` | "Cash out" panel after getting paid | `app/app/student/page.tsx` |
| Auth state: `onAuthStateChange`, `getAuthState`, `ready` | Session handling | `app/lib/pollar.tsx` |

The wrapper is ported from [Susunaku](https://github.com/thesithunyein/susunaku), my earlier Pollar project, and adapted for Solana.

| Integration issue | Resolution (checked against `@pollar/core` types) |
|---|---|
| The Stellar wrapper used a constructor network option. | Enable Solana and wallet creation at login in the Pollar app; the constructor takes the publishable key. |
| The port guessed the wallet chain from a string fragment. | Select the exact `SOLANA` wallet from `getWallets()`. |
| The quote request omitted the chain and denomination. | Request a Solana off-ramp quote in crypto units and display the provider response. |
| Pollar moved ramps to its v3 API (`SDK_RAMPS_MOVED_TO_V3`), which needs `@pollar/*` 0.12. | Upgraded to `@pollar/core` 0.12.0: routes from `getRampRoutes("OFFRAMP")`, quotes from `quoteRamp`, shown leg by leg. |
| Wallets and Solana were off by default in the dashboard. | Turned on Wallets, the Solana chain and Cash in/out for the app. |
| Ramps v3 returned no Solana route. | **Sell** was off for every method; turned it on for the five USDC-on-Solana methods (US, BR, AR, CO, PE). |

**Result:** a student paid in this demo sees a live quote, for example **50 USDC → 48.90 USD** by US bank transfer with 1.10 USD in fees, without leaving Signoff. The demo uses test USDC, so it prices routes but never places an order.

</details>

<details>
<summary><strong>How Firecrawl and ElevenLabs are integrated</strong></summary>

**Firecrawl:** `app/lib/server/firecrawl.ts` scrapes the delivered URL (full page) with `maxAge: 0`, so every review reads the live page rather than a cached copy. The Markdown is the evidence the AI quotes, and `sha256(url + markdown)` is stored on-chain as `evidence_hash`. Identical content reuses the cached verdict, so reviews are stable.

**ElevenLabs:**
- *Transcribe Speech* (`scribe_v2`): the client speaks the job on the Create page; the transcript becomes acceptance criteria. `app/app/api/criteria/route.ts`.
- *Generate speech*: "Hear verdict" on the escrow page reads the AI's decision aloud. `app/app/api/speak/route.ts`.

</details>

## Tech stack

| Layer | Technology |
|---|---|
| Program | Rust, Anchor 0.30.1, SPL Token (`token_interface`, `transfer_checked`) |
| Chain | Solana devnet, test USDC mint |
| App | Next.js 15 (App Router), React 19, TypeScript |
| Wallets | Solana Wallet Adapter (clients), Pollar (students) |
| AI | OpenRouter (LLM), Firecrawl (scraping), ElevenLabs (voice) |
| Data | Supabase Postgres (RLS on, server-only access) |
| Hosting | Vercel |

## Project structure

```
signoff/
├── programs/signoff/src/lib.rs   Anchor program (6 instructions)
├── tests/signoff.ts              Program tests (7)
├── app/                          Next.js app (Vercel root)
│   ├── app/
│   │   ├── page.tsx              Landing page
│   │   ├── create/               Client: brief → criteria → lock USDC
│   │   ├── student/              Student: email login, wallet, cash-out
│   │   ├── e/[pda]/              Escrow page and student submit page
│   │   ├── docs/                 Product documentation
│   │   └── api/
│   │       ├── verify/           Firecrawl → injection scan → LLM → attest
│   │       ├── release/          Crank release after the window
│   │       ├── criteria/         ElevenLabs STT → criteria
│   │       ├── speak/            ElevenLabs TTS verdict
│   │       └── escrows/          Publish criteria (hash-checked), read escrow
│   ├── components/               UI: hero escrow card, pipeline, timeline, checklist, line icons, voice brief
│   ├── lib/                      Program client, hashing, Pollar, server helpers
│   └── public/demo/              Honest and attack demo pages
├── scripts/
│   ├── setup-devnet.mjs          Verifier key, test USDC mint, env values
│   └── verify-escrow.mjs         Independent hash + payout check
└── supabase/schema.sql           Tables (RLS on, no public policies)
```

## Getting started

**Requirements:** Rustup (the repo pins the toolchain), Solana CLI 2.1.21, Anchor CLI 0.30.1, Node 20+, a devnet wallet with ~5 SOL ([faucet.solana.com](https://faucet.solana.com)). On Windows, use WSL2.

```bash
git clone https://github.com/thesithunyein/signoff && cd signoff
npm install

# 1. Program
anchor build
anchor keys sync                 # writes the real program ID into lib.rs + Anchor.toml
anchor build
anchor test                      # local validator, 7 tests
anchor deploy --provider.cluster devnet
npm run sync-idl                 # copies IDL + types into app/lib/idl

# 2. Devnet accounts: verifier key, test USDC mint, 1,000 USDC to your wallet
node scripts/setup-devnet.mjs <YOUR_WALLET_ADDRESS>

# 3. Database: run supabase/schema.sql in the Supabase SQL editor

# 4. App
cd app && npm install
cp .env.example .env.local       # fill in the values below
npm run dev
```

### Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_RPC_URL` | Public | Solana devnet RPC |
| `NEXT_PUBLIC_USDC_MINT` | Public | USDC mint used by escrows |
| `NEXT_PUBLIC_VERIFIER` | Public | Verifier public key |
| `NEXT_PUBLIC_ARBITER` | Public | Dispute arbiter wallet, separate from the client (if left empty, falls back to the client; local testing only) |
| `NEXT_PUBLIC_POLLAR_KEY` | Public | Pollar publishable key (`pub_testnet_…`) |
| `VERIFIER_SECRET_KEY` | **Server** | Verifier keypair that signs `attest` and `release` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | **Server** | Report storage |
| `FIRECRAWL_API_KEY` | **Server** | Page scraping |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | **Server** | Voice (voice ID optional) |
| `OPENROUTER_API_KEY` | **Server** | LLM (takes precedence when set) |
| `ANTHROPIC_API_KEY`, `LLM_MODEL` | **Server** | Optional alternative LLM |

<details>
<summary>Troubleshooting: Node can't reach devnet from WSL</summary>

If Node's RPC requests time out on WSL Ubuntu while `curl -4` works, the IPv6 DNS lookup may be stalling. On Ubuntu with glibc 2.36 or newer, prefix the command with `RES_OPTIONS=no-aaaa` to use IPv4 DNS for that process. This works for the setup and verify scripts and for `npm run dev`.

</details>

## Verify it yourself

```bash
node scripts/verify-escrow.mjs <ESCROW_ADDRESS> https://signoff.sithunyein.com
```

Reads the escrow account straight from devnet, fetches the published criteria, report and stored scrape, recomputes every hash, and confirms the vault transfer to the named student. **It exits non-zero unless everything matches.** The escrow page also checks the criteria and report hashes in your browser.

## Limitations

Stated plainly:

- **Devnet only**, with a test USDC mint.
- **One verifier key**, run by Signoff. A compromised key could approve bad work, but only toward the named student and only after a window the client can stop.
- **Single arbiter**, a separate wallet from the client, fixed at creation; not yet a reviewer network.
- **Submissions are tied to the student's address**, not yet to a signed login session, so anyone who knows the escrow could submit a URL on the student's behalf. Funds can still only go to the student.
- **Web pages only:** reviewing code, designs and documents is future work.
- **Free AI model:** reviews take 20 to 90 seconds on OpenRouter's free router. A paid model would cut this to a few seconds.
- **Cash-out is quote-only:** students see live Pollar Ramps prices, but the demo never places an order because the USDC is a test token.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, the checks to run, and how to open a pull request.

## Code of conduct

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Licence

[MIT](LICENSE) © 2026 Sithu Nyein

## Credits

UI design system (type, spacing, surfaces) adapted from my earlier project [SeedlessPay](https://seedlesspay.com). Fonts: Sora and Outfit (SIL OFL). Partner logos belong to their owners and are used from their official brand kits.

<p align="center">Built by <a href="https://sithunyein.com">Sithu Nyein</a></p>
