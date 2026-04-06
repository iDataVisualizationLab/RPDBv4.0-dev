'use client';

import React, { useEffect, useState } from 'react';
import {
  FaTimes,
  FaPlus,
  FaTrash,
  FaEdit,
  FaCheck,
  FaExclamationTriangle,
} from 'react-icons/fa';
import { createPortal } from 'react-dom';
import PlanSetFormModal from './PlanSetFormModal';
import {
  getAssetsBySectionDataId,
  getCSJsByPlanSet,
  deleteSectionDataAsset,
  addSectionDataAsset,
  SectionDataAsset,
  getAssets,
  uploadPlanset,
} from '@/lib/api';
import SearchSelect from '@/components/ui/SearchSelect';

interface PlanSetEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  sectionDataId: number;
  planSets: SectionDataAsset[];
  resourceId: number;
  
  name?: string;
  onAdd: (ps: SectionDataAsset) => Promise<void>;
  onUpdate: (id: number, ps: SectionDataAsset) => Promise<void>;
  onDelete: (ps: SectionDataAsset) => Promise<void>;
  onRefresh: () => Promise<void>;
}

const EMPTY_PLANSET: SectionDataAsset = {
  strAssetTypeCode: 'PLANSET',
  strName: '',
  strFilePath: '',
  CSJs: [],
};

type LinkStatus = 'idle' | 'loading' | 'success' | 'error';

