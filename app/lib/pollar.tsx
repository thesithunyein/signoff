"use client";

// Pollar wrapper for Signoff, ported from Susunaku's src/lib/pollar.tsx.
// Students log in with email (OTP), Pollar creates their wallet, and the
// Solana address becomes the escrow's payee. Students never sign a tx.
//
// VERIFY against node_modules/@pollar/core types before the demo:
//   1. the PollarClient option that selects Solana (Susunaku used `stellarNetwork`)
//   2. the wallet `chain` value for Solana (matched loosely below)
//   3. ramp quote shape for Solana USDC

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { PollarClient, type AuthState } from "@pollar/core";
import { POLLAR_KEY } from "./config";

export type PollarStatus = "no-key" | "initialising" | "signed-out" | "authenticating" | "ready" | "error";

export interface RampCorridor {
  code: string;
  currency: string | null;
}
export interface RampQuoteView {
  provider: string;
  rail: string;
  fee: number | null;
  feeCurrency: string | null;
  rate: number | null;
  estimatedTime: string | null;
  recommended: boolean;
}

interface Ctx {
  status: PollarStatus;
  authStep: AuthState["step"] | "none";
  message: string | null;
  address: string | null;
  email: string | null;
  beginEmail: () => void;
  sendEmailCode: (email: string) => void;
  verifyEmailCode: (code: string) => void;
  logout: () => void;
  loadCorridors: () => Promise<{ list: RampCorridor[]; live: boolean; note: string | null }>;
  quoteOfframp: (a: { country: string; currency: string; amount: number }) => Promise<RampQuoteView[]>;
}

const PollarCtx = createContext<Ctx | null>(null);

export function PollarProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<PollarStatus>(POLLAR_KEY ? "initialising" : "no-key");
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  const client = useMemo(() => {
    if (!POLLAR_KEY || typeof window === "undefined") return null;
    try {
      // VERIFY (1): add the Solana network option here if the SDK requires one.
      return new PollarClient({ apiKey: POLLAR_KEY } as ConstructorParameters<typeof PollarClient>[0]);
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!client) {
      setStatus(POLLAR_KEY ? "error" : "no-key");
      return;
    }
    let cancelled = false;

    const sync = () => {
      try {
        const wallets = client.getWallets() as { chain?: string; address?: string }[];
        // VERIFY (2): exact Solana chain value.
        const sol = wallets.find((w) => String(w.chain ?? "").toUpperCase().includes("SOL"));
        setAddress(sol?.address ?? null);
      } catch {
        setAddress(null);
      }
      try {
        setEmail(client.getUserProfile()?.mail ?? null);
      } catch {
        setEmail(null);
      }
    };

    const off = client.onAuthStateChange((state) => {
      if (cancelled) return;
      setAuth(state);
      if (state.step === "authenticated") {
        setStatus("ready");
        sync();
      } else if (state.step === "error") {
        setStatus("error");
      } else if (state.step === "idle") {
        setStatus("signed-out");
        setAddress(null);
        setEmail(null);
      } else {
        setStatus("authenticating");
      }
    });

    client
      .ready()
      .then(() => {
        if (cancelled) return;
        const current = client.getAuthState();
        setAuth(current);
        if (current.step === "authenticated") {
          setStatus("ready");
          sync();
        } else setStatus("signed-out");
      })
      .catch(() => !cancelled && setStatus("error"));

    return () => {
      cancelled = true;
      off();
      try {
        client.destroy();
      } catch {
        /* already torn down */
      }
    };
  }, [client]);

  const beginEmail = useCallback(() => void client?.beginEmailLogin(), [client]);
  const sendEmailCode = useCallback((m: string) => void client?.sendEmailCode(m), [client]);
  const verifyEmailCode = useCallback((c: string) => void client?.verifyEmailCode(c), [client]);
  const logout = useCallback(() => void client?.logout(), [client]);

  const loadCorridors = useCallback(async () => {
    const fallback: RampCorridor[] = [
      { code: "BO", currency: "BOB" },
      { code: "BR", currency: "BRL" },
      { code: "CO", currency: "COP" },
      { code: "MX", currency: "MXN" },
    ];
    if (!client) return { list: fallback, live: false, note: "Pollar is not configured." };
    try {
      const content = (await Promise.race([
        client.getRampCountries() as Promise<{ countries?: { code?: string; currency?: string | null }[] }>,
        new Promise<null>((r) => setTimeout(() => r(null), 8000)),
      ])) as { countries?: { code?: string; currency?: string | null }[] } | null;
      if (Array.isArray(content?.countries) && content!.countries!.length) {
        return {
          list: content!.countries!.map((c) => ({ code: String(c.code ?? ""), currency: c.currency ?? null })),
          live: true,
          note: null,
        };
      }
      return { list: fallback, live: false, note: "Live corridor list unavailable; showing Pollar's documented corridors." };
    } catch (e) {
      return { list: fallback, live: false, note: `Live corridor list unavailable (${e instanceof Error ? e.message : "error"}).` };
    }
  }, [client]);

  const quoteOfframp = useCallback(
    async (a: { country: string; currency: string; amount: number }) => {
      if (!client) throw new Error("Pollar is not configured");
      const content = (await client.getRampsQuote({
        country: a.country,
        currency: a.currency,
        amount: a.amount,
        direction: "offramp",
      } as Parameters<PollarClient["getRampsQuote"]>[0])) as { quotes?: Record<string, unknown>[] };
      const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
      const str = (v: unknown) => (typeof v === "string" && v ? v : null);
      return (content?.quotes ?? []).map((q) => ({
        provider: String(q.provider ?? ""),
        rail: String(q.rail ?? ""),
        fee: num(q.fee),
        feeCurrency: str(q.feeCurrency),
        rate: num(q.rate),
        estimatedTime: str(q.estimatedTime),
        recommended: Boolean(q.recommended),
      }));
    },
    [client]
  );

  const value: Ctx = {
    status,
    authStep: auth?.step ?? "none",
    message: auth && "message" in auth ? String((auth as { message?: string }).message ?? "") || null : null,
    address,
    email,
    beginEmail,
    sendEmailCode,
    verifyEmailCode,
    logout,
    loadCorridors,
    quoteOfframp,
  };
  return <PollarCtx.Provider value={value}>{children}</PollarCtx.Provider>;
}

export function usePollar() {
  const ctx = useContext(PollarCtx);
  if (!ctx) throw new Error("usePollar must be used inside PollarProvider");
  return ctx;
}
