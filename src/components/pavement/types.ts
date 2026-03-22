// components/pavement/types.ts

export interface SelectOption {
  value: number;
  label: string;
}

export interface SubLayer {
  id: string;
  intId?:         number | null;
  value: number;
  name: string;
  thickness: number;          // Fallback thickness for drawing ONLY
  actualThickness?: number | null;   // DB or user input
  showThickness?: boolean;    // Whether actualThickness exists
  types: SelectOption[];
  color?: string;
}

export interface PavementLayer {
  id: string;
  value: number;
  name: "Surface" | "Base" | "Subbase" | "Subgrade";
  color: string;
  subLayers: SubLayer[];
}
