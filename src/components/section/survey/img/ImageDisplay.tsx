import React, { useEffect, useState } from 'react';
import { FaImage, FaEdit } from 'react-icons/fa';
import ImageGallery from '@/components/img/ImageGallery';
import { convertDate, labelKey } from '@/lib/date';
import {
  getSurveyImagesBySectionDataId, SurveyImage,
  syncSurveyImages,
  uploadProxy
} from '@/lib/api';
import ImageEditModal from './ImageEditModal';
import { useDialog } from "@/context/ModalContext";
import { usePermission } from "@/hooks/usePermission";

interface SurveyImageDisplayProps {
  sectionDataId: number | null;
  name?: string;
  resourceId?: number | null;
}

const SurveyImageDisplay: React.FC<SurveyImageDisplayProps> = ({
  sectionDataId,
  name,
  resourceId,
}) => {
  const [surveyImages, setSurveyImages] = useState<SurveyImage[]>([]);
  const [groupedImages, setGroupedImages] = useState<Record<string, SurveyImage[]>>({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const dialog = useDialog();
  const { can } = usePermission();

  const canAdd = can('create', resourceId ?? null);
  const canEdit = can('update', resourceId ?? null);

  /* =====================================================
     FETCH
  ===================================================== */

  useEffect(() => {
    const fetchImages = async () => {
      try {
        const data = await getSurveyImagesBySectionDataId(
          sectionDataId,
          resourceId ?? null
        );

        const normalized = data.map(img => ({
          ...img,
          blnKeep: true,
        }));

        const grouped = normalized.reduce<Record<string, SurveyImage[]>>(
          (acc, img) => {
            const date = convertDate(img.datDate) ?? img.datDate ?? "Unknown Date";
            acc[date] = acc[date] || [];
            acc[date].push(img);
            return acc;
          },
          {}
        );

        setSurveyImages(normalized);
        setGroupedImages(grouped);
      } catch (err) {
        console.error('Failed to fetch images:', err);
      }
    };

    fetchImages();
  }, [sectionDataId, resourceId]);

  /* =====================================================
     EDIT
  ===================================================== */

  const handleEditImages = () => {
    setIsModalOpen(true);
  };

  /* =====================================================
     SAVE (JSON DB SYNC)
  ===================================================== */

  const handleSaveImages = async (
    updatedGroups: { date: string; images: SurveyImage[] }[],
    onDone?: () => void
  ) => {
    try {
      for (const group of updatedGroups) {
        for (const img of group.images) {
          if (!img.intId && img.file && img.blnKeep) {
            await uploadProxy(
              img.strUrlPath,
              img.file,
              resourceId ?? null
            );
          }
        }
      }

      /*
        RULE:
        - intId + blnKeep=false → DELETE
        - no intId + blnKeep=true → ADD
        - blnKeep=true + intId → KEEP
      */

      const syncPayload = updatedGroups.flatMap(group =>
        group.images.map(img => ({
          intId: img.intId,
          strName: img.file?.name ?? img.strName,
          strUrlPath: img.strUrlPath,
          datDate: group.date,
          blnKeep: img.blnKeep,
        }))
      );

      await syncSurveyImages({
        sectionDataId: sectionDataId!,
        resourceId: resourceId!,
        images: syncPayload,
      });

      const fresh = await getSurveyImagesBySectionDataId(
        sectionDataId,
        resourceId ?? null
      );

      const normalized = fresh.map(img => ({
        ...img,
        blnKeep: true,
      }));

      const regrouped = normalized.reduce<Record<string, SurveyImage[]>>(
        (acc, img) => {
          const date = convertDate(img.datDate) ?? img.datDate ?? "Unknown Date";
          acc[date] = acc[date] || [];
          acc[date].push(img);
          return acc;
        },
        {}
      );

      setSurveyImages(normalized);
      setGroupedImages(regrouped);

      setIsModalOpen(false);
      await dialog.alert(
        "Images Saved",
        "Survey images were saved successfully.",
        "success"
      );
    } catch (err) {
      console.error(err);
      await dialog.alert(
        "Save Failed",
        err instanceof Error ? err.message : "Unknown error",
        "error"
      );
    } finally {
      if (onDone) onDone();
    }
  };

  /* =====================================================
     DERIVE currentImages FOR MODAL
  ===================================================== */

  const currentImages = Object.entries(groupedImages).map(
    ([date, images]) => ({
      date,
      images,
    })
  );

  /* =====================================================
     RENDER
  ===================================================== */

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center mb-3">
        <h4 className="font-semibold text-lg text-green-700 border-b pb-2 flex items-center gap-2">
          <FaImage /> Survey Images
        </h4>

        {(canAdd || canEdit) && (
          <button
            onClick={handleEditImages}
            className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-2 text-sm"
          >
            <FaEdit size={12} />
            Edit Images
          </button>
        )}
      </div>

      {Object.keys(groupedImages).length > 0 ? (
        Object.entries(groupedImages)
          .map(([date, imgs]) => ({
            date,
            imgs: imgs.filter(i => i.blnKeep),
            label: convertDate(date) ?? date,
            key: labelKey(date) ?? date,
          }))
          .filter(g => g.imgs.length > 0)
          .sort((a, b) => b.key.toString().localeCompare(a.key.toString()))
          .map(({ date, imgs, label }) => (
            <div key={date} className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="bg-blue-200 text-blue-800 rounded-full px-3 py-1 text-sm font-medium">
                  {label}
                </span>
              </div>
              <ImageGallery images={imgs.map(img => img.strUrlPath)} />
            </div>
          ))
      ) : (
        <p className="italic">No survey images available.</p>
      )}

      {(canAdd || canEdit) && (
        <ImageEditModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          sectionId={String(sectionDataId)}
          name={name}
          currentImages={currentImages}
          onSave={(updated, done) => handleSaveImages(updated, done)}
        />
      )}
    </div>
  );
};

export default SurveyImageDisplay;