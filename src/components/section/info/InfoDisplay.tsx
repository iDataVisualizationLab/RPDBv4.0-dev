'use client';

import React, { useEffect, useState } from 'react';
import { getSectionDataById } from '@/lib/api';
import {
  SECTION_LAYOUT,
  FIELD_LABELS,
  SectionField,
  getDisplayValue
} from './sectionLayout';
import { mapSectionToPavement } from '@/components/section/info/sectionToPavement';
import PavementVisualization from '@/components/pavement/PavementVisualization';
import { toTitleCase } from '@/lib/ui/format';
import { FaEdit } from 'react-icons/fa';
import InfoEditModal from './InfoEditModal';
import { useDialog } from '@/context/ModalContext';
import { usePermission } from '@/hooks/usePermission';

interface InfoDisplayProps {
  sectionDataId: number | null;
  name?: string;
  resourceId: number | null;
}

const DEFAULT_HIDDEN_KEYS = ['GeoWKT', 'GeoType'];

/* ======================================================
   Helpers
====================================================== */

function formatDateWithPrecision(
  dateValue: string | null,
  precision?: string | null
): string {
  if (!dateValue) return '';

  const [year, month, day] = dateValue.split('-');

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const monthIndex = month ? parseInt(month, 10) - 1 : -1;
  const monthText =
    monthIndex >= 0 && monthIndex < 12
      ? monthNames[monthIndex]
      : month;

  switch (precision) {
    case 'Y':
      return year;
    case 'M':
      return `${monthText} ${year}`;
    case 'D':
      return `${monthText} ${parseInt(day, 10)}, ${year}`;
    default:
      return dateValue;
  }
}

function hasValue(value: any): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string' && value.trim() === '') return false;
  if (value === 'N/A') return false;
  return true;
}

function hasAnyValue(row: Record<string, any>, fields: SectionField[]) {
  return fields.some(field => {
    const v = getDisplayValue(row, field);
    return hasValue(v);
  });
}

function renderValue(value: any) {
  if (value === null || value === undefined) return '—';

  // ===== lookup-multi objects =====
  if (Array.isArray(value)) {
    if (value.length === 0) return '—';

    return (
      <ul className="list-disc pl-4 space-y-0.5">
        {value.map((item, idx) => (
          <li key={idx}>
            {item?.strName ?? item?.Name ?? JSON.stringify(item)}
          </li>
        ))}
      </ul>
    );
  }

  // ===== single object =====
  if (typeof value === 'object') {
    return value?.strName ?? value?.Name ?? JSON.stringify(value);
  }

  return String(value);
}

/* ======================================================
   Component
====================================================== */

const InfoDisplay: React.FC<InfoDisplayProps> = ({
  sectionDataId,
  name,
  resourceId
}) => {
  const [row, setRow] = useState<Record<string, any> | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const { can, loading: permLoading } = usePermission();
  const dialog = useDialog();
  const canView = can('view', resourceId);
  const canCreate = can('create', resourceId);
  const canUpdate = can('update', resourceId);
  const canDelete = can('delete', resourceId);


  useEffect(() => {
    if (!sectionDataId) return;
    getSectionDataById(sectionDataId).then(setRow);
  }, [sectionDataId]);

  if (!row) return null;

  const pavement = mapSectionToPavement(row);

  return (
    <>
      <div className="p-4 border border-gray-200 rounded-lg mt-2 bg-white shadow-sm">

        {/* Header */}
        <div className="flex justify-between items-center border-b pb-2 mb-4">
          <h4 className="font-semibold text-lg text-blue-700">
            Section Information
          </h4>
          {canUpdate && (
            <>
              <button
                onClick={() => setEditOpen(true)}
                className="px-2.5 py-1 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 flex items-center gap-1"
              >
                <FaEdit size={12} />
                Edit Section
              </button>
              {/* Edit Modal */}
              <InfoEditModal
                open={editOpen}
                sectionData={row}
                onClose={() => setEditOpen(false)}
                onSaved={async () => {
                  try {
                    const row = await getSectionDataById(sectionDataId as number);
                    setRow(row);

                    setEditOpen(false);

                    await dialog.alert(
                      'Section Saved',
                      'Section information was saved successfully.',
                      'success'
                    );
                  } catch (err) {
                    console.error(err);

                    await dialog.alert(
                      'Refresh Failed',
                      err instanceof Error
                        ? err.message
                        : 'Section was saved, but failed to refresh data.',
                      'warning'
                    );
                  }
                }}

              />
            </>)}
        </div>

        {/* ============================
           TEXT SECTIONS
        ============================ */}
        {SECTION_LAYOUT.map(section => {
          if (!hasAnyValue(row, section.fields)) return null;
          return (
            <div key={section.title} className="mb-4">
              <h4 className="font-semibold text-gray-700 mb-2">
                {section.title}
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                {section.fields.map(field => {
                  if (field.hideInDisplay) return null;
                  if (DEFAULT_HIDDEN_KEYS.includes(field.key)) return null;

                  let value = getDisplayValue(row, field);

                  if (!hasValue(value)) return null;

                  // Date with precision
                  if (field.type === 'date') {
                    const precisionKey =
                      field.key === 'datConstructionDate'
                        ? 'chrConstructionDatePrecision'
                        : field.key === 'datConductedDate'
                          ? 'chrConductedDatePrecision'
                          : undefined;

                    value = formatDateWithPrecision(
                      value,
                      precisionKey ? row[precisionKey] : undefined
                    );
                  }

                  // Title case
                  if (field.titleCase && typeof value === 'string') {
                    value = toTitleCase(value);
                  }

                  return (
                    <div
                      key={field.key}
                      className="flex gap-2 text-sm leading-tight"
                    >
                      <span className="text-gray-500 font-medium whitespace-nowrap">
                        {FIELD_LABELS[field.key] ?? field.key}:
                      </span>
                      <span className="text-gray-800 break-words">
                        {renderValue(value)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* ============================
           PAVEMENT VISUAL
        ============================ */}
        <h4 className="font-semibold text-gray-700 mb-2">
          Pavement Information
        </h4>
        <PavementVisualization
          layers={pavement.layers}
          pavementTypes={pavement.pavementTypes}
          pavementThickness={pavement.pavementThickness}
          showPavementThickness={pavement.showPavementThickness}
        />
      </div>


    </>
  );
};

export default InfoDisplay;
