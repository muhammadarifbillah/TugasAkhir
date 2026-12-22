import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { DashboardEmpty } from "@/components/dashboard/dashboard-empty";
import { PixelEmpty } from "./pixel-empty";
import { PixelFrame } from "./pixel-frame";
import { PixelPageHead } from "./pixel-page-head";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const at = (o: object, path: string) => path.split(".").reduce<unknown>((v, k) => (v as Record<string, unknown>)?.[k], o);

describe("PixelPageHead", () => {
  it("renders one h1 in a pixel frame with title bar, lede, 24px icon, actions, children and footer", () => {
    const html = renderToStaticMarkup(
      createElement(
        PixelPageHead,
        {
          bar: "FUSE",
          title: "Settings",
          lede: "One line.",
          icon: "lock",
          actions: createElement("a", { href: "/x" }, "Act"),
          footer: createElement("nav", null, "Links"),
        },
        createElement("small", null, "Extra"),
      ),
    );
    expect(html).toContain("px-frame");
    expect(html).toContain("px-titlebar");
    expect(html).toContain("FUSE");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Settings<\/h1>/);
    expect(html).toContain("One line.");
    expect(html).toMatch(/<svg[^>]*width="24"[^>]*aria-hidden="true"/);
    for (const s of ['<a href="/x">Act</a>', "<small>Extra</small>", "<nav>Links</nav>"]) expect(html).toContain(s);
  });

  it("drops the icon tile when no icon is given", () => {
    const html = renderToStaticMarkup(createElement(PixelPageHead, { bar: "B", title: "T" }));
    expect(html).not.toContain("<svg");
  });
});

describe("PixelFrame window controls", () => {
  it("are decorative: aria-hidden, no pointer, no hover", () => {
    const html = renderToStaticMarkup(createElement(PixelFrame, { title: "x" } as ComponentProps<typeof PixelFrame>, "y"));
    const tag = html.slice(html.lastIndexOf("<", html.indexOf("data-px-controls")), html.indexOf(">", html.indexOf("data-px-controls")));
    for (const s of ['aria-hidden="true"', "pointer-events-none", "select-none"]) expect(tag).toContain(s);
  });
});

describe("PixelEmpty", () => {
  it("renders a pixel frame with a 32px icon, the text, the next step and the action", () => {
    const html = renderToStaticMarkup(
      createElement(PixelEmpty, { icon: "file", text: "Nothing yet.", next: "Do this.", action: createElement("a", { href: "/n" }, "Go") }),
    );
    expect(html).toContain("px-frame");
    expect(html).toMatch(/<svg[^>]*width="32"[^>]*aria-hidden="true"/);
    for (const s of ["Nothing yet.", "Do this.", '<a href="/n">Go</a>']) expect(html).toContain(s);
  });
});

describe("pages use the pixel head", () => {
  const PAGES = [
    "src/app/[lang]/settings/page.tsx",
    "src/app/[lang]/settings/history/page.tsx",
    "src/app/[lang]/settings/databases/page.tsx",
    "src/app/[lang]/settings/audit/page.tsx",
    "src/app/[lang]/guide/page.tsx",
    "src/app/[lang]/profile/page.tsx",
    "src/app/[lang]/studio/[projectId]/activity/page.tsx",
  ];
  it.each(PAGES)("%s renders its h1 only through PixelPageHead", (p) => {
    const src = read(p);
    expect(src.match(/<PixelPageHead/g)).toHaveLength(1);
    expect(src).not.toContain("<h1");
    expect(src).not.toContain("fuse-hero-banner");
  });

  it("guide body typography is unchanged", () => {
    const src = read("src/app/[lang]/guide/page.tsx");
    for (const s of [
      'className="mt-3 text-sm leading-relaxed text-foreground/85"',
      'className="text-xl font-semibold"',
      "dict.guide.note",
      "dict.guide.intro",
    ])
      expect(src).toContain(s);
  });
});

describe("empty states share PixelEmpty and say what to do next", () => {
  const NEXT_KEYS = ["history.emptyNext", "audit.emptyNext", "databases.emptyNext", "settings.noApiKeysNext", "studio.activity.emptyNext"];
  it.each(NEXT_KEYS)("%s exists in both dictionaries", (k) => {
    for (const d of [id, en]) expect(typeof at(d, k), k).toBe("string");
    expect(at(id, k)).not.toBe(at(en, k));
  });

  it.each([
    ["src/app/[lang]/settings/history/page.tsx", "dict.history.emptyNext"],
    ["src/app/[lang]/settings/audit/page.tsx", "dict.audit.emptyNext"],
    ["src/components/settings/database-list.tsx", "labels.emptyNext"],
    ["src/components/settings/byok-manager.tsx", "dict.settings.noApiKeysNext"],
    ["src/app/[lang]/studio/[projectId]/activity/page.tsx", "activity.emptyNext"],
  ])("%s uses PixelEmpty with %s", (p, next) => {
    const src = read(p);
    expect(src).toContain("<PixelEmpty");
    expect(src).not.toContain("<EmptyState");
    expect(src).toContain(next);
  });

  it("the databases page passes the next step to the list", () => {
    expect(read("src/app/[lang]/settings/databases/page.tsx")).toContain("emptyNext: dict.databases.emptyNext");
  });

  it("the dashboard empty state sits in a pixel frame with a pixel icon", () => {
    const html = renderToStaticMarkup(createElement(DashboardEmpty, { dict: en, lang: "en" }));
    expect(html).toContain("px-frame");
    expect(html).toContain("px-titlebar");
    expect(html).toMatch(/<svg[^>]*width="32"/);
    expect(html).toContain(en.dashboard.emptyTitle);
    expect(html).toContain('href="/en/projects/new"');
  });
});
