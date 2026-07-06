import crypto from "node:crypto";

import { logger } from "../../lib/logger";

export interface PayoutResult {
  providerRef: string;
  status: "processing" | "paid" | "failed";
}

export interface PaymentProvider {
  createPayout(input: {
    vpa: string | null;
    amountPaise: number;
    reference: string;
  }): Promise<PayoutResult>;
}

/** Dev provider — no money moves; the payout is instantly "paid". */
class DevPaymentProvider implements PaymentProvider {
  async createPayout({ amountPaise, reference }: {
    vpa: string | null;
    amountPaise: number;
    reference: string;
  }): Promise<PayoutResult> {
    logger.info({ amountPaise, reference }, "[dev] UPI payout (not really sent)");
    return { providerRef: `pay_dev_${reference.slice(0, 8)}`, status: "paid" };
  }
}

/**
 * RazorpayX UPI payout (scaffold). Enable with RAZORPAYX_KEY_ID /
 * RAZORPAYX_KEY_SECRET / RAZORPAYX_ACCOUNT_NUMBER. Real integration also needs a
 * fund-account per worker VPA; kept minimal here.
 */
class RazorpayXPaymentProvider implements PaymentProvider {
  constructor(
    private keyId: string,
    private keySecret: string,
    private accountNumber: string,
  ) {}

  async createPayout({ vpa, amountPaise, reference }: {
    vpa: string | null;
    amountPaise: number;
    reference: string;
  }): Promise<PayoutResult> {
    const auth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64");
    const res = await fetch("https://api.razorpay.com/v1/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Basic ${auth}` },
      body: JSON.stringify({
        account_number: this.accountNumber,
        amount: amountPaise,
        currency: "INR",
        mode: "UPI",
        purpose: "payout",
        fund_account: {
          account_type: "vpa",
          vpa: { address: vpa },
          contact: { name: "Kaam Hai worker", type: "employee" },
        },
        reference_id: reference,
        queue_if_low_balance: true,
      }),
    });
    if (!res.ok) {
      logger.error({ status: res.status }, "RazorpayX payout failed");
      return { providerRef: reference, status: "failed" };
    }
    const data = (await res.json()) as { id: string; status: string };
    return {
      providerRef: data.id,
      status: data.status === "processed" ? "paid" : "processing",
    };
  }
}

function select(): PaymentProvider {
  const keyId = process.env["RAZORPAYX_KEY_ID"];
  const keySecret = process.env["RAZORPAYX_KEY_SECRET"];
  const account = process.env["RAZORPAYX_ACCOUNT_NUMBER"];
  if (keyId && keySecret && account) {
    return new RazorpayXPaymentProvider(keyId, keySecret, account);
  }
  return new DevPaymentProvider();
}

export const paymentProvider: PaymentProvider = select();

/**
 * Verify a Razorpay webhook HMAC. In dev (no secret) we accept. NOTE: production
 * signature checks require the *raw* request body; this route would then need
 * an express.raw() body parser rather than express.json().
 */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | undefined,
): boolean {
  const secret = process.env["RAZORPAY_WEBHOOK_SECRET"];
  if (!secret) return true;
  if (!signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
