"use client";
import { useEffect, useState } from "react";
import { CATEGORY_CONFIG } from "@/app/(app)/docs/categories";
import DocList from "@/components/docs/DocList";
import { useSideNavContext } from "@/context/SideNavContext";
import { getAssetByResource } from "@/lib/api";

export default function ClientCategoryPage({ category }: { category: string }) {
  const cfg = CATEGORY_CONFIG[category]!;
  const { selectedResource } = useSideNavContext();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {

    setLoading(true);
    const loadData = async () => {
      try {
        const plainData = await getAssetByResource(selectedResource ?? 0, "DOCUMENT", true);

        // console.log("Manual & Guidelines - data length:", plainData?.length);
        // console.log("Manual & Guidelines - first item:", plainData?.[0]);
        setData(plainData);
      } catch (err) {
        // console.error("Manual & Guidelines - fetch error:", err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [selectedResource]);

  if (loading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>Error loading manuals and guidelines. Please try again later.</div>;
  }

  return <DocList data={data} title={cfg.title} />;
}
