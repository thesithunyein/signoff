# Contributing to Signoff

Thanks for helping. Signoff is small, so the process is light.

## Setup

Follow [Getting started](README.md#getting-started) in the README. You'll need Rust, the Solana CLI, Anchor 0.30.1 and Node 20+.

## Before you open a pull request

Run the checks for what you changed:

```bash
# Program changes
anchor build
anchor test                 # all 7 tests must pass

# App changes
cd app
npx tsc --noEmit
npm run build
```

If you change the program, also run `npm run sync-idl` so the app uses the new IDL.

## Guidelines

- **Keep the trust model intact.** Changes must never let funds reach an address other than the named student or client, or let an AI approval skip the dispute window.
- **No secrets in code.** Server keys stay server-only and never use the `NEXT_PUBLIC_` prefix.
- **Real integrations only.** No mocked responses in the user-facing flow.
- **Small, focused pull requests** with a clear description of what changed and how you tested it.

## Reporting bugs and ideas

Open an issue with steps to reproduce (for bugs) or the problem you want to solve (for ideas). For security issues, follow [SECURITY.md](SECURITY.md) instead.

By contributing, you agree your contributions are licensed under the [MIT licence](LICENSE).
