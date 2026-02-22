'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useGlobalLoading } from '@/context/GlobalLoadingContext';
import HighwayScene3D from '@/components/map-arcgis/HighwayScene3D';
import HelpButton from '@/components/HelpButton';

const Scene3DPage = () => {
  const { setLoading } = useGlobalLoading();
  const [isLoaded, setIsLoaded] = useState(false);

  // Loading pattern consistent with other pages
  useEffect(() => {
    setLoading(true);

    const timer = setTimeout(() => {
      setIsLoaded(true);
      setLoading(false);
    }, 1000);

    return () => {
      clearTimeout(timer);
      setLoading(false);
    };
  }, [setLoading]);

  const helpContent = (
    <div>
      <h3>3D Highway Map - Navigation Help</h3>
      <ul>
        <li><strong>Rotate:</strong> Click and drag the map</li>
        <li><strong>Tilt:</strong> Right-click and drag, or use Ctrl + drag</li>
        <li><strong>Zoom:</strong> Use the scroll wheel or the zoom buttons</li>
        <li><strong>Pan:</strong> Hold Shift and drag, or use arrow keys</li>
      </ul>

      <h3>Understanding the 3D Visualization</h3>
      <ul>
        <li><strong>Year Stacking:</strong> Highway data is stacked vertically with clear separation</li>
        <li><strong>Base Year:</strong> Segments from 1996 appear at ground level (z=0)</li>
        <li><strong>Height:</strong> Each year adds 10m elevation for compact vertical spacing</li>
        <li><strong>Color Coding:</strong> Segments are colored by condition score (red=poor, green=good)</li>
      </ul>

      <h3>Year Range Controls</h3>
      <ul>
        <li><strong>Memory Management:</strong> Only a subset of years is loaded at once to prevent crashes</li>
        <li><strong>Recent (5yr):</strong> Shows 2018-2022 data (recommended for performance)</li>
        <li><strong>Decade (11yr):</strong> Shows 2012-2022 data (may be slow)</li>
        <li><strong>All (27yr):</strong> Shows 1996-2022 data (⚠️ may cause memory issues)</li>
        <li><strong>Custom Range:</strong> Use the From/To inputs to select specific years</li>
      </ul>

      <h3>Performance Tips</h3>
      <ul>
        <li>Start with fewer years and add more gradually</li>
        <li>Loading more than 5-6 years may cause slowdowns</li>
        <li>If the page becomes unresponsive, refresh and select fewer years</li>
      </ul>
    </div>
  );

  // Conditional rendering for loading state
  if (!isLoaded) {
    return <div></div>;
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '93vh' }}>
      {/* Help Button */}
      <HelpButton helpContent={helpContent} />

      {/* 3D Map Component */}
      <HighwayScene3D
        height="93vh"
        onMapLoaded={(map, view) => {
          console.log('3D Scene loaded:', { map, view });
        }}
      />
    </div>
  );
};

export default Scene3DPage;
