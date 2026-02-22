'use client';
import React, { useEffect, useState, useMemo } from 'react';
import PopupTemplate from '@arcgis/core/PopupTemplate';
import FeatureLayer from '@arcgis/core/layers/FeatureLayer';
import GeoJSONLayer from '@arcgis/core/layers/GeoJSONLayer';
import { routePublic } from '@/config';
import HelpButton from '@/components/HelpButton';
import { useGlobalLoading } from '@/context/GlobalLoadingContext';
import MapExplorerModal from '@/components/map-arcgis/MapExplorerModal';
import { setupArcGisAuth } from '@/lib/api/auth';
import { API_BASE } from '@/lib/api';

const MainMapPage = () => {
  // Add loading state variables
  const { setLoading } = useGlobalLoading();
  const [isLoaded, setIsLoaded] = useState(false);
  const [scoreType, setScoreType] = useState<'condition' | 'distress' | 'ride' | 'aadt'>('condition');

  // EXACT SAME loading pattern as other pages
  useEffect(() => {
    // Show loading indicator when component mounts
    setLoading(true);

    // Simulate resource loading completion
    const timer = setTimeout(() => {
      setIsLoaded(true);
      setLoading(false);
    }, 1000);

    // Clean up on unmount
    return () => {
      clearTimeout(timer);
      setLoading(false);
    };
  }, [setLoading]);

  const popupTemplate = new PopupTemplate({
    title: "<span style='color:rgba(17, 17, 17, 1);'>Feature Information</span>",
    content: `
      <b>Highway:</b> {TX_SIGNED_HIGHWAY_RDBD_ID}<br>
      <b>County:</b> {COUNTY}<br>
      <b>District:</b> {RESPONSIBLE_DISTRICT}<br>
      <b>Year:</b> {EFF_YEAR}<br>
      <b>Beginning TRM Number:</b> {TX_BEG_REF_MARKER_NBR}<br>
      <b>Beginning TRM Displacement:</b> {TX_BEG_REF_MRKR_DISP}<br>
      <b>Ending TRM Number:</b> {TX_END_REF_MARKER_NBR}<br>
      <b>Ending TRM Displacement:</b> {TX_END_REF_MARKER_DISP}<br>
      <b>AADT Current:</b> {TX_AADT_CURRENT}<br>
      <b>18KIP ESALS:</b> {TX_CURRENT_18KIP_MEAS}<br>
      <b>Truck AADT Percentage:</b> {TX_TRUCK_AADT_PCT}<br>
      <b>Distress Score:</b> {TX_DISTRESS_SCORE}<br>
      <b>Condition Score:</b> {TX_CONDITION_SCORE}<br>
      <b>Ride Score:</b> {TX_RIDE_SCORE}<br>
      <b>Maintenance Section:</b> {MAINT_SECTION}<br>
      <b>Pavement Type:</b> {DETAILED_PAV_TYPE}
    `,
  });
  useEffect(() => {
    setupArcGisAuth();
  }, []);
  // Add GeoJSON Layer (use fixed year; universal legend handles switching)
  const geoJSON_PMIS_Layer = useMemo(() => new GeoJSONLayer({
    id: 'pmis-geojson',
    url: `${API_BASE}/db/pmis/pmis_geojson_by_year?year=2024&resource_id=1`,
    title: "PMIS Data",
    fields: [
      { name: "TX_SIGNED_HIGHWAY_RDBD_ID", type: "string", alias: "Highway" },
      { name: "RESPONSIBLE_DISTRICT", type: "string", alias: "District" },
      { name: "COUNTY", type: "string", alias: "County" },
      { name: "EFF_YEAR", type: "string", alias: "Year" },
      { name: "TX_BEG_REF_MARKER_NBR", type: "double", alias: "Beginning Reference Marker" },
      { name: "TX_BEG_REF_MRKR_DISP", type: "double", alias: "Beginning Displacement" },
      { name: "TX_END_REF_MARKER_NBR", type: "double", alias: "Ending Reference Marker" },
      { name: "TX_END_REF_MARKER_DISP", type: "double", alias: "Ending Displacement" },
      { name: "TX_AADT_CURRENT", type: "string", alias: "AADT Current" },
      { name: "TX_CURRENT_18KIP_MEAS", type: "string", alias: "18KIP ESALS" },
      { name: "TX_TRUCK_AADT_PCT", type: "string", alias: "Truck AADT Percentage" },
      { name: "TX_DISTRESS_SCORE", type: "string", alias: "Distress Score" },
      { name: "TX_CONDITION_SCORE", type: "double", alias: "Condition Score" },
      { name: "TX_RIDE_SCORE", type: "string", alias: "Ride Score" },
      { name: "MAINT_SECTION", type: "string", alias: "Maintenance Section" },
      { name: "DETAILED_PAV_TYPE", type: "string", alias: "Pavement Type" }
    ],
    popupTemplate: popupTemplate,
    outFields: ["*"],
    renderer: {
      type: "unique-value",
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
        { value: "Invalid", label: "Invalid", symbol: { type: "simple-line", color: "rgba(200,200,200,0.6)", width: 2 } },
        { value: "Very Poor", label: "Very Poor", symbol: { type: "simple-line", color: "rgba(239, 68, 68, 0.9)", width: 2 } },
        { value: "Poor", label: "Poor", symbol: { type: "simple-line", color: "rgba(249, 115, 22, 0.9)", width: 2 } },
        { value: "Fair", label: "Fair", symbol: { type: "simple-line", color: "rgba(234, 179, 8, 0.9)", width: 2 } },
        { value: "Good", label: "Good", symbol: { type: "simple-line", color: "rgba(34, 197, 94, 0.9)", width: 2 } },
        { value: "Very Good", label: "Very Good", symbol: { type: "simple-line", color: "rgba(21, 128, 61, 0.9)", width: 2 } },
      ],
    } as any
  }), [popupTemplate])

  const explorerProps = {
    preset: 'sections' as const,
    overlayLayers: [
      {
        layer: geoJSON_PMIS_Layer,
        name: 'PMIS Data',
        visible: true,
        popupEnabled: true,
        legendColor: '#6b7280',
        legendShape: 'line' as const,
      }
    ],
    showLegend: true,
    popupEnabled: true,
    scoreType,
    onScoreTypeChange: setScoreType,
  };

  const helpContent = (
    <div>
      <h3>Map Navigation Help</h3>
      <ul>
        <li><strong>Pan:</strong> Click and drag the map</li>
        <li><strong>Zoom:</strong> Use the scroll wheel or the zoom buttons</li>
        <li><strong>Search:</strong> Use the search bar to find highways or reference markers</li>
        <li><strong>Layer Visibility:</strong> Toggle layers on/off in the layer list</li>
        <li><strong>Get Information:</strong> Click on map features to see details</li>
      </ul>
      <h3>Data Layers</h3>
      <ul>
        <li><strong>PMIS Data Points:</strong> Shows pavement condition information</li>
        <li><strong>Reference Markers:</strong> Shows reference markers along highways</li>
        <li><strong>Highways:</strong> Shows the highway network</li>
      </ul>
    </div>
  );


  if (!isLoaded) {
    return <div></div>;
  }

  return (
    <>
      <MapExplorerModal open={true} onClose={() => { }} inline {...explorerProps} />
      <HelpButton helpContent={helpContent} />
    </>
  );
};

export default MainMapPage;
