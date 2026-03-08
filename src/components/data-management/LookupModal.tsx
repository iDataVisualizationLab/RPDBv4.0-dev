"use client";

import { useState, useEffect } from "react";

export default function LookupModal({
  open,
  onClose,
  onSave,
  item,
  districts,
  needsDistrict,
}: any) {

  // Initialize the form state with proper defaults
  const [form, setForm] = useState({
    strName: undefined as string | undefined,
    strDescription: undefined as string | undefined,
    strRemark: undefined as string | undefined,
    intDistrictId: undefined as number | undefined, // Use undefined instead of null
  });

  // Populate the form with item data when the modal is opened and item is available
  useEffect(() => {
    if (item) {
      setForm({
        strName: item.strName || undefined,
        strDescription: item.strDescription || undefined,
        strRemark: item.strRemark || undefined,
        intDistrictId: item.intDistrictId ?? undefined, // Ensure undefined if not available
      });
    }
  }, [item]);

  // If the modal is not open, return null to avoid rendering it
  if (!open) return null;

  // JSX for the modal
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div
        className="bg-[var(--theme-color)] rounded-lg w-[500px] p-6 shadow-lg"
        style={{
          backgroundColor: "var(--theme-color)",
        }}
      >
        <h2
          className="text-lg font-semibold mb-4"
          style={{ color: "var(--theme-foreground)" }}
        >
          {item ? "Edit" : "Add"} Lookup
        </h2>

        <div className="space-y-3">
          {/* Name Input */}
          <input
            placeholder="Name"
            value={form.strName}
            onChange={(e) =>
              setForm({ ...form, strName: e.target.value })
            }
            className="w-full border-[var(--theme-shade)] rounded px-3 py-2"
            style={{
              backgroundColor: "var(--theme-shade)",
              color: "var(--theme-foreground)",
            }}
          />

          {/* District dropdown (only show if `needsDistrict` is true) */}
          {needsDistrict && (
            <select
              value={form.intDistrictId ?? ""} // Ensure undefined does not cause errors
              onChange={(e) =>
                setForm({ ...form, intDistrictId: Number(e.target.value) })
              }
              className="w-full border-[var(--theme-shade)] rounded px-3 py-2"
              style={{
                backgroundColor: "var(--theme-shade)",
                color: "var(--theme-foreground)",
              }}
            >
              <option value="">Select District</option>
              {districts.map((d: any) => (
                <option key={d.intId} value={d.intId}>
                  {d.strName}
                </option>
              ))}
            </select>
          )}

          {/* Description Input */}
          <textarea
            placeholder="Description"
            value={form.strDescription}
            onChange={(e) =>
              setForm({ ...form, strDescription: e.target.value })
            }
            className="w-full border-[var(--theme-shade)] rounded px-3 py-2"
            style={{
              backgroundColor: "var(--theme-shade)",
              color: "var(--theme-foreground)",
            }}
          />

          {/* Remark Input */}
          <textarea
            placeholder="Remark"
            value={form.strRemark}
            onChange={(e) =>
              setForm({ ...form, strRemark: e.target.value })
            }
            className="w-full border-[var(--theme-shade)] rounded px-3 py-2"
            style={{
              backgroundColor: "var(--theme-shade)",
              color: "var(--theme-foreground)",
            }}
          />
        </div>

        <div className="flex justify-end gap-2 mt-6">
          {/* Cancel Button */}
          <button
            onClick={onClose}
            className="px-4 py-2 border-[var(--theme-shade)] rounded"
            style={{
              backgroundColor: "var(--theme-shade)",
              color: "var(--theme-foreground)",
            }}
          >
            Cancel
          </button>

          {/* Save Button */}
          <button
            onClick={() => onSave(form)}
            className="px-4 py-2 bg-[var(--theme-active)] text-[var(--theme-activeFont)] rounded"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}