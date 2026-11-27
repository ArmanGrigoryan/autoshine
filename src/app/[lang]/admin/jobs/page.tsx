import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { moveJob } from "../actions";
import { db } from "@/lib/db";
import { nextStatus, type Status } from "@/lib/pricing";
import { requireUser } from "@/lib/session";
import { formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

const STATUSES = ["BOOKED", "CHECKED_IN", "IN_PROGRESS", "QUALITY_CHECK", "COMPLETED", "CANCELLED"] as const;

export default async function Jobs({ params, searchParams }: PageProps<"/[lang]/admin/jobs">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang);
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = one(sp.q).trim();
  const status = one(sp.status);
  const d = await getDictionary(lang);
  const t = d.admin.jobs;

  const rows = await db.booking.findMany({
    where: {
      ...(STATUSES.includes(status as never) ? { status: status as (typeof STATUSES)[number] } : {}),
      ...(q ? { customer: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } } : {}),
    },
    include: { package: true, vehicleType: true, customer: true, addOns: { include: { addOn: true } } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 100,
  });

  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      <form className="mt-4 flex flex-wrap gap-3" role="search">
        <input name="q" defaultValue={q} placeholder={t.search} aria-label={t.search} className="field max-w-xs" />
        <select name="status" defaultValue={status} aria-label={t.status} className="field max-w-[220px]">
          <option value="">{t.all}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{d.confirm.status[s]}</option>)}
        </select>
        <button className="btn">OK</button>
      </form>

      {rows.length === 0 ? (
        <p className="mt-6 text-muted">{t.empty}</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                {[t.date, t.customer, t.vehicle, t.package, t.price, t.status, t.actions].map((h) => <th key={h} scope="col" className="py-2 pr-3">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => {
                const next = nextStatus(b.status as Status);
                const canCancel = b.status === "BOOKED" || b.status === "CHECKED_IN";
                return (
                  <tr key={b.id} className="border-b border-line align-top">
                    <td className="py-2 pr-3 font-mono">{b.date.toISOString().slice(0, 10)}</td>
                    <td className="py-2 pr-3">{b.customer.name}<br /><span className="text-muted">{b.customer.email}</span></td>
                    <td className="py-2 pr-3">{pick(b.vehicleType, "name", lang)}{b.vehicleLabel && <><br /><span className="text-muted">{b.vehicleLabel}</span></>}</td>
                    <td className="py-2 pr-3">{pick(b.package, "name", lang)}{b.addOns.length > 0 && <><br /><span className="text-muted">+ {b.addOns.map((a) => pick(a.addOn, "name", lang)).join(", ")}</span></>}</td>
                    <td className="py-2 pr-3">{formatPrice(b.priceCents, lang)}</td>
                    <td className="py-2 pr-3 font-semibold">{d.confirm.status[b.status]}</td>
                    <td className="py-2">
                      <div className="flex flex-wrap gap-1">
                        {next && (
                          <form action={moveJob.bind(null, lang, b.id, next)}>
                            <button className="btn !min-h-[36px] !px-2">{t.advance}: {d.confirm.status[next]}</button>
                          </form>
                        )}
                        {canCancel && (
                          <form action={moveJob.bind(null, lang, b.id, "CANCELLED")}>
                            <button className="btn btn-danger !min-h-[36px] !px-2">{t.cancel}</button>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
