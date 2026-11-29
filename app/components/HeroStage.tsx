// Hero illustration, adapted from the SeedlessPay hero: escrow and AI-check chips,
// a USDC coin travelling into the student's phone, a "Paid by Signoff" toast and the
// balance flipping from 0 to 25. Pure CSS, decorative, honours reduced motion.

const CheckSvg = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m6 12.5 4 4 8-9" />
  </svg>
);

export function HeroStage() {
  return (
    <div className="hs" role="img" aria-label="A client's USDC is held in escrow, the AI checks the work, and the money arrives in the student's wallet">
      <div className="hs-glow" />

      <div className="hs-chip hs-chip--ai">
        <span className="hs-chip-ic">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
          </svg>
        </span>
        <span className="hs-chip-text">
          <span className="hs-chip-label">AI review</span>
          <span className="hs-chip-main">4 of 4 criteria met</span>
        </span>
      </div>

      <div className="hs-chip hs-chip--escrow">
        <span className="hs-chip-ic">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
            <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
          </svg>
        </span>
        <span className="hs-chip-text">
          <span className="hs-chip-label">Escrow on Solana</span>
          <span className="hs-chip-main">25 USDC locked</span>
        </span>
      </div>

      <div className="hs-coin">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="hs-coin-face" src="/brands/usdc.svg" alt="" width={56} height={56} />
      </div>

      <div className="hs-phone">
        <span className="hs-btn hs-btn--power" />
        <span className="hs-btn hs-btn--vol1" />
        <span className="hs-btn hs-btn--vol2" />
        <div className="hs-screen">
          <div className="hs-glare" />
          <div className="hs-status"><span>9:41</span><span className="hs-status-ic"><i /><i /><i /></span></div>
          <div className="hs-notch" />
          <div className="hs-toast">
            <span className="hs-toast-ic"><CheckSvg /></span>
            <span>
              <span className="hs-toast-title">Paid by Signoff</span>
              <span className="hs-toast-sub">+25.00 USDC</span>
            </span>
          </div>
          <div className="hs-app-head">Signoff <span>· student</span></div>
          <p className="hs-app-label">Balance</p>
          <p className="hs-app-bal">
            <span className="hs-swap hs-swap--a">0.00</span>
            <span className="hs-swap hs-swap--b">25.00</span>
          </p>
          <p className="hs-app-unit">USDC on Solana</p>
          <ul className="hs-list">
            <li>
              <span>Café website</span>
              <span className="hs-tag">
                <span className="hs-swap hs-swap--a hs-tag--wait">Reviewing</span>
                <span className="hs-swap hs-swap--b hs-tag--paid">Paid</span>
              </span>
            </li>
            <li><span>Club poster</span><span className="hs-tag"><span className="hs-tag--paid">Paid</span></span></li>
            <li><span>Portfolio</span><span className="hs-tag"><span className="hs-tag--paid">Paid</span></span></li>
          </ul>
          <div className="hs-home" />
        </div>
      </div>
    </div>
  );
}
