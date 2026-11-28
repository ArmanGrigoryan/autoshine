import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { saveAddOn, savePackage, saveVehicle } from "../actions";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function PackagesAdmin({ params }: PageProps<"/[lang]/admin/packages">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const d = await getDictionary(lang);
  const t = d.admin.packages;
  const [packages, addOns, vehicles] = await Promise.all([
    db.package.findMany({ orderBy: { sortOrder: "asc" } }),
    db.addOn.findMany({ orderBy: { priceCents: "asc" } }),
    db.vehicleType.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      <ul className="mt-6 grid gap-4">
        {packages.map((p) => (
          <li key={p.id} className="card">
            <form action={savePackage.bind(null, lang)} className="grid items-end gap-4 sm:grid-cols-[1fr_130px_150px_auto_auto]">
              <input type="hidden" name="id" value={p.id} />
              <div><p className="label">{t.name}</p><p className="py-2">{pick(p, "name", lang)}</p></div>
              <div><label className="label" htmlFor={`pp-${p.id}`}>{t.price}</label><input id={`pp-${p.id}`} name="priceEur" type="number" min={0} step="0.01" defaultValue={(p.basePriceCents / 100).toFixed(2)} className="field" /></div>
              <div><label className="label" htmlFor={`pd-${p.id}`}>{t.duration}</label><input id={`pd-${p.id}`} name="durationMin" type="number" min={15} defaultValue={p.durationMin} className="field" /></div>
              <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" name="active" defaultChecked={p.active} className="size-5" /> {t.active}</label>
              <button className="btn">{t.save}</button>
            </form>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-2xl font-bold">{t.addOns}</h2>
      <ul className="mt-4 grid gap-4">
        {addOns.map((a) => (
          <li key={a.id} className="card">
            <form action={saveAddOn.bind(null, lang)} className="grid items-end gap-4 sm:grid-cols-[1fr_130px_150px_auto_auto]">
              <input type="hidden" name="id" value={a.id} />
              <div><p className="label">{t.name}</p><p className="py-2">{pick(a, "name", lang)}</p></div>
              <div><label className="label" htmlFor={`ap-${a.id}`}>{t.price}</label><input id={`ap-${a.id}`} name="priceEur" type="number" min={0} step="0.01" defaultValue={(a.priceCents / 100).toFixed(2)} className="field" /></div>
              <div><label className="label" htmlFor={`am-${a.id}`}>{t.extraMin}</label><input id={`am-${a.id}`} name="extraMin" type="number" min={0} defaultValue={a.extraMin} className="field" /></div>
              <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" name="active" defaultChecked={a.active} className="size-5" /> {t.active}</label>
              <button className="btn">{t.save}</button>
            </form>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-2xl font-bold">{t.vehicles}</h2>
      <ul className="mt-4 grid gap-4">
        {vehicles.map((v) => (
          <li key={v.id} className="card">
            <form action={saveVehicle.bind(null, lang)} className="grid items-end gap-4 sm:grid-cols-[1fr_200px_auto]">
              <input type="hidden" name="id" value={v.id} />
              <div><p className="label">{t.name}</p><p className="py-2">{pick(v, "name", lang)}</p></div>
              <div><label className="label" htmlFor={`vm-${v.id}`}>{t.multiplier}</label><input id={`vm-${v.id}`} name="multiplier" type="number" min={0.5} max={5} step="0.05" defaultValue={(v.multiplierBp / 10000).toFixed(2)} className="field" /></div>
              <button className="btn">{t.save}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
