import { describe, expect, it } from "vitest";
import { apiErrorText, isStageLocked } from "./stage-locked";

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
});
