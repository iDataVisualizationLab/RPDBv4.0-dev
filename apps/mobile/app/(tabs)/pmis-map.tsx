import { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Alert,
  Platform,
} from 'react-native';

// Components
import PMISMapComponent from '@/components/dom/PMISMapComponent';
import PMISLegend, { HighwayStats } from '@/components/PMISLegend';
import HighwaySearchBar from '@/components/HighwaySearchBar';
import YearPicker from '@/components/YearPicker';
import PMISCacheService from '@/services/PMISCacheService';

const API_BASE = 'https://txrpdb-backend.azurewebsites.net';
// Fallback range while the API call is in flight
const FALLBACK_YEARS = Array.from({ length: 2022 - 1996 + 1 }, (_, i) => 2022 - i);

type MapMessage = {
  type: 'mapLoaded' | 'featureSelected' | 'searchResult' | 'layerToggled' | 'yearChanged' | 'error';
  payload?: any;
};

export default function PMISMapScreen() {
  // State
  const [selectedYear, setSelectedYear] = useState(2022);
  const [availableYears, setAvailableYears] = useState<number[]>(FALLBACK_YEARS);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [currentHighway, setCurrentHighway] = useState<string | undefined>();
  const [highwayStats, setHighwayStats] = useState<HighwayStats | undefined>();
  const [isOffline, setIsOffline] = useState(false);

  // Refs for communication with DOM component
  const mapFunctionsRef = useRef<{
    search: (term: string) => void;
    changeYear: (year: number) => void;
    toggleLayer: (layer: string, visible: boolean) => void;
    filterByCategory: (category: string | null) => void;
  } | null>(null);

  // Check cache status on mount + fetch available years from API
  useEffect(() => {
    checkCacheStatus();
    fetch(`${API_BASE}/db/pmis/years?resource_id=1`)
      .then(res => res.ok ? res.json() : null)
      .then(json => {
        const years: number[] = json?.data ?? json;
        if (Array.isArray(years) && years.length > 0) {
          setAvailableYears(years.sort((a, b) => b - a));
          setSelectedYear(years[0]);
        }
      })
      .catch(() => { /* keep fallback years */ });
  }, []);

  const checkCacheStatus = async () => {
    const stats = await PMISCacheService.getCacheStats();
    console.log('Cache stats:', stats);
  };

  // Handle messages from DOM map component
  const handleMapMessage = useCallback((message: MapMessage) => {
    console.log('Map message:', message);

    switch (message.type) {
      case 'mapLoaded':
        setIsMapLoaded(true);
        // Store function references after map loads
        if (typeof window !== 'undefined') {
          mapFunctionsRef.current = {
            search: (window as any).__searchHighway,
            changeYear: (window as any).__changeYear,
            toggleLayer: (window as any).__toggleLayer,
            filterByCategory: (window as any).__filterByCategory,
          };
        }
        break;

      case 'searchResult':
        setIsSearching(false);
        if (message.payload?.found) {
          setCurrentHighway(message.payload.term);
          setHighwayStats(message.payload.stats);
        } else {
          Alert.alert(
            'Not Found',
            `No highway found matching "${message.payload?.term}"`,
            [{ text: 'OK' }]
          );
          setCurrentHighway(undefined);
          setHighwayStats(undefined);
        }
        break;

      case 'yearChanged':
        console.log('Year changed to:', message.payload?.year);
        break;

      case 'featureSelected':
        console.log('Feature selected:', message.payload);
        break;

      case 'error':
        Alert.alert('Error', message.payload || 'An error occurred');
        setIsSearching(false);
        break;
    }
  }, []);

  // Search handler
  const handleSearch = useCallback((term: string) => {
    setIsSearching(true);
    setSelectedCategory(null);
    
    // Call search function on DOM component
    if (mapFunctionsRef.current?.search) {
      mapFunctionsRef.current.search(term);
    } else {
      // Fallback: post message to window
      window.postMessage(JSON.stringify({ type: 'search', payload: term }), '*');
    }
  }, []);

  // Clear search
  const handleClearSearch = useCallback(() => {
    setCurrentHighway(undefined);
    setHighwayStats(undefined);
    setSelectedCategory(null);
    
    // Clear highlights
    if (mapFunctionsRef.current?.filterByCategory) {
      mapFunctionsRef.current.filterByCategory(null);
    }
  }, []);

  // Year change handler
  const handleYearChange = useCallback((year: number) => {
    setSelectedYear(year);
    setCurrentHighway(undefined);
    setHighwayStats(undefined);
    setSelectedCategory(null);

    if (mapFunctionsRef.current?.changeYear) {
      mapFunctionsRef.current.changeYear(year);
    } else {
      window.postMessage(JSON.stringify({ type: 'changeYear', payload: year }), '*');
    }
  }, []);

  // Category filter handler
  const handleCategorySelect = useCallback((category: string | null) => {
    setSelectedCategory(category);
    
    if (mapFunctionsRef.current?.filterByCategory) {
      mapFunctionsRef.current.filterByCategory(category);
    } else {
      window.postMessage(JSON.stringify({ type: 'filterByCategory', payload: category }), '*');
    }
  }, []);

  // Cache current year for offline use
  const handleCacheYear = useCallback(async () => {
    Alert.alert(
      'Download for Offline',
      `Download ${selectedYear} data for offline viewing? This may use significant data.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Download',
          onPress: async () => {
            const success = await PMISCacheService.cacheYear(selectedYear, (progress) => {
              console.log(`Download progress: ${(progress * 100).toFixed(0)}%`);
            });

            if (success) {
              Alert.alert('Success', `${selectedYear} data cached for offline use`);
            } else {
              Alert.alert('Error', 'Failed to download data');
            }
          },
        },
      ]
    );
  }, [selectedYear]);

  return (
    <View style={styles.container}>
      {/* Map Component (DOM) */}
      <View style={styles.mapWrapper}>
        <PMISMapComponent
          dom={{ scrollEnabled: false }}
          selectedYear={selectedYear}
          onMessage={handleMapMessage}
        />
      </View>

      {/* Search Bar */}
      <HighwaySearchBar
        onSearch={handleSearch}
        onClear={handleClearSearch}
        isLoading={isSearching}
      />

      {/* Legend Toggle Button */}
      {!showLegend && (
        <TouchableOpacity
          style={styles.legendToggle}
          onPress={() => setShowLegend(true)}
        >
          <Text style={styles.legendToggleText}>☰</Text>
        </TouchableOpacity>
      )}

      {/* Legend Panel */}
      <PMISLegend
        visible={showLegend}
        highway={currentHighway}
        stats={highwayStats}
        selectedCategory={selectedCategory}
        onCategorySelect={handleCategorySelect}
        onClose={() => setShowLegend(false)}
      />

      {/* Year Picker */}
      <YearPicker
        selectedYear={selectedYear}
        years={availableYears}
        onYearChange={handleYearChange}
        disabled={!isMapLoaded || isSearching}
      />

      {/* Cache/Offline Button */}
      <TouchableOpacity
        style={styles.cacheButton}
        onPress={handleCacheYear}
      >
        <Text style={styles.cacheButtonText}>📥</Text>
      </TouchableOpacity>

      {/* Loading Overlay (before map loads) */}
      {!isMapLoaded && (
        <View style={styles.loadingOverlay}>
          <View style={styles.spinner} />
          <Text style={styles.loadingText}>Loading PMIS Map...</Text>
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
  mapWrapper: {
    flex: 1,
  },
  legendToggle: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 40,
    height: 40,
    backgroundColor: 'white',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  legendToggleText: {
    fontSize: 20,
    color: '#374151',
  },
  cacheButton: {
    position: 'absolute',
    bottom: 20,
    right: 10,
    width: 44,
    height: 44,
    backgroundColor: 'white',
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  cacheButtonText: {
    fontSize: 20,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  spinner: {
    width: 48,
    height: 48,
    borderWidth: 4,
    borderColor: '#e5e7eb',
    borderTopColor: '#2563eb',
    borderRadius: 24,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6b7280',
  },
});
