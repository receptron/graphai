"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.openAIMockAgent = exports.openAIFetchAgent = void 0;
const graphai_1 = require("graphai");
const llm_utils_1 = require("@graphai/llm_utils");
const convertOpenAIChatCompletion = (response, messages) => {
    const message = response?.choices[0] && response?.choices[0].message ? response?.choices[0].message : null;
    const text = message && message.content ? message.content : null;
    const functionResponse = message?.tool_calls && message?.tool_calls[0] ? message?.tool_calls[0] : null;
    // const functionId = message?.tool_calls && message?.tool_calls[0] ? message?.tool_calls[0]?.id : null;
    const tool = functionResponse
        ? {
            id: functionResponse.id,
            name: functionResponse.type === "function" ? functionResponse?.function?.name : "",
            arguments: (() => {
                try {
                    return JSON.parse(functionResponse.type === "function" ? functionResponse?.function?.arguments : "{}");
                }
                catch (__e) {
                    return undefined;
                }
            })(),
        }
        : undefined;
    if (message) {
        messages.push(message);
    }
    return {
        ...response,
        text,
        tool,
        message,
        messages,
    };
};
const openAIFetchAgent = async ({ filterParams, params, namedInputs, config, }) => {
    const { verbose, system, images, temperature, tools, tool_choice, max_tokens, max_completion_tokens, prompt, messages, response_format, model } = {
        ...(config || {}),
        ...params,
        ...namedInputs,
    };
    const { apiKey, stream, baseURL } = {
        ...(config || {}),
        ...params,
    };
    const userPrompt = (0, llm_utils_1.getMergeValue)(namedInputs, params, "mergeablePrompts", prompt);
    const systemPrompt = (0, llm_utils_1.getMergeValue)(namedInputs, params, "mergeableSystem", system);
    const messagesCopy = (0, llm_utils_1.getMessages)(systemPrompt, messages);
    if (!apiKey) {
        throw new Error("OPENAI_API_KEY key is not set in params. params: {apiKey: 'sk-xxx'}");
    }
    if (userPrompt) {
        messagesCopy.push({
            role: "user",
            content: userPrompt,
        });
    }
    if (images) {
        const image_url = model === "gpt-4-vision-preview"
            ? images[0]
            : {
                url: images[0],
                detail: "high",
            };
        messagesCopy.push({
            role: "user",
            content: [
                {
                    type: "image_url",
                    image_url,
                },
            ],
        });
    }
    if (verbose) {
        console.log(messagesCopy);
    }
    const chatParams = {
        model: model || "gpt-4o",
        messages: messagesCopy,
        tools,
        tool_choice,
        max_completion_tokens: max_completion_tokens ?? max_tokens,
        temperature: temperature ?? 0.7,
        stream: !!stream,
        response_format,
    };
    const urlPrefix = baseURL ?? "https://api.openai.com/v1";
    const response = await fetch(urlPrefix + "/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(chatParams),
    });
    if (!stream) {
        if (response.status === 200) {
            const result = await response.json();
            return convertOpenAIChatCompletion(result, messagesCopy);
        }
        throw new Error("OPENAI API Error");
    }
    // streaming
    const reader = response.body?.getReader();
    if (response.status !== 200 || !reader) {
        throw new Error("Request failed");
    }
    const decoder = new TextDecoder("utf-8");
    const buffer = [];
    let text_buffer = "";
    // One SSE line. Returns false once the [DONE] sentinel is seen.
    const handleLine = (rawLine) => {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) {
            // blank separators and ": ping" comments
            return true;
        }
        const json_text = line.replace(/^data:\s*/, "");
        if (json_text === "[DONE]") {
            return false;
        }
        let data;
        try {
            data = JSON.parse(json_text);
        }
        catch (__error) {
            // non-JSON keep-alive payloads carry no tokens
            return true;
        }
        // Providers report mid-stream failures as an "error" payload inside a 200 response
        if (data?.error) {
            throw new Error(`OPENAI API Error: ${data.error.message ?? JSON.stringify(data.error)}`);
        }
        // choices is empty for prompt-filter and usage-only chunks
        const token = data?.choices?.[0]?.delta?.content;
        if (token) {
            buffer.push(token);
            if (filterParams && filterParams.streamTokenCallback) {
                filterParams.streamTokenCallback(token);
            }
        }
        return true;
    };
    let finished = false;
    try {
        while (!finished) {
            const { done, value } = await reader.read();
            text_buffer += decoder.decode(value, { stream: !done });
            // an event can be split across reads: keep the unterminated tail for the next read
            const lines = text_buffer.split("\n");
            text_buffer = done ? "" : (lines.pop() ?? "");
            for (const line of lines) {
                if (!handleLine(line)) {
                    finished = true;
                    break;
                }
            }
            finished = finished || done;
        }
    }
    finally {
        // also frees the connection when [DONE] or an error payload ends the loop early
        await reader.cancel().catch(() => undefined);
    }
    return convertOpenAIChatCompletion({
        choices: [
            {
                message: {
                    role: "assistant",
                    content: buffer.join(""),
                    refusal: "",
                },
            },
        ],
    }, messagesCopy);
};
exports.openAIFetchAgent = openAIFetchAgent;
const input_sample = "this is response result";
const result_sample = {
    object: "chat.completion",
    id: "chatcmpl-9N7HxXYbwjmdbdiQE94MHoVluQhyt",
    choices: [
        {
            message: {
                role: "assistant",
                content: input_sample,
            },
            finish_reason: "stop",
            index: 0,
            logprobs: null,
        },
    ],
    created: 1715296589,
    model: "gpt-3.5-turbo-0125",
};
const openAIMockAgent = async ({ filterParams }) => {
    for await (const token of input_sample.split("")) {
        if (filterParams && filterParams.streamTokenCallback && token) {
            await (0, graphai_1.sleep)(100);
            filterParams.streamTokenCallback(token);
        }
    }
    return result_sample;
};
exports.openAIMockAgent = openAIMockAgent;
const openAIFetchAgentInfo = {
    name: "openAIFetchAgent",
    agent: exports.openAIFetchAgent,
    mock: exports.openAIMockAgent,
    inputs: {
        type: "object",
        properties: {
            model: { type: "string" },
            system: { type: "string" },
            tools: { type: "object" },
            tool_choice: {
                anyOf: [{ type: "array" }, { type: "object" }],
            },
            max_completion_tokens: { type: "number" },
            verbose: { type: "boolean" },
            temperature: { type: "number" },
            prompt: {
                type: "string",
                description: "query string",
            },
            messages: {
                anyOf: [{ type: "string" }, { type: "object" }, { type: "array" }],
                description: "chat messages",
            },
        },
    },
    output: {
        type: "object",
        properties: {
            id: {
                type: "string",
            },
            object: {
                type: "string",
            },
            created: {
                type: "integer",
            },
            model: {
                type: "string",
            },
            choices: {
                type: "array",
                items: [
                    {
                        type: "object",
                        properties: {
                            index: {
                                type: "integer",
                            },
                            message: {
                                type: "array",
                                items: [
                                    {
                                        type: "object",
                                        properties: {
                                            content: {
                                                type: "string",
                                            },
                                            role: {
                                                type: "string",
                                            },
                                        },
                                        required: ["content", "role"],
                                    },
                                ],
                            },
                        },
                        required: ["index", "message", "logprobs", "finish_reason"],
                    },
                ],
            },
            usage: {
                type: "object",
                properties: {
                    prompt_tokens: {
                        type: "integer",
                    },
                    completion_tokens: {
                        type: "integer",
                    },
                    total_tokens: {
                        type: "integer",
                    },
                },
                required: ["prompt_tokens", "completion_tokens", "total_tokens"],
            },
            text: {
                type: "string",
            },
            tool: {
                arguments: {
                    type: "object",
                },
                name: {
                    type: "string",
                },
            },
            message: {
                type: "object",
                properties: {
                    content: {
                        type: "string",
                    },
                    role: {
                        type: "string",
                    },
                },
                required: ["content", "role"],
            },
        },
        required: ["id", "object", "created", "model", "choices", "usage"],
    },
    params: {
        type: "object",
        properties: {
            model: { type: "string" },
            system: { type: "string" },
            tools: { type: "object" },
            tool_choice: { anyOf: [{ type: "array" }, { type: "object" }] },
            max_completion_tokens: { type: "number" },
            verbose: { type: "boolean" },
            temperature: { type: "number" },
            baseURL: { type: "string" },
            apiKey: { anyOf: [{ type: "string" }, { type: "object" }] },
            stream: { type: "boolean" },
            prompt: { type: "string", description: "query string" },
            messages: { anyOf: [{ type: "string" }, { type: "object" }, { type: "array" }], description: "chat messages" },
        },
    },
    outputFormat: {
        llmResponse: {
            key: "choices.$0.message.content",
            type: "string",
        },
    },
    samples: [
        {
            inputs: { prompt: input_sample },
            params: {},
            result: result_sample,
        },
    ],
    description: "OpenAI Fetch Agent",
    category: ["llm"],
    author: "Receptron team",
    repository: "https://github.com/receptron/graphai",
    source: "https://github.com/receptron/graphai/blob/main/llm_agents/openai_fetch_agent/src/openai_fetch_agent.ts",
    package: "@graphai/openai_fetch_agent",
    license: "MIT",
    stream: true,
    npms: ["openai"],
};
exports.default = openAIFetchAgentInfo;
