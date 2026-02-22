/**
 * Normalize a route string to an uppercase compact form, zero-padding digits when present.
 */
export const normalizeRoute = (term: string): string => {
  const t = (term || "").toUpperCase().replace(/\s+/g, "");
  const m = t.match(/^([A-Z]+)(\d{1,4})$/);
  return m ? `${m[1]}${m[2].padStart(4, "0")}` : t;
};

/** Roadbed letters that appear in TxDOT PMIS data. */
const ROADBED_CHARS = new Set(["A", "K", "L", "R", "X"]);

/**
 * Normalize a highway ID to canonical GeoJSON RTE_NM format.
 *
 * Matches the Python `_normalize_highway_id` logic:
 *  - No suffix:         "IH0035"     → "IH0035G"
 *  - Single-char suffix: "IH0035 A"  → "IH0035-AG"  (roadbed only)
 *  - Multi-char suffix:  "BI0010 CK" → "BI0010C-KG" (route-suffix + roadbed)
 *
 * Also handles:
 *  - Zero-padding:       "IH35 A"    → "IH0035-AG"
 *  - Already normalized: "IH0035-AG" → "IH0035-AG"  (pass-through)
 */
export function normalizeHighwayId(highway: string): string {
  const hw = String(highway || "").trim().toUpperCase();

  // Strip spaces/dashes, then parse prefix + number + suffix
  const m = hw.match(/^([A-Z]+)(\d+)[\s-]*([A-Z]*)$/);
  if (!m) {
    // Cannot parse — fallback: replace spaces with dashes, ensure trailing G
    const fallback = hw.replace(/\s+/g, "-");
    return fallback.endsWith("G") ? fallback : fallback + "G";
  }

  const prefix = m[1];
  const number = m[2].padStart(4, "0");
  const suffix = m[3];

  if (!suffix) {
    // No suffix → append G
    return `${prefix}${number}G`;
  }

  // Check if already in GeoJSON format (ends with G and char before G is a roadbed letter)
  if (suffix.endsWith("G") && suffix.length >= 2) {
    const beforeG = suffix[suffix.length - 2];
    if (ROADBED_CHARS.has(beforeG)) {
      // Already has roadbed + G — reconstruct in canonical form
      const rest = suffix.slice(0, -2); // everything before roadbed+G
      if (rest) {
        return `${prefix}${number}${rest}-${beforeG}G`;
      }
      return `${prefix}${number}-${beforeG}G`;
    }
  }

  const lastChar = suffix.slice(-1);

  if (ROADBED_CHARS.has(lastChar)) {
    const direction = suffix.slice(0, -1);
    if (!direction) {
      // Single-char suffix (roadbed only): "A" → "-AG"
      return `${prefix}${number}-${lastChar}G`;
    }
    // Multi-char suffix (direction + roadbed): "CK" → "C-KG", "EA" → "E-AG"
    return `${prefix}${number}${direction}-${lastChar}G`;
  }

  // Suffix doesn't end with a roadbed letter — append G as-is
  return `${prefix}${number}${suffix}G`;
}

/**
 * Build an ArcGIS SQL WHERE clause that matches a highway (and optionally a county/location)
 * against the TX_SIGNED_HIGHWAY_RDBD_ID field using the normalized highway ID.
 *
 * @param highway  - Raw highway string (e.g., "IH0035 A", "IH35A", "BI0010 CK")
 * @param options  - Optional location and field configuration
 * @returns SQL WHERE clause string
 */
export function buildHighwayWhereClause(
  highway: string,
  options?: {
    county?: string;
    location?: string;
    locationType?: "county" | "district";
    locationField?: string;
  }
): string {
  const hw = String(highway || "").trim().toUpperCase();

  // Detect whether the input has a direction/roadbed suffix.
  // Bare highways (e.g. "IH0035", "US0290") get LIKE prefix matching so they
  // match all direction/roadbed variants (IH0035W-AG, IH0035E-KG, etc.).
  // Highways with a suffix (e.g. "IH0035 A", "IH0035W-AG") get exact matching.
  const m = hw.match(/^([A-Z]+)(\d+)[\s-]*([A-Z]*)$/);
  const hasSuffix = m ? m[3].length > 0 : false;

  let whereHighway: string;
  if (hasSuffix) {
    const normalized = normalizeHighwayId(hw);
    whereHighway = `TX_SIGNED_HIGHWAY_RDBD_ID = '${normalized}'`;
  } else {
    // Bare highway — use prefix match to catch all direction/roadbed variants
    const prefix = m ? m[1] : hw.replace(/\d+.*$/, "");
    const number = m ? m[2].padStart(4, "0") : "";
    const base = `${prefix}${number}`;
    whereHighway = `TX_SIGNED_HIGHWAY_RDBD_ID LIKE '${base}%'`;
  }

  // Determine location filter
  const loc = options?.location || options?.county || "";
  if (!loc) return whereHighway;

  const fieldName =
    options?.locationField ||
    (options?.locationType === "district" ? "RESPONSIBLE_DISTRICT" : "COUNTY");
  const normLoc = loc.replace(/^\s*\d+\s*[-–—]\s*/, "").toUpperCase().trim();
  if (!normLoc) return whereHighway;

  return `${whereHighway} AND UPPER(${fieldName}) LIKE '%${normLoc}%'`;
}
