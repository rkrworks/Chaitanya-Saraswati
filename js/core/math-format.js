import { escapeHtml } from "./escape.js";

/**
 * Replaces `sqrt(...)` expressions with radical markup.
 * @param {string} s
 * @returns {string}
 */
function replaceSqrt(s) {
  let out = s;
  let guard = 0;
  while (out.indexOf("sqrt(") !== -1 && guard < 20) {
    guard++;
    const idx = out.indexOf("sqrt(");
    let depth = 0;
    let end = -1;
    for (let i = idx + 4; i < out.length; i++) {
      if (out[i] === "(") depth++;
      else if (out[i] === ")") {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) break;
    const inner = out.slice(idx + 5, end);
    out =
      out.slice(0, idx) +
      '<span class="math-sqrt"><span class="math-rad">&radic;</span><span class="math-radicand">' +
      inner +
      "</span></span>" +
      out.slice(end + 1);
  }
  return out;
}

/**
 * Formats engineering math, subscripts, superscripts, and symbols to HTML.
 * @param {unknown} str
 * @param {string} [courseCode]
 * @returns {string}
 */
export function formatMath(str, courseCode) {
  let s = escapeHtml(str);
  const isCode = courseCode === "26CSC01" || courseCode === "26CSC02";
  if (isCode) {
    s = s.replace(/\bO\(n\^2\)/g, '<span class="math-expr">O(<i>n</i><sup class="m-sup">2</sup>)</span>');
    s = s.replace(/\b2\^n\b/g, '<span class="math-expr">2<sup class="m-sup"><i>n</i></sup></span>');
    s = s.replace(/\blog2\b/g, 'log<sub class="m-sub">2</sub>');
    return s;
  }

  s = s.replace(/\bCr3\+/g, 'Cr<sup class="m-sup">3+</sup>');
  s = s.replace(/\bAl2O3\b/g, 'Al<sub class="m-sub">2</sub>O<sub class="m-sub">3</sub>');
  s = s.replace(/\bSiO2\b/g, 'SiO<sub class="m-sub">2</sub>');
  s = s.replace(/&lt;(psi|phi)\|/g, '<span class="math-expr">&langle;$1|</span>');
  s = s.replace(/\|(psi|phi|00|01|10|11|0|1|\+)&gt;/g, '<span class="math-expr">|$1&rangle;</span>');
  s = s.replace(/\bU\^dagger\b/g, '<span class="math-expr"><i>U</i><sup class="m-sup">&dagger;</sup></span>');
  s = s.replace(/\bx_bar\b/g, '<span class="math-bar">x</span>');
  s = s.replace(/\by_bar\b/g, '<span class="math-bar">y</span>');
  s = replaceSqrt(s);

  s = s.replace(/\b([A-Za-z0-9)]+)\^\(([^()]+)\)/g, function (_m, base, exp) {
    return base + '<sup class="m-sup">' + exp.replace(/-/g, "&minus;") + "</sup>";
  });
  s = s.replace(/([A-Za-z0-9)}]+)\^(-?[A-Za-z0-9]+)/g, function (_m, base, exp) {
    return base + '<sup class="m-sup">' + exp.replace(/-/g, "&minus;") + "</sup>";
  });
  s = s.replace(/\b([A-Za-z]+)_\{([^}]+)\}/g, '$1<sub class="m-sub">$2</sub>');
  s = s.replace(/\b([A-Za-z]+)_([A-Za-z0-9]+)\b/g, function (match, base, sub) {
    if (base.length > 6 || /^(http|https|data|file)$/i.test(base)) return match;
    return base + '<sub class="m-sub">' + sub + "</sub>";
  });
  s = s.replace(/\b(A|B)(12|21)\b/g, '$1<sub class="m-sub">$2</sub>');
  s = s.replace(/\b(n|N|C|E|V|R|P|L|k|x|y)([0-4])\b/g, function (_m, base, digit) {
    return base + '<sub class="m-sub">' + digit + "</sub>";
  });

  s = s
    .replace(/\bpartial\b/g, "&part;")
    .replace(/\bhbar\b/g, "&#8463;")
    .replace(/\bDelta\b/g, "&Delta;")
    .replace(/\bdelta\b/g, "&delta;")
    .replace(/\bnabla\b/g, "&nabla;")
    .replace(/\blambda\b/g, "&lambda;")
    .replace(/\btheta\b/g, "&theta;")
    .replace(/\balpha\b/g, "&alpha;")
    .replace(/\bbeta\b/g, "&beta;")
    .replace(/\bgamma\b/g, "&gamma;")
    .replace(/\bsigma\b/g, "&sigma;")
    .replace(/\bomega\b/g, "&omega;")
    .replace(/\bepsilon\b/g, "&varepsilon;")
    .replace(/\bkappa\b/g, "&kappa;")
    .replace(/\bphi\b/g, "&phi;")
    .replace(/\bpsi\b/g, "&psi;")
    .replace(/\brho\b/g, "&rho;")
    .replace(/\bpi\b/g, "&pi;")
    .replace(/\bmu\b/g, "&mu;")
    .replace(/\bnu\b/g, "&nu;")
    .replace(/\beta\b/g, "&eta;")
    .replace(/\binfinity\b/g, "&infin;")
    .replace(/\+inf\b/g, "+&infin;")
    .replace(/-inf\b/g, "&minus;&infin;")
    .replace(/\bintegral\(/g, "&int;(")
    .replace(/\bint\s+/g, "&int; ")
    .replace(/\bAngstrom\b/g, "&Aring;")
    .replace(/\bdeg\b/g, "&deg;")
    .replace(/\bk-ohm\b/g, "k&Omega;")
    .replace(/\bohm\b/g, "&Omega;")
    .replace(/\buA\b/g, "&mu;A")
    .replace(/\buW\b/g, "&mu;W")
    .replace(/\bus\b/g, "&mu;s")
    .replace(/\blog10\b/g, 'log<sub class="m-sub">10</sub>')
    .replace(/\+\/-/g, "&plusmn;")
    .replace(/&lt;=/g, "&le;")
    .replace(/&gt;=/g, "&ge;")
    .replace(/!=/g, "&ne;")
    .replace(/=&gt;/g, "&rArr;")
    .replace(/-&gt;/g, "&rarr;")
    .replace(/(\s)~(\s?[0-9])/g, "$1&approx;$2")
    .replace(/(\d|\b)\s*\*\s*(\d|&|[A-Za-z])/g, "$1 &times; $2");

  return s;
}
