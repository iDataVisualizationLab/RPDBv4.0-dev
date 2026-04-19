import { PavementLayer } from "@/components/pavement/types";
import { PavementGroup, SlabRow } from "@/components/pavement/PavementControls";

const TEMP_THICKNESS = 10;

function parse<T>(v: any): T[] {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  if (typeof v === "string") {
    try { return JSON.parse(v); }
    catch { return []; }
  }
  return [];
}

export function mapSectionToPavement(row: Record<string, any>) {

  /* ---- Flat structural layers ---- */
  const layers: PavementLayer[] = [
    { id: "base",     name: "Base",     color: "#7e3ace", subLayers: [], value: null as any },
    { id: "subbase",  name: "Subbase",  color: "#4caf50", subLayers: [], value: null as any },
    { id: "subgrade", name: "Subgrade", color: "#f4b400", subLayers: [], value: null as any },
  ];

  const push = (layerId: string, rows: any[], color: string) => {
    const layer = layers.find(l => l.id === layerId);
    if (!layer || !rows || rows.length === 0) return;

    // Group by Order — same order = same sub-layer with multiple types
    const byOrder = new Map<number, any[]>();
    rows.sort((a, b) => (a.Order ?? 0) - (b.Order ?? 0)).forEach(r => {
      const order = r.Order ?? 1;
      if (!byOrder.has(order)) byOrder.set(order, []);
      byOrder.get(order)!.push(r);
    });

    Array.from(byOrder.values()).forEach(group => {
      const hasThickness = group[0].Thickness != null && Number(group[0].Thickness) > 0;
      layer.subLayers.push({
        id:             crypto.randomUUID(),
        intId:          group[0].rowId ?? null,   // ← DB identity for UPDATE matching
        name:           group.map(r => r.strName ?? r.Name ?? "").join(" + "),
        actualThickness: hasThickness ? Number(group[0].Thickness) : null,
        thickness:      hasThickness ? Number(group[0].Thickness) : TEMP_THICKNESS,
        showThickness:  hasThickness,
        types:          group.map(r => ({
          value: r.intId ?? r.strName,
          label: r.strName ?? r.Name
        })),
        color,
        value: 0
      });
    });
  };

  push("base",     parse(row.BaseTypes),    "#7e3ace");
  push("subbase",  parse(row.SubbaseTypes), "#4caf50");
  push("subgrade", parse(row.SubgradeTreat), "#f4b400");

  /* ---- Pavement groups ---- */
  const pavementTypeRows = parse<any>(row.PavementTypes)
    .sort((a, b) => (a.Order ?? 0) - (b.Order ?? 0));

  const pavementGroups: PavementGroup[] = pavementTypeRows.map(pt => {
    const surfaceTextures = parse<any>(pt.SurfaceTextures);
    const surfaceTypes = surfaceTextures.map((st: any) => ({
      value: st.intId ?? st.strName,
      label: st.strName ?? st.Name
    }));

    // Group slabs by Order — same order = same SlabRow with multiple types
    const slabs = parse<any>(pt.Slabs).sort((a: any, b: any) => (a.Order ?? 0) - (b.Order ?? 0));

    let slabRows: SlabRow[];

    if (slabs.length > 0) {
      const slabsByOrder = new Map<number, any[]>();
      slabs.forEach((sl: any) => {
        const order = sl.Order ?? 1;
        if (!slabsByOrder.has(order)) slabsByOrder.set(order, []);
        slabsByOrder.get(order)!.push(sl);
      });

      slabRows = Array.from(slabsByOrder.values()).map(slabGroup => {
        const hasThickness = slabGroup[0].Thickness != null && Number(slabGroup[0].Thickness) > 0;
        return {
          id:             crypto.randomUUID(),
          intId:          slabGroup[0].rowId ?? null,  // ← DB identity for UPDATE matching
          types:          slabGroup.map((sl: any) => ({
            value: sl.intId ?? sl.strName,
            label: sl.strName ?? sl.Name
          })),
          actualThickness: hasThickness ? Number(slabGroup[0].Thickness) : null,
          thickness:      hasThickness ? Number(slabGroup[0].Thickness) : TEMP_THICKNESS,
          showThickness:  hasThickness
        } satisfies SlabRow;
      });
    } else {
      slabRows = [{
        id: crypto.randomUUID(),
        intId: null,
        types: [],
        actualThickness: null,
        thickness: TEMP_THICKNESS,
        showThickness: false
      }];
    }

    return {
      id:                        crypto.randomUUID(),
      pavType:                   { value: pt.intId ?? pt.strName, label: pt.strName ?? pt.Name },
      sectionDataPavementTypeId: pt.intSectionDataPavementTypeId ?? null,
      surfaceTypes,
      slabRows
    } satisfies PavementGroup;
  });

  /* ---- Legacy fields ---- */
  const pavementTypes = pavementTypeRows.map((p: any) => ({
    value: p.intId ?? p.strName,
    label: p.strName ?? p.Name
  }));

  return {
    layers,
    pavementGroups,
    pavementTypes,
    pavementThickness: TEMP_THICKNESS,
    showPavementThickness: false
  };
}