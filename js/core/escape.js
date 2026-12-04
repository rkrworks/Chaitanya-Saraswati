/**
 * Escapes HTML special characters to prevent XSS in template strings.
 * @param {unknown} str
 * @returns {string}
 */
export function escapeHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Highlights matching query tokens safely inside plain text using `<mark>`.
 * @param {unknown} text
 * @param {string} query
 * @returns {string}
 */
export function highlightMatch(text, query) {
  const raw = String(text == null ? "" : text);
  const tokens = String(query || "")
    .trim()
    .split(/\s+/)
    .filter(function (t) {
      return t.length >= 2;
    });
  if (!tokens.length) return escapeHtml(raw);
  const escapedTokens = tokens.map(function (t) {
    return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  });
  const rx = new RegExp("(" + escapedTokens.join("|") + ")", "ig");
  let out = "";
  let last = 0;
  raw.replace(rx, function (match, _grp, offset) {
    out += escapeHtml(raw.slice(last, offset)) + "<mark>" + escapeHtml(match) + "</mark>";
    last = offset + match.length;
    return match;
  });
  out += escapeHtml(raw.slice(last));
  return out;
}
