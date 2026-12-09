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
