'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FaSave,
  FaTimes,
  FaPlus,
  FaEdit,
  FaTrash,
  FaCheck,
  FaExclamationTriangle,
} from 'react-icons/fa';
import { createPortal } from 'react-dom';

import type { SectionDataAsset, CSJ } from '@/lib/api';

import { getCSJs } from '@/lib/api';

import { useDialog } from '@/context/ModalContext';
import SearchSelect from '@/components/ui/SearchSelect';
import CSJFormModal from './CSJFormModal';

interface PlanSetFormModalProps {
  isOpen: boolean;
  resourceId: number;
  initialData: SectionDataAsset;
  onClose: () => void;
  onSave: (ps: SectionDataAsset) => Promise<void>;
  onUpload: (
    file: File | null,
  ) => Promise<{
    zipPath: string | null;
    originalFilename: string | null;
    contentHash: string | null;
    fileSize: number | null;
  }>;
  onRefresh: () => Promise<void>;
}

interface LookupItem {
  intId: number;
  strName: string;
}

type CSJStatus = 'idle' | 'loading' | 'success' | 'error';

const normalize = (s: string) => s.trim().toLowerCase();

const PlanSetFormModal: React.FC<PlanSetFormModalProps> = ({
  isOpen,
  initialData,
  resourceId,
  onClose,
  onSave,
  onUpload,
  onRefresh,
}) => {
  const [formData, setFormData] = useState<SectionDataAsset>(initialData);
  const [originalCSJIds, setOriginalCSJIds] = useState<number[]>([]);
  const [linkInput, setLinkInput] = useState<string>(initialData.strFilePath ?? '');
  const [uploading, setUploading] = useState(false);

  const dialog = useDialog();

  const [csjOptions, setCsjOptions] = useState<CSJ[]>([]);
  const [loadingCsjs, setLoadingCsjs] = useState(false);

  const [csjModalOpen, setCsjModalOpen] = useState(false);
  const [editingCSJ, setEditingCSJ] = useState<CSJ | null>(null);

  const [pendingCSJId, setPendingCSJId] = useState<number | null>(null);
  const [csjStatus, setCsjStatus] = useState<CSJStatus>('idle');
  const [csjMessage, setCsjMessage] = useState<string>('');

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFormData(initialData);
    setLinkInput(initialData.strFilePath ?? '');
    setOriginalCSJIds((initialData.CSJs ?? []).map((c) => c.intId).filter((id) => id !== undefined))
  }, [initialData]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    (async () => {
      try {
        setLoadingCsjs(true);
        const rows = await getCSJs({ resourceId });
        console.log('Loaded CSJ options:', rows);
        if (!cancelled) setCsjOptions(Array.from(rows ?? []));
      } catch (e) {
        console.error('Failed to load Control Section Jobs', e);
        if (!cancelled) setCsjOptions([]);
      } finally {
        if (!cancelled) setLoadingCsjs(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const setField = <K extends keyof SectionDataAsset>(key: K, value: SectionDataAsset[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const addCsjToForm = (csjId: number, csjName: string) => {
    setFormData((prev) => {
      const list = prev.CSJs ?? [];
      if (list.some((x) => x.intId === csjId)) return prev; // Prevent duplicates

      const newCsj: CSJ = {
        intId: csjId,
        strName: csjName,
        strControlSection: '',
        strCCSJ: '',
        blnIsConstructed: false,
      };

      return { ...prev, CSJs: [...list, newCsj] };
    });
  };

  const removeCsjFromForm = (csjId: number | null | undefined) => {
    setFormData((prev) => ({
      ...prev,
      CSJs: (prev.CSJs ?? []).filter((c) => c.intId !== csjId),
    }));
  };

  const handleAddPendingCSJ = () => {
    const hit = csjOptions.find((c) => c.intId === pendingCSJId);
    if (!hit || hit.intId === undefined) return;
    if (formData.CSJs?.some((x) => x.intId === hit.intId)) {
      setCsjStatus('error');
      setCsjMessage('This CSJ is already in the plan set.');
      return;
    }

    setCsjStatus('loading');
    setCsjMessage('Adding CSJ…');

    addCsjToForm(hit.intId, hit.strName);
    setPendingCSJId(null);

    setCsjStatus('success');
    setCsjMessage('CSJ added.');

    setTimeout(() => {
      setCsjStatus('idle');
      setCsjMessage('');
    }, 1200);
  };

  const handleUploadAndSave = async () => {
    try {
      setUploading(true);

      const file = fileRef.current?.files?.[0] ?? null;
      const link = linkInput.trim() || null;

      // Check if name or file URL has changed
      const nameChanged = formData.strName !== initialData.strName;
      let linkChanged = link !== (initialData.strFilePath ?? null);


      let finalData: SectionDataAsset = { ...formData };

      // Only update the file URL if it's changed
      if (file || linkChanged) {
        console.log('Uploading file or link for PlanSet...');
        const response = await onUpload(file);
        finalData = {
          ...finalData,
          strFilePath: response.zipPath ?? finalData.strFilePath, // Update the file URL
        };
        linkChanged = true;
      }

      // Only update the name if it's changed
      if (nameChanged) {
        finalData.strName = formData.strName;
      }

      // Send the updated PlanSet data to the backend
      await onSave(finalData);

      onClose(); // Close the modal after saving
    } catch (e) {
      dialog.alert('Error', 'Save failed: ' + (e instanceof Error ? e.message : String(e)), 'error');
    } finally {
      await onRefresh();
      setUploading(false);
    }
  };


  if (!isOpen) return null;

  return createPortal(
    <>
      <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[10020]">
        <div className="bg-white w-full max-w-xl p-6 rounded-lg shadow-lg max-h-[90vh] overflow-y-auto">

          {/* Header */}
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-blue-700">
              {formData.intId ? 'Edit Plan Set' : 'Add Plan Set'}
            </h2>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
              <FaTimes />
            </button>
          </div>

          {/* Form */}
          <div className="grid grid-cols-1 gap-3 mb-4">

            <input
              type="text"
              placeholder="Plan Set Name"
              value={formData.strName ?? ''}
              onChange={(e) => setField('strName', e.target.value)}
              className="border p-2 rounded"
            />

            <input
              ref={fileRef}
              id="planset-upload"
              type="file"
              accept=".pdf,.zip"
              className="border p-2 rounded"
            />

            <input
              type="text"
              disabled={true}
              placeholder="Or paste a file link"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              className="border p-2 rounded"
            />

            {/* CSJ Section */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm text-gray-500">
                  Control Section Jobs (CSJs)
                </label>
              </div>

              <div className="flex gap-2 items-center">
                <div className="flex-1">
                  <SearchSelect
                    options={Array.from(csjOptions)
                      .filter((c) => typeof c.intId === 'number')
                      .map((c) => ({
                        intId: c.intId as number,
                        strName: c.strName,
                        blnIsConstructed: (c as any)?.blnIsConstructed,
                      }))
                    }
                    value={pendingCSJId}
                    isMulti={false}
                    placeholder="Search CSJs…"
                    onChange={(id) => setPendingCSJId(id as number | null)}
                  />
                </div>

              <button
                  type="button"
                disabled={!pendingCSJId || csjStatus === 'loading'}
                  onClick={handleAddPendingCSJ}
                  className="shrink-0 inline-flex items-center gap-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white px-3 py-1.5 rounded text-sm"
                >
                {csjStatus === 'loading' ? 'Linking…' : 'Link CSJ'}
              </button>

              <button
                  onClick={() => {
                    setEditingCSJ(null);
                    setCsjModalOpen(true);
                  }}
                className="shrink-0 inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded text-sm"
              >
                <FaPlus /> Add New CSJ
              </button>
              </div>

              {/* CSJ Status Banner */}
              {csjStatus !== 'idle' && (
                <div
                  className={`mt-2 flex items-center gap-2 text-sm rounded p-2 ${csjStatus === 'success'
                    ? 'bg-green-50 text-green-700'
                    : csjStatus === 'error'
                      ? 'bg-red-50 text-red-700'
                      : 'bg-blue-50 text-blue-700'
                    }`}
                >
                  {csjStatus === 'success' && <FaCheck />}
                  {csjStatus === 'error' && <FaExclamationTriangle />}
                  {csjMessage}
                </div>
              )}

              {/* Selected CSJ Table */}
              {(formData.CSJs ?? []).length > 0 && (
                <div className="mt-3 border rounded overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100">
                      <tr>
                        <th className="text-left p-2 w-[60%]">CSJ Name</th>
                        <th className="text-center p-2 w-[20%]">Constructed</th>
                        <th className="text-left p-2 w-[20%]">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(formData.CSJs ?? []).map((csj) => {
                        const full = Array.from(csjOptions).find(
                          (x) => x.intId === csj.intId
                        );

                        const isConstructed =
                          (full as any)?.blnIsConstructed ?? csj.blnIsConstructed;

                        return (
                          <tr key={csj.intId} className="border-t">
                            <td className="p-2 break-words">
                              {csj.strName}
                            </td>

                            <td className="p-2 text-center">
                              {isConstructed ? (
                                <span className="text-green-600 font-medium">Yes</span>
                              ) : (
                                <span className="text-gray-400">No</span>
                              )}
                            </td>

                            <td className="p-2 flex gap-2">
                              <button
                                onClick={() => {
                                  if (!full) return;

                                  setEditingCSJ({
                                    intId: full.intId,
                                    strName: full.strName,
                                    blnIsConstructed: (full as any)?.blnIsConstructed,
                                  } as CSJ);

                                  setCsjModalOpen(true);
                                }}
                                className="text-blue-600 hover:text-blue-800 inline-flex items-center gap-1"
                              >
                                <FaEdit /> Edit
                              </button>

                              <button
                                onClick={() => removeCsjFromForm(csj.intId)}
                                className="text-red-600 hover:text-red-800 inline-flex items-center gap-1"
                              >
                                <FaTrash /> Delete
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {loadingCsjs && (
                <div className="text-xs text-gray-400 italic mt-1">
                  Loading CSJ lookup…
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2">
            <button onClick={onClose} className="border px-4 py-2 rounded">
              Cancel
            </button>
            <button
              disabled={uploading}
              onClick={handleUploadAndSave}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-2 rounded inline-flex items-center gap-2"
            >
              <FaSave /> {uploading ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {/* CSJ Modal */}
      <CSJFormModal
        isOpen={csjModalOpen}
        resourceId={resourceId}
        initialData={editingCSJ}
        onClose={() => setCsjModalOpen(false)}
        onSaved={async (csj: { intId: number | undefined; strName: any; }) => {

          const rows = await getCSJs({ resourceId });
          setCsjOptions(Array.from(rows ?? []));

          setCsjStatus('success');
          setCsjMessage(editingCSJ ? 'CSJ updated.' : 'CSJ created.');

          setTimeout(() => {
            setCsjStatus('idle');
            setCsjMessage('');
          }, 1500);
        }}
      />
    </>,
    document.body
  );
};

export default PlanSetFormModal;
