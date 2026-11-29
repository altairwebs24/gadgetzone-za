import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { finishYocoCheckout } from "@/lib/yoco.functions";
import { whatsappLink, formatRand } from "@/lib/phone-images";

type Search = { order?: string | undefined; result?: string | undefined };

/** Prefilled WhatsApp message confirming a successful card payment for an order. */
export function paymentConfirmedWhatsAppLink(
  orderId: string,
  paidInfo: { total: number | null; name: string | null } | null,
) {
  const reference = orderId ? orderId.slice(-8).toUpperCase() : "";
  const name = paidInfo?.name ? paidInfo.name.trim() : "";
  const greeting = name ? `Hi Gadget Zone ZA, it's ${name}. ` : "Hi Gadget Zone ZA! ";
  const amount = paidInfo?.total
    ? ` of ${formatRand(paidInfo.total)}`
    : "";
  const message =
    `${greeting}I've just made a card payment${amount} for order ${reference}. ` +
    `Please confirm that you've received the payment. Thank you!`;
  return whatsappLink(message);
}

export const Route = createFileRoute("/payment")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    order: typeof search["order"] === "string" ? search["order"] : undefined,
    result: typeof search["result"] === "string" ? search["result"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Payment result | Gadget Zone ZA" },
      { name: "description", content: "Your Gadget Zone ZA card payment result." },
      { property: "og:title", content: "Payment result | Gadget Zone ZA" },
      { property: "og:description", content: "Your Gadget Zone ZA card payment result." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PaymentPage,
});

function PaymentPage() {
  const { order, result } = Route.useSearch();
  const [status, setStatus] = useState<string | null>(null);
  const [paidInfo, setPaidInfo] = useState<{
    total: number | null;
    name: string | null;
  } | null>(null);
  const [redirected, setRedirected] = useState(false);

  useEffect(() => {
    if (
      order &&
      (result === "success" || result === "cancelled" || result === "failed")
    ) {
      finishYocoCheckout({ data: { orderId: order, result } })
        .then((r) => {
          setStatus(r.status);
          if (r.status === "paid") {
            setPaidInfo({ total: r.totalZar, name: r.customerName });
          }
        })
        .catch(() => setStatus(null));
    }
  }, [order, result]);

  // Once the payment is confirmed as received, send the customer straight to
  // WhatsApp with a prefilled payment-confirmation message.
  useEffect(() => {
    if (status === "paid" && !redirected) {
      setRedirected(true);
      window.location.href = paymentConfirmedWhatsAppLink(order ?? "", paidInfo);
    }
  }, [status, redirected, order, paidInfo]);

  const reference = order ? order.slice(-8).toUpperCase() : null;
  const paid = result === "success";

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-20 text-center">
        <h1 className="text-4xl font-bold">
          {paid
            ? "Payment successful"
            : result === "cancelled"
              ? "Payment cancelled"
              : "Payment failed"}
        </h1>
        <p className="mt-4 text-sm text-muted-foreground">
          {paid
            ? "Thank you! We've received your payment — we're opening WhatsApp so you can confirm it with us."
            : result === "cancelled"
              ? "You cancelled the payment. Your order is saved — you can pay again or contact us."
              : "Something went wrong with the payment. Your order is saved — please try again."}
        </p>
        {reference && (
          <p className="mt-6 rounded-2xl border border-border bg-secondary px-6 py-4 text-sm">
            Your order reference is{" "}
            <span className="font-bold tracking-widest">{reference}</span>
            <br />
            <span className="text-xs text-muted-foreground">
              Keep it — you'll need it with your phone number to track your order.
            </span>
          </p>
        )}
        <div className="mt-8 flex flex-col items-center gap-3">
          <Link
            to="/track"
            className="rounded-full bg-ink px-8 py-3 text-sm font-semibold text-background"
          >
            Track my order
          </Link>
          <a
            href={paymentConfirmedWhatsAppLink(order ?? "", paidInfo)}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold text-brand hover:underline"
          >
            {paid
              ? "Tap here if WhatsApp doesn't open automatically"
              : "Message us on WhatsApp"}
          </a>
          <Link to="/brand-new" className="text-xs text-muted-foreground hover:text-brand">
            Continue shopping
          </Link>
        </div>
        {status && <p className="sr-only">Order status: {status}</p>}
      </main>
      <SiteFooter />
    </div>
  );
}
