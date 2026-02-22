import { useState, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator, Text } from 'react-native';
import { WebView } from 'react-native-webview';

// Full ArcGIS map with PMIS colored lines
const mapHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>PMIS Map</title>
  <link rel="stylesheet" href="https://js.arcgis.com/4.28/esri/themes/light/main.css">
  <style>
    html, body, #viewDiv {
      padding: 0;
      margin: 0;
      height: 100%;
      width: 100%;
    }
    #legend {
      position: absolute;
      top: 60px;
      right: 10px;
      background: rgba(255,255,255,0.95);
      padding: 12px;
      border-radius: 10px;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 12px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.15);
      z-index: 100;
    }
    #legend h4 {
      margin: 0 0 8px 0;
      font-size: 13px;
      color: #1f2937;
    }
    .legend-item {
      display: flex;
      align-items: center;
      margin: 4px 0;
      gap: 8px;
    }
    .legend-line {
      width: 20px;
      height: 4px;
      border-radius: 2px;
    }
    .legend-label {
      color: #374151;
    }
    #loading {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      text-align: center;
      font-family: -apple-system, sans-serif;
      z-index: 200;
    }
    #loading.hidden { display: none; }
    .spinner {
      width: 40px;
      height: 40px;
      border: 4px solid #e5e7eb;
      border-top-color: #2563eb;
      border-radius: 50%;
      animation: spin 1s linear infinite;
      margin: 0 auto 12px;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    #error {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: #fee2e2;
      padding: 20px;
      border-radius: 10px;
      text-align: center;
      display: none;
      z-index: 200;
    }
    #error.show { display: block; }
  </style>
</head>
<body>
  <div id="viewDiv"></div>
  
  <div id="legend">
    <h4>PMIS Condition Score</h4>
    <div class="legend-item">
      <div class="legend-line" style="background:#15803d"></div>
      <span class="legend-label">Very Good (≥90)</span>
    </div>
    <div class="legend-item">
      <div class="legend-line" style="background:#22c55e"></div>
      <span class="legend-label">Good (70-89)</span>
    </div>
    <div class="legend-item">
      <div class="legend-line" style="background:#eab308"></div>
      <span class="legend-label">Fair (50-69)</span>
    </div>
    <div class="legend-item">
      <div class="legend-line" style="background:#f97316"></div>
      <span class="legend-label">Poor (35-49)</span>
    </div>
    <div class="legend-item">
      <div class="legend-line" style="background:#ef4444"></div>
      <span class="legend-label">Very Poor (1-34)</span>
    </div>
    <div class="legend-item">
      <div class="legend-line" style="background:#c8c8c8"></div>
      <span class="legend-label">Invalid (&lt;1)</span>
    </div>
  </div>

  <div id="loading">
    <div class="spinner"></div>
    <div id="loadingText">Loading map...</div>
  </div>

  <div id="error">
    <h3>⚠️ Error Loading Map</h3>
    <p id="errorText"></p>
  </div>

  <script src="https://js.arcgis.com/4.28/"></script>
  <script>
    var loadingEl = document.getElementById('loading');
    var loadingText = document.getElementById('loadingText');
    var errorEl = document.getElementById('error');
    var errorText = document.getElementById('errorText');

    function showError(msg) {
      loadingEl.classList.add('hidden');
      errorText.textContent = msg;
      errorEl.classList.add('show');
      // Send to React Native
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'error', message: msg }));
      }
    }

    function updateLoading(msg) {
      loadingText.textContent = msg;
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'loading', message: msg }));
      }
    }

    require([
      "esri/Map",
      "esri/views/MapView",
      "esri/layers/VectorTileLayer",
      "esri/layers/GeoJSONLayer",
      "esri/config"
    ], function(Map, MapView, VectorTileLayer, GeoJSONLayer, esriConfig) {
      
      updateLoading('Configuring map...');
      
      // API Key
      esriConfig.apiKey = "AAPKdec314cf645a408e8d7fefaad73d1b04D_VHPN-eK0x0Mqx9tLkfn-4f0Hb3BJBNfuzVUvqkNkTdkmZfB_vmkJUcqrSkdNE_";

      // TxDOT Basemap
      var basemap = new VectorTileLayer({
        url: "https://tiles.arcgis.com/tiles/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Vector_Tile_Basemap/VectorTileServer"
      });

      var map = new Map({
        basemap: {
          baseLayers: [basemap]
        }
      });

      var view = new MapView({
        container: "viewDiv",
        map: map,
        center: [-99.5, 31.5],
        zoom: 6,
        ui: {
          components: ["zoom", "compass"]
        }
      });

      updateLoading('Loading PMIS data...');

      // PMIS GeoJSON Layer with condition-based coloring
      var pmisLayer = new GeoJSONLayer({
        url: "https://idatavisualizationlab.github.io/RPDBv3.6/files/results_dfo_highway/pmis_lines_2022.geojson",
        title: "PMIS Condition Scores",
        outFields: ["*"],
        popupTemplate: {
          title: "Pavement Info",
          content: [
            {
              type: "fields",
              fieldInfos: [
                { fieldName: "TX_SIGNED_HIGHWAY_RDBD_ID", label: "Highway" },
                { fieldName: "TX_CONDITION_SCORE", label: "Condition Score" },
                { fieldName: "TX_DISTRESS_SCORE", label: "Distress Score" },
                { fieldName: "TX_RIDE_SCORE", label: "Ride Score" },
                { fieldName: "TX_AADT_CURRENT", label: "AADT" }
              ]
            }
          ]
        },
        renderer: {
          type: "unique-value",
          valueExpression: "var s = $feature.TX_CONDITION_SCORE; if (s < 1) return 'Invalid'; if (s >= 90) return 'VeryGood'; if (s >= 70) return 'Good'; if (s >= 50) return 'Fair'; if (s >= 35) return 'Poor'; return 'VeryPoor';",
          uniqueValueInfos: [
            { value: "VeryGood", symbol: { type: "simple-line", color: [21, 128, 61, 0.9], width: 2.5 } },
            { value: "Good", symbol: { type: "simple-line", color: [34, 197, 94, 0.9], width: 2.5 } },
            { value: "Fair", symbol: { type: "simple-line", color: [234, 179, 8, 0.9], width: 2.5 } },
            { value: "Poor", symbol: { type: "simple-line", color: [249, 115, 22, 0.9], width: 2.5 } },
            { value: "VeryPoor", symbol: { type: "simple-line", color: [239, 68, 68, 0.9], width: 2.5 } },
            { value: "Invalid", symbol: { type: "simple-line", color: [200, 200, 200, 0.6], width: 2 } }
          ]
        }
      });

      map.add(pmisLayer);

      // Wait for view and layer to load
      view.when(function() {
        updateLoading('Map ready, loading PMIS layer...');
        
        pmisLayer.when(function() {
          loadingEl.classList.add('hidden');
          
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
          }
        }).catch(function(err) {
          showError('Failed to load PMIS data: ' + err.message);
        });
      }).catch(function(err) {
        showError('Failed to initialize map: ' + err.message);
      });

      // Handle layer load errors
      pmisLayer.on("layerview-create-error", function(event) {
        showError('Layer error: ' + event.error.message);
      });

    });
  </script>
