"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.samplingParams = void 0;
// The Messages API rejects temperature on newer models even at its default value, so it is sent only when the caller sets it.
const samplingParams = (temperature) => (temperature === undefined ? {} : { temperature });
exports.samplingParams = samplingParams;
