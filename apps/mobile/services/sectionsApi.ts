// API service for fetching section data

export const API_BASE = 'https://txrpdb-backend.azurewebsites.net';
export const PROXY_URL = `${API_BASE}/get-proxy?path=`;

// Types
export interface SectionFeature {
  type: 'Feature';
  properties: {
    'Test Section'?: string;
    'Highway'?: string;
    'District'?: string;
    'County'?: string;
    'Direction'?: string;
    'Begin RM'?: number;
    'End RM'?: number;
    'Length'?: number;
    'Pavement Type'?: string;
    'Construction Year'?: number;
    [key: string]: any;
  };
  geometry: {
    type: 'Point' | 'LineString';
    coordinates: number[] | number[][];
  };
}

export interface GeoJSONData {
  type: 'FeatureCollection';
  features: SectionFeature[];
}

export interface Section {
  id: string;
  sectionId: string;
  highway: string;
  district: string;
  county: string;
  direction: string;
  beginRM: number;
  endRM: number;
  length: string;
  refMarker: string;
  pavementType: string;
  constructionYear: number;
  latitude: number;
  longitude: number;
  properties: Record<string, any>;
}

export interface ForensicEvaluation {
  id: string;
  title: string;
  date: string;
  pdfUrl: string;
}

export interface DocumentCategory {
  id: string;
  title: string;
  description: string;
  path: string;
}

// Category configurations
export const SPECIAL_SECTIONS_CATEGORIES = [
  { id: 'active_crack_control_sections', title: 'Active Crack Control', geojsonPath: '/special_sections/active_crack_control_sections/excel_files/active_crack_control_info.geojson', dbTypeName: 'Active Crack Control' },
  { id: 'bonded_concrete_overlay', title: 'Bonded Concrete Overlay', geojsonPath: '/special_sections/bonded_concrete_overlay/excel_files/bonded_overlay_info.geojson', dbTypeName: 'Bonded Concrete Overlay' },
  { id: 'cast-in-place_prestressed_pavement', title: 'Cast-in-Place Prestressed', geojsonPath: '/special_sections/cast-in-place_prestressed_pavement/excel_files/cast-in-place_prestressed_pavement_info.geojson', dbTypeName: 'Cast-in-Place Prestressed Pavement' },
  { id: 'fast_track_CRCP', title: 'Fast Track CRCP', geojsonPath: '/special_sections/fast_track_CRCP/excel_files/fast_track_pavement_info.geojson', dbTypeName: 'Fast Track CRCP' },
  { id: 'LTPP_sections', title: 'LTPP Sections', geojsonPath: '/special_sections/LTPP_sections/excel_files/ltpp_sections_info.geojson', dbTypeName: 'LTPP Sections' },
  { id: 'next_generation_concrete_surfacing', title: 'Next Gen Concrete Surface', geojsonPath: '/special_sections/next_generation_concrete_surfacing/excel_files/ngcs_info.geojson', dbTypeName: 'Next Generation Concrete Surfacing' },
  { id: 'precast_pavement', title: 'Precast Concrete Pavement', geojsonPath: '/special_sections/precast_pavement/excel_files/precast_pavement_info.geojson', dbTypeName: 'Precast Concrete Pavement' },
  { id: 'recycled_concrete_aggregate_pavement', title: 'Recycled Concrete Aggregate', geojsonPath: '/special_sections/recycled_concrete_aggregate_pavement/excel_files/recycled_concrete_pavement_info.geojson', dbTypeName: 'Recycled Concrete Aggregates' },
  { id: 'roller_compacted_concrete_pavement', title: 'Roller Compacted Concrete', geojsonPath: '/special_sections/roller_compacted_concrete_pavement/excel_files/rccp_info.geojson', dbTypeName: 'Roller Compacted Concrete Pavement' },
  { id: 'two_lift_CRCP', title: 'Two-Lift CRCP', geojsonPath: '/special_sections/two_lift_CRCP/excel_files/two_lift_section_info.geojson', dbTypeName: 'Two-Lift CRCP' },
  { id: 'unbonded_concrete_overlay', title: 'Unbonded Concrete Overlay', geojsonPath: '/special_sections/unbonded_concrete_overlay/excel_files/unbonded_overlay_info.geojson', dbTypeName: 'Unbonded Concrete Overlay' },
  { id: 'whitetopping', title: 'Whitetopping', geojsonPath: '/special_sections/whitetopping/excel_files/whitetopping_info.geojson', dbTypeName: 'Whitetopping' },
];

