import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { CancelButton } from "./CancelButton";
import { db } from "@/lib/db";
import { STATUS_FLOW } from "@/lib/pricing";
import { formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

// Private page: never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function BookingPage({ params }: PageProps<"/[lang]/booking/[token]">) {
  const { lang, token } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const b = await db.booking.findUnique({
    where: { token },
    include: { package: true, vehicleType: true, customer: true, addOns: { include: { addOn: true } } },
  });
  if (!b) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-3xl font-bold">{d.confirm.notFound}</h1>
      </div>
    );
  }
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "full", timeZone: "UTC" }).format(b.date);
  const cancelled = b.status === "CANCELLED";
  const idx = STATUS_FLOW.indexOf(b.status as (typeof STATUS_FLOW)[number]);
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-4xl font-bold">{d.confirm.title}</h1>
      <p className="mt-3 text-lg">{d.confirm.thanks.replace("{name}", b.customer.name.split(" ")[0])}</p>

      <h2 className="mt-6 text-lg font-bold">{d.confirm.progress}</h2>
      {cancelled ? (
        <p className="mt-2 font-semibold text-danger" data-testid="status">{d.confirm.status.CANCELLED}</p>
      ) : (
        <ol className="mt-2 grid gap-2" aria-label={d.confirm.progress}>
          {STATUS_FLOW.map((s, i) => (
            <li key={s} aria-current={i === idx ? "step" : undefined} className={`flex items-center gap-3 rounded border p-2 ${i < idx ? "border-ok text-ok" : i === idx ? "border-charcoal bg-charcoal font-bold text-white" : "border-line text-muted"}`}>
              <span aria-hidden="true" className="grid size-6 place-items-center rounded-full border text-xs">{i < idx ? "✓" : i + 1}</span>
              <span {...(i === idx ? { "data-testid": "status" } : {})}>{d.confirm.status[s]}</span>
            </li>
          ))}
        </ol>
      )}

      <dl className="card mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="font-semibold">{d.confirm.package}</dt>
        <dd>{pick(b.package, "name", lang)}</dd>
        <dt className="font-semibold">{d.confirm.vehicle}</dt>
        <dd>{pick(b.vehicleType, "name", lang)}{b.vehicleLabel ? ` · ${b.vehicleLabel}` : ""}</dd>
        {b.addOns.length > 0 && (
          <>
            <dt className="font-semibold">{d.confirm.addons}</dt>
            <dd>{b.addOns.map((a) => pick(a.addOn, "name", lang)).join(", ")}</dd>
          </>
        )}
        <dt className="font-semibold">{d.confirm.date}</dt>
        <dd>{date}</dd>
        <dt className="font-semibold">{d.confirm.estimate}</dt>
        <dd>{formatPrice(b.priceCents, lang)} <span className="text-sm text-muted">({d.book.disclaimer})</span></dd>
        <dt className="font-semibold">{d.confirm.ref}</dt>
        <dd className="font-mono text-sm">{b.id.slice(-8).toUpperCase()}</dd>
      </dl>

      {(b.status === "BOOKED" || b.status === "CHECKED_IN") && <CancelButton token={token} labels={d.confirm} />}
      {!cancelled && <p className="mt-2 text-sm text-muted">{d.confirm.cancelNote}</p>}
      <p className="mt-6 text-sm text-muted">{d.confirm.keep} <span className="break-all font-mono">/{lang}/booking/{token}</span></p>
      <p className="mt-1 text-sm text-muted">{d.confirm.emailNote}</p>
    </div>
  );
}
