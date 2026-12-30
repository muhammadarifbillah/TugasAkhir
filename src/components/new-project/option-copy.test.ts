import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { Dictionary } from "@/lib/i18n";
import type { LockCode } from "@/lib/option-fit";
import { SITE_CATEGORIES, type CategoryId } from "@/lib/site-categories";
import { featuresFor } from "@/lib/site-features";
import { STACK_PRESETS } from "@/lib/stack-presets";
import { OPTION_GROUPS, optionCopy, optionsFor, type ReasonCode } from "@/lib/wizard-options";

const LANGS = [
  ["en", en as unknown as Dictionary],
  ["id", id as unknown as Dictionary],
] as const;
const REASONS: Record<ReasonCode, true> = {
  siteType: true,
  targets: true,
  theme: true,
  features: true,
  language: true,
  staticSite: true,
  sensitiveData: true,
  safeDefault: true,
  unavailable: true,
};
const LOCKS: Record<LockCode, true> = {
  needsMobile: true,
  needsWeb: true,
  siteType: true,
  feature: true,
  account: true,
  form: true,
  role: true,
  loginRole: true,
  noLoginRole: true,
  data: true,
  maxChosen: true,
};

const leaves = (node: unknown, at = ""): [string, unknown][] =>
  node && typeof node === "object" ? Object.entries(node).flatMap(([k, v]) => leaves(v, at ? `${at}.${k}` : k)) : [[at, node]];
const read = (dict: Dictionary, key: string) =>
  key.split(".").reduce<unknown>((node, k) => (node as Record<string, unknown> | undefined)?.[k], dict.wizard);
const filled = (value: unknown) => typeof value === "string" && value.trim().length > 0;
const placeholders = (value: unknown) => (String(value).match(/\{\w+\}/g) ?? []).sort();

/** Every option any site type, platform choice or language can put in front of the user. */
function reachableOptions() {
  const seen = new Map<string, { group: (typeof OPTION_GROUPS)[number]; value: string; category: CategoryId | null }>();
  for (const category of [null, ...SITE_CATEGORIES.map((c) => c.id)]) {
    const features = category ? featuresFor(category).map((f) => f.id) : [];
    for (const targets of [["web"], ["mobile"], ["web", "mobile"]] as const)
      for (const outputLanguage of ["en", "id"])
        for (const group of OPTION_GROUPS)
          for (const { value } of optionsFor(group, { category, features, targets, theme: null, outputLanguage }))
            seen.set(`${category} ${group} ${value}`, { group, value, category });
  }
  return [...seen];
}

describe("dictionary files", () => {
  it("have the same keys and placeholders, and no empty text", () => {
    const base = new Map(leaves(en));
    const other = new Map(leaves(id));
    expect([...other.keys()].sort()).toEqual([...base.keys()].sort());
    for (const [key, value] of base) {
      expect(filled(value), `en ${key}`).toBe(true);
      expect(filled(other.get(key)), `id ${key}`).toBe(true);
      if (key.startsWith("wizard.")) expect(placeholders(other.get(key)), key).toEqual(placeholders(value));
    }
  });

  it("have no duplicate keys, which JSON.parse would drop without a word", () => {
    for (const [lang] of LANGS) {
      const raw = fs.readFileSync(path.join(process.cwd(), "src", "dictionaries", `${lang}.json`), "utf-8");
      expect(raw === `${JSON.stringify(JSON.parse(raw), null, 2)}\n`, lang).toBe(true);
    }
  });
});

describe("option copy", () => {
  it("names and describes every option the wizard can offer", () => {
    const options = reachableOptions();
    expect(new Set(options.map(([, o]) => o.group))).toEqual(new Set(OPTION_GROUPS));
    for (const [lang, dict] of LANGS) {
      const missing = options.flatMap(([label, { group, value, category }]) => {
        const copy = optionCopy(dict, group, value, category);
        return filled(copy.name) && copy.name !== value && filled(copy.desc) ? [] : [label];
      });
      // "AA" and "AAA" are the names people know the levels by.
      expect(missing.filter((label) => !/ accessibilityLevel AAA?$/.test(label)), lang).toEqual([]);
      for (const level of ["AA", "AAA"]) expect(filled(optionCopy(dict, "accessibilityLevel", level).desc), `${lang} ${level}`).toBe(true);
    }
  });

  it("describes every stack preset", () => {
    for (const [lang, dict] of LANGS)
      for (const { id: preset } of STACK_PRESETS)
        for (const field of ["name", "desc"]) expect(filled(read(dict, `needs.stack.presets.${preset}.${field}`)), `${lang} ${preset}.${field}`).toBe(true);
  });
});

