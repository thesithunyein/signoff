import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Providers } from "./providers";
import { ThemeToggle } from "@/components/ThemeToggle";

const PROGRAM_ID = "8omCBidmUa7v5THsYmVsYdjrBsXJ1ZCfEy1xdcEcGPTB";

export const metadata: Metadata = {
  metadataBase: new URL("https://signoff.sithunyein.com"),
  title: "Signoff · AI checks the work. Solana pays the student.",
  description:
    "USDC escrow for student freelancers. An AI reviewer checks the delivered work, the verdict is hashed on-chain, and the program releases payment after a dispute window.",
  applicationName: "Signoff",
  openGraph: {
    type: "website",
    url: "https://signoff.sithunyein.com",
    siteName: "Signoff",
    title: "Signoff · AI checks the work. Solana pays the student.",
    description: "USDC escrow for student freelancers, with AI-verified delivery and on-chain proof.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Signoff · AI checks the work. Solana pays the student.",
    description: "USDC escrow for student freelancers, with AI-verified delivery and on-chain proof.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Apply the saved theme before first paint so there is no flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('signoff-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}",
          }}
        />
      </head>
      <body>
        <Providers>
          <nav className="nav">
            <div className="wrap nav-inner">
              <Link href="/" className="brand">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="brand-logo" src="/logo-256.png" alt="" width={34} height={34} />
                Signoff
              </Link>
              <div className="nav-links">
                <Link className="nav-hide-sm" href="/#how">How it works</Link>
                <Link className="nav-hide-sm" href="/docs">Docs</Link>
                <Link className="nav-hide-sm" href="/#faq">FAQ</Link>
                <Link href="/student">I&apos;m a student</Link>
                <ThemeToggle />
                <Link className="btn btn-primary" href="/create">Hire a student</Link>
              </div>
            </div>
          </nav>
          <div className="wrap">
            {children}
            <footer className="footer">
              <div className="footer-grid">
                <div className="stack" style={{ gap: 12 }}>
                  <div className="footer-brand">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/logo-256.png" alt="" width={26} height={26} />
                    Signoff
                  </div>
                  <p style={{ maxWidth: 340 }}>
                    USDC escrow for student freelancers. AI checks the work, the program holds the money, and humans can
                    always overrule.
                  </p>
                </div>
                <div>
                  <h4>Product</h4>
                  <Link href="/create">Hire a student</Link>
                  <Link href="/student">I&apos;m a student</Link>
                  <Link href="/#how">How it works</Link>
                  <Link href="/#faq">FAQ</Link>
                </div>
                <div>
                  <h4>Resources</h4>
                  <Link href="/docs">Docs</Link>
                  <a href="https://github.com/thesithunyein/signoff" target="_blank" rel="noreferrer">GitHub</a>
                  <a href={`https://explorer.solana.com/address/${PROGRAM_ID}?cluster=devnet`} target="_blank" rel="noreferrer">
                    Program on Solana Explorer
                  </a>
                </div>
              </div>
              <div className="footer-bottom">
                <span>Running on Solana devnet with test USDC.</span>
                <span>Built for the Dev3pack Global Hackathon · MIT licence</span>
              </div>
            </footer>
          </div>
        </Providers>
      </body>
    </html>
  );
}
