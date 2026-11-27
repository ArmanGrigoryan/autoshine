import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function Dashboard({ params, searchParams }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  await requireUser(lang);
  const d = await getDictionary(lang);
  const t = d.admin.dashboard;

  const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
  const tomorrow = new Date(today.getTime() + 86_400_000);
  const weekEnd = new Date(today.getTime() + 8 * 86_400_000);

  const [todayCount, upcoming, queue, sales, byPackage, packages] = await Promise.all([
    db.booking.count({ where: { date: today, status: { not: "CANCELLED" } } }),
    db.booking.count({ where: { date: { gte: tomorrow, lt: weekEnd }, status: { not: "CANCELLED" } } }),
    db.booking.findMany({
      where: { date: { lte: today }, status: { in: ["BOOKED", "CHECKED_IN", "IN_PROGRESS", "QUALITY_CHECK"] } },
      include: { package: true, vehicleType: true, customer: true },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
    db.booking.aggregate({ where: { status: { in: ["COMPLETED", "QUALITY_CHECK", "IN_PROGRESS", "CHECKED_IN", "BOOKED"] } }, _sum: { priceCents: true } }),
    db.booking.groupBy({ by: ["packageId"], where: { status: { not: "CANCELLED" } }, _count: true, orderBy: { _count: { packageId: "desc" } } }),
    db.package.findMany(),
  ]);

  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      {sp.forbidden && <p className="err mt-2" role="alert">{d.admin.forbidden}</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="card"><p className="text-sm text-muted">{t.today}</p><p className="text-3xl font-bold" data-testid="today-count">{todayCount}</p></div>
        <div className="card"><p className="text-sm text-muted">{t.upcoming}</p><p className="text-3xl font-bold">{upcoming}</p></div>
        <div className="card"><p className="text-sm text-muted">{t.sales}</p><p className="text-3xl font-bold">{formatPrice(sales._sum.priceCents ?? 0, lang)}</p></div>
      </div>

      <h2 className="mt-8 text-xl font-bold">{t.queue}</h2>
      {queue.length === 0 ? (
        <p className="mt-2 text-muted">{t.none}</p>
      ) : (
        <ul className="mt-2 grid gap-2">
          {queue.map((b) => (
            <li key={b.id} className="card flex flex-wrap justify-between gap-2 py-3">
              <strong>{b.customer.name}</strong>
              <span>{pick(b.package, "name", lang)} · {pick(b.vehicleType, "name", lang)}</span>
              <span className="font-semibold">{d.confirm.status[b.status]}</span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-8 text-xl font-bold">{t.popular}</h2>
      <ol className="mt-2 grid gap-2">
        {byPackage.map((r) => {
          const p = packages.find((x) => x.id === r.packageId);
          return (
            <li key={r.packageId} className="card flex justify-between py-3">
              <span>{p ? pick(p, "name", lang) : "?"}</span>
              <strong>{r._count}</strong>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
