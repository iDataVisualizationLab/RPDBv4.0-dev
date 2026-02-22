"use client";
import React, { useEffect, useState, useRef } from 'react';
import { fetchProxy, getDeflectionSurveysBySectionDataId } from '@/lib/api';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  type ChartOptions,
  type ChartData,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip);

const toNumOrNull = (v: unknown): number | null => {
  if (v === "" || v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

// Seasonal color palettes matching the main chart
type SeasonalColorKey = 'SUMMER_EVEN' | 'SUMMER_ODD' | 'WINTER_EVEN' | 'WINTER_ODD';

const SEASONAL_COLORS: Record<SeasonalColorKey, string[]> = {
  SUMMER_EVEN: ["#FF6B35", "#FF8C42", "#FFA552", "#FFB562", "#FFC672", "#FFD482", "#FFE092"],
  SUMMER_ODD: ["#FF8C00", "#FFA500", "#FFB300", "#FFC107", "#FFCA28", "#FFD54F", "#FFE082"],
  WINTER_EVEN: ["#1E88E5", "#2196F3", "#42A5F5", "#64B5F6", "#81C784", "#66BB6A", "#4CAF50"],
  WINTER_ODD: ["#26A69A", "#4DB6AC", "#80CBC4", "#00ACC1", "#00BCD4", "#26C6DA", "#4DD0E1"],
};

const getColor = (label: string, index: number) => {
  const lowerLabel = label.toLowerCase();
  const yearMatch = label.match(/\d{2,4}/);
  const year = yearMatch ? parseInt(yearMatch[0].slice(-2)) : null;

  let colorKey = "";
  let colorPalette: string[] = [];

  if (year !== null) {
    if (lowerLabel.includes("summer")) {
      colorKey = year % 2 === 0 ? "SUMMER_EVEN" : "SUMMER_ODD";
      colorPalette = SEASONAL_COLORS[colorKey as SeasonalColorKey];
    } else if (lowerLabel.includes("winter")) {
      colorKey = year % 2 === 0 ? "WINTER_EVEN" : "WINTER_ODD";
      colorPalette = SEASONAL_COLORS[colorKey as SeasonalColorKey];
    }
  } else {
    if (lowerLabel.includes("summer")) {
      colorKey = "SUMMER_EVEN";
      colorPalette = SEASONAL_COLORS[colorKey as SeasonalColorKey];
    } else if (lowerLabel.includes("winter")) {
      colorKey = "WINTER_EVEN";
      colorPalette = SEASONAL_COLORS[colorKey as SeasonalColorKey];
    }
  }

  if (colorPalette.length > 0) {
    const hashCode = (s: string) =>
      s.split("").reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0) | 0, 0);
    const idx = Math.abs(hashCode(`${label}-${index}`)) % colorPalette.length;
    return colorPalette[idx];
  }
  return "#888888";
};

interface MiniDeflectionChartProps {
  sectionDataId: number | null;
  resourceId: number | null;
}

const MiniDeflectionChart: React.FC<MiniDeflectionChartProps> = ({
  sectionDataId,
  resourceId, }) => {
  const [deflectionData, setDeflectionData] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

useEffect(() => {
  if (!sectionDataId || !resourceId) return;

  let mounted = true;

  (async () => {
    try {
      setLoading(true);
      setError(false);

      const rows = await getDeflectionSurveysBySectionDataId(
        sectionDataId,
        resourceId
      );

      if (mounted) setDeflectionData(rows ?? []);
    } catch {
      if (mounted) setError(true);
    } finally {
      if (mounted) setLoading(false);
    }
  })();

  return () => {
    mounted = false;
  };
}, [sectionDataId, resourceId]);

  if (loading) {
    return (
      <div className="w-24 h-10 flex items-center justify-center">
        <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error || !deflectionData || deflectionData.length === 0) {
    return (
      <div className="w-32 h-16 flex items-center justify-center text-gray-400 text-xs">
        No data
      </div>
    );
  }

/* ---------------------------------
   Build datasets EXACTLY like main card
---------------------------------- */

// 1. collect DMI keys
const dmiKeys = Array.from(
  new Set(
    deflectionData.flatMap((s: any) =>
      Object.keys(s.values ?? {}).map(Number)
    )
  )
)
  .filter(n => Number.isFinite(n))
  .sort((a, b) => a - b);

// 2. group + order (summer → winter → other)
const normalizeSeason = (s?: string | null) =>
  (s ?? '').toLowerCase();

const summer: any[] = [];
const winter: any[] = [];
const other: any[] = [];

for (const row of deflectionData) {
  const season = normalizeSeason(row.strSeason);
  if (season.includes('summer')) summer.push(row);
  else if (season.includes('winter')) winter.push(row);
  else other.push(row);
}

const ordered = [...summer, ...winter, ...other];

// 3. build chart.js datasets
const chartData: ChartData<'line'> = {
  labels: dmiKeys.map(k => String(k)),
  datasets: ordered.map((row, index) => {
    const label = `${row.strSeason}_${String(row.intYear).slice(-2)}`;

    const baseColor = getColor(label, index);

    return {
      label,
      data: dmiKeys.map(k => {
        const v = row.values?.[String(k)];
        return v == null ? null : Number(v);
      }),
      borderColor: baseColor,
      backgroundColor: baseColor,
      fill: false,
      tension: 0.4,
      pointRadius: 1,
      borderWidth: 1.5,
    };
  }),
};

  const chartOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { enabled: false },
    },
    scales: {
      x: {
        display: true,
        ticks: {
          font: {
            size: 9,
          },
          maxRotation: 0,
          autoSkip: true,
          maxTicksLimit: 5,
        },
        grid: {
          display: false,
        },
      },
      y: {
        display: true,
        ticks: {
          font: {
            size: 9,
          },
          maxTicksLimit: 4,
        },
        grid: {
          display: false,
        },
      },
    },
    elements: {
      line: { borderJoinStyle: 'round' },
      point: { hitRadius: 0 },
    },
    interaction: { mode: 'nearest', intersect: false },
  };

return (
  <div className="w-32 h-14 relative group cursor-help">
    <Line data={chartData} options={chartOptions} />

    {/* Tooltip on hover */}
    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block bg-gray-900 text-white text-xs rounded py-1 px-2 whitespace-nowrap z-50 pointer-events-none shadow-lg">
      {ordered.length} survey{ordered.length !== 1 ? "s" : ""} tracked

      <div className="text-[10px] opacity-80 mt-0.5">
        {summer.length} summer, {winter.length} winter
        {other.length ? `, ${other.length} other` : ""}
      </div>

      <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
    </div>
  </div>
);
};

export default MiniDeflectionChart;
