"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.embeddingsOf = void 0;
const graphai_1 = require("graphai");
const isVector = (value) => Array.isArray(value) && value.every((element) => typeof element === "number");
const isVectors = (value) => Array.isArray(value) && value.every(isVector);
const isEmbeddingEntry = (value) => (0, graphai_1.isObject)(value) && isVector(value.embedding);
const isEmbeddingEntries = (value) => Array.isArray(value) && value.every(isEmbeddingEntry);
const isOpenAIEmbeddingResponse = (body) => (0, graphai_1.isObject)(body) && isEmbeddingEntries(body.data);
const isOllamaEmbeddingResponse = (body) => (0, graphai_1.isObject)(body) && isVectors(body.embeddings);
const shapeOf = (body) => {
    if (body === null)
        return "null";
    if (!(0, graphai_1.isObject)(body))
        return typeof body;
    if (Array.isArray(body))
        return `an array of length ${body.length}`;
    const keys = Object.keys(body);
    if (keys.length > 0)
        return `keys ${keys.join(", ")}`;
    const tag = Object.prototype.toString.call(body);
    return tag === "[object Object]" ? "an object with no keys" : tag;
};
const embeddingsOf = (body) => {
    if (isOpenAIEmbeddingResponse(body)) {
        return body.data.map((entry) => entry.embedding);
    }
    if (isOllamaEmbeddingResponse(body)) {
        return body.embeddings;
    }
    throw new Error(`stringEmbeddingsAgent: unexpected embeddings response: ${shapeOf(body)}`);
};
exports.embeddingsOf = embeddingsOf;