describe("choice, reason and detail copy", () => {
  const keys = [
    ...[
      "required", "optional", "recommended", "automatic", "recommendedBecause", "automaticBecause", "reset", "keyTitle", "keyHint", "otherTitle", "otherHint",
      "missingTitle", "popupAbout", "popupWhy", "popupImpact", "status.active", "status.inactive", "status.waived",
    ].map((k) => `choice.${k}`),
    ...[...OPTION_GROUPS, "controls", "outputLanguage"].map((group) => `choice.impact.${group}`),
    ...Object.keys(REASONS).map((code) => `reasons.${code}`),
    ...[...Object.keys(LOCKS), "loginFeature", "laterFeature", "soft.feature", "soft.siteType", "two", "three"].map((code) => `locks.${code}`),
    ...["title", "line", "staleWaiver", "nowRequired"].map((k) => `adjustments.${k}`),
    ...[
      "title", "source", "payloadTitle", "payloadHint", "payloadBlocked", "sourceUser", "sourceAuto", "sourceAdjusted", "missingLink",
      "warnings", "adjustments", "noValue", "missingTitle", "openAll", "closeAll",
    ].map((k) => `details.${k}`),
    ...["basics", "theme", "design", "ux", "needs", "security", "notes", "platform"].map((k) => `details.sections.${k}`),
    "targets.label",
    "targets.hint",
  ];

  it("is complete in both languages", () => {
    for (const [lang, dict] of LANGS) expect(keys.filter((key) => !filled(read(dict, key))), lang).toEqual([]);
  });

  it("says for each option of the groups with texts of their own what it changes, and no two options say the same", () => {
    // A feature put off to a later phase changes the same whichever it is.
    const groups = OPTION_GROUPS.filter((group) => group !== "laterFeatures");
    const offered = reachableOptions().map(([, o]) => o);
    for (const [lang, dict] of LANGS) {
      expect(Object.keys(dict.wizard.choice.optionImpact).sort(), lang).toEqual([...groups].sort());
      for (const group of groups) {
        const texts = dict.wizard.choice.optionImpact[group] as unknown as Record<string, string>;
        const values = new Set(offered.filter((o) => o.group === group).map((o) => o.value));
        expect(new Set(Object.keys(texts)), `${lang} ${group}`).toEqual(values);
        expect(Object.values(texts).every(filled), `${lang} ${group}`).toBe(true);
        expect(new Set(Object.values(texts)).size, `${lang} ${group}`).toBe(values.size);
      }
    }
  });

  it("names other options in those texts as their cards do", () => {
    const names = (dict: Dictionary) => new Set(reachableOptions().map(([, { group, value, category }]) => optionCopy(dict, group, value, category).name));
    for (const [lang, dict] of LANGS) {
      const quoted = leaves(dict.wizard.choice.optionImpact).flatMap(([, text]) => [...String(text).matchAll(/\u201c([^\u201d]+)\u201d/g)].map((m) => m[1]));
      expect(quoted.length, lang).toBe(5);
      expect(quoted.filter((name) => !names(dict).has(name)), lang).toEqual([]);
    }
  });

  it("holds only objects and strings, no arrays", () => {
    const arrays = (node: unknown, at: string): string[] =>
      Array.isArray(node) ? [at] : node && typeof node === "object" ? Object.entries(node).flatMap(([k, v]) => arrays(v, `${at}.${k}`)) : [];
    for (const [lang, dict] of LANGS)
      for (const key of ["targets", "choice", "reasons", "locks", "adjustments", "details", "needs.stack.presets"])
        expect(arrays(read(dict, key), key), lang).toEqual([]);
  });

  it("keeps the placeholders its readers fill in", () => {
    for (const [lang, dict] of LANGS) {
      expect(placeholders(read(dict, "choice.recommendedBecause")), lang).toEqual(["{reason}"]);
      expect(placeholders(read(dict, "choice.automaticBecause")), lang).toEqual(["{reason}"]);
      expect(placeholders(read(dict, "adjustments.line")), lang).toEqual(["{field}", "{from}", "{reason}", "{to}"]);
      expect(placeholders(read(dict, "adjustments.staleWaiver")), lang).toEqual(["{name}"]);
      expect(placeholders(read(dict, "adjustments.nowRequired")), lang).toEqual(["{name}"]);
      expect(placeholders(read(dict, "themeNotChosen")), lang).toEqual(["{theme}"]);
      expect(placeholders(read(dict, "details.missingLink")), lang).toEqual(["{step}"]);
    }
  });
});
