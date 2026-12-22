import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import id from "@/dictionaries/id.json";
import { STAGE_DEFINITIONS } from "@/lib/stages";
import { SITE_CATEGORIES } from "./site-categories";
import { COMMON_CHECKS, COMMON_FEATURES, DATA_TAGS, MAX_FEATURES, SITE_FEATURES, featureIdsFor, featuresFor } from "./site-features";

type Tree = { [key: string]: Tree | string };
const DICTS = { en, id } as unknown as Record<string, { wizard?: Tree }>;
const at = (tree: Tree | undefined, path: string): unknown =>
  path.split(".").reduce<unknown>((node, key) => (node && typeof node === "object" ? (node as Tree)[key] : undefined), tree);
const LLM_CHECKS = ["promptInjection", "llmDataLeak", "llmOutputHandling", "llmUsageLimit"];

// Every id that existed before T10, with its core flag: saved projects keep these, so none may be renamed or removed.
const OLD: Record<string, string> = {
  marketplace: "multiSeller* payments* reviews* productSearch sellerDashboard orderTracking vouchers",
  ecommerce: "catalogSearch* cart* checkout* orders* customerAccount productAdmin shipping promoCodes",
  lms: "courses* video* quizzes* enrollment progress assignments certificates",
  saas: "tenants* roles* billing* analytics teamInvites auditLog notifications",
  clinic: "schedule* appointments* records* services locationContact adminDashboard reminders",
  company: "profile* services* contactForm* portfolio team testimonials blog",
  news: "articles* editorRoles* media* search popular comments newsletter",
  api: "endpoints* apiKeys* rateLimits* codeExamples errorCodes tryIt changelog",
  portfolio: "projects* about* contactForm* caseStudies resume testimonials socialLinks",
  blog: "posts* tags* comments* postImages authorPage search rssFeed newsletter",
  restaurant: "menu* reservations* locationHours* onlineOrder gallery reviews promos",
  hotel: "rooms* availability* booking* guestAccount onlineCheckIn payments facilities reviews",
  event: "eventList* ticketing* schedule* registration qrCheckIn speakers reminders",
  nonprofit: "programs* donations* transparency* campaigns volunteers donorWall newsletter",
  community: "forum* profiles* moderation* reactions search notifications directMessages",
  jobs: "jobList* jobSearch* applications* cvUpload employerDashboard jobAlerts companyProfiles",
  school: "schoolProfile* admissions* announcements* admissionDocs teachers calendar gallery",
  docs: "articles* docSearch* navigation* privateSpaces versions codeBlocks feedback",
};

function expectOneSentence(text: unknown, label: string) {
  expect(typeof text, label).toBe("string");
  const s = (text as string).trim();
  expect(s.length, label).toBeGreaterThan(0);
  expect(s.length, label).toBeLessThanOrEqual(160);
  expect(s.endsWith("."), label).toBe(true);
  // One sentence: no full stop followed by another sentence inside.
  expect(s.slice(0, -1), label).not.toMatch(/[.!?]\s/);
}

