import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { whatsappLink } from "@/lib/phone-images";

type Search = { order?: string | undefined };

export const Route = createFileRoute("/order-placed")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    order: typeof search["order"] === "string" ? search["order"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Order placed | Gadget Zone ZA" },
      { name: "description", content: "Your Gadget Zone ZA order has been placed. We'll be in touch on WhatsApp." },
      { property: "og:title", content: "Order placed | Gadget Zone ZA" },
      { property: "og:description", content: "Your iPhone order has been received." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderPlacedPage,
});

function OrderPlacedPage() {
  const { order } = useSearch({ from: "/order-placed" });

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-20 text-center">
        <h1 className="text-4xl font-bold">Order placed</h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Thank you! We&apos;ve received your order and will contact you on WhatsApp to confirm payment and delivery —
          usually 2–3 working days nationwide.
        </p>
        {order && (
          <p className="mt-4 text-sm">
            Your order reference is <span className="font-mono font-bold uppercase">{order.slice(-8)}</span> — keep it
            to track your delivery.
          </p>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/track" className="inline-block rounded-full bg-brand px-6 py-3 text-sm font-semibold text-primary-foreground">
            Track my order
          </Link>
          <a
            href={whatsappLink("Hi Gadget Zone ZA, I just placed an order on your website.")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block rounded-full bg-ink px-6 py-3 text-sm font-semibold text-background"
          >
            Message us on WhatsApp
          </a>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
