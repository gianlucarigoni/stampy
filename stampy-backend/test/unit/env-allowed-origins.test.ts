import { describe, expect, it } from "vitest";
import { envSchema } from "../../src/config/env";

const base = {
  DATABASE_URL: "postgres://u:p@localhost:5432/db",
  WALLET_ISSUER_ID: "123",
  WALLET_SERVICE_ACCOUNT_EMAIL: "sa@example.iam.gserviceaccount.com",
  WALLET_SERVICE_ACCOUNT_KEY_PATH: "./secrets/key.json",
  OTP_HMAC_SECRET: "segreto",
};

const parse = (ALLOWED_ORIGINS?: string) => envSchema.safeParse({ ...base, ALLOWED_ORIGINS });

describe("env: ALLOWED_ORIGINS", () => {
  it("assente → lista vuota", () => {
    const r = parse(undefined);
    expect(r.success && r.data.ALLOWED_ORIGINS).toEqual([]);
  });

  it("stringa vuota (chiave senza valore nel .env) → lista vuota", () => {
    const r = parse("");
    expect(r.success && r.data.ALLOWED_ORIGINS).toEqual([]);
  });

  it("'http://localhost:5173, http://192.168.1.61:5173' → due origin, spazi tolti", () => {
    const r = parse("http://localhost:5173, http://192.168.1.61:5173");
    expect(r.success && r.data.ALLOWED_ORIGINS).toEqual(["http://localhost:5173", "http://192.168.1.61:5173"]);
  });

  it("normalizza e toglie i duplicati: con e senza slash finale → una sola origin", () => {
    const r = parse("http://localhost:5173/,http://localhost:5173");
    expect(r.success && r.data.ALLOWED_ORIGINS).toEqual(["http://localhost:5173"]);
  });

  it("un valore non URL ('pippo') → configurazione non valida", () => {
    expect(parse("pippo").success).toBe(false);
  });

  it("'*' → configurazione non valida (mai wildcard)", () => {
    expect(parse("*").success).toBe(false);
  });
});
