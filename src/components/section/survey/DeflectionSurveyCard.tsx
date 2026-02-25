'use client';

import React, { useEffect, useMemo, useState } from 'react';
import TabbedChart from '@/components/chart/TabbedChart';
import {
    getDeflectionSurveysBySectionDataId,
    saveDeflectionSurvey,
    deleteDeflectionSurvey,
    type DeflectionSurvey,
    type DeflectionSaveError
} from '@/lib/api/database/sectiondata/deflection';
import { usePermission } from '@/hooks/usePermission';
import DeflectionEditModal from './deflection/DeflectionEditModal';
import { FaEdit } from 'react-icons/fa';
import { useDialog } from '@/context/ModalContext';

/* ============================================================
   Helpers
============================================================ */

const toNumOrNaN = (v: any): number => {
    if (v === '' || v == null) return Number.NaN;
    const n = typeof v === 'number' ? v : Number(v);
    return Number.isFinite(n) ? n : Number.NaN;
};

const normalizeSeason = (s?: string | null) => (s ?? '').trim().toLowerCase();

const prettySeasonLabel = (s?: string | null) => {
    const t = normalizeSeason(s);
    if (t.includes('summer')) return 'Summer';
    if (t.includes('winter')) return 'Winter';
    return s?.trim() || 'Other';
};

const labelForSurvey = (d: DeflectionSurvey) => {
    const season = prettySeasonLabel(d.strSeason);
    const yy =
        typeof d.intYear === 'number'
            ? String(d.intYear).slice(-2).padStart(2, '0')
            : '??';
    return `${season}_${yy}`;
};

// Match your old "stable-but-varied" color selection
const hashCode = (s: string) =>
    s.split('').reduce((a, b) => (((a << 5) - a + b.charCodeAt(0)) | 0), 0);

const SEASONAL_COLORS: Record<string, string[]> = {
    SUMMER_EVEN: ['#FF6B35', '#FF8C42', '#FFA552', '#FFB562', '#FFC672', '#FFD482', '#FFE092'],
    SUMMER_ODD: ['#FF8C00', '#FFA500', '#FFB300', '#FFC107', '#FFCA28', '#FFD54F', '#FFE082'],
    WINTER_EVEN: ['#1E88E5', '#2196F3', '#42A5F5', '#64B5F6', '#81C784', '#66BB6A', '#4CAF50'],
    WINTER_ODD: ['#26A69A', '#4DB6AC', '#80CBC4', '#00ACC1', '#00BCD4', '#26C6DA', '#4DD0E1'],
};

const colorForSurveyLabel = (label: string, idx: number) => {
    const lower = label.toLowerCase();
    const yearMatch = label.match(/\d{2,4}/);
    const year = yearMatch ? parseInt(yearMatch[0].slice(-2), 10) : null;

    // default fallback
    let paletteKey: string | null = null;

    if (lower.includes('summer')) {
        paletteKey = year != null ? (year % 2 === 0 ? 'SUMMER_EVEN' : 'SUMMER_ODD') : 'SUMMER_EVEN';
    } else if (lower.includes('winter')) {
        paletteKey = year != null ? (year % 2 === 0 ? 'WINTER_EVEN' : 'WINTER_ODD') : 'WINTER_EVEN';
    }

    const palette = paletteKey ? SEASONAL_COLORS[paletteKey] : null;
    if (!palette?.length) return '#888888';

    const hashIdx = Math.abs(hashCode(`${label}-${idx}`)) % palette.length;
    return palette[hashIdx];
};

/* ============================================================
   Props
============================================================ */

interface Props {
    sectionDataId: number | null;
    name?: string;
    resourceId: number | null;
}

/* ============================================================
   Component
============================================================ */

