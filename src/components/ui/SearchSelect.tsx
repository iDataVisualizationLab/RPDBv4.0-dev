'use client';

import Select from 'react-select';
import { useMemo } from 'react';

type Option = {
  value: number;
  label: string;
  description?: string | null;
};

export interface SelectOption {
  intId: number;
  strName: string;
  strDescription?: string | null;
}

interface Props {
  options: SelectOption[];
  value: number | number[] | null;
  onChange: (v: number | number[] | null) => void;
  isMulti?: boolean;
  placeholder?: string;
}

export default function SearchSelect({
  options,
  value,
  onChange,
  isMulti = false,
  placeholder
}: Props) {

  /* =========================
     Build select options
  ========================= */
  const selectOptions: Option[] = useMemo(
    () =>
      options.map(o => ({
        value: o.intId,
        label: o.strName,
        description: o.strDescription ?? null
      })),
    [options]
  );

  /* =========================
     Map VALUE → OPTION(S)
  ========================= */
  const selected = useMemo(() => {
    if (value == null) return null;

    if (isMulti && Array.isArray(value)) {
      return selectOptions.filter(o => value.includes(o.value));
    }

    if (!isMulti && typeof value === 'number') {
      return selectOptions.find(o => o.value === value) ?? null;
    }

    return null;
  }, [value, isMulti, selectOptions]);

  return (
    <Select
      options={selectOptions}
      value={selected}
      isMulti={isMulti}
      isSearchable
      isClearable
      placeholder={placeholder ?? "Select..."}

      /* =========================
         Modal-safe dropdown
      ========================= */
      menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
      menuPosition="fixed"
      styles={{
        menuPortal: base => ({ ...base, zIndex: 10050 })
      }}

      /* =========================
         Tooltip label
      ========================= */
      formatOptionLabel={(opt, { context }) => (
        <div title={opt.description || undefined} className="flex flex-col">
          <span>{opt.label}</span>
          {context === 'menu' && opt.description && (
            <span className="text-xs text-gray-400">
              {opt.description}
            </span>
          )}
        </div>
      )}

      onChange={(v) => {
        if (!v) {
          onChange(null);
          return;
        }

        if (isMulti) {
          onChange((v as Option[]).map(x => x.value));
        } else {
          onChange((v as Option).value);
        }
      }}

      classNamePrefix="react-select"
    />
  );
}
