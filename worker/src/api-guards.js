const MAX_API_BODY_BYTES = 1024 * 1024;
const JSON_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

export function parsePagination(url, defaultSize = 20) {
  const read = (value, fallback, max) => {
    if (value === null || value === "") return fallback;
    if (!/^[0-9]+$/.test(value)) return fallback;
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) ? Math.min(max, Math.max(1, parsed)) : fallback;
  };
  const page = read(url.searchParams.get("page"), 1, 100000);
  const pageSize = read(url.searchParams.get("per_page") ?? url.searchParams.get("pageSize"), Math.min(100, Math.max(1, defaultSize)), 100);
  return { page, pp: pageSize, pageSize, off: (page - 1) * pageSize };
}

// Consumes and reconstructs the bounded body so oversized streams are cancelled
// before route handlers or JSON parsers can allocate an unbounded payload.
export async function validateApiRequest(request, maxBytes = MAX_API_BODY_BYTES) {
  const method = String(request.method || "GET").toUpperCase();
  if (!ALLOWED_METHODS.has(method)) return { status: 405, error: "HTTP method is not supported." };
  if (!JSON_METHODS.has(method) || request.body === null) return { request };
  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json" && !contentType.endsWith("+json")) return { status: 415, error: "Content-Type must be application/json." };
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    if (!/^[0-9]+$/.test(declaredLength)) return { status: 400, error: "Invalid Content-Length header." };
    if (Number(declaredLength) > maxBytes) return { status: 413, error: "Request body exceeds the 1 MiB API limit." };
  }
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel("API body limit exceeded");
        return { status: 413, error: "Request body exceeds the 1 MiB API limit." };
      }
      chunks.push(value);
    }
  } finally { try { reader.releaseLock(); } catch {} }
  const payload = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { payload.set(chunk, offset); offset += chunk.byteLength; }
  return { request: new Request(request, { body: payload }) };
}
