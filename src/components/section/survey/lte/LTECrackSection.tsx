import React from "react";
import BarChart from "@/components/chart/BarChart";
import { LTEChartRow } from "../LTECard";

const LTECrackSection: React.FC<{ data?: LTEChartRow[] }> = ({ data }) => {
  const hasData =
    data?.some(d =>
      [d.S, d.M, d.L].some(v => typeof v === "number" && v > 0)
    ) ?? false;

  return (
    <div className="border rounded-md p-3">
      <h5 className="font-medium text-gray-700 mb-2">
        LTE by Crack Spacing
      </h5>

      {hasData ? (
        <BarChart
          title="LTE by Crack Spacing"
          labels={data!.map(d => d.Year.toString())}
          dataSets={[
            { label: "Small", data: data!.map(d => d.S) },
            { label: "Medium", data: data!.map(d => d.M) },
            { label: "Large", data: data!.map(d => d.L) },
          ]}
        />
      ) : (
        <p className="text-gray-500 italic text-sm">
          No LTE data based on crack spacing available.
        </p>
      )}
    </div>
  );
};

export default LTECrackSection;
