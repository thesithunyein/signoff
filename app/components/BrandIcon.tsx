"use client";

import { useState } from "react";

/**
 * Shows /brands/<slug>.svg (an official logo the owner added from that brand's kit)
 * and falls back to a simple glyph tile until that file exists.
 */
export function BrandIcon({ slug, glyph, name }: { slug: string; glyph: string; name: string }) {
  const [ok, setOk] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <span className={`bw-icon${ok ? " bw-icon-logo" : ""}`} data-brand={slug} aria-hidden>
      {!ok && glyph}
      {!failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/brands/${slug}.svg`}
          alt={name}
          width={32}
          height={32}
          onLoad={() => setOk(true)}
          onError={() => setFailed(true)}
          style={{ display: ok ? "block" : "none" }}
        />
      )}
    </span>
  );
}
