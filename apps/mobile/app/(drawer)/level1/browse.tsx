import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  ActivityIndicator, 
  useWindowDimensions,
  Animated,
  PanResponder,
  TextInput,
  Keyboard,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMap } from '@/context/MapContext';
import { ThemedSearchBar, ThemedText, ThemedView } from '@/components/themed';
import { fetchLevel1Sections, Section, PROXY_URL } from '@/services/sectionsApi';

// Generate map HTML with section markers
const getMapHTML = (sections: Section[], basemapUrl: string) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <link rel="stylesheet" href="https://js.arcgis.com/4.28/esri/themes/light/main.css">
  <style>
    html, body, #viewDiv {
      padding: 0;
      margin: 0;
      height: 100%;
      width: 100%;
      overflow: hidden;
    }
    .esri-ui-corner { display: none !important; }
    .esri-attribution { display: none !important; }
  </style>
</head>
<body>
  <div id="viewDiv"></div>
  <script src="https://js.arcgis.com/4.28/"></script>
  <script>
    require([
      "esri/Map",
      "esri/views/MapView",
      "esri/layers/VectorTileLayer",
      "esri/layers/GraphicsLayer",
      "esri/Graphic",
      "esri/config"
    ], function(Map, MapView, VectorTileLayer, GraphicsLayer, Graphic, esriConfig) {
      
      esriConfig.apiKey = "AAPKdec314cf645a408e8d7fefaad73d1b04D_VHPN-eK0x0Mqx9tLkfn-4f0Hb3BJBNfuzVUvqkNkTdkmZfB_vmkJUcqrSkdNE_";

      var basemapLayer = new VectorTileLayer({
        url: "${basemapUrl}"
      });

      var map = new Map({
        basemap: { baseLayers: [basemapLayer] }
      });

      var view = new MapView({
        container: "viewDiv",
        map: map,
        center: [-99.0, 31.5],
        zoom: 6,
        constraints: { minZoom: 5, maxZoom: 18 },
        ui: { components: [] }
      });

      // Graphics layer for section markers
      var sectionsLayer = new GraphicsLayer({ id: "sections-layer" });
      var pulseLayer = new GraphicsLayer({ id: "pulse-layer" });
      map.add(pulseLayer);
      map.add(sectionsLayer);

      // Section data
      var sections = ${JSON.stringify(sections.map(s => ({
        id: s.sectionId,
        lat: s.latitude,
        lng: s.longitude,
        highway: s.highway,
        district: s.district
      })))};

      // Add markers for each section
      sections.forEach(function(section) {
        if (section.lat && section.lng) {
          var point = {
            type: "point",
            longitude: section.lng,
            latitude: section.lat
          };

          var markerSymbol = {
            type: "simple-marker",
            color: [249, 115, 22, 1], // Orange
            outline: { color: [255, 255, 255], width: 2 },
            size: "12px"
          };

          var graphic = new Graphic({
            geometry: point,
            symbol: markerSymbol,
            attributes: section,
            popupTemplate: {
              title: "{id}",
              content: "{highway} - {district}"
            }
          });

          sectionsLayer.add(graphic);
        }
      });

      view.when(function() {
        window.mapView = view;
        window.sectionsLayer = sectionsLayer;
        // Auto-zoom to fit all section markers
        if (sectionsLayer.graphics.length > 0) {
          view.goTo(sectionsLayer.graphics.toArray(), { padding: 50 });
        }
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: "mapReady" }));
      });

      // Handle click on markers: perform local highlight + zoom with pulsing ring
      view.on("click", function(event) {
        view.hitTest(event).then(function(response) {
          var results = response.results.filter(function(r) {
            return r.graphic && r.graphic.layer === sectionsLayer;
          });
          if (results.length > 0) {
            var attrs = results[0].graphic.attributes;
            var selectedGraphic = results[0].graphic;

            // Zoom to the section with a slight offset so it sits above the bottom sheet
            try {
              var lat = selectedGraphic.geometry.latitude || (selectedGraphic.geometry && selectedGraphic.geometry.latitude);
              var lon = selectedGraphic.geometry.longitude || (selectedGraphic.geometry && selectedGraphic.geometry.longitude);
              if (lat && lon) {
                var offsetLat = lat - 0.03;
                view.goTo({ center: [lon, offsetLat], zoom: 12 }, { duration: 800 });
              }
            } catch (e) {}

            // Update marker symbols and start pulse animation (same as highlightSection)
            pulseLayer.removeAll();
            if (window.pulseInterval) clearInterval(window.pulseInterval);
            sectionsLayer.graphics.forEach(function(g) {
              if (g.attributes.id === attrs.id) {
                g.symbol = {
                  type: "simple-marker",
                  color: [249, 115, 22, 1], // Orange for selected
                  outline: { color: [255, 255, 255], width: 3 },
                  size: "20px"
                };
              } else {
                g.symbol = {
                  type: "simple-marker",
                  color: [249, 115, 22, 0.6], // Orange dimmed
                  outline: { color: [255, 255, 255], width: 2 },
                  size: "10px"
                };
              }
            });

            // Animated pulsing rings in blue
            var pulseSize = 24;
            var growing = true;
            window.pulseInterval = setInterval(function() {
              pulseLayer.removeAll();
              var pulseGraphic = new Graphic({
                geometry: selectedGraphic.geometry,
                symbol: {
                  type: "simple-marker",
                  color: [37, 99, 235, 0.2],
                  outline: { color: [37, 99, 235, 0.9 - (pulseSize - 24) * 0.01], width: 5 },
                  size: pulseSize + "px"
                }
              });
              pulseLayer.add(pulseGraphic);
              if (growing) {
                pulseSize += 2;
                if (pulseSize >= 60) growing = false;
              } else {
                pulseSize -= 2;
                if (pulseSize <= 24) growing = true;
              }
            }, 50);

            // Do not post a navigation message to React Native — keep behavior local (zoom + pulse only)
          }
        });
      });

      // Handle actions from React Native
      window.handleMapAction = function(action, data) {
        switch(action) {
          case "zoomToSection":
            if (data.lat && data.lng) {
              // Offset center downward so marker appears above bottom sheet
              var offsetLat = data.lat - 0.03;
              view.goTo({ center: [data.lng, offsetLat], zoom: 12 }, { duration: 800 });
            }
            break;
          case "highlightSection":
            pulseLayer.removeAll();
            if (window.pulseInterval) clearInterval(window.pulseInterval);
            var selectedGraphic = null;
            sectionsLayer.graphics.forEach(function(g) {
              if (g.attributes.id === data.sectionId) {
                selectedGraphic = g;
                g.symbol = {
                  type: "simple-marker",
                  color: [249, 115, 22, 1], // Orange for selected
                  outline: { color: [255, 255, 255], width: 3 },
                  size: "20px"
                };
              } else {
                g.symbol = {
                  type: "simple-marker",
                  color: [249, 115, 22, 0.6], // Orange dimmed
                  outline: { color: [255, 255, 255], width: 2 },
                  size: "10px"
                };
              }
            });
            // Animated pulsing rings in blue
            if (selectedGraphic) {
              var pulseSize = 24;
              var growing = true;
              window.pulseInterval = setInterval(function() {
                pulseLayer.removeAll();
                var pulseGraphic = new Graphic({
                  geometry: selectedGraphic.geometry,
                  symbol: {
                    type: "simple-marker",
                    color: [37, 99, 235, 0.2],
                    outline: { color: [37, 99, 235, 0.9 - (pulseSize - 24) * 0.01], width: 5 },
                    size: pulseSize + "px"
                  }
                });
                pulseLayer.add(pulseGraphic);
                if (growing) {
                  pulseSize += 2;
                  if (pulseSize >= 60) growing = false;
                } else {
                  pulseSize -= 2;
                  if (pulseSize <= 24) growing = true;
                }
              }, 50);
            }
            break;
          case "resetHighlight":
            if (window.pulseInterval) clearInterval(window.pulseInterval);
            pulseLayer.removeAll();
            sectionsLayer.graphics.forEach(function(g) {
              g.symbol = {
                type: "simple-marker",
                color: [249, 115, 22, 1],
                outline: { color: [255, 255, 255], width: 2 },
                size: "12px"
              };
            });
            break;
        }
      };
    });
  </script>
