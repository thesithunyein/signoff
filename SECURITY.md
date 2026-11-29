# Security policy

Signoff handles escrowed funds, so security reports are taken seriously.

## Supported versions

| Version | Network | Supported |
|---|---|---|
| `main` | Solana devnet | Yes |

Signoff currently runs on **devnet with a test USDC token**. No real funds are at risk, but please report issues as if they were.

## Reporting a vulnerability

**Please don't open a public issue.** Report privately through GitHub:

1. Go to the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Include the affected component, steps to reproduce, and the impact you expect.

You'll get an acknowledgement within 72 hours and an update once the issue is assessed.

## Scope

In scope:

- The Anchor program (`programs/signoff`): unauthorized `attest`, `release`, `resolve` or `refund`; funds reaching any address other than the named student or client; bypassing the dispute window or deadline.
- The verifier API (`app/app/api/verify`): getting a submission approved through prompt injection or other manipulation; forging or mismatching on-chain hashes.
- Secret exposure: any server-only key reaching the browser or the repository.
- Supabase access without the service role.

Out of scope:

- Rate limits or denial of service on free-tier third-party services.
- Issues that need a compromised user device or wallet.
- Known limitations listed in the README (single verifier key, single arbiter, address-based submission binding).

## Design notes

- The program is the only party that can move escrowed USDC; payout destinations are fixed at creation.
- An AI approval only opens a dispute window; it never pays directly.
- Criteria, evidence and AI reports are hashed on-chain so tampering is detectable.
- Server secrets never use the `NEXT_PUBLIC_` prefix, and database tables have Row Level Security with no public policies.
