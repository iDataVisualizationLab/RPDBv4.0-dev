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

  // Get coordinates from row
  const getCoordinates = useCallback((): { lat: number; lng: number } | null => {
    if (!row) return null;
    
    if (row.x && row.y) {
      const lat = Number(row.y);
      const lng = Number(row.x);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
      }
    }
    
    const gps = parseGPS(row['GPS (Start)']) || parseGPS(row['GPS (End)']);
    if (gps) {
      return { lat: gps.lat, lng: gps.lon };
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

  return (
    <div className={className ?? "bg-white"}>
      {/* Street View Container */}
      <div className="relative">
        {/* Main panorama view */}
        <div 
          ref={containerRef} 
          className="w-full bg-gray-900 rounded-lg overflow-hidden"
          style={{ height: '280px' }}
        />

        {/* Loading overlay */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900 rounded-lg">
            <div className="text-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-white mx-auto mb-3"></div>
              <p className="text-white text-sm">Loading Street View...</p>
            </div>
          </div>
        )}

        {/* Error overlay */}
        {error && !isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-800 rounded-lg">
            <div className="text-center px-4">
              <p className="text-gray-300 text-sm">{error}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ViewOnGoogleMap;