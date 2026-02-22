"use client";
import React, { useEffect, useState } from 'react';
import { fetchProxy, getLTESurveysBySectionDataId, LTESurvey } from '@/lib/api';
import { usePathname } from 'next/navigation';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  type ChartOptions,
  type ChartData,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

interface Props {
  sectionDataId: number | null;
  resourceId: number | null;
}

const MiniLTESeasonChart: React.FC<Props> = ({
  sectionDataId,
  resourceId,
}) => {
  const [lteData, setLteData] = useState<LTESurvey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  /* -----------------------------
     Fetch from DB (NOT JSON)
  ------------------------------ */
  useEffect(() => {
    if (!sectionDataId || !resourceId) return;

    let mounted = true;

    (async () => {
      try {
        setLoading(true);
        setError(false);

        const rows = await getLTESurveysBySectionDataId(
          sectionDataId,
          resourceId
        );

        if (mounted) setLteData(rows ?? []);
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

  /* -----------------------------
     Loading / empty states
  ------------------------------ */
  if (loading) {
    return (
      <div className="w-24 h-10 flex items-center justify-center">
        <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error || !lteData.length) {
    return (
      <div className="w-32 h-16 flex items-center justify-center text-gray-400 text-xs">
        No data
      </div>
    );
  }
  /* ---------------------------------
     Aggregate seasons per year (same as LTECard)
  ---------------------------------- */

  const avg = (arr: number[]) =>
    arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

  const yearMap = new Map<
    number,
    { Winter: number[]; Summer: number[] }
  >();

  for (const r of lteData) {
    if (!yearMap.has(r.intYear)) {
      yearMap.set(r.intYear, { Winter: [], Summer: [] });
    }

    const acc = yearMap.get(r.intYear)!;

    // season average = avg(S,M,L)
    const seasonAvg = avg(
      [r.values.S, r.values.M, r.values.L].filter(
        v => typeof v === "number"
      ) as number[]
    );

    if (seasonAvg != null) {
      if (r.strSeason?.toLowerCase().includes("winter"))
        acc.Winter.push(seasonAvg);

      if (r.strSeason?.toLowerCase().includes("summer"))
        acc.Summer.push(seasonAvg);
    }
  }

  const chartRows = Array.from(yearMap.entries())
    .map(([year, v]) => ({
      Year: year,
      Winter: avg(v.Winter),
      Summer: avg(v.Summer),
    }))
    .sort((a, b) => a.Year - b.Year);

  /* ---------------------------------
     empty check
  ---------------------------------- */

  const hasData = chartRows.some(
    r => (r.Winter ?? 0) > 0 || (r.Summer ?? 0) > 0
  );

  if (!hasData) {
    return (
      <div className="w-32 h-16 flex items-center justify-center text-gray-400 text-xs">
        No data
      </div>
    );
  }

  /* ---------------------------------
     Chart.js data
  ---------------------------------- */

  const chartData: ChartData<'bar'> = {
    labels: chartRows.map(r => String(r.Year)),
    datasets: [
      {
        label: 'Winter',
        data: chartRows.map(r => r.Winter ?? 0),
        backgroundColor: '#1565C0',
        borderColor: '#1565C0',
        borderWidth: 1,
      },
      {
        label: 'Summer',
        data: chartRows.map(r => r.Summer ?? 0),
        backgroundColor: '#FF3D00',
        borderColor: '#FF3D00',
        borderWidth: 1,
      },
    ],
  };

  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        enabled: false,
      },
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
        beginAtZero: true,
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
    datasets: {
      bar: {
        barPercentage: 0.9,
        categoryPercentage: 0.8,
      },
    },
    animation: {
      duration: 0,
    },
  };

  return (
    <div className="w-32 h-14 relative group cursor-help">
      <Bar data={chartData} options={options} />

      {/* Tooltip on hover */}
      <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 hidden group-hover:block bg-gray-900 text-white text-xs rounded py-1 px-2 whitespace-nowrap z-50 pointer-events-none shadow-lg">
        LTE by Season
        <div className="text-[10px] opacity-80 mt-0.5">
          {lteData.length} year{lteData.length !== 1 ? 's' : ''} tracked
        </div>
        <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
      </div>
    </div>
  );
};

export default MiniLTESeasonChart;
