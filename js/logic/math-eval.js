/**
 * Evaluates a safe mathematical expression in variable `x` using a recursive-descent parser (CSP-safe).
 * @param {string} raw
 * @param {number} xVal
 * @returns {number}
 */
export function evalMathExpr(raw, xVal) {
  const src = String(raw || "").replace(/\s+/g, "");
  let pos = 0;

  function peek() {
    return src.charAt(pos);
  }
  function next() {
    return src.charAt(pos++);
  }

  function parseExpr() {
    let left = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = next();
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parsePower();
    while (peek() === "*" || peek() === "/") {
      const op = next();
      const right = parsePower();
      left = op === "*" ? left * right : left / right;
    }
    return left;
  }

  function parsePower() {
    const base = parseUnary();
    if (peek() === "^") {
      next();
      return Math.pow(base, parsePower());
    }
    return base;
  }

  function parseUnary() {
    if (peek() === "-") {
      next();
      return -parseUnary();
    }
    if (peek() === "+") {
      next();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary() {
    if (peek() === "(") {
      next();
      const val = parseExpr();
      if (peek() === ")") next();
      return val;
    }
    const rest = src.slice(pos);
    const numMatch = rest.match(/^\d+(?:\.\d+)?/);
    if (numMatch) {
      pos += numMatch[0].length;
      return parseFloat(numMatch[0]);
    }
    const idMatch = rest.match(/^[A-Za-z]+/);
    if (idMatch) {
      const name = idMatch[0].toLowerCase();
      pos += name.length;
      if (name === "x") return xVal;
      if (name === "pi") return Math.PI;
      if (name === "e") return Math.E;
      if (peek() === "(") {
        next();
        const arg = parseExpr();
        if (peek() === ")") next();
        if (name === "sin") return Math.sin(arg);
        if (name === "cos") return Math.cos(arg);
        if (name === "tan") return Math.tan(arg);
        if (name === "exp") return Math.exp(arg);
        if (name === "ln" || name === "log") return Math.log(arg);
        if (name === "sqrt") return Math.sqrt(arg);
        if (name === "abs") return Math.abs(arg);
      }
    }
    throw new Error("Invalid token near: " + src.slice(pos));
  }

  const res = parseExpr();
  if (pos < src.length) throw new Error("Unexpected trailing characters");
  return res;
}
