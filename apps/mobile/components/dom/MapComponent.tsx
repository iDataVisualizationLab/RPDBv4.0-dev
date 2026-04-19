'use dom';

import { useEffect, useRef, useState } from 'react';

interface MapComponentProps {
  dom?: import('expo/dom').DOMProps;
  selectedYear?: number;
  onYearChange?: (year: number) => void;
}

export default function MapComponent({
  dom,
  selectedYear = 2022,
  onYearChange,
}: MapComponentProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  const [layers, setLayers] = useState({
    refMarkers: false,
    highways: false,
    pmis: true,
  });

  const API_BASE = 'https://txrpdb-backend.azurewebsites.net';

  // Available years
  const years = Array.from({ length: 2023 - 1996 + 1 }, (_, i) => 2023 - i);

  // Update PMIS layer URL whenever selectedYear changes (after map is initialized)
  useEffect(() => {
    const pmisLayer = (window as any).__pmisLayer;
    if (!pmisLayer || !mapLoaded) return;
    pmisLayer.url = `${API_BASE}/db/pmis/pmis_geojson_by_year?year=${selectedYear}&resource_id=1`;
    pmisLayer.refresh();
  }, [selectedYear, mapLoaded]);

  useEffect(() => {
    // Load ArcGIS CSS
    const cssLink = document.createElement('link');
    cssLink.rel = 'stylesheet';
    cssLink.href = 'https://js.arcgis.com/4.28/esri/themes/light/main.css';
    document.head.appendChild(cssLink);

    // Load ArcGIS JS API
    const script = document.createElement('script');
    script.src = 'https://js.arcgis.com/4.28/';
    script.async = true;
    script.onload = () => {
      initializeMap();
    };
    document.head.appendChild(script);

    return () => {
      cssLink.remove();
      script.remove();
    };
  }, []);

  const initializeMap = () => {
    // ArcGIS AMD loader - using window.require which is defined by the ArcGIS JS API
    const amdRequire = (window as any).require;
    if (!amdRequire) {
      console.error('ArcGIS AMD loader not available');
      return;
    }
    
    amdRequire([
      'esri/Map',
      'esri/views/MapView',
      'esri/layers/VectorTileLayer',
      'esri/layers/GeoJSONLayer',
      'esri/layers/FeatureLayer',
      'esri/widgets/Search',
      'esri/config',
    ], (Map: any, MapView: any, VectorTileLayer: any, GeoJSONLayer: any, FeatureLayer: any, Search: any, esriConfig: any) => {
      esriConfig.apiKey = 'AAPKdec314cf645a408e8d7fefaad73d1b04D_VHPN-eK0x0Mqx9tLkfn-4f0Hb3BJBNfuzVUvqkNkTdkmZfB_vmkJUcqrSkdNE_';

      // TxDOT Basemap
      const basemapLayer = new VectorTileLayer({
        url: 'https://tiles.arcgis.com/tiles/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Vector_Tile_Basemap/VectorTileServer',
      });

      const map = new Map({
        basemap: {
          baseLayers: [basemapLayer],
        },
      });

      const view = new MapView({
        container: mapRef.current,
        map: map,
        center: [-99.5, 31.5], // Texas center
        zoom: 6,
        ui: {
          components: ['zoom'],
        },
        popup: {
          dockEnabled: true,
          dockOptions: {
            buttonEnabled: false,
            breakpoint: false,
            position: 'bottom-center',
          },
        },
      });

      // PMIS GeoJSON Layer with condition-based coloring
      const pmisLayer = new GeoJSONLayer({
        id: 'pmis-geojson',
        url: `${API_BASE}/db/pmis/pmis_geojson_by_year?year=${selectedYear}&resource_id=1`,
        title: 'PMIS Data',
        popupTemplate: {
          title: 'Pavement Information',
          content: `
            <b>Highway:</b> {TX_SIGNED_HIGHWAY_RDBD_ID}<br>
            <b>Year:</b> {EFF_YEAR}<br>
            <b>Condition Score:</b> {TX_CONDITION_SCORE}<br>
            <b>Distress Score:</b> {TX_DISTRESS_SCORE}<br>
            <b>Ride Score:</b> {TX_RIDE_SCORE}<br>
            <b>AADT:</b> {TX_AADT_CURRENT}<br>
            <b>Pavement Type:</b> {BROAD_PAV_TYPE}
          `,
        },
        renderer: {
          type: 'unique-value',
          valueExpression: `
            var s = $feature.TX_CONDITION_SCORE;
            if (s < 1) return 'Invalid';
            if (s >= 90) return 'Very Good';
            if (s >= 70) return 'Good';
            if (s >= 50) return 'Fair';
            if (s >= 35) return 'Poor';
            return 'Very Poor';
          `,
          uniqueValueInfos: [
            { value: 'Invalid', symbol: { type: 'simple-line', color: [200, 200, 200, 0.6], width: 2 } },
            { value: 'Very Poor', symbol: { type: 'simple-line', color: [239, 68, 68, 0.9], width: 2 } },
            { value: 'Poor', symbol: { type: 'simple-line', color: [249, 115, 22, 0.9], width: 2 } },
            { value: 'Fair', symbol: { type: 'simple-line', color: [234, 179, 8, 0.9], width: 2 } },
            { value: 'Good', symbol: { type: 'simple-line', color: [34, 197, 94, 0.9], width: 2 } },
            { value: 'Very Good', symbol: { type: 'simple-line', color: [21, 128, 61, 0.9], width: 2 } },
          ],
        },
      });

      // Highway Layer
      const highwayLayer = new FeatureLayer({
        url: 'https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Roadways_Search/FeatureServer/0',
        title: 'Highways',
        visible: false,
        renderer: {
          type: 'simple',
          symbol: {
            type: 'simple-line',
            color: [0, 0, 0, 0.4],
            width: 1,
          },
        },
      });

      // Reference Markers Layer
      const refMarkersLayer = new FeatureLayer({
        url: 'https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Reference_Markers/FeatureServer/0',
        title: 'Reference Markers',
        visible: false,
        definitionExpression: 'MOD(MRKR_NBR, 200) = 0',
        renderer: {
          type: 'simple',
          symbol: {
            type: 'simple-marker',
            color: [0, 0, 0, 1],
            size: 5,
            outline: { color: [255, 255, 255, 0.4], width: 1 },
          },
        },
      });

      map.addMany([highwayLayer, pmisLayer, refMarkersLayer]);

      // Add Search widget
      const searchWidget = new Search({
        view: view,
        container: document.createElement('div'),
      });
      view.ui.add(searchWidget, { position: 'top-left' });

      // Store references
      (window as any).__arcgisView = view;
      (window as any).__arcgisMap = map;
      (window as any).__pmisLayer = pmisLayer;
      (window as any).__highwayLayer = highwayLayer;
      (window as any).__refMarkersLayer = refMarkersLayer;

      view.when(() => {
        setLoading(false);
        setMapLoaded(true);
      });
    });
  };

  // Update layer visibility
  const toggleLayer = (layerKey: keyof typeof layers) => {
    const newState = !layers[layerKey];
    setLayers((prev) => ({ ...prev, [layerKey]: newState }));

    const layerMap: Record<string, any> = {
      refMarkers: (window as any).__refMarkersLayer,
      highways: (window as any).__highwayLayer,
      pmis: (window as any).__pmisLayer,
    };

    if (layerMap[layerKey]) {
      layerMap[layerKey].visible = newState;
    }
  };

  return (
    <div style={styles.container}>
      {/* Map Container */}
      <div ref={mapRef} style={styles.mapContainer}></div>

      {/* Loading Overlay */}
      {loading && (
        <div style={styles.loadingOverlay}>
          <div style={styles.spinner}></div>
          <p style={styles.loadingText}>Loading Map...</p>
        </div>
      )}

      {/* Legend Panel */}
      {mapLoaded && showLegend && (
        <div style={styles.legend}>
          <div style={styles.legendHeader}>
            <span style={styles.legendTitle}>Layers</span>
            <button 
              onClick={() => setShowLegend(false)} 
              style={styles.closeButton}
            >
              ×
            </button>
          </div>

          {/* Reference Markers */}
          <label style={styles.legendItem}>
            <input
              type="checkbox"
              checked={layers.refMarkers}
              onChange={() => toggleLayer('refMarkers')}
              style={styles.checkbox}
            />
            <span style={styles.legendDot}></span>
            Reference Markers
          </label>

          {/* Highways */}
          <label style={styles.legendItem}>
            <input
              type="checkbox"
              checked={layers.highways}
              onChange={() => toggleLayer('highways')}
              style={styles.checkbox}
            />
            <span style={{ ...styles.legendLine, backgroundColor: '#000' }}></span>
            Highways
          </label>

          {/* PMIS Data */}
          <label style={styles.legendItem}>
            <input
              type="checkbox"
              checked={layers.pmis}
              onChange={() => toggleLayer('pmis')}
              style={styles.checkbox}
            />
            <span style={{ ...styles.legendLine, backgroundColor: '#2563eb' }}></span>
            PMIS Data
            <select
              value={selectedYear}
              onChange={(e) => onYearChange?.(Number(e.target.value))}
              style={styles.yearSelect}
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>

          {/* PMIS Legend */}
          {layers.pmis && (
            <div style={styles.pmisLegend}>
              <div style={styles.pmisItem}>
                <span style={{ ...styles.pmisLine, backgroundColor: '#15803d' }}></span>
                Very Good (≥ 90)
              </div>
              <div style={styles.pmisItem}>
                <span style={{ ...styles.pmisLine, backgroundColor: '#22c55e' }}></span>
                Good (70-89)
              </div>
              <div style={styles.pmisItem}>
                <span style={{ ...styles.pmisLine, backgroundColor: '#eab308' }}></span>
                Fair (50-69)
              </div>
              <div style={styles.pmisItem}>
                <span style={{ ...styles.pmisLine, backgroundColor: '#f97316' }}></span>
                Poor (35-49)
              </div>
              <div style={styles.pmisItem}>
                <span style={{ ...styles.pmisLine, backgroundColor: '#ef4444' }}></span>
                Very Poor (1-34)
              </div>
              <div style={styles.pmisItem}>
                <span style={{ ...styles.pmisLine, backgroundColor: '#c8c8c8' }}></span>
                Invalid (&lt; 1)
              </div>
            </div>
          )}
        </div>
      )}

      {/* Show Legend Button */}
      {mapLoaded && !showLegend && (
        <button
          onClick={() => setShowLegend(true)}
          style={styles.showLegendButton}
        >
          ☰
        </button>
      )}

      {/* Zoom Info */}
      {mapLoaded && (
        <div style={styles.zoomInfo}>
          TxDOT_Vector_Tile_Basemap
        </div>
      )}

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .esri-search {
          width: 220px !important;
        }
        .esri-popup__main-container {
          max-width: 280px !important;
        }
      `}</style>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: '100%',
    height: '100%',
    position: 'relative',
    backgroundColor: '#f0f0f0',
  },
  mapContainer: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    zIndex: 100,
  },
  spinner: {
    width: 40,
    height: 40,
    border: '4px solid #e5e7eb',
    borderTopColor: '#2563eb',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  loadingText: {
    marginTop: 12,
    color: '#374151',
    fontSize: 14,
  },
  legend: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
    zIndex: 50,
    minWidth: 180,
    maxWidth: 220,
    fontSize: 13,
  },
  legendHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottom: '1px solid #e5e7eb',
  },
  legendTitle: {
    fontWeight: 600,
    color: '#1f2937',
  },
  closeButton: {
    background: 'none',
    border: 'none',
    fontSize: 20,
    cursor: 'pointer',
    color: '#6b7280',
    padding: 0,
    lineHeight: 1,
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    cursor: 'pointer',
    color: '#374151',
  },
  checkbox: {
    width: 14,
    height: 14,
    cursor: 'pointer',
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    backgroundColor: '#000',
  },
  legendLine: {
    width: 20,
    height: 3,
    borderRadius: 2,
  },
  yearSelect: {
    marginLeft: 'auto',
    padding: '2px 4px',
    fontSize: 12,
    border: '1px solid #d1d5db',
    borderRadius: 4,
    backgroundColor: 'white',
  },
  pmisLegend: {
    marginTop: 8,
    marginLeft: 22,
    paddingTop: 8,
    borderTop: '1px solid #e5e7eb',
  },
  pmisItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
    fontSize: 11,
    color: '#6b7280',
  },
  pmisLine: {
    width: 16,
    height: 3,
    borderRadius: 2,
  },
  showLegendButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 36,
    height: 36,
    backgroundColor: 'white',
    border: 'none',
    borderRadius: 6,
    boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
    fontSize: 18,
    cursor: 'pointer',
    zIndex: 50,
  },
  zoomInfo: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(255,255,255,0.85)',
    padding: '4px 8px',
    borderRadius: 4,
    fontSize: 11,
    color: '#6b7280',
    zIndex: 50,
  },
};
