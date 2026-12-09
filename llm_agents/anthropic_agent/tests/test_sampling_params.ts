import { GraphAI, GraphData } from "graphai";
import anthropicAgentInfo from "../src/anthropic_agent";
import { samplingParams } from "../src/sampling_params";

import test from "node:test";
import assert from "node:assert";

const requestBodyFor = async (params: Record<string, unknown>) => {
  const bodies: Record<string, unknown>[] = [];
  globalThis.fetch = (async (__url: string, init: { body: string }) => {
    bodies.push(JSON.parse(init.body));
    return new Response(
      JSON.stringify({
        id: "id",
        type: "message",
        role: "assistant",
        model: "stub",
        content: [{ type: "text", text: "ok" }],
        stop_reason: "end_turn",
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  }) as unknown as typeof globalThis.fetch;
  const graphData: GraphData = {
    version: 0.5,
    nodes: { llmCall: { agent: "anthropicAgent", isResult: true, inputs: { prompt: "hi" }, params: { apiKey: "dummy", ...params } } },
  };
  await new GraphAI(graphData, { anthropicAgent: anthropicAgentInfo }).run();
  return bodies[0];
};

test("samplingParams omits temperature when it is not set", () => {
  assert.deepStrictEqual(samplingParams(undefined), {});
});

test("samplingParams keeps an explicit temperature, including 0", () => {
  assert.deepStrictEqual(samplingParams(0.3), { temperature: 0.3 });
  assert.deepStrictEqual(samplingParams(0), { temperature: 0 });
});

test("request omits temperature when the caller does not set it", async () => {
  const body = await requestBodyFor({});
  assert.strictEqual("temperature" in body, false);
});

test("request sends temperature when the caller sets it", async () => {
  const body = await requestBodyFor({ temperature: 0.2 });
  assert.strictEqual(body.temperature, 0.2);
});
