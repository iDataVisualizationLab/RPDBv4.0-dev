'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaSave, FaTimes } from 'react-icons/fa';

import type { CSJ } from '@/lib/api/database/sectiondata/csj';
import { addCSJ, updateCSJ } from '@/lib/api/database/sectiondata/csj';

interface CSJFormModalProps {
  isOpen: boolean;
  resourceId: number;

  // null → ADD mode
  // defined → EDIT mode
  initialData: CSJ | null;

  onClose: () => void;

  // Called after successful add or update
  onSaved: (csj: {
    intId: number;
    strName: string;
  }) => void;
}

const emptyCSJ: CSJ = {
  strName: '',

  intHighwayId: null,
  intCountyId: null,

  strControlSection: null,
  strCCSJ: null,

  intReferenceMarkerStart: null,
  fltDisplacementStart: null,

  intReferenceMarkerEnd: null,
  fltDisplacementEnd: null,

  fltMilePointStart: null,
  fltMilePointEnd: null,

  blnIsConstructed: false,
};

const normalize = (s: string) => s.trim();

const CSJFormModal: React.FC<CSJFormModalProps> = ({
  isOpen,
  resourceId,
  initialData,
  onClose,
  onSaved,
}) => {
  const [form, setForm] = useState<CSJ>(emptyCSJ);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameRef = useRef<HTMLInputElement | null>(null);

  const isEditMode = Boolean(initialData?.intId);

  useEffect(() => {
    if (initialData) {
      setForm({
        ...emptyCSJ,
        ...initialData,
      });
    } else {
      setForm(emptyCSJ);
    }

    setError(null);

    // autofocus name field
    setTimeout(() => {
      nameRef.current?.focus();
    }, 50);
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const setField = <K extends keyof CSJ>(key: K, value: CSJ[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    const trimmed = normalize(form.strName || '');

    if (!trimmed) {
      setError('CSJ name cannot be empty.');
      return;
    }

    try {
      setSaving(true);
      setError(null);

      if (isEditMode && form.intId) {
        // ------------------------
        // UPDATE MODE
        // ------------------------
        await updateCSJ({
          csjId: form.intId,
          resourceId,

          strName: trimmed,

          intHighwayId: form.intHighwayId ?? null,
          intCountyId: form.intCountyId ?? null,

          strControlSection: form.strControlSection ?? null,
          strCCSJ: form.strCCSJ ?? null,

          intReferenceMarkerStart: form.intReferenceMarkerStart ?? null,
          fltDisplacementStart: form.fltDisplacementStart ?? null,

          intReferenceMarkerEnd: form.intReferenceMarkerEnd ?? null,
          fltDisplacementEnd: form.fltDisplacementEnd ?? null,

          fltMilePointStart: form.fltMilePointStart ?? null,
          fltMilePointEnd: form.fltMilePointEnd ?? null,

          blnIsConstructed: form.blnIsConstructed ?? false,
        });

        onSaved({
          intId: form.intId,
          strName: trimmed,
        });
      } else {
        // ------------------------
        // CREATE MODE
        // ------------------------
        const created = await addCSJ({
          resourceId,

          strName: trimmed,

          intHighwayId: form.intHighwayId ?? null,
          intCountyId: form.intCountyId ?? null,

          strControlSection: form.strControlSection ?? null,
          strCCSJ: form.strCCSJ ?? null,

          intReferenceMarkerStart: form.intReferenceMarkerStart ?? null,
          fltDisplacementStart: form.fltDisplacementStart ?? null,

          intReferenceMarkerEnd: form.intReferenceMarkerEnd ?? null,
          fltDisplacementEnd: form.fltDisplacementEnd ?? null,

          fltMilePointStart: form.fltMilePointStart ?? null,
          fltMilePointEnd: form.fltMilePointEnd ?? null,

          blnIsConstructed: form.blnIsConstructed ?? false,
        });

        onSaved({
          intId: created.intCSJId,
          strName: trimmed,
        });
      }

      onClose();
    } catch (e: any) {
      setError(
        e?.message ||
          (isEditMode
            ? 'Failed to update CSJ.'
            : 'Failed to create CSJ.')
      );
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[10030]">
      <div className="bg-white w-full max-w-xl p-6 rounded-lg shadow-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold text-blue-700">
            {isEditMode ? 'Edit CSJ' : 'Add CSJ'}
          </h3>
          <button
            onClick={onClose}
            disabled={saving}
            className="text-gray-500 hover:text-gray-700"
          >
            <FaTimes />
          </button>
        </div>

        {/* Form */}
        <div className="grid grid-cols-1 gap-3 mb-4">
          {/* Name */}
          <input
            ref={nameRef}
            type="text"
            className="border p-2 rounded"
            placeholder="CSJ name (e.g. CSJ-0123-45-067)"
            value={form.strName ?? ''}
            onChange={(e) => setField('strName', e.target.value)}
            disabled={saving}
          />

          {/* Control Section */}
          <input
            type="text"
            className="border p-2 rounded"
            placeholder="Control Section"
            value={form.strControlSection ?? ''}
            onChange={(e) => setField('strControlSection', e.target.value)}
            disabled={saving}
          />

          {/* CCSJ */}
          <input
            type="text"
            className="border p-2 rounded"
            placeholder="CCSJ"
            value={form.strCCSJ ?? ''}
            onChange={(e) => setField('strCCSJ', e.target.value)}
            disabled={saving}
          />

          {/* RM Start / End */}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              className="border p-2 rounded"
              placeholder="RM Start"
              value={form.intReferenceMarkerStart ?? ''}
              onChange={(e) =>
                setField(
                  'intReferenceMarkerStart',
                  e.target.value ? Number(e.target.value) : null
                )
              }
              disabled={saving}
            />

            <input
              type="number"
              className="border p-2 rounded"
              placeholder="RM End"
              value={form.intReferenceMarkerEnd ?? ''}
              onChange={(e) =>
                setField(
                  'intReferenceMarkerEnd',
                  e.target.value ? Number(e.target.value) : null
                )
              }
              disabled={saving}
            />
          </div>

          {/* Displacement Start / End */}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.01"
              className="border p-2 rounded"
              placeholder="Disp Start"
              value={form.fltDisplacementStart ?? ''}
              onChange={(e) =>
                setField(
                  'fltDisplacementStart',
                  e.target.value ? Number(e.target.value) : null
                )
              }
              disabled={saving}
            />

            <input
              type="number"
              step="0.01"
              className="border p-2 rounded"
              placeholder="Disp End"
              value={form.fltDisplacementEnd ?? ''}
              onChange={(e) =>
                setField(
                  'fltDisplacementEnd',
                  e.target.value ? Number(e.target.value) : null
                )
              }
              disabled={saving}
            />
          </div>

          {/* Milepoint Start / End */}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.01"
              className="border p-2 rounded"
              placeholder="MP Start"
              value={form.fltMilePointStart ?? ''}
              onChange={(e) =>
                setField(
                  'fltMilePointStart',
                  e.target.value ? Number(e.target.value) : null
                )
              }
              disabled={saving}
            />

            <input
              type="number"
              step="0.01"
              className="border p-2 rounded"
              placeholder="MP End"
              value={form.fltMilePointEnd ?? ''}
              onChange={(e) =>
                setField(
                  'fltMilePointEnd',
                  e.target.value ? Number(e.target.value) : null
                )
              }
              disabled={saving}
            />
          </div>

          {/* Constructed */}
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(form.blnIsConstructed)}
              onChange={(e) =>
                setField('blnIsConstructed', e.target.checked)
              }
              disabled={saving}
            />
            Constructed
          </label>

          {/* Error */}
          {error && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 p-2 rounded">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            disabled={saving}
            className="border px-4 py-2 rounded"
          >
            Cancel
          </button>

          <button
            onClick={handleSave}
            disabled={saving || !form.strName?.trim()}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-2 rounded inline-flex items-center gap-2"
          >
            <FaSave />
            {saving
              ? isEditMode
                ? 'Updating…'
                : 'Saving…'
              : isEditMode
              ? 'Update'
              : 'Save'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default CSJFormModal;
