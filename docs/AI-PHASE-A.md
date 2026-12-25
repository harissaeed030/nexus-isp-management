# NEXUS AI Edition — Phase A Foundation

## Scope

Phase A adds a server-side provider boundary and a tested Ollama adapter. It does not yet connect AI to customer, billing, router, OLT, ONU or ACS records. It does not enable autonomous actions, persistent chat history, retrieval, or voice features.

## Cloud deployment decision

The selected development environment is cloud-hosted and its RAM is unknown. Do not assume that a local Ollama process exists in the API container. Configure `NEXUS_AI_BASE_URL` to a separately hosted Ollama endpoint reachable from the backend over HTTPS. Keep `NEXUS_AI_API_KEY` in the deployment secret store; never place it in browser code or commit it. If no reachable inference endpoint is provisioned, leave `NEXUS_AI_PROVIDER=disabled`.

Ollama local API and cloud API have different authentication requirements. Local API defaults to loopback and normally does not require a key; direct Ollama cloud API uses a bearer API key. See the [Ollama API authentication guide](https://github.com/ollama/ollama/blob/main/docs/api/authentication.mdx) and [API reference](https://docs.ollama.com/api).

## Configuration

```dotenv
NEXUS_AI_PROVIDER=disabled
NEXUS_AI_BASE_URL=https://ollama.com
NEXUS_AI_API_KEY=
NEXUS_AI_MODEL=gemma4:31b
NEXUS_AI_EMBEDDING_MODEL=all-minilm
```

Use a model appropriate to the provisioned inference service. The example model is not a claim about available RAM or free hosted inference. Cloud inference may incur usage costs; this repository phase does not provision a paid endpoint.

## Provider contract

- `createAiProvider(config)` returns `null` when disabled, or an Ollama provider.
- `provider.chat(messages, { system })` accepts alternating user/assistant messages, bounded to 12 messages / 10,000 characters.
- `provider.embed(string | string[])` accepts 1–32 bounded text inputs.
- Requests are non-streaming and use bounded timeouts.
- Provider errors returned to callers are sanitized; upstream response bodies are not exposed.
- Production non-loopback endpoints must use HTTPS.

## Safety and rollout

- Provider credentials stay server-side.
- No AI tool execution or device/billing writes are present.
- Existing Gemini route is unchanged in this phase; wiring a new provider into the live route is a separately reviewed follow-up.
- Add tenant-scoped persistence and usage controls before saving conversations.
- Do not expose this adapter directly to browsers.
- Run `npm run verify` in the backend before opening a production rollout.

## Tests

Run `node --test scripts/ai-provider.test.js scripts/ai-routes.test.js` from `backend/`, then `npm run verify`.
