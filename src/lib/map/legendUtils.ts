export type LegendBin = {
  category: string;
  count: number;
  percentage: number;
  miles: number;
  color: string;
};

// Categorize based on TX_CONDITION_SCORE thresholds
export function conditionCategory(score: number):
  | "very-good" | "good" | "fair" | "poor" | "very-poor" | "invalid" {
  if (score < 1) return "invalid";
  if (score >= 90) return "very-good";
  if (score >= 70) return "good";
  if (score >= 50) return "fair";
  if (score >= 35) return "poor";
  return "very-poor";
}

export function categoryColor(key: string): string {
  switch (key) {
    case "very-good": return "rgb(21,128,61)";
    case "good": return "rgb(34,197,94)";
    case "fair": return "rgb(234,179,8)";
    case "poor": return "rgb(249,115,22)";
    case "very-poor": return "rgb(239,68,68)";
    default: return "rgb(200,200,200)"; // invalid
  }
}

// Compute legend bins from a set of PMIS graphics (expects TX_CONDITION_SCORE, TX_LENGTH)
export function computePmisBinsFromFeatures(features: __esri.Graphic[]): LegendBin[] {
  type Key = "very-good" | "good" | "fair" | "poor" | "very-poor" | "invalid";
  const counts: Record<Key, number> = {"very-good":0,"good":0,"fair":0,"poor":0,"very-poor":0,"invalid":0};
  const miles: Record<Key, number> = {"very-good":0,"good":0,"fair":0,"poor":0,"very-poor":0,"invalid":0};
  let total = 0;

  for (const f of features || []) {
    const s = Number((f as any).attributes?.TX_CONDITION_SCORE ?? 0);
    const m = Number((f as any).attributes?.TX_LENGTH ?? 0) || 0;
    const k = conditionCategory(s) as Key;
    counts[k] += 1; miles[k] += m; total += 1;
  }

  const pct = (n: number, d: number) => (d ? (n / d) * 100 : 0);

  return [
    { category: "very-good", count: counts["very-good"], percentage: pct(counts["very-good"], total), miles: miles["very-good"], color: categoryColor("very-good") },
    { category: "good",      count: counts["good"],      percentage: pct(counts["good"],      total), miles: miles["good"],      color: categoryColor("good") },
    { category: "fair",      count: counts["fair"],      percentage: pct(counts["fair"],      total), miles: miles["fair"],      color: categoryColor("fair") },
    { category: "poor",      count: counts["poor"],      percentage: pct(counts["poor"],      total), miles: miles["poor"],      color: categoryColor("poor") },
    { category: "very-poor", count: counts["very-poor"], percentage: pct(counts["very-poor"], total), miles: miles["very-poor"], color: categoryColor("very-poor") },
    { category: "invalid",   count: counts["invalid"],   percentage: pct(counts["invalid"],   total), miles: miles["invalid"],   color: categoryColor("invalid") },
  ];
}
