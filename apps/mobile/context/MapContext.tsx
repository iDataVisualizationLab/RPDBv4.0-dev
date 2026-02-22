import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Base map configurations
export const BASE_MAPS = {
  LIGHT: {
    name: 'TxDOT Light Gray',
    url: 'https://www.arcgis.com/sharing/rest/content/items/507a9905e7154ce484617c7327ee8bc4/resources/styles/root.json',
  },
  DARK: {
    name: 'TxDOT Dark Gray',
    url: 'https://www.arcgis.com/sharing/rest/content/items/4bd376c56f314bc5a36446630db604a6/resources/styles/root.json',
  },
  DEFAULT: {
    name: 'TxDOT',
    url: 'https://tiles.arcgis.com/tiles/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Vector_Tile_Basemap/VectorTileServer',
  }
};

// Theme colors for light and dark modes
export const LIGHT_THEME = {
  background: '#ffffff',
  surface: '#f3f4f6',
  surfaceVariant: '#f9fafb',
  primary: '#3b82f6',
  primaryDark: '#2563eb',
  text: '#1f2937',
  textSecondary: '#6b7280',
  textTertiary: '#9ca3af',
  border: '#e5e7eb',
  borderLight: '#f3f4f6',
  menuBg: '#ffffff',
  divider: '#e5e7eb',
  error: '#ef4444',
};

export const DARK_THEME = {
  background: '#111827',
  surface: '#1f2937',
  surfaceVariant: '#374151',
  primary: '#3b82f6',
  primaryDark: '#2563eb',
  text: '#f9fafb',
  textSecondary: '#d1d5db',
  textTertiary: '#9ca3af',
  border: '#374151',
  borderLight: '#4b5563',
  menuBg: '#1f2937',
  divider: '#374151',
  error: '#ef4444',
};

interface MapContextType {
  isDarkMode: boolean;
  setIsDarkMode: (value: boolean) => void;
  basemapUrl: string;
  theme: typeof LIGHT_THEME;
}

const MapContext = createContext<MapContextType | undefined>(undefined);

export function MapProvider({ children }: { children: React.ReactNode }) {
  const [isDarkMode, setIsDarkModeState] = useState(false);

  // Load dark mode preference on mount
  useEffect(() => {
    AsyncStorage.getItem('darkMode').then((value) => {
      if (value !== null) {
        setIsDarkModeState(value === 'true');
      }
    });
  }, []);

  // Save dark mode preference when it changes
  const setIsDarkMode = (value: boolean) => {
    setIsDarkModeState(value);
    AsyncStorage.setItem('darkMode', value.toString());
  };

  // Switch between Light Gray and Dark Gray basemaps based on dark mode
  const basemapUrl = isDarkMode ? BASE_MAPS.DARK.url : BASE_MAPS.LIGHT.url;
  const theme = isDarkMode ? DARK_THEME : LIGHT_THEME;

  return (
    <MapContext.Provider value={{ isDarkMode, setIsDarkMode, basemapUrl, theme }}>
      {children}
    </MapContext.Provider>
  );
}

export function useMap() {
  const context = useContext(MapContext);
  if (context === undefined) {
    throw new Error('useMap must be used within a MapProvider');
  }
  return context;
}
