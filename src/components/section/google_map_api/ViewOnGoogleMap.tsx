"use client";
import React, { useEffect, useRef, useState, useCallback } from "react";

interface Props {
  row: any;
  className?: string;
  apiKey?: string;
}

const parseGPS = (val: unknown): { lat: number; lon: number } | null => {
  if (val == null) return null;
  if (typeof val === 'string') {
    const parts = val.split(/[,\s]+/).map(s => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const lat = Number(parts[0]);
      const lon = Number(parts[1]);
      if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon };
    }
  } else if (Array.isArray(val) && val.length >= 2) {
    const lat = Number(val[0]);
    const lon = Number(val[1]);
    if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon };
  }
  return null;
};

const ViewOnGoogleMap: React.FC<Props> = ({ row, className, apiKey: apiKeyProp }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panoramaRef = useRef<any>(null);

  const resolvedApiKey = apiKeyProp ?? (process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY);

  // Extract lat/lng from a GeoJSON coordinates array [lon, lat] or [[lon,lat],...] or [[[lon,lat],...],...]
  const extractFromGeoJSON = (geom: any): { lat: number; lng: number } | null => {
    if (!geom || !geom.coordinates) return null;
    let coords = geom.coordinates;
    // Unwrap nested arrays for LineString, Polygon, etc.
    while (Array.isArray(coords[0])) coords = coords[0];
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    return null;
  };

  // Extract lat/lng from a WKT string e.g. "POINT(-97.5 30.2)" or "LINESTRING(-97.5 30.2, ...)"
  const extractFromWKT = (wkt: string): { lat: number; lng: number } | null => {
    const nums = wkt.match(/-?\d+(\.\d+)?/g);
    if (nums && nums.length >= 2) {
      const lng = Number(nums[0]);
      const lat = Number(nums[1]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    }
    return null;
  };

  // Get coordinates from row
  const getCoordinates = useCallback((): { lat: number; lng: number } | null => {
    if (!row) return null;

    // 1. GeoJSON shape (geoShape field from SectionData)
    if (row.geoShape) {
      const c = extractFromGeoJSON(row.geoShape);
      if (c) return c;
    }

    // 2. WKT string (GeoWKT field from SectionDataDetail)
    if (row.GeoWKT && typeof row.GeoWKT === 'string') {
      const c = extractFromWKT(row.GeoWKT);
      if (c) return c;
    }

    // 3. GPS string fields — try both API naming conventions
    const gps =
      parseGPS(row['GPS_Start']) ||
      parseGPS(row['GPS_End']) ||
      parseGPS(row['GPS (Start)']) ||
      parseGPS(row['GPS (End)']) ||
      parseGPS(row.gpsStart) ||
      parseGPS(row.gpsEnd);
    if (gps) return { lat: gps.lat, lng: gps.lon };

    // 4. Explicit x/y fields
    if (row.x != null && row.y != null) {
      const lat = Number(row.y);
      const lng = Number(row.x);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    }

    return null;
  }, [row]);

  // Load Google Maps API
  const loadGoogleMaps = useCallback(async (): Promise<any> => {
    if ((window as any).google?.maps) {
      return (window as any).google;
    }

    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-google-maps]');
      if (existing) {
        const checkLoaded = setInterval(() => {
          if ((window as any).google?.maps) {
            clearInterval(checkLoaded);
            resolve((window as any).google);
          }
        }, 100);
        setTimeout(() => {
          clearInterval(checkLoaded);
          reject(new Error('Google Maps load timeout'));
        }, 10000);
        return;
      }

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(resolvedApiKey || '')}`;
      script.async = true;
      script.defer = true;
      script.setAttribute('data-google-maps', '1');
      script.onload = () => resolve((window as any).google);
      script.onerror = () => reject(new Error('Failed to load Google Maps'));
      document.head.appendChild(script);
    });
  }, [resolvedApiKey]);

  // Initialize Street View
  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      if (!resolvedApiKey) {
        setError('Google Maps API key is required');
        setIsLoading(false);
        return;
      }

      const coords = getCoordinates();
      if (!coords) {
        setError('No valid coordinates available');
        setIsLoading(false);
        return;
      }

      try {
        const google = await loadGoogleMaps();
        if (!isMounted) return;

        // Initialize panorama viewer with position
        if (containerRef.current) {
          panoramaRef.current = new google.maps.StreetViewPanorama(containerRef.current, {
            position: coords,
            pov: { heading: 0, pitch: 0 },
            zoom: 1,
            addressControl: true,
            addressControlOptions: {
              position: google.maps.ControlPosition.TOP_LEFT,
            },
            showRoadLabels: true,
            zoomControl: true,
            zoomControlOptions: {
              position: google.maps.ControlPosition.RIGHT_CENTER,
            },
            panControl: false,
            fullscreenControl: true,
            fullscreenControlOptions: {
              position: google.maps.ControlPosition.TOP_RIGHT,
            },
            motionTracking: false,
            motionTrackingControl: false,
          });

          // Check if Street View is available at this location
          const service = new google.maps.StreetViewService();
          service.getPanorama(
            {
              location: coords,
              radius: 50,
              source: google.maps.StreetViewSource.OUTDOOR,
            },
            (data: any, status: string) => {
              if (status !== google.maps.StreetViewStatus.OK) {
                setError('No Street View imagery available for this location');
              }
              setIsLoading(false);
            }
          );
        } else {
          setIsLoading(false);
        }
      } catch (err) {
        if (!isMounted) return;
        console.error('Street View init error:', err);
        setError('Failed to load Street View');
        setIsLoading(false);
      }
    };

    init();

    return () => {
      isMounted = false;
      if (panoramaRef.current) {
        try {
          panoramaRef.current.setVisible(false);
        } catch {}
        panoramaRef.current = null;
      }
    };
  }, [resolvedApiKey, getCoordinates, loadGoogleMaps]);

  const coords = getCoordinates();
  const googleMapsUrl = coords
    ? `https://www.google.com/maps?q=&layer=c&cbll=${coords.lat},${coords.lng}&cbp=11,0,0,0,0`
    : 'https://www.google.com/maps';

  // True when Street View loaded the API but has no imagery or coordinates
  const streetViewUnavailable = !isLoading && !!error;
  // True when the API key is simply missing/disabled
  const apiDisabled = !resolvedApiKey || error === 'Google Maps API key is required';

  return (
    <div className={className ?? "bg-white"}>
      {/* Street View Container */}
      <div className="relative">
        {/* Main panorama view — hidden when API disabled so we don't show a blank black box */}
        <div
          ref={containerRef}
          className="w-full bg-gray-900 rounded-lg overflow-hidden"
          style={{ height: apiDisabled ? '0px' : '280px' }}
        />

        {/* Loading overlay */}
        {isLoading && !apiDisabled && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900 rounded-lg">
            <div className="text-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-white mx-auto mb-3"></div>
              <p className="text-white text-sm">Loading Street View...</p>
            </div>
          </div>
        )}

        {/* Error overlay (API loaded but no imagery) */}
        {streetViewUnavailable && !apiDisabled && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-800 rounded-lg">
            <div className="text-center px-4">
              <p className="text-gray-400 text-sm">{error}</p>
              <p className="text-gray-500 text-xs mt-1">Use the buttons below to view this location.</p>
            </div>
          </div>
        )}
      </div>

      {/* Fallback card when API key is disabled / missing */}
      {apiDisabled && (
        <div className="flex items-center gap-3 bg-gray-100 border border-gray-200 rounded-lg px-4 py-3 mt-1">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
          </svg>
          <div>
            <p className="text-sm font-medium text-gray-700">Street View unavailable</p>
            <p className="text-xs text-gray-500">Use the buttons below to view this location on a map.</p>
          </div>
        </div>
      )}

      {/* Single blue button: always opens Google Maps at Street View coordinates */}
      <a
        href={googleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition mt-2"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
        </svg>
        View on Map
      </a>
    </div>
  );
};

export default ViewOnGoogleMap;