import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { formatRand } from "@/lib/phone-images";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { title: "Track your order | Gadget Zone ZA" },
      {
        name: "description",
        content: "Check the delivery progress of your Gadget Zone ZA iPhone order with your order reference.",
      },
      { property: "og:title", content: "Track your order | Gadget Zone ZA" },
      { property: "og:description", content: "Follow your iPhone order from payment to delivery." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackPage,
});

type TrackResult = {
  reference: string;
  customer_name: string;
  status: string;
  tracking_code: string | null;
  tracking_note: string | null;
  total_zar: number;
  items: unknown;
  created_at: string;
  tracking_updated_at: string | null;
};

const STEPS = ["paid", "packed", "shipped", "out-for-delivery", "delivered"];

const LABELS: Record<string, string> = {
  new: "Order placed",
  "awaiting-payment": "Waiting for payment",
  paid: "Payment received",
  packed: "Packed and ready",
  shipped: "Shipped",
  "out-for-delivery": "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  "payment-failed": "Payment not completed",
};

function TrackPage() {
  const [reference, setReference] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackResult | null>(null);

  async function lookup() {
    setBusy(true);
    setError(null);
    setOrder(null);
    const { data, error: rpcError } = await supabase.rpc("track_order", {
      _reference: reference.trim(),
      _phone: phone.trim(),
    });
    setBusy(false);
    if (rpcError) {
      setError("Something went wrong. Please try again.");
      return;
    }
    const row = (data as TrackResult[] | null)?.[0];
    if (!row) {
      setError("We could not find an order with that reference and phone number.");
      return;
    }
    setOrder(row);
  }

  const stepIndex = order ? STEPS.indexOf(order.status) : -1;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-12">
        <h1 className="text-4xl font-bold">Track your order</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Enter the 8-character order reference from your confirmation and the phone number you used at checkout.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Order reference"
            aria-label="Order reference"
            className="h-12 rounded-xl border border-border bg-secondary px-4 text-sm outline-none focus:border-brand"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone number"
            aria-label="Phone number"
            className="h-12 rounded-xl border border-border bg-secondary px-4 text-sm outline-none focus:border-brand"
          />
        </div>
        <button
          onClick={lookup}
          disabled={busy}
          className="mt-4 h-12 w-full rounded-xl bg-brand px-6 text-sm font-semibold text-primary-foreground disabled:opacity-60 sm:w-48"
        >
          {busy ? "Checking…" : "Track order"}
        </button>

        {error && <p className="mt-6 rounded-xl bg-secondary p-4 text-sm text-muted-foreground">{error}</p>}

        {order && (
          <section className="mt-8 rounded-2xl border border-border p-6">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              Reference {order.reference.toUpperCase()}
            </p>
            <h2 className="mt-1 text-2xl font-bold">{LABELS[order.status] ?? order.status}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Placed {new Date(order.created_at).toLocaleDateString("en-ZA")} · {formatRand(order.total_zar)}
            </p>

            <ol className="mt-6 space-y-3">
              {STEPS.map((s, i) => (
                <li key={s} className="flex items-center gap-3 text-sm">
                  <span
                    className={`h-3 w-3 rounded-full ${
                      stepIndex >= i ? "bg-brand" : "bg-border"
                    }`}
                  />
                  <span className={stepIndex >= i ? "font-semibold" : "text-muted-foreground"}>{LABELS[s]}</span>
                </li>
              ))}
            </ol>

            {order.tracking_code && (
              <p className="mt-6 text-sm">
                Courier tracking number: <span className="font-mono font-semibold">{order.tracking_code}</span>
              </p>
            )}
            {order.tracking_note && <p className="mt-2 text-sm text-muted-foreground">{order.tracking_note}</p>}

            <ul className="mt-6 space-y-1 text-xs text-muted-foreground">
              {(Array.isArray(order.items) ? (order.items as Array<Record<string, unknown>>) : []).map((it, idx) => (
                <li key={idx}>
                  {String(it["qty"])} × {String(it["model"])} — {String(it["storage"])}, {String(it["color"])}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
