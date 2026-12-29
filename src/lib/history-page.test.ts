import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HistoryPage from "@/app/[lang]/settings/history/page";
import en from "@/dictionaries/en.json";
import { fmt } from "./format";

const db = vi.hoisted(() => ({ projects: vi.fn(), checks: vi.fn() }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "u1" } }) }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("next/link", () => ({ default: ({ children }: { children?: ReactNode }) => createElement("a", null, children) }));
vi.mock("@/lib/prisma", () => ({ prisma: { project: { findMany: db.projects }, message: { groupBy: db.checks } } }));

const at = new Date("2026-12-29T10:00:00Z");
const chat = (id: string, messages: number, talked = true) => ({ id, createdAt: at, _count: { messages }, messages: talked ? [{ createdAt: at }] : [] });
const render = async (...chats: object[]) => {
  db.projects.mockResolvedValue([{ id: "p1", name: "Toko", status: "in_progress", currentVersion: "v1", createdAt: at, projectStages: [{ id: "s", status: "active", completedAt: null, stage: { code: "analysis" }, chats }] }]);
  return renderToStaticMarkup(await HistoryPage({ params: Promise.resolve({ lang: "en" }) }));
};

describe("the history of chats", () => {
  beforeEach(() => void db.checks.mockReset().mockResolvedValue([{ chatId: "c1", _count: 2 }]));

  it("does not count the checks of Stage 1", async () => {
    const html = await render(chat("c1", 6), chat("c2", 4));
    expect(html).toContain(fmt(en.history.messageCount, { count: 2 }));
    expect(html).toContain(fmt(en.history.messageCount, { count: 4 }));
    expect(db.checks.mock.calls[0][0].where).toMatchObject({ role: "user", content: { startsWith: expect.stringMatching(/^Check the Stage 1/) } });
  });

  it("shows no chat that only holds checks, or nothing", async () => {
    for (const chats of [[chat("c1", 4, false)], [chat("c2", 0, false)]]) expect(await render(...chats)).toContain(en.history.noChatSessions);
  });
});
