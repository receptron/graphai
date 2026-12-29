"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.convOpenAIToolsToAnthropicToolMessage = exports.anthoropicTool2OpenAITool = exports.openAIToolCall2AnthropicToolCall = exports.anthoropicToolCall2OpenAIToolCall = void 0;
const anthoropicToolCall2OpenAIToolCall = (toolCall) => {
    const { id, name, input } = toolCall;
    return {
        id,
        type: "function",
        function: {
            name,
            arguments: (() => {
                try {
                    return JSON.stringify(input ?? {});
                }
                catch (__e) {
                    return "{}";
                }
            })(),
        },
    };
};
exports.anthoropicToolCall2OpenAIToolCall = anthoropicToolCall2OpenAIToolCall;
const openAIToolCall2AnthropicToolCall = (tool) => {
    const { id, function: func } = tool;
    const { name, arguments: args } = func ?? {};
    return {
        type: "tool_use",
        id,
        name,
        input: (() => {
            try {
                return JSON.parse(args ?? "{}");
            }
            catch (__e) {
                return {};
            }
        })(),
    };
};
exports.openAIToolCall2AnthropicToolCall = openAIToolCall2AnthropicToolCall;
const anthoropicTool2OpenAITool = (response) => {
    const contentText = response.content
        .filter((c) => c.type === "text")
        .map((b) => b.text ?? "")
        .join(" ");
    const tool_calls = response.content.filter((c) => c.type === "tool_use").map(exports.anthoropicToolCall2OpenAIToolCall);
    if (tool_calls.length > 0) {
        return {
            role: response.role,
            content: contentText,
            tool_calls,
        };
    }
    return { role: response.role, content: contentText };
};
exports.anthoropicTool2OpenAITool = anthoropicTool2OpenAITool;
const convOpenAIToolsToAnthropicToolMessage = (messages) => {
    return messages.reduce((tmp, message) => {
        if (message.role === "assistant" && message.tool_calls) {
            const content = [
                {
                    type: "text",
                    text: message.content || "run tools",
                },
            ];
            message.tool_calls.map(exports.openAIToolCall2AnthropicToolCall).forEach((data) => {
                content.push(data);
            });
            tmp.push({
                role: "assistant",
                content,
            });
        }
        else if (message.role === "tool") {
            const last = tmp[tmp.length - 1];
            if (last?.role === "user" && last?.content?.[0]?.type === "tool_result") {
                tmp[tmp.length - 1].content.push({
                    type: "tool_result",
                    tool_use_id: message.tool_call_id,
                    content: message.content,
                });
            }
            else {
                tmp.push({
                    role: "user",
                    content: [
                        {
                            type: "tool_result",
                            tool_use_id: message.tool_call_id,
                            content: message.content,
                        },
                    ],
                });
            }
        }
        else {
            tmp.push(message);
        }
        return tmp;
    }, []);
};
exports.convOpenAIToolsToAnthropicToolMessage = convOpenAIToolsToAnthropicToolMessage;
