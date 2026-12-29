"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.arrayFindFirstExistsAgent = void 0;
const graphai_1 = require("graphai");
const agent_utils_1 = require("@graphai/agent_utils");
const arrayFindFirstExistsAgent = async ({ namedInputs }) => {
    (0, agent_utils_1.arrayValidate)("arrayFindFirstExistsAgent", namedInputs);
    return namedInputs.array.find((item) => !(0, graphai_1.isNull)(item));
};
exports.arrayFindFirstExistsAgent = arrayFindFirstExistsAgent;
const arrayFindFirstExistsAgentInfo = {
    name: "arrayFindFirstExistsAgent",
    agent: exports.arrayFindFirstExistsAgent,
    mock: exports.arrayFindFirstExistsAgent,
    inputs: {
        type: "object",
        properties: {
            array: {
                type: "array",
                description: "The array to be find",
            },
        },
        required: ["array"],
    },
    output: {
        type: "object",
    },
    params: {},
    samples: [
        {
            inputs: { array: [null, 2] },
            params: {},
            result: 2,
        },
        {
            inputs: { array: [undefined, null, 3] },
            params: {},
            result: 3,
        },
        {
            inputs: { array: [undefined, null, 0] },
            result: 0,
            params: {},
        },
    ],
    description: "Array Flat Agent",
    category: ["array"],
    author: "Receptron team",
    repository: "https://github.com/receptron/graphai",
    source: "https://github.com/receptron/graphai/blob/main/agents/vanilla_agents/src/array_agents/array_flat_agent.ts",
    package: "@graphai/vanilla",
    cacheType: "pureAgent",
    license: "MIT",
};
exports.default = arrayFindFirstExistsAgentInfo;