const DeflectionSurveyCard: React.FC<Props> = ({
    sectionDataId,
    name,
    resourceId,
}) => {
    const [surveys, setSurveys] = useState<DeflectionSurvey[]>([]);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const { can, loading: loadingPerms } = usePermission();
    const [editOpen, setEditOpen] = useState(false);
    const dialog = useDialog();
    const canView = can('view', resourceId);
    const canAdd = can('create', resourceId);
    const canEdit = can('update', resourceId);

    /* -------------------------
       Fetch
    -------------------------- */

    useEffect(() => {
        if (!sectionDataId || !resourceId || !canView) {
            setSurveys([]);
            return;
        }

        let mounted = true;
        setLoading(true);
        setErr(null);

        getDeflectionSurveysBySectionDataId(sectionDataId, resourceId)
            .then(rows => {
                if (mounted) setSurveys(rows ?? []);
            })
            .catch(e => {
                if (mounted) setErr(e?.message ?? 'Failed to load deflection data');
            })
            .finally(() => {
                if (mounted) setLoading(false);
            });

        return () => {
            mounted = false;
        };
    }, [sectionDataId, resourceId]);

    /* -------------------------
       X-axis = DMI keys
    -------------------------- */

    const dmiKeys = useMemo<number[]>(() => {
        if (!surveys.length) return [];
        return Array.from(
            new Set(
                surveys.flatMap(s => Object.keys(s.values ?? {}).map(Number))
            )
        )
            .filter(n => Number.isFinite(n))
            .sort((a, b) => a - b);
    }, [surveys]);

    /* -------------------------
       Group + order surveys
       Summer first, then Winter, then Other
    -------------------------- */

    const { summer, winter, other, ordered } = useMemo(() => {
        const s: DeflectionSurvey[] = [];
        const w: DeflectionSurvey[] = [];
        const o: DeflectionSurvey[] = [];

        for (const row of surveys) {
            const season = normalizeSeason(row.strSeason);
            if (season.includes('summer')) s.push(row);
            else if (season.includes('winter')) w.push(row);
            else o.push(row);
        }

        // Sort within group by year (stable)
        const byYear = (a: DeflectionSurvey, b: DeflectionSurvey) =>
            (a.intYear ?? 0) - (b.intYear ?? 0);

        s.sort(byYear);
        w.sort(byYear);
        o.sort(byYear);

        return { summer: s, winter: w, other: o, ordered: [...s, ...w, ...o] };
    }, [surveys]);

    /* -------------------------
       Build chart datasets
       Each dataset = one survey curve across DMI
    -------------------------- */

    const chartDataSets = useMemo(() => {
        return ordered.map((row, idx) => {
            const label = labelForSurvey(row);
            return {
                label,
                data: dmiKeys.map(k => toNumOrNaN(row.values?.[String(k)])),
            };
        });
    }, [ordered, dmiKeys]);

    /* -------------------------
       Averages (per survey curve)
       (matches your old cards: avg of values > 0)
    -------------------------- */

    const avgCards = useMemo(() => {
        const make = (rows: DeflectionSurvey[]) =>
            rows.map((row, idx) => {
                const label = labelForSurvey(row);
                const color = colorForSurveyLabel(label, idx);

                const vals = dmiKeys
                    .map(k => Number(row.values?.[String(k)]) || 0)
                    .filter(v => v > 0);

                const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;

                return { key: `${label}-${idx}`, label, color, avg };
            });

        return {
            summer: make(summer),
            winter: make(winter),
            other: make(other),
        };
    }, [summer, winter, other, dmiKeys]);

    /* -------------------------
       Render states
    -------------------------- */

    if (loading || loadingPerms) {
        return (
            <div className="bg-white p-3 rounded-lg border shadow-sm mb-6">
                <div className="flex justify-between items-center mb-2">
                    <h5 className="font-medium text-gray-700">Deflection Data</h5>

                    {(canAdd || canEdit) && (
                        <button
                            onClick={() => setEditOpen(true)}
                            className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2 text-sm"
                        >
                            <FaEdit size={12} />
                            Edit Data
                        </button>
                    )}
                </div>
                <p className="italic text-gray-500">Loading deflection data…</p>
            </div>
        );
    }
    if (!loadingPerms && !canView) {
        return (
            <div className="bg-white p-3 rounded-lg border shadow-sm mb-6">
                <div className="flex justify-between items-center mb-2">
                    <h5 className="font-medium text-gray-700">Deflection Data</h5>

                    {(canAdd || canEdit) && (
                        <button
                            onClick={() => setEditOpen(true)}
                            className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2 text-sm"
                        >
                            <FaEdit size={12} />
                            Edit Data
                        </button>
                    )}
                </div>
                <p className="italic text-gray-500">
                    You do not have permission to view deflection data.
                </p>
            </div>
        );
    }

    if (err) {
        return (
            <div className="bg-white p-3 rounded-lg border shadow-sm mb-6">
                <div className="flex justify-between items-center mb-2">
                    <h5 className="font-medium text-gray-700">Deflection Data</h5>

                    {(canAdd || canEdit) && (
                        <button
                            onClick={() => setEditOpen(true)}
                            className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2 text-sm"
                        >
                            <FaEdit size={12} />
                            Edit Data
                        </button>
                    )}
                </div>
                <p className="italic text-red-600">{err}</p>
            </div>
        );
    }

    /* -------------------------
       Render
    -------------------------- */

    return (
        <>
            <div className="bg-white p-3 rounded-lg border shadow-sm mb-6">
                <div className="flex justify-between items-center mb-2">
                    <h5 className="font-medium text-gray-700">Deflection Data</h5>

                    {(canAdd || canEdit) && (
                        <button
                            onClick={() => setEditOpen(true)}
                            className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2 text-sm"
                        >
                            <FaEdit size={12} />
                            Edit Data
                        </button>
                    )}
                </div>
                {!ordered.length || !dmiKeys.length ? (
                    <p className="italic text-gray-500">
                        No deflection data available.
                    </p>
                ) : (
                    <>
                        <p className="text-sm text-gray-600 mb-3">
                            {ordered.length} surveys along DMI (ft)
                        </p>

                        <TabbedChart years={dmiKeys} dataSets={chartDataSets} />

                        <div className="mt-4 space-y-4">
                            {/* Summer */}
                            {avgCards.summer.length > 0 && (
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className="w-3 h-3 rounded-full bg-gradient-to-r from-red-500 to-orange-500" />
                                        <h4 className="text-sm font-semibold text-gray-700">Summer Seasons</h4>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                        {avgCards.summer.map(c => (
                                            <div key={c.key} className="bg-red-50 rounded-lg p-3 border border-red-200">
                                                <div className="text-sm font-semibold mb-1">
                                                    <span style={{ color: c.color }}>{c.label.replace(/_/g, ' ')}</span>
                                                    <span className="text-gray-900"> (Avg)</span>
                                                </div>
                                                <div className="text-lg font-semibold text-gray-900">{c.avg.toFixed(2)}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Winter */}
                            {avgCards.winter.length > 0 && (
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className="w-3 h-3 rounded-full bg-gradient-to-r from-blue-500 to-green-500" />
                                        <h4 className="text-sm font-semibold text-gray-700">Winter Seasons</h4>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                        {avgCards.winter.map(c => (
                                            <div key={c.key} className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                                                <div className="text-sm font-semibold mb-1">
                                                    <span style={{ color: c.color }}>{c.label.replace(/_/g, ' ')}</span>
                                                    <span className="text-gray-900"> (Avg)</span>
                                                </div>
                                                <div className="text-lg font-semibold text-gray-900">{c.avg.toFixed(2)}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Other */}
                            {avgCards.other.length > 0 && (
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className="w-3 h-3 rounded-full bg-gray-400" />
                                        <h4 className="text-sm font-semibold text-gray-700">Other Data</h4>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                        {avgCards.other.map(c => (
                                            <div key={c.key} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                                                <div className="text-sm font-semibold mb-1">
                                                    <span style={{ color: c.color }}>{c.label.replace(/_/g, ' ')}</span>
                                                    <span className="text-gray-900"> (Avg)</span>
                                                </div>
                                                <div className="text-lg font-semibold text-gray-900">{c.avg.toFixed(2)}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
            {(canAdd || canEdit) && (
                <DeflectionEditModal
                    open={editOpen}
                    surveys={surveys}

                    onAdd={async (s: DeflectionSurvey) => {

                        try {
                            await saveDeflectionSurvey({
                                sectionDataId: sectionDataId!,
                                resourceId: resourceId!,
                                intYear: s.intYear,
                                strSeason: s.strSeason,
                                datMeasuredAt: s.datMeasuredAt ?? null,
                                values: s.values,
                                strRemark: s.strRemark ?? null,
                            });
                        } catch (err) {
                            throw {
                                action: 'add',
                                year: s.intYear,
                                season: s.strSeason,
                                message:
                                    err instanceof Error ? err.message : 'Unknown error',
                            } satisfies DeflectionSaveError;
                        }

                    }}

                    onUpdate={async (id: number, s: DeflectionSurvey) => {
                        try {
                            await saveDeflectionSurvey({
                                deflectionId: id,
                                sectionDataId: sectionDataId!,
                                resourceId: resourceId!,
                                intYear: s.intYear,
                                strSeason: s.strSeason,
                                datMeasuredAt: s.datMeasuredAt ?? null,
                                values: s.values,
                                strRemark: s.strRemark ?? null,
                            });
                        } catch (err) {
                            throw {
                                action: 'update',
                                id,
                                year: s.intYear,
                                season: s.strSeason,
                                message:
                                    err instanceof Error ? err.message : 'Unknown error',
                            } satisfies DeflectionSaveError;
                        }

                    }}
                    onDelete={async (id: number, s: DeflectionSurvey) => {
                        try {
                            await deleteDeflectionSurvey({
                                deflectionId: id,
                                resourceId: resourceId!,
                            });
                        } catch (err) {
                            throw {
                                action: 'delete',
                                id,
                                year: s.intYear,
                                season: s.strSeason,
                                message:
                                    err instanceof Error ? err.message : 'Unknown error',
                            } satisfies DeflectionSaveError;
                        }
                    }}


                    onClose={() => setEditOpen(false)}
                    onSaved={async () => {
                        setEditOpen(false);

                        if (!sectionDataId || !resourceId) return;

                        try {
                            const rows = await getDeflectionSurveysBySectionDataId(
                                sectionDataId,
                                resourceId
                            );

                            setSurveys(rows);

                            await dialog.alert(
                                'Deflection Saved',
                                'Deflection surveys were saved successfully.',
                                'success'
                            );

                        } catch (err) {
                            console.error(err);

                            await dialog.alert(
                                'Refresh Failed',
                                err instanceof Error
                                    ? err.message
                                    : 'Deflection was saved, but failed to refresh data.',
                                'warning'
                            );
                        }
                    }}

                />
            )}

        </>
    );
};

export default DeflectionSurveyCard;
