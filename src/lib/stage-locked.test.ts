import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { apiErrorText, isOwnStageLock, isStageLocked, stageBlockedText, stageErrorText } from "./stage-locked";

describe("apiErrorText", () => {
  it("replaces the server's STAGE_LOCKED message with the localized note", () => {
    const data = { error: "STAGE_LOCKED", message: "This stage is completed." };
    expect(isStageLocked(data)).toBe(true);
    expect(apiErrorText(data, "Tahap ini sudah selesai", "Gagal")).toBe("Tahap ini sudah selesai");
  });

  it("keeps other errors as before", () => {
    expect(isStageLocked({ error: "STAGE_BLOCKED" })).toBe(false);
    expect(apiErrorText({ error: "X", message: "msg" }, "n", "f")).toBe("msg");
    expect(apiErrorText({ error: "X" }, "n", "f")).toBe("X");
    expect(apiErrorText({}, "n", "f")).toBe("f");
  });

  it("localizes STAGE_BLOCKED and names the stage to finish first", () => {
    const blocked = stageBlockedText(id.workspace.stageBlocked, id.stages);
    const data = { error: "STAGE_BLOCKED", stage: "development", message: "Complete the previous stage first." };
    const text = apiErrorText(data, "n", "f", blocked);
    expect(text).toContain(id.stages.development.name);
    expect(text).not.toContain("Complete the previous");
    expect(stageBlockedText(en.workspace.stageBlocked, en.stages)("design")).toContain(en.stages.design.name);
  });
});

describe("stageBlockedText fallback", () => {
  const fallback = id.workspace.stageBlockedUnknown;

  it("names a known stage and never prints a raw code", () => {
    const blocked = stageBlockedText(id.workspace.stageBlocked, id.stages, fallback);
    expect(blocked("analysis")).toContain(id.stages.analysis.name);
    expect(blocked("nope")).toBe(fallback);
    expect(blocked(undefined)).toBe(fallback);
    expect(blocked("nope")).not.toContain("nope");
  });

  it("has an English counterpart", () => {
    expect(en.workspace.stageBlockedUnknown).toBeTruthy();
    expect(stageBlockedText(en.workspace.stageBlocked, en.stages, en.workspace.stageBlockedUnknown)()).toBe(
      en.workspace.stageBlockedUnknown,
    );
  });
});

describe("stageErrorText", () => {
  const texts = (d: typeof id | typeof en) => ({
    readOnly: d.workspace.stageReadOnly,
    projectLocked: d.workspace.projectLocked,
    otherReadOnly: d.workspace.stageReadOnlyOther,
    blocked: d.workspace.stageBlocked,
    stageNames: d.stages,
  });

  it("uses the project note once the project is completed", () => {
    expect(stageErrorText({ error: "STAGE_LOCKED", stage: "testing" }, "testing", true, texts(id))).toBe(
      id.workspace.projectLocked,
    );
  });

  it("names the other locked stage instead of calling the current one read-only", () => {
    const text = stageErrorText({ error: "STAGE_LOCKED", stage: "testing" }, "handover", false, texts(en));
    expect(text).toContain(en.stages.testing.name);
    expect(text).not.toBe(en.workspace.stageReadOnly);
  });

  it("keeps the read-only note for the current stage and localizes STAGE_BLOCKED", () => {
    expect(stageErrorText({ error: "STAGE_LOCKED", stage: "design" }, "design", false, texts(id))).toBe(
      id.workspace.stageReadOnly,
    );
    expect(stageErrorText({ error: "STAGE_BLOCKED", stage: "design" }, "testing", false, texts(id))).toContain(
      id.stages.design.name,
    );
    expect(stageErrorText({ error: "X" }, "design", false, texts(id))).toBeNull();
  });

  it("falls back to the generic text for a STAGE_BLOCKED without a known stage", () => {
    const withFallback = { ...texts(id), blockedUnknown: id.workspace.stageBlockedUnknown };
    expect(stageErrorText({ error: "STAGE_BLOCKED" }, "design", false, withFallback)).toBe(
      id.workspace.stageBlockedUnknown,
    );
  });

  it("every studio caller passes the fallback", () => {
    for (const file of [
      "src/components/studio/fix-patch-dialog.tsx",
      "src/components/studio/studio-right-panel.tsx",
    ]) {
      expect(readFileSync(file, "utf8"), file).toContain("stageBlockedUnknown");
    }
    expect(readFileSync("src/components/studio/studio-workspace.tsx", "utf8")).toContain(
      "blockedUnknown: w.stageBlockedUnknown",
    );
  });

  it("isOwnStageLock only fires for the current stage", () => {
    expect(isOwnStageLock({ error: "STAGE_LOCKED", stage: "testing" }, "testing")).toBe(true);
    expect(isOwnStageLock({ error: "STAGE_LOCKED" }, "testing")).toBe(true);
    expect(isOwnStageLock({ error: "STAGE_LOCKED", stage: "testing" }, "development")).toBe(false);
    expect(isOwnStageLock({ error: "STAGE_BLOCKED", stage: "testing" }, "testing")).toBe(false);
  });
});

describe("studio call sites", () => {
  const src = (path: string) => readFileSync(path, "utf8");

  it("stageFetch picks the message with stageErrorText and opens the dialog only for its own stage", () => {
    const workspace = src("src/components/studio/studio-workspace.tsx");
    expect(workspace).toContain("stageErrorText(body, stage.code, projectCompleted");
    expect(workspace).toContain("isOwnStageLock(body, stage.code)");
    expect(workspace).not.toMatch(/message: w\.stageReadOnly \}/);
  });

  it("the scan panel reports a lock only for its own stage and localizes STAGE_BLOCKED", () => {
    const panel = src("src/components/studio/security-scan-panel.tsx");
    expect(panel).toContain("isOwnStageLock(data, stageCode)");
    expect(panel).toContain("labels.stageBlocked");
  });

  it("the Design Studio names the blocking stage from the 409 body, not a fixed one", () => {
    const dialog = src("src/components/studio/design-studio-dialog.tsx");
    expect(dialog).toContain("labels.stageBlocked, labels.aiReasons)");
    expect(dialog).not.toContain("() => labels.stageBlocked");
    const workspace = src("src/components/studio/studio-workspace.tsx");
    expect(workspace).toContain("stageBlockedText(w.stageBlocked, dict.stages, w.stageBlockedUnknown)");
    expect(workspace).not.toContain("dict.stages.analysis.name");
  });
});
