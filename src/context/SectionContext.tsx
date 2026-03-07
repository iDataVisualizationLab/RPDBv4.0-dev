'use client';

import { createContext, useContext, useState, ReactNode } from "react";

interface SectionContextType {
  data: any[];
  isDetailsModalOpen: boolean;
  setDetailsModalOpen: (isDetailsModalOpen: boolean) => void;
  setModalData: (data: any[]) => void;
  getCoordinates: () => { x: number | null; y: number | null };
  selectedPointId: number | null;
  setSelectedPointId: (id: number | null) => void;
  mapGoTo: ((lat: number, lng: number) => void) | null;
  setMapGoTo: (fn: ((lat: number, lng: number) => void) | null) => void;
}

const SectionContext = createContext<SectionContextType | undefined>(undefined);

export const SectionProvider = ({ children }: { children: ReactNode }) => {
  const [isDetailsModalOpen, setDetailsModalOpen] = useState(false);
  const [data, setData] = useState<any[]>([]);
  const [coordinates, setCoordinates] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [selectedPointId, setSelectedPointId] = useState<number | null>(null);
  const [mapGoTo, setMapGoToState] = useState<((lat: number, lng: number) => void) | null>(null);

  const setMapGoTo = (fn: ((lat: number, lng: number) => void) | null) => {
    setMapGoToState(() => fn);
  };

  const setModalData = (data: any[]) => {
    setData(data);
  };

  const getCoordinates = () => {
    return { x: coordinates.x, y: coordinates.y };
  };

  return (
    <SectionContext.Provider value={{
      data,
      isDetailsModalOpen,
      setDetailsModalOpen,
      setModalData,
      getCoordinates,
      selectedPointId,
      setSelectedPointId,
      mapGoTo,
      setMapGoTo,
    }}>
      {children}
    </SectionContext.Provider>
  );
};

export const useSectionModal = () => {
  const context = useContext(SectionContext);
  if (!context) {
    throw new Error("useSectionModal must be used within a SectionProvider");
  }
  return context;
};
