import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { saveSettings } from "../actions";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SettingsAdmin({ params }: PageProps<"/[lang]/admin/settings">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const d = await getDictionary(lang);
  const t = d.admin.settings;
  const s = (await db.setting.findUnique({ where: { id: 1 } })) ?? { dailyCapacity: 4, closedWeekdays: "0" };
  const closed = s.closedWeekdays.split(",").filter(Boolean).map(Number);
  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      <form action={saveSettings.bind(null, lang)} className="card mt-6 grid max-w-xl gap-4">
        <div>
          <label className="label" htmlFor="cap">{t.capacity}</label>
          <input id="cap" name="dailyCapacity" type="number" min={1} max={50} defaultValue={s.dailyCapacity} className="field max-w-[160px]" />
        </div>
        <fieldset>
          <legend className="label">{t.closed}</legend>
          <div className="flex flex-wrap gap-3">
            {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
              <label key={wd} className="flex min-h-[44px] items-center gap-2">
                <input type="checkbox" name={`closed${wd}`} defaultChecked={closed.includes(wd)} className="size-5" /> {d.days[wd]}
              </label>
            ))}
          </div>
        </fieldset>
        <button className="btn w-fit">{t.save}</button>
      </form>
    </div>
  );
}
