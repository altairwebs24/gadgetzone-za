import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const YOCO_API = "https://payments.yoco.com/api/checkouts";

const startSchema = z.object({
  orderId: z.string().uuid(),
  amountCents: z.number().int().min(200).max(100_000_000),
  portion: z.enum(["deposit", "full"]),
  origin: z.string().url(),
});

/** Create a Yoco checkout for an existing order and return the hosted payment URL. */
export const startYocoCheckout = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => startSchema.parse(data))
  .handler(async ({ data }) => {
    const secret = process.env["YOCO_SECRET_KEY"];
    if (!secret) return { error: "Card payments are not configured yet." as string, url: null };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("id, total_zar")
      .eq("id", data.orderId)
      .maybeSingle();
    if (!order) return { error: "Order not found.", url: null };

    // Never trust the client amount: recompute from the stored order total.
    const full = order.total_zar * 100;
    const amount = data.portion === "deposit" ? Math.round(full / 2) : full;

    const res = await fetch(YOCO_API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `${order.id}-${data.portion}-${Date.now()}`,
      },
      body: JSON.stringify({
        amount,
        currency: "ZAR",
        successUrl: `${data.origin}/payment?order=${order.id}&result=success`,
        cancelUrl: `${data.origin}/payment?order=${order.id}&result=cancelled`,
        failureUrl: `${data.origin}/payment?order=${order.id}&result=failed`,
        metadata: { orderId: order.id, portion: data.portion },
      }),
    });

    if (!res.ok) {
      console.error("Yoco checkout failed", res.status, await res.text());
      return { error: "Could not start the card payment. Please try again.", url: null };
    }

    const json = (await res.json()) as { id?: string; redirectUrl?: string };
    if (!json.redirectUrl) return { error: "Yoco did not return a payment link.", url: null };

    await supabaseAdmin
      .from("orders")
      .update({ status: data.portion === "deposit" ? "awaiting-deposit" : "awaiting-payment" })
      .eq("id", order.id);

    return { error: null as string | null, url: json.redirectUrl };
  });

/** Called by the return page: mark the order paid/failed based on the redirect result. */
export const finishYocoCheckout = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        result: z.enum(["success", "cancelled", "failed"]),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("id, status, total_zar")
      .eq("id", data.orderId)
      .maybeSingle();
    if (!order) return { ok: false, status: null as string | null, total: 0 };

    let status = order.status;
    if (data.result === "success") {
      status = order.status === "awaiting-deposit" ? "deposit-paid" : "paid";
    } else if (order.status.startsWith("awaiting")) {
      status = data.result === "cancelled" ? "new" : "payment-failed";
    }

    if (status !== order.status) {
      await supabaseAdmin.from("orders").update({ status }).eq("id", order.id);
    }
    return { ok: true, status, total: order.total_zar };
  });
