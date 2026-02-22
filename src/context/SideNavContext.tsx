'use client';
// app/context/SideNavContext.tsx
import React, { createContext, useContext, useEffect, useState } from 'react';

import { getResourceHierarchy } from "@/lib/api";
import { buildTree } from "@/lib/nav";
import { usePathname } from 'next/navigation';

interface ResourceItem {
  intId: number;
  strName: string;
  strIcon?: string;
  intParentId?: number | null;
  children?: ResourceItem[];
  path: string;
}

interface SideNavContextProps {
  menu: ResourceItem[];
  loading: boolean;
  selectedResource: number | null;
  setSelectedResource: (index: number) => void;
  refreshMenu: () => Promise<void>;
}

function findSectionByPath(
  items: ResourceItem[],
  pathname: string
): ResourceItem | null {
  for (const item of items) {
    // exact match or nested route match
    if (pathname === item.path || pathname.startsWith(item.path + '/')) {
      return item;
    }

    if (item.children?.length) {
      const found = findSectionByPath(item.children, pathname);
      if (found) return found;
    }
  }
  return null;
}

const SideNavContext = createContext<SideNavContextProps | undefined>(undefined);

export const SideNavProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [menu, setMenu] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedResource, setSelectedResource] = useState<number | null>(null);
  const pathname = usePathname();
  
  const refreshMenu = async () => {
    setLoading(true);
    try {
      const flat = await getResourceHierarchy();
      const tree = buildTree(flat);
      setMenu(tree);
    } catch (e) {
      console.error("Failed to load section types:", e);
      setMenu([]);
    } finally {
      setLoading(false);
    }
  };

const resolveResourceFromPath = (pathname: string) => {
  if (!menu.length) return;

  const match = findSectionByPath(menu, pathname);
  setSelectedResource(match?.intId ?? null);
};
  // initial load
  useEffect(() => {
    refreshMenu();
  }, []);

useEffect(() => {
  if (!loading && menu.length) {
    resolveResourceFromPath(pathname);
  }
}, [pathname, menu, loading]);


  return (
    <SideNavContext.Provider
      value={{
        menu,
        loading,
        selectedResource,
        setSelectedResource,
        refreshMenu,
      }}
    >
      {children}
    </SideNavContext.Provider>
  );
};

export const useSideNavContext = () => {
  const context = useContext(SideNavContext);
  if (!context) {
    throw new Error("useSideNavContext must be used within a SideNavProvider");
  }
  return context;
};