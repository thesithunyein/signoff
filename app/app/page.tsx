import Link from "next/link";

export default function Home() {
  return (
    <main className="stack" style={{ gap: 72, paddingTop: 72 }}>
      <section>
        <span className="pill pill-accent">Solana devnet · USDC escrow</span>
        <h1 style={{ marginTop: 24 }}>
          AI checks the work.
          <br />
          <em>Solana pays the student.</em>
        </h1>
        <p className="lead">
          Students deliver freelance work and get ghosted. Clients won&apos;t pay up front. Signoff locks the payment in a
          Solana program, has an AI reviewer check the delivered page against the agreed criteria, and releases the money
          after a dispute window. Every verdict is hashed on-chain.
        </p>
        <div className="row" style={{ marginTop: 36 }}>
          <Link className="btn btn-primary" href="/create">Hire a student</Link>
          <Link className="btn" href="/student">I&apos;m a student</Link>
        </div>
      </section>

      <section className="grid3">
        <div className="card stack" style={{ gap: 10 }}>
          <span className="feature-n">01</span>
          <h3>Speak the job</h3>
          <p className="muted small">Describe the work out loud. It becomes testable acceptance criteria, hashed into the escrow so they can&apos;t change later.</p>
        </div>
        <div className="card stack" style={{ gap: 10 }}>
          <span className="feature-n">02</span>
          <h3>AI reviews the delivery</h3>
          <p className="muted small">The reviewer reads the delivered page and quotes evidence for each criterion. Text that tries to manipulate it gets flagged and rejected.</p>
        </div>
        <div className="card stack" style={{ gap: 10 }}>
          <span className="feature-n">03</span>
          <h3>Humans can overrule</h3>
          <p className="muted small">An approval opens a dispute window. If the client doesn&apos;t object, the program pays the student in USDC.</p>
        </div>
      </section>

      <section className="card stack">
        <span className="eyebrow">Trust model</span>
        <h2>Who can move the money? <em>Only the program.</em></h2>
        <p className="muted">
          The operator has no withdraw path. The AI verifier can only approve, which starts a timer the client can stop, and
          funds can only ever go to the named student or back to the client. Students sign in with email through Pollar: no
          seed phrase, no gas, and they never sign a transaction.
        </p>
      </section>
    </main>
  );
}
