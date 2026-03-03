'use client';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Rnd } from 'react-rnd';
import { FaTimes, FaChevronDown, FaChevronRight, FaDownload, FaFileAlt, FaChartLine, FaImage, FaSave, FaEdit, FaMapMarkerAlt } from 'react-icons/fa';
import { useSectionModal } from '@/context/SectionContext';
import ViewOnGoogleMap from './google_map_api/ViewOnGoogleMap';
import { getSectionDataById } from "@/lib/api";
import ReportDisplay from './report/ReportDisplay';
import { createPortal } from "react-dom";
import InfoDisplay from './info/InfoDisplay';
import { useSideNavContext } from '@/context/SideNavContext';
import PlanSetDisplay from './plan-set/PlanSetDisplay';
import DeflectionSurveyCard from './survey/DeflectionSurveyCard';
import LTECard from './survey/LTECard';
import SurveyImageDisplay from './survey/img/ImageDisplay';
import { usePathname } from 'next/navigation';

const SectionDetailsModal: React.FC = () => {
    const {
        isDetailsModalOpen,
        selectedPointId,
        setDetailsModalOpen,
        mapGoTo,
    } = useSectionModal();
    const [row, setRow] = useState<any | null>(null);
    const [loadingSection, setLoadingSection] = useState(false);
    const [sectionError, setSectionError] = useState<string | null>(null);
    const isResizing = useRef(false);
    const [width, setWidth] = useState(700);
    const [height, setHeight] = useState(600);
    const [x, setX] = useState(0);
    const [y, setY] = useState(70);
    const [expanded, setExpanded] = useState({ summary: false, section: true, surveys: false, reports: false });
    const { selectedResource } = useSideNavContext();
    const pathname = usePathname();
    const isForensicPage = pathname?.includes('forensic-evaluations');

    const containerRef = useRef<HTMLDivElement>(null);
    const reportsRef = useRef<HTMLDivElement>(null);

    const goToReports = () => {
        setExpanded(prev => ({ ...prev, reports: true }));
        setTimeout(() => {
            reportsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
    };
    useEffect(() => {
        if (!selectedPointId) {
            setRow(null);
            return;
        }

        let cancelled = false;

        const loadSection = async () => {
            try {
                setLoadingSection(true);
                setSectionError(null);

                const res = await getSectionDataById(selectedPointId);
                console.log("Section data loaded:", res);
                if (!cancelled) {
                    setRow(res);
                }
            } catch (err) {
                console.error("Failed to load section data", err);
                if (!cancelled) {
                    setSectionError("Failed to load section data");
                    setRow(null);
                }
            } finally {
                if (!cancelled) {
                    setLoadingSection(false);
                }
            }
        };

        loadSection();

        return () => {
            cancelled = true;
        };
    }, [selectedPointId]);
    // Use actual DOM size to center
    const centerModal = useCallback(() => {
        if (!isDetailsModalOpen) return;

        const w = containerRef.current?.offsetWidth ?? width ?? 680;
        const h = containerRef.current?.offsetHeight ?? height ?? 520;

        const cx = Math.max(Math.round((window.innerWidth - w) / 2), 16);
        const cy = Math.max(Math.round((window.innerHeight - h) / 2), 16);

        setX(cx);
        setY(cy);
    }, [isDetailsModalOpen, width, height]);
        // Set height to match table on open and center
        useLayoutEffect(() => {
          if (!isDetailsModalOpen) return;
          const newHeight = window.innerHeight - 50;
          setHeight(newHeight);
          setWidth(700);
          requestAnimationFrame(() => {
            centerModal();
          });
        }, [isDetailsModalOpen, selectedPointId, centerModal]);

    // Re-center on viewport resize
    useEffect(() => {
        if (!isDetailsModalOpen) return;
        const onResize = () => centerModal();
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, [isDetailsModalOpen, centerModal]);
    useEffect(() => {
            const updateSize = () => {
              if (!isDetailsModalOpen) return;
              
              // Set height to match table height
              const newHeight = window.innerHeight - 50;
              setHeight(newHeight);
              setWidth(700);
          
              // re-center after size change
              requestAnimationFrame(() => {
                if (!isResizing.current) centerModal();
              });
            };

        updateSize(); // run once
        window.addEventListener("resize", updateSize);
        return () => window.removeEventListener("resize", updateSize);
    }, [centerModal]);
    // Handle click outside modal to close
    const handleBackdropClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
            setDetailsModalOpen(false);
        }
    }, [setDetailsModalOpen]);
    
    if (!isDetailsModalOpen || selectedPointId == null || !row) {
        return null;
    }

    const handleResizeStart = () => {
        // Set the resizing flag to true to prevent auto-centering
        isResizing.current = true;
        console.log('[Debug] Resize started - Disabling auto-centering');
    };

    const handleResize = (e: any, direction: string, ref: HTMLElement, delta: any, position: any) => {
        // Get new dimensions
        const newWidth = parseInt(ref.style.width);
        const newHeight = parseInt(ref.style.height);

        // Calculate position adjustment based on resize direction
        let newX = x;
        let newY = y;

        // Only adjust position when resizing from left or top edges
        if (direction.includes('left')) {
            newX = position.x;
        }

        if (direction.includes('top')) {
            newY = position.y;
        }

        console.log(`[Debug] Resizing - Direction: ${direction}, W=${newWidth}, H=${newHeight}, X=${newX}, Y=${newY}`);

        // Update dimensions and position
        setWidth(newWidth);
        setHeight(newHeight);
        setX(newX);
        setY(newY);
    };

    return createPortal(
        <div 
                className="fixed inset-0 z-[9999] bg-black/30"
                onClick={handleBackdropClick}
            >


            {/* <Rnd
            size={{ width, height }}
            position={{ x, y }}
            bounds="window"
            onDragStop={(e, d) => { setX(d.x); setY(d.y); }}
            onResizeStop={(e, dir, ref, delta, pos) => {
                setWidth(ref.offsetWidth);
                setHeight(ref.offsetHeight);
                setX(pos.x);
                setY(pos.y);
            }}
            className="z-50"
        > */}
            <Rnd
                size={{ width, height }}
                position={{ x, y }}
                onDragStop={(e: any, d: any) => { setX(d.x); setY(d.y); }}
                onResizeStart={handleResizeStart}
                onResize={(e: any, dir: any, ref: any) => {
                    setWidth(ref.offsetWidth);
                    setHeight(ref.offsetHeight);
                }}
                onResizeStop={(e: any, dir: any, ref: any, delta: any, position: any) => { 
                    isResizing.current = false;
                    setWidth(ref.offsetWidth);
                    setHeight(ref.offsetHeight);
                    setX(position.x);
                    setY(position.y);
                }}                
                minWidth={400}
                minHeight={300}
                maxWidth={Math.min(1400, window.innerWidth - 32)}
                maxHeight={window.innerHeight - 32}
                bounds="window"
                dragHandleClassName="drag-handle"
                className="z-50 rounded-lg shadow-2xl overflow-hidden bg-white"
                enableResizing={{
                    top: true, right: true, bottom: true, left: true,
                    topRight: true, bottomRight: true, bottomLeft: true, topLeft: true
                }}
                cancel=".no-drag, button, input, select, textarea, .resize-handle"
                // Add custom resize handles with identifiable classes for debugging
                resizeHandleClasses={{
                    top: 'resize-handle top',
                    right: 'resize-handle right',
                    bottom: 'resize-handle bottom',
                    left: 'resize-handle left',
                    topRight: 'resize-handle top-right',
                    bottomRight: 'resize-handle bottom-right',
                    bottomLeft: 'resize-handle bottom-left',
                    topLeft: 'resize-handle top-left'
                }}
            >
                <div ref={containerRef} className="bg-white w-full h-full flex flex-col overflow-hidden rounded-lg">
                    {/* Gradient header for details */}
                    <div className="drag-handle px-5 py-4 bg-gradient-to-r from-[rgb(20,55,90)] to-[rgb(30,65,100)] flex justify-between items-center cursor-move">
                        <h2 className="text-xl font-bold text-white">
                            {row?.strName || "Details"}
                        </h2>
                        <button
                            className="text-white p-1 rounded-full hover:bg-white/20 transition-colors"
                            onClick={() => setDetailsModalOpen(false)}
                        >
                            <FaTimes size={18} />
                        </button>
                    </div>

                    {/* Details content with improved styling */}
                    <div className="p-5 overflow-y-auto flex-grow">
                        {/* Summary - forensic evaluations only */}
                        {isForensicPage && (
                            <div className="mb-5">
                                <button
                                    className="w-full flex justify-between items-center bg-gradient-to-r from-[rgb(20,55,90)] to-[rgb(30,65,100)] text-white p-3 rounded-lg font-medium"
                                    onClick={() => setExpanded(prev => ({ ...prev, summary: !prev.summary }))}
                                >
                                    <div className="flex items-center gap-2">
                                        <FaFileAlt />
                                        <span>Summary</span>
                                    </div>
                                    {expanded.summary ? <FaChevronDown /> : <FaChevronRight />}
                                </button>
                                {expanded.summary && (
                                    <div className="p-4 border border-gray-200 rounded-lg mt-2 bg-white shadow-sm">
                                        {row?.strSummary ? (
                                            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{row.strSummary}</p>
                                        ) : (
                                            <p className="text-sm text-gray-400 italic">No summary available.</p>
                                        )}
                                        <div className="mt-3">
                                            <button
                                                onClick={goToReports}
                                                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                                            >
                                                <FaFileAlt size={13} />
                                                Go to Reports
                                                <FaChevronDown size={11} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                        {/* Section Data with fancy header */}
                        <div className="mb-5">
                            <button
                                className="w-full flex justify-between items-center bg-gradient-to-r from-[rgb(20,55,90)] to-[rgb(30,65,100)] text-white p-3 rounded-lg font-medium"
                                onClick={() => setExpanded(prev => ({ ...prev, section: !prev.section }))}
                            >
                                <div className="flex items-center gap-2">
                                    <FaFileAlt />
                                    <span>Section Data</span>
                                </div>
                                {expanded.section ? <FaChevronDown /> : <FaChevronRight />}
                            </button>
                            {/* Section Header with Edit Button (Header Row) */}

                            {expanded.section && (
                                <>
                                    <InfoDisplay
                                        sectionDataId={selectedPointId}
                                        name={row?.strName || ''}
                                        resourceId={selectedResource}
                                    />
                                    <PlanSetDisplay
                                        sectionDataId={selectedPointId}
                                        name={row?.strName || ''}
                                        resourceId={selectedResource}
                                    />
                                </>
                            )}
                        </div>

                        {/* Survey Data with fancy header */}
                        <div className="mb-5">
                            <button
                                className="w-full flex justify-between items-center bg-gradient-to-r from-[rgb(20,55,90)] to-[rgb(30,65,100)] text-white p-3 rounded-lg font-medium"
                                onClick={() => setExpanded(prev => ({ ...prev, surveys: !prev.surveys }))}
                            >
                                <div className="flex items-center gap-2">
                                    <FaChartLine />
                                    <span>Survey Data</span>
                                </div>
                                {expanded.surveys ? <FaChevronDown /> : <FaChevronRight />}
                            </button>
                            {expanded.surveys && (
                                <div className="p-4 border border-gray-200 rounded-lg mt-2 bg-white shadow-sm">
                                    <h4 className="font-semibold text-lg text-green-700 border-b pb-2 mb-3">Survey Details</h4>

                                    {/* ============================
          DEFLECTION
      ============================ */}
                                    <DeflectionSurveyCard
                                        sectionDataId={selectedPointId}
                                        name={row?.strName || ''}
                                        resourceId={selectedResource}
                                    />
                                    <LTECard
                                        sectionDataId={selectedPointId}
                                        name={row?.strName || ''}
                                        resourceId={selectedResource}
                                    />





                                    {/* Survey Images */}
                                    <div className="mb-5">
                                        <SurveyImageDisplay
                                            sectionDataId={selectedPointId}
                                            name={row?.strName || ''}
                                            resourceId={selectedResource}
                                        />
                                    </div>

                                </div>
                            )}
                        </div>



                        <div className="mb-5" ref={reportsRef}>
                            <button
                                className="w-full flex justify-between items-center bg-gradient-to-r from-[rgb(20,55,90)] to-[rgb(30,65,100)] text-white p-3 rounded-lg font-medium"
                                onClick={() => setExpanded(prev => ({ ...prev, reports: !prev.reports }))}
                            >
                                <div className="flex items-center gap-2">
                                    <FaFileAlt />
                                    <span>Reports</span>
                                </div>
                                {expanded.reports ? <FaChevronDown /> : <FaChevronRight />}
                            </button>

                            {expanded.reports && (
                                <ReportDisplay
                                    sectionDataId={selectedPointId}
                                    resourceId={selectedResource}
                                />
                            )}
                        </div>
                    </div>

                    <ViewOnGoogleMap row={row} />

                </div>






            </Rnd >
        </div>,
        document.body
    );
};

export default SectionDetailsModal;