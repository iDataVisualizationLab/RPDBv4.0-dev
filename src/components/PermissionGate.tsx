"use client";
import { useSideNavContext } from "@/context/SideNavContext";
import { usePermission } from "@/hooks/usePermission";
import { usePathname } from "next/navigation";
import { findSectionByPath } from "@/lib/nav";

export default function PermissionGate({ children }: { children: React.ReactNode }) {
  const { menu, loading: menuLoading } = useSideNavContext();
  const { can, loading: permLoading } = usePermission(); // get permission loading too
  const pathname = usePathname();

  // Wait for BOTH menu and permissions to load
  if (menuLoading || permLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <span>Loading…</span>
      </div>
    );
  }

  const currentItem = findSectionByPath(menu, pathname);
  console.log("PermissionGate: currentItem =", currentItem);

  if (!can('view', currentItem?.intId ?? null)) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4">
        <h1 className="text-2xl font-semibold">Access Denied</h1>
        <p className="text-muted-foreground">You don&apos;t have permission to view this page.</p>
      </div>
    );
  }

  return <>{children}</>;
}