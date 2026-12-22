import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { ActivityFeed } from "./activity-feed";

const url = `https://github.com/someone/${"a".repeat(60)}`;
const html = renderToStaticMarkup(
  createElement(ActivityFeed, {
    labels: en.studio.activity,
    logs: [
      {
        id: "1",
        action: "PUSH_GITHUB",
        label: "Pushed",
        timestampIso: "2026-12-22T10:00:00.000Z",
        timestampDisplay: "22/12/2026",
        details: [
          { key: "repo", value: url, href: url },
          { key: "branch", value: "fuse/v1.0" },
        ],
      },
    ],
  }),
);

describe("ActivityFeed detail chips", () => {
  it("never grow wider than their card: a long value wraps inside the chip (375 px cut the repo URL off)", () => {
    const chips = [...html.matchAll(/<(a|span) [^>]*class="[^"]*bg-\[var\(--surface-sub\)\][^"]*"/g)].map((m) => m[0]);
    expect(chips).toHaveLength(2);
    for (const chip of chips) expect(chip).toContain("max-w-full");
    expect(html).toMatch(new RegExp(`<span class="[^"]*break-all[^"]*">${url}</span>`));
    expect(html).toContain(`href="${url}"`);
  });
});
