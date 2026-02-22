'use client';

import AsyncSelect from 'react-select/async';
import { useMemo, useEffect, useState } from 'react';
import { searchHighways } from '@/lib/api/db';

type HighwayOption = {
  value: number;
  label: string;
};

interface Props {
  value: number | null;
  label: string | null;   // only for init
  onChange: (v: number | null) => void;
}

function normalizeHighwayCode(v: string) {
  return v.trim().toUpperCase();
}

export default function HighwaySearchSelect({ value, label, onChange }: Props) {

  /* ======================================================
     LOCAL selected option (label only needed once)
  ====================================================== */
  const [selected, setSelected] = useState<HighwayOption | null>(
    value !== null && label
      ? { value, label }
      : null
  );

  /* ======================================================
     Sync ONLY when value changes externally (e.g. load form)
  ====================================================== */
  useEffect(() => {
    if (value === null) {
      setSelected(null);
      return;
    }

    // If ID changed but label is missing, keep old label
    setSelected(prev =>
      prev?.value === value
        ? prev
        : { value, label: label ?? prev?.label ?? '' }
    );
  }, [value, label]);

  /* ======================================================
     Async loader
  ====================================================== */
  const loadOptions = useMemo(
    () => async (inputValue: string): Promise<HighwayOption[]> => {
      if (!inputValue || inputValue.trim().length < 2) return [];

      const res = await searchHighways(normalizeHighwayCode(inputValue));

      return res.map((h: any) => ({
        value: h.intId,
        label: h.strName
      }));
    },
    []
  );

  return (
    <AsyncSelect<HighwayOption, false>
      cacheOptions
      loadOptions={loadOptions}
      value={selected}

      onChange={opt => {
        setSelected(opt ?? null);
        onChange(opt?.value ?? null);
      }}

      isClearable
      isSearchable
      placeholder="Search highway…"

      /* modal-safe */
      menuPortalTarget={typeof window !== 'undefined' ? document.body : null}
      menuPosition="fixed"
      styles={{
        menuPortal: base => ({ ...base, zIndex: 10050 })
      }}

      classNamePrefix="react-select"
    />
  );
}
