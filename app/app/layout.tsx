import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Signoff · AI checks the work. Solana pays the student.",
  description: "USDC escrow for student freelancers. An AI reviewer checks the delivered work, the verdict is hashed on-chain, and the program releases payment after a dispute window.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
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
                <Link href="/create">Hire a student</Link>
                <Link href="/student">I&apos;m a student</Link>
              </div>
            </div>
          </nav>
          <div className="wrap">
            {children}
            <footer className="footer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-256.png" alt="" width={22} height={22} />
              Devnet demo · The program holds the money, not us · Built for the Dev3pack Global Hackathon
            </footer>
          </div>
        </Providers>
      </body>
    </html>
  );
}
