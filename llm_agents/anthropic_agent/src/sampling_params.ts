// The Messages API rejects temperature on newer models even at its default value, so it is sent only when the caller sets it.
export const samplingParams = (temperature?: number): { temperature?: number } => (temperature === undefined ? {} : { temperature });
