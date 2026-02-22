"use client"
import { createContext, useContext, useState, ReactNode } from "react";

type MapContextType = {
  basemapUrl: string;
  setBasemapUrl: (url: string) => void;
  mapOpacity: number;
  setMapOpacity: (opacity: number) => void;
};

const MapContext = createContext<MapContextType | undefined>(undefined);

export const MapProvider = ({ children }: { children: ReactNode }) => {
  const [basemapUrl, setBasemapUrl] = useState(
    'https://www.arcgis.com/sharing/rest/content/items/507a9905e7154ce484617c7327ee8bc4/resources/styles/root.json'
  );
  const [mapOpacity, setMapOpacity] = useState(100);

  return (
    <MapContext.Provider value={{ basemapUrl, setBasemapUrl, mapOpacity, setMapOpacity }}>
      {children}
    </MapContext.Provider>
  );
};

export const useMap = (): MapContextType => {
  const context = useContext(MapContext);
  if (!context) {
    throw new Error("useMap must be used within a MapProvider");
  }
  return context;
};
