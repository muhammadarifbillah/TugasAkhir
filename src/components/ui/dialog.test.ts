import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentProps, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./dialog";

// Radix portals render nothing without a DOM; render the portal inline so the close button reaches the markup.
vi.mock("@radix-ui/react-dialog", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@radix-ui/react-dialog")>();
  return {
    ...actual,
    Portal: ({ children }: { children?: ReactNode }) => children,
    Content: (props: ComponentProps<typeof actual.Content>) => {
      content.props = props;
      return createElement(actual.Content, props);
    },
  };
});
const content = vi.hoisted(() => ({ props: {} as { onOpenAutoFocus?: (e: Event) => void; onCloseAutoFocus?: (e: Event) => void } }));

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

describe("focus after closing", () => {
  const closing = (isConnected: boolean, own?: (e: Event) => void) => {
    const opener = { isConnected, focus: vi.fn() };
    vi.stubGlobal("document", { activeElement: opener });
    renderToStaticMarkup(createElement(Dialog, { open: true }, createElement(DialogContent, { closeLabel: "x", onCloseAutoFocus: own }, createElement(DialogTitle, null, "t"), createElement(DialogDescription, null, "d"))));
    content.props.onOpenAutoFocus!(new Event("open"));
    const event = new Event("close", { cancelable: true });
    content.props.onCloseAutoFocus!(event);
    vi.unstubAllGlobals();
    return [opener.focus.mock.calls.length, event.defaultPrevented];
  };

  it("goes back to what opened the dialog, unless that is gone or the dialog decides itself", () => {
    expect(closing(true)).toEqual([1, true]);
    expect(closing(false)).toEqual([0, false]);
    expect(closing(true, (e) => e.preventDefault())).toEqual([0, true]);
  });
});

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
  });

  it("every <DialogContent> in the app passes closeLabel or hides the button", () => {
    const root = join(process.cwd(), "src");
    const files = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx$/.test(f))
      .map((f) => join(root, f))
      .filter((f) => !f.endsWith(join("ui", "dialog.tsx")));
    let tags = 0;
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      // The opening tag runs to the first ">" that is not part of "=>".
      for (const tag of src.match(/<DialogContent\b(?:[^>]|=>)*>/g) ?? []) {
        tags++;
        expect(/closeLabel=|hideClose/.test(tag), `${file}: ${tag.slice(0, 60)}`).toBe(true);
      }
    }
    expect(tags).toBeGreaterThanOrEqual(5);
    const ws = readFileSync(join(root, "components/studio/studio-workspace.tsx"), "utf8");
    expect(ws.match(/<DialogContent\b(?:[^>]|=>)*>/g)!.every((t) => t.includes("closeLabel={dict.common.close}"))).toBe(true);
  });

  it("the label exists in both dictionaries", () => {
    expect(en.common.close.trim()).toBeTruthy();
    expect(id.common.close.trim()).toBeTruthy();
    expect(id.common.close).not.toBe(en.common.close);
  });
});
