import React, { useState, useRef, useEffect } from 'react';
import { FaSearch, FaEye, FaMapMarkerAlt, FaDownload, FaEdit, FaTrash } from 'react-icons/fa';
import MiniDeflectionChart from '@/components/section/mini_chart/MiniDeflectionChart';
import MiniLTECrackChart from '@/components/section/mini_chart/MiniLTECrackChart';
import MiniLTESeasonChart from '@/components/section/mini_chart/MiniLTESeasonChart';
import { usePathname } from 'next/navigation';
import { useSideNavContext } from '@/context/SideNavContext';
import { getResourceChildren } from '@/lib/api';
import { usePermission } from '@/hooks/usePermission';

interface SectionTableProps {
    data: any[];
    selectedId: number | null;
    onDownloadAll: () => void;
    onDeleteRow: (row: any) => void;
    onAddNew: () => void;
    onDetailClick: (row: any) => void;
    onMapClick: (row: any) => void;
    title: string | null;
    useSplitSearch?: boolean;
}

const SectionTable: React.FC<SectionTableProps> = ({
    data,
    selectedId,
    onDownloadAll,
    onDeleteRow,
    onAddNew,
    onDetailClick,
    onMapClick,
    title,
    useSplitSearch = false
}) => {
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
    const { selectedResource, setSelectedResource } = useSideNavContext();
    const [categories, setCategories] = useState<any[]>([]);
    const [parent, setParent] = useState(selectedResource);
    const pathname = usePathname();
    const isShowPlot = pathname === "/level_one_sections/";
    const { can } = usePermission();

    const canView = can('view', selectedResource);
    const canAdd = can('create', selectedResource);
    const canEdit = can('update', selectedResource);
    const canDelete = can('delete', selectedResource);

    useEffect(() => {
        if (!useSplitSearch) return;

        const fetchCategories = async () => {
            try {
                const result = await getResourceChildren(selectedResource);
                setCategories(result);
                console.log("Fetched categories for split search:", result);
            } catch (err) {
                console.error("Failed to load categories", err);
            }
        };

        fetchCategories();
    }, [pathname, useSplitSearch]);

    const filteredData = data.filter(item => {
        const q = search.toLowerCase();
        return item.index?.toString().includes(q) ||
            item.strName?.toString().toLowerCase().includes(q) ||
            item.Highway?.toLowerCase().includes(q);
    });

    const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

    useEffect(() => {
        const el = selectedId ? rowRefs.current[selectedId] : null;
        if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
        }
    }, [selectedId]);

    return (
        <div className="h-full flex flex-col overflow-hidden isolate rounded-lg shadow-xl border-0 bg-white">
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-[rgb(20,55,90)] to-[rgb(30,65,100)] border-b flex justify-between items-center rounded-t-lg">
                <h2 className="text-xl font-bold text-white">{title}</h2>
            </div>

            {/* Search + Table */}
            <div className="p-5 flex flex-col flex-grow overflow-hidden">
                <div className="flex items-center justify-between gap-3 mb-5">
                    {useSplitSearch ? (
                        <>
                            <select
                                value={selectedResource ?? ''}
                                onChange={e => setSelectedResource(parseInt(e.target.value))}
                                className="p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all min-w-[150px]"
                            >
                                <option key='all' value={parent || ''}>All</option>
                                {categories.map(cat => (
                                    <option key={cat.intId} value={cat.intId}>{cat.strName}</option>
                                ))}
                            </select>
                            <span className="text-gray-600 font-medium px-2">Or</span>
                            <div className="relative flex-grow">
                                <input
                                    type="text"
                                    placeholder="Search by keyword..."
                                    value={search}
                                    onChange={e => setSearch(e.target.value)}
                                    className="w-full p-3 pl-10 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                                />
                                <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                            </div>
                        </>
                    ) : (
                        <div className="relative flex-grow">
                            <input
                                type="text"
                                placeholder="Search sections..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="w-full p-3 pl-10 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                            />
                            <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                        </div>
                    )}

                    <div className="flex gap-2 shrink-0">
                        {canAdd && (
                            <button
                                onClick={onAddNew}
                                title="Add New Section"
                                className="inline-flex items-center p-1 px-2 text-xs rounded bg-blue-600 text-white hover:bg-blue-700 transition"
                            >
                                <FaEdit className="mr-1 w-5 h-5" />
                                Add Section
                            </button>
                        )}
                        {(canView) && (
                            <button
                                onClick={onDownloadAll}
                                title="Download All"
                                className="inline-flex items-center p-1 px-2 text-xs rounded bg-green-600 text-white hover:bg-green-700 transition"
                            >
                                <FaDownload className="mr-1 w-5 h-5" />
                                Download
                            </button>
                        )}
                    </div>
                </div>

                <div className="border rounded-lg shadow flex-grow">
                    <div className="overflow-x-hidden overflow-y-auto max-h-[calc(100vh-250px)] scroll-smooth">
                        <table className="w-full table-fixed border-collapse text-sm">
                            <thead className="sticky top-0 bg-gradient-to-r from-gray-100 to-gray-200 text-gray-700 z-10">
                                <tr>
                                    <th className="border-b pl-2 pr-1 py-3 text-left font-semibold w-[5%]">No.</th>
                                    <th className="border-b pl-1 pr-1 py-3 text-left font-semibold w-[11%]">Section ID</th>
                                    <th className="border-b pl-1 pr-1 py-3 text-left font-semibold w-[9%]">Highway</th>
                                    {isShowPlot && (
                                        <>
                                            <th className="border-b pl-1 pr-1 py-3 text-center font-semibold w-[18%]">Deflection</th>
                                            <th className="border-b pl-1 pr-1 py-3 text-center font-semibold w-[18%]">LTE Crack</th>
                                            <th className="border-b pl-1 pr-1 py-3 text-center font-semibold w-[18%]">LTE Season</th>
                                        </>
                                    )}
                                    <th className="border-b pl-1 pr-1 py-3 text-center font-semibold w-[7%]">Map</th>
                                    <th className="border-b pl-1 pr-1 py-3 text-center font-semibold w-[7%]">Details</th>
                                    {canDelete && (
                                        <th className="border-b pl-1 pr-2 py-3 text-center font-semibold w-[7%]">Delete</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {filteredData.map((row, index) => (
                                    <tr
                                        key={index}
                                        ref={el => {
                                            if (row.intId === selectedId) {
                                                rowRefs.current[row.intId] = el;
                                            }
                                        }}
                                        className={`border-b hover:bg-blue-50 transition-colors ${selectedId === row.intId ? "bg-blue-200" : ""}`}
                                    >
                                        <td className="pl-2 pr-1 py-4">{row.index}</td>
                                        <td className="pl-1 pr-1 py-4 truncate">{row.strName}</td>
                                        <td className="pl-1 pr-1 py-4 truncate">{row.Highway}</td>

                                        {isShowPlot && (
                                            <>
                                                <td className="pl-1 pr-1 py-4">
                                                    <div className="flex justify-center items-center">
                                                        <MiniDeflectionChart sectionDataId={row.intId} resourceId={selectedResource} />
                                                    </div>
                                                </td>
                                                <td className="pl-1 pr-1 py-4">
                                                    <div className="flex justify-center items-center">
                                                        <MiniLTECrackChart sectionDataId={row.intId} resourceId={selectedResource} />
                                                    </div>
                                                </td>
                                                <td className="pl-1 pr-1 py-4">
                                                    <div className="flex justify-center items-center">
                                                        <MiniLTESeasonChart sectionDataId={row.intId} resourceId={selectedResource} />
                                                    </div>
                                                </td>
                                            </>
                                        )}

                                        <td className="pl-1 pr-1 py-4 text-center w-16">
                                            <button
                                                disabled={!row.geometry}
                                                className={`p-2 rounded-full transition-colors ${!row.geometry
                                                    ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                                                    : selectedId === row.intId
                                                        ? "bg-green-200 text-green-700 hover:bg-green-300"
                                                        : "bg-blue-100 text-blue-600 hover:bg-blue-200"
                                                    }`}
                                                title="Show on Map"
                                                onClick={() => onMapClick(row)}
                                            >
                                                <FaMapMarkerAlt />
                                            </button>
                                        </td>
                                        <td className="pl-1 pr-1 py-4 text-center w-16">
                                            <button
                                                className="p-2 rounded-full bg-indigo-100 text-indigo-600 hover:bg-indigo-200 transition-colors"
                                                title="View Details"
                                                onClick={() => onDetailClick(row)}
                                            >
                                                <FaEye />
                                            </button>
                                        </td>
                                        {canDelete && (
                                            <td className="pl-1 pr-2 py-4 text-center w-16">
                                                <button
                                                    className="p-2 rounded-full bg-red-100 text-red-600 hover:bg-red-200 transition-colors"
                                                    onClick={() => onDeleteRow(row)}
                                                >
                                                    <FaTrash />
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SectionTable;