import Anthropic from "@anthropic-ai/sdk";
export type Response = Anthropic.Message & {
    _request_id?: string | null | undefined;
};
export declare const anthoropicToolCall2OpenAIToolCall: (toolCall: Anthropic.Messages.ToolUseBlock) => {
    id: string;
    type: string;
    function: {
        name: string;
        arguments: string;
    };
};
export declare const openAIToolCall2AnthropicToolCall: (tool: {
    id: string;
    function: {
        name: string;
        arguments: string;
    };
}) => {
    type: string;
    id: string;
    name: string;
    input: any;
};
export declare const anthoropicTool2OpenAITool: (response: Response) => {
    role: "assistant";
    content: string;
    tool_calls: {
        id: string;
        type: string;
        function: {
            name: string;
            arguments: string;
        };
    }[];
} | {
    role: "assistant";
    content: string;
    tool_calls?: undefined;
};
export declare const convOpenAIToolsToAnthropicToolMessage: (messages: any[]) => any[];
