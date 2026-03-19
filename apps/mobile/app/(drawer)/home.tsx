import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Animated,
  PanResponder,
  StatusBar,
  Modal,
  FlatList,
  Keyboard,
  Alert,
  ActivityIndicator,
  Image,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { WebView } from 'react-native-webview';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useMap } from '@/context/MapContext';
import HighwayDetailSheet from './components/HighwayDetailSheet';
import ChatBot from './components/ChatBot';

// Extracted modules
import { YEARS } from '@/constants/mapConfig';
import { COUNTY_COORDINATES } from '@/constants/counties';
import { getMapHTML } from '@/utils/mapHtml';
import { 
  TXDOT_HIGHWAY_URL, 
  TXDOT_REFMARKER_URL, 
  sanitizeInput, 
  escapeSql,
  HighwayResult,
  RefMarkerResult 
} from '@/services/searchApi';
import { homeStyles as styles, getDynamicStyles } from '@/styles/homeStyles';

export default function HomeScreen() {
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  
  // Bottom sheet snap points - recalculated on dimension changes
  const SNAP_POINTS = {
    PEEK: 160,
    HALF: SCREEN_HEIGHT * 0.35,
    FULL: SCREEN_HEIGHT * 0.85,
  };
  
  // Dynamic styles based on current dimensions
  const dynamicStyles = getDynamicStyles(SCREEN_WIDTH, SCREEN_HEIGHT);
  
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { basemapUrl, theme, isDarkMode } = useMap();
  const webViewRef = useRef<WebView>(null);
  const searchInputRef = useRef<TextInput>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showLegend, setShowLegend] = useState(true);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [showVoiceHint, setShowVoiceHint] = useState(false);
  
  // Menu state
  const [showMenu, setShowMenu] = useState(false);
  
  // Highway detail state
  const [selectedHighway, setSelectedHighway] = useState('');
  const [selectedCounty, setSelectedCounty] = useState('');
  const [showHighwayDetail, setShowHighwayDetail] = useState(false);
  
  // Recent searches
  const [recentSearches, setRecentSearches] = useState<{highway: string; county: string}[]>([]);
  
  // Live search results from TxDOT API (same as web app)
  const [filteredHighways, setFilteredHighways] = useState<{highway: string; county: string}[]>([]);
  const [filteredRefMarkers, setFilteredRefMarkers] = useState<{marker: string; highway: string; lat?: number; lng?: number}[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Weather state
  const [weather, setWeather] = useState<{temp: number; icon: string; condition: string; isDay: boolean; location?: string} | null>(null);
  const [showWeatherModal, setShowWeatherModal] = useState(false);
  
  // Chatbot state
  const [showChatBot, setShowChatBot] = useState(false);
  
  // Find Nearby state
  const [showBrowseModal, setShowBrowseModal] = useState<'districts' | 'counties' | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  
  // TxDOT Districts with centers
  const TXDOT_DISTRICTS = [
    { name: 'Abilene', center: { lat: 32.4487, lng: -99.7331 } },
    { name: 'Amarillo', center: { lat: 35.2220, lng: -101.8313 } },
    { name: 'Atlanta', center: { lat: 33.1137, lng: -94.1644 } },
    { name: 'Austin', center: { lat: 30.2672, lng: -97.7431 } },
    { name: 'Beaumont', center: { lat: 30.0802, lng: -94.1266 } },
    { name: 'Brownwood', center: { lat: 31.7093, lng: -98.9912 } },
    { name: 'Bryan', center: { lat: 30.6744, lng: -96.3700 } },
    { name: 'Childress', center: { lat: 34.4264, lng: -100.2040 } },
    { name: 'Corpus Christi', center: { lat: 27.8006, lng: -97.3964 } },
    { name: 'Dallas', center: { lat: 32.7767, lng: -96.7970 } },
    { name: 'El Paso', center: { lat: 31.7619, lng: -106.4850 } },
    { name: 'Fort Worth', center: { lat: 32.7555, lng: -97.3308 } },
    { name: 'Houston', center: { lat: 29.7604, lng: -95.3698 } },
    { name: 'Laredo', center: { lat: 27.5306, lng: -99.4803 } },
    { name: 'Lubbock', center: { lat: 33.5779, lng: -101.8552 } },
    { name: 'Lufkin', center: { lat: 31.3382, lng: -94.7291 } },
    { name: 'Odessa', center: { lat: 31.8457, lng: -102.3676 } },
    { name: 'Paris', center: { lat: 33.6609, lng: -95.5555 } },
    { name: 'Pharr', center: { lat: 26.1948, lng: -98.1836 } },
    { name: 'San Angelo', center: { lat: 31.4638, lng: -100.4370 } },
    { name: 'San Antonio', center: { lat: 29.4241, lng: -98.4936 } },
    { name: 'Tyler', center: { lat: 32.3513, lng: -95.3011 } },
    { name: 'Waco', center: { lat: 31.5493, lng: -97.1467 } },
    { name: 'Wichita Falls', center: { lat: 33.9137, lng: -98.4934 } },
    { name: 'Yoakum', center: { lat: 29.2883, lng: -97.1503 } },
  ];

  // Get user's current location
  const getUserLocation = async () => {
    setIsLoadingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Please enable location services to find nearby roads.');
        setIsLoadingLocation(false);
        return null;
      }
      
      const location = await Location.getCurrentPositionAsync({});
      const coords = { lat: location.coords.latitude, lng: location.coords.longitude };
      setUserLocation(coords);
      setIsLoadingLocation(false);
      return coords;
    } catch (error) {
      Alert.alert('Error', 'Could not get your location. Please try again.');
      setIsLoadingLocation(false);
      return null;
    }
  };

  // Find nearby highways using user location
  const handleFindNearbyHighways = async () => {
    // Dismiss keyboard and collapse bottom sheet
    Keyboard.dismiss();
    snapTo('PEEK');
    
    const coords = userLocation || await getUserLocation();
    if (!coords) return;
    
    // Zoom to user location
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        if (window.mapView) {
          window.mapView.goTo({
            center: [${coords.lng}, ${coords.lat}],
            zoom: 12
          }, { duration: 1000 });
        }
        true;
      `);
    }
    
    // Update weather for this location
    fetchWeatherForLocation(coords.lat, coords.lng, 'Your Location');
  };

  // Find roads in poor condition nearby
  const handleFindPoorRoads = async () => {
    // Dismiss keyboard and collapse bottom sheet
    Keyboard.dismiss();
    snapTo('PEEK');
    
    const coords = userLocation || await getUserLocation();
    if (!coords) return;
    
    // Zoom to user location with emphasis on showing PMIS layer
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        if (window.mapView) {
          window.mapView.goTo({
            center: [${coords.lng}, ${coords.lat}],
            zoom: 11
          }, { duration: 1000 });
        }
        true;
      `);
    }
    
    // Make sure PMIS layer is visible
    if (!layers.pmis) {
      toggleLayer('pmis');
    }
    
    // Show helpful alert
    Alert.alert(
      'Finding Poor Roads',
      'Look for RED and ORANGE lines on the map:\n\n Red = Very Poor (1-34)\n Orange = Poor (35-49)\n\nThese roads may need repairs.',
      [{ text: 'Got it', style: 'default' }]
    );
  };

  // Navigate to a district
  const handleSelectDistrict = (district: { name: string; center: { lat: number; lng: number } }) => {
    setShowBrowseModal(null);
    Keyboard.dismiss();
    snapTo('PEEK');
    
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        if (window.mapView) {
          window.mapView.goTo({
            center: [${district.center.lng}, ${district.center.lat}],
            zoom: 9
          }, { duration: 1000 });
        }
        true;
      `);
    }
    
    // Update weather
    fetchWeatherForLocation(district.center.lat, district.center.lng, district.name + ' District');
  };

  // Navigate to a county
  const handleSelectCounty = (countyName: string) => {
    setShowBrowseModal(null);
    Keyboard.dismiss();
    snapTo('PEEK');
    const coords = COUNTY_COORDINATES[countyName];
    
    if (coords && webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        if (window.mapView) {
          window.mapView.goTo({
            center: [${coords.lng}, ${coords.lat}],
            zoom: 10
          }, { duration: 1000 });
        }
        true;
      `);
      
      // Update weather
      fetchWeatherForLocation(coords.lat, coords.lng, countyName + ' County');
    }
  };

  // Handle chatbot actions
  const handleChatBotAction = (action: { type: string; payload: any }) => {
    if (action.type === 'navigate') {
      if (action.payload.highway) {
        // Navigate to specific highway
        handleSearchSelect(action.payload.highway, action.payload.county || '');
        setShowChatBot(false);
      } else if (action.payload.county) {
        // Navigate to county - zoom to county coordinates
        const countyName = action.payload.county.toLowerCase();
        const countyCoords = COUNTY_COORDINATES[countyName];
        if (countyCoords && webViewRef.current) {
          // Zoom to county center
          webViewRef.current.injectJavaScript(`
            if (window.mapView) {
              window.mapView.goTo({
                center: [${countyCoords.lng}, ${countyCoords.lat}],
                zoom: 10
              }, { duration: 1000 });
            }
            true;
          `);
          // Update weather for this county
          fetchWeatherForLocation(countyCoords.lat, countyCoords.lng, action.payload.county + ' County');
        }
        setShowChatBot(false);
      }
    } else if (action.type === 'filter' && action.payload.year) {
      setSelectedYear(action.payload.year);
    }
  };
  
  // Fetch weather data for a location
  const fetchWeatherForLocation = async (lat: number, lng: number, locationName?: string) => {
    try {
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,is_day&temperature_unit=fahrenheit`
      );
      const data = await response.json();
      if (data.current) {
        const weatherCode = data.current.weather_code;
        const isDay = data.current.is_day === 1;
        
        // Map weather codes to icons
        let icon = isDay ? 'sunny' : 'moon';
        let condition = 'Clear';
        
        if (weatherCode === 0) { 
          icon = isDay ? 'sunny' : 'moon'; 
          condition = 'Clear'; 
        }
        else if (weatherCode >= 1 && weatherCode <= 3) { 
          icon = isDay ? 'partly-sunny' : 'cloudy-night'; 
          condition = 'Partly Cloudy'; 
        }
        else if (weatherCode >= 45 && weatherCode <= 48) { 
          icon = 'cloud'; 
          condition = 'Foggy'; 
        }
        else if (weatherCode >= 51 && weatherCode <= 67) { 
          icon = 'rainy'; 
          condition = 'Rain'; 
        }
        else if (weatherCode >= 71 && weatherCode <= 77) { 
          icon = 'snow'; 
          condition = 'Snow'; 
        }
        else if (weatherCode >= 80 && weatherCode <= 82) { 
          icon = 'rainy'; 
          condition = 'Showers'; 
        }
        else if (weatherCode >= 95) { 
          icon = 'thunderstorm'; 
          condition = 'Storm'; 
        }
        else { 
          icon = 'cloud'; 
          condition = 'Cloudy'; 
        }
        
        setWeather({
          temp: Math.round(data.current.temperature_2m),
          icon,
          condition,
          isDay,
          location: locationName
        });
      }
    } catch (error) {
      console.log('Weather fetch error:', error);
    }
  };

  // Fetch initial weather (Lubbock, TX as default)
  useEffect(() => {
    fetchWeatherForLocation(33.58, -101.85, 'Lubbock');
  }, []);
  
  // Live search from TxDOT API (consistent with web app)
  useEffect(() => {
    // Clear previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    // Reset results if query is too short
    if (searchQuery.length < 3) {
      setFilteredHighways([]);
      setFilteredRefMarkers([]);
      setIsSearching(false);
      return;
    }
    
    // Debounce the search
    searchTimeoutRef.current = setTimeout(async () => {
      const safe = sanitizeInput(searchQuery);
      if (!safe) {
        setFilteredHighways([]);
        setFilteredRefMarkers([]);
        setIsSearching(false);
        return;
      }
      
      setIsSearching(true);
      
      // Build query string - pad digits to 4 if there's at least one non-zero digit
      const match = safe.match(/^([A-Z]{1,3})(\d{0,4})$/);
      if (!match) {
        setIsSearching(false);
        return;
      }
      const letters = match[1];
      const digits = match[2] || "";
      const paddedDigits = /[1-9]/.test(digits) ? digits.padStart(4, '0') : digits;
      const q = `${letters}${paddedDigits}`;
      
      try {
        // Fetch highways from TxDOT API
        const highwayUrl = `${TXDOT_HIGHWAY_URL}/query?where=${encodeURIComponent(`UPPER(RTE_CNTY) LIKE '${escapeSql(q)}%'`)}&outFields=RTE_CNTY&returnGeometry=false&f=json`;
        const highwayRes = await fetch(highwayUrl);
        const highwayData = await highwayRes.json();
        
        if (highwayData.features) {
          const highways = highwayData.features.slice(0, 15).map((f: any) => {
            const rteCnty = f.attributes.RTE_CNTY || '';
            const parts = rteCnty.trim().split(/\s+/);
            const highway = parts[0] || '';
            const county = parts.slice(1).join(' ') || '';
            return { highway, county };
          });
          setFilteredHighways(highways);
        }
        
        // Fetch reference markers from TxDOT API (include geometry for lat/lng)
        const refMarkerUrl = `${TXDOT_REFMARKER_URL}/query?where=${encodeURIComponent(`UPPER(RTE_NM) LIKE '${escapeSql(q)}%' OR UPPER(RTE_NM) LIKE '${escapeSql(q)}-%'`)}&outFields=RTE_NM,MRKR_NBR&returnGeometry=true&outSR=4326&f=json`;
        const refMarkerRes = await fetch(refMarkerUrl);
        const refMarkerData = await refMarkerRes.json();
        
        if (refMarkerData.features) {
          const markers = refMarkerData.features.slice(0, 15).map((f: any) => {
            const rteNm = f.attributes.RTE_NM || '';
            const mrkrNbr = f.attributes.MRKR_NBR;
            const marker = mrkrNbr !== undefined ? `${rteNm} - ${mrkrNbr}` : rteNm;
            const lng = f.geometry?.x;
            const lat = f.geometry?.y;
            return { marker, highway: rteNm, lat, lng };
          });
          setFilteredRefMarkers(markers);
        }
      } catch (error) {
        console.log('Search API error:', error);
      } finally {
        setIsSearching(false);
      }
    }, 300); // 300ms debounce
    
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);
  
  // Map state
  const [selectedYear, setSelectedYear] = useState(2024);
  const [scoreType, setScoreType] = useState<'condition' | 'distress' | 'ride' | 'aadt'>('condition');
  const [highwayFilter, setHighwayFilter] = useState<'ih' | 'ih-us' | 'ih-us-sh' | 'major' | 'all'>('ih-us');
  const [showScoreTypePicker, setShowScoreTypePicker] = useState(false);
  const [showHighwayFilterPicker, setShowHighwayFilterPicker] = useState(false);
  const [layers, setLayers] = useState({
    pmis: true,
    highways: false,
    refMarkers: false,
  });

  // Combined results for display
  const hasHighwayResults = filteredHighways.length > 0;
  const hasRefMarkerResults = filteredRefMarkers.length > 0;

  const handleSearchSelect = (highway: string, county: string) => {
    setSelectedHighway(highway);
    setSelectedCounty(county);
    setShowHighwayDetail(true);
    setShowSearchResults(false);
    setSearchQuery(`${highway} ${county}`);
    setIsSearchFocused(false);
    setShowLegend(false); // Hide legend when viewing highway details
    Keyboard.dismiss();
    
    // Expand bottom sheet to show details
    snapTo('HALF');
    
    // Update weather for the selected county
    const countyCoords = COUNTY_COORDINATES[county];
    if (countyCoords) {
      fetchWeatherForLocation(countyCoords.lat, countyCoords.lng, county);
    }
    
    // Add to recent searches (avoid duplicates, keep max 5)
    setRecentSearches(prev => {
      const filtered = prev.filter(r => !(r.highway === highway && r.county === county));
      return [{ highway, county }, ...filtered].slice(0, 5);
    });
    
    // Zoom map to highway extent AND highlight the selected highway
    if (webViewRef.current) {
      const normalizedCounty = county.toUpperCase().replace(/^\d+\s*[-–—]\s*/, '');
      webViewRef.current.injectJavaScript(`
        (function() {
          if (!window.mapView || !window.pmisLayer || !window.highlightLayer) return;
          
          // Build query for highway
          var highway = '${highway}';
          var county = '${normalizedCounty}';
          
          // Try multiple formats
          var formats = [highway];
          if (highway.startsWith('IH')) formats.push(highway.replace('IH', 'I'));
          else if (highway.startsWith('I') && !highway.startsWith('IH')) formats.push(highway.replace('I', 'IH'));
          
          var whereClause = formats.map(function(fmt) {
            return "TX_SIGNED_HIGHWAY_RDBD_ID LIKE '" + fmt + "%'";
          }).join(' OR ');
          
          var fullWhereClause = whereClause;
          if (county) {
            fullWhereClause = '(' + whereClause + ") AND UPPER(COUNTY) LIKE '%" + county + "%'";
          }
          
          // Store original renderer if not already stored
          if (!window.originalPmisRenderer) {
            window.originalPmisRenderer = window.pmisLayer.renderer.clone();
          }
          
          // Dim the base PMIS layer
          var dimmedRenderer = {
            type: "unique-value",
            valueExpression: "return 'Dimmed';",
            uniqueValueInfos: [
              { value: "Dimmed", symbol: { type: "simple-line", color: [156, 163, 175, 0.2], width: 2 } }
            ]
          };
          
          window.pmisLayer.renderer = dimmedRenderer;
          window.isHighwayHighlighted = true;
          
          // Clear previous highlights
          window.highlightLayer.removeAll();
          
          var query = pmisLayer.createQuery();
          query.where = fullWhereClause;
          query.returnGeometry = true;
          query.outFields = ['TX_CONDITION_SCORE', 'TX_SIGNED_HIGHWAY_RDBD_ID', 'COUNTY'];
          
          // Query features and add to highlight layer with 3-layer technique
          pmisLayer.queryFeatures(query).then(function(result) {
            var features = result.features;
            
            features.forEach(function(feature) {
              var score = feature.attributes.TX_CONDITION_SCORE;
              var color;
              
              // Determine color based on condition score
              if (score >= 90) color = [21, 128, 61, 1];      // Very Good - dark green
              else if (score >= 70) color = [34, 197, 94, 1]; // Good - green
              else if (score >= 50) color = [234, 179, 8, 1]; // Fair - yellow
              else if (score >= 35) color = [249, 115, 22, 1]; // Poor - orange
              else if (score >= 1) color = [239, 68, 68, 1];  // Very Poor - red
              else color = [200, 200, 200, 1];                 // Invalid - gray
              
              // Layer 1: Black outer stroke (creates outline effect)
              window.highlightLayer.add(new window.GraphicClass({
                geometry: feature.geometry,
                symbol: { type: "simple-line", color: [0, 0, 0, 1], width: 10, cap: "round", join: "round" }
              }));
              
              // Layer 2: White semi-transparent middle (creates glow)
              window.highlightLayer.add(new window.GraphicClass({
                geometry: feature.geometry,
                symbol: { type: "simple-line", color: [255, 255, 255, 0.5], width: 6 }
              }));
              
              // Layer 3: Colored inner line (the actual color)
              window.highlightLayer.add(new window.GraphicClass({
                geometry: feature.geometry,
                symbol: { type: "simple-line", color: color, width: 7, cap: "round" },
                attributes: feature.attributes
              }));
            });
          });
          
          pmisLayer.queryExtent(query).then(function(result) {
            if (result.extent) {
              // Send the center coordinates back to React Native for weather update
              var center = result.extent.center;
              window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'highwayCenter',
                lat: center.latitude,
                lng: center.longitude,
                county: county || ''
              }));
              
              // Temporarily set view padding to account for bottom sheet
              // This makes the map treat the bottom 55% as "off screen"
              // so the highway zooms into the visible top portion
              var viewHeight = window.mapView.height;
              var bottomPadding = Math.round(viewHeight * 0.50); // Match bottom sheet height
              
              // Store original padding
              var originalPadding = window.mapView.padding;
              
              // Set padding so the highway appears above the bottom sheet
              window.mapView.padding = { bottom: bottomPadding, top: 60, left: 0, right: 0 };
              
              window.mapView.goTo(
                { target: result.extent.expand(1.2) },
                { duration: 1000, animate: true }
              );
            }
          }).catch(function(err) {
            console.log('Query extent error:', err);
          });
        })();
        true;
      `);
    }
  };
  
  const handleCloseHighwayDetail = () => {
    setShowHighwayDetail(false);
    setSelectedHighway('');
    setSelectedCounty('');
    setSearchQuery('');
    snapTo('PEEK');
    
    // Reset weather to default location (Lubbock)
    fetchWeatherForLocation(33.58, -101.85, 'Lubbock');
    
    // Reset the PMIS layer to show all highways normally, clear highlights, and reset map padding
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        (function() {
          // Clear highlight layer
          if (window.highlightLayer) {
            window.highlightLayer.removeAll();
          }
          if (window.pmisLayer && window.originalPmisRenderer && window.isHighwayHighlighted) {
            window.pmisLayer.renderer = window.originalPmisRenderer;
            window.isHighwayHighlighted = false;
          }
          // Reset map padding to normal
          if (window.mapView) {
            window.mapView.padding = { bottom: 0, top: 0, left: 0, right: 0 };
          }
        })();
        true;
      `);
    }
  };

  // Bottom sheet animation - height-based (Apple Maps style)
  const sheetHeight = useRef(new Animated.Value(SNAP_POINTS.PEEK)).current;
  const currentSnapPoint = useRef(SNAP_POINTS.PEEK);
  const [sheetSnapPoint, setSheetSnapPoint] = useState<'PEEK' | 'HALF' | 'FULL'>('PEEK');

  // Find closest snap point
  const getClosestSnapPoint = (height: number, velocity: number) => {
    const snapValues = [SNAP_POINTS.PEEK, SNAP_POINTS.HALF, SNAP_POINTS.FULL];
    
    // If flicking up fast, go to next snap point
    if (velocity < -0.5) {
      const currentIdx = snapValues.indexOf(currentSnapPoint.current);
      if (currentIdx < snapValues.length - 1) {
        return snapValues[currentIdx + 1];
      }
    }
    // If flicking down fast, go to previous snap point
    if (velocity > 0.5) {
      const currentIdx = snapValues.indexOf(currentSnapPoint.current);
      if (currentIdx > 0) {
        return snapValues[currentIdx - 1];
      }
    }
    
    // Otherwise find closest
    let closest = snapValues[0];
    let minDist = Math.abs(height - closest);
    for (const snap of snapValues) {
      const dist = Math.abs(height - snap);
      if (dist < minDist) {
        minDist = dist;
        closest = snap;
      }
    }
    return closest;
  };

  const panResponder = useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 5,
      onPanResponderGrant: () => {
        sheetHeight.stopAnimation();
      },
      onPanResponderMove: (_, gestureState) => {
        // Dragging down = positive dy = decrease height
        // Dragging up = negative dy = increase height
        const newHeight = currentSnapPoint.current - gestureState.dy;
        const clampedHeight = Math.max(SNAP_POINTS.PEEK, Math.min(SNAP_POINTS.FULL, newHeight));
        sheetHeight.setValue(clampedHeight);
      },
      onPanResponderRelease: (_, gestureState) => {
        const currentHeight = currentSnapPoint.current - gestureState.dy;
        const targetSnap = getClosestSnapPoint(currentHeight, gestureState.vy);
        
        Animated.spring(sheetHeight, {
          toValue: targetSnap,
          useNativeDriver: false,
          tension: 80,
          friction: 12,
          velocity: -gestureState.vy,
        }).start();
        
        currentSnapPoint.current = targetSnap;
        
        // Update state for UI purposes
        if (targetSnap === SNAP_POINTS.PEEK) setSheetSnapPoint('PEEK');
        else if (targetSnap === SNAP_POINTS.HALF) setSheetSnapPoint('HALF');
        else setSheetSnapPoint('FULL');
      },
    }),
    []
  );

  // Programmatic snap function
  const snapTo = (point: 'PEEK' | 'HALF' | 'FULL') => {
    const targetHeight = SNAP_POINTS[point];
    Animated.spring(sheetHeight, {
      toValue: targetHeight,
      useNativeDriver: false,
      tension: 80,
      friction: 12,
    }).start();
    currentSnapPoint.current = targetHeight;
    setSheetSnapPoint(point);
  };

  // Handle search focus - expand to full like Apple Maps
  const handleSearchFocus = () => {
    setIsSearchFocused(true);
    setShowSearchResults(searchQuery.length > 0);
    setShowLegend(false); // Hide legend when searching
    snapTo('FULL');
  };

  // Handle microphone button press - show hint and focus search
  const handleMicPress = () => {
    // Focus the search input to open keyboard
    searchInputRef.current?.focus();
    
    // Show voice hint
    setShowVoiceHint(true);
    
    // Auto-hide the hint after 4 seconds
    setTimeout(() => {
      setShowVoiceHint(false);
    }, 4000);
  };

  // Handle search cancel
  const handleSearchCancel = () => {
    setIsSearchFocused(false);
    setShowSearchResults(false);
    setSearchQuery('');
    setShowVoiceHint(false);
    Keyboard.dismiss();
    snapTo('PEEK');
  };

  // Map HTML with current settings
  const mapHTML = useMemo(() => getMapHTML(selectedYear, layers, basemapUrl), [selectedYear, layers, basemapUrl]);

  const sendMapAction = (action: string, data?: any) => {
    webViewRef.current?.injectJavaScript(`handleMapAction('${action}', ${JSON.stringify(data || {})}); true;`);
  };

  const toggleLayer = (layerKey: keyof typeof layers) => {
    const newValue = !layers[layerKey];
    setLayers(prev => ({ ...prev, [layerKey]: newValue }));
    sendMapAction('toggleLayer', { layer: layerKey, visible: newValue });
  };

  const changeYear = (year: number) => {
    setSelectedYear(year);
    // Don't use sendMapAction - GeoJSONLayer needs full reload
    // The WebView will remount due to key prop change
    setShowYearPicker(false);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* Full Screen Map */}
      <WebView
        key={`map-${selectedYear}`}
        ref={webViewRef}
        source={{ html: mapHTML }}
        style={styles.map}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        scrollEnabled={false}
        bounces={false}
        cacheEnabled={false}
        onMessage={(event) => {
          try {
            const message = JSON.parse(event.nativeEvent.data);
            if (message.type === 'log') {
              console.log('[WebView LOG]', message.message);
            } else if (message.type === 'highwayCenter' && message.lat && message.lng) {
              // Update weather for the highway location
              const locationName = message.county || 'Selected Area';
              fetchWeatherForLocation(message.lat, message.lng, locationName);
            } else if (message.type === 'featureClick' && message.data) {
              // Extract highway ID from the clicked feature
              const hwId = message.data.TX_SIGNED_HIGHWAY_RDBD_ID || '';
              // Get base highway (e.g., IH0027 from IH0027L)
              const baseHighway = hwId.replace(/[LRKX]$/, '');
              if (baseHighway) {
                setSelectedHighway(baseHighway);
                setSelectedCounty(''); // County not available from map click
                setShowHighwayDetail(true);
              }
            }
          } catch (e) {
            console.log('[WebView RAW]', event.nativeEvent.data);
          }
        }}
      />

      {/* Top Menu Button */}
      <View style={[styles.topBar, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity 
          style={styles.menuButton} 
          onPress={() => {
            // Reset states to home (without reloading map)
            setSearchQuery('');
            setShowSearchResults(false);
            setIsSearchFocused(false);
            setShowHighwayDetail(false);
            setSelectedHighway('');
            setSelectedCounty('');
            setFilteredHighways([]);
            setFilteredRefMarkers([]);
            snapTo('PEEK');
            Keyboard.dismiss();
            
            // Clear any map highlights and reset to initial view
            if (webViewRef.current) {
              webViewRef.current.injectJavaScript(`
                (function() {
                  if (window.highlightLayer) {
                    window.highlightLayer.removeAll();
                  }
                  if (window.pmisLayer && window.originalPmisRenderer && window.isHighwayHighlighted) {
                    window.pmisLayer.renderer = window.originalPmisRenderer;
                    window.isHighwayHighlighted = false;
                  }
                  if (window.mapView) {
                    window.mapView.goTo({ center: [-96.0, 31.2], zoom: 6 }, { duration: 500 });
                  }
                })();
                true;
              `);
            }
            
            // Show menu
            setShowMenu(true);
          }}
        >
          <Ionicons name="menu" size={24} color="#1f2937" />
        </TouchableOpacity>
      </View>

      {/* Map Controls - Right Side (legend toggle only) */}
      <View style={[styles.mapControls, { top: insets.top + 4 }]}>
        <TouchableOpacity 
          style={[styles.mapControlButton, showLegend && styles.mapControlButtonActive]} 
          onPress={() => setShowLegend(!showLegend)}
        >
          <Ionicons name="layers" size={20} color={showLegend ? "#fff" : "#1f2937"} />
        </TouchableOpacity>
      </View>

      {/* PMIS Legend Overlay - Color legend only */}
      {showLegend && (
        <View style={[styles.legendOverlay, { top: insets.top + 56 }]}> 
          {/* Score Legend - Changes based on score type */}
          <Text style={styles.legendOverlayTitle}>
            {scoreType === 'condition' ? 'Condition Score' : 
             scoreType === 'distress' ? 'Distress Score' : 
             scoreType === 'ride' ? 'Ride Score' : 'Traffic (AADT)'}
          </Text>
          {scoreType === 'aadt' ? (
            <>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#083063' }]} />
                <Text style={styles.legendOverlayText}>Very High (&gt;50k)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#08519c' }]} />
                <Text style={styles.legendOverlayText}>High (27k-50k)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#2171b5' }]} />
                <Text style={styles.legendOverlayText}>Medium (13k-27k)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#6baed6' }]} />
                <Text style={styles.legendOverlayText}>Low (6k-13k)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#c6dbef' }]} />
                <Text style={styles.legendOverlayText}>Very Low (&lt;6k)</Text>
              </View>
            </>
          ) : scoreType === 'ride' ? (
            <>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#15803d' }]} />
                <Text style={styles.legendOverlayText}>Very Good (≥4)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#22c55e' }]} />
                <Text style={styles.legendOverlayText}>Good (3-3.99)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#eab308' }]} />
                <Text style={styles.legendOverlayText}>Fair (2-2.99)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#f97316' }]} />
                <Text style={styles.legendOverlayText}>Poor (1-1.99)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#ef4444' }]} />
                <Text style={styles.legendOverlayText}>Very Poor (&lt;1)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#9ca3af' }]} />
                <Text style={styles.legendOverlayText}>Invalid</Text>
              </View>
            </>
          ) : scoreType === 'distress' ? (
            <>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#15803d' }]} />
                <Text style={styles.legendOverlayText}>Very Good (≥90)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#22c55e' }]} />
                <Text style={styles.legendOverlayText}>Good (80-89)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#eab308' }]} />
                <Text style={styles.legendOverlayText}>Fair (70-79)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#f97316' }]} />
                <Text style={styles.legendOverlayText}>Poor (60-69)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#ef4444' }]} />
                <Text style={styles.legendOverlayText}>Very Poor (&lt;60)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#9ca3af' }]} />
                <Text style={styles.legendOverlayText}>Invalid</Text>
              </View>
            </>
          ) : (
            <>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#15803d' }]} />
                <Text style={styles.legendOverlayText}>Very Good (≥90)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#22c55e' }]} />
                <Text style={styles.legendOverlayText}>Good (70-89)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#eab308' }]} />
                <Text style={styles.legendOverlayText}>Fair (50-69)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#f97316' }]} />
                <Text style={styles.legendOverlayText}>Poor (35-49)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#ef4444' }]} />
                <Text style={styles.legendOverlayText}>Very Poor (1-34)</Text>
              </View>
              <View style={styles.legendOverlayItem}>
                <View style={[styles.legendOverlayLine, { backgroundColor: '#9ca3af' }]} />
                <Text style={styles.legendOverlayText}>Invalid (&lt;1)</Text>
              </View>
            </>
          )}
        </View>
      )}

      {/* Bottom Sheet - Apple Maps Style */}
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.bottomSheet,
          {
            height: sheetHeight,
          },
        ]}
      >
        <View style={styles.bubbleContainer}>
          <BlurView intensity={95} tint="dark" style={styles.blurContainer}>
            {/* Handle Bar */}
            <View style={styles.handleArea}>
              <View style={styles.handleBar} />
            </View>

            {/* Voice Hint Tooltip */}
            {showVoiceHint && (
              <View style={styles.voiceHintContainer}>
                <View style={styles.voiceHintBubble}>
                  <Ionicons name="mic" size={16} color="#3b82f6" />
                  <Text style={styles.voiceHintText}>
                    Tap the microphone on your keyboard to use voice dictation
                  </Text>
                </View>
              </View>
            )}

            {/* Search Bar Row */}
            <View style={styles.sheetSearchRow}>
              <View style={[styles.sheetSearchContainer, isSearchFocused && styles.sheetSearchContainerFocused]}>
                <Ionicons name="search" size={18} color="#9ca3af" style={styles.searchIcon} />
                <TextInput
                  ref={searchInputRef}
                  style={styles.sheetSearchInput}
                  placeholder="Search Maps"
                  placeholderTextColor="#9ca3af"
                  value={searchQuery}
                  onChangeText={(text) => {
                    setSearchQuery(text);
                    setShowSearchResults(text.length > 0);
                    setShowVoiceHint(false); // Hide hint when typing
                  }}
                  onFocus={handleSearchFocus}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity 
                    style={styles.micButton}
                    onPress={() => {
                      setSearchQuery('');
                      setShowSearchResults(false);
                    }}
                  >
                    <Ionicons name="close-circle" size={18} color="#9ca3af" />
                  </TouchableOpacity>
                )}
                {!isSearchFocused && searchQuery.length === 0 && (
                  <TouchableOpacity style={styles.micButton} onPress={handleMicPress}>
                    <Ionicons name="mic" size={18} color="#9ca3af" />
                  </TouchableOpacity>
                )}
              </View>
              {isSearchFocused && (
                <TouchableOpacity style={styles.cancelButton} onPress={handleSearchCancel}>
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
              )}
              {!isSearchFocused && weather && (
                <TouchableOpacity 
                  style={styles.weatherWidget}
                  onPress={() => setShowWeatherModal(true)}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons 
                    name={weather.isDay ? 
                      (weather.icon === 'sunny' ? 'white-balance-sunny' : 
                       weather.icon === 'partly-sunny' ? 'weather-partly-cloudy' :
                       weather.icon === 'cloud' ? 'weather-cloudy' :
                       weather.icon === 'rainy' ? 'weather-rainy' :
                       weather.icon === 'snow' ? 'weather-snowy' :
                       weather.icon === 'thunderstorm' ? 'weather-lightning' : 'weather-cloudy')
                      : 
                      (weather.icon === 'moon' ? 'moon-waning-crescent' : 
                       weather.icon === 'cloudy-night' ? 'weather-night-partly-cloudy' :
                       weather.icon === 'cloud' ? 'weather-cloudy' :
                       weather.icon === 'rainy' ? 'weather-rainy' :
                       weather.icon === 'snow' ? 'weather-snowy' :
                       weather.icon === 'thunderstorm' ? 'weather-lightning' : 'moon-waning-crescent')
                    }
                    size={20} 
                    color={weather.isDay ? '#FFD700' : '#F4D03F'}
                  />
                  <Text style={styles.weatherTemp}>{weather.temp}°</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Search Mode Content */}
            {isSearchFocused ? (
              <ScrollView 
                style={styles.searchModeContent}
                contentContainerStyle={{ paddingBottom: 350 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {/* Search Results */}
                {showSearchResults && isSearching ? (
                  <View style={[styles.searchResultsSection, { alignItems: 'center', paddingVertical: 20 }]}>
                    <ActivityIndicator size="small" color="#3b82f6" />
                    <Text style={[styles.searchCategoryTitle, { marginTop: 8 }]}>Searching...</Text>
                  </View>
                ) : showSearchResults && (hasHighwayResults || hasRefMarkerResults) ? (
                  <View style={styles.searchResultsSection}>
                    {/* Highways Section */}
                    {hasHighwayResults && (
                      <>
                        <Text style={styles.searchCategoryTitle}>Highways</Text>
                        {filteredHighways.map((suggestion, index) => (
                          <TouchableOpacity
                            key={`hw-${suggestion.highway}-${suggestion.county}-${index}`}
                            style={styles.searchResultRowSimple}
                            onPress={() => {
                              handleSearchSelect(suggestion.highway, suggestion.county);
                            }}
                          >
                            <Text style={styles.searchResultTextSimple}>
                              {suggestion.highway} {suggestion.county}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </>
                    )}
                    
                    {/* Reference Markers Section */}
                    {hasRefMarkerResults && (
                      <>
                        <Text style={[styles.searchCategoryTitle, hasHighwayResults && { marginTop: 16 }]}>Reference Markers</Text>
                        {filteredRefMarkers.map((refMarker, index) => (
                          <TouchableOpacity
                            key={`ref-${refMarker.marker}-${index}`}
                            style={styles.searchResultRow}
                            onPress={() => {
                              // Navigate to ref marker location on map
                              if (webViewRef.current && refMarker.lat && refMarker.lng) {
                                webViewRef.current.injectJavaScript(`
                                  if (window.mapView) {
                                    window.mapView.goTo({ center: [${refMarker.lng}, ${refMarker.lat}], zoom: 14 }, { duration: 1000 });
                                  }
                                  true;
                                `);
                              }
                              setSearchQuery(refMarker.marker);
                              setIsSearchFocused(false);
                              Keyboard.dismiss();
                              snapTo('PEEK');
                            }}
                          >
                            <View style={[styles.searchResultIcon, { backgroundColor: '#000', borderRadius: 10, width: 20, height: 20, justifyContent: 'center', alignItems: 'center' }]}>
                              <View style={{ width: 8, height: 8, backgroundColor: '#000', borderRadius: 4, borderWidth: 1, borderColor: '#fff' }} />
                            </View>
                            <View style={styles.searchResultInfo}>
                              <Text style={styles.searchResultTitle}>{refMarker.marker}</Text>
                              <Text style={styles.searchResultSubtitle}>Reference Marker</Text>
                            </View>
                            <Ionicons name="navigate" size={16} color="#6b7280" />
                          </TouchableOpacity>
                        ))}
                      </>
                    )}
                  </View>
                ) : showSearchResults && searchQuery.length >= 3 && !isSearching && !hasHighwayResults && !hasRefMarkerResults ? (
                  <View style={[styles.searchResultsSection, { alignItems: 'center', paddingVertical: 20 }]}>
                    <Ionicons name="search-outline" size={32} color="#9ca3af" />
                    <Text style={[styles.searchCategoryTitle, { marginTop: 8, color: '#9ca3af' }]}>No results found</Text>
                    <Text style={[styles.searchResultSubtitle, { textAlign: 'center' }]}>Try a different highway or county</Text>
                  </View>
                ) : (
                  <>
                    {/* Recents Section */}
                    {recentSearches.length > 0 && (
                      <View style={styles.searchSection}>
                        <View style={styles.searchSectionHeader}>
                          <Text style={styles.searchSectionTitle}>Recents</Text>
                          <TouchableOpacity onPress={() => setRecentSearches([])}>
                            <Text style={styles.searchSectionAction}>Clear</Text>
                          </TouchableOpacity>
                        </View>
                        {recentSearches.map((item, index) => (
                          <TouchableOpacity
                            key={`recent-${index}`}
                            style={styles.searchResultRow}
                            onPress={() => {
                              handleSearchSelect(item.highway, item.county);
                            }}
                          >
                            <View style={styles.searchResultIcon}>
                              <Ionicons name="time-outline" size={18} color="#9ca3af" />
                            </View>
                            <View style={styles.searchResultInfo}>
                              <Text style={styles.searchResultTitle}>{item.highway}</Text>
                              <Text style={styles.searchResultSubtitle}>{item.county || 'Texas'}</Text>
                            </View>
                            <Ionicons name="ellipsis-horizontal" size={18} color="#6b7280" />
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}

                    {/* Quick Actions */}
                    <View style={styles.searchSection}>
                      <Text style={styles.searchSectionTitle}>Find Nearby</Text>
                      <View style={styles.quickActionsGrid}>
                        <TouchableOpacity 
                          style={[styles.quickActionItem, { backgroundColor: '#fbbf24', borderRadius: 12, padding: 14 }]}
                          onPress={handleFindNearbyHighways}
                          disabled={isLoadingLocation}
                        >
                          {isLoadingLocation ? (
                            <ActivityIndicator size="small" color="#fff" />
                          ) : (
                            <Ionicons name="location" size={24} color="#fff" />
                          )}
                          <Text style={styles.quickActionTitle}>Near Me</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                          style={[styles.quickActionItem, { backgroundColor: '#ef4444', borderRadius: 12, padding: 14 }]}
                          onPress={handleFindPoorRoads}
                          disabled={isLoadingLocation}
                        >
                          <Ionicons name="warning" size={24} color="#fff" />
                          <Text style={styles.quickActionTitle}>Poor Roads</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                          style={[styles.quickActionItem, { backgroundColor: '#3b82f6', borderRadius: 12, padding: 14 }]}
                          onPress={() => {
                            Keyboard.dismiss();
                            setShowBrowseModal('districts');
                          }}
                        >
                          <Ionicons name="business" size={24} color="#fff" />
                          <Text style={styles.quickActionTitle}>Districts</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                          style={[styles.quickActionItem, { backgroundColor: '#8b5cf6', borderRadius: 12, padding: 14 }]}
                          onPress={() => {
                            Keyboard.dismiss();
                            setShowBrowseModal('counties');
                          }}
                        >
                          <Ionicons name="map" size={24} color="#fff" />
                          <Text style={styles.quickActionTitle}>Counties</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </>
                )}
              </ScrollView>
            ) : showHighwayDetail ? (
              /* Highway Detail View - Inline in bottom sheet */
              <ScrollView 
                style={styles.bottomSheetContent}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
              >
                <View style={styles.highwayDetailHeader}>
                  <TouchableOpacity onPress={handleCloseHighwayDetail} style={styles.backButton}>
                    <Ionicons name="chevron-back" size={24} color="#3b82f6" />
                    <Text style={styles.backButtonText}>Back</Text>
                  </TouchableOpacity>
                  <View style={styles.highwayDetailInfo}>
                    <Text style={styles.highwayIdText}>{selectedHighway}</Text>
                    <Text style={styles.highwaySubText}>{selectedCounty} • {selectedYear}</Text>
                  </View>
                </View>
                <HighwayDetailSheet
                  highway={selectedHighway}
                  county={selectedCounty}
                  year={selectedYear}
                  visible={true}
                  onClose={handleCloseHighwayDetail}
                  inline={true}
                />
              </ScrollView>
            ) : (
              <>
                {/* Layer Toggles - Side by side pills */}
            <View style={styles.layerToggles}>
              <TouchableOpacity 
                style={[styles.layerToggle, layers.pmis && styles.layerToggleActive]}
                onPress={() => toggleLayer('pmis')}
              >
                <View style={[styles.layerDot, { backgroundColor: '#22c55e' }]} />
                <Text style={styles.layerToggleText}>PMIS</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.layerToggle, layers.highways && styles.layerToggleActive]}
                onPress={() => toggleLayer('highways')}
              >
                <View style={styles.layerLine} />
                <Text style={styles.layerToggleText}>Highways</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.layerToggle, layers.refMarkers && styles.layerToggleActive]}
                onPress={() => toggleLayer('refMarkers')}
              >
                <View style={styles.layerDotBlack} />
                <Text style={styles.layerToggleText}>Ref Marker</Text>
              </TouchableOpacity>
            </View>

            {/* Filter options below toggles */}
            {(layers.pmis || layers.highways) && (
              <View style={styles.filterOptionsRow}>
                {layers.pmis && (
                  <>
                    <TouchableOpacity 
                      style={styles.filterPill}
                      onPress={() => setShowScoreTypePicker(true)}
                    >
                      <Text style={styles.filterPillLabel}>Score:</Text>
                      <Text style={styles.filterPillValue}>
                        {scoreType === 'condition' ? 'Condition' : 
                         scoreType === 'distress' ? 'Distress' : 
                         scoreType === 'ride' ? 'Ride' : 'Traffic'}
                      </Text>
                      <Ionicons name="chevron-down" size={12} color="#9ca3af" />
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={styles.filterPill}
                      onPress={() => setShowYearPicker(true)}
                    >
                      <Text style={styles.filterPillLabel}>Year:</Text>
                      <Text style={styles.filterPillValue}>{selectedYear}</Text>
                      <Ionicons name="chevron-down" size={12} color="#9ca3af" />
                    </TouchableOpacity>
                  </>
                )}
                {layers.highways && (
                  <TouchableOpacity 
                    style={styles.filterPill}
                    onPress={() => setShowHighwayFilterPicker(true)}
                  >
                    <Text style={styles.filterPillLabel}>Filter:</Text>
                    <Text style={styles.filterPillValue}>
                      {highwayFilter === 'ih' ? 'Interstates' : 
                       highwayFilter === 'ih-us' ? 'IH + US' : 
                       highwayFilter === 'ih-us-sh' ? 'IH + US + SH' : 
                       highwayFilter === 'major' ? 'Major Roads' : 'All'}
                    </Text>
                    <Ionicons name="chevron-down" size={12} color="#9ca3af" />
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Content */}
            <ScrollView 
              style={styles.bottomSheetContent}
              showsVerticalScrollIndicator={false}
              scrollEnabled={sheetSnapPoint !== 'PEEK'}
              contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
            >
              {/* Recents */}
              {recentSearches.length > 0 && (
                <View style={styles.recentsSection}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Recents</Text>
                    <TouchableOpacity onPress={() => setRecentSearches([])}>
                      <Text style={styles.clearText}>Clear</Text>
                    </TouchableOpacity>
                  </View>
                  {recentSearches.map((recent, index) => (
                    <TouchableOpacity 
                      key={`${recent.highway}-${recent.county}-${index}`} 
                      style={styles.recentItem}
                      onPress={() => handleSearchSelect(recent.highway, recent.county)}
                    >
                      <View style={styles.recentIconContainer}>
                        <Ionicons name="time-outline" size={18} color="#9ca3af" />
                      </View>
                      <View style={styles.recentTextContainer}>
                        <Text style={styles.recentHighway}>{recent.highway} {recent.county}</Text>
                        <Text style={styles.recentSubtext}>Highway search</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.3)" />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              
              {/* Empty state when no recents */}
              {recentSearches.length === 0 && (
                <View style={styles.emptyRecentsContainer}>
                  <Ionicons name="search" size={48} color="rgba(255,255,255,0.2)" />
                  <Text style={styles.emptyRecentsText}>No recent searches</Text>
                  <Text style={styles.emptyRecentsSubtext}>Search for a highway above</Text>
                </View>
              )}
            </ScrollView>
              </>
            )}
          </BlurView>
        </View>
      </Animated.View>

      {/* Year Picker Modal */}
      <Modal
        visible={showYearPicker}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowYearPicker(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowYearPicker(false)}
        >
          <View style={[styles.yearPickerContainer, dynamicStyles.yearPickerContainer]}>
            <View style={styles.yearPickerHeader}>
              <Text style={styles.yearPickerTitle}>Select Year</Text>
              <TouchableOpacity onPress={() => setShowYearPicker(false)}>
                <Ionicons name="close" size={24} color="#1f2937" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={YEARS}
              keyExtractor={(item) => item.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={[
                    styles.yearOption,
                    item === selectedYear && styles.yearOptionActive
                  ]}
                  onPress={() => changeYear(item)}
                >
                  <Text style={[
                    styles.yearOptionText,
                    item === selectedYear && styles.yearOptionTextActive
                  ]}>
                    {item}
                  </Text>
                  {item === selectedYear && (
                    <Ionicons name="checkmark" size={20} color="#3b82f6" />
                  )}
                </TouchableOpacity>
              )}
              style={styles.yearList}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Score Type Picker Modal */}
      <Modal
        visible={showScoreTypePicker}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowScoreTypePicker(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowScoreTypePicker(false)}
        >
          <View style={[styles.yearPickerContainer, dynamicStyles.yearPickerContainer]}>
            <View style={styles.yearPickerHeader}>
              <Text style={styles.yearPickerTitle}>Select Score Type</Text>
              <TouchableOpacity onPress={() => setShowScoreTypePicker(false)}>
                <Ionicons name="close" size={24} color="#1f2937" />
              </TouchableOpacity>
            </View>
            {([
              { value: 'condition', label: 'Condition Score' },
              { value: 'distress', label: 'Distress Score' },
              { value: 'ride', label: 'Ride Score' },
              { value: 'aadt', label: 'Traffic (AADT)' },
            ] as const).map((option) => (
              <TouchableOpacity 
                key={option.value}
                style={[
                  styles.yearOption,
                  option.value === scoreType && styles.yearOptionActive
                ]}
                onPress={() => {
                  setScoreType(option.value);
                  setShowScoreTypePicker(false);
                  // Update map renderer with correct thresholds for each type
                  if (webViewRef.current) {
                    const renderers: Record<string, string> = {
                      condition: `
                        var expr = "var s = $feature.TX_CONDITION_SCORE; if (s == null || s < 1) return 'Invalid'; if (s >= 90) return 'Very Good'; if (s >= 70) return 'Good'; if (s >= 50) return 'Fair'; if (s >= 35) return 'Poor'; return 'Very Poor';";
                        window.pmisLayer.renderer = {
                          type: "unique-value",
                          valueExpression: expr,
                          uniqueValueInfos: [
                            { value: "Invalid", symbol: { type: "simple-line", color: [156, 163, 175, 0.7], width: 3 } },
                            { value: "Very Poor", symbol: { type: "simple-line", color: [239, 68, 68, 1], width: 4 } },
                            { value: "Poor", symbol: { type: "simple-line", color: [249, 115, 22, 1], width: 4 } },
                            { value: "Fair", symbol: { type: "simple-line", color: [234, 179, 8, 1], width: 4 } },
                            { value: "Good", symbol: { type: "simple-line", color: [34, 197, 94, 1], width: 4 } },
                            { value: "Very Good", symbol: { type: "simple-line", color: [21, 128, 61, 1], width: 4 } }
                          ]
                        };
                      `,
                      distress: `
                        var expr = "var s = $feature.TX_DISTRESS_SCORE; if (s == null || s < 1) return 'Invalid'; if (s >= 90) return 'Very Good'; if (s >= 80) return 'Good'; if (s >= 70) return 'Fair'; if (s >= 60) return 'Poor'; return 'Very Poor';";
                        window.pmisLayer.renderer = {
                          type: "unique-value",
                          valueExpression: expr,
                          uniqueValueInfos: [
                            { value: "Invalid", symbol: { type: "simple-line", color: [156, 163, 175, 0.7], width: 3 } },
                            { value: "Very Poor", symbol: { type: "simple-line", color: [239, 68, 68, 1], width: 4 } },
                            { value: "Poor", symbol: { type: "simple-line", color: [249, 115, 22, 1], width: 4 } },
                            { value: "Fair", symbol: { type: "simple-line", color: [234, 179, 8, 1], width: 4 } },
                            { value: "Good", symbol: { type: "simple-line", color: [34, 197, 94, 1], width: 4 } },
                            { value: "Very Good", symbol: { type: "simple-line", color: [21, 128, 61, 1], width: 4 } }
                          ]
                        };
                      `,
                      ride: `
                        var expr = "var s = $feature.TX_RIDE_SCORE; if (s == null || s < 0.1) return 'Invalid'; if (s >= 4) return 'Very Good'; if (s >= 3) return 'Good'; if (s >= 2) return 'Fair'; if (s >= 1) return 'Poor'; return 'Very Poor';";
                        window.pmisLayer.renderer = {
                          type: "unique-value",
                          valueExpression: expr,
                          uniqueValueInfos: [
                            { value: "Invalid", symbol: { type: "simple-line", color: [156, 163, 175, 0.7], width: 3 } },
                            { value: "Very Poor", symbol: { type: "simple-line", color: [239, 68, 68, 1], width: 4 } },
                            { value: "Poor", symbol: { type: "simple-line", color: [249, 115, 22, 1], width: 4 } },
                            { value: "Fair", symbol: { type: "simple-line", color: [234, 179, 8, 1], width: 4 } },
                            { value: "Good", symbol: { type: "simple-line", color: [34, 197, 94, 1], width: 4 } },
                            { value: "Very Good", symbol: { type: "simple-line", color: [21, 128, 61, 1], width: 4 } }
                          ]
                        };
                      `,
                      aadt: `
                        var expr = "var s = $feature.TX_AADT_CURRENT; if (s == null) return 'Invalid'; if (s > 50000) return 'Very High'; if (s > 27000) return 'High'; if (s > 13380) return 'Medium'; if (s > 6420) return 'Low'; return 'Very Low';";
                        window.pmisLayer.renderer = {
                          type: "unique-value",
                          valueExpression: expr,
                          uniqueValueInfos: [
                            { value: "Invalid", symbol: { type: "simple-line", color: [156, 163, 175, 0.7], width: 3 } },
                            { value: "Very Low", symbol: { type: "simple-line", color: [198, 219, 239, 1], width: 4 } },
                            { value: "Low", symbol: { type: "simple-line", color: [107, 174, 214, 1], width: 4 } },
                            { value: "Medium", symbol: { type: "simple-line", color: [33, 113, 181, 1], width: 4 } },
                            { value: "High", symbol: { type: "simple-line", color: [8, 81, 156, 1], width: 4 } },
                            { value: "Very High", symbol: { type: "simple-line", color: [8, 48, 107, 1], width: 4 } }
                          ]
                        };
                      `
                    };
                    const rendererJS = renderers[option.value] || renderers.condition;
                    webViewRef.current.injectJavaScript(`
                      (function() {
                        if (window.pmisLayer) {
                          ${rendererJS}
                        }
                      })();
                      true;
                    `);
                  }
                }}
              >
                <Text style={[
                  styles.yearOptionText,
                  option.value === scoreType && styles.yearOptionTextActive
                ]}>
                  {option.label}
                </Text>
                {option.value === scoreType && (
                  <Ionicons name="checkmark" size={20} color="#3b82f6" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Highway Filter Picker Modal */}
      <Modal
        visible={showHighwayFilterPicker}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowHighwayFilterPicker(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowHighwayFilterPicker(false)}
        >
          <View style={[styles.yearPickerContainer, dynamicStyles.yearPickerContainer]}>
            <View style={styles.yearPickerHeader}>
              <Text style={styles.yearPickerTitle}>Highway Filter</Text>
              <TouchableOpacity onPress={() => setShowHighwayFilterPicker(false)}>
                <Ionicons name="close" size={24} color="#1f2937" />
              </TouchableOpacity>
            </View>
            {([
              { value: 'ih', label: 'Interstates' },
              { value: 'ih-us', label: 'IH + US' },
              { value: 'ih-us-sh', label: 'IH + US + SH' },
              { value: 'major', label: 'Major Roads' },
              { value: 'all', label: 'All Highways' },
            ] as const).map((option) => (
              <TouchableOpacity 
                key={option.value}
                style={[
                  styles.yearOption,
                  option.value === highwayFilter && styles.yearOptionActive
                ]}
                onPress={() => {
                  setHighwayFilter(option.value);
                  setShowHighwayFilterPicker(false);
                  // Update highway layer filter
                  if (webViewRef.current) {
                    let filterExpr = '1=1'; // All
                    if (option.value === 'ih') filterExpr = "SUBSTRING(RTE_NM,1,2)='IH'";
                    else if (option.value === 'ih-us') filterExpr = "(SUBSTRING(RTE_NM,1,2)='IH' OR SUBSTRING(RTE_NM,1,2)='US')";
                    else if (option.value === 'ih-us-sh') filterExpr = "(SUBSTRING(RTE_NM,1,2)='IH' OR SUBSTRING(RTE_NM,1,2)='US' OR SUBSTRING(RTE_NM,1,2)='SH')";
                    else if (option.value === 'major') filterExpr = "(SUBSTRING(RTE_NM,1,2)='IH' OR SUBSTRING(RTE_NM,1,2)='US' OR SUBSTRING(RTE_NM,1,2)='SH' OR SUBSTRING(RTE_NM,1,2)='SL')";
                    
                    webViewRef.current.injectJavaScript(`
                      (function() {
                        if (window.highwayLayer) {
                          window.highwayLayer.definitionExpression = "${filterExpr}";
                        }
                      })();
                      true;
                    `);
                  }
                }}
              >
                <Text style={[
                  styles.yearOptionText,
                  option.value === highwayFilter && styles.yearOptionTextActive
                ]}>
                  {option.label}
                </Text>
                {option.value === highwayFilter && (
                  <Ionicons name="checkmark" size={20} color="#3b82f6" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Navigation Menu Modal */}
      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMenu(false)}
      >
        <TouchableOpacity
          style={styles.menuOverlay}
          activeOpacity={1}
          onPress={() => setShowMenu(false)}
        >
          <View style={[styles.menuContainer, { paddingTop: insets.top + 10, backgroundColor: theme.menuBg }]}>
            <View style={styles.menuHeader}>
              <Image 
                source={require('@/assets/rpdb-logo.png')} 
                style={styles.menuLogoImage}
                resizeMode="contain"
              />
              <Text style={[styles.menuTitle, { color: theme.text }]}>RPDB v3.7</Text>
              <TouchableOpacity onPress={() => setShowMenu(false)} style={styles.menuCloseButton}>
                <Ionicons name="close" size={24} color={theme.text} />
              </TouchableOpacity>
            </View>
            
            <View style={[styles.menuDivider, { backgroundColor: theme.divider }]} />
            
            <TouchableOpacity 
              style={styles.menuItem} 
              onPress={() => { setShowMenu(false); }}
            >
              <Ionicons name="home" size={22} color={theme.text} />
              <Text style={[styles.menuItemText, { color: theme.text }]}>Home</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.menuItem} 
              onPress={() => { setShowMenu(false); router.push('/(drawer)/general'); }}
            >
              <Ionicons name="bar-chart" size={22} color={theme.text} />
              <Text style={[styles.menuItemText, { color: theme.text }]}>General</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.menuItem} 
              onPress={() => { setShowMenu(false); router.push('/level1'); }}
            >
              <Ionicons name="layers" size={22} color={theme.text} />
              <Text style={[styles.menuItemText, { color: theme.text }]}>Level 1 Sections</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.menuItem} 
              onPress={() => { setShowMenu(false); router.push('/special'); }}
            >
              <Ionicons name="star" size={22} color={theme.text} />
              <Text style={[styles.menuItemText, { color: theme.text }]}>Special Sections</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.menuItem} 
              onPress={() => { setShowMenu(false); router.push('/experimental'); }}
            >
              <Ionicons name="flask" size={22} color={theme.text} />
              <Text style={[styles.menuItemText, { color: theme.text }]}>Experimental</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.menuItem} 
              onPress={() => { setShowMenu(false); router.push('/forensic'); }}
            >
              <Ionicons name="search" size={22} color={theme.text} />
              <Text style={[styles.menuItemText, { color: theme.text }]}>Forensic Evaluations</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.menuItem} 
              onPress={() => { setShowMenu(false); router.push('/txdot'); }}
            >
              <Ionicons name="document-text" size={22} color={theme.text} />
              <Text style={[styles.menuItemText, { color: theme.text }]}>TxDOT Documents</Text>
            </TouchableOpacity>
            
            <View style={[styles.menuDivider, { backgroundColor: theme.divider }]} />
            
            <TouchableOpacity 
              style={styles.menuItem} 
              onPress={() => { setShowMenu(false); router.push('/settings'); }}
            >
              <Ionicons name="settings" size={22} color={theme.text} />
              <Text style={[styles.menuItemText, { color: theme.text }]}>Settings</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Weather Modal */}
      <Modal
        visible={showWeatherModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowWeatherModal(false)}
      >
        <TouchableOpacity
          style={styles.weatherModalOverlay}
          activeOpacity={1}
          onPress={() => setShowWeatherModal(false)}
        >
          <View style={styles.weatherModalContent}>
            <View style={styles.weatherModalHeader}>
              <MaterialCommunityIcons 
                name={weather?.isDay ? 
                  (weather?.icon === 'sunny' ? 'white-balance-sunny' : 
                   weather?.icon === 'partly-sunny' ? 'weather-partly-cloudy' :
                   weather?.icon === 'cloud' ? 'weather-cloudy' :
                   weather?.icon === 'rainy' ? 'weather-rainy' :
                   weather?.icon === 'snow' ? 'weather-snowy' :
                   weather?.icon === 'thunderstorm' ? 'weather-lightning' : 'weather-cloudy')
                  : 
                  (weather?.icon === 'moon' ? 'moon-waning-crescent' : 
                   weather?.icon === 'cloudy-night' ? 'weather-night-partly-cloudy' :
                   weather?.icon === 'cloud' ? 'weather-cloudy' :
                   weather?.icon === 'rainy' ? 'weather-rainy' :
                   weather?.icon === 'snow' ? 'weather-snowy' :
                   weather?.icon === 'thunderstorm' ? 'weather-lightning' : 'moon-waning-crescent')
                }
                size={48} 
                color={weather?.isDay ? '#FFD700' : '#F4D03F'}
              />
              <View style={styles.weatherModalInfo}>
                <Text style={styles.weatherModalTemp}>{weather?.temp}°F</Text>
                <Text style={styles.weatherModalCondition}>{weather?.condition}</Text>
              </View>
            </View>
            <Text style={styles.weatherModalLocation}>{weather?.location || 'Lubbock'}, TX</Text>
            <Text style={styles.weatherModalNote}>Weather data from Open-Meteo</Text>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Floating Chat Button */}
      {!showChatBot && !isSearchFocused && (
        <TouchableOpacity
          style={[styles.chatButton, { bottom: SNAP_POINTS.PEEK + 50 }]}
          onPress={() => setShowChatBot(true)}
        >
          <MaterialCommunityIcons name="robot" size={26} color="#fff" />
        </TouchableOpacity>
      )}

      {/* Browse Districts/Counties Modal */}
      <Modal
        visible={showBrowseModal !== null}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowBrowseModal(null)}
      >
        <View style={styles.browseModalContainer}>
          <TouchableOpacity 
            style={styles.browseModalOverlay} 
            onPress={() => setShowBrowseModal(null)}
          />
          <View style={[styles.browseModalContent, dynamicStyles.browseModalContent, { paddingBottom: insets.bottom + 20 }]}>
            <BlurView intensity={95} tint="dark" style={styles.browseModalBlur}>
              {/* Header */}
              <View style={styles.browseModalHeader}>
                <Text style={styles.browseModalTitle}>
                  {showBrowseModal === 'districts' ? 'TxDOT Districts' : 'Texas Counties'}
                </Text>
                <TouchableOpacity 
                  style={styles.browseModalClose}
                  onPress={() => setShowBrowseModal(null)}
                >
                  <Ionicons name="close" size={24} color="#9ca3af" />
                </TouchableOpacity>
              </View>
              
              {/* List */}
              <ScrollView 
                style={styles.browseModalList}
                showsVerticalScrollIndicator={false}
              >
                {showBrowseModal === 'districts' ? (
                  TXDOT_DISTRICTS.map((district, index) => (
                    <TouchableOpacity
                      key={district.name}
                      style={styles.browseModalItem}
                      onPress={() => handleSelectDistrict(district)}
                    >
                      <View style={[styles.browseModalIcon, { backgroundColor: '#3b82f6' }]}>
                        <Ionicons name="business" size={18} color="#fff" />
                      </View>
                      <View style={styles.browseModalItemText}>
                        <Text style={styles.browseModalItemTitle}>{district.name}</Text>
                        <Text style={styles.browseModalItemSubtitle}>TxDOT District</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={20} color="#6b7280" />
                    </TouchableOpacity>
                  ))
                ) : (
                  Object.keys(COUNTY_COORDINATES).sort().map((county) => (
                    <TouchableOpacity
                      key={county}
                      style={styles.browseModalItem}
                      onPress={() => handleSelectCounty(county)}
                    >
                      <View style={[styles.browseModalIcon, { backgroundColor: '#8b5cf6' }]}>
                        <Ionicons name="map" size={18} color="#fff" />
                      </View>
                      <View style={styles.browseModalItemText}>
                        <Text style={styles.browseModalItemTitle}>
                          {county.charAt(0).toUpperCase() + county.slice(1)}
                        </Text>
                        <Text style={styles.browseModalItemSubtitle}>County</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={20} color="#6b7280" />
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>
            </BlurView>
          </View>
        </View>
      </Modal>

      {/* ChatBot Modal */}
      <ChatBot
        visible={showChatBot}
        onClose={() => setShowChatBot(false)}
        onAction={handleChatBotAction}
        currentYear={selectedYear}
      />
    </View>
  );
}

