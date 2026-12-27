/** Drives the findings panel of Stage 1 through its real handlers. */
import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { focused, mountOn, textOf, documentStub } from "@/components/new-project/test-host";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import type { BriefFinding } from "@/lib/brief-findings";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import type { ProposalItem } from "@/lib/stage-one-check";
import { StageOneFindings, type StageOneFindingsProps } from "./stage-one-findings";
import type { RecommendationRow } from "./studio-views";

vi.mock("react", async (original) => (await import("@/components/new-project/test-host")).hostHooks(await original<typeof import("react")>()));
vi.mock("react-dom", () => ({ flushSync: (run: () => void) => run() }));
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children?: ReactNode }) => createElement("a", { href }, children) }));
vi.mock("@/components/ui/dialog", () => {
  const pass = ({ children }: { children?: ReactNode }) => children;
  return {
    Dialog: ({ open, children }: { open: boolean; children?: ReactNode }) => (open ? children : null),
    DialogContent: (props: object) => createElement("section", props),
    DialogHeader: pass, DialogFooter: pass, DialogTitle: pass, DialogDescription: pass,
  };
});

const dict = id as unknown as Dictionary;
const s = id.studio;
const f = s.findings;
const TIME = "2026-12-27T07:05:00.000Z";

const conflict: BriefFinding = { id: "heavyImagesSlow", kind: "conflict", text: id.wizard.warnings.heavyImagesSlow, tab: "ux" };
const missing: BriefFinding = { id: "idea.audience", kind: "missing", text: id.wizard.idea.audience.label, tab: "details" };
const item = (key: string, step: ProposalItem["step"], target: ProposalItem["target"], value: ProposalItem["value"]): ProposalItem => ({ id: key, step, target, value });
const audience = item("a1", "scope", "idea.audience", "Warga sekitar");
const rotate = item("r1", "security", "requirements", "Ganti kunci API tiap 90 hari");
const next = item("s1", "stack", "stack", { language: "TypeScript", framework: "Next.js" });
const laravel = item("s2", "stack", "stack", { language: "PHP", framework: "Laravel" });
const rec = (change: Partial<RecommendationRow> = {}): RecommendationRow => ({
  id: "x1", category: "security", severity: "medium", title: "Data pembayaran tanpa login", content: "Isi", suggestedCode: null, filePath: null, isApplied: false, nistControl: null, ...change,
});

const on = { run: vi.fn(), cancel: vi.fn(), accept: vi.fn(), ignore: vi.fn(), fix: vi.fn(), extra: vi.fn(), remove: vi.fn() };
const idle = { running: null, outcome: null, run: on.run, cancel: on.cancel, clear: () => {} };

/** The panel; what is ticked is kept as its page keeps it. */
function panel(props: Partial<StageOneFindingsProps> = {}) {
  let ticked: ReadonlySet<string> = new Set();
  const mounted = mountOn(() =>
    createElement(StageOneFindings, {
      lang: "id", dict, findings: [], items: [], recommendations: [], additions: { requirements: [], data: [] }, checkedAt: null, outdated: null, check: idle,
      hasModel: true, busy: false, readOnly: false, approved: false, waiting: null, blocked: false, notice: null, error: null, extraError: null,
      ticked, onTick: (ids) => (ticked = ids), onAccept: on.accept, onIgnore: on.ignore, onFix: on.fix, onToggleExtra: on.extra, onRemove: on.remove,
      ...props,
    }),
  );
  return {
    ...mounted,
    boxes: (type: string) => mounted.all((p) => p.type === type),
    status: () => mounted.all((p) => p.role === "status").map((p) => textOf(p.children)).join(" ").trim(),
    named: (name: string) => mounted.all((p, type) => typeof type === "string" && (p["aria-label"] ?? textOf(p.children)) === name),
  };
}
const when = new Date(TIME).toLocaleString("id", { dateStyle: "medium", timeStyle: "short" });

beforeEach(() => {
  focused.length = 0;
  for (const call of Object.values(on)) call.mockReset();
  vi.stubGlobal("document", documentStub());
});

