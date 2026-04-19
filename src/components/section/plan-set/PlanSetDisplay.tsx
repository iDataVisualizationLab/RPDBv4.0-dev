'use client';

import React, { useEffect, useState } from 'react';
import { FaEdit, FaDownload } from 'react-icons/fa';

import { usePermission } from '@/hooks/usePermission';
import { useDialog } from '@/context/ModalContext';

import PlanSetEditModal from './PlanSetEditModal';
import {
  unlinkPlanSetFromSectionData,
  getAssetsBySectionDataId,
  getAssets,
  addAsset,
  updateAsset,
  deleteSectionDataAsset,
  getCSJsByPlanSet,
  SectionDataAsset
} from '@/lib/api';
import { routeDownload } from '@/config';

interface PlanSetDisplayProps {
  sectionDataId: number | null;
  name?: string;
  resourceId: number | null;
}

const PlanSetDisplay: React.FC<PlanSetDisplayProps> = ({
  sectionDataId,
  name,
  resourceId,
}) => {
  const [planSets, setPlanSets] = useState<SectionDataAsset[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  const { can, loading: loadingPerms } = usePermission();
  const dialog = useDialog();

  const canView = !!resourceId && can('view', resourceId);
  const canCreate = !!resourceId && can('create', resourceId);
  const canUpdate = !!resourceId && can('update', resourceId);

  /* ============================================================
     Load plan sets
  ============================================================ */

  useEffect(() => {
    if (!sectionDataId || !canView) {
      setPlanSets([]);
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        setLoadingData(true);

        // Get PLANSET assets linked to SectionData
        const assets = await getAssetsBySectionDataId(
          sectionDataId!,
          resourceId!,
          "PLANSET",
          false
        );

        // // Load CSJs per PlanSet (asset)
        // const withCSJs = await Promise.all(
        //   (assets ?? []).map(async (ps: SectionDataAsset) => {
        //     const csjs = await getCSJsByPlanSet({
        //       planSetId: ps.intId,   // assetId
        //       resourceId: resourceId!,
        //     });

        //     return {
        //       ...ps,
        //       CSJs: csjs ?? [],
        //     };
        //   })
        // );

        if (!cancelled) setPlanSets(assets);

      } catch (err) {
        console.error("Failed to load plan sets", err);
        if (!cancelled) setPlanSets([]);
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    };


    load();
    return () => { cancelled = true; };
  }, [sectionDataId, canView, resourceId]);

  if (loadingPerms || loadingData) {
    return <div className="p-4 text-gray-500">Loading plan sets…</div>;
  }

  if (!canView) {
    return <div className="p-4 text-gray-500">You do not have permission to view plan sets.</div>;
  }

  return (
    <div className="p-4 border border-gray-200 rounded-lg mt-2 bg-white shadow-sm">

      {/* Header */}
      <div className="flex justify-between items-center border-b pb-2 mb-4">
        <h4 className="font-semibold text-lg text-blue-700">
          Plan Sets
        </h4>

        {(canCreate || canUpdate) && (
          <>
            <button
              onClick={() => setEditOpen(true)}
              className="px-2.5 py-1 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 flex items-center gap-1"
            >
              <FaEdit size={12} />
              Edit Plan Sets
            </button>

            <PlanSetEditModal
              isOpen={editOpen}
              resourceId={resourceId!}
              onClose={() => setEditOpen(false)}
              sectionDataId={sectionDataId as number}
              planSets={planSets}

              /* ============================
                 ADD (Asset = PLANSET)
              ============================ */
              onAdd={async ps => {
                try {
                  await addAsset(
                    resourceId!,
                    {
                      strAssetTypeCode: "PLANSET",
                      strName: ps.strName,
                      strUrlPath: ps.strUrlPath ?? null,
                      strFilePath: ps.strFilePath ?? null,
                      strImgPath: null,
                      strContentHash: null,
                      strResearchProject: null,
                      strAuthors: null,
                      strOrganization: null,
                      datAssetDate: null,
                      chrAssetDatePrecision: null,
                      strRemark: ps.strRemark ?? null,
                      resourceId: resourceId!,
                      csjs: ps.CSJs?.map(c => c.intId).filter((id): id is number => id !== undefined) || null,
                    });

                  await dialog.alert(
                    "Plan Set Created",
                    <>Plan Set <strong>{ps.strName}</strong> was created successfully.</>,
                    "success"
                  );
                } catch (err) {
                  console.error(err);
                  await dialog.alert(
                    "Error",
                    "Failed to create plan set.",
                    "error"
                  );
                }
              }}

              /* ============================
                 UPDATE (Asset only)
              ============================ */
              onUpdate={async (assetId, ps) => {
                try {
                  await updateAsset(
                    resourceId!,
                    {
                      intId: assetId,
                      strName: ps.strName,
                      strFilePath: ps.strFilePath ?? null,
                      strUrlPath: null,
                      strImgPath: null,
                      strContentHash: null,
                      strResearchProject: null,
                      strAuthors: null,
                      strOrganization: null,
                      datAssetDate: null,
                      chrAssetDatePrecision: null,
                      strRemark: ps.strRemark ?? null,
                      csjs: ps.CSJs?.map(c => c.intId).filter((id): id is number => id !== undefined) || null,
                    });

                  await dialog.alert(
                    "Plan Set Updated",
                    <>Plan Set <strong>{ps.strName}</strong> was updated successfully.</>,
                    "success"
                  );
                } catch (err) {
                  console.error(err);
                  await dialog.alert(
                    "Error",
                    "Failed to update plan set.",
                    "error"
                  );
                }
              }}

              /* ============================
                 DELETE (unlink from SectionData)
              ============================ */
              onDelete={async ps => {
                const ok = await dialog.confirm(
                  "Remove Plan Set",
                  `Remove "${ps.strName}"?`,
                  { variant: "warning" }
                );
                if (!ok) return;

                try {
                  await deleteSectionDataAsset(
                    ps.intId,            // assetId
                    sectionDataId!,      // sectionDataId
                    resourceId!          // resourceId
                  );

                  await dialog.alert(
                    "Plan Set Removed",
                    <>Plan Set <strong>{ps.strName}</strong> was removed successfully.</>,
                    "success"
                  );
                } catch (err) {
                  console.error(err);
                  await dialog.alert(
                    "Error",
                    "Failed to remove plan set.",
                    "error"
                  );
                }
              }}

              /* ============================
                 REFRESH
              ============================ */
              onRefresh={async () => {
                const rows = await getAssetsBySectionDataId(
                  sectionDataId!,
                  resourceId!
                );
                setPlanSets(rows ?? []);
              }}
            />

          </>
        )}
      </div>

      {/* Content */}
      {planSets.length === 0 ? (
        <p className="text-center text-gray-500 py-4">
          No plan sets available.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-3 text-sm font-semibold text-gray-600 border-b pb-2">
            <div>Name</div>
            <div>Construction CSJ</div>
            <div>CSJs</div>
            <div className="text-right">Download</div>
          </div>

          {planSets.map(ps => {
            const constructed = ps.CSJs?.filter(c => c.blnIsConstructed);
            const constructedText =
              constructed?.length
                ? constructed.map(c => c.strName).join(", ")
                : "—";

            const csjText =
              ps.CSJs?.length
                ? ps.CSJs.map(c => c.strName).join(", ")
                : "—";

            return (
              <div
                key={ps.intId}
                className="grid grid-cols-4 gap-3 items-center text-sm bg-gray-50 border rounded px-3 py-2"
              >
                <div className="font-medium text-gray-800">{ps.strName}</div>
                <div className="text-gray-700">{constructedText}</div>
                <div className="text-gray-600 truncate">{csjText}</div>
                <div className="text-right">
                  {ps.strFilePath ? (
                    <a
                      href={`${routeDownload}/${ps.strFilePath}`}
                      className="inline-flex items-center gap-1 bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded text-xs"
                    >
                      <FaDownload />
                      Download
                    </a>
                  ) : (
                    <span className="text-gray-400 italic text-xs">
                      Not available
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};

export default PlanSetDisplay;
