// src/components/docs/DocList.tsx
"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useGlobalLoading } from "@/context/GlobalLoadingContext";
import { FiEdit3, FiTrash2, FiPlus } from "react-icons/fi";
import {
  addAsset,
  updateAsset,
  deleteAsset,
} from "@/lib/api";
import { useSideNavContext } from "@/context/SideNavContext";


/* ============================================================
   Types
============================================================ */
interface Doc {
  intId: number | string;
  strName: string;
  strUrlPath: string;
}

interface DocListProps {
  data: Doc[];
  title?: string;
}

/* ============================================================
   Component
============================================================ */
export default function DocList({ data, title = "Documents" }: DocListProps) {
  const { setLoading } = useGlobalLoading();
  const { selectedResource } = useSideNavContext();
  const [isLoaded, setIsLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [docList, setDocList] = useState<Doc[]>(data);
  const [userRole, setUserRole] = useState<string | null>(null);

  /* ---------------- Admin modal states ---------------- */
  const [showAdd, setShowAdd] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);

  /* ---------------- Form states ---------------- */
  const [addstrName, setAddstrName] = useState("");
  const [addstrUrlPath, setAddstrUrlPath] = useState("");
  const [addError, setAddError] = useState<string | null>(null);

  const [editstrName, setEditstrName] = useState("");
  const [editstrUrlPath, setEditstrUrlPath] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  /* ============================================================
     Effects
  ============================================================ */
  useEffect(() => {
    const role = localStorage.getItem("role");
    setUserRole(role);
  }, []);

  useEffect(() => {
    setDocList(data);
  }, [data]);

  // EXACT SAME loading pattern as other pages
  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      setIsLoaded(true);
      setLoading(false);
    }, 1000);

    return () => {
      clearTimeout(timer);
      setLoading(false);
    };
  }, [setLoading]);

  /* ============================================================
     Filtering
  ============================================================ */
  const filteredData = useMemo(() => {
    return docList.filter((doc) =>
      doc.strName.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [docList, searchQuery]);

  /* ============================================================
     Handlers
  ============================================================ */
  // const handleAddDoc = () => {
  //   setAddError(null);

  //   if (!addstrName.trim()) {
  //     setAddError("Name is required.");
  //     return;
  //   }
  //   if (!addstrUrlPath.trim()) {
  //     setAddError("Link is required.");
  //     return;
  //   }
  //   if (!addstrUrlPath.startsWith("http://") && !addstrUrlPath.startsWith("https://")) {
  //     setAddError("Link must start with http:// or https://");
  //     return;
  //   }

  //   const newDoc: Doc = {
  //     intId: docList.length + 1,
  //     strName: addstrName.trim(),
  //     strUrlPath: addstrUrlPath.trim(),
  //   };

  //   setDocList((prev) => [newDoc, ...prev]);
  //   setAddstrName("");
  //   setAddstrUrlPath("");
  //   setShowAdd(false);
  // };

  const handleAddDoc = async () => {
    setAddError(null);

    if (!addstrName.trim()) {
      setAddError("Name is required.");
      return;
    }
    if (!addstrUrlPath.trim()) {
      setAddError("Link is required.");
      return;
    }
    if (!/^https?:\/\//.test(addstrUrlPath)) {
      setAddError("Link must start with http:// or https://");
      return;
    }

    try {
      const assetId = await addAsset(
        Number(selectedResource),
        {
          resourceId: Number(selectedResource),

          strName: addstrName.trim(),
          strUrlPath: addstrUrlPath.trim(),
          strFilePath: null,
          strImgPath: null,
          strContentHash: null,

          strResearchProject: null,
          strAuthors: null,
          strOrganization: null,

          datAssetDate: null,
          chrAssetDatePrecision: "Y",
          strAssetTypeCode: "DOCUMENT"
        });

      setDocList((prev) => [
        {
          intId: assetId,
          strName: addstrName.trim(),
          strUrlPath: addstrUrlPath.trim(),
        },
        ...prev,
      ]);

      setShowAdd(false);
      setAddstrName("");
      setAddstrUrlPath("");
    } catch (err) {
      console.error(err);
      setAddError("Failed to add document.");
    }
  };


  const handleEditDoc = (index: number) => {
    const doc = filteredData[index];
    const originalIndex = docList.findIndex((d) => d.intId === doc.intId);

    setEditIndex(originalIndex);
    setEditstrName(doc.strName);
    setEditstrUrlPath(doc.strUrlPath);
    setEditError(null);
    setShowEdit(true);
  };

  // const handleUpdateDoc = () => {
  //   setEditError(null);

  //   if (!editstrName.trim()) {
  //     setEditError("strName is required.");
  //     return;
  //   }
  //   if (!editstrUrlPath.trim()) {
  //     setEditError("strUrlPath is required.");
  //     return;
  //   }
  //   if (!editstrUrlPath.startsWith("http://") && !editstrUrlPath.startsWith("https://")) {
  //     setEditError("strUrlPath must start with http:// or https://");
  //     return;
  //   }

  //   if (editIndex !== null) {
  //     const updatedDoc: Doc = {
  //       ...docList[editIndex],
  //       strName: editstrName.trim(),
  //       strUrlPath: editstrUrlPath.trim(),
  //     };

  //     setDocList((prev) =>
  //       prev.map((doc, i) => (i === editIndex ? updatedDoc : doc))
  //     );
  //     setShowEdit(false);
  //   }
  // };

  const handleUpdateDoc = async () => {
    if (editIndex === null) return;

    setEditError(null);

    if (!editstrName.trim()) {
      setEditError("Name is required.");
      return;
    }
    if (!editstrUrlPath.trim()) {
      setEditError("Link is required.");
      return;
    }
    if (!/^https?:\/\//.test(editstrUrlPath)) {
      setEditError("Link must start with http:// or https://");
      return;
    }

    const doc = docList[editIndex];

    try {
      await updateAsset(
        Number(selectedResource),
        {
        intId: Number(doc.intId),

        strName: editstrName.trim(),
        strUrlPath: editstrUrlPath.trim(),
        strFilePath: "",
        strImgPath: "",
        strContentHash: "",

        strResearchProject: "",
        strAuthors: "",
        strOrganization: "",

        datAssetDate: null,
        chrAssetDatePrecision: "Y",
      });

      setDocList((prev) =>
        prev.map((d, i) =>
          i === editIndex
            ? { ...d, strName: editstrName, strUrlPath: editstrUrlPath }
            : d
        )
      );

      setShowEdit(false);
    } catch (err) {
      console.error(err);
      setEditError("Failed to update document.");
    }
  };


  // const handleDeleteDoc = (index: number) => {
  //   if (confirm("Are you sure you want to delete this document?")) {
  //     const doc = filteredData[index];
  //     const originalIndex = docList.findIndex((d) => d.intId === doc.intId);
  //     setDocList((prev) => prev.filter((_, i) => i !== originalIndex));
  //   }
  // };
  const handleDeleteDoc = async (index: number) => {
    const doc = filteredData[index];
    if (!doc) return;

    if (!confirm("Are you sure you want to delete this document?")) return;

    try {
      await deleteAsset({
        assetId: Number(doc.intId),
        resourceId: Number(selectedResource),
      });

      setDocList((prev) =>
        prev.filter((d) => d.intId !== doc.intId)
      );
    } catch (err) {
      console.error(err);
      alert("Failed to delete document.");
    }
  };


  /* ============================================================
     Render
  ============================================================ */
  // If not loaded, return empty div (global loader will show)
  if (!isLoaded) {
    return <div></div>;
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 'bold', textAlign: 'center', marginBottom: '1rem' }}>
        {title}
      </h1>

      {/* Search Bar with Reset Button and Add Button */}
      <div style={{ textAlign: 'center', marginBottom: '2rem', display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
        <input
          type="text"
          placeholder={`Search ${title}...`}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            padding: '0.5rem 1rem',
            width: '100%',
            maxWidth: '400px',
            borderRadius: '4px',
            border: '1px solid #ccc',
            fontSize: '1rem',
          }}
        />
        <button
          onClick={() => setSearchQuery('')}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '4px',
            border: '1px solid #ccc',
            backgroundColor: '#f2f2f2',
            fontSize: '1rem',
            cursor: 'pointer'
          }}
        >
          Reset
        </button>
        {userRole === 'admin' && (
          <button
            onClick={() => {
              setAddstrName('');
              setAddstrUrlPath('');
              setAddError(null);
              setShowAdd(true);
            }}
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '4px',
              border: '1px solid #0070f3',
              backgroundColor: '#0070f3',
              color: 'white',
              fontSize: '1rem',
              cursor: 'pointer',
              marginLeft: '0.5rem',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#0051b3')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#0070f3')}
          >
            <FiPlus size={16} />
            Add Spec
          </button>
        )}
      </div>

      {/* List of Filtered Specifications */}
      <div style={{
        maxHeight: "80vh",
        overflowY: "auto",
        paddingRight: "0.5rem"
      }}>
        {filteredData.length === 0 ? (
          <p style={{ color: 'red', textAlign: 'center' }}>No matching {title} found.</p>
        ) : (
          filteredData.map((row, index) => (
            <div
              key={index}
              style={{
                border: '1px solid #ccc',
                borderRadius: '4px',
                padding: '1rem',
                marginBottom: '1rem',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
              }}
            >
              <div style={{ flex: 1 }}>
                <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                  {row.strName}
                </h2>
                <a
                  href={row.strUrlPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    color: '#0070f3',
                    textDecoration: 'none',
                    overflowWrap: 'anywhere',
                    fontSize: '0.875rem',
                  }}
                >
                  {row.strUrlPath}
                </a>
              </div>
              {userRole === 'admin' && (
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }}>
                  <button
                    onClick={() => handleEditDoc(index)}
                    title="Edit specification"
                    style={{
                      backgroundColor: '#28a745',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '0.5rem 0.75rem',
                      cursor: 'pointer',
                      fontSize: '1rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'background-color 0.2s',
                    }}
                    onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#218838')}
                    onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#28a745')}
                  >
                    <FiEdit3 size={16} />
                  </button>
                  <button
                    onClick={() => handleDeleteDoc(index)}
                    title="Delete specification"
                    style={{
                      backgroundColor: '#dc3545',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '0.5rem 0.75rem',
                      cursor: 'pointer',
                      fontSize: '1rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'background-color 0.2s',
                    }}
                    onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#c82333')}
                    onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#dc3545')}
                  >
                    <FiTrash2 size={16} />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAdd && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
          }}
          onClick={() => setShowAdd(false)}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '8px',
              width: '90%',
              maxWidth: '560px',
              padding: '1rem',
              boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '1.25rem' }}>Add Specification</h2>

            <p style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '0.875rem', color: '#333' }}>
              Fields marked <span style={{ color: '#b00020', fontWeight: 600 }}>*</span> are required.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                  Name <span style={{ color: '#b00020' }}>*</span>
                </label>
                <input
                  required
                  aria-required="true"
                  type="text"
                  value={addstrName}
                  onChange={(e) => setAddstrName(e.target.value)}
                  placeholder="Enter specification name"
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #ccc', borderRadius: '4px' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                  Link <span style={{ color: '#b00020' }}>*</span>
                </label>
                <input
                  required
                  aria-required="true"
                  type="url"
                  value={addstrUrlPath}
                  onChange={(e) => setAddstrUrlPath(e.target.value)}
                  placeholder="Enter specification link (http:// or https://)"
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #ccc', borderRadius: '4px' }}
                />
              </div>
              {addError && (
                <div style={{ color: '#b00020', fontSize: '0.875rem' }}>{addError}</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button
                  onClick={() => setShowAdd(false)}
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: '4px',
                    border: '1px solid #ccc',
                    backgroundColor: '#f2f2f2',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddDoc}
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: '4px',
                    border: '1px solid #0070f3',
                    backgroundColor: '#0070f3',
                    color: 'white',
                    cursor: 'pointer',
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#0051b3')}
                  onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#0070f3')}
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEdit && editIndex !== null && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
          }}
          onClick={() => setShowEdit(false)}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '8px',
              width: '90%',
              maxWidth: '560px',
              padding: '1rem',
              boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '1.25rem' }}>Edit Specification</h2>

            <p style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '0.875rem', color: '#333' }}>
              Fields marked <span style={{ color: '#b00020', fontWeight: 600 }}>*</span> are required.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                  Name <span style={{ color: '#b00020' }}>*</span>
                </label>
                <input
                  required
                  aria-required="true"
                  type="text"
                  value={editstrName}
                  onChange={(e) => setEditstrName(e.target.value)}
                  placeholder="Enter specification name"
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #ccc', borderRadius: '4px' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                  Link <span style={{ color: '#b00020' }}>*</span>
                </label>
                <input
                  required
                  aria-required="true"
                  type="url"
                  value={editstrUrlPath}
                  onChange={(e) => setEditstrUrlPath(e.target.value)}
                  placeholder="Enter specification link (http:// or https://)"
                  style={{ width: '100%', padding: '0.5rem', border: '1px solid #ccc', borderRadius: '4px' }}
                />
              </div>
              {editError && (
                <div style={{ color: '#b00020', fontSize: '0.875rem' }}>{editError}</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button
                  onClick={() => setShowEdit(false)}
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: '4px',
                    border: '1px solid #ccc',
                    backgroundColor: '#f2f2f2',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateDoc}
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: '4px',
                    border: '1px solid #28a745',
                    backgroundColor: '#28a745',
                    color: 'white',
                    cursor: 'pointer',
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#218838')}
                  onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#28a745')}
                >
                  Update
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}