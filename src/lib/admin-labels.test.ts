import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { AUDIT_ACTIONS, auditActionKey } from "@/lib/admin-labels";
import { severityVariant } from "@/lib/severity";

describe("admin labels", () => {
  it("has a dictionary label for every audit action in both locales", () => {
    const enActions = en.admin.actions as Record<string, string>;
    const idActions = id.admin.actions as Record<string, string>;
    expect(AUDIT_ACTIONS).toHaveLength(24);
    for (const action of AUDIT_ACTIONS) {
      const key = auditActionKey(action);
      expect(enActions[key], action).toBeTruthy();
      expect(idActions[key], action).toBeTruthy();
    }
  });

  it("falls back for unknown values instead of rendering nothing", () => {
    expect(auditActionKey("SOMETHING_NEW")).toBe("unknown");
    expect(severityVariant("nope")).toBe("muted");
  });
});
