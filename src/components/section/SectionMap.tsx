'use client';

import dynamic from 'next/dynamic';
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useSectionModal } from "@/context/SectionContext";
import Map from '@arcgis/core/Map';
import MapView from '@arcgis/core/views/MapView';
import { buildHighwaySearchSource, buildRefMarkerSearchSource } from '@/lib/map/searchSources';
import * as reactiveUtils from "@arcgis/core/core/reactiveUtils";
import { useResizeDetector } from 'react-resize-detector';
import TableAndModalWrapper from '@/components/section/TableAndModalWrapper';
import Polyline from "@arcgis/core/geometry/Polyline";
import SimpleLineSymbol from "@arcgis/core/symbols/SimpleLineSymbol";
import {
  getSectionDataByResource
} from "@/lib/api";
import { useSideNavContext } from '@/context/SideNavContext';
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer';
import Graphic from '@arcgis/core/Graphic';
import Point from '@arcgis/core/geometry/Point';
import SimpleMarkerSymbol from '@arcgis/core/symbols/SimpleMarkerSymbol';
import { registerGraphicClick } from '@/components/map-arcgis/libs';
const DynamicMapComponent = dynamic(() => import('@/components/map-arcgis/map'), { ssr: false });

const SectionMap = ({
  title,
  popupTemplate,
  modalTitle,
  legendColor,
  legendoshape,
  renderer,
  useSplitSearch = false
}: {
  title: string;
  popupTemplate: any;
  modalTitle: string;
  legendColor?: string;
  legendoshape?: string;
  renderer?: any;
  useSplitSearch?: boolean;
}) => {
  const { setModalData, setSelectedPointId, setMapGoTo } = useSectionModal();
  const mapRef = useRef<Map | null>(null);
  const viewRef = useRef<MapView | null>(null);

  const graphicsLayerRef = useRef<GraphicsLayer | null>(null);
  const { ref: tableContainerRef, width, height } = useResizeDetector();
  const [containerDimensions, setContainerDimensions] = useState({ width: 0, height: 0 });

  const { selectedResource, setSelectedResource } = useSideNavContext();
  const mapInstanceRef = useRef<Map | null>(null);
  if (!mapInstanceRef.current) {
    mapInstanceRef.current = new Map({
      basemap: 'streets-navigation-vector'
    });
  }

  // useEffect(() => {
  //   setSelectedPointId(null);
  //   if (!viewRef.current || !graphicsLayerRef.current) return;

  //   const cleanup = registerGraphicClick({
  //     view: viewRef.current,
  //     layer: graphicsLayerRef.current,
  //     onSelect: (attrs) => setSelectedPointId(attrs.intId)
  //   });

  //   return cleanup;
  // }, []);

  useEffect(() => {
    if (width && height) setContainerDimensions({ width, height });
  }, [width, height]);

  if (!graphicsLayerRef.current) {
    graphicsLayerRef.current = new GraphicsLayer({ title });
  }

  /* ======================================================
     Fetch + create graphics manually
  ====================================================== */

  const fetchAndDraw = useCallback(async () => {
    if (!graphicsLayerRef.current) return;

    const data = await getSectionDataByResource(selectedResource ?? "0");
    const graphics: Graphic[] = [];
    const rows: any[] = [];
    data.features.forEach((f: any, i: number) => {
      const geom = f?.geometry;

      /* =========================
         ALWAYS build table row
      ========================= */
      rows.push({
        ...f.properties,
        index: i + 1,
        sectionId: f.properties?.strName ?? `Unknown-${i}`,
        geometry: geom ?? null   // keep even if null
      });

      /* =========================
         Only draw if geometry exists
      ========================= */
      if (!geom || !geom.type || !geom.coordinates) {
        return;
      }

      let geometry;
      let symbol;

      /* ---------- POINT ---------- */
      if (geom.type === "Point") {
        const [x, y] = geom.coordinates ?? [];
        if (x == null || y == null) return;

        geometry = new Point({ longitude: x, latitude: y });

        symbol = new SimpleMarkerSymbol({
          size: 6,
          color: "#fc8d62",
          outline: { color: "black", width: 1 }
        });
      }

      /* ---------- LINE ---------- */
      else if (geom.type === "LineString") {
        const coords = geom.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) return;

        geometry = new Polyline({ paths: coords });

        // casing
        graphics.push(new Graphic({
          geometry,
          symbol: new SimpleLineSymbol({
            color: "black",
            width: 8
          })
        }));

        symbol = new SimpleLineSymbol({
          color: "#fc8d62",
          width: 6
        });
      }

      /* unsupported */
      else {
        return;
      }

      /* ---------- push graphic ---------- */
      graphics.push(
        new Graphic({
          geometry,
          symbol,
          attributes: {
            ...f.properties,
            sectionId: f.properties?.strName ?? `Unknown-${i}`,
          },
          popupTemplate
        })
      );
    });
    /* draw */
    graphicsLayerRef.current.removeAll();
    graphicsLayerRef.current.addMany(graphics);
    setModalData(rows);
  }, [selectedResource]);

  const handleMapLoaded = useCallback((map: Map, view: MapView) => {
    mapRef.current = map;
    viewRef.current = view;
    map.add(graphicsLayerRef.current!);
    registerGraphicClick({
      view: viewRef.current,
      layer: graphicsLayerRef.current!,
      onSelect: (attrs) => setSelectedPointId(attrs.intId)
    });
    // Register the fly-to function in context so the details modal can use it
    setMapGoTo((lat: number, lng: number) => {
      view.goTo({ center: [lng, lat], zoom: 16 });
    });

    reactiveUtils.watch(
      () => view.ready,
      (ready) => {
        if (ready && view.popup) {
          view.popup.dockEnabled = false;
          view.popup.dockOptions = {
            position: "top-right",
            buttonEnabled: false,
            breakpoint: false
          };
          view.popup.autoCloseEnabled = false;
        }
      }
    );
    fetchAndDraw();

  }, [fetchAndDraw]);


  useEffect(() => {
    if (!viewRef.current) return;
    fetchAndDraw();
  }, [selectedResource]);
  // Props for the shared ArcGIS map component
  const mapProps = {
    map: mapInstanceRef.current,
    layers: [{
      layer: graphicsLayerRef.current!,
      name: title,
      title: title,
      visible: true,
      legendColor: legendColor || '#fc8d62',
      legendShape: (legendoshape === 'line' || legendoshape === 'dot' || legendoshape === 'square') ?
        (legendoshape as 'line' | 'dot' | 'square') : 'dot'
    }],
    // Enable the same highway + reference marker search used on the home page
    searchSources: [
      // Use transparent result symbol (no cyan line) to match Home
      buildHighwaySearchSource({ resultSymbol: { type: 'simple-line', color: [0, 0, 0, 0], width: '0px' } }) as unknown as __esri.LayerSearchSource,
      buildRefMarkerSearchSource() as unknown as __esri.LayerSearchSource,
    ],
    needCheckBox: false,
    showLegend: true,
    showTable: false,
    onMapLoaded: handleMapLoaded,
    viewProperties: {
      navigation: { mouseWheelZoomEnabled: true },
      constraints: { snapToZoom: false },
    }
  };



  return (
    <div className="flex flex-col h-[95vh]">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-grow p-4 bg-gray-100">
        <div className="h-full overflow-hidden rounded-lg shadow-md border border-gray-200 bg-white">
          <DynamicMapComponent {...mapProps} />
        </div>
        <div ref={tableContainerRef} className="h-full overflow-hidden rounded-lg shadow-md border border-gray-200 bg-white">
          <TableAndModalWrapper
            title={modalTitle}
            onDataUpdated={fetchAndDraw}
            useSplitSearch={useSplitSearch}
          />
        </div>
      </div>
    </div>
  );
};

export default SectionMap;
