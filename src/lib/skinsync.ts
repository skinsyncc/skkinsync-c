export type Concern = "acne" | "pigmentation" | "dryness" | "sensitivity" | "dullness";

export interface Rec { id: string; name: string; why: string; query: string; tag: string; product: string; url: string }

/** One exact product page per recommendation — no search or related-product pages. */
export const PRODUCTS: Record<string, { product: string; url: string }> = {
  cleanserLow: { product: "Sebamed Clear Face Cleansing Foam (pH 5.5)", url: "https://www.amazon.in/dp/B078Z9PZ93" },
  cleanser: { product: "Cetaphil Gentle Skin Cleanser", url: "https://www.amazon.in/dp/B075HBQ285" },
  rebalance: { product: "PURITO Centella Green Level Calming Toner", url: "https://www.amazon.in/dp/B07BQYPD37" },
  bha: { product: "Minimalist 2% Salicylic Acid Serum", url: "https://www.amazon.in/dp/B0DH7YYYJY" },
  niacin: { product: "Minimalist 10% Niacinamide Serum", url: "https://www.amazon.in/dp/B08F9MF314" },
  lactic: { product: "Minimalist AHA BHA 10% Exfoliating Serum", url: "https://www.amazon.in/dp/B08GG5X3WZ" },
  cica: { product: "PURITO Centella Unscented Serum", url: "https://www.amazon.in/dp/B081ZQFNBK" },
  barrier: { product: "CeraVe Moisturising Cream", url: "https://www.amazon.in/dp/B07CH8F17Q" },
  hydrate: { product: "Neutrogena Hydro Boost Water Gel", url: "https://www.amazon.in/dp/B00BQFTQW6" },
  noacid: { product: "Cetaphil Moisturising Cream (fragrance-free)", url: "https://www.amazon.in/dp/B0D78YYJ8J" },
  spf: { product: "Re'equil Ultra Matte Dry Touch Sunscreen SPF 50", url: "https://www.amazon.in/dp/B07VP5JFRB" },
};

export function detectConcerns(text: string): Concern[] {
  const t = text.toLowerCase();
  const map: Record<Concern, string[]> = {
    acne: ["pimple", "acne", "breakout", "zit", "मुंहासे", "मुहांसे", "दाने", "पिंपल", "ब्रणं", "முகப்பரு", "మొటిమ", "ব্রণ"],
    pigmentation: ["pigment", "dark spot", "spots", "tan", "दाग", "धब्बे", "झाइयां"],
    dryness: ["dry", "flaky", "tight", "रूखी", "सूखी", "खुश्क"],
    sensitivity: ["red", "itch", "burn", "irritat", "sensitive", "जलन", "खुजली", "लाल"],
    dullness: ["dull", "tired", "uneven", "बेजान", "फीकी"],
  };
  return (Object.keys(map) as Concern[]).filter((c) => map[c].some((k) => t.includes(k)));
}

export function recommend(skinPh: number, waterPh: number, concerns: Concern[]): Rec[] {
  const r: Omit<Rec, "product" | "url">[] = [];
  if (waterPh > 7.5) {
    r.push({ id: "cleanser", tag: "Cleanse", name: "Gentle pH 5.5 cleanser", why: `Your water is alkaline (pH ${waterPh.toFixed(1)}). A low-pH cleanser avoids stripping your skin further.`, query: "pH 5.5 gentle face cleanser" });
    r.push({ id: "rebalance", tag: "Tone", name: "Acidic rebalancing toner", why: "Alkaline water leaves skin above its natural pH after washing. An acidic toner brings it back.", query: "pH balancing face toner" });
  } else {
    r.push({ id: "cleanser", tag: "Cleanse", name: "Mild low-foam cleanser", why: `Your water (pH ${waterPh.toFixed(1)}) is close to neutral, so a mild everyday cleanser is enough.`, query: "mild face cleanser" });
  }
  if (concerns.includes("acne")) r.push({ id: "bha", tag: "Treat", name: "Salicylic acid (BHA) toner", why: "You mentioned breakouts. Salicylic acid clears pores and calms visible pimples.", query: "salicylic acid toner 2%" });
  if (concerns.includes("pigmentation")) r.push({ id: "niacin", tag: "Treat", name: "Niacinamide serum", why: "Helps fade dark spots and uneven tone without harsh acids.", query: "niacinamide serum 5%" });
  if (concerns.includes("dullness")) r.push({ id: "lactic", tag: "Treat", name: "Mild lactic acid exfoliant", why: "A gentle weekly exfoliant lifts dullness and brightens skin.", query: "lactic acid exfoliant 5%" });
  if (concerns.includes("sensitivity")) r.push({ id: "cica", tag: "Soothe", name: "Centella soothing gel", why: "Calms redness and irritation you described.", query: "centella cica soothing gel" });
  if (skinPh > 5.5) r.push({ id: "barrier", tag: "Repair", name: "Ceramide barrier cream", why: `Your skin pH (${skinPh.toFixed(1)}) is above the healthy 4.5–5.5 range, which weakens the barrier.`, query: "ceramide barrier repair cream" });
  else if (concerns.includes("dryness")) r.push({ id: "hydrate", tag: "Hydrate", name: "Hyaluronic acid moisturiser", why: "You mentioned dryness. Hyaluronic acid draws in water and keeps skin soft.", query: "hyaluronic acid moisturiser" });
  if (skinPh < 4.5) r.push({ id: "noacid", tag: "Caution", name: "Fragrance-free bland moisturiser", why: `Your skin pH (${skinPh.toFixed(1)}) is quite acidic. Skip strong acids and keep it simple.`, query: "fragrance free moisturiser sensitive skin" });
  r.push({ id: "spf", tag: "Protect", name: "Daily mineral sunscreen SPF 50", why: "Protects every skin type and stops spots from darkening.", query: "mineral sunscreen SPF 50" });
  return r.map((x) => ({ ...x, ...PRODUCTS[x.id === "cleanser" && waterPh > 7.5 ? "cleanserLow" : x.id]! }));
}

export type Answers = { skinPh: number; waterPh: number; concerns: Concern[] };

/** True when the current answers differ from the ones a ritual was saved with. */
export const answersDiffer = (a: Answers, b: Answers) =>
  a.skinPh !== b.skinPh ||
  a.waterPh !== b.waterPh ||
  [...a.concerns].sort().join(",") !== [...b.concerns].sort().join(",");

/** Step that holds the answer the visitor wants to fix: 0 concerns, 1 selfie, 2 pH. */
export const stepForAnswer = (which: "concerns" | "selfie" | "skinPh" | "waterPh") =>
  which === "concerns" ? 0 : which === "selfie" ? 1 : 2;

export const shopUrl = (q: string) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(q)}`;

export const STORES: { id: string; name: string; url: (q: string) => string }[] = [
  { id: "amazon", name: "Amazon", url: (q) => `https://www.amazon.in/s?k=${encodeURIComponent(q)}` },
  { id: "flipkart", name: "Flipkart", url: (q) => `https://www.flipkart.com/search?q=${encodeURIComponent(q)}` },
  { id: "nykaa", name: "Nykaa", url: (q) => `https://www.nykaa.com/search/result/?q=${encodeURIComponent(q)}` },
  { id: "myntra", name: "Myntra", url: (q) => `https://www.myntra.com/${q.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` },
  { id: "purplle", name: "Purplle", url: (q) => `https://www.purplle.com/search?q=${encodeURIComponent(q)}` },
];
