/* Safe live function plotter & expression evaluator for /programmieren */

function tokenize(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === ' ' || ch === '\t') {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[0-9.]/.test(expr[j])) j += 1;
      const num = parseFloat(expr.slice(i, j));
      if (!Number.isFinite(num)) return null;
      tokens.push({ t: 'num', v: num });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j += 1;
      tokens.push({ t: 'id', v: expr.slice(i, j) });
      i = j;
      continue;
    }
    if ('+-*/^(),'.includes(ch)) {
      tokens.push({ t: 'op', v: ch });
      i += 1;
      continue;
    }
    return null;
  }
  return tokens;
}

/**
 * Compiles a BASIC math expression into a safe JS function (x) => number.
 * Returns null if the expression cannot be compiled cleanly.
 */
export function compileMathExpr(expr, varName = 'x', angleMode = 'DEG') {
  const tokens = tokenize(String(expr || '').trim());
  if (!tokens || !tokens.length) return null;

  const isRad = String(angleMode).toUpperCase() === 'RAD';
  const toRad = (a) => (isRad ? a : (a * Math.PI) / 180);
  const fromRad = (r) => (isRad ? r : (r * 180) / Math.PI);

  const FUNCS = {
    SIN: (a) => Math.sin(toRad(a)),
    COS: (a) => Math.cos(toRad(a)),
    TAN: (a) => Math.tan(toRad(a)),
    ATN: (a) => fromRad(Math.atan(a)),
    ATN2: (y, x) => fromRad(Math.atan2(y, x)),
    EXP: (a) => Math.exp(a),
    LOG: (a) => Math.log(a),
    LN: (a) => Math.log(a),
    SQR: (a) => Math.sqrt(a),
    SQRT: (a) => Math.sqrt(a),
    ABS: (a) => Math.abs(a),
    INT: (a) => Math.floor(a),
    FIX: (a) => Math.trunc(a),
    ROUND: (a) => Math.round(a),
    SGN: (a) => (a > 0 ? 1 : a < 0 ? -1 : 0),
    MIN: (a, b) => Math.min(a, b),
    MAX: (a, b) => Math.max(a, b),
    DEG: (a) => (a * 180) / Math.PI,
    RAD: (a) => (a * Math.PI) / 180,
  };

  let pos = 0;
  const peek = () => tokens[pos] || null;
  const take = () => tokens[pos++] || null;

  function parseExpr() {
    let left = parseTerm();
    while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = take().v;
      const right = parseTerm();
      const l = left;
      left = op === '+' ? (x) => l(x) + right(x) : (x) => l(x) - right(x);
    }
    return left;
  }

  function parseTerm() {
    let left = parsePower();
    while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')) {
      const op = take().v;
      const right = parsePower();
      const l = left;
      left = op === '*' ? (x) => l(x) * right(x) : (x) => l(x) / right(x);
    }
    return left;
  }

  function parsePower() {
    let base = parseUnary();
    if (peek() && peek().t === 'op' && peek().v === '^') {
      take();
      const exp = parsePower();
      const b = base;
      base = (x) => Math.pow(b(x), exp(x));
    }
    return base;
  }

  function parseUnary() {
    if (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = take().v;
      const inner = parseUnary();
      return op === '-' ? (x) => -inner(x) : inner;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const tok = take();
    if (!tok) throw new Error('unexpected eof');
    if (tok.t === 'num') {
      const v = tok.v;
      return () => v;
    }
    if (tok.t === 'op' && tok.v === '(') {
      const inner = parseExpr();
      const close = take();
      if (!close || close.t !== 'op' || close.v !== ')') throw new Error('missing )');
      return inner;
    }
    if (tok.t === 'id') {
      const id = tok.v;
      const up = id.toUpperCase();
      if (peek() && peek().t === 'op' && peek().v === '(') {
        take(); // '('
        const args = [];
        if (!(peek() && peek().t === 'op' && peek().v === ')')) {
          args.push(parseExpr());
          while (peek() && peek().t === 'op' && peek().v === ',') {
            take();
            args.push(parseExpr());
          }
        }
        const close = take();
        if (!close || close.t !== 'op' || close.v !== ')') throw new Error('missing )');
        const fn = FUNCS[up];
        if (!fn) throw new Error('unknown func');
        return (x) => fn(...args.map((a) => a(x)));
      }
      if (id === varName) return (x) => x;
      if (up === 'PI') return () => Math.PI;
      if (up === 'E') return () => Math.E;
      throw new Error('unknown id');
    }
    throw new Error('bad token');
  }

  try {
    const fn = parseExpr();
    if (pos !== tokens.length) return null;
    // Quick sanity check
    const sample = fn(0);
    if (typeof sample !== 'number') return null;
    return fn;
  } catch {
    return null;
  }
}

