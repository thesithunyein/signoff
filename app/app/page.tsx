import Link from "next/link";
import { BrandIcon } from "@/components/BrandIcon";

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
          <span className="pill pill-accent">Live on Solana devnet · USDC escrow</span>
          <h1 style={{ marginTop: 22 }}>
            AI checks the work.
            <br />
            <em>Solana pays the student.</em>
          </h1>
          <p className="lead">
            Lock the payment before work starts. An AI reviewer checks the delivery against the agreed criteria, and
            the money releases after a dispute window. No ghosting, no paying for nothing.
          </p>
          <div className="cta-row">
            <Link className="btn btn-primary" href="/create">Hire a student →</Link>
            <Link className="btn" href="/student">I&apos;m a student</Link>
            <Link className="btn" href="#how">How it works</Link>
          </div>
          <div className="stats">
            <div className="stat"><b className="grad-text">0 SOL</b><span>gas for students</span></div>
            <div className="stat"><b className="grad-text">100%</b><span>verdicts on-chain</span></div>
            <div className="stat"><b className="grad-text">0</b><span>operator withdraw paths</span></div>
          </div>
        </div>

        <div className="scene" aria-hidden>
          <div className="scene-glow" />
          <div className="orbit orbit-2" />
          <div className="orbit orbit-1" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="scene-logo" src="/logo-256.png" alt="" width={190} height={190} />
          <i className="sparkle s1" />
          <i className="sparkle s2" />
          <i className="sparkle s3" />
          <i className="sparkle s4" />
          <div className="float-card">
            <div className="fc-row"><span>Escrow · campus café site</span><span className="mono">devnet</span></div>
            <div className="fc-amount grad-text">25.00 USDC</div>
            <div className="fc-status">
              <span>Locked by the program</span>
              <span>AI reviewing · 4/4 criteria</span>
              <span>Paid to the student</span>
            </div>
            <div className="fc-bar"><i /></div>
          </div>
        </div>
      </section>

      <section className="built-with" aria-label="Built with">
        <span className="eyebrow">Built with</span>
        <div className="bw-row">
          {[
            ["solana", "◎", "Solana", "Escrow program"],
            ["usdc", "$", "USDC", "Settlement"],
            ["anchor", "A", "Anchor", "Program framework"],
            ["pollar", "@", "Pollar", "Email wallets"],
            ["firecrawl", "F", "Firecrawl", "Page evidence"],
            ["elevenlabs", "◉", "ElevenLabs", "Voice"],
            ["supabase", "▤", "Supabase", "Reports"],
          ].map(([slug, glyph, name, role]) => (
            <div className="bw-item" key={name}>
              <BrandIcon slug={slug} glyph={glyph} name={name} />
              <div>
                <b>{name}</b>
                <span>{role}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="section">
        <div className="section-head">
          <span className="eyebrow">How it works</span>
          <h2>From brief to payout in four steps</h2>
          <p>The client funds the escrow up front, the student delivers, the AI checks, and the program pays.</p>
        </div>
        <div className="grid4 flow">
          <div className="card card-hover step-card">
            <span className="feature-n">01</span>
            <span className="who">Client</span>
            <h3>Describe the job</h3>
            <p className="muted small">Speak or type the brief. It becomes clear acceptance criteria, hashed into the escrow so they can&apos;t change later.</p>
          </div>
          <div className="card card-hover step-card">
            <span className="feature-n">02</span>
            <span className="who">Client</span>
            <h3>Lock the USDC</h3>
            <p className="muted small">The payment moves into a vault controlled by the Solana program. The student can see it&apos;s funded before starting.</p>
          </div>
          <div className="card card-hover step-card">
            <span className="feature-n">03</span>
            <span className="who">Student + AI</span>
            <h3>Deliver and get reviewed</h3>
            <p className="muted small">The student signs in with email and submits a link. The AI reads the page and checks every criterion with quoted evidence.</p>
          </div>
          <div className="card card-hover step-card">
            <span className="feature-n">04</span>
            <span className="who">Program</span>
            <h3>Get paid</h3>
            <p className="muted small">A pass opens a dispute window. If the client doesn&apos;t object, the program sends the USDC to the student.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="eyebrow">Why Signoff</span>
          <h2>Built so nobody has to trust anybody</h2>
        </div>
        <div className="grid3">
          <div className="card card-hover stack" style={{ gap: 10 }}>
            <span className="feature-icon">◆</span>
            <h3>Non-custodial</h3>
            <p className="muted small">Funds live in a program-owned vault. The operator has no way to touch them.</p>
          </div>
          <div className="card card-hover stack" style={{ gap: 10 }}>
            <span className="feature-icon">#</span>
            <h3>Verifiable AI</h3>
            <p className="muted small">Criteria, evidence and every AI report are hashed on-chain and can be recomputed by anyone.</p>
          </div>
          <div className="card card-hover stack" style={{ gap: 10 }}>
            <span className="feature-icon">⛨</span>
            <h3>Manipulation-proof</h3>
            <p className="muted small">Hidden &quot;approve this&quot; text in a submission is detected and the submission fails.</p>
          </div>
          <div className="card card-hover stack" style={{ gap: 10 }}>
            <span className="feature-icon">@</span>
            <h3>Email sign-in for students</h3>
            <p className="muted small">No seed phrase, no extension, no SOL. A Solana wallet is created when they log in.</p>
          </div>
          <div className="card card-hover stack" style={{ gap: 10 }}>
            <span className="feature-icon">⏱</span>
            <h3>Human backstop</h3>
            <p className="muted small">Every approval opens a dispute window, and an arbiter settles anything disputed.</p>
          </div>
          <div className="card card-hover stack" style={{ gap: 10 }}>
            <span className="feature-icon">$</span>
            <h3>Paid in USDC</h3>
            <p className="muted small">Stable value, settled on Solana in seconds, with a live cash-out quote for students.</p>
          </div>
        </div>
      </section>

      <section className="card trust-card stack">
        <span className="eyebrow">Trust model</span>
        <h2>
          Who can move the money? <em>Only the program.</em>
        </h2>
        <p className="muted">
          The AI verifier can only approve, and an approval only starts a timer the client can stop. Funds can only ever
          go to the named student or back to the client. Read the full model in the{" "}
          <Link href="/docs#trust">docs</Link>.
        </p>
      </section>

      <section id="faq" className="section">
        <div className="section-head">
          <span className="eyebrow">FAQ</span>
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
          Ready to stop <em>getting ghosted?</em>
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
