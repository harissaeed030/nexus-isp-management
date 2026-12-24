import { listApiCatalog } from "../services/api-catalog.js";

export function registerIntegrationsRoutes(app, { auth, fail }) {
  app.get("/api/v1/integrations/catalog", auth, (req, res) => {
    const query = req.query?.q ?? "";
    if (typeof query !== "string" || query.length > 80) {
      return fail(res, 400, "Catalog search must be a string of at most 80 characters.");
    }
    return res.json({ success: true, data: listApiCatalog({ query }) });
  });
}
