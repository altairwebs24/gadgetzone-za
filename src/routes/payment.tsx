import { useEffect, useState } from "react";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { finishYocoCheckout } from "@/lib/yoco.functions";
import { useCart } from "@/lib/cart";
import { formatRand, whatsappLink } from "@/lib/phone-images";

type Search = { order?: string | undefined; result?: "success" | "cancelled" | "failed" | undefined };

export const Route = createFileRoute("/payment")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    order: typeof search["order"] === "string" ? search["order"] : undefined,
    result:
      search["result"] === "success" || search["result"] === "cancelled" || search["result"] === "failed"
        ? search["result"]
        : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Payment status | Gadget Zone ZA" },
      { name: "description", content: "Your Gadget Zone ZA card payment status and next steps." },
      { property: "og:title", content: "Payment status | Gadget Zone ZA" },
      { property: "og:description", content: "Card payment result for your iPhone order." },
      { property: "og:type", content: "website" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PaymentPage,
});

function PaymentPage() {
  const { order, result } = useSearch({ from: "/payment" });
  const { clear } = useCart();
  const [state, setState] = useState<{ loading: boolean; status: string | null; total: number }>({
    loading: true,
    status: null,
    total: 0,
  });

  useEffect(() => {
    if (!order || !result) {
      setState({ loading: false, status: null, total: 0 });
      return;
    }
    finishYocoCheckout({ data: { orderId: order, result } })
      .then((r) => {
        setState({ loading: false, status: r.status, total: r.total });
        if (result === "success") clear();
      })
      .catch(() => setState({ loading: false, status: null, total: 0 }));
  }, [order, result, clear]);

  const success = result === "success";

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-20 text-center">
        {state.loading ? (
          <p className="text-sm text-muted-foreground">Confirming your payment…</p>
        ) : success ? (
          <>
            <h1 className="text-4xl font-bold">Payment received</h1>
            <p className="mt-4 text-sm text-muted-foreground">
              Thank you! Your order is confirmed
              {state.total ? ` (order total ${formatRand(state.total)})` : ""}. We&apos;ll contact you on WhatsApp with
              delivery details — usually 2–3 working days nationwide.
            </p>
            {order && (
              <p className="mt-4 text-sm">
                Your order reference is{" "}
                <span className="font-mono font-bold uppercase">{order.slice(-8)}</span> — keep it to track your
                delivery.
              </p>
            )}
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to="/track"
                className="inline-block rounded-full bg-brand px-6 py-3 text-sm font-semibold text-primary-foreground"
              >
                Track my order
              </Link>
              <a
                href={whatsappLink("Hi Gadget Zone ZA, I just paid for my order online.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block rounded-full bg-ink px-6 py-3 text-sm font-semibold text-background"
              >
                Message us on WhatsApp
              </a>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-4xl font-bold">
              {result === "cancelled" ? "Payment cancelled" : "Payment not completed"}
            </h1>
            <p className="mt-4 text-sm text-muted-foreground">
              No money was taken. Your cart is still saved — you can try again or finish the order on WhatsApp.
            </p>
            <Link
              to="/cart"
              className="mt-8 inline-block rounded-full bg-ink px-6 py-3 text-sm font-semibold text-background"
            >
              Back to cart
            </Link>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
