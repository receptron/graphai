# Plan: anthropic_agent sends temperature only when the caller sets it (#1359)

## Problem
`anthropicAgent` always sends `temperature` (`temperature ?? 0.7`). The Messages API rejects it on newer models even at the default value — `claude-sonnet-5-5` returns 400 "`temperature` is deprecated for this model." — and API version `2026-10-21` (sent by `@anthropic-ai/sdk` 1.x) removes `temperature` / `top_p` / `top_k` for every model. So the agent cannot use the current models, and the SDK cannot be upgraded.

## Change
- `src/sampling_params.ts`: pure `samplingParams(temperature)` → `{}` when unset, `{ temperature }` when set (including 0).
- `src/anthropic_agent.ts`: spread `samplingParams(temperature)` into the request instead of defaulting to 0.7.

## Behaviour change
Callers that set no temperature now get the API's default instead of 0.7. Callers that set one still send it (and newer models will still reject it — that is the caller's explicit choice).

## Tests
`tests/test_sampling_params.ts`: the pure function both ways, and the request body through a stubbed `fetch` (absent when unset, present when set). Restoring `temperature ?? 0.7` makes the "omits" test fail.

## Out of scope
- Upgrading `@anthropic-ai/sdk` to 1.x (separate change once this is released).
