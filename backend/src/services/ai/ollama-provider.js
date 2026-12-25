const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 3_000;

function validateBaseUrl(value, production) {
  let url;
  try { url = new URL(value); } catch { throw new Error("NEXUS_AI_BASE_URL must be a valid URL."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("NEXUS_AI_BASE_URL must be an HTTP(S) URL without credentials, query or fragment.");
  }
  const loopback = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (production && url.protocol !== "https:" && !loopback) {
    throw new Error("NEXUS_AI_BASE_URL must use HTTPS in production unless it points to loopback.");
  }
  return url.toString().replace(/\/$/, "");
}

export function createOllamaProvider({
  baseUrl = "http://127.0.0.1:11434",
  apiKey = "",
  model = "gemma3:4b",
  embeddingModel = "all-minilm",
  production = false,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS
} = {}) {
  const base = validateBaseUrl(baseUrl, production);
  if (!model || typeof model !== "string" || model.length > 120) throw new Error("A valid NEXUS_AI_MODEL is required.");
  if (!embeddingModel || typeof embeddingModel !== "string" || embeddingModel.length > 120) throw new Error("A valid NEXUS_AI_EMBEDDING_MODEL is required.");

  async function post(path, payload) {
    const headers = { "content-type": "application/json" };
    if (apiKey) headers.authorization = `Bearer ${apiKey}`;
    let response;
    try {
      response = await fetchImpl(`${base}${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs)
      });
    } catch (error) {
      const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
      throw new Error(timeout ? "AI provider request timed out." : "AI provider is unavailable.");
    }
    if (!response.ok) throw new Error(response.status === 429 ? "AI provider rate limit reached." : "AI provider request failed.");
    try { return await response.json(); } catch { throw new Error("AI provider returned invalid JSON."); }
  }

  return Object.freeze({
    name: "ollama",
    model,
    async chat(messages, { system } = {}) {
      if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) {
        throw new Error("Send between 1 and 12 messages.");
      }
      const normalized = [];
      let total = 0;
      let previous = "assistant";
      for (const item of messages) {
        if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") {
          throw new Error("Invalid AI message.");
        }
        const content = item.content.trim();
        total += content.length;
        if (!content || content.length > MAX_MESSAGE_CHARS || item.role === previous) {
          throw new Error("Messages must alternate roles and stay within 3,000 characters each.");
        }
        previous = item.role;
        normalized.push({ role: item.role, content });
      }
      if (previous !== "user" || total > 10_000) throw new Error("The latest message must be from the user; history is limited to 10,000 characters.");
      const payload = { model, messages: [...(system ? [{ role: "system", content: String(system).slice(0, 8_000) }] : []), ...normalized], stream: false };
      const data = await post("/api/chat", payload);
      const answer = data?.message?.content;
      if (typeof answer !== "string" || !answer.trim()) throw new Error("AI provider returned an empty answer.");
      return { answer: answer.trim(), model: data.model || model, provider: "ollama" };
    },
    async embed(input) {
      const texts = Array.isArray(input) ? input : [input];
      if (!texts.length || texts.length > 32 || texts.some(value => typeof value !== "string" || !value.trim() || value.length > 8_000)) {
        throw new Error("Embedding input must contain 1 to 32 non-empty strings of at most 8,000 characters.");
      }
      const data = await post("/api/embed", { model: embeddingModel, input: texts });
      if (!Array.isArray(data?.embeddings) || data.embeddings.length !== texts.length ||
          data.embeddings.some(vector => !Array.isArray(vector) || !vector.length || vector.some(n => !Number.isFinite(n)))) {
        throw new Error("AI provider returned invalid embeddings.");
      }
      return data.embeddings;
    }
  });
}
