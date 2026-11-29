"use client";

import { useEffect, useRef, useState } from "react";

type V3 = [number, number, number];
type Shape = { v: V3[]; e: [number, number][] };

const RING: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

const CUBE: Shape = {
  v: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
  e: RING,
};
const OCTA: Shape = {
  v: [[1.1, 0, 0], [-1.1, 0, 0], [0, 1.35, 0], [0, -1.35, 0], [0, 0, 1.1], [0, 0, -1.1]],
  e: [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [4, 3], [3, 5], [5, 2]],
};
const TETRA: Shape = {
  v: [[0, 1.3, 0], [-1.2, -0.75, -0.7], [1.2, -0.75, -0.7], [0, -0.75, 1.4]],
  e: [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [3, 1]],
};
const FRUSTUM: Shape = {
  v: [[-0.6, 1, -0.6], [0.6, 1, -0.6], [0.6, 1, 0.6], [-0.6, 1, 0.6], [-1.2, -0.9, -1.2], [1.2, -0.9, -1.2], [1.2, -0.9, 1.2], [-1.2, -0.9, 1.2]],
  e: RING,
};

const INPUTS = ["Brief → acceptance criteria", "USDC from the client", "Delivered page URL"];
const OUTCOMES = ["Paid: the student gets USDC", "Disputed: the arbiter decides", "Refunded: deadline passed"];
const STAGES = [
  { k: "Lock", t: "Funds held by the program", d: "USDC moves into a vault only the program controls.", shape: CUBE, col: 1, row: 1 },
  { k: "Review", t: "Every criterion, with evidence", d: "Firecrawl reads the page; the AI quotes proof for each item.", shape: OCTA, col: 1, row: 2 },
  { k: "Attest", t: "Verdict hashed on-chain", d: "The verdict and its hashes are written to Solana.", shape: TETRA, col: 2, row: 1 },
  { k: "Release", t: "Paid when the window closes", d: "If nobody disputes, the program pays the student.", shape: FRUSTUM, col: 2, row: 2 },
];
const LINKS: [string, string, "v" | "h"][] = [
  ["in0", "s0", "h"], ["in1", "s0", "h"], ["in2", "s1", "h"],
  ["s0", "s1", "v"], ["s1", "s2", "h"], ["s2", "s3", "v"],
  ["s3", "out0", "h"], ["s3", "out1", "h"], ["s3", "out2", "h"],
];

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function WireShape({ shape, active }: { shape: Shape; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const size = 112;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;
    let t = Math.random() * 6;
    const draw = () => {
      ctx.clearRect(0, 0, size, size);
      const ay = t * 0.55;
      const ax = 0.45 + Math.sin(t * 0.35) * 0.22;
      const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
      const pts = shape.v.map(([x, y, z]) => {
        const x1 = x * cy + z * sy;
        const z1 = -x * sy + z * cy;
        const y1 = y * cx - z1 * sx;
        const z2 = y * sx + z1 * cx;
        const p = (3.4 / (z2 + 4.4)) * 30;
        return [size / 2 + x1 * p, size / 2 - y1 * p];
      });
      ctx.strokeStyle = getComputedStyle(canvas).color;
      ctx.lineWidth = 1.2;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (const [a, b] of shape.e) {
        ctx.moveTo(pts[a][0], pts[a][1]);
        ctx.lineTo(pts[b][0], pts[b][1]);
      }
      ctx.stroke();
    };

    if (reducedMotion()) {
      draw();
      return;
    }
    const loop = () => {
      t += 0.007;
      draw();
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      if (entry.isIntersecting) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [shape]);

  return <canvas ref={ref} className={`wire${active ? " wire-active" : ""}`} width={112} height={112} aria-hidden />;
}

/** How it works: inputs → four stages (rotating wireframes) → outcomes, with live connectors. */
export function Pipeline() {
  const wrap = useRef<HTMLDivElement>(null);
  const nodes = useRef<Record<string, HTMLElement | null>>({});
  const [paths, setPaths] = useState<{ id: string; to: string; d: string }[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (reducedMotion()) return;
    const id = setInterval(() => setActive((a) => (a + 1) % STAGES.length), 2600);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => {
      const base = el.getBoundingClientRect();
      const box = (k: string) => {
        const n = nodes.current[k];
        if (!n) return null;
        const r = n.getBoundingClientRect();
        return {
          l: r.left - base.left,
          r: r.right - base.left,
          t: r.top - base.top,
          b: r.bottom - base.top,
          cx: r.left - base.left + r.width / 2,
          cy: r.top - base.top + r.height / 2,
        };
      };
      const out: { id: string; to: string; d: string }[] = [];
      for (const [a, b, mode] of LINKS) {
        const A = box(a);
        const B = box(b);
        if (!A || !B) continue;
        let d: string;
        if (mode === "v") {
          d = `M ${A.cx} ${A.b} L ${B.cx} ${B.t}`;
        } else {
          const dx = Math.max(20, (B.l - A.r) / 2);
          d = `M ${A.r} ${A.cy} C ${A.r + dx} ${A.cy}, ${B.l - dx} ${B.cy}, ${B.l} ${B.cy}`;
        }
        out.push({ id: `${a}-${b}`, to: b, d });
      }
      setPaths(out);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="pipe" ref={wrap}>
      <svg className="pipe-lines" aria-hidden>
        {paths.map((p) => (
          <g key={p.id}>
            <path d={p.d} className="pl-base" />
            <path d={p.d} className={`pl-flow${p.to === `s${active}` ? " on" : ""}`} />
          </g>
        ))}
      </svg>

      <div className="pipe-io">
        <span className="pipe-label">Inputs</span>
        {INPUTS.map((t, i) => (
          <div
            key={t}
            className="pipe-chip"
            ref={(el) => {
              nodes.current[`in${i}`] = el;
            }}
          >
            {t}
          </div>
        ))}
      </div>

      <div className="pipe-stages">
        {STAGES.map((s, i) => (
          <div
            key={s.k}
            className={`pipe-card${active === i ? " is-active" : ""}`}
            style={{ gridColumn: s.col, gridRow: s.row }}
            ref={(el) => {
              nodes.current[`s${i}`] = el;
            }}
          >
            <span className="pipe-k">{s.k}</span>
            <WireShape shape={s.shape} active={active === i} />
            <h3>{s.t}</h3>
            <p>{s.d}</p>
          </div>
        ))}
      </div>

      <div className="pipe-io">
        <span className="pipe-label">Outcomes</span>
        {OUTCOMES.map((t, i) => (
          <div
            key={t}
            className="pipe-chip"
            ref={(el) => {
              nodes.current[`out${i}`] = el;
            }}
          >
            {t}
          </div>
        ))}
      </div>
    </div>
  );
}
