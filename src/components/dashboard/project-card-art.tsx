"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { ProjectCardDesign } from "@/components/project-list";
import { DesignScreen } from "@/components/studio/design-screen";
import type { CategoryId } from "@/lib/site-categories";
import { SITE_TEMPLATES, type TemplatePage } from "@/lib/site-templates";
import { cn } from "@/lib/utils";

/** The page a project's card offers besides the landing page: its logged-in view. */
const DASHBOARD_PAGE: Record<CategoryId, string> = {
  marketplace: "seller",
  ecommerce: "account",
  lms: "instructors",
  saas: "analytics",
  clinic: "booking",
  company: "portfolio",
  news: "author",
  api: "auth",
};

/** [landing, dashboard] of the category's first template; a category without a distinct second page keeps one entry and no picker. */
export function cardPages(categoryId: CategoryId): readonly TemplatePage[] {
  const [landing, ...rest] = SITE_TEMPLATES[categoryId][0].pages;
  const dashboard = rest.find((page) => page.id === DASHBOARD_PAGE[categoryId]);
  return dashboard ? [landing, dashboard] : [landing];
}

const storageKey = (projectId: string) => `fuse.cardPage.${projectId}`;
const designKey = (projectId: string) => `fuse.cardScreen.${projectId}`;

/** The card screenshot after the design stage: the generated Stage 2 mockups when they exist, else the template. */
export function ProjectCardArt({
  projectId,
  categoryId,
  design,
}: {
  projectId: string;
  categoryId: CategoryId;
  design?: ProjectCardDesign[] | null;
}) {
  const designs = design ?? [];
  const pages = cardPages(categoryId);
  // Read once on the client, like AccessibilityToggle; the server render always starts on the landing page.
  const [pageId, setPageId] = useState(() => {
    if (typeof window === "undefined") return pages[0].id;
    const saved = window.localStorage.getItem(storageKey(projectId));
    return saved && pages.some((p) => p.id === saved) ? saved : pages[0].id;
  });
  const page = pages.find((p) => p.id === pageId) ?? pages[0];

  function pick(id: string) {
    setPageId(id);
    window.localStorage.setItem(storageKey(projectId), id);
  }

  // Same read-once rule; designs[0] is the home screen picked server-side.
  const [designId, setDesignId] = useState(() => {
    const saved = typeof window === "undefined" ? null : window.localStorage.getItem(designKey(projectId));
    return saved && designs.some((s) => s.id === saved) ? saved : designs[0]?.id;
  });
  const screen = designs.find((s) => s.id === designId) ?? designs[0];

  function pickDesign(id: string) {
    setDesignId(id);
    window.localStorage.setItem(designKey(projectId), id);
  }

  // The project's own Stage 2 design replaces the category template. Static and
  // sandboxed (no scripts, opaque origin), scaled to the card through the same
  // viewer the Studio uses.
  if (screen) {
    return (
      <>
        <div className="project-card-art aspect-[16/10] w-full" aria-hidden="true" inert>
          <DesignScreen html={screen.html} title={screen.name} device={screen.device} fill className="h-full" />
        </div>
        {designs.length > 1 && (
          // Native select: its chosen label renders on the server (Radix's Value does not).
          <div
            data-card-part="screen-picker"
            className="absolute right-2 top-2 z-10 flex max-w-[70%] items-center rounded-md border border-[#B9C3D8]/25 bg-[#0A1533] shadow-[0_2px_6px_-2px_rgb(10_21_51/0.5)]"
          >
            <select
              aria-label="Halaman desain"
              value={screen.id}
              onChange={(e) => pickDesign(e.target.value)}
              className="h-7 min-w-0 cursor-pointer appearance-none truncate rounded-md bg-transparent py-0 pl-2 pr-6 text-[10px] font-medium text-[#F5F0EA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F0EA]"
            >
              {designs.map((s) => (
                <option key={s.id} value={s.id} className="bg-[#F5F0EA] text-[#0A1533]">
                  {s.name}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-1 size-3 text-[#F5F0EA]" />
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div className="project-card-art relative" aria-hidden="true">
        <span className="relative block aspect-[16/10] w-full">
          <Image
            src={page.src}
            alt=""
            fill
            sizes="(min-width:1280px) 26rem, (min-width:768px) 45vw, 92vw"
            draggable={false}
            className="object-cover object-top"
          />
        </span>
      </div>
      {pages.length > 1 && (
        <div
          data-card-part="page-picker"
          role="group"
          aria-label="Halaman"
          className="absolute right-2 top-2 z-10 flex gap-0.5 rounded-md border border-[#B9C3D8]/25 bg-[#0A1533] p-0.5 text-[10px] font-medium shadow-[0_2px_6px_-2px_rgb(10_21_51/0.5)]"
        >
          {pages.map((p) => (
            <button
              key={p.id}
              type="button"
              data-page={p.id}
              aria-pressed={p.id === page.id}
              onClick={() => pick(p.id)}
              className={cn(
                "rounded px-1.5 py-0.5",
                p.id === page.id ? "bg-[#F5F0EA] text-[#0A1533]" : "text-[#F5F0EA] hover:bg-[#112250]",
              )}
            >
              {p.id === pages[0].id ? "Landing" : "Dasbor"}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
