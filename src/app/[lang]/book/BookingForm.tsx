"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getDay, getEstimate, submitBooking } from "./actions";

type Dict = {
  step1: string; step2: string; step3: string; step4: string; step5: string; estimate: string; duration: string; disclaimer: string; calculating: string;
  pickDate: string; spots: string; full: string; closed: string; checking: string; name: string; email: string; phone: string; vehicleLabel: string;
  notes: string; submit: string; submitting: string; privacy: string;
  errors: { name: string; email: string; full: string; closed: string; past: string; generic: string; choose: string };
};
type Opt = { id: string; slug: string; name: string; extra?: string };
type Day = { open: boolean; remaining: number };

const today = () => new Date().toISOString().slice(0, 10);
const euro = (cents: number, lang: string) => new Intl.NumberFormat(`${lang}-BE`, { style: "currency", currency: "EUR" }).format(cents / 100);
const hm = (min: number) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min`;

export function BookingForm({ lang, dict, packages, vehicles, addOns, initialPackage }: {
  lang: "en" | "nl" | "fr"; dict: Dict; packages: Opt[]; vehicles: Opt[]; addOns: Opt[]; initialPackage?: string;
}) {
  const router = useRouter();
  const [vehicleTypeId, setVehicle] = useState(vehicles[0]?.id ?? "");
  const [packageId, setPackage] = useState(packages.find((p) => p.slug === initialPackage)?.id ?? packages[0]?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const [est, setEst] = useState<{ priceCents: number; durationMin: number } | null>(null);
  const [date, setDate] = useState("");
  const [day, setDay] = useState<Day | null>(null);
  const [f, setF] = useState({ name: "", email: "", phone: "", vehicleLabel: "", notes: "" });
  const [error, setError] = useState<keyof Dict["errors"] | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let cancelled = false;
    // Intentional: show "calculating" while the server recomputes the estimate.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEst(null);
    getEstimate(packageId, vehicleTypeId, picked).then((r) => !cancelled && r.ok && setEst({ priceCents: r.priceCents, durationMin: r.durationMin }));
    return () => { cancelled = true; };
  }, [packageId, vehicleTypeId, picked]);

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDay(null);
    getDay(date).then((r) => !cancelled && setDay({ open: r.open, remaining: r.remaining }));
    return () => { cancelled = true; };
  }, [date]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const dayOk = !!day && day.open && day.remaining > 0;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!date || !dayOk) return setError("choose");
    if (f.name.trim().length < 2) return setError("name");
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setError("email");
    start(async () => {
      const res = await submitBooking({ packageId, vehicleTypeId, addOnIds: picked, date, name: f.name, email: f.email, phone: f.phone || undefined, vehicleLabel: f.vehicleLabel || undefined, notes: f.notes || undefined, locale: lang });
      if (res.ok) router.push(`/${lang}/booking/${res.token}`);
      else {
        setError(res.error);
        getDay(date).then((r) => setDay({ open: r.open, remaining: r.remaining }));
      }
    });
  }

  const radio = "flex cursor-pointer items-center gap-3 rounded border border-line bg-white p-3 has-[:checked]:border-charcoal has-[:checked]:ring-2 has-[:checked]:ring-brass";
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-8">
      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">1. {dict.step1}</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup">
          {vehicles.map((v) => (
            <label key={v.id} className={radio}>
              <input type="radio" name="vehicle" className="size-5" checked={vehicleTypeId === v.id} onChange={() => setVehicle(v.id)} />
              <span className="font-semibold">{v.name}</span>
              <span className="ml-auto text-sm text-muted">{v.extra}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">2. {dict.step2}</legend>
        <div className="mt-2 grid gap-2" role="radiogroup">
          {packages.map((p) => (
            <label key={p.id} className={radio}>
              <input type="radio" name="package" className="size-5" checked={packageId === p.id} onChange={() => setPackage(p.id)} />
              <span className="font-semibold">{p.name}</span>
              <span className="ml-auto text-sm text-muted">{p.extra}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">3. {dict.step3}</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {addOns.map((a) => (
            <label key={a.id} className={radio}>
              <input type="checkbox" className="size-5" checked={picked.includes(a.id)} onChange={() => toggle(a.id)} />
              <span className="font-semibold">{a.name}</span>
              <span className="ml-auto text-sm text-muted">{a.extra}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <section className="card border-2 border-charcoal" aria-live="polite" aria-label={dict.estimate}>
        <p className="text-sm text-muted">{dict.estimate}</p>
        <p className="text-4xl font-bold" data-testid="estimate">{est ? euro(est.priceCents, lang) : dict.calculating}</p>
        {est && <p className="text-sm">{dict.duration}: {hm(est.durationMin)}</p>}
        <p className="mt-2 text-sm text-muted">{dict.disclaimer}</p>
      </section>

      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">4. {dict.step4}</legend>
        <label className="label mt-2" htmlFor="date">{dict.pickDate}</label>
        <input id="date" type="date" className="field max-w-xs" min={today()} value={date} onChange={(e) => setDate(e.target.value)} />
        <p className="mt-2 min-h-6" aria-live="polite">
          {date && day === null && <span className="text-muted">{dict.checking}</span>}
          {day && !day.open && <span className="err">{dict.closed}</span>}
          {day && day.open && day.remaining === 0 && <span className="err">{dict.full}</span>}
          {dayOk && <span className="font-semibold text-ok">{dict.spots.replace("{n}", String(day!.remaining))}</span>}
        </p>
      </fieldset>

      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">5. {dict.step5}</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="name">{dict.name}</label>
            <input id="name" className="field" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={error === "name"} />
            {error === "name" && <p className="err" role="alert">{dict.errors.name}</p>}
          </div>
          <div>
            <label className="label" htmlFor="email">{dict.email}</label>
            <input id="email" type="email" className="field" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-invalid={error === "email"} />
            {error === "email" && <p className="err" role="alert">{dict.errors.email}</p>}
          </div>
          <div>
            <label className="label" htmlFor="phone">{dict.phone}</label>
            <input id="phone" type="tel" className="field" autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="vehicleLabel">{dict.vehicleLabel}</label>
            <input id="vehicleLabel" className="field" maxLength={60} value={f.vehicleLabel} onChange={(e) => setF({ ...f, vehicleLabel: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="notes">{dict.notes}</label>
            <textarea id="notes" className="field" rows={3} maxLength={300} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          </div>
        </div>
        <p className="mt-3 text-sm text-muted">{dict.privacy}</p>
      </fieldset>

      {error && !["name", "email"].includes(error) && <p className="err text-base" role="alert">{dict.errors[error]}</p>}
      <button type="submit" className="btn w-full sm:w-auto" disabled={pending}>{pending ? dict.submitting : dict.submit}</button>
    </form>
  );
}
