const SOURCE_URL = "https://github.com/cporter202/API-mega-list";
const CATEGORIES = Object.freeze([
  ["featured", "Featured"],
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
].map(([id, label]) => Object.freeze({
  id,
  label,
  url: SOURCE_URL + "/tree/main/" + id
})));

export function listApiCatalog({ query = "" } = {}) {
  const normalized = typeof query === "string" ? query.trim().toLowerCase() : "";
  const categories = normalized
    ? CATEGORIES.filter(item =>
        item.label.toLowerCase().includes(normalized) ||
        item.id.includes(normalized)
      )
    : [...CATEGORIES];

  return {
    source: "API Mega List",
    sourceUrl: SOURCE_URL,
    catalogOnly: true,
    pricingStatus: "unverified",
    count: categories.length,
    categories,
    policy: "Directory entries are discovery links only. Verify provider pricing, terms, authentication, data handling and rate limits before implementation. Paid Apify Actors are not enabled by this catalog."
  };
}
