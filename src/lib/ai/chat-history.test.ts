import { describe, expect, it } from "vitest";
import { chatMessages } from "./chat-history";

const user = (content: string) => ({ role: "user", content });
const ai = (content: string) => ({ role: "assistant", content });
/** Given in order, as the chat shows it; the database hands them over newest first. */
const sent = (messages: { role: string; content: string }[], prompt = "Now") => chatMessages(messages.toReversed(), prompt);
const size = (messages: { content: string }[]) => messages.slice(0, -1).reduce((sum, m) => sum + m.content.length, 0);

describe("the chat a turn sends along", () => {
  it("is in order, without the JSON of a result and without secrets, and ends with the prompt", () => {
    expect(sent([user("Key sk-abcdefghijklmnopqrstuvwx"), ai('Done.\n```json\n{"summary":"x","uiDesign":["y"]}\n```'), user("B"), ai("C")])).toEqual([
      user("Key [REDACTED]"), ai("Done."), user("B"), ai("C"), user("Now"),
    ]);
    expect(sent([])).toEqual([user("Now")]);
  });

  it("keeps the newest messages when it does not all fit", () => {
    const turns = Array.from({ length: 6 }, (_, i) => [user(`Question ${i}`), ai(`${i}`.repeat(9_000))]).flat();
    const messages = sent(turns);
    expect(messages.at(-2)).toEqual(ai("5".repeat(9_000)));
    expect(messages.at(-3)).toEqual(user("Question 5"));
    expect(messages).toContainEqual(user("Question 4"));
    expect(messages).not.toContainEqual(user("Question 0"));
    expect(size(messages)).toBeLessThanOrEqual(24_000);
    // In order, and it starts with the user; the third answer from the end had to be shortened.
    expect(messages[0].role).toBe("user");
    expect(messages.map((m) => /Question (\d)/.exec(m.content)?.[1]).filter(Boolean)).toEqual(["3", "4", "5"]);
    expect(messages[1].content).toContain("characters left out");
  });

  it("shortens a message that is too long by itself, and goes on to the ones before it", () => {
    const long = `BEGIN${"x".repeat(100_000)}END`;
    const messages = sent([user("First"), ai("Second"), user("Third"), ai(long)]);
    expect(messages.slice(0, 3)).toEqual([user("First"), ai("Second"), user("Third")]);
    const short = messages[3].content;
    expect(short).toMatch(/^BEGINx+\n\[… \d+ characters left out …\]\nx+END$/);
    expect(short.length).toBeLessThanOrEqual(12_000);
    expect(size(messages)).toBeLessThanOrEqual(24_000);
  });

  it("never has two turns of one side in a row, nor starts with the AI", () => {
    expect(sent([ai("Hello"), user("A"), user("B"), ai("C"), ai("D"), user("E")])).toEqual([user("A\n\nB"), ai("C\n\nD"), user("E\n\nNow")]);
    expect(sent([{ role: "system", content: "no" }, user("A"), ai("B")])).toEqual([user("A"), ai("B"), user("Now")]);
  });

  it("leaves out what a reply has stored, whatever its keys", () => {
    const reply = { ...ai('Done. {"extra":1,"summary":"s"}'), promptMeta: { saved: true } };
    expect(chatMessages([reply, user("A")], "Now")[1]).toEqual(ai("Done."));
    expect(chatMessages([{ ...reply, promptMeta: null }, user("A")], "Now")[1].content).toContain("extra");
  });

  it("keeps the example of an explanation in plan mode", () => {
    const text = 'It sends {"sub":"1","roles":["admin"]} back.';
    expect(chatMessages([{ ...ai(text), promptMeta: { mode: "plan" } }, user("A")], "Now")[1]).toEqual(ai(text));
  });

  it("sends no message without text, which some endpoints refuse for good", () => {
    expect(sent([user("A"), ai(""), user(" \n"), ai("B"), user("C"), ai("  ")])).toEqual([user("A"), ai("B"), user("C\n\nNow")]);
  });
});
