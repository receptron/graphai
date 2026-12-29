import { debugResultKey } from "../../src/utils/utils";

import fs from "node:fs";
import test from "node:test";
import assert from "node:assert";

test("test string", async () => {
  const agentId = "agentABC";
  const result = "123";
  const res = debugResultKey(agentId, result);
  assert.deepStrictEqual(res, [":agentABC"]);
});

test("test object", async () => {
  const agentId = "agentABC";
  const result = { data: "123" };
  const res = debugResultKey(agentId, result);
  assert.deepStrictEqual(res, [":agentABC", ":agentABC.data"]);
});

test("test object", async () => {
  const agentId = "agentABC";
  const result = { data: [1, 2], data2: { hoge: "aa", foo: { bar: { boo: "bb" } } } };
  const res = debugResultKey(agentId, result);
  assert.deepStrictEqual(res, [
    ":agentABC",
    ":agentABC.data",
    ":agentABC.data.$0",
    ":agentABC.data.$1",
    ":agentABC.data2",
    ":agentABC.data2.hoge",
    ":agentABC.data2.foo",
    ":agentABC.data2.foo.bar",
    ":agentABC.data2.foo.bar.boo",
  ]);
});

test("test null", async () => {
  const agentId = "agentABC";
  const result = null;
  const res = debugResultKey(agentId, result);
  assert.deepStrictEqual(res, [":agentABC"]);
});

test("test undefined", async () => {
  const agentId = "agentABC";
  const result = undefined;
  const res = debugResultKey(agentId, result);
  assert.deepStrictEqual(res, [":agentABC"]);
});

test("test string", async () => {
  const agentId = "agentABC";
  const result = "123";
  const res = debugResultKey(agentId, result);
  assert.deepStrictEqual(res, [":agentABC"]);
});

test("test number", async () => {
  const agentId = "agentABC";
  const result = 123;
  const res = debugResultKey(agentId, result);
  assert.deepStrictEqual(res, [":agentABC"]);
});

test("test llm object", async () => {
  const agentId = "agentABC";
  const result = {
    id: "chatcmpl-3d74d4cd-3645-4953-a8c0-691024f3ce65",
    object: "chat.completion",
    created: 1716007503,
    model: "llama3-8b-8192",
    choices: [
      {
        index: 0,
        message: [],
        logprobs: null,
        finish_reason: "stop",
      },
    ],
    usage: {
      prompt_tokens: 561,
      prompt_time: 0.147,
      completion_tokens: 218,
      completion_time: 0.26,
      total_tokens: 779,
      total_time: 0.40700000000000003,
    },
    system_fingerprint: "fp_873a560973",
    x_groq: { id: "req_01hy5091abfk3rafak48zsp1pw" },
  };
  const res = debugResultKey(agentId, result);
  assert.deepStrictEqual(res, [
    ":agentABC",
    ":agentABC.id",
    ":agentABC.object",
    ":agentABC.created",
    ":agentABC.model",
    ":agentABC.choices",
    ":agentABC.choices.$0",
    ":agentABC.choices.$0.index",
    ":agentABC.choices.$0.message",
    ":agentABC.choices.$0.logprobs",
    ":agentABC.choices.$0.finish_reason",
    ":agentABC.usage",
    ":agentABC.usage.prompt_tokens",
    ":agentABC.usage.prompt_time",
    ":agentABC.usage.completion_tokens",
    ":agentABC.usage.completion_time",
    ":agentABC.usage.total_tokens",
    ":agentABC.usage.total_time",
    ":agentABC.system_fingerprint",
    ":agentABC.x_groq",
    ":agentABC.x_groq.id",
  ]);
});

test("test binary data", async () => {
  const agentId = "agentABC";
  const result = { buffer: Buffer.alloc(16), bytes: new Uint8Array(8), raw: new ArrayBuffer(8) };
  const res = debugResultKey(agentId, result);
  assert.deepStrictEqual(res, [":agentABC", ":agentABC.buffer", ":agentABC.bytes", ":agentABC.raw"]);
});

test("test self-reference", async () => {
  const agentId = "agentABC";
  const obj: Record<string, unknown> = {};
  obj.self = obj;
  assert.deepStrictEqual(debugResultKey(agentId, obj), [":agentABC", ":agentABC.self"]);

  const arr: unknown[] = [];
  arr.push(arr);
  assert.deepStrictEqual(debugResultKey(agentId, arr), [":agentABC", ":agentABC.$0"]);
});

test("test shared references are bounded", async () => {
  const agentId = "agentABC";
  const shared = { x: 1 };
  assert.deepStrictEqual(debugResultKey(agentId, { a: shared, b: shared }), [":agentABC", ":agentABC.a", ":agentABC.a.x", ":agentABC.b", ":agentABC.b.x"]);

  let node: Record<string, unknown> = { leaf: 1 };
  for (let i = 0; i < 16; i += 1) {
    node = { a: node, b: node };
  }
  const res = debugResultKey(agentId, node);
  assert.strictEqual(res[0], ":agentABC");
  assert.ok(res.length <= 1000, `expected <= 1000 keys, got ${res.length}`);
});

test("test accessors are not invoked", async () => {
  const agentId = "agentABC";
  let called = 0;
  const withGetter = {
    get x() {
      called += 1;
      return { nested: true };
    },
  };
  assert.deepStrictEqual(debugResultKey(agentId, withGetter), [":agentABC", ":agentABC.x"]);
  assert.strictEqual(called, 0);

  const throwingGetter = {
    get x() {
      throw new Error("side effect");
    },
  };
  assert.deepStrictEqual(debugResultKey(agentId, throwingGetter), [":agentABC", ":agentABC.x"]);

  let arrayCalled = 0;
  const arrWithGetter: unknown[] = [];
  Object.defineProperty(arrWithGetter, 0, {
    enumerable: true,
    get() {
      arrayCalled += 1;
      return { nested: true };
    },
  });
  assert.deepStrictEqual(debugResultKey(agentId, arrWithGetter), [":agentABC", ":agentABC.$0"]);
  assert.strictEqual(arrayCalled, 0);
});

test("test non-plain objects are treated as leaves", async () => {
  const agentId = "agentABC";
  const stream = fs.createReadStream(__filename);
  try {
    assert.deepStrictEqual(debugResultKey(agentId, stream), [":agentABC"]);
  } finally {
    stream.destroy();
  }

  class CustomResult {
    public secret = "value";
    get computed() {
      throw new Error("should not run");
    }
  }
  assert.deepStrictEqual(debugResultKey(agentId, new CustomResult()), [":agentABC"]);
  assert.deepStrictEqual(debugResultKey(agentId, new Date()), [":agentABC"]);
  assert.deepStrictEqual(debugResultKey(agentId, new Map([["a", 1]])), [":agentABC"]);
  assert.deepStrictEqual(debugResultKey(agentId, new Set([1])), [":agentABC"]);

  const nullProto = Object.create(null) as Record<string, unknown>;
  nullProto.a = 1;
  assert.deepStrictEqual(debugResultKey(agentId, nullProto), [":agentABC", ":agentABC.a"]);
});
