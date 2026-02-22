'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Map from '@arcgis/core/Map';
import SceneView from '@arcgis/core/views/SceneView';
import Camera from '@arcgis/core/Camera';
import esriConfig from '@arcgis/core/config';
import GeoJSONLayer from '@arcgis/core/layers/GeoJSONLayer';
import LineSymbol3D from '@arcgis/core/symbols/LineSymbol3D';
import PathSymbol3DLayer from '@arcgis/core/symbols/PathSymbol3DLayer';
import PopupTemplate from '@arcgis/core/PopupTemplate';
import { routePublic } from '@/config';
import { buildHighwayWhereClause } from '@/lib/map/highwayId';
import '@arcgis/core/assets/esri/themes/light/main.css';

// Configure API key
esriConfig.apiKey = 'AAPKdec314cf645a408e8d7fefaad73d1b04D_VHPN-eK0x0Mqx9tLkfn-4f0Hb3BJBNfuzVUvqkNkTdkmZfB_vmkJUcqrSkdNE_';

// Year range constants
const MIN_YEAR = 1996;
const MAX_YEAR = 2022;
const DEFAULT_START_YEAR = 2018;
const DEFAULT_END_YEAR = 2022;

interface HighwayScene3DProps {
  /** Optional: override map container height. Defaults to '93vh'. */
  height?: string | number;
  /** Base year for elevation calculation (segments from this year will be at ground level) */
  baseYear?: number;
  /** Height increment per year in meters */
  heightIncrement?: number;
  /** Callback when map is loaded */
  onMapLoaded?: (map: __esri.Map, view: __esri.SceneView) => void;
  /** Filter by highway ID */
  filterHighway?: string | null;
  /** Filter by location (county or district) */
  filterLocation?: string | null;
  /** Location type for filtering */
  filterLocationType?: 'county' | 'district';
  /** Callback to expose zoom-to function */
  onZoomToReady?: (zoomTo: (highway: string, location: string, locationType: 'county' | 'district') => void) => void;
  /** List of highlighted sections (highway|location keys) */
  highlightedSections?: string[];
  /** Initial basemap style */
  initialBasemap?: string;
}

