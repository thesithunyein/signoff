import Link from "next/link";
import { HeroStage } from "@/components/HeroStage";
import { BrandIcon } from "@/components/BrandIcon";
import { Pipeline } from "@/components/Pipeline";

const BUILT_WITH: [string, string, string, string][] = [
  ["solana", "◎", "Solana", "Escrow program"],
  ["usdc", "$", "USDC", "Settlement"],
  ["anchor", "A", "Anchor", "Program framework"],
  ["pollar", "@", "Pollar", "Email wallets and cash-out"],
  ["firecrawl", "F", "Firecrawl", "Page evidence"],
  ["elevenlabs", "◉", "ElevenLabs", "Voice in and out"],
  ["supabase", "▤", "Supabase", "Reports"],
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "Who holds the money while the work is in progress?",
    a: "The Signoff program on Solana. The client's USDC sits in a vault account that only the program controls. There is no instruction that lets us, the operator, withdraw it. It can only go to the student named in the escrow or back to the client.",
  },
  {
    q: "Can the AI pay someone by mistake?",
    a: "The AI can only record a verdict. A pass starts a dispute window that the client sets when creating the escrow. If the client disputes in time, the money stays locked until the arbiter settles it. If nobody objects, the program pays the student.",
  },
  {
    q: "What if a student hides instructions for the AI in their page?",
    a: "Signoff reads the whole page, scans it for text aimed at the reviewer, fences the content off as untrusted data, and requires a quoted piece of evidence for every criterion. If manipulation is detected, the submission fails no matter what the model says.",
  },
  {
    q: "Do students need a crypto wallet or SOL?",
    a: "No. Students sign in with their email through Pollar and get a Solana wallet automatically. They never sign a transaction, so they never need SOL for fees. They just receive USDC.",
  },
  {
    q: "How can I check a verdict myself?",
    a: "The program stores hashes of the acceptance criteria, the scraped evidence and the AI report. The escrow page recomputes them in your browser and shows whether they match, and the open-source verify script does the same from the command line.",
  },
  {
    q: "What kind of work can Signoff review today?",
    a: "Anything delivered as a public web page: landing pages, portfolios, documentation, blog posts. Reviewing code repositories, design files and documents is next.",
  },
  {
    q: "Is this real money?",
    a: "Not yet. Signoff runs on Solana devnet with a test USDC token, so you can try the full flow for free. The program logic is the same one that would run on mainnet.",
  },
];

export default function Home() {
  return (
    <main className="stack" style={{ gap: 96 }}>
      <section className="hero">
        <div>
          <span className="status-line"><i aria-hidden /> Live on Solana devnet</span>
          <h1 style={{ marginTop: 22 }}>
            Work checked.
            <br />
            <em>Student paid.</em>
          </h1>
          <p className="lead">
            Lock the payment before work starts. An AI reviewer checks the delivery against the agreed criteria, and
            the money releases after a dispute window.
          </p>
          <div className="cta-row">
            <Link className="btn btn-primary" href="/create">Hire a student →</Link>
            <Link className="btn" href="/student">I&apos;m a student</Link>
          </div>
          <p className="proof">
            Open source ·{" "}
            <a href="https://explorer.solana.com/address/8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB?cluster=devnet" target="_blank" rel="noreferrer">
              program on Solana Explorer ↗
            </a>
          </p>
        </div>

        <HeroStage />
      </section>

      <section className="built-with" aria-label="Built with">
        <div className="marquee">
          <div className="marquee-track">
            {/* Four copies: two identical halves, each wider than any screen, so the loop never shows a gap. */}
            {[0, 1, 2, 3].map((copy) => (
              <div className="bw-row" key={copy} aria-hidden={copy > 0 ? true : undefined}>
                {BUILT_WITH.map(([slug, glyph, name, role]) => (
                  <div className="bw-item" key={name}>
                    <BrandIcon slug={slug} glyph={glyph} name={name} />
                    <div>
                      <b>{name}</b>
                      <span>{role}</span>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="why" className="section">
        <div className="section-head">
          <span className="eyebrow">Why Signoff</span>
          <h2>Student freelancing breaks on trust, not skill</h2>
          <p>A student and a client who have never met both carry all the risk today. Signoff moves that risk into code.</p>
        </div>
        <div className="why-grid">
          <div className="why-card">
            <span className="why-label">Today</span>
            <h3>Somebody has to go first</h3>
            <ul>
              <li>Students deliver and then chase payment, or work for free.</li>
              <li>Clients pay up front and hope the work shows up.</li>
              <li>Freelance platforms take a 10 to 20 percent cut and hold payouts for days.</li>
              <li>Disputes come down to who argues longer.</li>
            </ul>
          </div>
          <div className="why-card why-card--good">
            <span className="why-label">With Signoff</span>
            <h3>Nobody has to trust anybody</h3>
            <ul>
              <li>The money is locked on Solana before work starts.</li>
              <li>&ldquo;Done&rdquo; is a written checklist both sides agreed to.</li>
              <li>The review quotes the page for every item, and the proof is on-chain.</li>
              <li>The student is paid in seconds, with only an email login.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="how" className="section">
        <div className="section-head">
          <h2>From brief to payout in four steps</h2>
          <p>The client funds the escrow up front, the student delivers, the AI checks, and the program pays.</p>
        </div>
        <Pipeline />
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Built so nobody has to trust anybody</h2>
        </div>
        <div className="features">
          <div className="feature">
            <h3>Non-custodial</h3>
            <p className="muted small">Funds live in a program-owned vault. The operator has no way to touch them.</p>
          </div>
          <div className="feature">
            <h3>Verifiable AI</h3>
            <p className="muted small">Criteria, evidence and every AI report are hashed on-chain and can be recomputed by anyone.</p>
          </div>
          <div className="feature">
            <h3>Manipulation-proof</h3>
            <p className="muted small">Hidden &quot;approve this&quot; text in a submission is detected and the submission fails.</p>
          </div>
          <div className="feature">
            <h3>Email sign-in for students</h3>
            <p className="muted small">No seed phrase, no extension, no SOL. A Solana wallet is created when they log in.</p>
          </div>
          <div className="feature">
            <h3>Human backstop</h3>
            <p className="muted small">Every approval opens a dispute window, and an arbiter settles anything disputed.</p>
          </div>
          <div className="feature">
            <h3>Paid in USDC</h3>
            <p className="muted small">Stable value, settled on Solana in seconds, with a live cash-out quote for students.</p>
          </div>
        </div>
      </section>

      <section className="card stack">
        <h2>
          Who can move the money? Only the program.
        </h2>
        <p className="muted">
          The AI verifier can only approve, and an approval only starts a timer the client can stop. Funds can only ever
          go to the named student or back to the client. Read the full model in the{" "}
          <Link href="/docs#trust">docs</Link>.
        </p>
      </section>

      <section id="faq" className="section">
        <div className="section-head">
          <h2>Questions people ask</h2>
        </div>
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <h2>
          Ready to stop getting ghosted?
        </h2>
        <p>Set up an escrow in under a minute. It runs on devnet with test USDC, so it&apos;s free to try.</p>
        <div className="cta-row">
          <Link className="btn btn-primary" href="/create">Hire a student →</Link>
          <Link className="btn" href="/docs">Read the docs</Link>
        </div>
      </section>
    </main>
  );
}
