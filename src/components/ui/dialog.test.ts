import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./dialog";

// Radix portals render nothing without a DOM; render the portal inline so the close button reaches the markup.
vi.mock("@radix-ui/react-dialog", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@radix-ui/react-dialog")>();
  return { ...actual, Portal: ({ children }: { children?: ReactNode }) => children };
});

const render = (closeLabel?: string) =>
  renderToStaticMarkup(
    createElement(
      Dialog,
      { open: true },
      createElement(
        DialogContent,
        { closeLabel },
        createElement(DialogTitle, null, "t"),
        createElement(DialogDescription, null, "d"),
      ),
    ),
  );

describe("DialogContent close button", () => {
  it("uses the given label for the screen-reader text", () => {
    expect(render(id.common.close)).toContain(`<span class="sr-only">${id.common.close}</span>`);
    expect(render(id.common.close)).not.toContain(">Close<");
  });

  it("keeps an English fallback when no label is passed", () => {
    expect(render()).toContain(`<span class="sr-only">${en.common.close}</span>`);
  });

  it("every dialog that shows the close button passes the dictionary label", () => {
    const users = [
      "src/components/new-project/feature-picker-dialog.tsx",
      "src/components/ui/confirm-dialog.tsx",
      "src/components/studio/reopen-stage-dialog.tsx",
    ];
    for (const file of users) expect(readFileSync(join(process.cwd(), file), "utf8"), file).toContain("closeLabel=");
    const ws = readFileSync(join(process.cwd(), "src/components/studio/studio-workspace.tsx"), "utf8");
    expect(ws).toContain("closeLabel={dict.common.close}");
  });

  it("the label exists in both dictionaries", () => {
    expect(en.common.close.trim()).toBeTruthy();
    expect(id.common.close.trim()).toBeTruthy();
    expect(id.common.close).not.toBe(en.common.close);
  });
});
