import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_PREFIX = 'pmis_geojson_';
const CACHE_METADATA_KEY = 'pmis_cache_metadata';
const MAX_CACHE_SIZE_MB = 100; // Maximum cache size in MB
const MAX_CACHED_YEARS = 5; // Keep only the most recent years cached

interface CacheMetadata {
  [year: number]: {
    cachedAt: number;
    size: number;
    url: string;
  };
}

/**
 * PMIS GeoJSON Cache Service
 * Caches GeoJSON files for offline viewing
 */
const API_BASE = 'https://txrpdb-backend.azurewebsites.net';

export class PMISCacheService {
  /**
   * Get the URL for a specific year's GeoJSON from the live backend.
   * resource_id=1 has anonymous view permission for PMIS data.
   */
  static getGeoJSONUrl(year: number): string {
    return `${API_BASE}/db/pmis/pmis_geojson_by_year?year=${year}&resource_id=1`;
  }

  /**
   * Check if a year's data is cached
   */
  static async isCached(year: number): Promise<boolean> {
    try {
      const key = `${CACHE_PREFIX}${year}`;
      const data = await AsyncStorage.getItem(key);
      return data !== null;
    } catch (error) {
      console.error('Error checking cache:', error);
      return false;
    }
  }

  /**
   * Get cache metadata
   */
  static async getCacheMetadata(): Promise<CacheMetadata> {
    try {
      const data = await AsyncStorage.getItem(CACHE_METADATA_KEY);
      return data ? JSON.parse(data) : {};
    } catch (error) {
      console.error('Error getting cache metadata:', error);
      return {};
    }
  }

  /**
   * Save cache metadata
   */
  private static async saveCacheMetadata(metadata: CacheMetadata): Promise<void> {
    try {
      await AsyncStorage.setItem(CACHE_METADATA_KEY, JSON.stringify(metadata));
    } catch (error) {
      console.error('Error saving cache metadata:', error);
    }
  }

  /**
   * Get cached GeoJSON data
   */
  static async getCachedData(year: number): Promise<any | null> {
    try {
      const key = `${CACHE_PREFIX}${year}`;
      const data = await AsyncStorage.getItem(key);
      if (data) {
        return JSON.parse(data);
      }
      return null;
    } catch (error) {
      console.error('Error getting cached data:', error);
      return null;
    }
  }

  /**
   * Download and cache GeoJSON for a year
   */
  static async cacheYear(
    year: number,
    onProgress?: (progress: number) => void
  ): Promise<boolean> {
    try {
      const url = this.getGeoJSONUrl(year);
      onProgress?.(0);

      // Fetch the GeoJSON
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      onProgress?.(0.3);

      const data = await response.json();
      const dataString = JSON.stringify(data);
      const size = new Blob([dataString]).size;

      onProgress?.(0.6);

      // Ensure we have space
      await this.ensureCacheSpace(size);

      onProgress?.(0.8);

      // Save to cache
      const key = `${CACHE_PREFIX}${year}`;
      await AsyncStorage.setItem(key, dataString);

      // Update metadata
      const metadata = await this.getCacheMetadata();
      metadata[year] = {
        cachedAt: Date.now(),
        size,
        url,
      };
      await this.saveCacheMetadata(metadata);

      onProgress?.(1);

      console.log(`Cached PMIS data for ${year} (${(size / 1024 / 1024).toFixed(2)} MB)`);
      return true;
    } catch (error) {
      console.error(`Error caching year ${year}:`, error);
      return false;
    }
  }

  /**
   * Ensure we have enough space for new cache
   */
  private static async ensureCacheSpace(newDataSize: number): Promise<void> {
    const metadata = await this.getCacheMetadata();
    const years = Object.keys(metadata).map(Number).sort((a, b) => b - a);

    // Calculate current cache size
    let totalSize = Object.values(metadata).reduce((sum, m) => sum + m.size, 0);
    totalSize += newDataSize;

    const maxSizeBytes = MAX_CACHE_SIZE_MB * 1024 * 1024;

    // Remove oldest years if we exceed limits
    while ((totalSize > maxSizeBytes || years.length >= MAX_CACHED_YEARS) && years.length > 0) {
      const oldestYear = years.pop()!;
      const key = `${CACHE_PREFIX}${oldestYear}`;
      
      try {
        await AsyncStorage.removeItem(key);
        totalSize -= metadata[oldestYear].size;
        delete metadata[oldestYear];
        console.log(`Removed cached data for ${oldestYear}`);
      } catch (e) {
        console.error(`Error removing cache for ${oldestYear}:`, e);
      }
    }

    await this.saveCacheMetadata(metadata);
  }

  /**
   * Clear all cached data
   */
  static async clearCache(): Promise<void> {
    try {
      const metadata = await this.getCacheMetadata();
      const years = Object.keys(metadata).map(Number);

      for (const year of years) {
        const key = `${CACHE_PREFIX}${year}`;
        await AsyncStorage.removeItem(key);
      }

      await AsyncStorage.removeItem(CACHE_METADATA_KEY);
      console.log('Cache cleared');
    } catch (error) {
      console.error('Error clearing cache:', error);
    }
  }

  /**
   * Get cache statistics
   */
  static async getCacheStats(): Promise<{
    totalSize: number;
    cachedYears: number[];
    lastUpdated: number | null;
  }> {
    try {
      const metadata = await this.getCacheMetadata();
      const years = Object.keys(metadata).map(Number).sort((a, b) => b - a);
      const totalSize = Object.values(metadata).reduce((sum, m) => sum + m.size, 0);
      const lastUpdated = years.length > 0
        ? Math.max(...Object.values(metadata).map(m => m.cachedAt))
        : null;

      return {
        totalSize,
        cachedYears: years,
        lastUpdated,
      };
    } catch (error) {
      console.error('Error getting cache stats:', error);
      return { totalSize: 0, cachedYears: [], lastUpdated: null };
    }
  }

  /**
   * Get GeoJSON data (from cache if available, otherwise fetch)
   */
  static async getGeoJSON(
    year: number,
    preferCache: boolean = true
  ): Promise<{ data: any; fromCache: boolean } | null> {
    try {
      // Try cache first
      if (preferCache) {
        const cached = await this.getCachedData(year);
        if (cached) {
          return { data: cached, fromCache: true };
        }
      }

      // Fetch from network
      const url = this.getGeoJSONUrl(year);
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return { data, fromCache: false };
    } catch (error) {
      console.error(`Error getting GeoJSON for ${year}:`, error);

      // Fallback to cache if network fails
      const cached = await this.getCachedData(year);
      if (cached) {
        return { data: cached, fromCache: true };
      }

      return null;
    }
  }
}

export default PMISCacheService;