const HighwayScene3D: React.FC<HighwayScene3DProps> = ({
  height = '93vh',
  baseYear = 1996,
  heightIncrement = 100, // Compact vertical spacing to minimize GPU load
  onMapLoaded,
  filterHighway,
  filterLocation,
  filterLocationType = 'county',
  onZoomToReady,
  highlightedSections = [],
  initialBasemap = 'gray-vector',
}) => {
  const mapDiv = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const viewRef = useRef<SceneView | null>(null);
  const mapRef = useRef<Map | null>(null);
  const loadedYearsRef = useRef<Set<number>>(new Set());

  // Base highway type filter - only show Interstate (IH) and US highways
  const BASE_HIGHWAY_FILTER = "(TX_SIGNED_HIGHWAY_RDBD_ID LIKE 'IH%' OR TX_SIGNED_HIGHWAY_RDBD_ID LIKE 'US%')";
  const currentFilterRef = useRef<string>(BASE_HIGHWAY_FILTER); // Track current filter expression for new layers

  // User-controlled year range
  const [startYear, setStartYear] = useState(DEFAULT_START_YEAR);
  const [endYear, setEndYear] = useState(DEFAULT_END_YEAR);
  const [loadingYears, setLoadingYears] = useState(false);

  // Basemap selection
  const [currentBasemap, setCurrentBasemap] = useState(initialBasemap);
  const [basemapSelectorOpen, setBasemapSelectorOpen] = useState(false);

  // Track the current year range being displayed
  const [displayedYearRange, setDisplayedYearRange] = useState({ start: DEFAULT_START_YEAR, end: DEFAULT_END_YEAR });

  // Track selected/highlighted section for visual emphasis
  const [selectedHighway, setSelectedHighway] = useState<string | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);

  // Error recovery state
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>('');


  // Zoom to a specific highway/location
  const zoomToHighwayLocation = useCallback(async (highway: string, location: string, locationType: 'county' | 'district') => {
    if (!viewRef.current || !mapRef.current) return;

    const view = viewRef.current;
    const map = mapRef.current;

    // Update selected state for highlighting
    setSelectedHighway(highway);
    setSelectedLocation(location);

    // Find any loaded PMIS layer to query
    const layers = map.layers.toArray().filter(l => l.id?.startsWith('pmis-3d-'));
    if (layers.length === 0) {
      console.warn('No PMIS layers loaded yet');
      return;
    }

    // Use the most recent year layer for querying
    const layer = layers[layers.length - 1] as __esri.GeoJSONLayer;

    try {
      // Wait for layer to be loaded
      await layer.when();

      // Build WHERE clause using shared utility
      const whereWithLocation = buildHighwayWhereClause(highway, { location, locationType });
      const query = layer.createQuery();
      query.where = whereWithLocation;
      query.returnGeometry = true;

      let result = await layer.queryExtent(query);

      // If no results with location filter, try just highway
      if (!result.extent || result.count === 0) {
        query.where = buildHighwayWhereClause(highway);
        result = await layer.queryExtent(query);
      }

      if (result.extent) {
        // Expand extent slightly for better view
        const expandedExtent = result.extent.clone().expand(1.5);

        await view.goTo({
          target: expandedExtent,
          heading: 0,
          tilt: 45,
        }, {
          duration: 1500,
          easing: 'ease-in-out'
        });

        console.log(`🔍 Zoomed to ${highway} in ${location} (${locationType})`);
      } else {
        console.warn(`No features found for ${highway} in ${location}`);
      }
    } catch (error) {
      console.error('Error zooming to location:', error);
    }
  }, []);

  // Expose zoomTo function via callback
  useEffect(() => {
    if (onZoomToReady && viewRef.current) {
      onZoomToReady(zoomToHighwayLocation);
    }
  }, [onZoomToReady, zoomToHighwayLocation]);

  // Create popup template for highway segments (memoized to prevent re-renders)
  const popupTemplate = useMemo(() => new PopupTemplate({
    title: "<span style='color:rgba(17, 17, 17, 1);'>Highway Segment Information</span>",
    content: `
      <b>Highway:</b> {TX_SIGNED_HIGHWAY_RDBD_ID}<br>
      <b>Year:</b> {EFF_YEAR}<br>
      <b>Beginning TRM Number:</b> {TX_BEG_REF_MARKER_NBR}<br>
      <b>Beginning TRM Displacement:</b> {TX_BEG_REF_MRKR_DISP}<br>
      <b>Ending TRM Number:</b> {TX_END_REF_MARKER_NBR}<br>
      <b>Ending TRM Displacement:</b> {TX_END_REF_MARKER_DISP}<br>
      <b>Distress Score:</b> {TX_DISTRESS_SCORE}<br>
      <b>Condition Score:</b> {TX_CONDITION_SCORE}<br>
      <b>Ride Score:</b> {TX_RIDE_SCORE}<br>
      <b>Pavement Type:</b> {BROAD_PAV_TYPE}
    `,
  }), []);

  // Create a helper function to generate the renderer with vertical ribbons
  // The ribbons fill the full height between year levels (no gaps)
  // Fixed width of 5m for all configurations to minimize GPU geometry
  const createConditionRenderer = useCallback((yearCount: number = 5) => {
    const adjustedWidth = 5; // Fixed 5m width for performance

    return {
    type: "unique-value" as const,
    valueExpression: `
      var s = $feature.TX_CONDITION_SCORE;
      if (s < 1) return 'Invalid';
      if (s >= 90) return 'Very Good';
      if (s >= 70) return 'Good';
      if (s >= 50) return 'Fair';
      if (s >= 35) return 'Poor';
      return 'Very Poor';
    `,
    valueExpressionTitle: "Condition Category",
    uniqueValueInfos: [
      {
        value: "Invalid",
        label: "Invalid",
        symbol: new LineSymbol3D({
          symbolLayers: [
            new PathSymbol3DLayer({
              profile: "quad",
              material: { color: [200, 200, 200, 0.9] },
              width: adjustedWidth,  // Horizontal width in meters (adjusted for performance)
              height: heightIncrement,  // Vertical height fills the gap
              anchor: "bottom"  // Anchor at bottom so it extends upward
            } as any)
          ]
        } as any)
      },
      {
        value: "Very Poor",
        label: "Very Poor",
        symbol: new LineSymbol3D({
          symbolLayers: [
            new PathSymbol3DLayer({
              profile: "quad",
              material: { color: [239, 68, 68, 0.9] },
              width: adjustedWidth,
              height: heightIncrement,
              anchor: "bottom"
            } as any)
          ]
        } as any)
      },
      {
        value: "Poor",
        label: "Poor",
        symbol: new LineSymbol3D({
          symbolLayers: [
            new PathSymbol3DLayer({
              profile: "quad",
              material: { color: [249, 115, 22, 0.9] },
              width: adjustedWidth,
              height: heightIncrement,
              anchor: "bottom"
            } as any)
          ]
        } as any)
      },
      {
        value: "Fair",
        label: "Fair",
        symbol: new LineSymbol3D({
          symbolLayers: [
            new PathSymbol3DLayer({
              profile: "quad",
              material: { color: [234, 179, 8, 0.9] },
              width: adjustedWidth,
              height: heightIncrement,
              anchor: "bottom"
            } as any)
          ]
        } as any)
      },
      {
        value: "Good",
        label: "Good",
        symbol: new LineSymbol3D({
          symbolLayers: [
            new PathSymbol3DLayer({
              profile: "quad",
              material: { color: [34, 197, 94, 0.9] },
              width: adjustedWidth,
              height: heightIncrement,
              anchor: "bottom"
            } as any)
          ]
        } as any)
      },
      {
        value: "Very Good",
        label: "Very Good",
        symbol: new LineSymbol3D({
          symbolLayers: [
            new PathSymbol3DLayer({
              profile: "quad",
              material: { color: [21, 128, 61, 0.9] },
              width: adjustedWidth,
              height: heightIncrement,
              anchor: "bottom"
            } as any)
          ]
        } as any)
      }
    ]
    };
  }, [heightIncrement]);

  // Function to create a layer for a specific year
  // Elevation is calculated so oldest year in current range is at ground level, newer years are higher up
  const createYearLayer = useCallback((year: number, baseYearForElevation: number, totalYears: number = 5) => {
    // Reduce opacity for older layers when many years are loaded to save GPU resources
    const yearOffset = year - baseYearForElevation;
    const isOlderLayer = totalYears > 15 && yearOffset < totalYears / 2;
    const layerOpacity = isOlderLayer ? 0.7 : 0.9;

    const layer = new GeoJSONLayer({
      id: `pmis-3d-${year}`,
      url: `${routePublic}/files/results_dfo_highway/pmis_lines_${year}.geojson`,
      title: `PMIS ${year}`,
      opacity: layerOpacity,
      fields: [
        { name: "TX_SIGNED_HIGHWAY_RDBD_ID", type: "string", alias: "Highway" },
        { name: "EFF_YEAR", type: "string", alias: "Year" },
        { name: "COUNTY", type: "string", alias: "County" },
        { name: "RESPONSIBLE_DISTRICT", type: "string", alias: "District" },
        { name: "TX_BEG_REF_MARKER_NBR", type: "double", alias: "Beginning Reference Marker" },
        { name: "TX_BEG_REF_MRKR_DISP", type: "double", alias: "Beginning Displacement" },
        { name: "TX_END_REF_MARKER_NBR", type: "double", alias: "Ending Reference Marker" },
        { name: "TX_END_REF_MARKER_DISP", type: "double", alias: "Ending Displacement" },
        { name: "TX_DISTRESS_SCORE", type: "string", alias: "Distress Score" },
        { name: "TX_CONDITION_SCORE", type: "double", alias: "Condition Score" },
        { name: "TX_RIDE_SCORE", type: "string", alias: "Ride Score" },
        { name: "BROAD_PAV_TYPE", type: "string", alias: "Pavement Type" }
      ],
      popupTemplate: popupTemplate,
      // Load fields needed for rendering and filtering
      outFields: ["TX_SIGNED_HIGHWAY_RDBD_ID", "EFF_YEAR", "TX_CONDITION_SCORE", "COUNTY", "RESPONSIBLE_DISTRICT"],
      // Apply current filter to new layers
      definitionExpression: currentFilterRef.current,
      // Prevent scale-based visibility changes - always show features
      minScale: 0,
      maxScale: 0,
      // Elevation info: oldest year in current range at ground level, newer years stacked above
      elevationInfo: {
        mode: 'absolute-height',
        featureExpressionInfo: {
          expression: `return ${(year - baseYearForElevation) * heightIncrement};`
        }
      } as any,
      // Disable screen-size perspective to prevent LOD popping
      screenSizePerspectiveEnabled: false,
      // Reduce overhead from unused layer features
      labelsVisible: false,
      legendEnabled: false,
      renderer: createConditionRenderer(totalYears)
    });
    console.log(`📦 Created layer ${layer.id} with elevation base: ${baseYearForElevation}, offset: ${(year - baseYearForElevation) * heightIncrement}m, width: ${totalYears > 15 ? '1m' : totalYears > 10 ? '10m' : '15m'}`);
    return layer;
  }, [heightIncrement, popupTemplate, createConditionRenderer]);

  // Function to load years within a range (with intelligent layer management)
  const loadYearRange = useCallback(async (start: number, end: number) => {
    if (!mapRef.current) return;

    const map = mapRef.current;
    setLoadingYears(true);

    // Validate range
    const validStart = Math.max(MIN_YEAR, Math.min(start, MAX_YEAR));
    const validEnd = Math.max(MIN_YEAR, Math.min(end, MAX_YEAR));
    const yearCount = validEnd - validStart + 1;

    console.log(`🔄 LOD Change: Loading ${yearCount} years (${validStart}-${validEnd})`);

    // Determine which years need to be added/removed
    const currentYears = new Set(loadedYearsRef.current);
    const targetYears = new Set<number>();
    for (let year = validStart; year <= validEnd; year++) {
      targetYears.add(year);
    }

    // Years to remove (current but not in target)
    const yearsToRemove = [...currentYears].filter(y => !targetYears.has(y));
    // Years to add (in target but not current)
    const yearsToAdd = [...targetYears].filter(y => !currentYears.has(y));

    // Step 1: Remove years that are no longer needed
    for (const year of yearsToRemove) {
      const layer = map.findLayerById(`pmis-3d-${year}`);
      if (layer) {
        map.remove(layer);
        loadedYearsRef.current.delete(year);
        console.log(`🗑️ Removed year ${year}`);
      }
    }

    // Step 2: Update elevation for all existing layers to match new base year
    // When year range changes, we need to reposition all layers relative to the new base
    const existingLayers = [...currentYears].filter(y => targetYears.has(y));
    if (existingLayers.length > 0) {
      console.log(`🔄 Updating elevation for ${existingLayers.length} existing layers with new base: ${validStart}`);
      for (const year of existingLayers) {
        const layer = map.findLayerById(`pmis-3d-${year}`) as __esri.GeoJSONLayer;
        if (layer) {
          // Update elevation info to use new base year
          layer.elevationInfo = {
            mode: 'absolute-height',
            featureExpressionInfo: {
              expression: `return ${(year - validStart) * heightIncrement};`
            }
          } as any;
          console.log(`  📍 Updated layer ${year}: elevation offset = ${(year - validStart) * heightIncrement}m`);
        }
      }
    }

    // Step 3: Add new years only (with error handling to prevent crashes)
    // Add from oldest to newest so oldest appears first during loading
    if (yearsToAdd.length > 0) {
      const sortedYearsAsc = yearsToAdd.sort((a, b) => a - b); // Oldest first
      console.log(`➕ Adding ${yearsToAdd.length} new years: ${sortedYearsAsc.join(', ')}`);
      for (const year of sortedYearsAsc) {
        try {
          const layer = createYearLayer(year, validStart, yearCount); // Pass year count for performance optimization
          map.add(layer);
          await layer.when(); // Wait for layer to fully load before adding next
          loadedYearsRef.current.add(year);
        } catch (err) {
          console.error(`Failed to load year ${year}:`, err);
          // Continue loading other years even if one fails
        }
      }
    }

    // Update displayed year range
    setDisplayedYearRange({ start: validStart, end: validEnd });
    console.log(`✅ LOD Update complete: ${loadedYearsRef.current.size} years (${validStart}-${validEnd})`);

    setLoadingYears(false);
  }, [createYearLayer, heightIncrement]);

  useEffect(() => {
    if (!mapDiv.current) return;

    // Prevent re-initialization if view already exists
    if (viewRef.current) return;

    let view: SceneView;

    // Create 3D Map with selected basemap and flat ground for better performance
    const map = new Map({
      basemap: currentBasemap, // User-selectable basemap
      ground: {
        surfaceColor: [240, 240, 240] // Flat light gray surface (no 3D terrain)
      }
    });

    mapRef.current = map;

    // Initialize SceneView - camera position will be set after view is ready
    view = new SceneView({
      container: mapDiv.current,
      map: map,
      popup: {
        dockEnabled: true,
        dockOptions: {
          buttonEnabled: false,
          breakpoint: false,
          position: "auto"
        }
      },
      // Use high quality profile for crisp basemap and geometry rendering
      qualityProfile: "high",
      // Force consistent quality settings and prevent automatic LOD changes
      constraints: {
        collision: {
          enabled: false // Disable collision detection to save resources
        },
        // Prevent automatic LOD adjustments
        altitude: {
          min: 100,
          max: 30000000
        },
        // Lock tilt constraints
        tilt: {
          max: 90
        }
      } as any,
      environment: {
        lighting: {
          directShadowsEnabled: false,
          ambientOcclusionEnabled: false,
          // Use fixed lighting to prevent quality changes
          date: new Date("2024-06-21T12:00:00Z")
        },
        // Disable atmosphere and stars entirely to eliminate GPU post-processing passes
        atmosphereEnabled: false,
        starsEnabled: false,
        background: {
          type: "color",
          color: [240, 240, 240, 1]
        }
      } as any,
      // Prevent automatic quality adjustments
      highlightOptions: {
        color: [0, 255, 255, 1],
        fillOpacity: 0.4,
        haloOpacity: 0.9
      }
    });

    // Store view in ref
    viewRef.current = view;

    // Wait for view to be ready, then set up camera watcher and load initial LOD
    view.when(() => {
      console.log("3D Scene is ready");

      // Monitor GPU memory usage and log warnings when approaching limits.
      // Does not auto-remove layers — respects the user's explicit year selection.
      let lastLogTime = 0;
      view.watch("performanceInfo", (info: any) => {
        if (!info) return;

        const memoryRatio = info.usedMemory / info.totalMemory;
        const now = Date.now();

        // Log memory status periodically (every 5s) when usage is high
        if (memoryRatio > 0.7 && now - lastLogTime > 5000) {
          lastLogTime = now;
          console.warn(
            `GPU memory: ${(memoryRatio * 100).toFixed(0)}% ` +
            `(${info.displayedNumberOfFeatures}/${info.maximumNumberOfFeatures} features displayed, ` +
            `${loadedYearsRef.current.size} years loaded)`
          );
        }
      });

      // Set initial camera position using Camera class
      const targetAltitude = 1_500_000; // 1500km - overview of Texas
      const initialCamera = new Camera({
        position: {
          x: -99.1332,
          y: 22.0,  // South of Texas to center it in view with tilt
          z: targetAltitude,
          spatialReference: { wkid: 4326 }
        },
        tilt: 35,
        heading: 0
      });

      // Set camera directly
      view.camera = initialCamera;
      console.log(`📷 Camera set to altitude: ${view.camera.position.z}m`);

      // Load the initial year range
      loadYearRange(DEFAULT_START_YEAR, DEFAULT_END_YEAR).then(() => {
        setIsLoading(false);
        console.log(`✅ Initial load complete: ${DEFAULT_END_YEAR - DEFAULT_START_YEAR + 1} years loaded`);
      });

      // Call the onMapLoaded callback if provided
      if (onMapLoaded) {
        onMapLoaded(map, view);
      }

      // Expose zoomTo function when view is ready
      if (onZoomToReady) {
        onZoomToReady(zoomToHighwayLocation);
      }
    }).catch((error) => {
      console.error("Error loading 3D scene:", error);
      setIsLoading(false);
      setHasError(true);
      setErrorMessage('Failed to initialize 3D scene. Try refreshing the page.');
    });

    // Add WebGL context loss detection
    const canvas = mapDiv.current?.querySelector('canvas');
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      console.error('WebGL context lost - GPU memory may be exhausted');
      setHasError(true);
      setErrorMessage('Graphics memory exhausted. Please refresh the page.');
    };
    if (canvas) {
      canvas.addEventListener('webglcontextlost', handleContextLost);
    }

    // Cleanup only on unmount
    return () => {
      if (canvas) {
        canvas.removeEventListener('webglcontextlost', handleContextLost);
      }
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
      mapRef.current = null;
      loadedYearsRef.current.clear();
    };
  }, []); // Empty dependency array - only run once on mount

  // Apply filter to all PMIS layers when filterHighway/filterLocation changes
  useEffect(() => {
    // Build filter expression - start with base highway type filter (IH and US only)
    let filterExpression = BASE_HIGHWAY_FILTER;

    if (filterHighway) {
      const hwWhere = buildHighwayWhereClause(filterHighway, {
        location: filterLocation || '',
        locationType: filterLocationType,
      });
      filterExpression = `${BASE_HIGHWAY_FILTER} AND ${hwWhere}`;
    }

    // Store filter in ref so new layers can use it
    currentFilterRef.current = filterExpression;
    console.log(`🔧 Filter expression:`, filterExpression);

    // Apply filter to all existing PMIS layers
    if (!mapRef.current) return;
    const map = mapRef.current;
    const pmisLayers = map.layers.toArray().filter(l => l.id?.startsWith('pmis-3d-'));
    console.log(`📊 Applying filter to ${pmisLayers.length} layers`);

    pmisLayers.forEach(async (layer) => {
      const geoLayer = layer as __esri.GeoJSONLayer;
      // Only update if expression changed
      if (geoLayer.definitionExpression !== filterExpression) {
        geoLayer.definitionExpression = filterExpression;
        console.log(`🔍 Applied filter to ${layer.id}`);

        // Query to verify filter results (debug)
        try {
          await geoLayer.when();
          const query = geoLayer.createQuery();
          query.where = filterExpression;
          const count = await geoLayer.queryFeatureCount(query);
          console.log(`✅ ${layer.id} has ${count} features matching filter`);
        } catch (e) {
          console.warn(`⚠️ Could not query ${layer.id}:`, e);
        }
      }
    });
  }, [filterHighway, filterLocation, filterLocationType]);

  // Zoom to filter target when filter props change, or zoom out when filter is cleared
  useEffect(() => {
    if (!viewRef.current) return;

    if (filterHighway) {
      // Zoom to filtered location
      const timer = setTimeout(() => {
        zoomToHighwayLocation(filterHighway, filterLocation || '', filterLocationType);
      }, 500);
      return () => clearTimeout(timer);
    } else {
      // Filter cleared - zoom out to default view (Texas overview)
      const timer = setTimeout(() => {
        viewRef.current?.goTo({
          center: [-99.1332, 31.5], // Center of Texas
          zoom: 6,
          tilt: 30,
          heading: 0
        }, {
          duration: 1500,
          easing: 'ease-in-out'
        });
        // Clear selected state
        setSelectedHighway(null);
        setSelectedLocation(null);
        console.log('🔄 Filter cleared - zoomed out to default view');
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [filterHighway, filterLocation, filterLocationType, zoomToHighwayLocation]);

  // Load years when user changes the year range
  useEffect(() => {
    // Skip on initial render (handled by init effect)
    if (!mapRef.current || isLoading) return;
    loadYearRange(startYear, endYear);
  }, [startYear, endYear]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle basemap changes
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.basemap = currentBasemap as any;
    console.log(`Basemap changed to: ${currentBasemap}`);
  }, [currentBasemap]);

  // Handle page reload for error recovery
  const handleReload = () => {
    window.location.reload();
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: typeof height === 'number' ? `${height}px` : height }}>
      {/* Error Recovery Overlay */}
      {hasError && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 2000,
          backgroundColor: 'rgba(0, 0, 0, 0.85)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          padding: '20px'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
          <h2 style={{ margin: '0 0 12px 0', fontSize: '20px' }}>3D Map Error</h2>
          <p style={{ margin: '0 0 20px 0', textAlign: 'center', maxWidth: '400px', color: '#ccc' }}>
            {errorMessage || 'The 3D visualization encountered an error.'}
          </p>
          <button
            onClick={handleReload}
            style={{
              padding: '12px 24px',
              fontSize: '16px',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer'
            }}
          >
            Reload Page
          </button>
        </div>
      )}

      {/* Basemap Selector Panel */}
      <div style={{
        position: 'absolute',
        top: '10px',
        left: '10px',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      }}>
        {/* Basemap Selector */}
        <div style={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          padding: '12px 16px',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          minWidth: '240px',
          transition: 'all 0.3s ease'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '8px'
          }}>
            <span style={{
              fontWeight: 'bold',
              fontSize: '14px',
              color: '#333'
            }}>
              Basemap
            </span>
            <button
              onClick={() => setBasemapSelectorOpen(!basemapSelectorOpen)}
              style={{
                padding: '4px 8px',
                fontSize: '12px',
                border: '1px solid #ddd',
                borderRadius: '4px',
                backgroundColor: '#f8f9fa',
                color: '#555',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              {basemapSelectorOpen ? '▲' : '▼'}
            </button>
          </div>

          {/* Current basemap display */}
          <div style={{
            padding: '6px 10px',
            backgroundColor: '#4a90d9',
            color: 'white',
            borderRadius: '4px',
            fontSize: '13px',
            fontWeight: '500',
            textAlign: 'center',
            textTransform: 'capitalize'
          }}>
            {currentBasemap.replace(/-/g, ' ')}
          </div>

          {/* Basemap options dropdown */}
          {basemapSelectorOpen && (
            <div style={{
              marginTop: '8px',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '6px',
              maxHeight: '300px',
              overflowY: 'auto'
            }}>
              {[
                { id: 'streets-vector', label: 'Streets' },
                { id: 'topo-vector', label: 'Topographic' },
                { id: 'gray-vector', label: 'Gray' },
                { id: 'dark-gray-vector', label: 'Dark Gray' },
                { id: 'streets-night-vector', label: 'Streets Night' },
                { id: 'hybrid', label: 'Imagery Hybrid' },
                { id: 'satellite', label: 'Satellite' },
                { id: 'oceans', label: 'Oceans' },
                { id: 'osm', label: 'OpenStreetMap' },
                { id: 'terrain', label: 'Terrain' },
                { id: 'streets-navigation-vector', label: 'Navigation' },
                { id: 'streets-relief-vector', label: 'Streets Relief' },
              ].map(basemap => (
                <button
                  key={basemap.id}
                  onClick={() => {
                    setCurrentBasemap(basemap.id);
                    setBasemapSelectorOpen(false);
                  }}
                  style={{
                    padding: '8px 6px',
                    fontSize: '11px',
                    border: currentBasemap === basemap.id ? '2px solid #4a90d9' : '1px solid #ddd',
                    borderRadius: '4px',
                    backgroundColor: currentBasemap === basemap.id ? '#e3f2fd' : '#fff',
                    color: currentBasemap === basemap.id ? '#4a90d9' : '#555',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    fontWeight: currentBasemap === basemap.id ? 'bold' : 'normal'
                  }}
                >
                  {basemap.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Year Range Control Panel */}
        <div style={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          padding: '12px 16px',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          minWidth: '240px',
          transition: 'all 0.3s ease'
        }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '8px'
        }}>
          <span style={{
            fontWeight: 'bold',
            fontSize: '14px',
            color: '#333'
          }}>
            Year Range
          </span>
          {loadingYears && (
            <span style={{
              fontSize: '10px',
              color: '#fff',
              backgroundColor: '#4a90d9',
              padding: '2px 6px',
              borderRadius: '10px',
              animation: 'pulse 1s infinite'
            }}>
              loading...
            </span>
          )}
        </div>

        {/* Year range inputs */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '8px'
        }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '2px' }}>From</label>
            <select
              value={startYear}
              onChange={(e) => {
                const val = Number(e.target.value);
                setStartYear(val);
                if (val > endYear) setEndYear(val);
              }}
              style={{
                width: '100%',
                padding: '4px 6px',
                borderRadius: '4px',
                border: '1px solid #ccc',
                fontSize: '14px',
                fontWeight: 'bold',
                color: '#333',
                backgroundColor: '#fff',
                cursor: 'pointer'
              }}
            >
              {Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i).map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <span style={{ marginTop: '16px', color: '#999', fontWeight: 'bold' }}>–</span>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '2px' }}>To</label>
            <select
              value={endYear}
              onChange={(e) => {
                const val = Number(e.target.value);
                setEndYear(val);
                if (val < startYear) setStartYear(val);
              }}
              style={{
                width: '100%',
                padding: '4px 6px',
                borderRadius: '4px',
                border: '1px solid #ccc',
                fontSize: '14px',
                fontWeight: 'bold',
                color: '#333',
                backgroundColor: '#fff',
                cursor: 'pointer'
              }}
            >
              {Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i).map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div style={{
            marginTop: '16px',
            fontSize: '20px',
            fontWeight: 'bold',
            color: '#4a90d9',
            minWidth: '32px',
            textAlign: 'center'
          }}>
            {displayedYearRange.end - displayedYearRange.start + 1}
          </div>
        </div>

        {/* Quick presets */}
        <div style={{
          display: 'flex',
          gap: '4px',
          flexWrap: 'wrap'
        }}>
          {[
            { label: 'Recent 5', start: 2018, end: 2022 },
            { label: 'Last 10', start: 2013, end: 2022 },
            { label: 'All Years', start: 1996, end: 2022 },
          ].map(preset => (
            <button
              key={preset.label}
              onClick={() => { setStartYear(preset.start); setEndYear(preset.end); }}
              style={{
                padding: '3px 8px',
                fontSize: '11px',
                border: '1px solid #ddd',
                borderRadius: '4px',
                backgroundColor: startYear === preset.start && endYear === preset.end ? '#4a90d9' : '#f8f9fa',
                color: startYear === preset.start && endYear === preset.end ? '#fff' : '#555',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
      </div>

      {/* Selected Highway/Location Indicator */}
      {(selectedHighway || filterHighway) && (
        <div style={{
          position: 'absolute',
          top: '10px',
          right: '10px',
          zIndex: 1000,
          backgroundColor: 'rgba(59, 130, 246, 0.95)',
          color: 'white',
          padding: '12px 16px',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
          minWidth: '180px',
          transition: 'all 0.3s ease'
        }}>
          <div style={{ fontSize: '11px', opacity: 0.9, marginBottom: '4px' }}>
            Selected Section
          </div>
          <div style={{ fontWeight: 'bold', fontSize: '14px' }}>
            {selectedHighway || filterHighway}
          </div>
          {(selectedLocation || filterLocation) && (
            <div style={{ fontSize: '12px', marginTop: '4px', opacity: 0.9 }}>
              {filterLocationType === 'district' ? 'District' : 'County'}: {selectedLocation || filterLocation}
            </div>
          )}
        </div>
      )}

      {/* Loading overlay */}
      {isLoading && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 1000,
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          padding: '24px 32px',
          borderRadius: '12px',
          boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
          textAlign: 'center'
        }}>
          <div style={{
            width: '40px',
            height: '40px',
            border: '4px solid #e0e0e0',
            borderTop: '4px solid #4a90d9',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px'
          }} />
          <p style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#333' }}>
            Loading 3D Scene
          </p>
          <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#666' }}>
            Loading years {startYear} - {endYear}
          </p>
        </div>
      )}

      {/* CSS animations */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.6; }
        }
      `}</style>

      <div ref={mapDiv} style={{ width: '100%', height: '100%' }} />
    </div>
  );
};

export default HighwayScene3D;
