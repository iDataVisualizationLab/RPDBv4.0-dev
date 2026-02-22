'use client';
import React, { use, useEffect, useState } from 'react';
import { FaEdit, FaFileAlt } from 'react-icons/fa';
import ReportEditModal from './ReportEditModal';
import { API_GET_PROXY, getAssetsBySectionDataId } from "@/lib/api";
import {
  uploadReport,
  addAsset,
  updateAsset,
  deleteAsset,
  getAssetByResource
} from "@/lib/api";
import { useDialog } from '@/context/ModalContext';
import { usePermission } from '@/hooks/usePermission';
import type { Report } from '@/types/report';

interface ReportDisplayProps {
  sectionDataId: number | null;
  name?: string;
  resourceId: number | null;
}

const ReportDisplay: React.FC<ReportDisplayProps> = ({
  sectionDataId,
  name,
  resourceId,
}) => {
  const [editOpen, setEditOpen] = useState(false);
  const [localReports, setLocalReports] = useState<Report[]>([]);
  const { can, loading: permLoading } = usePermission();
  const [hasReportInSectionData, setHasReportInSectionData] = useState(false);
  const dialog = useDialog();
  const canView = can('view', resourceId);
  const canCreate = can('create', resourceId);
  const canUpdate = can('update', resourceId);
  const canDelete = can('delete', resourceId);

async function refreshReports() {
  if (!canView || !resourceId) {
    setLocalReports([]);
    return;
  }

  try {
    const [resourceReports, sectionDataReports] = await Promise.all([
      getAssetByResource(resourceId),
      sectionDataId
        ? getAssetsBySectionDataId(sectionDataId, resourceId, "REPORT")
        : Promise.resolve([])
    ]);
    if (sectionDataReports.length > 0) {
      setHasReportInSectionData(true);
    } else {
      setHasReportInSectionData(false);
    }
    // Just concatenate
    const combined = [
      ...resourceReports,
      ...sectionDataReports
    ];

    setLocalReports(combined);

  } catch (err) {
    console.error("Failed to load reports:", err);
    setLocalReports([]);
  }
}
  useEffect(() => {
    refreshReports();
  }, []);

  const handleUpload = async (file: File | null, link: string | null) => {
    if (!file && !link) throw new Error('No file or link provided');
    const basePath = `reports`;
    const result = await uploadReport(file, link, basePath, resourceId!);
    return {
      imagePath: result.imagePath || '',
      pdfPath: result.pdfPath || '',
      contentHash: result.contentHash || ''
    };
  };


  const handleSave = async (updated: Report) => {
    if (!updated || !resourceId) return;

    try {
      const prev = localReports.find(report => report.intId === updated.intId) ?? null;
      const changes: string[] = [];

      // =========================
      // 1) Diff summary
      // =========================
      if (prev) {
        (Object.keys(updated) as (keyof Report)[]).forEach((key) => {
          if (prev[key] !== updated[key]) {
            changes.push(
              `Changed **${key}**: \`${prev[key] ?? "N/A"}\` → \`${updated[key] ?? "N/A"}\``
            );
          }
        });
      } else {
        changes.push(`Added new report: **${updated.strName || "Untitled"}**`);
      }

      // =========================
      // 2) Upload if link changed
      // =========================
      let pdfPath = updated.strFilePath || "";
      let imgPath = updated.strImgPath;
      let contentHash = updated.strContentHash;

      // const linkChanged =
      //   prev?.strUrlPath !== updated.strUrlPath ||
      //   prev?.strFilePath !== updated.strFilePath;

      // if (linkChanged && (updated.strUrlPath || updated.strFilePath)) {
      //   const upload = await uploadReport(
      //     null,
      //     updated.strUrlPath || updated.strFilePath,
      //     "reports"
      //   );

      //   pdfPath = upload.pdfPath || '';
      //   imgPath = upload.imagePath || '';
      //   contentHash = upload.contentHash || '';
      // }

      // =========================
      // 3) ADD or UPDATE
      // =========================
      if (updated.intId) {
        await updateAsset(
          resourceId,
          {
          intId: updated.intId,
          strName: updated.strName,
          strUrlPath: updated.strUrlPath,
          strFilePath: pdfPath,
          strImgPath: imgPath,
          strContentHash: contentHash,
          strResearchProject: updated.strResearchProject,
          strAuthors: updated.strAuthors,
          strOrganization: updated.strOrganization,
          datAssetDate: updated.datAssetDate,
          chrAssetDatePrecision: updated.chrAssetDatePrecision,
          strDescription: updated.strDescription ?? null,
          strRemark: updated.strRemark ?? null,
        });

        changes.unshift(`Updated report: **${updated.strName}**`);
      } else {
        console.log('Adding new asset for report:', updated.strName);
        const assetId = await addAsset(
          resourceId,
          {
          resourceId: resourceId,
          strAssetTypeCode: "REPORT",
          strName: updated.strName === '' ? 'Untitled Report' : updated.strName,
          strUrlPath: updated.strUrlPath === '' ? null : updated.strUrlPath,
          strFilePath: pdfPath === '' ? null : pdfPath,
          strImgPath: imgPath === '' ? null : imgPath,
          strContentHash: contentHash === '' ? null : contentHash,
          strResearchProject: updated.strResearchProject === '' ? null : updated.strResearchProject,
          strAuthors: updated.strAuthors === '' ? null : updated.strAuthors,
          strOrganization: updated.strOrganization === '' ? null : updated.strOrganization,
          datAssetDate: updated.datAssetDate === '' ? null : updated.datAssetDate,
          chrAssetDatePrecision: updated.chrAssetDatePrecision || 'Y',
          strDescription: updated.strDescription ?? null,
          strRemark: updated.strRemark ?? null,
        });
        console.log('Added asset with ID:', assetId);
        updated.intId = assetId;
      }

      // =========================
      // 4) UI update
      // =========================
      refreshReports();

      await dialog.alert(
        'Report Saved',
        <>
          <p className="mb-2">The report was saved successfully.</p>
          <ul className="list-disc pl-5 text-sm">
            {changes.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </>,
        'success'
      );

    } catch (err) {
      console.error(err);
      await dialog.alert(
        'Error',
        err instanceof Error ? err.message : 'Failed to save report.',
        'error'
      );

    }
  };

  const handleDelete = async (report: Report) => {
    if (!report?.intId || !resourceId) return;
    if (!canDelete) {
      await dialog.alert(
        'Permission denied',
        'You do not have permission to delete reports.',
        'error'
      );
      return;
    }

    const ok = await dialog.confirm(
      'Delete Report',
      <>
        Are you sure you want to delete{' '}
        <strong>{report.strName || 'Untitled'}</strong>?
        <br />
        <span className="text-sm text-gray-500">
          This action cannot be undone.
        </span>
      </>,
      { okText: 'Delete', cancelText: 'Cancel', variant: 'warning' }
    );

    if (!ok) return;


    try {
      await deleteAsset({
        assetId: report.intId,
        resourceId: resourceId,
      });

      // Refresh list after delete
      refreshReports();
      await dialog.alert(
        'Report Deleted',
        <>Report <strong>{report.strName}</strong> was deleted successfully.</>,
        'success'
      );

    } catch (err) {
      console.error(err);
      await dialog.alert(
        'Error',
        err instanceof Error ? err.message : 'Failed to delete report.',
        'error'
      );
    }
  };

  if (permLoading) {
    return <div className="p-4 text-gray-500">Loading permissions…</div>;
  }

  if (!canView) {
    return (
      <div className="p-4 text-gray-500">
        You do not have permission to view reports.
      </div>
    );
  }

  return (
    <div className="p-4 border border-gray-200 rounded-lg mt-2 bg-white shadow-sm">
      <div className="flex justify-between items-center border-b pb-2 mb-4">
        <h4 className="font-semibold text-lg text-blue-700">
          Available Reports
        </h4>
        {canUpdate && (
          <>
            <button
              disabled={!canUpdate}
              title={!canUpdate ? 'You do not have permission' : undefined}
              onClick={() => setEditOpen(true)}
              className={`px-2.5 py-1 text-sm rounded-md flex items-center gap-1
                ${canUpdate
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
            >
              <FaEdit size={12} />
              Edit Report
            </button>

            <ReportEditModal
              isOpen={editOpen}
              onClose={() => setEditOpen(false)}
              resourceId={resourceId!}
              reports={localReports}
              onSave={handleSave}
              onUpload={handleUpload}
              onDelete={handleDelete}
            />
          </>
        )}
      </div>


      {localReports.length === 0 ? (
        <p className="text-center text-gray-500 py-4">No reports available.</p>
      ) : (
        localReports.map((report, index) => (
          <div key={report.intId} className="mb-5 last:mb-0 p-4 bg-gray-50 rounded-lg text-center">
            <h3 className="font-bold text-lg text-blue-700 mb-2">{report.strName}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-3 md:max-w-xl mx-auto">
              <p><strong>Research Project:</strong> {report.strResearchProject}</p>
              <p><strong>Authors:</strong> {report.strAuthors}</p>
              <p><strong>Date:</strong> {report.AssetDateDisplay}</p>
              <p><strong>Organization:</strong> {report.strOrganization}</p>
            </div>
            {report.strUrlPath || report.strFilePath ? (
              <a
                href={report.strUrlPath ? report.strUrlPath : `${API_GET_PROXY}/${report.strFilePath}`}
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-md transition-colors"
                target="_blank"
                rel="noopener noreferrer"
              >
                <FaFileAlt /> View Report
              </a>
            ) : (
              <span className="text-sm text-gray-400 italic">No file</span>
            )}
            {report.strImgPath && (
              <div className="mt-3 bg-white p-2 rounded border mx-auto max-w-md">
                <img src={`${API_GET_PROXY}/${report.strImgPath}`} alt={report.strName} className="mx-auto" />
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
};

export default ReportDisplay;
