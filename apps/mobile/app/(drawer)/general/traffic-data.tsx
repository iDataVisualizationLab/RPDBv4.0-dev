import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  PanResponder,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMap } from '@/context/MapContext';
import { ThemedText, ThemedCard, ThemedChartTitle } from '@/components/themed';
import GroupedBarChart from '@/components/GroupedBarChart';

// ── Constants ──────────────────────────────────────────────────────────
const AADT_SERVICE =
  'https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_TPP_Annual_AADT_Data_(SPM_View)/FeatureServer/0';

interface AADTItem { year: number; aadt: number }
interface Station {
  objectId: number;
  stationId: string;
  road: string;
  attributes: Record<string, any>;
  lat?: number;
  lng?: number;
}

// ── Data helpers ───────────────────────────────────────────────────────
function processAadtData(attrs: Record<string, any>): AADTItem[] {
  const rows: AADTItem[] = [];
  for (let i = 0; i <= 19; i++) {
    const year = 2023 - i;
    const field = i === 0 ? 'AADT_RPT_QTY' : `AADT_RPT_HIST_${String(i).padStart(2, '0')}_QTY`;
    const v = Number(attrs[field]) || 0;
    if (v > 0) rows.push({ year, aadt: v });
  }
  return rows.sort((a, b) => b.year - a.year);
}

function calcGrowthRate(data: AADTItem[]): number {
  const valid = data.filter(d => d.aadt > 0);
  if (valid.length < 2) return 0;
  const first = valid[valid.length - 1];
  const last = valid[0];
  const years = last.year - first.year;
  if (years <= 0) return 0;
  return ((last.aadt / first.aadt) ** (1 / years) - 1) * 100;
}

// ── ArcGIS search ──────────────────────────────────────────────────────
async function searchStations(query: string): Promise<Station[]> {
  const t = query.trim().toUpperCase();
  if (!t) return [];
  const where = encodeURIComponent(
    `UPPER(ON_ROAD) LIKE '%${t}%' OR UPPER(TRFC_STATN_ID) LIKE '%${t}%'`
  );
  const outFields = encodeURIComponent(
    'OBJECTID,TRFC_STATN_ID,ON_ROAD,AADT_RPT_QTY,' +
    Array.from({ length: 19 }, (_, i) =>
      `AADT_RPT_HIST_${String(i + 1).padStart(2, '0')}_QTY`
    ).join(',')
  );
  const url =
    `${AADT_SERVICE}/query?where=${where}&outFields=${outFields}` +
    `&returnGeometry=true&outSR=4326&resultRecordCount=100` +
    `&orderByFields=ON_ROAD%2CTRFC_STATN_ID&f=json` +
    `&definitionExpression=${encodeURIComponent('ZLEVEL < 7')}`;
  const res = await fetch(url);
  const json = await res.json();
  return (json?.features ?? []).map((f: any) => ({
    objectId: f.attributes.OBJECTID,
    stationId: f.attributes.TRFC_STATN_ID ?? 'N/A',
    road: f.attributes.ON_ROAD ?? 'Unknown',
    attributes: f.attributes,
    lat: typeof f.geometry?.y === 'number' ? f.geometry.y : undefined,
    lng: typeof f.geometry?.x === 'number' ? f.geometry.x : undefined,
  }));
}

