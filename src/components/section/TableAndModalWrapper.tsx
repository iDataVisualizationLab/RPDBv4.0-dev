'use client';


import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  DragEvent,
  ChangeEvent
} from 'react';
import Papa from 'papaparse';
import SectionTable from './SectionTable';
import SectionDetailsModal from './SectionDetailsModal';
import { useSectionModal } from '@/context/SectionContext';
import { usePathname } from 'next/navigation';
import { useDialog } from '@/context/ModalContext'
import InfoEditModal from './info/InfoEditModal';
import { useSideNavContext } from '@/context/SideNavContext';
import { deleteSection } from '@/lib/api/database/sectiondata/section';
import { SectionData, SectionDataSummary } from '@/lib/api/types';

interface TableAndModalWrapperProps {
  title: string;
  onDataUpdated: () => void;
  useSplitSearch?: boolean;
}

const TableAndModalWrapper: React.FC<TableAndModalWrapperProps> = ({
  title,
  onDataUpdated,
  useSplitSearch = false
}) => {
  const {
    data,
    selectedPointId,
    setDetailsModalOpen,
    setSelectedPointId,
  } = useSectionModal();

  const { confirm, alert } = useDialog();
  const { selectedResource } = useSideNavContext();
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  /* prevent scroll + esc key */
  useEffect(() => {
    if (showUploadModal || uploadMsg || uploadError) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  }, [showUploadModal, uploadMsg, uploadError]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowUploadModal(false);
        setUploadMsg(null);
        setUploadError(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

  /* auto-dismiss success after 10 s */
  useEffect(() => {
    if (uploadMsg) {
      const t = setTimeout(() => setUploadMsg(null), 10000);
      return () => clearTimeout(t);
    }
  }, [uploadMsg]);

  /* ───────────── table helpers ───────────── */
  const handleDetailClick = (row: any) => {
    setDetailsModalOpen(true);
    setSelectedPointId(row.intId);
  };

  const handleMapClick = (row: any) => {
    setSelectedPointId(row.intId);
  };

  const handleDownloadAll = () => {
    if (!data?.length) return;
    setShowDownloadModal(true);
  };

  const downloadAsCSV = () => {
    const headers = Object.keys(data[0].properties ?? data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map((feature: any) => {
        const row = feature.properties || feature;
        return headers
          .map(h => `"${(row[h] ?? '').toString().replace(/"/g, '""')}"`)
          .join(',');
      })
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    triggerDownload(blob, 'data.csv');
  };

  const downloadAsGeoJSON = () => {
    const geojson = {
      type: 'FeatureCollection',
      name: 'downloaded_data',
      crs: {
        type: 'name',
        properties: {
          name: 'urn:ogc:def:crs:OGC:1.3:CRS84'
        }
      },
      features: data.map((feature: any, idx: number) => ({
        type: 'Feature',
        geometry: feature.geometry ?? {
          type: 'Point',
          coordinates: [
            parseFloat(feature.x ?? feature.properties?.x ?? 0),
            parseFloat(feature.y ?? feature.properties?.y ?? 0)
          ]
        },
        properties: {
          ...(feature.properties ?? feature),
          index: idx + 1
        }
      }))
    };
    const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/json' });
    triggerDownload(blob, 'data.geojson');
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setShowDownloadModal(false);
  };

  const handleDeleteRow = async (row: SectionDataSummary) => {
    const ok = await confirm(
      'Delete this record?',
      'This action cannot be undone.',
      { okText: 'Delete', cancelText: 'Cancel', variant: 'warning' }
    );
    if (!ok) return;
    try {
      await deleteSection(row.intId, selectedResource!);
      await alert('Deleted', 'The record was deleted and saved.', 'success');
    } catch (err: any) {
      await alert('Delete failed', err?.message ?? 'Failed to delete record.', 'error');
    } finally {
      if (onDataUpdated) onDataUpdated();
    }
  };


  /* ───────────── render ───────────── */
  return (
    <>
      <SectionTable
        title={title}
        data={data}
        selectedId={selectedPointId}
        onDownloadAll={handleDownloadAll}
        onDeleteRow={handleDeleteRow}
        onAddNew={() => setShowAddModal(true)}
        onDetailClick={handleDetailClick}
        onMapClick={handleMapClick}
        useSplitSearch={useSplitSearch}
      />
      {showAddModal && (
        <InfoEditModal
          open={showAddModal}
          sectionData={{ ResourceId: selectedResource }}
          onClose={() => setShowAddModal(false)}
          onSaved={() => {
            onDataUpdated();
          }}
        />
      )}

      {/* details modal from context */}
      <SectionDetailsModal />

      {/* download modal */}
      {showDownloadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-xl shadow-lg max-w-sm w-full p-6 text-gray-900">
            <h2 className="text-lg font-semibold mb-4">Download Format</h2>
            <p className="mb-4">Choose a format:</p>
            <div className="flex justify-between space-x-4">
              <button
                onClick={downloadAsCSV}
                className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
              >
                CSV
              </button>
              <button
                onClick={downloadAsGeoJSON}
                className="flex-1 bg-green-600 text-white py-2 rounded hover:bg-green-700"
              >
                GeoJSON
              </button>
            </div>
            <div className="mt-4 text-right">
              <button
                onClick={() => setShowDownloadModal(false)}
                className="text-sm text-gray-600 hover:underline"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default TableAndModalWrapper;