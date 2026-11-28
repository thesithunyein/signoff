import Link from "next/link";

export default function Home() {
  return (
    <main className="stack" style={{ gap: 88, paddingTop: 24 }}>
      <section className="hero">
        <div>
          <span className="pill pill-accent">Live on Solana devnet · USDC escrow</span>
          <h1 style={{ marginTop: 24 }}>
            AI checks the work.
            <br />
            <em>Solana pays the student.</em>
          </h1>
          <p className="lead">
            Students deliver freelance work and get ghosted. Clients won&apos;t pay up front. Signoff locks the payment
            in a Solana program, has an AI reviewer check the delivery against the agreed criteria, and releases the
            money after a dispute window. Every verdict is hashed on-chain.
          </p>
          <div className="cta-row">
            <Link className="btn btn-primary" href="/create">Hire a student →</Link>
            <Link className="btn" href="/student">I&apos;m a student</Link>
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
          <img className="scene-logo" src="/logo-256.png" alt="" width={210} height={210} />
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

      <section className="grid3 flow">
        <div className="card card-hover stack" style={{ gap: 12 }}>
          <span className="feature-n">01</span>
          <h3>Speak the job</h3>
          <p className="muted small">
            Describe the work out loud. It becomes testable acceptance criteria, hashed into the escrow so they
            can&apos;t change later.
          </p>
        </div>
        <div className="card card-hover stack" style={{ gap: 12 }}>
          <span className="feature-n">02</span>
          <h3>AI reviews the delivery</h3>
          <p className="muted small">
            The reviewer reads the delivered page and quotes evidence for each criterion. Text that tries to
            manipulate it gets flagged and rejected.
          </p>
        </div>
        <div className="card card-hover stack" style={{ gap: 12 }}>
          <span className="feature-n">03</span>
          <h3>Humans can overrule</h3>
          <p className="muted small">
            An approval opens a dispute window. If the client doesn&apos;t object, the program pays the student in
            USDC.
          </p>
        </div>
      </section>

      <section className="card trust-card stack">
        <span className="eyebrow">Trust model</span>
        <h2>
          Who can move the money? <em>Only the program.</em>
        </h2>
        <p className="muted">
          The operator has no withdraw path. The AI verifier can only approve, which starts a timer the client can
          stop, and funds can only ever go to the named student or back to the client. Students sign in with email
          through Pollar: no seed phrase, no gas, and they never sign a transaction.
        </p>
      </section>
    </main>
  );
}