// ── ArcGIS Map HTML ────────────────────────────────────────────────────
// Uses real FeatureLayers (same as web app) for AADT, Reference Markers,
// and Highway lines. Legend toggles handled via injectJavaScript.
const getMapHTML = (basemapUrl: string) => `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <link rel="stylesheet" href="https://js.arcgis.com/4.28/esri/themes/light/main.css">
  <style>
    html, body, #viewDiv { padding: 0; margin: 0; height: 100%; width: 100%; overflow: hidden; }
    .esri-ui-corner { display: none !important; }
    .esri-attribution { display: none !important; }
  </style>
</head>
<body>
  <div id="viewDiv"></div>
  <script src="https://js.arcgis.com/4.28/"></script>
  <script>
    require([
      "esri/Map", "esri/views/MapView", "esri/layers/VectorTileLayer",
      "esri/layers/FeatureLayer", "esri/layers/GraphicsLayer",
      "esri/Graphic", "esri/config"
    ], function(Map, MapView, VectorTileLayer, FeatureLayer, GraphicsLayer, Graphic, esriConfig) {

      esriConfig.apiKey = "AAPKdec314cf645a408e8d7fefaad73d1b04D_VHPN-eK0x0Mqx9tLkfn-4f0Hb3BJBNfuzVUvqkNkTdkmZfB_vmkJUcqrSkdNE_";

      var basemapLayer = new VectorTileLayer({ url: "${basemapUrl}" });
      var map = new Map({ basemap: { baseLayers: [basemapLayer] } });

      var view = new MapView({
        container: "viewDiv",
        map: map,
        center: [-99.0, 31.0],
        zoom: 6,
        constraints: { minZoom: 5, maxZoom: 18 },
        ui: { components: [] }
      });

      // ── Highway lines FeatureLayer ──
      var highwayLayer = new FeatureLayer({
        url: "https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Roadways_Search/FeatureServer/0",
        title: "Highways",
        renderer: {
          type: "simple",
          symbol: { type: "simple-line", color: [0, 0, 0, 0.4], width: 1 }
        },
        definitionExpression: "(SUBSTRING(RTE_NM,1,2)='IH' or SUBSTRING(RTE_NM,1,2)='US')",
        visible: true,
        outFields: ["RTE_NM"]
      });
      map.add(highwayLayer);

      // ── AADT FeatureLayer (orange dots) ──
      var aadtLayer = new FeatureLayer({
        url: "${AADT_SERVICE}",
        title: "AADT",
        renderer: {
          type: "simple",
          symbol: {
            type: "simple-marker",
            color: [252, 141, 98, 1],
            size: 6,
            outline: { color: [0, 0, 0, 0.6], width: 0.5 }
          }
        },
        definitionExpression: "ZLEVEL < 7",
        visible: true,
        outFields: [
          "OBJECTID","TRFC_STATN_ID","ON_ROAD","AADT_RPT_QTY",
          ${Array.from({ length: 19 }, (_, i) =>
            `"AADT_RPT_HIST_${String(i + 1).padStart(2, '0')}_QTY"`
          ).join(',')}
        ]
      });
      map.add(aadtLayer);

      // ── Reference Markers FeatureLayer (gray dots, hidden by default) ──
      var refLayer = new FeatureLayer({
        url: "https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Reference_Markers/FeatureServer/0",
        title: "Reference Markers",
        renderer: {
          type: "simple",
          symbol: {
            type: "simple-marker",
            color: [0, 0, 0, 1],
            size: 5,
            outline: { color: [255, 255, 255, 0.4], width: 1 }
          }
        },
        labelingInfo: [{
          symbol: {
            type: "text",
            color: "#000",
            haloColor: "#FFF",
            haloSize: "1px",
            font: { size: "11px", family: "Arial", weight: "bold" }
          },
          labelPlacement: "above-center",
          labelExpressionInfo: { expression: "$feature.MRKR_NBR" }
        }],
        definitionExpression: "MOD(MRKR_NBR, 200) = 0",
        visible: false,
        outFields: ["MRKR_NBR", "RTE_NM", "MRKR_SFX", "DFO"],
        popupTemplate: {
          title: "Reference Marker",
          content: "<b>Route:</b> {RTE_NM}<br><b>Marker:</b> {MRKR_NBR}<br><b>DFO:</b> {DFO}"
        }
      });
      map.add(refLayer);

      // ── Pulse layer for selection highlight ──
      var pulseLayer = new GraphicsLayer({ id: "pulse-layer" });
      map.add(pulseLayer);

      // ── Zoom-based dynamic filtering (same as web app) ──
      view.watch("zoom", function(zoom) {
        var z = Math.floor(zoom);
        // AADT filtering
        if (z < 6) aadtLayer.definitionExpression = "ZLEVEL < 7";
        else if (z <= 13) aadtLayer.definitionExpression = "ZLEVEL < " + (z + 1);
        else aadtLayer.definitionExpression = "ZLEVEL <= 13";
        // Reference markers filtering
        if (z >= 12) refLayer.definitionExpression = "1=1";
        else {
          var divisor = Math.pow(2, 12 - z);
          refLayer.definitionExpression = "MOD(MRKR_NBR, " + divisor + ") = 0";
        }
      });

      // ── Click AADT station → highlight + notify RN ──
      view.on("click", function(event) {
        view.hitTest(event).then(function(response) {
          var results = response.results.filter(function(r) {
            return r.graphic && r.graphic.layer === aadtLayer;
          });
          if (results.length > 0) {
            var f = results[0].graphic;
            var stationId = f.attributes.TRFC_STATN_ID || '';
            doPulse(f.geometry);
            view.goTo({ center: f.geometry, zoom: Math.max(view.zoom, 12) }, { duration: 800 });
            window.ReactNativeWebView && window.ReactNativeWebView.postMessage(
              JSON.stringify({ type: "stationClick", stationId: stationId, attrs: f.attributes, lat: f.geometry.latitude, lng: f.geometry.longitude })
            );
          }
        });
      });

      function doPulse(geometry) {
        pulseLayer.removeAll();
        if (window.pulseInterval) clearInterval(window.pulseInterval);
        var pulseSize = 24;
        var growing = true;
        window.pulseInterval = setInterval(function() {
          pulseLayer.removeAll();
          pulseLayer.add(new Graphic({
            geometry: geometry,
            symbol: {
              type: "simple-marker",
              color: [37, 99, 235, 0.2],
              outline: { color: [37, 99, 235, 0.9 - (pulseSize - 24) * 0.01], width: 5 },
              size: pulseSize + "px"
            }
          }));
          if (growing) { pulseSize += 2; if (pulseSize >= 60) growing = false; }
          else { pulseSize -= 2; if (pulseSize <= 24) growing = true; }
        }, 50);
      }

      view.when(function() {
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: "mapReady" }));
      });

      // ── Actions from React Native ──
      window.handleMapAction = function(action, data) {
        switch(action) {
          case "toggleAADT":
            aadtLayer.visible = data.visible;
            break;
          case "toggleRef":
            refLayer.visible = data.visible;
            break;
          case "zoomToStation":
            if (data.lat && data.lng) {
              var pt = { type: "point", longitude: data.lng, latitude: data.lat };
              view.goTo({ center: pt, zoom: 12 }, { duration: 800 });
              doPulse(pt);
            }
            break;
          case "resetHighlight":
            if (window.pulseInterval) clearInterval(window.pulseInterval);
            pulseLayer.removeAll();
            break;
        }
      };
    });
  </script>
</body>
</html>`;

