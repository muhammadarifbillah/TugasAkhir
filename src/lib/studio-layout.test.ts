import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEFT_PANE_WIDTH,
  DEFAULT_RIGHT_PANE_WIDTH,
  DEFAULT_STUDIO_PANE_WIDTHS,
  MAX_LEFT_PANE_WIDTH,
  MAX_RIGHT_PANE_WIDTH,
  MIN_LEFT_PANE_WIDTH,
  MIN_RIGHT_PANE_WIDTH,
  buildStudioStageLinks,
  clampPaneWidth,
  defaultStudioCenterTab,
  parseStudioPaneWidths,
  serializeStudioPaneWidths,
  studioCenterTabsFor,
} from "./studio-layout";

describe("studio layout helpers", () => {
  it("clampPaneWidth clamps integers and handles non-finite inputs", () => {
    expect(clampPaneWidth(100, 232, 420)).toBe(232);
    expect(clampPaneWidth(999, 232, 420)).toBe(420);
    expect(clampPaneWidth(312.6, 232, 420)).toBe(313);
    expect(clampPaneWidth(Number.NaN, 232, 420)).toBe(232);
    expect(clampPaneWidth(Number.POSITIVE_INFINITY, 264, 460)).toBe(264);
  });

  it("parseStudioPaneWidths returns defaults on null, malformed JSON, or invalid objects", () => {
    expect(parseStudioPaneWidths(null)).toEqual(DEFAULT_STUDIO_PANE_WIDTHS);
    expect(parseStudioPaneWidths("")).toEqual(DEFAULT_STUDIO_PANE_WIDTHS);
    expect(parseStudioPaneWidths("{not-json")).toEqual(DEFAULT_STUDIO_PANE_WIDTHS);
    expect(parseStudioPaneWidths("[]")).toEqual(DEFAULT_STUDIO_PANE_WIDTHS);
  });

  it("parseStudioPaneWidths clamps out-of-range dimensions and defaults missing fields", () => {
    expect(parseStudioPaneWidths(JSON.stringify({ left: 120, right: 900 }))).toEqual({
      left: MIN_LEFT_PANE_WIDTH,
      right: MAX_RIGHT_PANE_WIDTH,
    });
    expect(parseStudioPaneWidths(JSON.stringify({ left: 360 }))).toEqual({
      left: 360,
      right: DEFAULT_RIGHT_PANE_WIDTH,
    });
    expect(parseStudioPaneWidths(JSON.stringify({ right: "bad" }))).toEqual({
      left: DEFAULT_LEFT_PANE_WIDTH,
      right: DEFAULT_RIGHT_PANE_WIDTH,
    });
  });

  it("serializeStudioPaneWidths roundtrips clamped values cleanly", () => {
    const raw = serializeStudioPaneWidths({ left: MAX_LEFT_PANE_WIDTH + 50, right: MIN_RIGHT_PANE_WIDTH - 40 });
    expect(parseStudioPaneWidths(raw)).toEqual({
      left: MAX_LEFT_PANE_WIDTH,
      right: MIN_RIGHT_PANE_WIDTH,
    });
  });
});

describe("buildStudioStageLinks", () => {
  it("hides checkmarks for completed-status stages with gaps while keeping history browsable", () => {
    const links = buildStudioStageLinks(
      [
        { code: "analysis", orderIndex: 0, status: "completed", complete: true },
        { code: "design", orderIndex: 1, status: "completed", complete: false },
        { code: "development", orderIndex: 2, status: "in_progress", complete: false },
      ],
      "analysis",
      "id",
      "proj_1",
    );

    expect(links[0]).toMatchObject({
      code: "analysis",
      active: true,
      completed: true,
      locked: false,
      href: "/id/studio/proj_1/analysis",
    });
    expect(links[1]).toMatchObject({
      code: "design",
      active: false,
      completed: false,
      locked: false,
      href: "/id/studio/proj_1/design",
    });
    expect(links[2]).toMatchObject({
      code: "development",
      active: false,
      completed: false,
      locked: true,
      href: "/id/studio/proj_1/development",
    });
  });

  it("marks completed predecessors complete and unlocks the next stage while keeping active unlocked", () => {
    const links = buildStudioStageLinks(
      [
        { code: "analysis", orderIndex: 0, status: "completed", complete: true },
        { code: "design", orderIndex: 1, status: "in_progress", complete: false },
        { code: "development", orderIndex: 2, status: "pending", complete: false },
      ],
      "design",
      "en",
      "proj_2",
    );

    expect(links[0]).toMatchObject({ completed: true, locked: false, active: false });
    expect(links[1]).toMatchObject({ completed: false, locked: false, active: true });
    expect(links[2]).toMatchObject({ completed: false, locked: true, active: false });
  });
});

describe("studioCenterTabsFor & defaultStudioCenterTab", () => {
  it("returns dedicated editor tab on handover only when code exists", () => {
    expect(studioCenterTabsFor("handover", true)).toEqual(["workspace", "editor", "chat"]);
    expect(studioCenterTabsFor("handover", false)).toEqual(["workspace", "chat"]);
    expect(studioCenterTabsFor("design", true)).toEqual(["workspace", "chat"]);
    expect(studioCenterTabsFor("testing", true)).toEqual(["workspace", "chat"]);
  });

  it("defaults handover to deliverables workspace even when no code exists", () => {
    expect(defaultStudioCenterTab("handover", false)).toBe("workspace");
    expect(defaultStudioCenterTab("design", false)).toBe("chat");
    expect(defaultStudioCenterTab("design", true)).toBe("workspace");
  });
});
