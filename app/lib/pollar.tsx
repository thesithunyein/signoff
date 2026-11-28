"use client";

// Pollar wrapper for Signoff, ported from Susunaku's src/lib/pollar.tsx.
// Students log in with email (OTP), Pollar creates their wallet, and the
// Solana address becomes the escrow's payee. Students never sign a tx.


import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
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

  const loadCorridors = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return { list: [], live: false, note: "Pollar is not configured." };
    try {
      const { countries } = await client.getRampCountries();
      return { list: countries, live: true, note: countries.length ? null : "Pollar returned no cash-out countries." };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      return { list: [], live: false, note: `Could not load Pollar cash-out countries. ${message}` };
    }
  }, []);

  const quoteOfframp = useCallback(async (args: { country: string; currency: string; amount: number }) => {
    const client = clientRef.current;
    if (!client) throw new Error("Pollar is not configured");
    const { quotes } = await client.getRampsQuote({
      ...args,
      amountDenomination: "crypto",
      chain: "SOLANA",
      direction: "offramp",
    });
    return quotes.map(({ provider, rail, fee, feeCurrency, rate, estimatedTime, recommended }) => ({
      provider, rail, fee, feeCurrency, rate, estimatedTime, recommended,
    }));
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
