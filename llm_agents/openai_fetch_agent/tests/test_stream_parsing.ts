import { GraphAI, GraphData } from "graphai";
import openAIFetchAgentInfo from "../src/openai_fetch_agent";

import test from "node:test";
import assert from "node:assert";

const sse = (chunks: string[]) => {
  const encoder = new TextEncoder();
  globalThis.fetch = (async () => {
    const body = new ReadableStream({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      },
    });
    return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
  }) as unknown as typeof globalThis.fetch;
};

const token = (content: string) => `data: {"choices":[{"index":0,"delta":{"content":${JSON.stringify(content)}}}]}\n\n`;

const run = async () => {
  const graphData: GraphData = {
    version: 0.5,
    nodes: {
      llmCall: { agent: "openAIFetchAgent", isResult: true, inputs: { prompt: "hi" }, params: { apiKey: "dummy", model: "gpt-4o", stream: true } },
    },
  };
  const result = await new GraphAI(graphData, { openAIFetchAgent: openAIFetchAgentInfo }).run();
  return result.llmCall as { text: string };
};

test("event split across two reads keeps its token", async () => {
  const first = token("Hel") + token("lo wor");
  const second = token("ld");
  const cut = first.length - 10;
  sse([first.slice(0, cut), first.slice(cut) + second, "data: [DONE]\n\n"]);
  const result = await run();
  assert.strictEqual(result.text, "Hello world");
});

test("CRLF framing and usage-only chunk with empty choices", async () => {
  const usage = 'data: {"choices":[],"usage":{"prompt_tokens":3,"completion_tokens":2}}\r\n\r\n';
  sse([token("ok").replace(/\n/g, "\r\n"), ": ping\r\n\r\n", "data: keepalive\r\n\r\n", usage, "data:[DONE]\r\n\r\n"]);
  const result = await run();
  assert.strictEqual(result.text, "ok");
});

test("error payload inside a 200 stream is raised instead of returning a partial answer", async () => {
  sse([token("Hel"), 'data: {"error":{"message":"Provider returned error","code":502}}\n\n']);
  await assert.rejects(run, /Provider returned error/);
});
