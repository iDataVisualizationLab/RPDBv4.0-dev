'use client';

interface DatePrecisionInputProps {
  dateValue: string | null;
  precision: 'Y' | 'M' | 'D';
  onDateChange: (value: string) => void;
  onPrecisionChange: (p: 'Y' | 'M' | 'D') => void;
}

const DatePrecisionInput: React.FC<DatePrecisionInputProps> = ({
  dateValue,
  precision,
  onDateChange,
  onPrecisionChange
}) => {

  function displayValue(): string {
    if (!dateValue) return '';
    if (precision === 'Y') return dateValue.slice(0, 4);
    if (precision === 'M') return dateValue.slice(0, 7);
    return dateValue;
  }

  function normalizeInput(v: string): string {
    if (!v) return '';
    if (precision === 'Y') return `${v}-01-01`;
    if (precision === 'M') return `${v}-01`;
    return v;
  }

  function renderInput() {
    // YEAR
    if (precision === 'Y') {
      return (
        <input
          type="number"
          min={1900}
          max={2100}
          step={1}
          placeholder="YYYY"
          value={displayValue()}
          onChange={e => onDateChange(normalizeInput(e.target.value))}
          className="flex-1 border rounded px-2 py-1"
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
          className="flex-1 border rounded px-2 py-1"
        />
      );
    }

    // FULL DATE
    return (
      <input
        type="date"
        value={displayValue()}
        onChange={e => onDateChange(e.target.value)}
        className="flex-1 border rounded px-2 py-1"
      />
    );
  }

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