describe("site features", () => {
  it("every category has 10–14 unique features, 2–4 of them AI, and checks from its own category or the shared list", () => {
    expect(Object.keys(SITE_FEATURES).sort()).toEqual(SITE_CATEGORIES.map((c) => c.id).sort());
    const common = COMMON_CHECKS.map((k) => k.id);
    for (const c of SITE_CATEGORIES) {
      const list = SITE_FEATURES[c.id];
      expect(list.length, c.id).toBeGreaterThanOrEqual(10);
      expect(list.length, c.id).toBeLessThanOrEqual(14);
      expect(new Set(list.map((f) => f.id)).size, c.id).toBe(list.length);
      const ai = list.filter((f) => f.ai);
      expect(ai.length, c.id).toBeGreaterThanOrEqual(2);
      expect(ai.length, c.id).toBeLessThanOrEqual(4);
      const checkIds = c.checks.map((k) => k.id);
      for (const f of list) {
        expect(f.id.startsWith("common."), `${c.id}.${f.id}`).toBe(false);
        for (const k of f.checks ?? []) expect([...checkIds, ...common], `${c.id}.${f.id}`).toContain(k);
      }
      for (const f of ai) {
        expect(f.core, `${c.id}.${f.id}`).toBe(false);
        expect(f.checks?.some((k) => LLM_CHECKS.includes(k)), `${c.id}.${f.id}`).toBe(true);
      }
      // The three headline features on the category card stay the same ids, marked core.
      for (const key of c.features) expect(list.find((f) => f.id === key)?.core, `${c.id}.${key}`).toBe(true);
    }
  });

  it("keeps every pre-existing feature id with its core flag, and adds no new core feature", () => {
    for (const [cat, spec] of Object.entries(OLD)) {
      const list = SITE_FEATURES[cat as keyof typeof SITE_FEATURES];
      const old = spec.split(" ");
      for (const entry of old) {
        const fid = entry.replace("*", "");
        expect(list.find((f) => f.id === fid)?.core, `${cat}.${fid}`).toBe(entry.endsWith("*"));
      }
      expect(list.filter((f) => f.core).length, cat).toBe(old.filter((e) => e.endsWith("*")).length);
    }
  });

  it("has about 18 shared modern features: common.* ids, never core, six of them AI, only non-AI ones marked external", () => {
    expect(COMMON_FEATURES.length).toBeGreaterThanOrEqual(16);
    expect(COMMON_FEATURES.length).toBeLessThanOrEqual(20);
    expect(new Set(COMMON_FEATURES.map((f) => f.id)).size).toBe(COMMON_FEATURES.length);
    for (const f of COMMON_FEATURES) {
      expect(f.id, f.id).toMatch(/^common\.[a-zA-Z]+$/);
      expect(f.core, f.id).toBe(false);
      for (const k of f.checks ?? []) expect(COMMON_CHECKS.map((x) => x.id), f.id).toContain(k);
      if (f.ai) expect(f.checks?.some((k) => LLM_CHECKS.includes(k)), f.id).toBe(true);
      // The AI key is stated once per group, so AI features do not repeat the own-account note.
      if (f.ai) expect(f.external, f.id).toBeUndefined();
    }
    expect(COMMON_FEATURES.filter((f) => f.ai)).toHaveLength(6);
    const external = COMMON_FEATURES.filter((f) => f.external).map((f) => f.id).sort();
    expect(external).toEqual(["common.map", "common.notifications", "common.privacyAnalytics", "common.qrisPayment", "common.signIn", "common.whatsapp"]);
    // Text and flag agree: these descriptions name the owner's account.
    for (const fid of ["map", "privacyAnalytics", "qrisPayment", "notifications", "signIn"]) {
      expect(en.wizard.features.common[fid as keyof typeof en.wizard.features.common].desc, fid).toMatch(/account/);
      expect(id.wizard.features.common[fid as keyof typeof id.wizard.features.common].desc, fid).toMatch(/akun/);
    }
  });

  it("marks every type feature that sends email or push, takes payment or calls a courier, map or sign-in service as external", () => {
    const EXTERNAL: Record<string, string[]> = {
      marketplace: ["payments"],
      ecommerce: ["checkout", "shipping"],
      lms: ["enrollment", "video"],
      saas: ["billing", "teamInvites", "notifications"],
      clinic: ["locationContact", "reminders"],
      company: [],
      news: ["newsletter"],
      api: [],
      portfolio: [],
      blog: ["newsletter"],
      restaurant: ["locationHours", "onlineOrder"],
      hotel: ["booking", "payments"],
      event: ["ticketing", "registration", "reminders"],
      nonprofit: ["donations", "newsletter"],
      community: [],
      jobs: ["jobAlerts"],
      school: [],
      docs: [],
    };
    for (const c of SITE_CATEGORIES)
      expect(SITE_FEATURES[c.id].filter((f) => f.external).map((f) => f.id).sort(), c.id).toEqual([...EXTERNAL[c.id]].sort());
  });

  it("features of a type are its own list plus the shared ones, minus shared ones it already has in its own words", () => {
    for (const c of SITE_CATEGORIES) {
      const own = SITE_FEATURES[c.id];
      const all = featuresFor(c.id);
      expect(all.slice(0, own.length), c.id).toEqual(own);
      for (const f of all.slice(own.length)) expect(f.id.startsWith("common."), c.id).toBe(true);
      expect(featureIdsFor(c.id), c.id).toEqual(new Set(all.map((f) => f.id)));
    }
    expect(featureIdsFor("clinic").has("appointments")).toBe(true);
    expect(featureIdsFor("clinic").has("cart")).toBe(false);
    expect(featureIdsFor("clinic").has("common.whatsapp")).toBe(true);
    expect(featureIdsFor("clinic").has("common.map")).toBe(false);
    expect(featureIdsFor("company").has("common.contactForm")).toBe(false);
    expect(featureIdsFor("blog").has("common.contactForm")).toBe(true);
    expect(featureIdsFor("saas").has("common.notifications")).toBe(false);
    expect(featureIdsFor("hotel").has("common.qrisPayment")).toBe(false);
    expect(featureIdsFor("nonprofit").has("common.qrisPayment")).toBe(false);
    expect(featureIdsFor("event").has("common.qrisPayment")).toBe(false);
    expect(featureIdsFor("school").has("common.qrisPayment")).toBe(true);
    // The clinic's own booking assistant carries the no-diagnosis wording; the general chatbot does not.
    expect(featureIdsFor("clinic").has("common.aiChatbot")).toBe(false);
    expect(featureIdsFor("community").has("common.aiSummary")).toBe(false);
    expect(featureIdsFor("news").has("common.aiSummary")).toBe(true);
  });

  it("clinic AI features are the booking assistant and notice drafts only; the queue status is not AI", () => {
    expect(SITE_FEATURES.clinic.filter((f) => f.ai).map((f) => f.id)).toEqual(["aiBookingAssistant", "aiNoticeWriter"]);
    expect(SITE_FEATURES.clinic.find((f) => f.id === "queueStatus")?.ai).toBeUndefined();
    for (const gone of ["aiSlotSuggestions", "aiWaitEstimate"]) expect(featureIdsFor("clinic").has(gone), gone).toBe(false);
  });


  it("texts and flags agree: hotel booking confirms by email, lessons stream from the owner's video account, read-aloud uses an AI voice", () => {
    const desc = (d: typeof en, cat: string, fid: string) => String(at(d.wizard as unknown as Tree, `features.${cat}.${fid}.desc`));
    expect(SITE_FEATURES.hotel.find((f) => f.id === "booking")?.external).toBe(true);
    expect(desc(en, "hotel", "booking")).toMatch(/by email/);
    expect(desc(id, "hotel", "booking")).toMatch(/lewat email/);
    expect(SITE_FEATURES.lms.find((f) => f.id === "video")?.external).toBe(true);
    expect(desc(en, "lms", "video")).toMatch(/video hosting account/);
    expect(desc(id, "lms", "video")).toMatch(/akun layanan video/);
    expect(SITE_FEATURES.news.find((f) => f.id === "aiReadAloud")?.ai).toBe(true);
    expect(desc(en, "news", "aiReadAloud")).toMatch(/AI voice/);
    expect(desc(id, "news", "aiReadAloud")).toMatch(/suara AI/);
    expect(desc(en, "news", "aiReadAloud")).not.toMatch(/computer voice|natural/);
    expect(desc(id, "news", "aiReadAloud")).not.toMatch(/alami/);
    // Lesson videos live in the owner's video account, not on the site.
    expect(desc(en, "lms", "video")).toMatch(/upload to your own video hosting account, not stored on the site/);
    expect(desc(id, "lms", "video")).toMatch(/unggah ke akun layanan video milik Anda, bukan disimpan di situs/);
  });

  it("every feature names the data it handles from the tag set; none stands alone", () => {
    const all = [...COMMON_FEATURES, ...Object.values(SITE_FEATURES).flat()];
    for (const f of all) {
      expect(f.data.length, f.id).toBeGreaterThan(0);
      expect(new Set(f.data).size, f.id).toBe(f.data.length);
      for (const t of f.data) expect(DATA_TAGS, f.id).toContain(t);
      if (f.data.includes("none")) expect(f.data, f.id).toEqual(["none"]);
    }
    // A check about a kind of data means the feature handles that data.
    const RULES: [string[], string][] = [
      [["healthData", "recordAuth"], "health"],
      [["fileUpload", "cvFile", "docUpload", "imageUpload"], "files"],
      [["paymentWebhook", "gatewayWebhook", "checkoutCsrf", "donationAmount"], "payment"],
      [["guestIdData"], "identity"],
      [["contactSpam", "formAbuse", "applicantData", "attendeeData", "supporterData", "guestData", "studentData", "personalData"], "contact"],
      [["cvAccess"], "files"],
    ];
    for (const f of all) for (const [checks, tag] of RULES) if (f.checks?.some((c) => checks.includes(c))) expect(f.data, `${f.id} ${tag}`).toContain(tag);
    const tags = (cat: keyof typeof SITE_FEATURES | "common", fid: string) =>
      (cat === "common" ? COMMON_FEATURES : SITE_FEATURES[cat]).find((f) => f.id === fid)!.data;
    for (const [cat, fid] of [["clinic", "records"], ["clinic", "appointments"], ["clinic", "reminders"], ["clinic", "aiBookingAssistant"]] as const) expect(tags(cat, fid), fid).toContain("health");
    for (const [cat, fid] of [["marketplace", "payments"], ["ecommerce", "checkout"], ["saas", "billing"], ["hotel", "payments"], ["event", "ticketing"], ["nonprofit", "donations"], ["lms", "enrollment"], ["common", "common.qrisPayment"]] as const)
      expect(tags(cat, fid), fid).toContain("payment");
    for (const [cat, fid] of [["lms", "assignments"], ["jobs", "cvUpload"], ["school", "admissionDocs"], ["hotel", "onlineCheckIn"], ["news", "media"], ["blog", "postImages"]] as const)
      expect(tags(cat, fid), fid).toContain("files");
    for (const [cat, fid] of [["company", "contactForm"], ["portfolio", "contactForm"], ["common", "common.contactForm"]] as const) expect(tags(cat, fid), fid).toContain("contact");
    expect(tags("common", "common.darkMode")).toEqual(["none"]);
    expect(tags("common", "common.accessibility")).toEqual(["none"]);
    expect(tags("common", "common.signIn")).toContain("account");
    // Data the feature itself stores, processes or sends about a person.
    for (const [cat, fid, tag] of [
      ["jobs", "applications", "files"], ["nonprofit", "aiDonorThanks", "payment"], ["marketplace", "aiFraudFlags", "location"],
      ["school", "aiAdmissionsHelper", "identity"], ["lms", "certificates", "contact"],
    ] as const)
      expect(tags(cat, fid), `${cat}.${fid}`).toContain(tag);
    // Public listings and plain search show business, job, shop or event information: no personal data.
    const PERSONAL = ["account", "contact", "payment", "health", "identity", "location"];
    const PUBLIC: [keyof typeof SITE_FEATURES | "common", string][] = [
      ["marketplace", "productSearch"], ["ecommerce", "catalogSearch"], ["news", "search"], ["blog", "search"], ["community", "search"],
      ["docs", "docSearch"], ["jobs", "jobSearch"], ["jobs", "jobList"], ["jobs", "companyProfiles"], ["event", "eventList"],
      ["clinic", "schedule"], ["clinic", "locationContact"], ["restaurant", "locationHours"], ["restaurant", "menu"], ["hotel", "rooms"],
      ["hotel", "availability"], ["api", "endpoints"], ["common", "common.map"], ["common", "common.whatsapp"],
    ];
    for (const [cat, fid] of PUBLIC) expect(tags(cat, fid).filter((t) => PERSONAL.includes(t)), `${cat}.${fid}`).toEqual([]);
    for (const [cat, fid] of [["marketplace", "productSearch"], ["ecommerce", "catalogSearch"], ["news", "search"], ["blog", "search"], ["community", "search"], ["docs", "docSearch"], ["jobs", "jobSearch"]] as const)
      expect(tags(cat, fid), `${cat}.${fid}`).toEqual(["none"]);
    // A table booking takes no address; a profile shows photo, bio and posts, not contact details.
    for (const [cat, fid] of [["restaurant", "reservations"], ["restaurant", "aiReservationAssistant"]] as const) expect(tags(cat, fid), fid).not.toContain("location");
    expect(tags("community", "profiles")).not.toContain("contact");
    // A feature that names health data carries a health check, so the panel never lists it unchecked.
    for (const f of all) if (f.data.includes("health")) expect(f.checks?.some((c) => ["healthData", "recordAuth"].includes(c)), f.id).toBe(true);
    expect(SITE_FEATURES.clinic.find((f) => f.id === "queueStatus")!.checks).toContain("healthData");
  });

  it("MAX_FEATURES is the largest selection any type allows", () => {
    expect(MAX_FEATURES).toBe(Math.max(...SITE_CATEGORIES.map((c) => featuresFor(c.id).length)));
  });

  it("no type feature repeats a shared one it is offered next to under the same name", () => {
    for (const [lang, d] of Object.entries(DICTS))
      for (const c of SITE_CATEGORIES) {
        const all = featuresFor(c.id);
        const commonNames = new Set(
          all.filter((f) => f.id.startsWith("common.")).map((f) => String(at(d.wizard, `features.common.${f.id.slice(7)}.name`)).toLowerCase()),
        );
        for (const f of all.filter((x) => !x.id.startsWith("common.")))
          expect(commonNames.has(String(at(d.wizard, `features.${c.id}.${f.id}.name`)).toLowerCase()), `${lang}:${c.id}.${f.id}`).toBe(false);
      }
  });

  it("every feature has a name and a one-sentence desc in both dictionaries", () => {
    for (const [lang, d] of Object.entries(DICTS)) {
      const keys = [
        ...SITE_CATEGORIES.flatMap((c) => SITE_FEATURES[c.id].map((f) => `features.${c.id}.${f.id}`)),
        ...COMMON_FEATURES.map((f) => `features.common.${f.id.slice(7)}`),
      ];
      for (const key of keys) {
        const name = at(d.wizard, `${key}.name`);
        expect(typeof name, `${lang}:${key}.name`).toBe("string");
        expect((name as string).trim(), `${lang}:${key}.name`).not.toBe("");
        expectOneSentence(at(d.wizard, `${key}.desc`), `${lang}:${key}.desc`);
      }
      for (const k of COMMON_CHECKS) expectOneSentence(at(d.wizard, `commonChecks.${k.id}`), `${lang}:commonChecks.${k.id}`);
    }
  });

  it("AI features that touch people state their limit in both languages", () => {
    const desc = (lang: "en" | "id", cat: string, fid: string) =>
      String(at((lang === "en" ? en : id).wizard as unknown as Tree, `features.${cat}.${fid}.desc`));
    for (const f of SITE_FEATURES.clinic.filter((x) => x.ai)) {
      expect(desc("en", "clinic", f.id), f.id).toMatch(/medical advice/);
      expect(desc("id", "clinic", f.id), f.id).toMatch(/saran medis/);
    }
    expect(desc("en", "jobs", "aiCandidateMatch")).toMatch(/rejected automatically/);
    expect(desc("id", "jobs", "aiCandidateMatch")).toMatch(/ditolak otomatis/);
    expect(desc("en", "marketplace", "aiFraudFlags")).toMatch(/review/);
    expect(desc("id", "marketplace", "aiFraudFlags")).toMatch(/ditinjau/);
  });
});

