import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { UsageCard } from "./usage-card";

const ROOT = process.cwd();
const labelsOf = (dict: typeof en) => ({
  title: dict.settings.tokenUsage,
  daily: dict.settings.usageDaily,
  monthly: dict.settings.usageMonthly,
  yearly: dict.settings.usageYearly,
  prompt: dict.settings.promptTokens,
  completion: dict.settings.completionTokens,
  total: dict.settings.usageTotal,
  period: dict.settings.usagePeriod,
  empty: dict.settings.usageEmpty,
  note: dict.settings.usageNote,
});

describe("UsageCard", () => {
  const sample = [{ day: "2026-12-10", prompt: 1000, completion: 2500 }];

  it("formats numbers deterministically for id locale", () => {
    const html = renderToStaticMarkup(
      createElement(UsageCard, { series: sample, labels: labelsOf(id), lang: "id" }),
    );
    expect(html).toContain("1.000");
    expect(html).toContain("2.500");
    expect(html).toContain("3.500");
  });

  it("formats numbers deterministically for en locale", () => {
    const html = renderToStaticMarkup(
      createElement(UsageCard, { series: sample, labels: labelsOf(en), lang: "en" }),
    );
    expect(html).toContain("1,000");
    expect(html).toContain("2,500");
    expect(html).toContain("3,500");
  });

  it("never uses bare toLocaleString() without a locale in settings components", () => {
    for (const file of [
      "src/components/settings/usage-card.tsx",
      "src/components/settings/byok-manager.tsx",
    ]) {
      const source = readFileSync(join(ROOT, file), "utf8");
      expect(source).not.toMatch(/\.toLocaleString\(\s*\)/);
    }
  });
});
