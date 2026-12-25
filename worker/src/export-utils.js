export const MAX_EXPORT_ROWS = 50000;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value) {
  if (value === null) return true;
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function parseExportRange(searchParams) {
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if (!validDate(from) || !validDate(to) || (from && to && from > to)) {
    return { ok: false, error: "Use valid YYYY-MM-DD from/to dates; from must not be after to." };
  }
  return { ok: true, from, to };
}

export async function queryExportRows(db, sql, organizationId, range, extraValues = []) {
  const orderBy = sql.lastIndexOf(" ORDER BY ");
  if (orderBy < 0) throw new Error("Export query must have a deterministic ORDER BY clause.");

  const from = sql.match(/\bFROM\s+([A-Za-z_][\w]*)(?:\s+(?:AS\s+)?([A-Za-z_]\w*))?/i);
  if (!from) throw new Error("Export query is missing its primary table.");
  const reserved = new Set(["WHERE", "LEFT", "RIGHT", "INNER", "JOIN", "ORDER", "GROUP", "LIMIT"]);
  const alias = from[2] && !reserved.has(from[2].toUpperCase()) ? from[2] : from[1];
  const clauses = [];
  const values = [organizationId, ...extraValues];
  if (range.from) {
    clauses.push("date(" + alias + ".created_at) >= date(?)");
    values.push(range.from);
  }
  if (range.to) {
    clauses.push("date(" + alias + ".created_at) <= date(?)");
    values.push(range.to);
  }

  const boundedSql =
    sql.slice(0, orderBy) +
    (clauses.length ? " AND " + clauses.join(" AND ") : "") +
    sql.slice(orderBy) +
    " LIMIT ?";
  values.push(MAX_EXPORT_ROWS + 1);
  const result = await db.prepare(boundedSql).bind(...values).all();
  return result.results || [];
}
