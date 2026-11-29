"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Shows /brands/<slug>.svg, or /brands/<slug>.png if there is no SVG (official logos
 * the owner added from each brand's kit), and falls back to a simple glyph tile.
 */
export function BrandIcon({ slug, glyph, name }: { slug: string; glyph: string; name: string }) {
  const [ok, setOk] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ext, setExt] = useState<"svg" | "png">("svg");
  const miss = () => (ext === "svg" ? setExt("png") : setFailed(true));
  const imgRef = useRef<HTMLImageElement>(null);

  // The <img> is server-rendered, so it often finishes loading (or failing)
  // before React hydrates and attaches onLoad/onError. Check its state on mount.
  useEffect(() => {
    const img = imgRef.current;
    if (!img || !img.complete) return;
    if (img.naturalWidth > 0) setOk(true);
    else setExt("png");
  }, []);

  return (
    <span className={`bw-icon${ok ? " bw-icon-logo" : ""}`} data-brand={slug} aria-hidden>
      {!ok && glyph}
      {!failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={ext}
          ref={imgRef}
          src={`/brands/${slug}.${ext}`}
          alt={name}
          width={32}
          height={32}
          onLoad={() => setOk(true)}
          onError={miss}
          style={{ display: ok ? "block" : "none" }}
        />
      )}
    </span>
  );
}
