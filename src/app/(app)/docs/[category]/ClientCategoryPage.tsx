"use client";
import { useEffect, useState } from "react";
import { CATEGORY_CONFIG } from "@/app/(app)/docs/categories";
import DocList from "@/components/docs/DocList";
import { useSideNavContext } from "@/context/SideNavContext";
import { getAssetByResource } from "@/lib/api";
import { usePathname } from "next/navigation";
import { findSectionByPath } from "@/lib/nav";

export default function ClientCategoryPage({ category }: { category: string }) {
  const cfg = CATEGORY_CONFIG[category]!;
  const { menu } = useSideNavContext(); // use menu, not selectedResource
  const pathname = usePathname();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!menu.length) return;

    // Derive resource from current pathname synchronously — never stale
    const match = findSectionByPath(menu, pathname);
    const resourceId = match?.intId;
    if (!resourceId) return;

    setLoading(true);
    setError(false);
    let cancelled = false;

    const loadData = async () => {
      try {
        const plainData = await getAssetByResource(resourceId, "DOCUMENT", true);
        if (!cancelled) setData(plainData);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadData();
    return () => { cancelled = true; };
  }, [pathname, menu]);

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error loading. Please try again later.</div>;

  return <DocList data={data} title={cfg.title} />;
}