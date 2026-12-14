import { GraphAI } from "../../src/index";
import { graphDataLatestVersion } from "../common";

import test from "node:test";
import assert from "node:assert";

const run = async (value: string, template: string) => {
  const graph = new GraphAI(
    {
      version: graphDataLatestVersion,
      nodes: {
        message: { value },
        echo: {
          agent: (object: { text: string }) => object.text,
          inputs: { text: template },
          isResult: true,
        },
      },
    },
    {},
  );
  const result = await graph.run();
  return result.echo;
};

test("template keeps $$ in a substituted value literal", async () => {
  assert.strictEqual(await run("costs $$5", "Price: ${:message}"), "Price: costs $$5");
});

test("template keeps $& and $' in a substituted value literal", async () => {
  assert.strictEqual(await run("a$&b$'c", "[${:message}]"), "[a$&b$'c]");
});

test("template keeps $` in a substituted value literal", async () => {
  assert.strictEqual(await run("a$`b", "[${:message}]"), "[a$`b]");
});

test("template converts an object value once for a repeated placeholder", async () => {
  let calls = 0;
  const graph = new GraphAI(
    {
      version: graphDataLatestVersion,
      nodes: {
        message: { value: { toString: () => String(++calls) } },
        echo: {
          agent: (object: { text: string }) => object.text,
          inputs: { text: "${:message}|${:message}" },
          isResult: true,
        },
      },
    },
    {},
  );
  const result = await graph.run();
  assert.strictEqual(result.echo, "1|1");
  assert.strictEqual(calls, 1);
});

test("template does not re-scan a substituted value for placeholders", async () => {
  let calls = 0;
  const graph = new GraphAI(
    {
      version: graphDataLatestVersion,
      nodes: {
        message: { value: { toString: () => (++calls === 1 ? "${:message}" : "done") } },
        echo: {
          agent: (object: { text: string }) => object.text,
          inputs: { text: "${:message}|${:message}" },
          isResult: true,
        },
      },
    },
    {},
  );
  const result = await graph.run();
  assert.strictEqual(result.echo, "${:message}|${:message}");
  assert.strictEqual(calls, 1);
});

test("template resolves a node value next to a utility placeholder", async () => {
  assert.match(String(await run("B", "${@now}|${:message}")), /^\d+\|B$/);
});
