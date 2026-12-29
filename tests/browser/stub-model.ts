import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

/** What the model answers: a stage result, or a text that is none. */
export type Reply = Record<string, unknown> | string;

export interface StubModel {
  /** Base URL for a custom endpoint. */
  url: string;
  /** Every request gets this answer from now on. */
  answer: (reply: Reply) => void;
  /** Holds the answers back, after as many as `first` says, until the returned function is called. */
  hold: (first?: number) => () => void;
  /** The last message of every request, in order. */
  prompts: string[];
  /** All messages of every request, in order; the first one is the system prompt. */
  chats: { role: string; content: string }[][];
  /** How many requests the app has broken off before they were answered. */
  brokenOff: () => number;
  close: () => Promise<void>;
}

/** A model on this computer that speaks the OpenAI chat format and says what the test tells it to. */
export async function startStubModel(): Promise<StubModel> {
  let reply: Reply = {};
  let held: Promise<void> | null = null;
  let free = 0;
  let brokenOff = 0;
  const prompts: string[] = [];
  const chats: StubModel["chats"] = [];

  const send = (res: ServerResponse, body: unknown) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    if (!req.url?.endsWith("/chat/completions")) return send(res, { object: "list", data: [{ id: "stub", object: "model" }] });
    const { messages } = JSON.parse(raw) as { messages: { role: string; content: unknown }[] };
    prompts.push(JSON.stringify(messages.at(-1)?.content));
    chats.push(messages.map(({ role, content }) => ({ role, content: typeof content === "string" ? content : JSON.stringify(content) })));
    const content = typeof reply === "string" ? reply : `\`\`\`json\n${JSON.stringify(reply)}\n\`\`\``;
    res.on("close", () => {
      if (!res.writableEnded) brokenOff++;
    });
    if (free > 0) free--;
    else await held;
    send(res, {
      id: "stub-1",
      object: "chat.completion",
      created: 1,
      model: "stub",
      choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`,
    answer: (next) => {
      reply = next;
    },
    hold: (first = 0) => {
      free = first;
      let release = () => {};
      held = new Promise((resolve) => {
        release = () => {
          held = null;
          resolve();
        };
      });
      return release;
    },
    prompts,
    chats,
    brokenOff: () => brokenOff,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
