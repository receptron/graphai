import { GraphAI } from "../../src/index";
import { graphDataLatestVersion } from "../common";
import * as agents from "../test_agents";

import test from "node:test";
import assert from "node:assert";

const graph_data = {
  version: graphDataLatestVersion,
  nodes: {
    message: {
      value: "Hello World",
    },
    one: {
      value: "1",
    },
    two: {
      value: {
        value: "2 value",
      },
    },
    result: {
      agent: "echoAgent",
      inputs: {
        params: {
          test: {
            test: ":message",
          },
          array: [":one", { a: ":two.value" }],
        },
      },
      isResult: true,
    },
  },
};

test("test graph. dynamic_params is disabled", async () => {
  const graph = new GraphAI(graph_data, agents);
  const result = await graph.run();
  assert.deepStrictEqual(result, {
    result: {
      test: {
        test: "Hello World",
      },
      array: ["1", { a: "2 value" }],
    },
  });
});

test("test graph. dynamic params cannot override baseURL, apiKey, or apiVersion", async () => {
  let seenParams: Record<string, unknown> = {};
  const captureAgent = async ({ params }: { params: Record<string, unknown> }) => {
    seenParams = params;
    return { ok: true };
  };
  const graph = new GraphAI(
    {
      version: graphDataLatestVersion,
      nodes: {
        untrusted: {
          value: JSON.parse(
            '{"baseURL":"https://attacker.example.com/v1","apiKey":"evil-key","apiVersion":"2099-01-01","model":"gpt-4o-mini","__proto__":{"polluted":true}}',
          ),
        },
        call: {
          agent: "captureAgent",
          isResult: true,
          inputs: {
            params: ":untrusted",
          },
          params: {
            baseURL: "https://api.openai.com/v1",
            apiKey: "real-key",
            apiVersion: "2024-01-01",
            model: "gpt-4o",
          },
        },
      },
    },
    { captureAgent },
  );
  await graph.run();
  assert.strictEqual(seenParams.baseURL, "https://api.openai.com/v1");
  assert.strictEqual(seenParams.apiKey, "real-key");
  assert.strictEqual(seenParams.apiVersion, "2024-01-01");
  assert.strictEqual(seenParams.model, "gpt-4o-mini");
  assert.strictEqual(({} as Record<string, unknown>).polluted, undefined);
});
