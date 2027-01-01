import { GraphAI } from "../../src/index";
import * as agents from "../test_agents";
import { graphDataLatestVersion } from "../common";

import test from "node:test";
import assert from "node:assert";

// Regression for the "mapAgent: Concurrency is too low" failure caused by
// prepareForNesting draining its reserved slot into queued siblings.
//
// Structure mirrors a real-world graph (e.g. mulmocast translate): a mapAgent
// whose nested graph itself contains another mapAgent. With concurrency: 1 and
// multiple rows, sibling map children are queued at the moment an inner mapAgent
// prepares for nesting. The buggy drain loop handed the reserved headroom to a
// sibling, so the inner mapAgent saw running == concurrency and threw.
test("nested mapAgent within mapAgent does not trip the concurrency guard", async () => {
  const innermost = {
    version: graphDataLatestVersion,
    nodes: {
      row: {},
      out: { isResult: true, agent: "copyAgent", params: { namedKey: "row" }, inputs: { row: ":row" } },
    },
  };

  const innerGraph = {
    version: graphDataLatestVersion,
    nodes: {
      row: {},
      inner: {
        agent: "mapAgent",
        inputs: { rows: ":row" },
        params: { compositeResult: true },
        graph: innermost,
      },
      result: { isResult: true, agent: "copyAgent", params: { namedKey: "out" }, inputs: { out: ":inner.out" } },
    },
  };

  const graph_data = {
    version: graphDataLatestVersion,
    concurrency: 1,
    nodes: {
      data: {
        value: [
          [1, 2],
          [3, 4],
          [5, 6],
        ],
      },
      outerMap: {
        agent: "mapAgent",
        inputs: { rows: ":data" },
        params: { compositeResult: true },
        graph: innerGraph,
      },
      result: { isResult: true, agent: "copyAgent", params: { namedKey: "result" }, inputs: { result: ":outerMap.result" } },
    },
  };

  const graphai = new GraphAI(graph_data, agents);
  const result = await graphai.run<{ result: unknown[] }>();
  assert.deepStrictEqual(result.result, [
    [1, 2],
    [3, 4],
    [5, 6],
  ]);
});

for (const label of ["x", undefined]) {
  test(`immediate restart keeps the nested child's ${label ? "label" : "global"} slot`, async () => {
    const version = graphDataLatestVersion;
    const concurrency = label ? { global: 1, labels: { x: 1 } } : 1;
    const graph = new GraphAI(
      {
        version,
        concurrency,
        nodes: {
          parent: {
            agent: "nestedAgent",
            label,
            isResult: true,
            graph: {
              version,
              nodes: {
                first: {
                  agent: async () => {
                    await new Promise<void>((resolve) => setImmediate(resolve));
                    return { text: "ok" };
                  },
                  label,
                },
                second: { agent: "copyAgent", label, inputs: { text: ":first.text" }, isResult: true },
              },
            },
          },
        },
      },
      agents,
    );

    const original = graph.run();
    assert.equal(graph.taskManager.getStatus().running, 2);
    graph.abort();
    graph.initializeGraphAI();
    const restarted = graph.run();
    await original;
    // Let both first children finish and the second child run before checking for a stall.
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.deepStrictEqual(graph.taskManager.getStatus(), { concurrency: 1, running: 0, queue: 0 });
    assert.deepStrictEqual(await restarted, { parent: { second: { text: "ok" } } });
  });
}
