import type { ConfigService } from "@nestjs/config";
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import type { Environment } from "../../config/environment";
import { SePayPaymentProvider } from "./sepay-payment.provider";

const secret = "s".repeat(32);
const config = (values: Partial<Environment>) =>
  ({ get: (key: keyof Environment) => values[key] }) as ConfigService<
    Environment,
    true
  >;

const payload = {
  id: 42,
  gateway: "TestBank",
  transactionDate: "2026-10-08 10:00:00",
  accountNumber: "0123456789",
  subAccount: "",
  code: "FAR123",
  content: "FAR123 payment",
  transferType: "in" as const,
  description: "test",
  transferAmount: 329000,
  accumulated: 1000000,
  referenceCode: "TEST-42",
};

function signed(provider: SePayPaymentProvider, body = payload) {
  const raw = Buffer.from(JSON.stringify(body));
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = `sha256=${createHmac("sha256", secret)
    .update(`${timestamp}.`)
    .update(raw)
    .digest("hex")}`;
  return provider.verifyWebhook(raw, signature, timestamp, body);
}

describe("SePayPaymentProvider", () => {
  it("matches the configured bank ignoring case and spacing only", () => {
    const provider = new SePayPaymentProvider(
      config({ SEPAY_ENABLED: true, SEPAY_BANK_NAME: "MB Bank" }),
    );
    expect(provider.isExpectedBank("MBBank")).toBe(true);
    expect(provider.isExpectedBank("mbbank")).toBe(true);
    expect(provider.isExpectedBank("Vietcombank")).toBe(false);
    expect(provider.isExpectedBank("")).toBe(false);
  });

  it("rejects malformed timestamps before attempting HMAC verification", () => {
    const provider = new SePayPaymentProvider(
      config({
        SEPAY_ENABLED: true,
        SEPAY_BANK_NAME: "TestBank",
        SEPAY_ACCOUNT_NUMBER: "0123456789",
        SEPAY_ACCOUNT_HOLDER: "FARTA TEST",
        SEPAY_WEBHOOK_SECRET: secret,
        SEPAY_WEBHOOK_TOLERANCE_SECONDS: 300,
      }),
    );

    expect(() =>
      provider.verifyWebhook(
        Buffer.from(JSON.stringify(payload)),
        `sha256=${"0".repeat(64)}`,
        "123",
        payload,
      ),
    ).toThrowError(/Webhook authentication failed/);
  });

  it("normalizes bank and account fields from a signed event", () => {
    const provider = new SePayPaymentProvider(
      config({
        SEPAY_ENABLED: true,
        SEPAY_BANK_NAME: "TestBank",
        SEPAY_ACCOUNT_NUMBER: "0123456789",
        SEPAY_ACCOUNT_HOLDER: "FARTA TEST",
        SEPAY_WEBHOOK_SECRET: secret,
        SEPAY_WEBHOOK_TOLERANCE_SECONDS: 300,
      }),
    );

    expect(signed(provider)).toMatchObject({
      bankName: "TestBank",
      accountNumber: "0123456789",
      reference: "FAR123",
      currency: "VND",
    });
  });

  it("preserves the normalized VND currency invariant", () => {
    const provider = new SePayPaymentProvider(
      config({
        SEPAY_ENABLED: true,
        SEPAY_BANK_NAME: "TestBank",
        SEPAY_ACCOUNT_NUMBER: "0123456789",
        SEPAY_ACCOUNT_HOLDER: "FARTA TEST",
        SEPAY_WEBHOOK_SECRET: secret,
        SEPAY_WEBHOOK_TOLERANCE_SECONDS: 300,
      }),
    );

    const event = signed(provider);
    expect(event.currency).toBe("VND");
  });
});