describe("shared security checks", () => {
  it("cover the LLM risks and the shared features, with ids no category uses", () => {
    const ids = COMMON_CHECKS.map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const k of ["promptInjection", "llmDataLeak", "llmOutputHandling"]) expect(ids).toContain(k);
    const categoryIds = new Set(SITE_CATEGORIES.flatMap((c) => c.checks.map((k) => k.id)));
    for (const k of ids) expect(categoryIds.has(k), k).toBe(false);
    // Every shared check is used by at least one feature.
    const used = new Set([...COMMON_FEATURES, ...Object.values(SITE_FEATURES).flat()].flatMap((f) => f.checks ?? []));
    for (const k of ids) expect(used.has(k), k).toBe(true);
  });

  it("name a NIST task and ISO control of their own stage that prisma/seed.ts maps together, with no stretches", () => {
    const seed = readFileSync(join(process.cwd(), "prisma/seed.ts"), "utf8");
    const isoOf = new Map(
      [...seed.matchAll(/taskCode: "([A-Z]{2}\.\d\.\d)"[^\n]*?iso: \[([^\]]*)\]/g)].map((m) => [m[1], [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1])]),
    );
    for (const k of COMMON_CHECKS) {
      const stage = STAGE_DEFINITIONS.find((s) => s.code === k.stage);
      expect(stage, k.id).toBeDefined();
      expect(stage!.nistTasks, k.id).toContain(k.nist);
      expect(stage!.isoControls, k.id).toContain(k.iso);
      expect(isoOf.get(k.nist), k.id).toContain(k.iso);
    }
  });
});