</body>
</html>
`;

export default function MapScreen() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('Initializing...');
  const webViewRef = useRef<WebView>(null);

  const handleMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      console.log('WebView Message:', data);
      
      if (data.type === 'loading') {
        setStatusMessage(data.message);
      } else if (data.type === 'ready') {
        setLoading(false);
      } else if (data.type === 'error') {
        setError(data.message);
        setLoading(false);
      }
    } catch (e) {
      console.log('WebView raw message:', event.nativeEvent.data);
    }
  };

  return (
    <View style={styles.container}>
      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>{statusMessage}</Text>
        </View>
      )}
      <WebView
        ref={webViewRef}
        source={{ html: mapHTML }}
        style={[styles.webview, loading && { opacity: 0 }]}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        mixedContentMode="always"
        allowsInlineMediaPlayback={true}
        mediaPlaybackRequiresUserAction={false}
        originWhitelist={['*']}
        allowUniversalAccessFromFileURLs={true}
        allowFileAccessFromFileURLs={true}
        onLoadStart={() => {
          console.log('WebView: Load started');
          setStatusMessage('Loading ArcGIS...');
        }}
        onLoadEnd={() => {
          console.log('WebView: Load ended');
          // Don't hide loading yet - wait for 'ready' message
        }}
        onError={(e) => {
          console.log('WebView Error:', e.nativeEvent);
          setError(e.nativeEvent.description);
          setLoading(false);
        }}
        onHttpError={(e) => {
          console.log('WebView HTTP Error:', e.nativeEvent);
        }}
        onMessage={handleMessage}
      />
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>⚠️ {error}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  webview: {
    flex: 1,
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    zIndex: 10,
  },
  loadingText: {
    marginTop: 12,
    color: '#6b7280',
    fontSize: 14,
  },
  errorContainer: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: '#fee2e2',
    padding: 12,
    borderRadius: 8,
  },
  errorText: {
    color: '#dc2626',
    fontSize: 12,
  },
});
