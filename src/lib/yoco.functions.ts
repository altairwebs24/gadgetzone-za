import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

type YocoCheckout = {
  id: string;
  redirectUrl?: string;
  status?: string;
  amount?: number;
  metadata?: { orderId?: string };
};

async function yocoFetch(path: string, init?: RequestInit): Promise<YocoCheckout> {
  const secret = process.env["YOCO_SECRET_KEY"];
  if (!secret) throw new Error("Card payments are not configured yet.");
  const res = await fetch(`https://payments.yoco.com/api/checkouts${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${secret}`,
      ...(init?.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    console.error("Yoco API error", res.status, body);
    throw new Error("Could not start card payment. Please try again.");
  }
  return body as unknown as YocoCheckout;
}

export const startYocoCheckout = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ orderId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data }) => {
    // Never trust client-supplied amounts: look up the order server-side.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select("id, total_zar, status")
      .eq("id", data.orderId)
      .single();
    if (error || !order) throw new Error("Order not found.");

    const origin = "https://gadgetzone-za.lovable.app";
    const checkout = await yocoFetch("", {
      method: "POST",
      body: JSON.stringify({
        amount: Math.round(order.total_zar * 100),
        currency: "ZAR",
        successUrl: `${origin}/payment?order=${order.id}&result=success`,
        cancelUrl: `${origin}/payment?order=${order.id}&result=cancelled`,
        failureUrl: `${origin}/payment?order=${order.id}&result=failed`,
        metadata: { orderId: order.id },
      }),
    });

    await supabaseAdmin
      .from("orders")
      .update({ status: "awaiting-payment" })
      .eq("id", order.id)
      .eq("status", "new");

    if (!checkout.redirectUrl) throw new Error("Could not start card payment.");
    return { redirectUrl: checkout.redirectUrl, checkoutId: checkout.id };
  });

export const finishYocoCheckout = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        orderId: z.string().uuid(),
        result: z.enum(["success", "cancelled", "failed"]),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const status =
      data.result === "success"
        ? "paid"
        : data.result === "cancelled"
          ? "new"
          : "payment-failed";
    const { data: updated } = await supabaseAdmin
      .from("orders")
      .update({ status })
      .eq("id", data.orderId)
      .select("total_zar, customer_name")
      .single();
    return {
      status,
      totalZar: updated?.total_zar ?? null,
      customerName: updated?.customer_name ?? null,
    };
  });
