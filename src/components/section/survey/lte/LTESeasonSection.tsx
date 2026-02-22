import React from "react";
import BarChart from "@/components/chart/BarChart";
import { LTEChartRow } from "../LTECard";

const LTESeasonSection: React.FC<{ data?: LTEChartRow[] }> = ({ data }) => {
  const hasData =
    data?.some(d =>
      [d.Winter, d.Summer].some(v => typeof v === "number" && v > 0)
    ) ?? false;

  return (
    <div className="border rounded-md p-3">
      <h5 className="font-medium text-gray-700 mb-2">
        LTE by Season
      </h5>

      {hasData ? (
        <BarChart
          title="LTE by Season"
          labels={data!.map(d => d.Year.toString())}
          dataSets={[
            { label: "Winter", data: data!.map(d => d.Winter) },
            { label: "Summer", data: data!.map(d => d.Summer) },
          ]}
        />
      ) : (
        <p className="text-gray-500 italic text-sm">
          No LTE data based on season available.
        </p>
      )}
    </div>
  );
};

export default LTESeasonSection;