// ── Component ──────────────────────────────────────────────────────────
export default function TrafficDataScreen() {
  const { height: SCREEN_HEIGHT } = useWindowDimensions();
  const SNAP_POINTS = {
    PEEK: 200,
    HALF: SCREEN_HEIGHT * 0.55,
    FULL: SCREEN_HEIGHT * 0.85,
  };

  const insets = useSafeAreaInsets();
  const { theme, isDarkMode, basemapUrl } = useMap();
  const webViewRef = useRef<WebView>(null);

  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [stations, setStations] = useState<Station[]>([]);
  const [searched, setSearched] = useState(false);
  const [selectedStation, setSelectedStation] = useState<Station | null>(null);
  const [aadtData, setAadtData] = useState<AADTItem[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [aadtVisible, setAadtVisible] = useState(true);
  const [refVisible, setRefVisible] = useState(false);

  // Bottom sheet animation
  const sheetHeight = useRef(new Animated.Value(SNAP_POINTS.PEEK)).current;
  const currentSnapPoint = useRef<'PEEK' | 'HALF' | 'FULL'>('PEEK');

  const snapTo = useCallback((point: 'PEEK' | 'HALF' | 'FULL') => {
    currentSnapPoint.current = point;
    Animated.spring(sheetHeight, {
      toValue: SNAP_POINTS[point],
      useNativeDriver: false,
      tension: 50,
      friction: 12,
    }).start();
  }, [sheetHeight]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dy) > 5,
      onPanResponderMove: (_, gs) => {
        const curr = SNAP_POINTS[currentSnapPoint.current];
        const h = Math.max(SNAP_POINTS.PEEK, Math.min(SNAP_POINTS.FULL, curr - gs.dy));
        sheetHeight.setValue(h);
      },
      onPanResponderRelease: (_, gs) => {
        const curr = SNAP_POINTS[currentSnapPoint.current];
        const newH = curr - gs.dy;
        const v = gs.vy;
        if (v > 0.5) {
          snapTo(currentSnapPoint.current === 'FULL' ? 'HALF' : 'PEEK');
        } else if (v < -0.5) {
          snapTo(currentSnapPoint.current === 'PEEK' ? 'HALF' : 'FULL');
        } else {
          const distances = {
            PEEK: Math.abs(newH - SNAP_POINTS.PEEK),
            HALF: Math.abs(newH - SNAP_POINTS.HALF),
            FULL: Math.abs(newH - SNAP_POINTS.FULL),
          };
          const nearest = (Object.entries(distances) as [string, number][])
            .sort((a, b) => a[1] - b[1])[0][0] as 'PEEK' | 'HALF' | 'FULL';
          snapTo(nearest);
        }
      },
    })
  ).current;

  // Search handler
  const handleSearch = useCallback(async () => {
    if (!searchText.trim()) return;
    setSearching(true);
    setSearched(false);
    setSelectedStation(null);
    setAadtData([]);
    try {
      const results = await searchStations(searchText);
      setStations(results);
      setSearched(true);
      if (results.length > 0) snapTo('HALF');
    } catch {
      setStations([]);
      setSearched(true);
    } finally {
      setSearching(false);
    }
  }, [searchText, snapTo]);

  // Select station → show data + expand sheet
  const handleSelectStation = useCallback((station: Station) => {
    setSelectedStation(station);
    setAadtData(processAadtData(station.attributes));
    snapTo('FULL');
    if (webViewRef.current && station.lat && station.lng) {
      webViewRef.current.injectJavaScript(`
        window.handleMapAction && window.handleMapAction('zoomToStation', { lat: ${station.lat}, lng: ${station.lng} });
        true;
      `);
    }
  }, [snapTo]);

  // Map pin icon → zoom map + collapse sheet to PEEK
  const handleMapPin = useCallback((station: Station) => {
    setSelectedStation(station);
    setAadtData(processAadtData(station.attributes));
    snapTo('PEEK');
    if (webViewRef.current && station.lat && station.lng) {
      webViewRef.current.injectJavaScript(`
        window.handleMapAction && window.handleMapAction('zoomToStation', { lat: ${station.lat}, lng: ${station.lng} });
        true;
      `);
    }
  }, [snapTo]);

  // WebView messages
  const handleWebViewMessage = useCallback((event: any) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'mapReady') {
        setMapReady(true);
      } else if (msg.type === 'stationClick' && msg.attrs) {
        const station: Station = {
          objectId: msg.attrs.OBJECTID ?? 0,
          stationId: msg.attrs.TRFC_STATN_ID ?? msg.attrs.STATION_ID ?? 'N/A',
          road: msg.attrs.ON_ROAD ?? msg.attrs.ROAD ?? 'Unknown',
          attributes: msg.attrs,
          lat: msg.lat,
          lng: msg.lng,
        };
        setSelectedStation(station);
        setAadtData(processAadtData(station.attributes));
        snapTo('FULL');
      }
    } catch {}
  }, [snapTo]);

  // Derived data
  const latestAadt = aadtData.length > 0 ? aadtData[0].aadt : null;
  const growthRate = useMemo(() => calcGrowthRate(aadtData), [aadtData]);

  const chartData = useMemo(() => {
    if (!aadtData.length) return { labels: [], datasets: [], yMax: 10 };
    const sorted = [...aadtData].sort((a, b) => a.year - b.year);
    const values = sorted.map(d => d.aadt);
    const dataMax = Math.max(...values, 0);
    const yMax = dataMax <= 10 ? 10 : Math.ceil((dataMax * 1.1) / 1000) * 1000;
    return {
      labels: sorted.map(d => String(d.year)),
      yMax,
      datasets: [{ label: 'AADT', data: values, color: '#fc8d62' }],
    };
  }, [aadtData]);

  // Map HTML — FeatureLayer handles its own data, no need to pass stations
  const mapHtml = useMemo(() => getMapHTML(basemapUrl), [basemapUrl]);

  return (
    <View style={styles.container}>
      {/* Full-screen ArcGIS map behind the bottom sheet */}
      <WebView
        key={`map-${basemapUrl}`}
        ref={webViewRef}
        source={{ html: mapHtml }}
        style={styles.map}
        onMessage={handleWebViewMessage}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
      />

      {/* Legend overlay — interactive toggles matching web app */}
      <View style={[styles.mapLegend, { backgroundColor: isDarkMode ? 'rgba(31,41,55,0.95)' : 'rgba(255,255,255,0.95)' }]}>
        <TouchableOpacity style={styles.legendItem} activeOpacity={0.7} onPress={() => {
          const next = !aadtVisible;
          setAadtVisible(next);
          webViewRef.current?.injectJavaScript(`window.handleMapAction&&window.handleMapAction('toggleAADT',{visible:${next}});true;`);
        }}>
          <View style={[styles.legendCheck, aadtVisible
            ? { borderColor: '#3b82f6', backgroundColor: '#3b82f6' }
            : { borderColor: theme.border, backgroundColor: 'transparent' }]}>
            {aadtVisible && <Text style={styles.legendCheckMark}>{"\u2713"}</Text>}
          </View>
          <View style={[styles.legendDot, { backgroundColor: '#f97316' }]} />
          <Text style={[styles.legendText, { color: theme.text }]}>AADT</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.legendItem, { marginTop: 6 }]} activeOpacity={0.7} onPress={() => {
          const next = !refVisible;
          setRefVisible(next);
          webViewRef.current?.injectJavaScript(`window.handleMapAction&&window.handleMapAction('toggleRef',{visible:${next}});true;`);
        }}>
          <View style={[styles.legendCheck, refVisible
            ? { borderColor: '#3b82f6', backgroundColor: '#3b82f6' }
            : { borderColor: theme.border, backgroundColor: 'transparent' }]}>
            {refVisible && <Text style={styles.legendCheckMark}>{"\u2713"}</Text>}
          </View>
          <View style={[styles.legendDot, { backgroundColor: '#6b7280' }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>Reference Markers</Text>
        </TouchableOpacity>
      </View>

      {/* Bottom Sheet */}
      <Animated.View style={[styles.bottomSheet, { height: sheetHeight }]}>
        <BlurView intensity={95} tint={isDarkMode ? 'dark' : 'light'} style={styles.blurContainer}>
          {/* Draggable handle */}
          <View {...panResponder.panHandlers}>
            <View style={styles.handleArea}>
              <View style={[styles.handleBar, { backgroundColor: theme.border }]} />
            </View>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={[styles.headerTitle, { color: theme.text }]}>Traffic Data</Text>
                <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
                  {searched
                    ? `${stations.length} station${stations.length !== 1 ? 's' : ''} found`
                    : 'Search to explore AADT data'}
                </Text>
              </View>
            </View>
          </View>

          {/* Scrollable content */}
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
          >
            {/* Search row */}
            <View style={styles.searchWrapper}>
              <View style={[styles.searchInputBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Ionicons name="search" size={18} color={theme.textSecondary} />
                <TextInput
                  style={[styles.searchInput, { color: theme.text }]}
                  value={searchText}
                  onChangeText={setSearchText}
                  onSubmitEditing={handleSearch}
                  onFocus={() => { if (currentSnapPoint.current === 'PEEK') snapTo('HALF'); }}
                  placeholder="Highway or Station ID..."
                  placeholderTextColor={theme.textTertiary}
                  autoCapitalize="characters"
                  returnKeyType="search"
                />
              </View>
              <TouchableOpacity style={styles.searchBtn} onPress={handleSearch} disabled={searching}>
                {searching
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Ionicons name="arrow-forward" size={20} color="#fff" />}
              </TouchableOpacity>
            </View>

            {/* No results */}
            {searched && stations.length === 0 && (
              <View style={styles.hintBox}>
                <Ionicons name="alert-circle-outline" size={18} color={theme.textTertiary} />
                <ThemedText variant="secondary" style={{ marginLeft: 8 }}>
                  No stations found for &quot;{searchText}&quot;
                </ThemedText>
              </View>
            )}

            {/* Station table */}
            {stations.length > 0 && (
              <>
                <View style={[styles.tableHeader, { backgroundColor: theme.surfaceVariant, borderBottomColor: theme.border }]}>
                  <Text style={[styles.thCell, { width: 36, color: theme.text }]}>No.</Text>
                  <Text style={[styles.thCell, { flex: 1, color: theme.text }]}>Station</Text>
                  <Text style={[styles.thCell, { flex: 1, color: theme.text }]}>Highway</Text>
                  <Text style={[styles.thCell, { width: 44, color: theme.text }]}>Map</Text>
                  <Text style={[styles.thCell, { width: 44, color: theme.text }]}>Data</Text>
                </View>
                <View style={[styles.tableBody, { backgroundColor: theme.background }]}>
                  {stations.map((st, idx) => (
                    <View
                      key={st.objectId}
                      style={[
                        styles.tbRow,
                        { borderBottomColor: theme.borderLight },
                        selectedStation?.objectId === st.objectId && { backgroundColor: theme.surfaceVariant },
                      ]}
                    >
                      <Text style={[styles.tbCell, { width: 36, color: theme.text }]}>{idx + 1}</Text>
                      <TouchableOpacity style={{ flex: 1 }} onPress={() => handleSelectStation(st)}>
                        <Text style={[styles.stationIdText, { color: theme.primary }]}>{st.stationId}</Text>
                      </TouchableOpacity>
                      <Text
                        style={[styles.tbCell, { flex: 1, textAlign: 'left', color: theme.text }]}
                        numberOfLines={1}
                      >
                        {st.road}
                      </Text>
                      <TouchableOpacity style={styles.iconBtn} onPress={() => handleMapPin(st)}>
                        <Ionicons
                          name="location"
                          size={20}
                          color={selectedStation?.objectId === st.objectId ? '#f97316' : '#22c55e'}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.iconBtn} onPress={() => handleSelectStation(st)}>
                        <Ionicons name="bar-chart" size={20} color="#2563eb" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </>
            )}

            {/* Hint when nothing searched yet */}
            {!searched && !selectedStation && (
              <View style={styles.hintBox}>
                <Ionicons name="information-circle-outline" size={18} color={theme.textTertiary} />
                <ThemedText variant="tertiary" style={{ marginLeft: 8, flex: 1 }}>
                  Search for a highway or station to view traffic data
                </ThemedText>
              </View>
            )}

            {/* ── Selected station data ──────────────────────────── */}
            {selectedStation && aadtData.length > 0 && (
              <View style={styles.dataSection}>
                {/* Info cards */}
                <View style={styles.infoRow}>
                  <View style={[styles.infoCard, { backgroundColor: isDarkMode ? '#1e3a5f' : '#eff6ff' }]}>
                    <Text style={[styles.infoLabel, { color: '#3b82f6' }]}>Highway</Text>
                    <Text style={[styles.infoValue, { color: theme.text }]} numberOfLines={1}>
                      {selectedStation.road}
                    </Text>
                  </View>
                  <View style={[styles.infoCard, { backgroundColor: isDarkMode ? '#312e81' : '#f5f3ff' }]}>
                    <Text style={[styles.infoLabel, { color: '#7c3aed' }]}>Station ID</Text>
                    <Text style={[styles.infoValue, { color: theme.text }]}>
                      {selectedStation.stationId}
                    </Text>
                  </View>
                  <View style={[styles.infoCard, { backgroundColor: isDarkMode ? '#7c2d12' : '#fff7ed' }]}>
                    <Text style={[styles.infoLabel, { color: '#c2410c' }]}>Latest AADT</Text>
                    <Text style={[styles.infoValue, { color: '#fc8d62' }]}>
                      {latestAadt != null ? latestAadt.toLocaleString() : 'N/A'}
                    </Text>
                  </View>
                </View>

                {/* Bar chart */}
                <ThemedCard>
                  <ThemedChartTitle
                    title={`Annual Traffic \u00b7 ${selectedStation.stationId} on ${selectedStation.road}`}
                  />
                  <View style={styles.growthBadge}>
                    <Text style={[styles.growthText, { color: growthRate >= 0 ? '#16a34a' : '#dc2626' }]}>
                      Annual Growth Rate: {growthRate.toFixed(2)}%
                    </Text>
                  </View>
                  <GroupedBarChart
                    labels={chartData.labels}
                    datasets={chartData.datasets}
                    height={220}
                    yAxisTitle="AADT"
                    xAxisTitle="Year"
                    yMax={chartData.yMax}
                  />
                </ThemedCard>

                {/* AADT Data Table */}
                <ThemedCard style={{ padding: 0, overflow: 'hidden' }}>
                  <ThemedText variant="primary" style={styles.dtTitle}>AADT Data Table</ThemedText>
                  <View style={[styles.dtHeader, { backgroundColor: theme.surfaceVariant }]}>
                    <Text style={[styles.dtHeaderCell, { flex: 1, color: theme.text }]}>Year</Text>
                    <Text style={[styles.dtHeaderCell, { flex: 1, textAlign: 'right', color: theme.text }]}>AADT</Text>
                  </View>
                  {aadtData.map((item, idx) => (
                    <View
                      key={item.year}
                      style={[
                        styles.dtRow,
                        { backgroundColor: idx % 2 === 0 ? theme.surfaceVariant : theme.background },
                      ]}
                    >
                      <Text style={[styles.dtCell, { flex: 1, textAlign: 'center', color: theme.text }]}>
                        {item.year}
                      </Text>
                      <Text style={[styles.dtCell, { flex: 1, textAlign: 'right', color: '#fc8d62', fontWeight: '600' }]}>
                        {item.aadt.toLocaleString()}
                      </Text>
                    </View>
                  ))}
                </ThemedCard>
              </View>
            )}

            {selectedStation && aadtData.length === 0 && (
              <View style={styles.hintBox}>
                <Ionicons name="information-circle-outline" size={18} color={theme.textTertiary} />
                <ThemedText variant="tertiary" style={{ marginLeft: 8, flex: 1 }}>
                  No AADT data available for this station.
                </ThemedText>
              </View>
            )}
          </ScrollView>
        </BlurView>
      </Animated.View>
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  map: { flex: 1 },

  // Legend overlay
  mapLegend: {
    position: 'absolute',
    top: 12,
    right: 12,
    borderRadius: 8,
    padding: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendCheck: {
    width: 16,
    height: 16,
    borderRadius: 3,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  legendCheckMark: { color: '#fff', fontSize: 11, fontWeight: '700', marginTop: -1 },
  legendDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: '#fff' },
  legendText: { fontSize: 12, fontWeight: '500' },

  // Bottom sheet
  bottomSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  blurContainer: { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.9)' },
  handleArea: { alignItems: 'center', paddingVertical: 10 },
  handleBar: { width: 36, height: 5, borderRadius: 3 },
  sheetHeader: { paddingHorizontal: 16, paddingBottom: 12 },
  headerTitle: { fontSize: 20, fontWeight: 'bold' },
  headerSubtitle: { fontSize: 13, marginTop: 2 },
  sheetScroll: { flex: 1 },

  // Search
  searchWrapper: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, gap: 8 },
  searchInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 15, paddingVertical: 10 },
  searchBtn: {
    width: 44,
    height: 44,
    backgroundColor: '#2563eb',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    paddingVertical: 8,
  },

  // Station table
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginHorizontal: 8,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  thCell: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  tableBody: {
    marginHorizontal: 8,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    overflow: 'hidden',
  },
  tbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  tbCell: { fontSize: 13, textAlign: 'center' },
  stationIdText: { fontSize: 13, fontWeight: '500' },
  iconBtn: { width: 44, alignItems: 'center', justifyContent: 'center' },

  // Data section
  dataSection: { paddingHorizontal: 12, paddingTop: 16, gap: 12 },
  infoRow: { flexDirection: 'row', gap: 8 },
  infoCard: { flex: 1, padding: 10, borderRadius: 10 },
  infoLabel: { fontSize: 10, fontWeight: '500', marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '700' },

  growthBadge: {
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
  },
  growthText: { fontSize: 13, fontWeight: '600' },

  // Data table
  dtTitle: { fontSize: 15, fontWeight: '700', padding: 14, paddingBottom: 10 },
  dtHeader: { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 10 },
  dtHeaderCell: { fontSize: 13, fontWeight: '600' },
  dtRow: { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 9 },
  dtCell: { fontSize: 13 },
});
