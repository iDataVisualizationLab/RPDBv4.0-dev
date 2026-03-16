"use client";

import React, { useEffect, useMemo, useState } from "react";
import { FaEdit } from "react-icons/fa";
import {
  getLTESurveysBySectionDataId,
  saveLTESurvey,
  deleteLTESurvey,
  LTESurvey,
  LTESaveError
} from "@/lib/api/database/sectiondata/lte";

import LTECrackSection from "./lte/LTECrackSection";
import LTESeasonSection from "./lte/LTESeasonSection";
import LTEEditModal from "./lte/LTEEditModal";
import { useDialog } from "@/context/ModalContext";
import { usePermission } from "@/hooks/usePermission";

type LTECardProps = {
  sectionDataId: number | null;
  name?: string;
  resourceId: number | null;
};

export type LTEChartRow = {
  Year: number;
  S: number | null;
  M: number | null;
  L: number | null;
  Winter: number | null;
  Summer: number | null;
};

const avg = (arr: number[]) =>
  arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

const LTECard: React.FC<LTECardProps> = ({
  sectionDataId,
  name,
  resourceId,
}) => {
  const [rows, setRows] = useState<LTESurvey[]>([]);
  const [loading, setLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const dialog = useDialog();
  const { can, loading: loadingPerms } = usePermission();

  const canAdd = can('create', resourceId);
  const canEdit = can('update', resourceId);

  /* Load */
  useEffect(() => {
    if (!sectionDataId || !resourceId) return;

    setLoading(true);
    getLTESurveysBySectionDataId(sectionDataId, resourceId)
      .then(setRows)
      .finally(() => setLoading(false));
  }, [sectionDataId, resourceId]);

  /* Chart aggregation */
  const chartData: LTEChartRow[] = useMemo(() => {
    const map = new Map<number, any>();

    for (const r of rows) {
      if (!r.intYear) continue;

      if (!map.has(r.intYear)) {
        map.set(r.intYear, {
          Year: r.intYear,
          S: [],
          M: [],
          L: [],
          Winter: [],
          Summer: [],
        });
      }

      const acc = map.get(r.intYear);

      if (typeof r.values.S === "number") acc.S.push(r.values.S);
      if (typeof r.values.M === "number") acc.M.push(r.values.M);
      if (typeof r.values.L === "number") acc.L.push(r.values.L);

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

    return Array.from(map.values()).map(v => ({
      Year: v.Year,
      S: avg(v.S),
      M: avg(v.M),
      L: avg(v.L),
      Winter: avg(v.Winter),
      Summer: avg(v.Summer),
    }));
  }, [rows]);

  /* CRUD handlers */
  const handleAdd = async (s: LTESurvey) => {
    try {
      await saveLTESurvey({
        sectionDataId: sectionDataId!,
        resourceId: resourceId!,
        intYear: s.intYear,
        strSeason: s.strSeason ?? null,
        datMeasuredAt: s.datMeasuredAt ?? null,
        values: s.values,
        strRemark: s.strRemark ?? null,
      });
    } catch (err) {
      throw {
        action: 'add',
        year: s.intYear,
        season: s.strSeason ?? undefined,
        message: err instanceof Error ? err.message : 'Unknown error',
      } satisfies LTESaveError;
    }
  };

  const handleUpdate = async (id: number, s: LTESurvey) => {
    try {
      await saveLTESurvey({
        sectionDataId: sectionDataId!,
        resourceId: resourceId!,
        lteId: id,
        intYear: s.intYear,
        strSeason: s.strSeason ?? null,
        datMeasuredAt: s.datMeasuredAt ?? null,
        values: s.values,
        strRemark: s.strRemark ?? null,
      });
    } catch (err) {
      throw {
        action: 'update',
        id,
        year: s.intYear,
        season: s.strSeason ?? undefined,
        message: err instanceof Error ? err.message : 'Unknown error',
      } satisfies LTESaveError;
    }
  };

  const handleDelete = async (id: number, s: LTESurvey) => {
    try {
      await deleteLTESurvey({
        lteId: id,
        resourceId: resourceId!,
      });
    } catch (err) {
      throw {
        action: 'delete',
        id,
        year: s.intYear,
        season: s.strSeason ?? undefined,
        message: err instanceof Error ? err.message : 'Unknown error',
      } satisfies LTESaveError;
    }
  };

  return (
    <>
      <div className="bg-white p-4 rounded-lg border shadow-sm mb-6">
        <div className="flex justify-between items-center mb-4">
          <h4 className="font-semibold text-gray-800 text-lg">LTE</h4>

          {(canAdd || canEdit) && (
            <button
              onClick={() => setEditOpen(true)}
              className="px-3 py-1 bg-blue-600 text-white rounded-md flex items-center gap-2 text-sm"
            >
              <FaEdit size={12} />
              Edit Data
            </button>
          )}
        </div>

        {loading || loadingPerms ? (
          <p className="text-gray-500 italic">Loading LTE data…</p>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            <LTECrackSection data={chartData} />
            <LTESeasonSection data={chartData} />
          </div>
        )}
      </div>

      {(canAdd || canEdit) && (
        <LTEEditModal
          open={editOpen}
          rows={rows}
          resourceId={resourceId!}
          onAdd={handleAdd}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onClose={() => setEditOpen(false)}
          onSaved={async () => {
            setEditOpen(false);

            if (!sectionDataId || !resourceId) return;

            setLoading(true);

            try {
              const rows = await getLTESurveysBySectionDataId(
                sectionDataId,
                resourceId
              );

              setRows(rows);

              await dialog.alert(
                'LTE Saved',
                'LTE surveys were saved successfully.',
                'success'
              );

            } catch (err) {
              console.error(err);

              await dialog.alert(
                'Refresh Failed',
                err instanceof Error
                  ? err.message
                  : 'LTE was saved, but failed to refresh data.',
                'warning'
              );

            } finally {
              setLoading(false);
            }
          }}
        />
      )}
    </>
  );
};

export default LTECard;