/**
 * ArcGIS Map HTML template for WebView
 * Generates the complete HTML/JS for the map component
 */

export interface MapLayers {
  pmis: boolean;
  highways: boolean;
  refMarkers: boolean;
}

export const getMapHTML = (
  year: number,
  layers: MapLayers,
  basemapUrl: string
): string => `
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
    let map, view, pmisLayer, highwayLayer, refMarkerLayer;
    
    // Debug logging
    function log(msg) {
      console.log('[MAP] ' + msg);
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'log', message: msg }));
      }
    }

    require([
      "esri/Map",
      "esri/views/MapView",
      "esri/layers/GeoJSONLayer",
      "esri/layers/FeatureLayer",
      "esri/layers/VectorTileLayer",
      "esri/layers/GraphicsLayer",
      "esri/Graphic",
      "esri/config"
    ], function(Map, MapView, GeoJSONLayer, FeatureLayer, VectorTileLayer, GraphicsLayer, Graphic, esriConfig) {
      
      log('ArcGIS modules loaded');
      
      // API Key for ArcGIS
      esriConfig.apiKey = "AAPKdec314cf645a408e8d7fefaad73d1b04D_VHPN-eK0x0Mqx9tLkfn-4f0Hb3BJBNfuzVUvqkNkTdkmZfB_vmkJUcqrSkdNE_";

      // Create highlight layer for selected highway segments
      window.highlightLayer = new GraphicsLayer({ id: "highlight-layer" });
      window.GraphicClass = Graphic;

      // TxDOT Basemap
      var basemapLayer = new VectorTileLayer({
        url: "${basemapUrl}"
      });

      map = new Map({
        basemap: {
          baseLayers: [basemapLayer]
        }
      });

      view = new MapView({
        container: "viewDiv",
        map: map,
        center: [-96.0, 31.2],
        zoom: 6,
        constraints: {
          minZoom: 5,
          maxZoom: 18
        },
        ui: { components: [] },
        popup: {
          dockEnabled: true,
          dockOptions: {
            buttonEnabled: false,
            breakpoint: false,
            position: "bottom-center"
          },
          collapseEnabled: false
        }
      });

      // PMIS Layer with condition-based coloring
      pmisLayer = new GeoJSONLayer({
        id: "pmis-layer",
        url: "https://idatavisualizationlab.github.io/RPDBv3.7/files/results_dfo_highway/pmis_lines_" + ${year} + ".geojson",
        title: "PMIS Data",
        visible: ${layers.pmis},
        outFields: ["*"],
        renderer: {
          type: "unique-value",
          valueExpression: \`
            var s = $feature.TX_CONDITION_SCORE;
            if (s == null || s < 1) return 'Invalid';
            if (s >= 90) return 'Very Good';
            if (s >= 70) return 'Good';
            if (s >= 50) return 'Fair';
            if (s >= 35) return 'Poor';
            return 'Very Poor';
          \`,
          uniqueValueInfos: [
            { value: "Invalid", symbol: { type: "simple-line", color: [156, 163, 175, 0.7], width: 3 } },
            { value: "Very Poor", symbol: { type: "simple-line", color: [239, 68, 68, 1], width: 4 } },
            { value: "Poor", symbol: { type: "simple-line", color: [249, 115, 22, 1], width: 4 } },
            { value: "Fair", symbol: { type: "simple-line", color: [234, 179, 8, 1], width: 4 } },
            { value: "Good", symbol: { type: "simple-line", color: [34, 197, 94, 1], width: 4 } },
            { value: "Very Good", symbol: { type: "simple-line", color: [21, 128, 61, 1], width: 4 } }
          ]
        },
        popupEnabled: false
      });

      pmisLayer.when(function() {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'pmisLoaded', count: 'loaded' }));
        }
      }).catch(function(err) {
        log('PMIS layer ERROR: ' + err.message);
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'pmisError', error: err.message }));
        }
      });

      view.whenLayerView(pmisLayer).then(function(layerView) {
        log('PMIS LayerView created - layer should be visible');
      }).catch(function(err) {
        log('PMIS LayerView error: ' + err.message);
      });

      map.add(pmisLayer);
      map.add(window.highlightLayer);
      log('PMIS layer added to map');

      // Highway Layer
      highwayLayer = new FeatureLayer({
        id: "highway-layer",
        url: "https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Roadways_Search/FeatureServer/0",
        title: "Highways",
        visible: ${layers.highways},
        popupEnabled: false,
        definitionExpression: "(SUBSTRING(RTE_NM,1,2)='IH' or SUBSTRING(RTE_NM,1,2)='US')",
        renderer: {
          type: "simple",
          symbol: {
            type: "simple-line",
            color: [0, 0, 0, 0.5],
            width: 1.5
          }
        }
      });
      map.add(highwayLayer, 0);

      // Reference Markers Layer
      refMarkerLayer = new FeatureLayer({
        id: "refmarker-layer",
        url: "https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Reference_Markers/FeatureServer/0",
        title: "Reference Markers",
        visible: ${layers.refMarkers},
        definitionExpression: "MOD(MRKR_NBR, 64) = 0",
        renderer: {
          type: "simple",
          symbol: {
            type: "simple-marker",
            color: [0, 0, 0, 1],
            size: 5,
            outline: { color: [255, 255, 255, 0.6], width: 1 }
          }
        },
        labelingInfo: [{
          symbol: {
            type: "text",
            color: "#000",
            haloColor: "#fff",
            haloSize: "1px",
            font: { size: "10px", weight: "bold" }
          },
          labelPlacement: "above-center",
          labelExpressionInfo: { expression: "$feature.MRKR_NBR" }
        }],
        popupEnabled: false
      });
      map.add(refMarkerLayer, 0);

      view.when(function() {
        window.mapView = view;
        window.pmisLayer = pmisLayer;
        window.highwayLayer = highwayLayer;
        window.refMarkerLayer = refMarkerLayer;
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: "mapReady" }));
      });

      // Dynamic reference marker filtering based on zoom level
      view.watch("zoom", function(zoom) {
        if (!refMarkerLayer) return;
        var zoomLevel = Math.floor(zoom);
        // At zoom >= 12: show all markers
        // Each zoom level down: show half (exponential: 2^(12-zoom))
        if (zoomLevel >= 12) {
          refMarkerLayer.definitionExpression = "1=1";
        } else {
          var divisor = Math.pow(2, 12 - zoomLevel);
          refMarkerLayer.definitionExpression = "MOD(MRKR_NBR, " + divisor + ") = 0";
        }
      });

      // Handle actions from React Native
      window.handleMapAction = function(action, data) {
        switch(action) {
          case "zoomIn":
            view.goTo({ zoom: view.zoom + 1 });
            break;
          case "zoomOut":
            view.goTo({ zoom: view.zoom - 1 });
            break;
          case "locate":
            if (navigator.geolocation) {
              navigator.geolocation.getCurrentPosition(function(pos) {
                view.goTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 12 });
              });
            }
            break;
          case "toggleLayer":
            if (data.layer === "pmis") pmisLayer.visible = data.visible;
            if (data.layer === "highways") highwayLayer.visible = data.visible;
            if (data.layer === "refMarkers") refMarkerLayer.visible = data.visible;
            break;
        }
      };

      view.on("click", function(event) {
        view.hitTest(event).then(function(response) {
          if (response.results.length > 0) {
            const graphic = response.results[0].graphic;
            if (graphic && graphic.attributes) {
              window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
                type: "featureClick",
                data: graphic.attributes
              }));
            }
          }
        });
      });
    });
  </script>
</body>
</html>
`;
