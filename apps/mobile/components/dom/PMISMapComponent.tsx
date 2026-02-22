'use dom';

import { useEffect, useRef, useState, useCallback } from 'react';

// Message types for communication with React Native
type MessageToNative = {
  type: 'mapLoaded' | 'featureSelected' | 'searchResult' | 'layerToggled' | 'yearChanged' | 'error';
  payload?: any;
};

type MessageFromNative = {
  type: 'search' | 'toggleLayer' | 'changeYear' | 'zoomToExtent' | 'filterByCategory';
  payload?: any;
};

interface PMISMapComponentProps {
  dom?: import('expo/dom').DOMProps;
  selectedYear?: number;
  onMessage?: (message: MessageToNative) => void;
}

// Color constants matching web app
const CONDITION_COLORS = {
  'Very Good': { rgb: [21, 128, 61], hex: '#15803d' },
  'Good': { rgb: [34, 197, 94], hex: '#22c55e' },
  'Fair': { rgb: [234, 179, 8], hex: '#eab308' },
  'Poor': { rgb: [249, 115, 22], hex: '#f97316' },
  'Very Poor': { rgb: [239, 68, 68], hex: '#ef4444' },
  'Invalid': { rgb: [200, 200, 200], hex: '#c8c8c8' },
};

export default function PMISMapComponent({
  dom,
  selectedYear = 2022,
  onMessage,
}: PMISMapComponentProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const currentYearRef = useRef(selectedYear);

  // Send message to React Native
  const sendMessage = useCallback((message: MessageToNative) => {
    if (onMessage) {
      onMessage(message);
    }
    // Also post to window for WebView communication
    if ((window as any).ReactNativeWebView) {
      (window as any).ReactNativeWebView.postMessage(JSON.stringify(message));
    }
  }, [onMessage]);

  // Normalize highway input (e.g., "ih35" -> "IH0035")
  const normalizeHighway = (term: string): string[] => {
    const t = (term || '').toUpperCase().replace(/\s+/g, '');
    const m = t.match(/^([A-Z]+)(\d{1,4})$/);
    const normalized = m ? `${m[1]}${m[2].padStart(4, '0')}` : t;
    
    const formats = [normalized, term.toUpperCase()];
    if (normalized.startsWith('IH')) formats.push(normalized.replace('IH', 'I'));
    else if (normalized.startsWith('I') && !normalized.startsWith('IH')) formats.push(normalized.replace('I', 'IH'));
    
    return [...new Set(formats)];
  };

  // Search and zoom to highway
  const searchHighway = useCallback(async (searchTerm: string) => {
    const view = (window as any).__arcgisView;
    const pmisLayer = (window as any).__pmisLayer;
    const GraphicsLayer = (window as any).__GraphicsLayer;
    const Graphic = (window as any).__Graphic;
    
    if (!view || !pmisLayer) {
      sendMessage({ type: 'error', payload: 'Map not ready' });
      return;
    }

    setIsTransitioning(true);

    try {
      // Get or create highlight layer
      let highlightLayer = view.map.findLayerById('highlight-layer');
      if (!highlightLayer) {
        highlightLayer = new GraphicsLayer({ id: 'highlight-layer' });
        view.map.add(highlightLayer);
      }
      highlightLayer.removeAll();

      const formats = normalizeHighway(searchTerm);
      const whereClause = formats.map(f => `TX_SIGNED_HIGHWAY_RDBD_ID = '${f}'`).join(' OR ');

      const query = pmisLayer.createQuery();
      query.where = whereClause;
      query.returnGeometry = true;
      query.outFields = ['*'];

      const result = await pmisLayer.queryFeatures(query);

      if (result.features.length === 0) {
        // Try fuzzy search
        const base = searchTerm.replace(/[^0-9]/g, '');
        query.where = `TX_SIGNED_HIGHWAY_RDBD_ID LIKE '%${base}%'`;
        const fuzzyResult = await pmisLayer.queryFeatures(query);
        
        if (fuzzyResult.features.length === 0) {
          sendMessage({ type: 'searchResult', payload: { found: false, term: searchTerm } });
          setIsTransitioning(false);
          return;
        }
        result.features = fuzzyResult.features;
      }

      // Zoom to extent
      const extentResult = await pmisLayer.queryExtent(query);
      if (extentResult.extent) {
        await view.goTo(extentResult.extent.expand(1.2), { duration: 1000 });
      }

      // Add highlight graphics
      result.features.forEach((feature: any) => {
        const score = feature.attributes.TX_CONDITION_SCORE;
        let colorKey: keyof typeof CONDITION_COLORS;
        if (score >= 90) colorKey = 'Very Good';
        else if (score >= 70) colorKey = 'Good';
        else if (score >= 50) colorKey = 'Fair';
        else if (score >= 35) colorKey = 'Poor';
        else if (score >= 1) colorKey = 'Very Poor';
        else colorKey = 'Invalid';

        const color = CONDITION_COLORS[colorKey].rgb;

        // Black outline
        highlightLayer.add(new Graphic({
          geometry: feature.geometry,
          symbol: { type: 'simple-line', color: [0, 0, 0, 1], width: 8, cap: 'round', join: 'round' },
        }));
        // White glow
        highlightLayer.add(new Graphic({
          geometry: feature.geometry,
          symbol: { type: 'simple-line', color: [255, 255, 255, 0.5], width: 5 },
        }));
        // Colored line
        highlightLayer.add(new Graphic({
          geometry: feature.geometry,
          symbol: { type: 'simple-line', color: [...color, 1], width: 4, cap: 'round' },
          attributes: feature.attributes,
          popupTemplate: {
            title: 'Highway Segment',
            content: `
              <b>Highway:</b> ${feature.attributes.TX_SIGNED_HIGHWAY_RDBD_ID}<br>
              <b>Condition Score:</b> ${feature.attributes.TX_CONDITION_SCORE}<br>
              <b>Distress Score:</b> ${feature.attributes.TX_DISTRESS_SCORE}<br>
              <b>Ride Score:</b> ${feature.attributes.TX_RIDE_SCORE}
            `,
          },
        }));
      });

      // Calculate statistics
      const stats = calculateHighwayStats(result.features);
      
      sendMessage({ 
        type: 'searchResult', 
        payload: { 
          found: true, 
          term: searchTerm,
          count: result.features.length,
          stats,
        } 
      });
    } catch (error) {
      sendMessage({ type: 'error', payload: String(error) });
    }

    setIsTransitioning(false);
  }, [sendMessage]);

  // Calculate highway statistics
  const calculateHighwayStats = (features: any[]) => {
    const bins: Record<string, { count: number; miles: number }> = {
      'very-good': { count: 0, miles: 0 },
      'good': { count: 0, miles: 0 },
      'fair': { count: 0, miles: 0 },
      'poor': { count: 0, miles: 0 },
      'very-poor': { count: 0, miles: 0 },
      'invalid': { count: 0, miles: 0 },
    };

    let totalMiles = 0;

    features.forEach(f => {
      const score = f.attributes.TX_CONDITION_SCORE;
      const length = parseFloat(f.attributes.TX_LENGTH) || 0;
      totalMiles += length;

      if (score >= 90) { bins['very-good'].count++; bins['very-good'].miles += length; }
      else if (score >= 70) { bins['good'].count++; bins['good'].miles += length; }
      else if (score >= 50) { bins['fair'].count++; bins['fair'].miles += length; }
      else if (score >= 35) { bins['poor'].count++; bins['poor'].miles += length; }
      else if (score >= 1) { bins['very-poor'].count++; bins['very-poor'].miles += length; }
      else { bins['invalid'].count++; bins['invalid'].miles += length; }
    });

    return {
      totalSegments: features.length,
      totalMiles,
      bins: Object.entries(bins).map(([category, data]) => ({
        category,
        count: data.count,
        miles: data.miles,
        percentage: totalMiles > 0 ? (data.miles / totalMiles) * 100 : 0,
      })),
    };
  };

  // Filter by condition category
  const filterByCategory = useCallback((category: string | null) => {
    const highlightLayer = (window as any).__arcgisView?.map.findLayerById('highlight-layer');
    if (!highlightLayer) return;

    highlightLayer.graphics.forEach((graphic: any) => {
      if (!graphic.attributes) return; // Skip outline/glow graphics
      
      const score = graphic.attributes.TX_CONDITION_SCORE;
      let graphicCategory: string;
      if (score >= 90) graphicCategory = 'very-good';
      else if (score >= 70) graphicCategory = 'good';
      else if (score >= 50) graphicCategory = 'fair';
      else if (score >= 35) graphicCategory = 'poor';
      else if (score >= 1) graphicCategory = 'very-poor';
      else graphicCategory = 'invalid';

      graphic.visible = !category || graphicCategory === category;
    });
  }, []);

  // Change year with animation
  const changeYear = useCallback(async (newYear: number) => {
    const view = (window as any).__arcgisView;
    const map = (window as any).__arcgisMap;
    const GeoJSONLayer = (window as any).__GeoJSONLayer;
    
    if (!view || !map || !GeoJSONLayer || newYear === currentYearRef.current) return;

    setIsTransitioning(true);

    try {
      const oldLayer = (window as any).__pmisLayer;
      
      // Fade out old layer
      if (oldLayer) {
        oldLayer.opacity = 0.5;
      }

      // Create new layer
      const newLayer = new GeoJSONLayer({
        id: 'pmis-geojson-new',
        url: `https://idatavisualizationlab.github.io/RPDBv3.6/files/results_dfo_highway/pmis_lines_${newYear}.geojson`,
        title: 'PMIS Data',
        opacity: 0,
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

      map.add(newLayer);

      // Wait for new layer to load
      await newLayer.when();

      // Animate transition
      const duration = 500;
      const steps = 20;
      const stepDuration = duration / steps;

      for (let i = 0; i <= steps; i++) {
        await new Promise(resolve => setTimeout(resolve, stepDuration));
        const progress = i / steps;
        if (oldLayer) oldLayer.opacity = 0.5 * (1 - progress);
        newLayer.opacity = progress;
      }

      // Remove old layer
      if (oldLayer) {
        map.remove(oldLayer);
      }

      // Update reference
      newLayer.id = 'pmis-geojson';
      (window as any).__pmisLayer = newLayer;
      currentYearRef.current = newYear;

      // Clear highlights
      const highlightLayer = map.findLayerById('highlight-layer');
      if (highlightLayer) highlightLayer.removeAll();

      sendMessage({ type: 'yearChanged', payload: { year: newYear } });
    } catch (error) {
      sendMessage({ type: 'error', payload: String(error) });
    }

    setIsTransitioning(false);
  }, [sendMessage]);

  // Toggle layer visibility
  const toggleLayer = useCallback((layerKey: string, visible: boolean) => {
    const layerMap: Record<string, any> = {
      refMarkers: (window as any).__refMarkersLayer,
      highways: (window as any).__highwayLayer,
      pmis: (window as any).__pmisLayer,
    };

    if (layerMap[layerKey]) {
      layerMap[layerKey].visible = visible;
      sendMessage({ type: 'layerToggled', payload: { layer: layerKey, visible } });
    }
  }, [sendMessage]);

  // Handle messages from React Native
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      try {
        const message: MessageFromNative = typeof event.data === 'string' 
          ? JSON.parse(event.data) 
          : event.data;

        switch (message.type) {
          case 'search':
            searchHighway(message.payload);
            break;
          case 'toggleLayer':
            toggleLayer(message.payload.layer, message.payload.visible);
            break;
          case 'changeYear':
            changeYear(message.payload);
            break;
          case 'filterByCategory':
            filterByCategory(message.payload);
            break;
          case 'zoomToExtent':
            const view = (window as any).__arcgisView;
            if (view) view.goTo(message.payload);
            break;
        }
      } catch (e) {
        console.error('Error handling message:', e);
      }
    };

    window.addEventListener('message', handleMessage);
    
    // Expose functions globally for direct calls
    (window as any).__searchHighway = searchHighway;
    (window as any).__changeYear = changeYear;
    (window as any).__toggleLayer = toggleLayer;
    (window as any).__filterByCategory = filterByCategory;

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [searchHighway, changeYear, toggleLayer, filterByCategory]);

  // Initialize map
  useEffect(() => {
    const cssLink = document.createElement('link');
    cssLink.rel = 'stylesheet';
    cssLink.href = 'https://js.arcgis.com/4.28/esri/themes/light/main.css';
    document.head.appendChild(cssLink);

    const script = document.createElement('script');
    script.src = 'https://js.arcgis.com/4.28/';
    script.async = true;
    script.onload = () => initializeMap();
    document.head.appendChild(script);

    return () => {
      cssLink.remove();
      script.remove();
    };
  }, []);

  const initializeMap = () => {
    const amdRequire = (window as any).require;
    if (!amdRequire) {
      sendMessage({ type: 'error', payload: 'ArcGIS AMD loader not available' });
      return;
    }

    amdRequire([
      'esri/Map',
      'esri/views/MapView',
      'esri/layers/VectorTileLayer',
      'esri/layers/GeoJSONLayer',
      'esri/layers/FeatureLayer',
      'esri/layers/GraphicsLayer',
      'esri/Graphic',
      'esri/config',
    ], (Map: any, MapView: any, VectorTileLayer: any, GeoJSONLayer: any, FeatureLayer: any, GraphicsLayer: any, Graphic: any, esriConfig: any) => {
      esriConfig.apiKey = 'AAPKdec314cf645a408e8d7fefaad73d1b04D_VHPN-eK0x0Mqx9tLkfn-4f0Hb3BJBNfuzVUvqkNkTdkmZfB_vmkJUcqrSkdNE_';

      // Store constructors globally
      (window as any).__GeoJSONLayer = GeoJSONLayer;
      (window as any).__GraphicsLayer = GraphicsLayer;
      (window as any).__Graphic = Graphic;

      const basemapLayer = new VectorTileLayer({
        url: 'https://tiles.arcgis.com/tiles/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Vector_Tile_Basemap/VectorTileServer',
      });

      const map = new Map({
        basemap: { baseLayers: [basemapLayer] },
      });

      const view = new MapView({
        container: mapRef.current,
        map: map,
        center: [-99.5, 31.5],
        zoom: 6,
        ui: { components: ['zoom', 'compass'] },
        popup: {
          dockEnabled: false,
          collapseEnabled: true,
        },
      });

      // Enhanced popup styling
      view.popup.watch('visible', (visible: boolean) => {
        if (visible && view.popup.selectedFeature) {
          sendMessage({
            type: 'featureSelected',
            payload: view.popup.selectedFeature.attributes,
          });
        }
      });

      // PMIS Layer
      const pmisLayer = new GeoJSONLayer({
        id: 'pmis-geojson',
        url: `https://idatavisualizationlab.github.io/RPDBv3.6/files/results_dfo_highway/pmis_lines_${selectedYear}.geojson`,
        title: 'PMIS Data',
        outFields: ['*'],
        popupTemplate: {
          title: '<span style="color:#1f2937;font-size:14px;">Pavement Information</span>',
          content: `
            <div style="font-size:13px;line-height:1.6;">
              <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e5e7eb;">
                <span style="color:#6b7280;">Highway</span>
                <span style="font-weight:600;">{TX_SIGNED_HIGHWAY_RDBD_ID}</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e5e7eb;">
                <span style="color:#6b7280;">Year</span>
                <span style="font-weight:600;">{EFF_YEAR}</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e5e7eb;">
                <span style="color:#6b7280;">Condition</span>
                <span style="font-weight:600;color:#2563eb;">{TX_CONDITION_SCORE}</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e5e7eb;">
                <span style="color:#6b7280;">Distress</span>
                <span style="font-weight:600;">{TX_DISTRESS_SCORE}</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #e5e7eb;">
                <span style="color:#6b7280;">Ride</span>
                <span style="font-weight:600;">{TX_RIDE_SCORE}</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:4px 0;">
                <span style="color:#6b7280;">AADT</span>
                <span style="font-weight:600;">{TX_AADT_CURRENT}</span>
              </div>
            </div>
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
          symbol: { type: 'simple-line', color: [0, 0, 0, 0.4], width: 1 },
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
        popupTemplate: {
          title: 'Reference Marker',
          content: '<b>Route:</b> {RTE_NM}<br><b>Marker:</b> {MRKR_NBR}',
        },
      });

      // Highlight layer for search results
      const highlightLayer = new GraphicsLayer({ id: 'highlight-layer' });

      map.addMany([highwayLayer, pmisLayer, highlightLayer, refMarkersLayer]);

      // Store references
      (window as any).__arcgisView = view;
      (window as any).__arcgisMap = map;
      (window as any).__pmisLayer = pmisLayer;
      (window as any).__highwayLayer = highwayLayer;
      (window as any).__refMarkersLayer = refMarkersLayer;

      view.when(() => {
        setLoading(false);
        setMapLoaded(true);
        sendMessage({ type: 'mapLoaded', payload: { year: selectedYear } });
      });
    });
  };

  return (
    <div style={styles.container}>
      <div ref={mapRef} style={styles.mapContainer}></div>

      {/* Loading Overlay */}
      {(loading || isTransitioning) && (
        <div style={styles.loadingOverlay}>
          <div style={styles.spinner}></div>
          <p style={styles.loadingText}>
            {loading ? 'Loading Map...' : 'Switching year...'}
          </p>
        </div>
      )}

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .esri-popup__main-container {
          max-width: 300px !important;
          border-radius: 12px !important;
          box-shadow: 0 4px 20px rgba(0,0,0,0.15) !important;
        }
        .esri-popup__header-title {
          font-size: 14px !important;
        }
        .esri-popup__content {
          padding: 8px 12px !important;
        }
        .esri-view-width-xsmall .esri-popup__main-container {
          width: 280px !important;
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
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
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
};