export const EXPERIMENTAL_SECTIONS_CATEGORIES = [
  { id: 'aggregate_effects', title: 'Aggregate Effects', geojsonPath: '/experimental_sections/aggregate_effects/excel_files/aggregate_effects_info.geojson', dbTypeName: 'Aggregate Effects' },
  { id: 'one_vs_two_mat', title: 'One vs Two Mat', geojsonPath: '/experimental_sections/one_vs_two_mat/excel_files/one_vs_two_mat_info.geojson', dbTypeName: 'One vs Two Mat' },
  { id: 'optimized_aggregate_gradation', title: 'Optimized Aggregate Gradation', geojsonPath: '/experimental_sections/optimized_aggregate_gradation/excel_files/optimized_aggregate_gradation_info.geojson', dbTypeName: 'Optimized Aggregate Gradation' },
  { id: 'steel_depth', title: 'Steel Depth', geojsonPath: '/experimental_sections/steel_depth/excel_files/steel_depth_info.geojson', dbTypeName: 'Steel Depth' },
  { id: 'steel_percentage_effects', title: 'Steel Percentage Effects', geojsonPath: '/experimental_sections/steel_percentage_effects/excel_files/steel_percentage_effects_info.geojson', dbTypeName: 'Steel Percentage Effects' },
];

export const FORENSIC_EVALUATIONS: ForensicEvaluation[] = [
  {
    id: '1',
    title: 'BW8/IH45 Pavement Evaluation',
    date: 'March 2023',
    pdfUrl: `${PROXY_URL}/forensic_evaluations/BW8_IH45 Pavement Evaluation/BW8_IH45 Pavement Evaluation.pdf`,
  },
  {
    id: '2',
    title: 'FM 2094 Pavement Evaluation',
    date: 'January 2023',
    pdfUrl: `${PROXY_URL}/forensic_evaluations/FM 2094 Pavement Evaluation/FM 2094 Pavement Evaluation.pdf`,
  },
  {
    id: '3',
    title: 'RCC Pavement Evaluation',
    date: 'November 2022',
    pdfUrl: `${PROXY_URL}/forensic_evaluations/RCC Pavement Evaluation/RCC Pavement Evaluation.pdf`,
  },
  {
    id: '4',
    title: 'SS5 Pavement Evaluation',
    date: 'September 2022',
    pdfUrl: `${PROXY_URL}/forensic_evaluations/SS5 Pavement Evaluation/SS5 Pavement Evaluation.pdf`,
  },
];

export const TXDOT_DOCUMENT_CATEGORIES: DocumentCategory[] = [
  {
    id: 'standard_specifications',
    title: 'Specifications',
    description: 'Standard specifications for construction materials, methods, and procedures',
    path: '/specifications/standard_specifications/',
  },
  {
    id: 'manual_and_guidelines',
    title: 'Manuals & Guidelines',
    description: 'Comprehensive manuals and guidelines for design, construction, and maintenance',
    path: '/specifications/manual_and_guidelines/',
  },
  {
    id: 'roadway_standards',
    title: 'Roadway Standards',
    description: 'Standard drawings and specifications for roadway design elements',
    path: '/specifications/roadway_standards/',
  },
];

