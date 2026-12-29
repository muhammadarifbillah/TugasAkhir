import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { missingFilesText } from "./plan-card";

describe("a build that did not make every file of its plan", () => {
  it("names up to five of them, and how many more there are", () => {
    const files = Array.from({ length: 7 }, (_, i) => `src/${i}.ts`);
    expect(missingFilesText([], en.workspace)).toBeNull();
    expect(missingFilesText(files.slice(0, 1), en.workspace)).toBe("Built, but 1 file from the plan is still missing: src/0.ts");
    expect(missingFilesText(files.slice(0, 5), id.workspace)).toBe("Selesai dibangun, tetapi 5 berkas dari rencana belum dibuat: src/0.ts, src/1.ts, src/2.ts, src/3.ts, src/4.ts");
    expect(missingFilesText(files, en.workspace)).toBe("Built, but 7 files from the plan are still missing: src/0.ts, src/1.ts, src/2.ts, src/3.ts, src/4.ts, +2");
  });
});

const source = readFileSync("src/components/studio/studio-workspace.tsx", "utf8");

describe("M4: a build whose reply could not be parsed is not a success", () => {
  it("without a structured result the warning shows and the plan stays open", () => {
    const branch = source.slice(source.indexOf("if (plan) {", source.indexOf("applyStageResult(data.result);")));
    expect(branch).toMatch(/^if \(plan\) \{\s*if \(!data\.result\) \{\s*setStructuredWarning\(true\);\s*\} else \{/);
    const failed = branch.slice(0, branch.indexOf("} else {"));
    expect(failed).not.toContain("setBuildResult");
    expect(failed).not.toContain("buildComplete");
    expect(failed).not.toContain("setActivePlan(null)");
  });
});
