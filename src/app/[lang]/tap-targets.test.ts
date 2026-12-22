import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
/** The className of the element whose text (JSX expression) is `label`. */
const classOf = (src: string, label: string) => {
  const end = src.indexOf(label);
  const open = src.lastIndexOf("<", src.lastIndexOf("className=", end));
  return src.slice(open, end).match(/className="([^"]*)"/)?.[1] ?? "";
};

describe("small text links are at least 24 px high without moving the layout", () => {
  it.each([
    ["src/components/settings/github-actions.tsx", "{s.githubPatCreate}"],
    ["src/app/[lang]/studio/[projectId]/page.tsx", "{overview.back}"],
    ["src/app/[lang]/studio/[projectId]/page.tsx", "{overview.controlMap}"],
    ["src/app/[lang]/studio/[projectId]/activity/page.tsx", "{activity.back}"],
    ["src/app/[lang]/guide/page.tsx", "{dict.guide.toc}</summary>"],
  ])("%s: %s", (file, label) => {
    const cls = classOf(read(file), label);
    expect(cls).toMatch(/(^| )min-h-6( |$)/);
    // A negative margin gives the extra height back, so nothing around it shifts.
    expect(cls).toMatch(/(^| )-m[ytb]-(0\.5|1)( |$)/);
  });
});
