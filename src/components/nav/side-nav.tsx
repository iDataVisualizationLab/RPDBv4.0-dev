"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { route, routePublic } from "@/config";
import Image from "next/image";
import { Icon } from "@iconify/react";
import { useSideNavContext } from "@/context/SideNavContext";
import { useAuthChanged } from '@/hooks/useAuthChanged';

const SideNav = () => {
  const { menu, loading, refreshMenu } = useSideNavContext();
  
  useAuthChanged(() => {
    refreshMenu();
  });

  if (loading) {
    return (
      <aside className="md:w-60 h-screen fixed hidden md:flex flex-col bg-[var(--theme-color)] text-[var(--theme-foreground)] shadow-xl">
        <div className="p-6 text-sm opacity-60">Loading menu...</div>
      </aside>
    );
  }

  return (
    <aside className="md:w-60 h-screen fixed hidden md:flex flex-col bg-[var(--theme-color)] text-[var(--theme-foreground)] shadow-xl">

      {/* Logo Section */}
      <div className="flex items-center gap-3 px-6 h-16">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src={`${routePublic}/img/txdot-logo.png`}
            alt="Logo"
            width={32}
            height={32}
            className="h-8 w-auto object-contain rounded-lg"
          />
          <span className="font-semibold text-lg tracking-wide">
            RPDB v4.0
          </span>
        </Link>
      </div>

      <ScrollArea className="flex-1">
        <nav className="flex flex-col gap-1 px-2 py-4">
          {menu.map((item) => (
            <MenuItem key={item.intId} item={item} />
          ))}
        </nav>
      </ScrollArea>

    </aside>
  );
};

export default SideNav;
const itemBaseClass =
  "p-1.5 px-3 rounded-xl transition-colors duration-200 text-sm";

const MenuItem = ({ item, depth = 0 }: { item: any; depth?: number; }) => {
  const pathname = usePathname();
  // const { selectedResource } = useSideNavContext();

  const isActive = pathname.startsWith(item.path || "");
  const activeClass = isActive
    ? 'bg-[var(--theme-active)] text-[var(--theme-activeFont)] shadow-sm font-medium'
    : 'bg-[var(--theme-shade)] text-[var(--theme-foreground)] hover:bg-[var(--theme-hover)] font-normal';

  const indent = `pl-${Math.min(depth * 4, 12)}`;

  const icon =
    item.strIcon ? <Icon icon={item.strIcon} className="text-lg" /> : null;

  // ────────────────────────────────────────────
  // CHILDREN → show accordion
  // ────────────────────────────────────────────
  if (item.children && item.children.length > 0) {
    return (
      <Accordion type="single" collapsible>
        <AccordionItem
          value={String(item.intId)}
          className="rounded-xl !border-none before:!hidden bg-[var(--theme-shade)]"
        >
          <AccordionTrigger
            showArrow
            className={`${itemBaseClass} ${activeClass} text-left w-full ${indent}`}
          >
            <div className="flex items-center gap-3">
              {icon}
              <span>{item.strName}</span>
            </div>
          </AccordionTrigger>

          <AccordionContent>
            <div className="flex flex-col gap-1 pl-4 mt-1">
              {item.children.map((c: any) => (
                <MenuItem key={c.intId} item={c} depth={depth + 1} />
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    );
  }

  // ────────────────────────────────────────────
  // LEAF → simple link
  // ────────────────────────────────────────────
  return (
    <Link
      href={item.path}
      // onClick={() => console.log(selectedResource)}
      className={`${itemBaseClass} ${activeClass} ${indent}`}
    >
      <div className="flex items-center gap-3">
        {icon}
        <span>{item.strName}</span>
      </div>
    </Link>
  );
};
