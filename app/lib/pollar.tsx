"use client";

// Pollar wrapper for Signoff, ported from Susunaku's src/lib/pollar.tsx.
// Students log in with email (OTP), Pollar creates their wallet, and the
// Solana address becomes the escrow's payee. Students never sign a tx.


import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { PollarClient, type AuthState } from "@pollar/core";
import { POLLAR_KEY } from "./config";

export type PollarStatus = "no-key" | "initialising" | "signed-out" | "authenticating" | "ready" | "error";

/** A cash-out route from Pollar Ramps v3: Solana USDC to a fiat currency on a payment rail. */
export interface RampCorridor {
  key: string;
  country: string;
  currency: string;
  rail: string;
  asset: { code: string; identifier: string | null; chain: "STELLAR" | "POLYGON" | "SOLANA" };
  fiat: { currency: string; rail: RampRail; country: string };
  legs: string[];
}
type RampRail = "SPEI" | "PIX" | "PSE" | "ACH" | "BREB" | "QR" | "BANK_TRANSFER" | "CASH" | "CARD" | "HOSTED";
export interface RampQuoteView {
  amountIn: string;
  amountOut: string;
  currency: string;
  etaSeconds: number | null;
  legs: string[];
  fees: { amount: string; currency: string }[];
  expiresAt: string;
}
export interface RampQuoteResult {
  quotes: RampQuoteView[];
  rejected: string[];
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
  quoteOfframp: (route: RampCorridor, amount: number) => Promise<RampQuoteResult>;
}

const PollarCtx = createContext<Ctx | null>(null);

export function PollarProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<PollarStatus>(POLLAR_KEY ? "initialising" : "no-key");
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  const clientRef = useRef<PollarClient | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);

  useEffect(() => {
    if (!POLLAR_KEY) return;
    let client: PollarClient;
    try {
      // The Pollar application config controls its network and enabled chains.
      client = new PollarClient({ apiKey: POLLAR_KEY });
    } catch (error) {
      setStartupError(error instanceof Error ? error.message : "Pollar could not start.");
      setStatus("error");
      return;
    }
    clientRef.current = client;
    let cancelled = false;
    let initialized = false;

    const updateAuth = (state: AuthState) => {
      if (cancelled || (!initialized && state.step === "idle")) return;
      setAuth(state);
      if (state.step === "authenticated") {
        setAddress(client.getWallets().find((wallet) => wallet.chain === "SOLANA")?.address ?? null);
        setEmail(client.getUserProfile()?.mail ?? null);
        setStatus("ready");
      } else {
        setAddress(null);
        setEmail(null);
        if (state.step === "error") setStatus("error");
        else if (state.step === "idle") setStatus("signed-out");
        else setStatus("authenticating");
      }
    };

    const unsubscribe = client.onAuthStateChange(updateAuth);
    void client.ready().then(() => {
      initialized = true;
      updateAuth(client.getAuthState());
    }).catch((error: unknown) => {
      if (cancelled) return;
      setStartupError(error instanceof Error ? error.message : "Pollar could not start.");
      setStatus("error");
    });

    return () => {
      cancelled = true;
      unsubscribe();
      clientRef.current = null;
      client.destroy();
    };
  }, []);

  const beginEmail = useCallback(() => void clientRef.current?.beginEmailLogin(), []);
  const sendEmailCode = useCallback((email: string) => void clientRef.current?.sendEmailCode(email), []);
  const verifyEmailCode = useCallback((code: string) => void clientRef.current?.verifyEmailCode(code), []);
  const logout = useCallback(() => void clientRef.current?.logout(), []);

  // Pollar Ramps v3 (@pollar/core 0.12): list off-ramp routes, keep the ones that
  // start from Solana USDC, and quote them leg by leg.
  const loadCorridors = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return { list: [], live: false, note: "Pollar is not configured." };
    try {
      const { routes } = await client.getRampRoutes("OFFRAMP");
      const list: RampCorridor[] = routes
        .filter((r) => r.asset.chain === "SOLANA" && r.asset.code.toUpperCase() === "USDC")
        .map((r) => ({
          key: `${r.fiat.country}-${r.fiat.currency}-${r.fiat.rail}`,
          country: r.fiat.country,
          currency: r.fiat.currency,
          rail: r.fiat.rail,
          asset: { code: r.asset.code, identifier: r.asset.identifier, chain: r.asset.chain },
          fiat: { currency: r.fiat.currency, rail: r.fiat.rail, country: r.fiat.country },
          legs: r.legs,
        }));
      return {
        list,
        live: true,
        note: list.length ? null : "This Pollar app has no cash-out route for Solana USDC yet.",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      return { list: [], live: false, note: `Could not load Pollar cash-out routes. ${message}` };
    }
  }, []);

  const quoteOfframp = useCallback(async (route: RampCorridor, amount: number): Promise<RampQuoteResult> => {
    const client = clientRef.current;
    if (!client) throw new Error("Pollar is not configured");
    const res = await client.quoteRamp({
      direction: "OFFRAMP",
      fiat: route.fiat,
      asset: route.asset,
      // "in": the amount is what the student sends (USDC), not what they receive.
      amount: { value: amount.toFixed(2), denomination: "in" },
    });
    return {
      quotes: res.quotes.map((q) => ({
        amountIn: q.amountIn,
        amountOut: q.amountOut,
        currency: route.currency,
        etaSeconds: q.etaSeconds,
        legs: q.legs.map((l) => l.kind),
        fees: q.legs.flatMap((l) => l.providerFees.map((f) => ({ amount: f.amount, currency: f.currency }))),
        expiresAt: q.expiresAt,
      })),
      rejected: res.rejected.map((r) => r.failure.detail ?? r.failure.code),
    };
  }, []);

  const value: Ctx = {
    status,
    authStep: auth?.step ?? "none",
    message: auth && "message" in auth ? auth.message ?? null : startupError,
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
