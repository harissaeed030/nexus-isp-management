const SOURCES = Object.freeze([
  Object.freeze({
    id: "api-mega-list",
    name: "API Mega List",
    url: "https://github.com/cporter202/API-mega-list",
    licenseStatus: "not-verified",
    categories: [
      ["00-featured-apis", "Featured"],
      ["agents-apis-623", "Agents"],
      ["ai-apis-1555", "AI"],
      ["automation-apis-5653", "Automation"],
      ["business-apis-514", "Business"],
      ["developer-tools-apis-4065", "Developer tools"],
      ["ecommerce-apis-2245", "E-commerce"],
      ["education-apis-46", "Education"],
      ["for-creators-apis-16", "Creator tools"],
      ["games-apis-6", "Games"],
      ["integrations-apis-841", "Integrations"],
      ["jobs-apis-1149", "Jobs"],
      ["lead-generation-apis-4431", "Lead generation"],
      ["marketing-apis-290", "Marketing"],
      ["mcp-servers-apis-289", "MCP servers"],
      ["news-apis-537", "News"],
      ["open-source-apis-84", "Open source"],
      ["other-apis-1944", "Other"],
      ["real-estate-apis-1089", "Real estate"],
      ["seo-tools-apis-903", "SEO tools"],
      ["social-media-apis-2786", "Social media"],
      ["sports-apis-21", "Sports"],
      ["travel-apis-493", "Travel"],
      ["videos-apis-705", "Video"]
    ]
  }),
  Object.freeze({
    id: "scraping-apis-for-devs",
    name: "Scraping APIs for Developers",
    url: "https://github.com/cporter202/scraping-apis-for-devs",
    licenseStatus: "not-provided",
    categories: [
      ["agents-apis-250", "Agents"],
      ["ai-apis-173", "AI"],
      ["automation-apis-218", "Automation"],
      ["developer-tools-apis-172", "Developer tools"],
      ["ecommerce-apis-147", "E-commerce"],
      ["integrations-apis-191", "Integrations"],
      ["jobs-apis-167", "Jobs"],
      ["lead-generation-apis-80", "Lead generation"],
      ["mcp-servers-apis-28", "MCP servers"],
      ["news-apis-198", "News"],
      ["open-source-apis-216", "Open source (unverified)"],
      ["other-apis-133", "Other"],
      ["real-estate-apis-130", "Real estate"],
      ["seo-tools-apis-159", "SEO tools"],
      ["social-media-apis-73", "Social media"],
      ["travel-apis-139", "Travel"],
      ["videos-apis-148", "Videos"]
    ]
  })
]);

const CATEGORIES = Object.freeze(SOURCES.flatMap(source =>
  source.categories.map(([id, label]) => Object.freeze({
    id,
    label,
    source: source.name,
    sourceId: source.id,
    url: source.url + "/tree/main/" + id
  }))
));

export function listApiCatalog({ query = "" } = {}) {
  const normalized = typeof query === "string" ? query.trim().toLowerCase() : "";
  const categories = normalized
    ? CATEGORIES.filter(item =>
        item.label.toLowerCase().includes(normalized) ||
        item.id.includes(normalized) ||
        item.source.toLowerCase().includes(normalized)
      )
    : [...CATEGORIES];

  return {
    source: "API directories",
    sourceUrl: SOURCES[0].url,
    catalogOnly: true,
    providerExecutionEnabled: false,
    pricingStatus: "unverified",
    licenseStatus: "not-verified",
    count: categories.length,
    categories,
    sources: SOURCES.map(source => ({
      id: source.id,
      name: source.name,
      url: source.url,
      licenseStatus: source.licenseStatus,
      categoryCount: source.categories.length
    })),
    policy: "Discovery links only. Directory inclusion does not establish that a provider is free, operational, secure, or licensed for commercial use. Verify provider pricing, terms, authentication, data handling, rate limits and legal basis before implementation. No provider APIs, scraping jobs or paid Actors are executed by this catalog."
  };
}
