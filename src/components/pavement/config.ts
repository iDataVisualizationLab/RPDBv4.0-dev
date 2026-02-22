// config.ts

import { PavementLayer, SelectOption } from "./types";

/* ============================
   Visualization
============================ */
export const SCALE = 8; // px per inch


/* ============================
   Default Pavement Structure
============================ */
export const defaultLayers: PavementLayer[] = [
  {
    id: "surface",
    name: "Surface",
    color: "#1da1f2",
    subLayers: [],
    value: null as any
  },
  {
    id: "base",
    name: "Base",
    color: "#7e3ace",
    subLayers: [],
    value: null as any
  },
  {
    id: "subbase",
    name: "Subbase",
    color: "#4caf50",
    subLayers: [],
    value: null as any
  },
  {
    id: "subgrade",
    name: "Subgrade",
    color: "#f4b400",
    subLayers: [],
    value: null as any
  }
];
