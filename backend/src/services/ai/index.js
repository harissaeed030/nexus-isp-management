import { createOllamaProvider } from "./ollama-provider.js";

export function createAiProvider(config = {}, dependencies = {}) {
  const provider = config.provider || "disabled";
  if (provider === "ollama") {
    return createOllamaProvider({
      baseUrl: config.baseUrl,
      apiKey: config.apiKey,
      model: config.model,
      embeddingModel: config.embeddingModel,
      production: config.production,
      ...dependencies
    });
  }
  if (provider === "disabled") return null;
  throw new Error(`Unsupported NEXUS AI provider: ${provider}`);
}
