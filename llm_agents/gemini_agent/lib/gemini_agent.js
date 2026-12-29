"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.geminiAgent = void 0;
const graphai_1 = require("graphai");
const genai_1 = require("@google/genai");
const llm_utils_1 = require("@graphai/llm_utils");
const convertOpenAIChatCompletion = (response, concatenatedText, functionCalls, messages, llmMetaData) => {
    const text = concatenatedText === "" ? response.text : concatenatedText;
    const message = { role: "assistant", content: text };
    // [":llm.choices.$0.message.tool_calls.$0.function.arguments"],
    const calls = functionCalls.length > 0 ? functionCalls : response.functionCalls;
    if (calls) {
        message.tool_calls = calls.map((call) => {
            return { function: { name: call.name, arguments: JSON.stringify(call.args) } };
        });
    }
    const tool_calls = calls
        ? calls.map((call) => {
            return {
                id: "dummy",
                name: call.name ?? "",
                arguments: call.args ?? {},
            };
        })
        : [];
    const tool = tool_calls && tool_calls[0] ? tool_calls[0] : undefined;
    messages.push(message);
    const usageMetadata = response.usageMetadata;
    const extraUsage = usageMetadata
        ? {
            prompt_tokens: usageMetadata.promptTokenCount ?? usageMetadata.prompt_tokens,
            completion_tokens: usageMetadata.candidatesTokenCount ?? usageMetadata.completionTokenCount ?? usageMetadata.completion_tokens,
            total_tokens: usageMetadata.totalTokenCount ?? usageMetadata.total_tokens,
        }
        : {};
    return {
        ...response,
        choices: [{ message }],
        text,
        tool,
        tool_calls,
        message,
        messages,
        metadata: (0, llm_utils_1.convertMeta)(llmMetaData),
        usage: usageMetadata ? { ...usageMetadata, ...extraUsage } : undefined,
    };
};
const geminiAgent = async ({ params, namedInputs, config, filterParams }) => {
    const { system, temperature, tools, max_tokens, prompt, messages, response_format, tool_choice, model } = {
        ...(config || {}),
        ...params,
        ...namedInputs,
    };
    const { apiKey, stream, dataStream } = {
        ...(config || {}),
        ...params,
    };
    const llmMetaData = (0, llm_utils_1.initLLMMetaData)();
    const userPrompt = (0, llm_utils_1.getMergeValue)(namedInputs, params, "mergeablePrompts", prompt);
    const systemPrompt = (0, llm_utils_1.getMergeValue)(namedInputs, params, "mergeableSystem", system);
    const messagesCopy = (0, llm_utils_1.getMessages)(systemPrompt, messages);
    if (userPrompt) {
        messagesCopy.push({
            role: "user",
            content: userPrompt,
        });
    }
    const lastMessage = messagesCopy.pop();
    if (!lastMessage) {
        return [];
    }
    const key = apiKey ?? (typeof process !== "undefined" && typeof process.env !== "undefined" ? process.env["GOOGLE_GENAI_API_KEY"] : null);
    (0, graphai_1.assert)(!!key, "GOOGLE_GENAI_API_KEY is missing in the environment.");
    const ai = new genai_1.GoogleGenAI({ apiKey: key });
    const safetySettings = [
        {
            category: genai_1.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
            threshold: genai_1.HarmBlockThreshold.BLOCK_ONLY_HIGH,
        },
    ];
    const generationConfig = {
        maxOutputTokens: max_tokens,
        safetySettings: safetySettings,
        temperature: temperature,
        // topP: 0.1,
        // topK: 16,
    };
    if (tools) {
        const functions = tools.map((tool) => {
            return tool.function;
        });
        generationConfig.tools = [{ functionDeclarations: functions }];
    }
    // https://ai.google.dev/gemini-api/docs/function-calling?example=meeting#function_calling_modes
    if (tool_choice) {
        let mode;
        switch (tool_choice) {
            case "auto":
                mode = genai_1.FunctionCallingConfigMode.AUTO;
                break;
            case "any":
                mode = genai_1.FunctionCallingConfigMode.ANY;
                break;
            case "none":
                mode = genai_1.FunctionCallingConfigMode.NONE;
                break;
            case "validated":
                mode = genai_1.FunctionCallingConfigMode.VALIDATED;
                break;
            default:
                mode = genai_1.FunctionCallingConfigMode.MODE_UNSPECIFIED;
                break;
        }
        if (mode == genai_1.FunctionCallingConfigMode.MODE_UNSPECIFIED) {
            graphai_1.GraphAILogger.warn("tool_choice should be `auto (default)`, `any`, `none` or `validated (preview)`");
        }
        else {
            const functionCallingConfig = {
                mode: mode,
            };
            if (mode === genai_1.FunctionCallingConfigMode.ANY || mode === genai_1.FunctionCallingConfigMode.VALIDATED) {
                functionCallingConfig.allowedFunctionNames = tools?.map((tool) => {
                    return tool.function.name;
                });
            }
            generationConfig.toolConfig = {
                functionCallingConfig: functionCallingConfig,
            };
        }
    }
    // response_format should be OpenAPI 3.0 schema (https://spec.openapis.org/oas/v3.0.3#schema) or JSON Schema (https://json-schema.org/)
    if (response_format) {
        if (response_format.type === "schema") {
            generationConfig.responseMimeType = "application/json";
            generationConfig.responseSchema = response_format.json_schema.schema;
        }
        else if (response_format.type === "json_schema") {
            generationConfig.responseMimeType = "application/json";
            generationConfig.responseJsonSchema = response_format.json_schema.schema;
        }
        else {
            graphai_1.GraphAILogger.warn("response_format.type should be `schema` or `json_schema`");
        }
        if (response_format.json_schema.strict !== undefined) {
            graphai_1.GraphAILogger.warn("Gemini does not support 'strict' option, ignoring...");
        }
    }
    const chat = ai.chats.create({
        model: model || "gemini-2.5-flash",
        config: generationConfig,
        history: messagesCopy.map((message) => {
            const role = message.role === "assistant" ? "model" : message.role;
            if (role === "system") {
                // Gemini does not have the concept of system message
                return { role: "user", parts: [{ text: "System Message: " + message.content }] };
            }
            return { role, parts: [{ text: message.content }] };
        }),
    });
    messagesCopy.push(lastMessage);
    if (stream || dataStream) {
        if (dataStream && filterParams && filterParams.streamTokenCallback) {
            filterParams.streamTokenCallback({
                type: "response.created",
                response: {},
            });
        }
        const result = await chat.sendMessageStream({ message: lastMessage.content });
        let finalResponse;
        const functionCalls = [];
        let concatenatedText = "";
        for await (const chunk of result) {
            (0, llm_utils_1.llmMetaDataFirstTokenTime)(llmMetaData);
            if (chunk.functionCalls) {
                functionCalls.push(...chunk.functionCalls);
            }
            const chunkText = chunk.text;
            finalResponse = chunk;
            concatenatedText += chunkText ?? "";
            if (filterParams && filterParams.streamTokenCallback && chunkText) {
                if (dataStream) {
                    filterParams.streamTokenCallback({
                        type: "response.in_progress",
                        response: {
                            output: [
                                {
                                    type: "text",
                                    text: chunkText,
                                },
                            ],
                        },
                    });
                }
                else {
                    filterParams.streamTokenCallback(chunkText);
                }
            }
        }
        if (!finalResponse) {
            return [];
        }
        if (dataStream && filterParams && filterParams.streamTokenCallback) {
            filterParams.streamTokenCallback({
                type: "response.completed",
                response: {},
            });
        }
        (0, llm_utils_1.llmMetaDataEndTime)(llmMetaData);
        return convertOpenAIChatCompletion(finalResponse, concatenatedText, functionCalls, messagesCopy, llmMetaData);
    }
    const response = await chat.sendMessage({
        message: lastMessage.content,
    });
    (0, llm_utils_1.llmMetaDataEndTime)(llmMetaData);
    return convertOpenAIChatCompletion(response, "", [], messagesCopy, llmMetaData);
};
exports.geminiAgent = geminiAgent;
const geminiAgentInfo = {
    name: "geminiAgent",
    agent: exports.geminiAgent,
    mock: exports.geminiAgent,
    inputs: {
        type: "object",
        properties: {
            model: { type: "string" },
            system: { type: "string" },
            tools: { type: "object" },
            tool_choice: { type: "string" },
            max_tokens: { type: "number" },
            temperature: { type: "number" },
            prompt: {
                type: "string",
                description: "query string",
            },
            messages: {
                anyOf: [{ type: "string" }, { type: "integer" }, { type: "object" }, { type: "array" }],
                description: "chat messages",
            },
        },
    },
    output: {
        type: "object",
    },
    samples: [],
    description: "Gemini Agent",
    category: ["llm"],
    author: "Receptron team",
    repository: "https://github.com/receptron/graphai",
    source: "https://github.com/receptron/graphai/blob/main/llm_agents/gemini_agent/src/gemini_agent.ts",
    package: "@graphai/gemini_agent",
    license: "MIT",
    stream: true,
    npms: ["@google/genai"],
    environmentVariables: ["GOOGLE_GENAI_API_KEY"],
};
exports.default = geminiAgentInfo;
