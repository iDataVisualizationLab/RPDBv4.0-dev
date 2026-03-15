'use client';
import React, { useEffect, useState } from 'react';
import { FaFileAlt, FaChevronDown, FaChevronRight, FaEdit } from 'react-icons/fa';
import { getSectionDataById } from '@/lib/api';
import InfoEditModal from '@/components/section/info/InfoEditModal';
import { useDialog } from '@/context/ModalContext';
import { usePermission } from '@/hooks/usePermission';

interface SummaryDisplayProps {
    sectionDataId: number | null;
    resourceId: number | null;
    onGoToReports?: () => void;
}

const SummaryDisplay: React.FC<SummaryDisplayProps> = ({
    sectionDataId,
    resourceId,
    onGoToReports,
}) => {
    const [row, setRow] = useState<Record<string, any> | null>(null);
    const [expanded, setExpanded] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const { can } = usePermission();
    const dialog = useDialog();
    const canUpdate = can('update', resourceId);

    useEffect(() => {
        if (!sectionDataId) return;
        getSectionDataById(sectionDataId).then(setRow);
    }, [sectionDataId]);

    if (!row) return null;

    const strSummary = row?.strSummary ?? null;

    return (
        <>


            <div className="p-4 border border-gray-200 rounded-lg mt-2 bg-white shadow-sm">

                {/* Header row */}
                <div className="flex justify-between items-center border-b pb-2 mb-3">
                    <h4 className="font-semibold text-lg text-blue-700">Summary</h4>
                    {canUpdate && (
                        <button
                            onClick={() => setEditOpen(true)}
                            className="px-2.5 py-1 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 flex items-center gap-1"
                        >
                            <FaEdit size={12} />
                            Edit Summary
                        </button>
                    )}
                </div>

                {/* Summary text */}
                {strSummary ? (
                    <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{strSummary}</p>
                ) : (
                    <p className="text-sm text-gray-400 italic">No summary available.</p>
                )}

                {/* Go to Reports */}
                {onGoToReports && (
                    <div className="mt-3">
                        <button
                            onClick={onGoToReports}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                        >
                            <FaFileAlt size={13} />
                            Go to Reports
                            <FaChevronDown size={11} />
                        </button>
                    </div>
                )}
            </div>


            {/* Edit Modal — forensic tab, summary highlighted */}
            {canUpdate && (
                <InfoEditModal
                    open={editOpen}
                    sectionData={row}
                    defaultTab="forensic"
                    highlightFields={['strSummary']}
                    onClose={() => setEditOpen(false)}
                    onSaved={async () => {
                        try {
                            const updated = await getSectionDataById(sectionDataId as number);
                            setRow(updated);
                            setEditOpen(false);
                            await dialog.alert(
                                'Summary Saved',
                                'Summary was saved successfully.',
                                'success'
                            );
                        } catch (err) {
                            await dialog.alert(
                                'Refresh Failed',
                                err instanceof Error
                                    ? err.message
                                    : 'Summary was saved, but failed to refresh data.',
                                'warning'
                            );
                        }
                    }}
                />
            )}
        </>
    );
};

export default SummaryDisplay;