// Fetch functions
export async function fetchSections(geojsonPath: string): Promise<Section[]> {
  try {
    const response = await fetch(`${PROXY_URL}${geojsonPath}`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data: GeoJSONData = await response.json();
    
    return data.features
      .filter(feature => {
        const coords = feature.geometry?.coordinates;
        return (
          (feature.geometry?.type === 'Point' && Array.isArray(coords) && coords.length === 2) ||
          (feature.geometry?.type === 'LineString' && Array.isArray(coords) && coords.length >= 2)
        );
      })
      .map((feature, index) => {
        let longitude = 0, latitude = 0;
        
        if (feature.geometry.type === 'Point') {
          [longitude, latitude] = feature.geometry.coordinates as number[];
        } else if (feature.geometry.type === 'LineString') {
          const coords = feature.geometry.coordinates as number[][];
          const [lon1, lat1] = coords[0];
          const [lon2, lat2] = coords[coords.length - 1];
          longitude = (lon1 + lon2) / 2;
          latitude = (lat1 + lat2) / 2;
        }
        
        const props = feature.properties;
        const beginRM = props['Begin RM'] || props['BRM'] || 0;
        const endRM = props['End RM'] || props['ERM'] || 0;
        
        return {
          id: String(props['intId'] || index + 1),
          sectionId: props['Test Section'] || props['Section ID'] || props['Section'] || props['strName'] || `Section-${index + 1}`,
          highway: props['Highway'] || props['HWY'] || 'N/A',
          district: props['District'] || props['DIST'] || 'N/A',
          county: props['County'] || 'N/A',
          direction: props['Direction'] || props['DIR'] || 'N/A',
          beginRM,
          endRM,
          length: props['Length'] ? `${props['Length']} mi` : (endRM - beginRM > 0 ? `${(endRM - beginRM).toFixed(2)} mi` : 'N/A'),
          refMarker: beginRM && endRM ? `RM ${beginRM} - ${endRM}` : 'N/A',
          pavementType: props['Pavement Type'] || props['Pvmt Type'] || 'N/A',
          constructionYear: props['Construction Year'] || props['Const Year'] || 0,
          latitude,
          longitude,
          properties: props,
        };
      });
  } catch (error) {
    console.error('Error fetching sections:', error);
    throw error;
  }
}

// Fetch sections from the backend DB geo endpoint (does not require blob storage files)
export async function fetchSectionsByType(typeName: string): Promise<Section[]> {
  try {
    // Include the stored access token so the backend can verify permissions
    const token = await import('@react-native-async-storage/async-storage')
      .then(m => m.default.getItem('token'))
      .catch(() => null);

    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(
      `${API_BASE}/db/geo_sections/by-section-type/${encodeURIComponent(typeName)}`,
      { headers }
    );
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data: GeoJSONData = await response.json();
    return data.features
      .filter(feature => {
        const coords = feature.geometry?.coordinates;
        return (
          (feature.geometry?.type === 'Point' && Array.isArray(coords) && coords.length === 2) ||
          (feature.geometry?.type === 'LineString' && Array.isArray(coords) && coords.length >= 2)
        );
      })
      .map((feature, index) => {
        let longitude = 0, latitude = 0;
        if (feature.geometry.type === 'Point') {
          [longitude, latitude] = feature.geometry.coordinates as number[];
        } else if (feature.geometry.type === 'LineString') {
          const coords = feature.geometry.coordinates as number[][];
          const [lon1, lat1] = coords[0];
          const [lon2, lat2] = coords[coords.length - 1];
          longitude = (lon1 + lon2) / 2;
          latitude = (lat1 + lat2) / 2;
        }
        const props = feature.properties;
        const beginRM = props['Begin RM'] || props['BRM'] || 0;
        const endRM = props['End RM'] || props['ERM'] || 0;
        return {
          id: String(props['intId'] || index + 1),
          sectionId: props['Test Section'] || props['Section ID'] || props['Section'] || props['strName'] || `Section-${index + 1}`,
          highway: props['Highway'] || props['HWY'] || 'N/A',
          district: props['District'] || props['DIST'] || 'N/A',
          county: props['County'] || 'N/A',
          direction: props['Direction'] || props['DIR'] || 'N/A',
          beginRM,
          endRM,
          length: props['Length'] ? `${props['Length']} mi` : (endRM - beginRM > 0 ? `${(endRM - beginRM).toFixed(2)} mi` : 'N/A'),
          refMarker: beginRM && endRM ? `RM ${beginRM} - ${endRM}` : 'N/A',
          pavementType: props['Pavement Type'] || props['Pvmt Type'] || 'N/A',
          constructionYear: props['Construction Year'] || props['Const Year'] || 0,
          latitude,
          longitude,
          properties: props,
        };
      });
  } catch (error) {
    console.error('Error fetching sections by type:', error);
    throw error;
  }
}

export async function fetchLevel1Sections(): Promise<Section[]> {
  return fetchSectionsByType('Level 1 Sections');
}