</body>
</html>
`;

export default function Level1BrowseScreen() {
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  
  // Bottom sheet snap points - recalculated on dimension changes
  const SNAP_POINTS = {
    PEEK: 180,
    HALF: SCREEN_HEIGHT * 0.55,
    FULL: SCREEN_HEIGHT * 0.85,
  };
  
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, isDarkMode, basemapUrl } = useMap();
  const webViewRef = useRef<WebView>(null);

  const [sections, setSections] = useState<Section[]>([]);
  const [filteredSections, setFilteredSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState<string | null>(null);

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
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 5,
      onPanResponderMove: (_, gestureState) => {
        const currentHeight = SNAP_POINTS[currentSnapPoint.current];
        const newHeight = currentHeight - gestureState.dy;
        const clampedHeight = Math.max(SNAP_POINTS.PEEK, Math.min(SNAP_POINTS.FULL, newHeight));
        sheetHeight.setValue(clampedHeight);
      },
      onPanResponderRelease: (_, gestureState) => {
        const currentHeight = SNAP_POINTS[currentSnapPoint.current];
        const newHeight = currentHeight - gestureState.dy;
        const velocity = gestureState.vy;

        // Determine target based on position and velocity
        if (velocity > 0.5) {
          // Swiping down fast
          if (currentSnapPoint.current === 'FULL') snapTo('HALF');
          else snapTo('PEEK');
        } else if (velocity < -0.5) {
          // Swiping up fast
          if (currentSnapPoint.current === 'PEEK') snapTo('HALF');
          else snapTo('FULL');
        } else {
          // Snap to nearest
          const distances = {
            PEEK: Math.abs(newHeight - SNAP_POINTS.PEEK),
            HALF: Math.abs(newHeight - SNAP_POINTS.HALF),
            FULL: Math.abs(newHeight - SNAP_POINTS.FULL),
          };
          const nearest = Object.entries(distances).sort((a, b) => a[1] - b[1])[0][0] as 'PEEK' | 'HALF' | 'FULL';
          snapTo(nearest);
        }
      },
    })
  ).current;

  // Load sections
  const loadSections = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const data = await fetchLevel1Sections();
      setSections(data);
      setFilteredSections(data);
    } catch (err) {
      setError('Failed to load sections. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSections();
  }, [loadSections]);

  // Filter sections based on search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredSections(sections);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = sections.filter(s => 
        s.sectionId.toLowerCase().includes(query) ||
        s.highway.toLowerCase().includes(query) ||
        s.district.toLowerCase().includes(query) ||
        s.county.toLowerCase().includes(query)
      );
      setFilteredSections(filtered);
    }
  }, [searchQuery, sections]);

  // Handle WebView messages
  const handleWebViewMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'mapReady') {
        setMapReady(true);
      } else if (data.type === 'sectionClick') {
        const section = sections.find(s => s.sectionId === data.sectionId);
        if (section) {
          handleSectionPress(section);
        }
      }
    } catch (e) {
      console.log('WebView message error:', e);
    }
  };

  const handleSectionPress = (section: Section) => {
    router.push({
      pathname: '/(drawer)/level1/detail',
      params: { 
        sectionId: section.sectionId,
        sectionData: JSON.stringify(section)
      }
    });
  };

  const handleMapPin = (section: Section) => {
    // Highlight and zoom to section on map
    setSelectedSection(section.sectionId);
    if (webViewRef.current && section.latitude && section.longitude) {
      webViewRef.current.injectJavaScript(`
        window.handleMapAction && window.handleMapAction('highlightSection', { sectionId: '${section.sectionId}' });
        window.handleMapAction && window.handleMapAction('zoomToSection', { lat: ${section.latitude}, lng: ${section.longitude} });
        true;
      `);
    }
  };

  const renderSectionItem = ({ item, index }: { item: Section; index: number }) => (
    <View style={[styles.tableRow, { borderBottomColor: theme.borderLight }]}>
      <Text style={[styles.tableCell, { color: theme.text }]}>{index + 1}</Text>
      <TouchableOpacity 
        style={styles.sectionIdCell}
        onPress={() => handleSectionPress(item)}
      >
        <Text style={[styles.sectionIdText, { color: theme.primary }]}>{item.sectionId}</Text>
      </TouchableOpacity>
      <Text style={[styles.tableCell, { flex: 1, textAlign: 'left', color: theme.text }]}>{item.highway}</Text>
      <TouchableOpacity 
        style={styles.iconButton}
        onPress={() => handleMapPin(item)}
      >
        <Ionicons 
          name="location" 
          size={20} 
          color={selectedSection === item.sectionId ? '#f97316' : '#22c55e'} 
        />
      </TouchableOpacity>
      <TouchableOpacity 
        style={styles.iconButton}
        onPress={() => handleSectionPress(item)}
      >
        <Ionicons name="search" size={20} color="#2563eb" />
      </TouchableOpacity>
    </View>
  );

  const TableHeader = () => (
    <View style={[styles.tableHeader, { backgroundColor: theme.surfaceVariant, borderBottomColor: theme.border }]}>
      <Text style={[styles.tableHeaderCell, { width: 40, color: theme.text }]}>No.</Text>
      <Text style={[styles.tableHeaderCell, { flex: 1, color: theme.text }]}>Section ID</Text>
      <Text style={[styles.tableHeaderCell, { flex: 1, color: theme.text }]}>Highway</Text>
      <Text style={[styles.tableHeaderCell, { width: 50, color: theme.text }]}>Map</Text>
      <Text style={[styles.tableHeaderCell, { width: 50, color: theme.text }]}>Details</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={[styles.loadingText, { color: theme.text }]}>Loading sections...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
        <Ionicons name="alert-circle-outline" size={48} color="#dc2626" />
        <Text style={[styles.errorText, { color: theme.error }]}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadSections}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Map */}
      <WebView
        ref={webViewRef}
        source={{ html: getMapHTML(sections, basemapUrl) }}
        style={styles.map}
        onMessage={handleWebViewMessage}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        scrollEnabled={false}
      />

      {/* Legend indicator */}
      <View style={[styles.mapLegend, { backgroundColor: theme.surface }]}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#f97316' }]} />
          <Text style={[styles.legendText, { color: theme.text }]}>Level One Sections</Text>
        </View>
      </View>

      {/* Bottom Sheet */}
      <Animated.View
        style={[styles.bottomSheet, { height: sheetHeight }]}
      >
        <BlurView intensity={95} tint={isDarkMode ? "dark" : "light"} style={styles.blurContainer}>
          {/* Draggable Header Area */}
          <View {...panResponder.panHandlers}>
            <View style={styles.handleArea}>
              <View style={[styles.handleBar, { backgroundColor: theme.border }]} />
            </View>

            {/* Header */}
            <View style={styles.sheetHeader}>
              <View style={styles.headerLeft}>
                <Text style={[styles.headerTitle, { color: theme.text }]}>Level One Sections</Text>
                <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>{filteredSections.length} sections</Text>
              </View>
            </View>
          </View>

          {/* Search Bar */}
          <View style={styles.searchWrapper}>
            <ThemedSearchBar
              placeholder="Search sections..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          {/* Table */}
          <TableHeader />
          <FlatList
            data={filteredSections}
            renderItem={renderSectionItem}
            keyExtractor={(item) => item.id}
            style={[styles.tableList, { backgroundColor: theme.background }]}
            showsVerticalScrollIndicator={true}
            contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
          />
        </BlurView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  errorText: {
    marginTop: 12,
    fontSize: 16,
    color: '#dc2626',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: '#2563eb',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  map: {
    flex: 1,
  },
  mapLegend: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 8,
    padding: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#fff',
  },
  legendText: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '500',
  },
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
  blurContainer: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  handleArea: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handleBar: {
    width: 36,
    height: 5,
    backgroundColor: '#d1d5db',
    borderRadius: 3,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerLeft: {},
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e3a5f',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  searchWrapper: {
    marginHorizontal: 16,
    marginBottom: 12,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e3a5f',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginHorizontal: 8,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  tableHeaderCell: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
    textAlign: 'center',
  },
  tableList: {
    flex: 1,
    marginHorizontal: 8,
    backgroundColor: '#fff',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  tableCell: {
    fontSize: 13,
    color: '#374151',
    width: 40,
    textAlign: 'center',
  },
  sectionIdCell: {
    flex: 1,
  },
  sectionIdText: {
    fontSize: 13,
    color: '#2563eb',
    fontWeight: '500',
  },
  iconButton: {
    width: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
