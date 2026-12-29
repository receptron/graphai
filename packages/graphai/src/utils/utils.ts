import { DataSource, AgentFunction, AgentFunctionInfo, NodeData, StaticNodeData, ComputedNodeData, NodeState } from "../type";
import type { GraphNodes } from "../node";
import { GraphAILogger } from "./GraphAILogger";
import { utilsFunctions } from "./prop_function";

export const sleep = async (milliseconds: number) => {
  return await new Promise((resolve) => setTimeout(resolve, milliseconds));
};

const splitNodePath = (path: string) => {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < path.length; index++) {
    const char = path[index];
    if (char === "(") {
      depth++;
    } else if (char === ")" && depth > 0) {
      depth--;
    } else if (char === "." && depth === 0) {
      parts.push(path.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(path.slice(start));
  return parts;
};

export const parseNodeName = (inputNodeId: any, isSelfNode: boolean = false, nodes?: GraphNodes): DataSource => {
  if (isSelfNode) {
    if (typeof inputNodeId === "string" && inputNodeId[0] === ".") {
      const parts = splitNodePath(inputNodeId);
      return { nodeId: "self", propIds: parts.slice(1) };
    }
    return { value: inputNodeId };
  }
  if (typeof inputNodeId === "string") {
    const regex = /^:(.*)$/;
    const match = inputNodeId.match(regex);
    if (match) {
      const parts = splitNodePath(match[1]);
      if (parts.length == 1) {
        return { nodeId: parts[0] };
      }
      return { nodeId: parts[0], propIds: parts.slice(1) };
    }
    const regexUtil = /^@(.*)$/;
    const matchUtil = inputNodeId.match(regexUtil);
    // Only when just called from resultsOfInner
    if (nodes && matchUtil) {
      return { value: utilsFunctions(inputNodeId, nodes) };
    }
  }
  return { value: inputNodeId }; // non-string literal
};

export function assert(condition: boolean, message: string, isWarn: boolean = false, cause?: unknown): asserts condition {
  if (!condition) {
    if (!isWarn) {
      if (cause) {
        throw new Error(message, { cause });
      }
      throw new Error(message);
    }
    GraphAILogger.warn("warn: " + message);
  }
}

export const isObject = <Values = unknown>(x: unknown): x is Record<string, Values> => {
  return x !== null && typeof x === "object";
};

// Stricter than isObject: rejects arrays, Map, Date, class instances, etc., that
// would otherwise pass `typeof === "object"` and confuse `Object.entries()`.
// Realm-sensitive (compares against the current realm's Object.prototype),
// which is fine for graph data sourced from JSON.parse or in-process construction.
export const isPlainObject = <Values = unknown>(x: unknown): x is Record<string, Values> => {
  if (!isObject(x) || Array.isArray(x)) return false;
  const proto = Object.getPrototypeOf(x);
  return proto === null || proto === Object.prototype;
};

export const isNull = (data: unknown) => {
  return data === null || data === undefined;
};

export const strIntentionalError = "Intentional Error for Debugging";

export const defaultAgentInfo = {
  name: "defaultAgentInfo",
  samples: [
    {
      inputs: [],
      params: {},
      result: {},
    },
  ],
  description: "",
  category: [],
  author: "",
  repository: "",
  license: "",
};

export const agentInfoWrapper = (agent: AgentFunction<any, any, any, any>): AgentFunctionInfo => {
  return {
    agent,
    mock: agent,
    ...defaultAgentInfo,
  };
};

const MAX_DEBUG_RESULT_KEYS = 1000;

const collectResultKeys = (value: unknown, path: string, keys: string[], ancestors: Set<object>): void => {
  if (keys.length >= MAX_DEBUG_RESULT_KEYS) {
    return;
  }
  keys.push(path);
  if (keys.length >= MAX_DEBUG_RESULT_KEYS || value === null || typeof value !== "object" || ancestors.has(value)) {
    return;
  }
  if (Array.isArray(value)) {
    ancestors.add(value);
    for (let index = 0; index < value.length && keys.length < MAX_DEBUG_RESULT_KEYS; index += 1) {
      const childPath = `${path}.$${index}`;
      const descriptor = Object.getOwnPropertyDescriptor(value, index);
      if (descriptor && "value" in descriptor) {
        collectResultKeys(descriptor.value, childPath, keys, ancestors);
      } else {
        keys.push(childPath);
      }
    }
    ancestors.delete(value);
    return;
  }
  if (isPlainObject(value)) {
    ancestors.add(value);
    for (const key of Object.keys(value)) {
      if (keys.length >= MAX_DEBUG_RESULT_KEYS) {
        break;
      }
      const childPath = `${path}.${key}`;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (descriptor && "value" in descriptor) {
        collectResultKeys(descriptor.value, childPath, keys, ancestors);
      } else {
        keys.push(childPath);
      }
    }
    ancestors.delete(value);
  }
};

export const debugResultKey = (agentId: string, result: any): string[] => {
  const keys: string[] = [];
  collectResultKeys(result, ":" + agentId, keys, new Set<object>());
  return keys;
};

export const isLogicallyTrue = (value: any) => {
  // Notice that empty aray is not true under GraphAI
  if (Array.isArray(value) ? value.length === 0 : !value) {
    return false;
  }
  return true;
};

export const defaultTestContext = {
  debugInfo: {
    nodeId: "test",
    retry: 0,
    verbose: true,
    state: NodeState.Executing,
    subGraphs: new Map(),
  },
  params: {},
  filterParams: {},
  agents: {},
  log: [],
};

export const isNamedInputs = <Values = unknown>(namedInputs: unknown): namedInputs is Record<string, Values> => {
  return isObject(namedInputs) && !Array.isArray(namedInputs) && Object.keys(namedInputs || {}).length > 0;
};

export const isComputedNodeData = (node: NodeData): node is ComputedNodeData => {
  return "agent" in node;
};

export const isStaticNodeData = (node: NodeData): node is StaticNodeData => {
  return !("agent" in node);
};

export const loopCounterKey: string = "__loopIndex";
