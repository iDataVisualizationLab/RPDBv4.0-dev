import { PavementLayer } from "@/components/pavement/types";

/**
 * Used ONLY for drawing when DB thickness is unknown
 */
const TEMP_THICKNESS = 10;

/* ======================================================
   Safe parser (DB may send array | JSON | null)
====================================================== */
function parse<T>(v: any): T[] {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  if (typeof v === "string") {
    try {
      return JSON.parse(v);
    } catch {
      return [];
    }
  }
  return [];
}

/* ======================================================
   Main mapper
====================================================== */
export function mapSectionToPavement(row: Record<string, any>) {

  /* =========================
     Initialize structural layers
  ========================= */
  const layers: PavementLayer[] = [
    {
      id: "surface", name: "Surface", color: "#1da1f2", subLayers: [],
      value: null as any
    },
    {
      id: "base", name: "Base", color: "#7e3ace", subLayers: [],
      value: null as any
    },
    {
      id: "subbase", name: "Subbase", color: "#4caf50", subLayers: [],
      value: null as any
    },
    {
      id: "subgrade", name: "Subgrade", color: "#f4b400", subLayers: [],
      value: null as any
    }
  ];

  /* =========================
     Helper: push DB rows → subLayers
  ========================= */
  const push = (
    layerId: string,
    rows: any[],
    color: string
  ) => {
    const layer = layers.find(l => l.id === layerId);
    if (!layer || !rows || rows.length === 0) return;

    rows
      .sort((a, b) => (a.Order ?? 0) - (b.Order ?? 0))
      .forEach(r => {
        const hasThickness =
          r.Thickness !== null &&
          r.Thickness !== undefined &&
          Number(r.Thickness) > 0;

        layer.subLayers.push({
          id: crypto.randomUUID(),

          // purely UI label (not shown in viz, but useful later)
          name: r.strName ?? r.Name ?? "",

          actualThickness: hasThickness ? Number(r.Thickness) : null,

          // thickness used ONLY for drawing
          thickness: hasThickness ? Number(r.Thickness) : TEMP_THICKNESS,

          showThickness: hasThickness,

          // IMPORTANT: visualization checks sub.types.length > 0
          types: [
            {
              value: r.intId ?? r.Id ?? r.strName,
              label: r.strName ?? r.Name
            }
          ],

          color,
          value: 0
        });
      });
  };

  /* =========================
     Structural layers from DB
  ========================= */
  push("surface",  parse(row.SurfaceTextures), "#1da1f2");
  push("base",     parse(row.BaseTypes),       "#7e3ace");
  push("subbase",  parse(row.SubbaseTypes),    "#4caf50");
  push("subgrade", parse(row.SubgradeTreat),   "#f4b400");

  /* =========================
     Pavement (overall)
  ========================= */
  const pavementTypeRows = parse<any>(row.PavementTypes);

  const pavementTypes = pavementTypeRows.map(p => ({
    value: p.intId ?? p.Id ?? p.strName,
    label: p.strName ?? p.Name
  }));

  const pavementThicknessFromDB =
    pavementTypeRows.length > 0 &&
    pavementTypeRows[0].Thickness !== null &&
    pavementTypeRows[0].Thickness !== undefined &&
    Number(pavementTypeRows[0].Thickness) > 0
      ? Number(pavementTypeRows[0].Thickness)
      : null;

  const pavementThickness = pavementThicknessFromDB ?? TEMP_THICKNESS;
  const showPavementThickness = pavementThicknessFromDB !== null;

  /* =========================
     Final output
  ========================= */
  return {
    layers,
    pavementTypes,
    pavementThickness,
    showPavementThickness
  };
}
