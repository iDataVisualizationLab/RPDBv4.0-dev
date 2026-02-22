'use client';
import React, { useState, useEffect } from 'react';
import { FaTimes, FaPlus, FaTrash, FaEdit, FaCheck, FaExclamationTriangle } from 'react-icons/fa';
import { createPortal } from 'react-dom';
import ReportFormModal from './ReportFormModal';

import type { Report } from '@/types/report';
import {
  getAssetByResource,
  getAssets,
  linkAssetToResource,
} from '@/lib/api';
import SearchSelect from '@/components/ui/SearchSelect';

interface ReportEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  resourceId: number;
  reports: Report[];
  pathname?: string;
  
  name?: string;
  onSave: (updatedReport: Report) => void;
  onUpload: (
    file: File | null,
    link: string | null
  ) => Promise<{ imagePath: string; pdfPath: string; contentHash: string }>;
  onDelete: (report: Report) => void;
}

const EMPTY_REPORT: Report = {
  strName: '',
  strResearchProject: '',
  strAuthors: '',
  AssetDateDisplay: '',
  strOrganization: '',
  strUrlPath: '',
  strFilePath: '',
  strImgPath: '',
  datAssetDate: '',
  chrAssetDatePrecision: 'Y',
};

type LinkStatus = 'idle' | 'loading' | 'success' | 'error';

const ReportEditModal: React.FC<ReportEditModalProps> = ({
  isOpen,
  onClose,
  resourceId,
  reports,
  pathname,
  name,
  onSave,
  onUpload,
  onDelete,
}) => {
  const [editedReports, setEditedReports] = useState<Report[]>([]);
  const [allReports, setAllReports] = useState<Report[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [selectedExistingIndex, setSelectedExistingIndex] =
    useState<number | null>(null);

  // Link feedback state
  const [linkStatus, setLinkStatus] = useState<LinkStatus>('idle');
  const [linkMessage, setLinkMessage] = useState<string>('');

  async function refreshReports() {
    const all_reports = await getAssets(resourceId, 'REPORT', true);
    setAllReports(all_reports);
  }

  async function refreshLinkedReports() {
    const linked = await getAssetByResource(resourceId, 'REPORT', true);
    setEditedReports(linked);
  }

  useEffect(() => {
    setEditedReports(reports);
    refreshReports();
  }, [reports]);

  const handleEdit = (index: number) => {
    setEditingIndex(index);
    setFormOpen(true);
  };

  const handleAdd = () => {
    setEditingIndex(null);
    setFormOpen(true);
  };

  const handleDelete = (index: number) => {
    const report = editedReports[index];
    onDelete(report);
  };

  const handleUseSelected = async () => {
    if (selectedExistingIndex === null) return;

    const selected = allReports[selectedExistingIndex];

    // Prevent duplicates
    if (editedReports.some((r) => r.intId === selected.intId)) {
      setLinkStatus('error');
      setLinkMessage('This report is already linked.');
      return;
    }

    try {
      setLinkStatus('loading');
      setLinkMessage('Linking report...');

      await linkAssetToResource({
        resourceId,
        assetId: selected.intId ?? null,
      });

      await refreshLinkedReports();

      setLinkStatus('success');
      setLinkMessage('Report linked successfully.');
      setSelectedExistingIndex(null);

      // auto-hide success
      setTimeout(() => {
        setLinkStatus('idle');
        setLinkMessage('');
      }, 1500);
    } catch (err: any) {
      setLinkStatus('error');
      setLinkMessage(
        err?.message || 'Failed to link report. Please try again.'
      );
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-[10010]">
        <div className="bg-white w-full max-w-2xl p-6 rounded-lg shadow-lg max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-blue-700">
              Manage Reports
            </h2>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700"
            >
              <FaTimes />
            </button>
          </div>

          {/* === Select Existing / Add New Section === */}
          <div className="mb-4 p-3 border rounded bg-gray-50">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Link Existing Report
            </label>

            <div className="flex gap-2 min-w-0">
              <div className="flex-1 min-w-0">
                <SearchSelect
                  options={allReports.map(r => ({
                    intId: r.intId!,
                    strName: r.strName || 'Untitled',
                    strDescription: r.strResearchProject || null,
                  }))}
                  value={selectedExistingIndex}
                  onChange={(v) => setSelectedExistingIndex(v as number | null)}
                  placeholder="Search reports..."
                />
              </div>
              <button
                disabled={
                  selectedExistingIndex === null || linkStatus === 'loading'
                }
                onClick={handleUseSelected}
                className="shrink-0 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white px-3 py-1.5 rounded text-sm"
              >
                {linkStatus === 'loading' ? 'Linking…' : 'Link Report'}
              </button>

              <button
                onClick={handleAdd}
                className="shrink-0 inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded text-sm"
              >
                <FaPlus /> Add New Report
              </button>
            </div>

            {/* Link feedback message */}
            {linkStatus !== 'idle' && (
              <div
                className={`mt-2 flex items-center gap-2 text-sm rounded p-2 ${linkStatus === 'success'
                  ? 'bg-green-50 text-green-700'
                  : linkStatus === 'error'
                    ? 'bg-red-50 text-red-700'
                    : 'bg-blue-50 text-blue-700'
                  }`}
              >
                {linkStatus === 'success' && <FaCheck />}
                {linkStatus === 'error' && <FaExclamationTriangle />}
                {linkMessage}
              </div>
            )}
          </div>

          {/* === Existing Reports Table === */}
          <div className="overflow-x-auto">
            <table className="min-w-full border mb-4 table-fixed">
              <thead className="bg-gray-100">
                <tr>
                  <th className="text-left p-2 w-[70%]">Title</th>
                  <th className="text-left p-2 w-[30%]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {editedReports.map((report, index) => (
                  <tr key={index} className="border-t">
                    <td className="p-2 break-words">
                      <div className="line-clamp-2">
                        {report.strName || (
                          <span className="italic text-gray-400">
                            Untitled
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-2">
                      <div className="flex gap-2 flex-wrap">
                        <button
                          onClick={() => handleEdit(index)}
                          className="text-blue-600 hover:text-blue-800 text-sm inline-flex items-center gap-1"
                        >
                          <FaEdit /> Edit
                        </button>
                        <button
                          onClick={() => handleDelete(index)}
                          className="text-red-600 hover:text-red-800 text-sm inline-flex items-center gap-1"
                        >
                          <FaTrash /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {editedReports.length === 0 && (
                  <tr>
                    <td
                      colSpan={2}
                      className="p-4 text-center text-sm text-gray-400 italic"
                    >
                      No reports yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* === Form Modal === */}
      <ReportFormModal
        isOpen={formOpen}
        initialData={
          editingIndex !== null
            ? editedReports[editingIndex]
            : EMPTY_REPORT
        }
        onClose={() => setFormOpen(false)}
        onSave={onSave}
        onUpload={onUpload}
      />
    </>,
    document.body
  );
};

export default ReportEditModal;
