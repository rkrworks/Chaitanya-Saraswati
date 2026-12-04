import { describe, expect, it } from "vitest";
import { escapeHtml, highlightMatch } from "../../js/core/escape.js";
import { editDistLe1, fuzzyScore, tokenizeQuery } from "../../js/core/search.js";

describe("HTML escaping & safe match highlighting", function () {
  it("escapes all dangerous HTML metacharacters", function () {
    expect(escapeHtml('<script>alert("xss" & \'1\')</script>')).toBe(
      "&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;"
    );
    expect(escapeHtml(null)).toBe("");
  });

  it("highlights matching query tokens cleanly while escaping HTML & regex chars", function () {
    expect(highlightMatch("Cauchy's Theorem <test>", "cauchy")).toBe(
      "<mark>Cauchy</mark>&#39;s Theorem &lt;test&gt;"
    );
    expect(highlightMatch("f(x) = x + [1]", "[1]")).toContain("<mark>[1]</mark>");
  });
});

describe("Fuzzy search scoring & edit distance", function () {
  it("normalizes and filters query tokens by minimum length", function () {
    expect(tokenizeQuery("  A  Euler  in  R26 ")).toEqual(["euler", "in", "r26"]);
  });

  it("computes bounded Levenshtein distance <= 1 accurately", function () {
    expect(editDistLe1("laplace", "laplace")).toBe(0);
    expect(editDistLe1("laplace", "laplce")).toBe(1);
    expect(editDistLe1("laplace", "lapalce")).toBe(2);
    expect(editDistLe1("ab", "abcd")).toBe(2);
  });

  it("scores exact matches higher than fuzzy token matches and rejects misses", function () {
    const exact = fuzzyScore("Rolle's Mean Value Theorem", "mean value");
    const typo = fuzzyScore("Cauchy Integral Theorem Calculus", "integal calc");
    expect(exact).toBeGreaterThan(typo);
    expect(typo).toBeGreaterThan(0);
    expect(fuzzyScore("Quantum Gates", "pointers")).toBe(0);
  });
});
