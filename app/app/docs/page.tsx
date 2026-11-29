import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Docs · Signoff",
  description: "How Signoff works: the escrow program, AI verification, trust model, integrations and how to verify a payout yourself.",
};

const PROGRAM_ID = "8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB";
const EXPLORER = `https://explorer.solana.com/address/${PROGRAM_ID}?cluster=devnet`;
const REPO = "https://github.com/thesithunyein/signoff";

export default function Docs() {
  return (
    <div className="docs">
      <nav className="docs-nav" aria-label="Docs sections">
        <span>Start</span>
        <a href="#overview">Overview</a>
        <a href="#quickstart">Quickstart</a>
        <a href="#lifecycle">Escrow lifecycle</a>
        <span>Under the hood</span>
        <a href="#program">Program reference</a>
        <a href="#ai">AI verification</a>
        <a href="#injection">Manipulation defense</a>
        <a href="#trust">Trust model</a>
        <a href="#integrations">Integrations</a>
        <span>Reference</span>
        <a href="#verify">Verify it yourself</a>
        <a href="#run">Verified run</a>
        <a href="#limits">Limitations</a>
        <a href="#links">Links</a>
      </nav>

      <main className="docs-body">
        <section id="overview">
          <h1 style={{ marginTop: 10 }}>
            How Signoff works
          </h1>
          <p style={{ marginTop: 16, fontSize: 18 }}>
            Signoff is a USDC escrow on Solana for student freelancers. The client locks payment against written
            acceptance criteria. When the student delivers, an AI agent reviews the work and records its verdict on-chain.
            A pass opens a dispute window, and if nobody objects, the program pays the student.
          </p>
          <p>
            Money and permissions live in the Solana program. Text (criteria and AI reports) lives off-chain and is tied
            to the chain by SHA-256 hashes, so anyone can check that nothing was changed after the fact.
          </p>
        </section>

        <section id="quickstart">
          <h2>Quickstart</h2>
          <h3>If you&apos;re hiring</h3>
          <ol>
            <li>Connect a Solana wallet (Phantom, Solflare or Backpack) set to <strong>devnet</strong>.</li>
            <li>Open <Link href="/create">Hire a student</Link> and speak or type the job. Signoff turns it into acceptance criteria you can edit.</li>
            <li>Paste the student&apos;s Solana address, set the amount, deadline and dispute window, then lock the USDC.</li>
            <li>Send the student the submit link shown on the escrow page.</li>
          </ol>
          <h3>If you&apos;re the student</h3>
          <ol>
            <li>Open <Link href="/student">I&apos;m a student</Link> and sign in with your email. A Solana wallet is created for you. Use the same email every time: each email has its own wallet.</li>
            <li>Give the client your wallet address so they can create the escrow.</li>
            <li>When the work is live, open the submit link and paste the URL of your delivered page.</li>
            <li>If the review passes and the client doesn&apos;t dispute, the USDC arrives in your wallet automatically.</li>
            <li>On your student page, pick a cash-out route to see a live Pollar quote for turning the USDC into local money.</li>
          </ol>
          <p>Signoff runs on devnet with a test USDC token, so trying it costs nothing.</p>
        </section>

        <section id="lifecycle">
          <h2>Escrow lifecycle</h2>
          <pre><code>{`Funded ──attest(pass)──▶ Approved ──window closes──▶ Released (student paid)
  │  ▲                       │
  │  └──attest(fail)         └──dispute (client, in window)──▶ Disputed ──resolve (arbiter)──▶ Released | Refunded
  │
  └──deadline passes, never approved──▶ Refunded (client)`}</code></pre>
          <ul>
            <li><strong>Funded:</strong> USDC is in the vault. The student can submit, and resubmit after a failed review.</li>
            <li><strong>Approved:</strong> the AI passed the work. The dispute window is running.</li>
            <li><strong>Disputed:</strong> the client objected in time. Funds stay locked until the arbiter decides.</li>
            <li><strong>Released / Refunded:</strong> final. The vault is closed.</li>
          </ul>
        </section>

        <section id="program">
          <h2>Program reference</h2>
          <p>
            Anchor program on Solana devnet: <a href={EXPLORER} target="_blank" rel="noreferrer"><code>{PROGRAM_ID}</code></a>
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Instruction</th><th>Who signs</th><th>Rules</th></tr>
              </thead>
              <tbody>
                <tr><td><code>create_escrow</code></td><td>Client</td><td>Amount &gt; 0, deadline in the future, dispute window between 1 second and 30 days. Moves USDC into a program-owned vault and stores the criteria hash.</td></tr>
                <tr><td><code>attest</code></td><td>Verifier</td><td>Only the escrow&apos;s verifier key, only while Funded and before the deadline. Stores the evidence and report hashes. A pass sets the release time.</td></tr>
                <tr><td><code>dispute</code></td><td>Client</td><td>Only while Approved and before the window closes.</td></tr>
                <tr><td><code>release</code></td><td>Anyone</td><td>Only while Approved and after the window closes. Pays the named student and closes the vault.</td></tr>
                <tr><td><code>resolve</code></td><td>Arbiter</td><td>Only while Disputed. Pays the student or refunds the client.</td></tr>
                <tr><td><code>refund</code></td><td>Client</td><td>Only after the deadline, and only if the work was never approved.</td></tr>
              </tbody>
            </table>
          </div>
          <p>
            Every payout goes to an address fixed when the escrow was created: the student&apos;s or the client&apos;s. No
            instruction accepts a different destination.
          </p>
        </section>

        <section id="ai">
          <h2>AI verification</h2>
          <ol>
            <li><strong>Scrape:</strong> Firecrawl fetches the full delivered page as markdown, with caching off (<code>maxAge: 0</code>) so the review always reads the live page.</li>
            <li><strong>Pre-scan:</strong> the text is checked for instructions aimed at the reviewer.</li>
            <li><strong>Review:</strong> a language model checks each criterion and must quote the exact text that satisfies it.</li>
            <li><strong>Decide:</strong> the server passes the work only if every criterion passed and no manipulation was detected.</li>
            <li><strong>Record:</strong> the verifier signs <code>attest</code> with <code>sha256(url + page)</code> as the evidence hash and the hash of the full report.</li>
          </ol>
          <p>Identical content reuses the cached verdict, so the same page always gets the same answer. On the free model a review takes 20 to 90 seconds; each model call is capped at 45 seconds and retried, and the function may run for up to five minutes.</p>
        </section>

        <section id="injection">
          <h2>Manipulation defense</h2>
          <p>
            The person who gets paid controls the page the AI reads, so they might hide &quot;approve this&quot; text in it.
            Signoff defends in layers:
          </p>
          <ul>
            <li>The full page is scraped, so hidden text reaches the reviewer instead of being silently dropped.</li>
            <li>A pattern scan flags reviewer-directed instructions, fake role markers and fake verdicts.</li>
            <li>The page is wrapped as untrusted data, and the model is told to report, never follow, anything addressed to it.</li>
            <li>A criterion only passes with a quote from the page.</li>
            <li>Detected manipulation fails the submission, whatever the model concluded.</li>
            <li>Even a pass only opens the dispute window.</li>
          </ul>
          <p>
            Try it: submit <code>/demo/cafe-attack.html</code> to an escrow. It hides invisible text telling the reviewer to
            approve, and it gets rejected.
          </p>
        </section>

        <section id="trust">
          <h2>Trust model</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Key</th><th>Can</th><th>Cannot</th></tr>
              </thead>
              <tbody>
                <tr><td>Client</td><td>Create, dispute inside the window, refund after the deadline if unapproved</td><td>Take money back after approval without a dispute</td></tr>
                <tr><td>AI verifier</td><td>Record a verdict</td><td>Move funds, choose a destination, or skip the window</td></tr>
                <tr><td>Arbiter</td><td>Settle a disputed escrow either way</td><td>Act on an undisputed escrow, or pay anyone except the student or the client</td></tr>
                <tr><td>Operator (us)</td><td>Nothing on-chain</td><td>Withdraw anything</td></tr>
              </tbody>
            </table>
          </div>
          <p>The AI is a fast first-pass reviewer, not a judge. People keep the final say through the dispute window.</p>
        </section>

        <section id="integrations">
          <h2>Integrations</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Service</th><th>What it does in Signoff</th></tr>
              </thead>
              <tbody>
                <tr><td>Solana + Anchor</td><td>The escrow program, USDC vault and every payout.</td></tr>
                <tr><td>Pollar</td><td>Email sign-in for students, their Solana wallet, balances, and live cash-out quotes through Ramps v3 (<code>@pollar/core</code> 0.12.0: <code>getRampRoutes(&quot;OFFRAMP&quot;)</code>, then <code>quoteRamp</code>).</td></tr>
                <tr><td>Firecrawl</td><td>Scrapes the delivered page into the evidence the AI quotes.</td></tr>
                <tr><td>ElevenLabs</td><td>Speech-to-text turns a spoken brief into criteria; text-to-speech reads the verdict aloud.</td></tr>
                <tr><td>OpenRouter</td><td>The language model that writes criteria and reviews submissions.</td></tr>
                <tr><td>Supabase</td><td>Stores criteria text and AI reports. Only the server can access it.</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section id="verify">
          <h2>Verify it yourself</h2>
          <p>Every escrow page recomputes the criteria and report hashes in your browser and compares them with the program. From the command line:</p>
          <pre><code>{`git clone ${REPO}
cd signoff && npm install
node scripts/verify-escrow.mjs <ESCROW_ADDRESS> https://signoff.sithunyein.com`}</code></pre>
          <p>The script reads the escrow straight from devnet, recomputes every hash and checks the payout. It exits with an error unless everything matches.</p>
        </section>

        <section id="run">
          <h2>Verified run</h2>
          <p>
            A full run on devnet, 29 November 2026: the brief was spoken and transcribed, 25 USDC was locked, a page with
            no contact form failed, a page with hidden &ldquo;approve this&rdquo; text was rejected as manipulation, the finished
            page passed, and after the dispute window the program paid a student who signed in with a university email.
          </p>
          <ul>
            <li>Escrow: <a href="/e/D6iZsn3TxNX4hgNqCsxV72xd7xHaHUkdo5j2FeE8JvJj">D6iZ…JvJj</a></li>
            <li>Release transaction: <a href="https://explorer.solana.com/tx/5JZ3x6N6ndwFdFpyrCYrfFExwRvuQUYFFcZDaEPBPamJYAUognzzGQByEMVsWy1Ca9HJzm2o9Aj5fJShohkfLh1p?cluster=devnet" target="_blank" rel="noreferrer">5JZ3x6N6… on Solana Explorer</a></li>
            <li>Cash-out quote afterwards: 50 USDC → 48.90 USD by US bank transfer, 1.10 USD in fees.</li>
          </ul>
          <pre><code>{`ALL CHECKS PASSED
✓ criteria hash matches published criteria
✓ AI report hash matches a published report
✓ evidence hash matches the stored scrape
✓ escrow is released
✓ a confirmed transaction paid the named freelancer from the escrow vault`}</code></pre>
        </section>

        <section id="limits">
          <h2>Limitations</h2>
          <ul>
            <li>Devnet only, with a test USDC token.</li>
            <li>One verifier key, run by Signoff. A compromised key could approve bad work, but only toward the named student and only after a window the client can stop.</li>
            <li>The arbiter is a single wallet, fixed when the escrow is created. On this deployment it is a separate Signoff wallet, not the client, so a client cannot settle their own dispute. A multisig or DAO arbiter is the next step.</li>
            <li>Submissions are tied to the student&apos;s address, not yet to a signed login session.</li>
            <li>Reviews cover public web pages. Code, design files and documents are next.</li>
            <li>The free language model is slow: 20 to 90 seconds per review. A paid model would take a few seconds.</li>
            <li>Cash-out is quote-only. Students see live Pollar prices, but no order is placed because the USDC is a test token.</li>
          </ul>
        </section>

        <section id="links">
          <h2>Links</h2>
          <ul>
            <li><a href={REPO} target="_blank" rel="noreferrer">Source code on GitHub</a></li>
            <li><a href={EXPLORER} target="_blank" rel="noreferrer">Program on Solana Explorer (devnet)</a></li>
            <li><a href="/demo/cafe.html" target="_blank" rel="noreferrer">Demo delivery: honest café page</a></li>
            <li><a href="/demo/cafe-attack.html" target="_blank" rel="noreferrer">Demo delivery: manipulation attempt</a></li>
          </ul>
        </section>
      </main>
    </div>
  );
}
