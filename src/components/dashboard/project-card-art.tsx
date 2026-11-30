"use client";

import Image from "next/image";
import { useState } from "react";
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

/** The card screenshot after the design stage, with a Landing/Dasbor picker remembered per project in this browser. */
export function ProjectCardArt({ projectId, categoryId }: { projectId: string; categoryId: CategoryId }) {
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
          className="absolute right-2 top-2 z-10 flex gap-0.5 rounded-md bg-[#101820] p-0.5 text-[10px] font-medium shadow-[0_2px_6px_-2px_rgb(16_24_32/0.5)]"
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
                p.id === page.id ? "bg-[#F3F5F8] text-[#101820]" : "text-[#F3F5F8] hover:bg-[#1A222C]",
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