/**
 * Detects up to 3 plotted functions `y = expr(x)` inside `FOR x = ... TO ...` loops.
 */
export function detectPlottedFunctions(source, colors = {}, maxCount = 3) {
  const lines = String(source || '').split('\n');
  let angleMode = 'DEG';
  let currentColor = '#2e74c7';
  let loopVar = null;
  let candidates = [];
  let hasDraw = false;
  const results = [];

  for (const raw of lines) {
    const noComment = raw.replace(/'.*$/, '').trim();
    if (!noComment || /^REM\b/i.test(noComment)) continue;

    if (/^RAD\b/i.test(noComment)) {
      angleMode = 'RAD';
      continue;
    }
    if (/^DEG\b/i.test(noComment)) {
      angleMode = 'DEG';
      continue;
    }

    const colMatch = noComment.match(/^COLOR\s+"([^"]+)"/i);
    if (colMatch) {
      const key = colMatch[1].toLowerCase();
      currentColor = key.startsWith('#') ? key : colors[key] || currentColor;
      continue;
    }

    const forMatch = noComment.match(/^FOR\s+([A-Za-z_]\w*)\s*=/i);
    if (forMatch && !loopVar) {
      loopVar = forMatch[1];
      candidates = [];
      hasDraw = false;
      continue;
    }

    if (loopVar) {
      if (/^NEXT\b/i.test(noComment)) {
        if (candidates.length && hasDraw) {
          for (const c of candidates) {
            if (results.length >= maxCount) break;
            const evalFn = compileMathExpr(c.expr, loopVar, angleMode);
            if (evalFn) {
              results.push({
                varName: loopVar,
                yVar: c.yVar,
                expr: c.expr,
                angleMode,
                color: c.color,
                evalFn,
              });
            }
          }
        }
        loopVar = null;
        candidates = [];
        hasDraw = false;
        if (results.length >= maxCount) break;
        continue;
      }

      if (/\b(SETXY|LINE|PSET)\b/i.test(noComment)) {
        hasDraw = true;
      }

      const assignMatch = noComment.match(/^(?:LET\s+)?([A-Za-z_]\w*)\s*=\s*(.+)$/i);
      if (assignMatch && assignMatch[1] !== loopVar) {
        const yVar = assignMatch[1];
        const expr = assignMatch[2].trim();
        if (new RegExp(`\\b${loopVar}\\b`).test(expr) && !candidates.some((c) => c.yVar === yVar)) {
          candidates.push({ yVar, expr, color: currentColor });
        }
      }
    }
  }

  return results;
}

/**
 * Backwards-compatible helper returning the first detected plotted function.
 */
export function detectPlottedFunction(source, colors = {}) {
  return detectPlottedFunctions(source, colors, 1)[0] || null;
}

export function formatCoordValue(v) {
  if (!Number.isFinite(v)) return '–';
  if (Math.abs(v) < 1e-9) return '0';
  const abs = Math.abs(v);
  if (abs >= 1000 || (abs > 0 && abs < 0.001)) return v.toExponential(2);
  if (abs >= 10) return Number(v.toFixed(2)).toString();
  return Number(v.toFixed(3)).toString();
}
