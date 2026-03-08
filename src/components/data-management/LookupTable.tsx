"use client";

import { useEffect, useState } from "react";
import {
    getLookupList,
    createLookup,
    updateLookup,
    deleteLookup,
} from "@/lib/api";
import { useDialog } from '@/context/ModalContext';

import LookupModal from "./LookupModal";

export default function LookupTable({
    tableName,
    resourceId,
    title,
}: any) {

    const [items, setItems] = useState<any[]>([]);
    const [districts, setDistricts] = useState<any[]>([]);
    const [search, setSearch] = useState("");

    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const dialog = useDialog();
    const needsDistrict = tableName === "lkCounty";

    // Pagination state
    const [currentPage, setCurrentPage] = useState(0);
    const [itemsPerPage, setItemsPerPage] = useState(25);
    const [sortField, setSortField] = useState<"intId" | "strName">("intId");
    const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
    async function load() {
        const data = await getLookupList(tableName);
        setItems(data);

        if (needsDistrict) {
            const d = await getLookupList("lkDistrict");
            setDistricts(d);
        }
    }

    useEffect(() => {
        load();
        setCurrentPage(0); // Reset to first page when table or resource changes
    }, [tableName, resourceId]);

    async function handleSave(form: any) {
        try {
            if (editingItem) {
                // Update existing item
                await updateLookup(tableName, resourceId, {
                    ...editingItem,
                    ...form,
                });
            } else {
                // Create new item
                await createLookup(tableName, resourceId, form);
            }

            // Show success dialog
            await dialog.alert('Saved', 'The record was saved successfully.', 'success');

            // Close the modal and reset the editing item
            setModalOpen(false);
            setEditingItem(null);

            // Reload the data
            load();
        } catch (err: any) {
            // Show error dialog if the save fails
            await dialog.alert(
                'Save Failed',
                <>
                    <strong>{editingItem ? 'Update' : 'Create'} failed</strong>
                    <div className="text-sm">{err.message}</div>
                </>,
                'error'
            );
        }
    }

    async function handleDelete(id: number) {
        const ok = await dialog.confirm(
            'Delete this record?',
            'This action cannot be undone.',
            { okText: 'Delete', cancelText: 'Cancel', variant: 'warning' }
        );

        if (!ok) return;
        try {
            await deleteLookup(tableName, id, resourceId);
            await dialog.alert('Deleted', 'The record was deleted and saved.', 'success');
        } catch (err: any) {
            await dialog.alert('Delete failed', err?.message ?? 'Failed to delete record.', 'error');
        } finally {
            load();
        }
    }

    function getDistrictName(id: number) {
        const d = districts.find((x) => x.intId === id);
        return d?.strName || "";
    }
    function handleSort(field: "intId" | "strName") {
        const newSortOrder = sortField === field && sortOrder === "asc" ? "desc" : "asc";
        setSortField(field);
        setSortOrder(newSortOrder);
    }
    const filtered = items.filter((i) =>
        i.strName?.toLowerCase().includes(search.toLowerCase())
    );
    const sortedItems = filtered.sort((a, b) => {
        if (sortField === "intId") {
            return sortOrder === "asc" ? a.intId - b.intId : b.intId - a.intId;
        }
        if (sortField === "strName") {
            return sortOrder === "asc"
                ? a.strName.localeCompare(b.strName)
                : b.strName.localeCompare(a.strName);
        }
        return 0;
    });
    const currentPageData = sortedItems.slice(
        currentPage * itemsPerPage,
        currentPage * itemsPerPage + itemsPerPage
    );

    return (
        <div>
            {/* Header */}
            <div className="flex justify-between items-center mb-4">
                <button
                    onClick={() => {
                        setEditingItem(null);
                        setModalOpen(true);
                    }}
                    className="bg-blue-600 text-white px-4 py-2 rounded"
                >
                    + Add
                </button>

                <div className="relative">
                    <input
                        placeholder="Search..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="border rounded px-3 py-2 w-64"
                    />
                    {/* Clear button */}
                    {search && (
                        <button
                            onClick={() => setSearch("")}
                            className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500"
                        >
                            ✖
                        </button>
                    )}
                </div>
            </div>

            {/* Table */}
            <div className="border rounded overflow-hidden">

                <div className="max-h-[60vh] overflow-auto">
                    <table className="min-w-full text-sm">

                        <thead className="sticky top-0 bg-gray-50 dark:bg-gray-900">
                            <tr>
                                <th
                                    onClick={() => handleSort("intId")}
                                    className="p-3 text-left cursor-pointer"
                                >
                                    ID {sortField === "intId" && (sortOrder === "asc" ? "↑" : "↓")}
                                </th>
                                <th
                                    onClick={() => handleSort("strName")}
                                    className="p-3 text-left cursor-pointer"
                                >
                                    Name {sortField === "strName" && (sortOrder === "asc" ? "↑" : "↓")}
                                </th>
                                {needsDistrict && <th className="p-3">District</th>}
                                <th className="p-3">Description</th>
                                <th className="p-3">Remark</th>
                                <th className="p-3 w-32"></th>
                            </tr>
                        </thead>

                        <tbody>
                            {currentPageData.map((item) => (
                                <tr key={item.intId} className="border-t hover:bg-gray-50">
                                    <td className="p-3">{item.intId}</td>
                                    <td className="p-3">{item.strName}</td>
                                    {needsDistrict && (
                                        <td className="p-3">
                                            {getDistrictName(item.intDistrictId)}
                                        </td>
                                    )}
                                    <td className="p-3">{item.strDescription}</td>
                                    <td className="p-3">{item.strRemark}</td>
                                    <td className="p-3 text-right">
                                        <button
                                            onClick={() => {
                                                setEditingItem(item);
                                                setModalOpen(true);
                                            }}
                                            className="text-blue-600 mr-2"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            onClick={() => handleDelete(item.intId)}
                                            className="text-red-600"
                                        >
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            {/* PAGINATION */}
            {(() => {
                const total = filtered.length;
                const totalPages = Math.ceil(total / itemsPerPage);
                const start = total === 0 ? 0 : currentPage * itemsPerPage + 1;
                const end = Math.min((currentPage + 1) * itemsPerPage, total);

                const maxVisible = 5;
                const half = Math.floor(maxVisible / 2);

                let startPage = Math.max(0, currentPage - half);
                let endPage = Math.min(totalPages - 1, startPage + maxVisible - 1);

                if (endPage - startPage < maxVisible - 1) {
                    startPage = Math.max(0, endPage - maxVisible + 1);
                }

                const pages = [];
                for (let i = startPage; i <= endPage; i++) {
                    pages.push(i);
                }

                return (
                    <div className="flex items-center justify-between border-t border-gray-200 dark:border-white/10 bg-white dark:bg-transparent px-4 py-3 sm:px-6">

                        {/* MOBILE */}
                        <div className="flex flex-1 justify-between sm:hidden">
                            <button
                                disabled={currentPage === 0}
                                onClick={() => setCurrentPage((p) => p - 1)}
                                className="rounded-md border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 disabled:opacity-40"
                            >
                                Previous
                            </button>

                            <button
                                disabled={currentPage >= totalPages - 1}
                                onClick={() => setCurrentPage((p) => p + 1)}
                                className="ml-3 rounded-md border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10 disabled:opacity-40"
                            >
                                Next
                            </button>
                        </div>

                        {/* DESKTOP */}
                        <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">

                            {/* LEFT SIDE */}
                            <div className="flex items-center gap-6 text-sm text-gray-600 dark:text-gray-300">

                                {/* Showing info */}
                                <p>
                                    Showing{" "}
                                    <span className="font-medium text-gray-900 dark:text-white">
                                        {start}
                                    </span>{" "}
                                    to{" "}
                                    <span className="font-medium text-gray-900 dark:text-white">
                                        {end}
                                    </span>{" "}
                                    of{" "}
                                    <span className="font-medium text-gray-900 dark:text-white">
                                        {total}
                                    </span>{" "}
                                    results
                                </p>

                                {/* Rows per page dropdown */}
                                <div className="flex items-center gap-2">
                                    <span className="text-gray-500 dark:text-gray-400">Rows:</span>
                                    <select
                                        value={itemsPerPage}
                                        onChange={(e) => {
                                            setItemsPerPage(Number(e.target.value));
                                            setCurrentPage(0);
                                        }}
                                        className="
                rounded-md
                border
                border-gray-300 dark:border-white/10
                bg-white dark:bg-white/5
                px-3
                py-1.5
                text-sm
                text-gray-700 dark:text-gray-200
                hover:bg-gray-50 dark:hover:bg-white/10
                focus:outline-none
                focus:ring-2
                focus:ring-indigo-500
              "
                                    >
                                        {[10, 25, 50, 100].map((n) => (
                                            <option key={n} value={n} className="bg-white dark:bg-gray-900">
                                                {n}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* RIGHT SIDE (Page Numbers) */}
                            <div>
                                <nav
                                    aria-label="Pagination"
                                    className="isolate inline-flex -space-x-px rounded-md"
                                >
                                    {/* Previous */}
                                    <button
                                        disabled={currentPage === 0}
                                        onClick={() => setCurrentPage((p) => p - 1)}
                                        className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-500 dark:text-gray-400 border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/5 disabled:opacity-40"
                                    >
                                        ‹
                                    </button>

                                    {/* First page if hidden */}
                                    {startPage > 0 && (
                                        <>
                                            <button
                                                onClick={() => setCurrentPage(0)}
                                                className="px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/5"
                                            >
                                                1
                                            </button>
                                            {startPage > 1 && (
                                                <span className="px-4 py-2 text-sm font-semibold text-gray-500 dark:text-gray-400">
                                                    ...
                                                </span>
                                            )}
                                        </>
                                    )}

                                    {/* Page numbers */}
                                    {pages.map((p) => (
                                        <button
                                            key={p}
                                            onClick={() => setCurrentPage(p)}
                                            className={`px-4 py-2 text-sm font-semibold border border-gray-300 dark:border-white/10 ${p === currentPage
                                                ? "z-10 bg-indigo-500 text-white"
                                                : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5"
                                                }`}
                                        >
                                            {p + 1}
                                        </button>
                                    ))}

                                    {/* Last page if hidden */}
                                    {endPage < totalPages - 1 && (
                                        <>
                                            {endPage < totalPages - 2 && (
                                                <span className="px-4 py-2 text-sm font-semibold text-gray-500 dark:text-gray-400">
                                                    ...
                                                </span>
                                            )}
                                            <button
                                                onClick={() => setCurrentPage(totalPages - 1)}
                                                className="px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/5"
                                            >
                                                {totalPages}
                                            </button>
                                        </>
                                    )}

                                    {/* Next */}
                                    <button
                                        disabled={currentPage >= totalPages - 1}
                                        onClick={() => setCurrentPage((p) => p + 1)}
                                        className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-500 dark:text-gray-400 border border-gray-300 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/5 disabled:opacity-40"
                                    >
                                        ›
                                    </button>
                                </nav>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Modal */}
            <LookupModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                onSave={handleSave}
                item={editingItem}
                districts={districts}
                needsDistrict={needsDistrict}
            />
        </div>
    );
}