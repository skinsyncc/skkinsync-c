import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, Camera, ShieldAlert, ShoppingBag, Check, Globe, ArrowRight, ArrowLeft, Flame, Sun, Moon, Sparkles, Droplet, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import { LANGS, t } from "@/lib/i18n";
import { useServerFn } from "@tanstack/react-start";
import { transcribeVoice } from "@/lib/voice.functions";
import { useVoiceInput } from "@/hooks/use-voice-input";
import { VOICE_URL } from "@/lib/voice";
import { Button } from "@/components/ui/button";
import { answersDiffer, detectConcerns, recommend, type Concern } from "@/lib/skinsync";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SkinSync — your daily skin ritual, tuned to your water" },
      { name: "description", content: "Speak your concerns, scan a selfie, add skin and water pH, then keep a daily ritual and streak." },
      { property: "og:title", content: "SkinSync — voice-first skincare matching" },
      { property: "og:description", content: "Skincare that listens to you, your skin and your water." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const CHIPS: { id: Concern; emoji: string; label: string }[] = [
  { id: "acne", emoji: "🔴", label: "Acne" }, { id: "pigmentation", emoji: "🟤", label: "Spots" },
  { id: "dryness", emoji: "🏜️", label: "Dryness" }, { id: "sensitivity", emoji: "🌡️", label: "Redness" },
  { id: "dullness", emoji: "🌫️", label: "Dullness" },
];
const TIPS = ["Pat, don't rub — friction raises redness.", "Hard water? Finish with a splash of filtered water.", "Sunscreen indoors too: window light still tans.", "Change your pillowcase twice a week for fewer breakouts.", "Lukewarm water keeps your skin pH steadier than hot.", "Two fingers of sunscreen = enough for face and neck.", "Introduce one new product at a time, two weeks apart."];
const approx = (v: number) => `≈ ${v.toFixed(1)}`;
// Dermatologist contact: digits with country code, e.g. "919876543210". Empty = not connected yet.
const DERM_PHONE = "";
const phLabel = (v: number) => (v < 4.5 ? "Very acidic" : v <= 5.5 ? "Healthy" : v < 7 ? "Mildly acidic" : v <= 7.5 ? "Neutral" : "Alkaline");
const today = () => new Date().toISOString().slice(0, 10);
const DEFAULTS = { skinPh: 5.5, waterPh: 7.0 };
const PRESETS = {
  skin: [{ l: "Oily", v: 5.0 }, { l: "Healthy", v: 5.5 }, { l: "Dry", v: 6.2 }],
  water: [{ l: "Filtered", v: 6.5 }, { l: "Municipal", v: 7.2 }, { l: "Borewell", v: 8.2 }],
};

type Saved = { skinPh: number; waterPh: number; concerns: Concern[]; done: Record<string, string[]>; days: string[]; mood: Record<string, number> };
const KEY = "skinsync-v2";

export function Index() {
  const [lang, setLang] = useState("en");
  const rtl = LANGS.find((l) => l.code === lang)?.rtl;
  const [tab, setTab] = useState<"match" | "ritual">("match");
  const [step, setStep] = useState(0);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [chips, setChips] = useState<Concern[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [scan, setScan] = useState<"idle" | "scanning" | "done">("idle");
  const [skinPh, setSkinPh] = useState(DEFAULTS.skinPh);
  const [waterPh, setWaterPh] = useState(DEFAULTS.waterPh);
  const [saved, setSaved] = useState<Saved | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // A returning visitor edits from their own saved answers, not from the defaults.
  useEffect(() => { try { const s = localStorage.getItem(KEY); if (s) { const v = JSON.parse(s) as Saved; setSaved(v); setSkinPh(v.skinPh); setWaterPh(v.waterPh); setChips(v.concerns); setTab("ritual"); } } catch { /* ignore */ } }, []);
  const persist = (v: Saved) => { setSaved(v); localStorage.setItem(KEY, JSON.stringify(v)); };

  const concerns = useMemo(() => Array.from(new Set([...chips, ...detectConcerns(text)])), [chips, text]);
  const recs = useMemo(() => recommend(skinPh, waterPh, concerns), [skinPh, waterPh, concerns]);
  const stale = saved ? answersDiffer({ skinPh, waterPh, concerns }, saved) : false;

  const goStep = (i: number) => { setTab("match"); setStep(i); window.scrollTo({ top: 0 }); };
  const clearPhoto = () => { setPhoto(null); setScan("idle"); setStatus(""); };
  const startOver = () => { localStorage.removeItem(KEY); setSaved(null); setTab("match"); setStep(0); setText(""); setStatus(""); setChips([]); clearPhoto(); setSkinPh(DEFAULTS.skinPh); setWaterPh(DEFAULTS.waterPh); };

  const transcribe = useServerFn(transcribeVoice);
  const voice = useVoiceInput(lang, transcribe, (words) => setText((previous) => previous ? `${previous} ${words}` : words));
  const listening = voice.phase === "recording";
  const voiceBusy = voice.phase === "requesting" || voice.phase === "transcribing";
  const audioRef = useRef<HTMLInputElement>(null);
  const onPhoto = (f?: File) => { if (!f) return; setPhoto(URL.createObjectURL(f)); setScan("scanning"); setTimeout(() => setScan("done"), 2200); };
  const toggle = (c: Concern) => setChips((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const saveRitual = () => { persist({ skinPh, waterPh, concerns, done: saved?.done ?? {}, days: saved?.days ?? [], mood: saved?.mood ?? {} }); setTab("ritual"); };

  const steps = ["Speak", "Scan", "pH", "Match"];
  const score = Math.max(0, Math.round(100 - Math.abs(skinPh - 5) * 18 - Math.max(0, waterPh - 7.5) * 10 - concerns.length * 4));

  return (
    <div dir={rtl ? "rtl" : "ltr"} className="min-h-screen bg-glow">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-4 pb-28 pt-5">
        <header className="mb-5 flex items-center justify-between">
          <span className="font-display text-2xl font-bold">Skin<span className="text-primary">Sync</span></span>
          <label className="flex items-center gap-1 rounded-full border bg-card px-3 py-1.5 text-sm">
            <Globe className="size-4 text-muted-foreground" />
            <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)} className="bg-transparent outline-none [&>option]:bg-card">
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </label>
        </header>

        {tab === "match" ? (
          <>
            <div className="mb-5 flex gap-1.5">
              {steps.map((s, i) => (
                <button key={s} onClick={() => goStep(i)} aria-label={`Go to ${s}`} className="flex-1 text-start">
                  <div className={`h-1.5 rounded-full transition-all ${i <= step ? "bg-primary" : "bg-muted"}`} />
                  <span className={`mt-1 block text-[11px] ${i === step ? "text-primary" : "text-muted-foreground"}`}>{s}</span>
                </button>
              ))}
            </div>

            <div key={step} className="flex-1 animate-in fade-in slide-in-from-right-4 duration-300">
              {step === 0 && (
                <div className="flex flex-col items-center text-center">
                  <h1 className="mb-2 text-4xl font-bold leading-tight">{t(lang, "speak")}</h1>
                  <p className="mb-8 text-muted-foreground">{t(lang, "tag")}</p>
                  <Button variant="ghost" disabled={voiceBusy} onClick={() => { setStatus(""); void voice.toggle(); }} aria-label={listening ? "Stop voice input" : "Start voice input"} aria-pressed={listening} className="relative grid size-44 shrink-0 place-items-center rounded-full p-0 transition active:scale-95 [&_svg]:size-14">
                    <span className="absolute inset-0 animate-spin-slow rounded-full bg-orb opacity-90 blur-[2px]" />
                    {listening && <span className="absolute inset-0 animate-ripple rounded-full bg-primary" />}
                    <span className="relative grid size-36 place-items-center rounded-full bg-background"><Mic className="size-14 text-primary" /></span>
                  </Button>
                  <p role="status" aria-live="polite" className="mt-5 min-h-5 text-sm text-muted-foreground">{listening ? `${t(lang, "listening")} · tap again to stop` : status || voice.message || t(lang, "tap")}</p>
                  {voice.needsHelp && (
                    <Button variant="outline" asChild className="mt-3">
                      <a href={VOICE_URL} target="_blank" rel="noopener noreferrer">Open SkinSync in browser <ArrowRight /></a>
                    </Button>
                  )}
                  <input ref={audioRef} type="file" accept="audio/*,.m4a,.mp3,.wav,.webm,.ogg" hidden aria-label="Voice recording" onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) { setStatus(""); void voice.attach(file); }
                  }} />
                  <Button variant="link" disabled={voiceBusy || listening} onClick={() => audioRef.current?.click()} className="mt-2"><Mic />Attach voice recording</Button>
                  <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t(lang, "typeHint")} rows={2} className="mt-4 w-full resize-none rounded-2xl border bg-card p-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
                  {text.length > 0 && (
                    <button onClick={() => { setText(""); setStatus(""); }} className="mt-1 flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-4"><X className="size-3" />Clear what you said</button>
                  )}
                  <Button variant="link" onClick={() => { setLang("hi"); setText("मुझे माथे और ठोड़ी पर मुंहासे होते हैं"); setStatus("Captured ✓ (demo)"); }} className="mt-2 text-xs text-accent">Try Pratik's Hindi demo</Button>
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    {CHIPS.map((c) => { const on = concerns.includes(c.id); return (
                      <button key={c.id} onClick={() => toggle(c.id)} className={`rounded-full border px-4 py-2 text-sm transition ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{on ? "✓" : c.emoji} {c.label}</button>
                    ); })}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="text-center">
                  <h1 className="mb-2 text-4xl font-bold">{t(lang, "selfie")}</h1>
                  <p className="mb-6 text-muted-foreground">A clear, front-facing photo in natural light.</p>
                  <input ref={fileRef} type="file" accept="image/*" capture="user" hidden aria-label="Face photo" onChange={(e) => onPhoto(e.target.files?.[0])} />
                  <Button variant="ghost" aria-label={photo ? "Replace face photo" : "Take or upload face photo"} onClick={() => fileRef.current?.click()} className="relative mx-auto block h-auto aspect-[3/4] w-60 overflow-hidden rounded-[45%] border-2 border-dashed border-primary/60 bg-card p-0">
                    {photo ? <img src={photo} alt="Your selfie" className="size-full object-cover" /> : <span className="grid size-full place-items-center text-muted-foreground"><Camera className="size-10" /></span>}
                    {scan === "scanning" && <span className="absolute inset-x-0 h-1 animate-scan bg-primary shadow-soft" />}
                  </Button>
                  {photo && (
                    <div className="mt-4 flex justify-center gap-3">
                      <button onClick={() => fileRef.current?.click()} className="flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-sm font-medium"><RotateCcw className="size-4 text-primary" />{t(lang, "retake")}</button>
                      <button onClick={clearPhoto} className="flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium text-muted-foreground"><X className="size-4" />{t(lang, "remove")}</button>
                    </div>
                  )}
                  {scan === "done" && (
                    <div className="mt-5 rounded-2xl bg-card p-4 text-start text-sm">
                      <p className="font-medium"><Sparkles className="me-1 inline size-4 text-primary" />Demo scan noted</p>
                      <p className="text-muted-foreground">{concerns.length ? concerns.join(", ") : "no strong visible signs"} — retake or remove above if this is wrong.</p>
                    </div>
                  )}
                  <section aria-labelledby="face-guide" className="mt-6 border-t pt-5 text-start">
                    <h2 id="face-guide" className="flex items-center gap-2 text-lg font-bold"><Camera className="size-5 text-primary" />Face photo guide</h2>
                    <ol className="mt-3 list-decimal space-y-2 ps-5 text-sm text-muted-foreground">
                      <li>Stand near a window in even daylight. Avoid harsh sunlight, shadows and flash.</li>
                      <li>Remove glasses and move hair away from your face. Avoid makeup, beauty filters and photo edits.</li>
                      <li>Hold the camera at eye level. Keep your whole face visible, look straight ahead and stay still.</li>
                      <li>Tap the camera above to take a selfie or choose a photo, depending on your device. Retake it if it is blurry or poorly lit.</li>
                    </ol>
                    <p className="mt-3 text-xs text-muted-foreground">This prototype shows a demo scan, not an analysis of your photo. It uses the concerns you selected or described; a selfie cannot measure skin pH or diagnose a condition.</p>
                  </section>
                </div>
              )}

              {step === 2 && (
                <div>
                  <h1 className="mb-6 text-4xl font-bold">{t(lang, "ph")}</h1>
                  <p className="mb-5 text-sm text-muted-foreground">Use a measured reading if you have one. The starting values and preset buttons are examples, not measurements of your skin or water.</p>
                  {[{ k: t(lang, "skin"), v: skinPh, set: setSkinPh, hint: "Healthy 4.5–5.5", presets: PRESETS.skin }, { k: t(lang, "water"), v: waterPh, set: setWaterPh, hint: "Borewell 7.5–8.5", presets: PRESETS.water }].map((s) => (
                    <div key={s.k} className="mb-4 rounded-3xl bg-card p-5">
                      <div className="mb-3 flex items-end justify-between">
                        <span className="text-sm text-muted-foreground">{s.k}</span>
                        <span className="text-end"><span className="block font-display text-5xl font-bold leading-none">{approx(s.v)}</span><span className="text-xs text-primary">Approx. · {phLabel(s.v)}</span></span>
                      </div>
                      <input type="range" min={3} max={10} step={0.1} value={s.v} onChange={(e) => s.set(Number(e.target.value))} className="ph w-full" aria-label={s.k} dir="ltr" />
                      <div className="mt-1 flex justify-between text-[11px] text-muted-foreground" dir="ltr"><span>3</span><span>{s.hint} · approximate</span><span>10</span></div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {s.presets.map((p) => (
                          <button key={p.l} onClick={() => s.set(p.v)} className={`rounded-full border px-3 py-1.5 text-xs transition ${Math.abs(s.v - p.v) < 0.05 ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`}>{p.l} {p.v.toFixed(1)}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                  <button onClick={() => { setSkinPh(DEFAULTS.skinPh); setWaterPh(DEFAULTS.waterPh); }} className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground underline underline-offset-4"><RotateCcw className="size-3" />Reset both to the usual values</button>
                  <p className="text-sm text-muted-foreground">
                    {waterPh > 7.5 ? "Alkaline water lifts skin pH after every wash — we'll add a low-pH cleanser and rebalancing toner. " : "Water is near neutral — no rebalancing needed. "}
                    {skinPh > 5.5 ? "Skin pH is above healthy, so barrier repair comes first." : skinPh < 4.5 ? "Skin is very acidic — we skip strong acids." : "Skin pH is in the healthy range."}
                  </p>
                  <section aria-labelledby="ph-guide" className="mt-6 border-t pt-5">
                    <h2 id="ph-guide" className="flex items-center gap-2 text-lg font-bold"><Droplet className="size-5 text-primary" />pH reading guide</h2>
                    <dl className="mt-3 space-y-4 text-sm">
                      <div>
                        <dt className="font-semibold">Skin pH</dt>
                        <dd className="mt-1 text-muted-foreground">Skin surface pH is often around 4.5–5.5, but varies. Ask a dermatologist for a reading using a skin-surface pH device. Do not infer pH from a selfie, oiliness or dryness, or put water-testing chemicals on your face.</dd>
                      </div>
                      <div>
                        <dt className="font-semibold">Water pH</dt>
                        <dd className="mt-1 text-muted-foreground">Test the water you actually wash with using water pH strips or a calibrated pH meter. Follow the kit instructions, including the reading time, then move the slider to the closest result. A water source alone does not tell you its pH; pH also does not measure hardness or drinking-water safety.</dd>
                      </div>
                      <div>
                        <dt className="font-semibold">No reading yet?</dt>
                        <dd className="mt-1 text-muted-foreground">You can leave the example values to explore the demo. Treat the resulting routine as illustrative, not a personalised clinical recommendation. Update the values after testing and consult a dermatologist for persistent irritation or before choosing treatments.</dd>
                      </div>
                    </dl>
                  </section>
                </div>
              )}

              {step === 3 && (
                <div>
                  <div className="mb-6 flex items-center gap-5">
                    <div className="relative grid size-28 shrink-0 place-items-center rounded-full bg-orb animate-float">
                      <span className="grid size-24 place-items-center rounded-full bg-background"><span className="font-display text-4xl font-bold">{score}</span></span>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-widest text-primary">Skin balance score</p>
                      <h1 className="text-3xl font-bold leading-tight">{t(lang, "results")}</h1>
                      <p className="text-xs text-muted-foreground" dir="ltr">Skin {approx(skinPh)} · Water {approx(waterPh)} (approx.)</p>
                    </div>
                  </div>

                  <div className="mb-5 rounded-3xl bg-card p-4">
                    <p className="mb-1 text-sm font-medium">{t(lang, "yourAnswers")}</p>
                    <p className="mb-3 text-xs text-muted-foreground">{t(lang, "fixHint")}</p>
                    <div className="flex flex-col">
                      <EditRow lang={lang} icon="🗣️" label={t(lang, "concerns")} value={concerns.length ? concerns.join(", ") : t(lang, "none")} onEdit={() => goStep(0)} />
                      <EditRow lang={lang} icon="🤳" label={t(lang, "selfie")} value={photo ? "photo taken" : t(lang, "none")} onEdit={() => goStep(1)} />
                      <EditRow lang={lang} icon="🧴" label={t(lang, "skin")} value={approx(skinPh)} onEdit={() => goStep(2)} />
                      <EditRow lang={lang} icon="💧" label={t(lang, "water")} value={approx(waterPh)} onEdit={() => goStep(2)} />
                    </div>
                  </div>

                  <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3">
                    {recs.map((r, i) => (
                      <article key={r.id} className="flex w-64 shrink-0 snap-center flex-col rounded-3xl bg-card p-5 shadow-soft">
                        <div className="mb-3 flex items-center justify-between"><span className="rounded-full bg-accent px-3 py-1 text-[11px] font-bold uppercase text-accent-foreground">{r.tag}</span><span className="font-display text-2xl text-muted-foreground">{i + 1}/{recs.length}</span></div>
                        <h3 className="text-xl font-bold leading-snug">{r.name}</h3>
                        <p className="mt-2 flex-1 text-sm text-muted-foreground"><b className="text-foreground">{t(lang, "why")}:</b> {r.why}</p>
                        <p className="mt-4 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-muted-foreground"><ShoppingBag className="size-3.5" />{t(lang, "shop")}</p>
                        <p className="mt-1 text-sm font-medium">{r.product}</p>
                        <a href={r.url} target="_blank" rel="noreferrer" className="mt-2 rounded-full bg-primary py-2 text-center text-sm font-bold text-primary-foreground transition hover:opacity-90">Buy this product</a>
                      </article>
                    ))}
                  </div>
                  <p className="mb-4 text-center text-xs text-muted-foreground">Swipe to see all → · Each button opens that exact product</p>
                  <button onClick={saveRitual} className="w-full rounded-full bg-accent py-4 font-bold text-accent-foreground">{saved ? t(lang, "updateRitual") : t(lang, "saveRitual")} ✨</button>
                  <div className="mt-4 rounded-3xl bg-card p-5 shadow-soft">
                    <p className="text-xs font-bold uppercase tracking-widest text-primary">Live expert help</p>
                    <h3 className="mt-1 text-2xl font-bold">Talk to a certified dermatologist</h3>
                    <p className="mt-1 text-sm text-muted-foreground">Get a live recommendation by chat or call. Your answers and approximate pH are shared so you don't repeat yourself.</p>
                    {DERM_PHONE ? (
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <a href={`https://wa.me/${DERM_PHONE}?text=${encodeURIComponent(`Hi, I'd like a skincare recommendation. Concerns: ${concerns.join(", ") || "none"}. Skin pH ${approx(skinPh)}, water pH ${approx(waterPh)}.`)}`} target="_blank" rel="noreferrer" className="rounded-full bg-primary py-3 text-center text-sm font-bold text-primary-foreground">💬 Chat now</a>
                        <a href={`tel:+${DERM_PHONE}`} className="rounded-full border border-primary py-3 text-center text-sm font-bold text-primary">📞 Call now</a>
                      </div>
                    ) : (
                      <div className="mt-4 grid grid-cols-2 gap-3 opacity-60">
                        <span className="rounded-full bg-primary py-3 text-center text-sm font-bold text-primary-foreground">💬 Chat</span>
                        <span className="rounded-full border border-primary py-3 text-center text-sm font-bold text-primary">📞 Call</span>
                        <p className="col-span-2 text-center text-xs text-muted-foreground">Dermatologist line coming soon</p>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 flex gap-3 rounded-2xl border border-accent/40 p-4 text-xs"><ShieldAlert className="size-5 shrink-0 text-accent" /><p>{t(lang, "safety")}</p></div>
                </div>
              )}
            </div>

            <div className="mt-8 flex gap-3">
              {step > 0 && <button onClick={() => goStep(step - 1)} aria-label="Back" className="grid size-14 place-items-center rounded-full border"><ArrowLeft className="rtl:rotate-180" /></button>}
              {step < 3 && <button onClick={() => goStep(step + 1)} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary py-4 font-bold text-primary-foreground">Next: {steps[step + 1]} <ArrowRight className="size-5 rtl:rotate-180" /></button>}
              {step === 3 && <button onClick={() => goStep(2)} className="flex flex-1 items-center justify-center gap-2 rounded-full border py-4 font-bold">Back to pH</button>}
            </div>
          </>
        ) : (
          <Ritual saved={saved} persist={persist} lang={lang} stale={stale} onRescan={() => goStep(0)} onEdit={goStep} onStartOver={startOver} onUpdate={saveRitual} />
        )}
      </div>

      <nav className="fixed inset-x-0 bottom-4 mx-auto flex w-fit gap-1 rounded-full border bg-card/90 p-1.5 shadow-soft backdrop-blur">
        {(["match", "ritual"] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-6 py-2.5 text-sm font-medium transition ${tab === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{k === "match" ? "✦ Match" : "◐ My ritual"}</button>
        ))}
      </nav>
    </div>
  );
}

function EditRow({ lang, icon, label, value, onEdit }: { lang: string; icon: string; label: string; value: string; onEdit: () => void }) {
  return (
    <button onClick={onEdit} className="flex w-full items-center gap-3 border-t py-3 text-start first:border-0">
      <span className="text-base">{icon}</span>
      <span className="flex-1"><span className="block text-sm">{label}</span><span className="block truncate text-xs text-muted-foreground">{value}</span></span>
      <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/15 px-3 py-1.5 text-xs font-bold text-primary"><Pencil className="size-3" />{t(lang, "edit")}</span>
    </button>
  );
}

function Ritual({ saved, persist, lang, stale, onRescan, onEdit, onStartOver, onUpdate }: { saved: Saved | null; persist: (v: Saved) => void; lang: string; stale: boolean; onRescan: () => void; onEdit: (i: number) => void; onStartOver: () => void; onUpdate: () => void }) {
  const [confirmErase, setConfirmErase] = useState(false);
  if (!saved) return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div className="mb-6 size-32 animate-spin-slow rounded-full bg-orb opacity-80" />
      <h1 className="text-3xl font-bold">No ritual yet</h1>
      <p className="mb-6 mt-2 text-muted-foreground">Get matched once, then come back daily to keep your streak.</p>
      <button onClick={onRescan} className="rounded-full bg-primary px-8 py-3 font-bold text-primary-foreground">Start matching</button>
    </div>
  );
  const recs = recommend(saved.skinPh, saved.waterPh, saved.concerns);
  const d = today();
  const doneToday = saved.done[d] ?? [];
  const am = recs.filter((r) => r.id !== "barrier" && r.id !== "lactic");
  const pm = recs.filter((r) => r.id !== "spf");
  const total = am.length + pm.length;
  const pct = Math.round((doneToday.length / total) * 100);
  let streak = 0; for (let i = 0; ; i++) { const k = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); if (saved.days.includes(k)) streak++; else if (i > 0) break; else continue; if (i > 400) break; }
  const tip = TIPS[new Date().getDate() % TIPS.length];
  const tick = (id: string) => {
    const next = doneToday.includes(id) ? doneToday.filter((x) => x !== id) : [...doneToday, id];
    const days = next.length === total ? Array.from(new Set([...saved.days, d])) : saved.days.filter((x) => x !== d);
    persist({ ...saved, done: { ...saved.done, [d]: next }, days });
  };
  const week = Array.from({ length: 7 }, (_, i) => { const dt = new Date(Date.now() - (6 - i) * 864e5); return { k: dt.toISOString().slice(0, 10), l: dt.toLocaleDateString(lang, { weekday: "narrow" }) }; });

  const List = ({ title, icon, items, p }: { title: string; icon: React.ReactNode; items: typeof recs; p: string }) => (
    <div className="mb-4 rounded-3xl bg-card p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-medium">{icon}{title}</p>
      {items.map((r) => { const id = `${p}-${r.id}`; const on = doneToday.includes(id); return (
        <button key={id} onClick={() => tick(id)} className="flex w-full items-center gap-3 border-t py-3 text-start first:border-0">
          <span className={`grid size-7 shrink-0 place-items-center rounded-full border-2 transition ${on ? "border-primary bg-primary text-primary-foreground" : ""}`}>{on && <Check className="size-4" />}</span>
          <span className={on ? "text-muted-foreground line-through" : ""}>{r.name}</span>
        </button>
      ); })}
    </div>
  );

  return (
    <div className="animate-in fade-in">
      <div className="mb-5 flex items-center gap-4 rounded-3xl bg-card p-5">
        <div className="relative grid size-20 place-items-center rounded-full" style={{ background: `conic-gradient(var(--primary) ${pct}%, var(--muted) 0)` }}>
          <span className="grid size-16 place-items-center rounded-full bg-card font-display text-xl font-bold">{pct}%</span>
        </div>
        <div className="flex-1">
          <p className="text-xs text-muted-foreground">Today's ritual</p>
          <p className="flex items-center gap-1 font-display text-3xl font-bold"><Flame className="size-7 text-accent" />{streak} <span className="text-base font-normal text-muted-foreground">day streak</span></p>
        </div>
      </div>
      <div className="mb-5 flex justify-between">
        {week.map((w) => <div key={w.k} className="text-center"><div className={`mb-1 size-9 rounded-full ${saved.days.includes(w.k) ? "bg-primary" : w.k === d ? "border-2 border-primary" : "bg-muted"}`} /><span className="text-[11px] text-muted-foreground">{w.l}</span></div>)}
      </div>
      <div className="mb-5 flex gap-3 rounded-3xl bg-accent p-4 text-accent-foreground"><Droplet className="size-5 shrink-0" /><p className="text-sm"><b>Tip of the day · </b>{tip}</p></div>

      {stale && (
        <div className="mb-5 rounded-3xl border border-primary/50 bg-primary/10 p-4">
          <p className="text-sm font-medium">{t(lang, "stale")}</p>
          <button onClick={onUpdate} className="mt-3 w-full rounded-full bg-primary py-3 text-sm font-bold text-primary-foreground">{t(lang, "updateRitual")} ✨</button>
        </div>
      )}

      <List title="Morning" icon={<Sun className="size-4 text-primary" />} items={am} p="am" />
      <List title="Night" icon={<Moon className="size-4 text-sage" />} items={pm} p="pm" />

      <div className="mb-5 rounded-3xl bg-card p-4">
        <p className="mb-1 text-sm font-medium">{t(lang, "profile")}</p>
        <p className="mb-3 text-xs text-muted-foreground">{t(lang, "fixHint")}</p>
        <div className="flex flex-col">
          <EditRow lang={lang} icon="🗣️" label={t(lang, "concerns")} value={saved.concerns.length ? saved.concerns.join(", ") : t(lang, "none")} onEdit={() => onEdit(0)} />
          <EditRow lang={lang} icon="🤳" label={t(lang, "selfie")} value="demo scan" onEdit={() => onEdit(1)} />
          <EditRow lang={lang} icon="🧴" label={t(lang, "skin")} value={approx(saved.skinPh)} onEdit={() => onEdit(2)} />
          <EditRow lang={lang} icon="💧" label={t(lang, "water")} value={approx(saved.waterPh)} onEdit={() => onEdit(2)} />
        </div>
      </div>

      <div className="rounded-3xl bg-card p-4">
        <p className="mb-3 text-sm font-medium">How does your skin feel today?</p>
        <div className="flex justify-between">
          {["😣", "😕", "😐", "🙂", "🤩"].map((e, i) => <button key={e} onClick={() => persist({ ...saved, mood: { ...saved.mood, [d]: i } })} className={`grid size-12 place-items-center rounded-full text-2xl transition ${saved.mood[d] === i ? "scale-110 bg-primary" : "bg-muted"}`}>{e}</button>)}
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-3">
        <button onClick={onRescan} className="w-full rounded-full border py-3 text-sm">Water changed? Re-check my pH →</button>
        <button onClick={() => (confirmErase ? onStartOver() : setConfirmErase(true))} className="flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground underline underline-offset-4">
          <Trash2 className="size-3.5" />{confirmErase ? t(lang, "confirmErase") : t(lang, "startOver")}
        </button>
      </div>
    </div>
  );
}