describe("the order and the groups", () => {
  const all = { findings: [conflict, missing], items: [audience, rotate], recommendations: [rec(), rec({ id: "x0", severity: "high", title: "Kata sandi tanpa batas percobaan" })], additions: { requirements: ["Log tiap akses"], data: [] } };

  it("goes from what needs attention, to what to decide, to what is optional", () => {
    const text = panel(all).text();
    const at = [f.attention, conflict.text, fmt(f.missing, { name: missing.text }), f.serious, "Kata sandi tanpa batas percobaan", f.changes, "Warga sekitar", f.extra, "Data pembayaran tanpa login", f.additions, "Log tiap akses"].map((part) => text.indexOf(part));
    expect(Math.min(...at)).toBeGreaterThan(-1);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("leads from every built-in finding to where it is solved", () => {
    const shown = panel(all);
    shown.press(`${f.fix}: ${conflict.text}`);
    shown.press(`${f.fix}: ${fmt(f.missing, { name: missing.text })}`);
    expect(on.fix.mock.calls).toEqual([["ux", undefined], ["details", "#editBriefIdea-audience"]]);
    expect(shown.text()).toContain(f.attentionOptional);
  });

  it("does not call a missing stack optional: without one Stage 1 cannot be approved", () => {
    const stack: BriefFinding = { id: "stack", kind: "missing", text: "Stack", tab: "needs" };
    const text = panel({ findings: [conflict, missing, stack], blocked: true }).text();
    expect(text.indexOf(f.missingStack)).toBeGreaterThan(-1);
    expect(text.indexOf(f.missingStack)).toBeLessThan(text.indexOf(conflict.text));
    expect(text).not.toContain(f.attentionOptional);
  });

  it("shows no empty groups, and says that the brief itself is fine", () => {
    const text = panel().text();
    expect(text).toContain(f.noAttention);
    for (const group of [f.serious, f.changes, f.extra, f.additions]) expect(text).not.toContain(group);
  });
});

describe("suggested changes", () => {
  it("start unticked, say what they change, and are applied together", () => {
    const shown = panel({ items: [rotate, audience] });
    expect(shown.boxes("checkbox").map((p) => p.checked)).toEqual([false, false]);
    expect(shown.text()).toContain(fmt(f.effects.idea, { field: id.wizard.idea.audience.label }));
    expect(shown.text()).toContain(f.effects.requirements);
    const apply = () => shown.one("apply", (p) => p.onClick !== undefined && String(textOf(p.children)).startsWith("Terapkan"));
    expect(apply()["aria-disabled"]).toBe(true);
    shown.act(apply(), "onClick");
    expect(on.accept).not.toHaveBeenCalled();
    // In the order of the sub-steps, however they came in.
    expect(shown.boxes("checkbox").map((p) => p.value)).toEqual(["a1", "r1"]);
    for (const i of [0, 1]) shown.act(shown.boxes("checkbox")[i], "onChange");
    expect(textOf(apply().children)).toBe(fmt(f.applyCount, { n: 2 }));
    shown.act(apply(), "onClick");
    expect(on.accept.mock.calls).toEqual([[["a1", "r1"]]]);
    shown.act(shown.boxes("checkbox")[0], "onChange");
    shown.act(apply(), "onClick");
    expect(on.accept.mock.calls.at(-1)).toEqual([["r1"]]);
  });

  it("offers two for one place as a choice, of which none is a valid one", () => {
    const shown = panel({ items: [next, rotate, laravel] });
    const radios = () => shown.boxes("radio");
    expect(radios().map((p) => [p.value, p.checked])).toEqual([["s1", false], ["s2", false], ["", true]]);
    expect(new Set(radios().map((p) => p.name)).size).toBe(1);
    expect(shown.text()).toContain(fmt(f.pickOne, { effect: f.effects.stack }));
    expect(shown.boxes("checkbox")).toHaveLength(1);
    shown.act(radios()[0], "onChange");
    shown.act(radios()[1], "onChange");
    expect(radios().map((p) => p.checked)).toEqual([false, true, false]);
    shown.press(fmt(f.applyCount, { n: 1 }));
    expect(on.accept.mock.calls).toEqual([[["s2"]]]);
    shown.act(radios()[2], "onChange");
    expect(radios().map((p) => p.checked)).toEqual([false, false, true]);
  });

  it("can be ignored one by one or all at once", () => {
    for (const busy of [false, true]) {
      on.ignore.mockReset();
      // Also while something else is under way: no click is lost.
      const shown = panel({ items: [audience, next], busy });
      shown.press(`${f.ignore}: ${id.wizard.idea.audience.label}: Warga sekitar`);
      shown.press(f.ignoreAll);
      expect(on.ignore.mock.calls).toEqual([[["a1"]], [["a1", "s1"]]]);
    }
  });

  it("go on with the next one after an ignored one, then the one before, then the panel", () => {
    /** Only what is on screen can take focus. */
    const visible = new Set<string>();
    const doc = { ...documentStub(), activeElement: null as unknown, getElementById: (at: string) => {
      const name = at.slice(at.lastIndexOf("-") + 1);
      const box = { focus: () => void (visible.has(name) && ((doc.activeElement = box), focused.push(name))) };
      return box;
    } };
    vi.stubGlobal("document", doc);
    const shown = panel({ items: [audience, next, rotate] });
    const press = (name: string, ...on: string[]) => {
      visible.clear();
      for (const at of [...on, "findings"]) visible.add(at);
      shown.press(`${f.ignore}: ${name}`);
      return focused.at(-1);
    };
    const [first, , last] = [`${id.wizard.idea.audience.label}: Warga sekitar`, "", rotate.value as string];
    expect(press(first, "s1", "r1")).toBe("s1");
    expect(press(first, "r1")).toBe("r1");
    expect(press(last, "a1", "s1")).toBe("s1");
    expect(press(first)).toBe("findings");
  });

  it("fold after eight, with those for one place together and every tick counted", () => {
    const many = Array.from({ length: 9 }, (_, i) => item(`q${i}`, "security", "requirements", `Syarat ${i}`));
    const folds = (items: ProposalItem[]) => {
      const shown = panel({ items });
      const [fold] = shown.all((_, type) => type === "details");
      return { shown, folded: fold ? textOf(fold.children) : "" };
    };
    expect(folds(many.slice(0, 8)).folded).toBe("");
    expect(folds(many).folded).toContain(fmt(f.more, { n: 1 }));
    expect(folds(many).folded).toContain("Syarat 8");
    // The two stacks come first and are one place: with six more there are eight.
    const { shown, folded } = folds([next, laravel, ...many]);
    expect(folded).toContain(fmt(f.more, { n: 3 }));
    expect(folded).not.toContain("Laravel");
    shown.act(shown.boxes("checkbox").at(-1)!, "onChange");
    shown.press(fmt(f.applyCount, { n: 1 }));
    expect(on.accept.mock.calls).toEqual([[["q8"]]]);
  });

  it("says before the click what applying does to the approval and to a change that waits", () => {
    const offer = { items: [audience] };
    const notes = [f.changesHint, f.changesApproved, f.changesWaiting, f.changesUnreadable];
    const said = (props: Partial<StageOneFindingsProps>) => {
      const text = panel({ ...offer, ...props }).text();
      return notes.filter((note) => text.includes(note));
    };
    expect(said({})).toEqual([f.changesHint]);
    expect(said({ approved: true })).toEqual([f.changesHint, f.changesApproved]);
    expect(said({ waiting: { approved: true, changes: [] } })).toEqual([f.changesHint, f.changesWaiting]);
    expect(said({ waiting: { approved: false, changes: null } })).toEqual([f.changesUnreadable]);
  });

  it("cannot be applied while the brief cannot be read, or while another request runs", () => {
    for (const props of [{ waiting: { approved: false, changes: null } }, { busy: true }]) {
      const shown = panel({ items: [audience], ...props });
      shown.act(shown.boxes("checkbox")[0], "onChange");
      const apply = shown.button(fmt(f.applyCount, { n: 1 }));
      expect([apply["aria-disabled"], Boolean(apply.disabled)]).toEqual([true, false]);
      shown.act(apply, "onClick");
    }
    expect(on.accept).not.toHaveBeenCalled();
  });
});

describe("extra suggestions", () => {
  it("keep their own tick, badges and the choices they are about, never an id", () => {
    const names = [id.wizard.targets.items.web.name, id.wizard.coverage.stack];
    const shown = panel({
      recommendations: [
        rec({ id: "low", severity: "low", title: "[innovation] Pencarian suara", basis: ["targets.web", "stack"], basisNames: names, isApplied: true }),
        rec({ basis: ["feature.gone"], basisNames: [] }),
        rec({ id: "old", severity: "medium", title: "Lama", basis: ["catalog"] }),
      ],
    });
    // The most serious first.
    expect(shown.boxes("checkbox").map((p) => [p["aria-label"], p.checked])).toEqual([["Data pembayaran tanpa login", false], ["Lama", false], ["Pencarian suara", true]]);
    const text = shown.text();
    for (const part of [s.innovationBadge, s.catalogBasis, fmt(f.related, { names: names.join(", ") }), f.extraHint]) expect(text).toContain(part);
    for (const raw of ["targets.web", "feature.gone", "[innovation]"]) expect(text).not.toContain(raw);
    expect(text.split(fmt(f.related, { names: "" }))).toHaveLength(2);
    shown.act(shown.boxes("checkbox")[0], "onChange");
    expect(on.extra.mock.calls[0][0]).toMatchObject({ id: "x1" });
  });

  it("folds a long list, and tells about a tick that could not be saved", () => {
    const many = Array.from({ length: 8 }, (_, i) => rec({ id: `x${i}`, title: `Saran ${i}` }));
    const shown = panel({ recommendations: many, extraError: s.networkError });
    expect(shown.text()).toContain(fmt(f.more, { n: 3 }));
    expect(shown.boxes("checkbox")).toHaveLength(8);
    expect(shown.all((p) => p.role === "alert").map((p) => textOf(p.children))).toEqual([s.networkError]);
  });
});

describe("serious findings of the AI", () => {
  const high = (i: number, change: Partial<RecommendationRow> = {}) => rec({ id: `h${i}`, severity: "high", title: `Serius ${i}`, ...change });

  it("stand apart from the ideas, all in view and with the same tick", () => {
    const shown = panel({ recommendations: [rec(), ...Array.from({ length: 7 }, (_, i) => high(i)), high(7, { severity: "critical" }), high(8, { title: "[innovation] Ide besar" })] });
    const text = shown.text();
    expect(shown.boxes("checkbox").map((p) => p["aria-label"])).toEqual(["Serius 7", ...Array.from({ length: 7 }, (_, i) => `Serius ${i}`), "Ide besar", "Data pembayaran tanpa login"]);
    expect(text.indexOf(f.extra)).toBeGreaterThan(text.indexOf("Serius 6"));
    expect(text).toContain(f.seriousHint);
    expect(shown.all((_, type) => type === "details")).toEqual([]);
    shown.act(shown.boxes("checkbox")[0], "onChange");
    expect(on.extra.mock.calls[0][0]).toMatchObject({ id: "h7" });
  });

  it("tell of a tick that was not saved in the group it was made in", () => {
    const shown = panel({ recommendations: [rec(), high(0)], extraError: s.sessionExpired });
    const order = () => [shown.text().indexOf(s.sessionExpired) > shown.text().indexOf(f.extraHint), shown.all((p) => p.role === "alert").length];
    shown.act(shown.boxes("checkbox")[0], "onChange");
    expect(order()).toEqual([false, 1]);
    shown.act(shown.boxes("checkbox")[1], "onChange");
    expect(order()).toEqual([true, 1]);
  });

  it("say when more is ticked than the later stages will use", () => {
    const ticked = (n: number) => panel({ recommendations: Array.from({ length: n }, (_, i) => high(i, { isApplied: true })) }).text();
    expect(ticked(20)).not.toContain(fmt(f.tooMany, { n: 20, max: 20 }));
    expect(ticked(21)).toContain(fmt(f.tooMany, { n: 21, max: 20 }));
  });
});

describe("the AI check", () => {
  it("is optional before the first time", () => {
    const shown = panel();
    expect(shown.status()).toBe(f.unchecked);
    expect(shown.text()).toContain(f.checkHint);
    shown.press(f.check);
    expect(on.run.mock.calls).toEqual([[]]);
  });

  it("makes nothing to change read as a good result", () => {
    const shown = panel({ checkedAt: TIME });
    expect(shown.status()).toBe(`Diperiksa ${when}. Tidak ada yang perlu diubah.`);
    expect(shown.button(f.checkAgain)).toBeDefined();
    // Not while something is left to look at.
    for (const left of [{ findings: [missing] }, { items: [audience] }, { recommendations: [rec()] }]) {
      expect(panel({ checkedAt: TIME, ...left }).status()).toBe(`Diperiksa ${when}.`);
    }
  });

  it("says that the brief changed since", () => {
    const shown = panel({ outdated: "brief" });
    expect(shown.status()).toBe(f.outdated);
    shown.press(f.checkAgain);
    expect(on.run).toHaveBeenCalledTimes(1);
  });

  it("without a model says why, that it is not needed, and where to add one", () => {
    const shown = panel({ hasModel: false });
    const check = shown.one("check", (p) => p.id === "stage-one-check");
    expect(check.disabled).toBe(true);
    const reason = shown.byId(String(check["aria-describedby"]));
    expect(textOf(reason.children)).toContain(s.noModel);
    expect(shown.text()).toContain(s.briefSheet.aiOptional);
    expect(shown.one("settings", (p) => p.href === "/id/settings")).toBeDefined();
  });

  it("can be cancelled while it runs, and focus goes back to its button", () => {
    const shown = panel({ check: { ...idle, running: "all" } });
    expect(shown.status()).toBe(f.checking);
    const check = shown.one("check", (p) => p.id === "stage-one-check");
    expect([check["aria-disabled"], check["aria-busy"], Boolean(check.disabled)]).toEqual([true, true, false]);
    shown.act(check, "onClick");
    expect(on.run).not.toHaveBeenCalled();
    shown.press(id.workspace.cancelTurn);
    expect([on.cancel.mock.calls.length, focused.at(-1)]).toEqual([1, "#stage-one-check"]);
    expect(panel({ check: { ...idle, running: "stack" } }).status()).toBe(fmt(f.checkingStep, { step: s.stageSteps.stack }));
  });

  it("tells how it ended, and an incomplete one is never passed off as done", () => {
    const said = (outcome: StageOneFindingsProps["check"]["outcome"]) => panel({ checkedAt: TIME, check: { ...idle, outcome } }).status();
    expect(said({ kind: "cancelled" })).toBe(f.cancelled);
    expect(said({ kind: "incomplete" })).toBe(f.incomplete);
    expect(said({ kind: "done", step: "stack" })).toBe(fmt(f.stepDone, { step: s.stageSteps.stack }));
    expect(said({ kind: "done" })).toContain(when);
    // The brief was edited while the AI read it, so the check does not stand.
    expect(panel({ outdated: "brief", check: { ...idle, outcome: { kind: "done" } } }).status()).toBe(f.changedMeanwhile);
    const failed = panel({ check: { ...idle, outcome: { kind: "failed", step: "stack", error: id.settings.reasons.AI_TIMEOUT } } });
    expect(failed.text()).toContain(id.settings.reasons.AI_TIMEOUT);
    failed.press(id.errors.tryAgain);
    expect(on.run.mock.calls).toEqual([["stack"]]);
  });

  it("waits until a changed brief is applied", () => {
    const shown = panel({ waiting: { approved: true, changes: [] } });
    expect(shown.has("stage-one-check")).toBe(false);
    expect(shown.text()).toContain(f.checkWaits);
  });

  it("goes on, and can be cancelled, when the approved brief is edited meanwhile", () => {
    const waiting = { approved: true, changes: [] };
    const shown = panel({ waiting, check: { ...idle, running: "all" } });
    expect(shown.status()).toBe(f.checking);
    expect(shown.text()).not.toContain(f.checkWaits);
    shown.press(id.workspace.cancelTurn);
    expect([on.cancel.mock.calls.length, focused.at(-1)]).toEqual([1, "#stage-one-findings"]);
    // The answer is in and the page is being read: there is nothing left to stop.
    const late = panel({ check: { ...idle, running: "all", cancel: null } });
    expect([late.status(), late.named(id.workspace.cancelTurn)]).toEqual([f.checking, []]);
    const after = panel({ waiting, check: { ...idle, outcome: { kind: "done" } } });
    expect([after.status(), after.text().includes(f.checkWaits)]).toEqual([f.changedMeanwhile, true]);
  });
});

describe("accepted additions", () => {
  it("are removed after a question that says what follows", () => {
    const shown = panel({ additions: { requirements: ["Log tiap akses"], data: ["Nomor kartu anggota"] }, waiting: { approved: true, changes: [] } });
    shown.press(`${f.remove}: Nomor kartu anggota`);
    expect(on.remove).not.toHaveBeenCalled();
    expect(shown.text()).toContain(fmt(f.removeText, { text: "Nomor kartu anggota", step: s.stageSteps.data }));
    expect(shown.text()).toContain(f.removeWaiting);
    shown.act(shown.one("confirm", (p) => p.onClick !== undefined && p["aria-label"] === undefined && textOf(p.children) === f.remove), "onClick");
    expect(on.remove.mock.calls).toEqual([["data", "Nomor kartu anggota"]]);
  });
});

describe("a finished stage", () => {
  it("shows what there was, with nothing to press", () => {
    const shown = panel({
      readOnly: true, checkedAt: TIME, findings: [conflict], items: [audience, next, laravel], recommendations: [rec()], additions: { requirements: ["Log tiap akses"], data: [] },
    });
    for (const part of [conflict.text, "Warga sekitar", "Laravel", f.changesClosed, "Log tiap akses", when]) expect(shown.text()).toContain(part);
    expect(shown.all((p) => p.onClick !== undefined)).toEqual([]);
    expect(shown.all((p, type) => type === "input").every((p) => p.disabled === true)).toBe(true);
    for (const offer of [f.changesHint, f.checkHint, f.attentionOptional]) expect(shown.text()).not.toContain(offer);
  });
});

it("has the same words in English", () => {
  expect(Object.keys(en.studio.findings)).toEqual(Object.keys(id.studio.findings));
  expect(en.studio.stageSteps.recommendations).toBe("Findings and extra suggestions");
});
