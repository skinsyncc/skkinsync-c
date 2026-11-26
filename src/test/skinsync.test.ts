import { describe, expect, it } from "vitest";
import { detectConcerns, recommend } from "@/lib/skinsync";

describe("SkinSync rules", () => {
  it("Sunita example: alkaline water + pH 5.9 + acne", () => {
    const ids = recommend(5.9, 8.2, ["acne"]).map((r) => r.id);
    expect(ids).toEqual(["cleanser", "rebalance", "bha", "barrier", "spf"]);
  });
  it("no rebalancing toner for neutral water", () => {
    expect(recommend(5.0, 7.0, []).map((r) => r.id)).not.toContain("rebalance");
  });
  it("detects Hindi pimples", () => {
    expect(detectConcerns("मुझे माथे और ठोड़ी पर मुंहासे होते हैं")).toContain("acne");
  });
});

import { recommend } from "@/lib/skinsync";

describe("product links", () => {
  it("every recommendation links to one exact product page, never a search page", () => {
    const recs = recommend(6.2, 8.2, ["acne", "pigmentation", "dullness", "sensitivity", "dryness"]);
    for (const r of recs) expect(r.url).toMatch(/^https:\/\/www\.amazon\.in\/dp\/[A-Z0-9]{10}$/);
  });
  it("alkaline water gets the pH 5.5 cleanser", () => {
    expect(recommend(5.5, 8.2, [])[0]!.url).toBe("https://www.amazon.in/dp/B078Z9PZ93");
  });
});