const PlanSetEditModal: React.FC<PlanSetEditModalProps> = ({
  isOpen,
  onClose,
  sectionDataId,
  planSets,
  resourceId,
  name,
  onAdd,
  onUpdate,
  onDelete,
  onRefresh,
}) => {
  const [edited, setEdited] = useState<SectionDataAsset[]>([]);
  const [allPlanSets, setAllPlanSets] = useState<SectionDataAsset[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [selectedExistingIndex, setSelectedExistingIndex] =
    useState<number | null>(null);

  const [linkStatus, setLinkStatus] = useState<LinkStatus>('idle');
  const [linkMessage, setLinkMessage] = useState<string>('');

  // Fetch all plan sets
  async function refreshAllPlanSets() {
    const all = await getAssets(resourceId, "PLANSET");
    setAllPlanSets(all);
  }

  // Fetch linked plan sets
  async function refreshLinkedPlanSets() {
    const linked = await getAssetsBySectionDataId(sectionDataId, resourceId, "PLANSET", false);
    setEdited(linked);
  }

  useEffect(() => {
    setEdited(planSets);
    refreshAllPlanSets();
  }, [planSets]);

  // Handle add plan set
  const handleAdd = () => {
    setEditingIndex(null);
    setFormOpen(true);
  };

  // Handle edit plan set
  const handleEdit = (index: number) => {
    setEditingIndex(index);
    setFormOpen(true);
  };

  // Handle delete plan set
  const handleDelete = async (index: number) => {
    const ps = edited[index];
    await onDelete(ps);
    await refreshLinkedPlanSets();
  };

  // Handle link existing plan set
  const handleUseSelected = async () => {
    if (selectedExistingIndex === null) return;
    const selected = allPlanSets.find(ps => ps.intId === selectedExistingIndex);

    if (!selected) {
      setLinkStatus('error');
      setLinkMessage('Plan set not found.');
      return;
    }

    if (edited.some((p) => p.intId === selected.intId)) {
      setLinkStatus('error');
      setLinkMessage('This plan set is already linked to this section.');
      return;
    }

    try {
      setLinkStatus('loading');
      setLinkMessage('Linking plan set...');
      await addSectionDataAsset(selected.intId!, sectionDataId, resourceId);
      await refreshLinkedPlanSets();
      await onRefresh();
      setLinkStatus('success');
      setLinkMessage('Plan set linked successfully.');
      setSelectedExistingIndex(null);
      setTimeout(() => {
        setLinkStatus('idle');
        setLinkMessage('');
      }, 1500);
    } catch (err: any) {
      setLinkStatus('error');
      setLinkMessage(
        err?.message || 'Failed to link plan set. Please try again.'
      );
    }
  };
  const handleUpload = async (file: File | null): Promise<{
    zipPath: string | null;
    originalFilename: string | null;
    contentHash: string | null;
    fileSize: number | null;
  }> => {
    if (!file) throw new Error('No file provided');
    const basePath = `plan_sets`;
    const result = await uploadPlanset(file, basePath, resourceId!);
    return {
      zipPath: result.zipPath ?? null,
      originalFilename: result.originalFilename ?? null,
      contentHash: result.contentHash ?? null,
      fileSize: typeof result.fileSize === 'number'
        ? result.fileSize
        : result.fileSize
        ? Number(result.fileSize)
        : null,
    };
  };
  if (!isOpen) return null;

  return createPortal(
    <>
      <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[10010]">
        <div className="bg-white w-full max-w-3xl p-6 rounded-lg shadow-lg max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-blue-700">
              Manage Plan Sets
            </h2>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700"
            >
              <FaTimes />
            </button>
          </div>

          {/* === Link Existing / Add New === */}
          <div className="mb-4 p-3 border rounded bg-gray-50">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Link Existing Plan Set
            </label>

            <div className="flex gap-2 min-w-0">
              <SearchSelect
                options={allPlanSets.map((ps) => ({
                  intId: ps.intId!,
                  strName: ps.strName || 'Untitled',
                  strDescription: ps.CSJs?.length
                    ? ps.CSJs.map((c) => c.strName).join(', ')
                    : null,
                }))}
                value={selectedExistingIndex}
                onChange={(v) => setSelectedExistingIndex(v as number | null)}
                placeholder="Search plan sets..."
              />
              <button
                disabled={
                  selectedExistingIndex === null || linkStatus === 'loading'
                }
                onClick={handleUseSelected}
                className="shrink-0 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white px-3 py-1.5 rounded text-sm"
              >
                {linkStatus === 'loading' ? 'Linking…' : 'Link Plan Set'}
              </button>

              <button
                onClick={handleAdd}
                className="shrink-0 inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded text-sm"
              >
                <FaPlus /> Add New Plan Set
              </button>
            </div>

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

          {/* Table */}
          <table className="min-w-full border mb-4 text-sm">
            <thead className="bg-gray-100">
              <tr>
                <th className="text-left p-2">Name</th>
                <th className="text-left p-2">Construction CSJ</th>
                <th className="text-left p-2">CSJs</th>
                <th className="text-left p-2 w-32">Actions</th>
              </tr>
            </thead>
            <tbody>
              {edited.map((ps, index) => (
                <tr key={index} className="border-t">
                  <td className="p-2 font-medium">
                    {ps.strName || (
                      <span className="italic text-gray-400">
                        Untitled
                      </span>
                    )}
                  </td>
                  <td className="p-2 text-gray-600 truncate">
                    {ps.CSJs?.filter((c) => c.blnIsConstructed)?.length
                      ? ps.CSJs.filter((c) => c.blnIsConstructed)
                        .map((c) => c.strName)
                        .join(', ')
                      : '—'}
                  </td>
                  <td className="p-2 text-gray-600 truncate">
                    {ps.CSJs?.length
                      ? ps.CSJs.map((c) => c.strName).join(', ')
                      : '—'}
                  </td>
                  <td className="p-2 flex gap-2">
                    <button
                      onClick={() => handleEdit(index)}
                      className="text-blue-600 hover:text-blue-800 inline-flex items-center gap-1"
                    >
                      <FaEdit /> Edit
                    </button>
                    <button
                      onClick={() => handleDelete(index)}
                      className="text-red-600 hover:text-red-800 inline-flex items-center gap-1"
                    >
                      <FaTrash /> Delete
                    </button>
                  </td>
                </tr>
              ))}

              {edited.length === 0 && (
                <tr>
                  <td
                    colSpan={3}
                    className="p-4 text-center text-sm text-gray-400 italic"
                  >
                    No plan sets yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PlanSetFormModal
        isOpen={formOpen}
        initialData={editingIndex !== null ? edited[editingIndex] : EMPTY_PLANSET}
        onClose={() => setFormOpen(false)}
        onSave={async (ps) => {
          if (editingIndex !== null && ps.intId) {
            await onUpdate(ps.intId, ps);
          } else {
            await onAdd(ps);
          }
          await refreshLinkedPlanSets();
          await onRefresh();
          setFormOpen(false);

        }}
        onRefresh={() => onRefresh()}
        resourceId={resourceId}
        onUpload={handleUpload} />
    </>,
    document.body
  );
};

export default PlanSetEditModal;
