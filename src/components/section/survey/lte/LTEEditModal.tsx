'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaPlus, FaTrash } from 'react-icons/fa';
import { LTESurvey, saveLTESurvey, deleteLTESurvey, LTESaveError } from '@/lib/api/database/sectiondata/lte';
import { useDialog } from '@/context/ModalContext';

/* ============================================================
   Types
============================================================ */

interface Props {
  open: boolean;
  rows: LTESurvey[];
  resourceId: number;

  name?: string;
  onAdd: (s: LTESurvey) => Promise<void>;
  onDelete: (id: number, s: LTESurvey) => Promise<void>;
  onUpdate: (id: number, s: LTESurvey) => Promise<void>;

  onClose: () => void;
  onSaved: () => void;
}

/* ============================================================
   Date helpers
============================================================ */

const toDateInputValue = (v?: string | null) =>
  v ? v.slice(0, 10) : '';

const fromDateInputValue = (v: string) =>
  v ? `${v}T00:00:00` : null;

const LTE_LABELS: Record<'S' | 'M' | 'L', string> = {
  S: 'Small crack',
  M: 'Medium crack',
  L: 'Large crack',
};

/* ============================================================
   Component
============================================================ */

const LTEEditModal: React.FC<Props> = ({
  open,
  rows,
  resourceId,
  name,
  onAdd,
  onDelete,
  onUpdate,
  onClose,
  onSaved,
}) => {
  const [localRows, setLocalRows] = useState<LTESurvey[]>([]);
  const [originalRows, setOriginalRows] = useState<LTESurvey[]>([]);
  const [saving, setSaving] = useState(false);

  const [filterYear, setFilterYear] = useState<number | 'all'>('all');
  const [filterSeason, setFilterSeason] =
    useState<'all' | 'Summer' | 'Winter'>('all');
  const dialog = useDialog();

  /* ----------------------------------------------------------
     Init
  ----------------------------------------------------------- */
  useEffect(() => {
    if (!open) return;

    const cloned = rows.map(r => ({
      ...r,
      values: { ...r.values },
    }));

    setLocalRows(cloned);
    setOriginalRows(cloned);
  }, [open, rows]);

  /* ---------------------------
     Duplicate detection
  ---------------------------- */
  const duplicateKeys = useMemo(() => {
    const map = new Map<string, number>();

    localRows.forEach(r => {
      const key = `${r.intYear}-${r.strSeason}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    });

    return new Set(
      [...map.entries()]
        .filter(([, count]) => count > 1)
        .map(([key]) => key)
    );
  }, [localRows]);

  const hasDuplicates = duplicateKeys.size > 0;

  /* ----------------------------------------------------------
     Filters
  ----------------------------------------------------------- */

  const yearOptions = useMemo(() => {
    const years = new Set<number>();
    localRows.forEach(r => years.add(r.intYear));
    if (filterYear !== 'all') years.add(filterYear);
    return Array.from(years).sort((a, b) => b - a);
  }, [localRows, filterYear]);

  const filteredRows = localRows.filter(r => {
    if (filterYear !== 'all' && r.intYear !== filterYear) return false;
    if (filterSeason !== 'all' && r.strSeason !== filterSeason) return false;
    return true;
  });

  const displayRows = [
    ...filteredRows.filter(r => !r.intId),
    ...filteredRows.filter(r => r.intId),
  ];



  /* ----------------------------------------------------------
     Helpers
  ----------------------------------------------------------- */
  function isSameSurvey(a: LTESurvey, b: LTESurvey) {
    if (
      a.intYear !== b.intYear ||
      a.strSeason !== b.strSeason
    ) {
      return false;
    }

    const aKeys = Object.keys(a.values ?? {});
    const bKeys = Object.keys(b.values ?? {});
    if (aKeys.length !== bKeys.length) return false;

    for (const k of aKeys) {
      if ((a.values?.[k as 'S' | 'M' | 'L'] ?? null) !== (b.values?.[k as 'S' | 'M' | 'L'] ?? null)) {
        return false;
      }
    }
    return true;
  }
  const updateRow = (target: LTESurvey, patch: Partial<LTESurvey>) => {
    setLocalRows(prev =>
      prev.map(r => (r === target ? { ...r, ...patch } : r))
    );
  };

  const updateValue = (
    target: LTESurvey,
    key: 'S' | 'M' | 'L',
    value: number | null
  ) => {
    setLocalRows(prev =>
      prev.map(r =>
        r === target
          ? { ...r, values: { ...r.values, [key]: value } }
          : r
      )
    );
  };

  function addRow() {
    setLocalRows(prev => {
      let targetYear =
        filterYear !== 'all' ? filterYear : new Date().getFullYear();
      if (filterYear !== 'all') {
        const seasonsInYear = new Set(
          prev
            .filter(r => r.intYear === filterYear)
            .map(r => r.strSeason)
        );

        // If both seasons already exist → fallback to current year
        if (seasonsInYear.size >= 2) {
          targetYear = new Date().getFullYear();
        }
      }
      const usedSeasons = new Set(
        prev.filter(r => r.intYear === targetYear).map(r => r.strSeason)
      );

      const season: 'Summer' | 'Winter' =
        !usedSeasons.has('Summer') ? 'Summer' : 'Winter';

      const newRow: LTESurvey = {
        intYear: targetYear,
        strSeason: season,
        datMeasuredAt: null,
        values: { S: null, M: null, L: null },
        strRemark: '',
      };

      setFilterYear(filterYear !== 'all' ? targetYear : 'all');
      setFilterSeason('all');

      return [newRow, ...prev];
    });
  }

  /* ---------------------------
   Diff logic
---------------------------- */
  const originalMap = new Map(
    originalRows.filter(r => r.intId).map(r => [r.intId!, r])
  );

  const currentIds = new Set(localRows.map(r => r.intId).filter(Boolean));

  const toAdd = localRows.filter(r => !r.intId);
  const toDelete = originalRows.filter(
    r => r.intId && !currentIds.has(r.intId)
  );

  const toUpdate = localRows.filter(r => {
    if (!r.intId) return false;
    const original = originalMap.get(r.intId);
    return original && !isSameSurvey(r, original);
  });


  /* ----------------------------------------------------------
     Save
  ----------------------------------------------------------- */
  async function handleRequestDelete(row: LTESurvey) {
    // Ask parent for confirmation

    const ok = await dialog.confirm(
      'Remove LTE Survey',
      `Remove ${row.intYear} ${row.strSeason}?`,
      { variant: 'warning' }
    );
    if (!ok) return;

    // Remove locally (draft phase only)
    setLocalRows(prev =>
      prev.filter(r =>
        row.intId
          ? r.intId !== row.intId
          : r !== row
      )
    );
  }

  async function handleSave() {
    if (hasDuplicates) return;

    setSaving(true);

    const errors: LTESaveError[] = [];

    // ADD
    for (const r of toAdd) {
      try {
        await onAdd(r);
      } catch (e) {
        errors.push(e as LTESaveError);
      }
    }

    // UPDATE
    for (const r of toUpdate) {
      try {
        await onUpdate(r.intId!, r);
      } catch (e) {
        errors.push(e as LTESaveError);
      }
    }

    // DELETE
    for (const r of toDelete) {
      try {
        await onDelete(r.intId!, r);
      } catch (e) {
        errors.push(e as LTESaveError);
      }
    }

    setSaving(false);

    // failures
    if (errors.length > 0) {
      await dialog.alert(
        'Save Failed',
        <ul className="list-disc pl-5 text-sm space-y-1">
          {errors.map((e, i) => (
            <li key={i}>
              <strong>{e.action.toUpperCase()}</strong>
              {e.year && ` ${e.year}`}
              {e.season && ` (${e.season})`}
              : {e.message}
            </li>
          ))}
        </ul>,
        'error'
      );
      throw errors; // parent will show ONE dialog
    }

    // success
    await onSaved();
    onClose();
  }

  /* ============================================================
     Render
  ============================================================ */
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[10050] bg-black/40 flex items-center justify-center">
      <div className="bg-white rounded-xl w-[95vw] max-w-7xl max-h-[95vh] flex flex-col shadow-xl">

        {/* Header */}
        <div className="px-6 py-4 border-b flex justify-between items-center">
          <h3 className="text-xl font-semibold text-gray-800">
            Edit LTE Surveys
          </h3>
          <button onClick={onClose}>✕</button>
        </div>

        {/* Filters */}
        <div className="px-6 py-2 border-b flex items-center gap-3 text-sm">
          <div className="flex items-center gap-1.5">
            <span className="text-gray-500">Year</span>
            <select
              className="border rounded px-2 py-1"
              value={filterYear}
              onChange={e =>
                setFilterYear(
                  e.target.value === 'all'
                    ? 'all'
                    : Number(e.target.value)
                )
              }
            >
              <option value="all">All</option>
              {yearOptions.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-gray-500">Season</span>
            <select
              className="border rounded px-2 py-1"
              value={filterSeason}
              onChange={e => setFilterSeason(e.target.value as any)}
            >
              <option value="all">All</option>
              <option value="Summer">Summer</option>
              <option value="Winter">Winter</option>
            </select>
          </div>

          <div className="flex-1" />

          <button
            onClick={addRow}
            className="inline-flex items-center gap-1.5 text-green-700 font-medium hover:text-green-900"
          >
            <FaPlus />
            Add LTE
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto px-6 py-5 space-y-4">
          {displayRows.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-center text-gray-500">
              <p className="text-sm mb-4">
                {filterYear !== 'all' && filterSeason !== 'all'
                  ? `No LTE surveys for ${filterYear} (${filterSeason}).`
                  : filterYear !== 'all'
                    ? `No LTE surveys for ${filterYear}.`
                    : filterSeason !== 'all'
                      ? `No LTE surveys for ${filterSeason}.`
                      : 'No LTE surveys found.'}
              </p>

              <button
                onClick={addRow}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md
                   bg-green-600 text-white hover:bg-green-700"
              >
                <FaPlus />
                Add Survey
              </button>
            </div>
          )}

          {displayRows.map((row, idx) => {

            const isDuplicate = duplicateKeys.has(
              `${row.intYear}-${row.strSeason}`
            );

            return (
              <div
                key={idx}
                className={`rounded-xl p-5 shadow-sm  ${isDuplicate
                  ? 'border border-red-400 bg-red-50/40'
                  : !row.intId
                    ? 'border border-green-300 bg-green-50/40'
                    : 'border border-gray-200 bg-white'}`}
              >
                {/* Header */}
                <div className="flex items-center gap-3 mb-3">
                  <input
                    type="number"
                    className="border rounded px-2 h-9 w-24"
                    value={row.intYear}
                    onChange={e => {
                      updateRow(row, { intYear: Number(e.target.value) });
                      setFilterYear(filterYear !== 'all' ? Number(e.target.value) : 'all');
                    }
                    }
                  />

                  <select
                    className="border rounded px-2 h-9"
                    value={row.strSeason ?? ''}
                    onChange={e =>
                      updateRow(row, { strSeason: e.target.value })
                    }
                  >
                    <option>Summer</option>
                    <option>Winter</option>
                  </select>

                  <input
                    type="date"
                    className="border rounded px-2 h-9"
                    value={toDateInputValue(row.datMeasuredAt)}
                    onChange={e =>
                      updateRow(row, {
                        datMeasuredAt: fromDateInputValue(e.target.value),
                      })
                    }
                  />

                  {isDuplicate && (
                    <span className="px-2 py-0.5 text-xs rounded-full bg-red-100 text-red-700 border border-red-300">
                      Duplicate Year & Season
                    </span>
                  )}

                  {!row.intId && !isDuplicate && (
                    <span className="px-2 py-0.5 text-xs rounded-full bg-green-100 text-green-700 border border-green-300">
                      New
                    </span>
                  )}

                  <button
                    onClick={() =>
                      handleRequestDelete(row)
                    }
                    className="ml-auto text-red-600 hover:text-red-800"
                  >
                    <FaTrash />
                  </button>
                </div>

                {/* Values */}
                <div className="grid grid-cols-3 gap-3">
                  {(['S', 'M', 'L'] as const).map(k => (
                    <div key={k}>
                      <label className="block text-xs text-gray-500 mb-1">
                        {LTE_LABELS[k]}
                      </label>
                      <input
                        type="number"
                        className="w-full border rounded px-2 py-1"
                        value={row.values[k] ?? ''}
                        onChange={e =>
                          updateValue(
                            row,
                            k,
                            e.target.value === ''
                              ? null
                              : Number(e.target.value)
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
                {/* Remark */}
                <textarea
                  placeholder="Remark"
                  className="mt-4 border rounded-md px-3 py-2 w-full text-sm"
                  value={row.strRemark ?? ''}
                  onChange={e =>
                    updateRow(row, { strRemark: e.target.value })
                  }
                />
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t flex justify-end gap-3 bg-gray-50">
          <button onClick={onClose} className="border px-4 py-2 rounded-md">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || hasDuplicates}
            className={`px-5 py-2 rounded-md text-white ${saving || hasDuplicates
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-700'
              }`}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default LTEEditModal;
