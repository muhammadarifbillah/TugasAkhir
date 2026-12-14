import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(process.cwd(), "src/app/[lang]/layout.tsx"), "utf8");

describe("locale metadata", () => {
  it("anchors relative canonical/hreflang to an absolute base", () => {
    expect(source).toContain("metadataBase: siteUrl()");
    expect(source).toContain('from "@/lib/site-url"');
  });

  it("keeps both locales in the alternates map", () => {
    expect(source).toContain("canonical: `/${lang}`");
    expect(source).toContain("languages: Object.fromEntries(locales.map");
  });
});
