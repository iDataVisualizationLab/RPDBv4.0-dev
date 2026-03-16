'use client';

import { useEffect } from "react";

interface DatePrecisionInputProps {
  dateValue: string | null;
  precision: 'Y' | 'M' | 'D';
  onDateChange: (value: string) => void;
  onPrecisionChange: (p: 'Y' | 'M' | 'D') => void;
  invalid?: boolean;
}

const DatePrecisionInput: React.FC<DatePrecisionInputProps> = ({
  dateValue,
  precision,
  onDateChange,
  onPrecisionChange,
  invalid = false
}) => {

  const inputClass = `flex-1 border rounded px-2 py-1 ${invalid ? 'border-red-500 bg-red-50' : 'border-gray-300'}`;
  const selectClass = `border rounded px-2 py-1 text-sm ${invalid ? 'border-red-500 bg-red-50' : 'border-gray-300'}`;


  function displayValue(): string {
    if (!dateValue) return '';
    if (precision === 'Y') return dateValue.slice(0, 4);
    if (precision === 'M') return dateValue.slice(0, 7);
    return dateValue;
  }

  function normalizeInput(v: string): string {
    if (!v) return '';
    if (precision === 'Y') {
      if (v.length < 4) return v; // leave as-is so validation catches it
      return `${v}-01-01`;
    }
    if (precision === 'M') return `${v}-01`;
    return v;
  }

  function renderInput() {
    // YEAR
    if (precision === 'Y') {
      return (
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="YYYY"
          value={displayValue()}
          onChange={e => {
            const v = e.target.value.replace(/\D/g, '');
            onDateChange(v); // store raw year while typing
          }}
          onBlur={e => {
            const v = e.target.value.replace(/\D/g, '');
            if (v) onDateChange(normalizeInput(v)); // only pad to YYYY-01-01 on blur
          }}
          className={inputClass}
        />
      );
    }
    // YEAR + MONTH
    if (precision === 'M') {
      return (
        <input
          type="month"
          value={displayValue()}
          onChange={e => onDateChange(normalizeInput(e.target.value))}
          className={inputClass}
        />
      );
    }

    // FULL DATE
    return (
      <input
        type="date"
        value={displayValue()}
        onChange={e => onDateChange(e.target.value)}
        className={inputClass}
      />
    );
  }
  // Init precision on mount (in case user doesn't change it and it's needed for validation)
  useEffect(() => {
    onPrecisionChange(precision);
  }, [])
  return (
    <div className="flex gap-2">
      <select
        value={precision}
        onChange={e => onPrecisionChange(e.target.value as 'Y' | 'M' | 'D')}
        className="border rounded px-2 py-1 text-sm"
      >
        <option value="Y">Year</option>
        <option value="M">Year & Month</option>
        <option value="D">Full Date</option>
      </select>

      {renderInput()}
    </div>
  );
};

export default DatePrecisionInput;
