"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.openAIImageAgent = void 0;
const openai_1 = __importDefault(require("openai"));
const llm_utils_1 = require("@graphai/llm_utils");
const openAIImageAgent = async ({ params, namedInputs, config, }) => {
    const { system, prompt, model } = {
        ...(config || {}),
        ...params,
        ...namedInputs,
    };
    const { apiKey, baseURL, forWeb } = {
        ...(config || {}),
        ...params,
    };
    const userPrompt = (0, llm_utils_1.getMergeValue)(namedInputs, params, "mergeablePrompts", prompt);
    const systemPrompt = (0, llm_utils_1.getMergeValue)(namedInputs, params, "mergeableSystem", system);
    const openai = new openai_1.default({ apiKey, baseURL, dangerouslyAllowBrowser: !!forWeb });
    const chatParams = {
        model: model || "dall-e-3",
        prompt: [systemPrompt, userPrompt].filter((a) => a).join("\n"),
        n: 1,
        response_format: "url",
        // size
        // style
    };
    // https://github.com/openai/openai-node/blob/master/src/resources/images.ts
    const response = await openai.images.generate(chatParams);
    // image_url = response.data[0].url
    // console.log(response.data);
    return response;
};
exports.openAIImageAgent = openAIImageAgent;
const openAIImageAgentInfo = {
    name: "openAIImageAgent",
    agent: exports.openAIImageAgent,
    mock: exports.openAIImageAgent,
    inputs: {},
    output: {},
    params: {},
    outputFormat: {},
    samples: [],
    description: "OpenAI Image Agent",
    category: ["llm"],
    author: "Receptron team",
    repository: "https://github.com/receptron/graphai",
    source: "https://github.com/receptron/graphai/blob/main/llm_agents/openai_agent/src/openai_image_agent.ts",
    package: "@graphai/openai_agent",
    license: "MIT",
    stream: false,
    npms: ["openai"],
    environmentVariables: ["OPENAI_API_KEY"],
};
exports.default = openAIImageAgentInfo;
