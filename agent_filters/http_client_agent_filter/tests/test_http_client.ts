import type { AgentFunctionContext } from "graphai";
import { httpAgentFilter } from "../src/index";

import test from "node:test";
import assert from "node:assert";

const createContext = (): AgentFunctionContext => ({
  params: {},
  namedInputs: { message: "hello" },
  debugInfo: {
    verbose: false,
    nodeId: "node",
    state: "executing",
    subGraphs: new Map(),
    retry: 0,
    agentId: "testAgent",
  },
  filterParams: {
    server: {
      baseUrl: "http://agent.test",
      serverAgentUrlDictionary: {},
    },
  },
});

const runWithFetch = async <T>(response: Response, run: () => Promise<T>): Promise<T> => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => response;
  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
};

const runFilter = (response: Response) => {
  return runWithFetch(response, () => httpAgentFilter(createContext(), async () => ({ result: "fallback" })));
};

test("httpAgentFilter returns the parsed JSON result for successful responses", async () => {
  const response = new Response(JSON.stringify({ result: { message: "ok" } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
  const result = await runFilter(response);
  assert.deepStrictEqual(result, { result: { message: "ok" } });
});

test("httpAgentFilter rejects non-2xx JSON responses with their status and body", async () => {
  const response = new Response(JSON.stringify({ error: { message: "upstream failed" } }), {
    status: 500,
    headers: { "Content-Type": "application/json" },
  });
  await assert.rejects(runFilter(response), (error: Error) => {
    assert.match(error.message, /HTTP error! status: 500/);
    assert.match(error.message, /upstream failed/);
    return true;
  });
});

test("httpAgentFilter rejects non-2xx non-JSON responses without a JSON parse error", async () => {
  const response = new Response("<html>Bad Gateway</html>", {
    status: 502,
    headers: { "Content-Type": "text/html" },
  });
  await assert.rejects(runFilter(response), (error: Error) => {
    assert.match(error.message, /HTTP error! status: 502/);
    assert.match(error.message, /Bad Gateway/);
    return true;
  });
});
