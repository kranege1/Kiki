/* Offline CAS helper (lazy-loads bundled nerdamer) for the Chat / Equation Editor */

export const CAS_MODES = {
  simplify: { label: 'Vereinfachen', verb: 'vereinfache' },
  expand: { label: 'Ausmultiplizieren', verb: 'multipliziere aus' },
  factor: { label: 'Faktorisieren', verb: 'faktorisiere' },
  diff: { label: 'Ableiten', verb: 'leite ab' },
  integrate: { label: 'Integrieren', verb: 'integriere' },
  solve: { label: 'Gleichung lösen', verb: 'löse die Gleichung' },
};

let nerdamerPromise = null;

export function loadNerdamer() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('nerdamer ist nur im Browser verfügbar.'));
  }
  if (window.nerdamer) return Promise.resolve(window.nerdamer);
  if (nerdamerPromise) return nerdamerPromise;
  nerdamerPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/vendor/nerdamer.all.min.js';
    script.async = true;
    script.onload = () => {
      if (window.nerdamer) resolve(window.nerdamer);
      else reject(new Error('Mathe-Engine konnte nicht gestartet werden.'));
    };
    script.onerror = () => {
      nerdamerPromise = null;
      reject(new Error('Mathe-Engine konnte nicht geladen werden.'));
    };
    document.head.append(script);
  });
  return nerdamerPromise;
}

function readBraced(str, start) {
  if (str[start] !== '{') return null;
  let depth = 0;
  for (let i = start; i < str.length; i += 1) {
    if (str[i] === '{') depth += 1;
    else if (str[i] === '}') {
      depth -= 1;
      if (depth === 0) return { content: str.slice(start + 1, i), end: i + 1 };
    }
  }
  return null;
}

function replaceLatexCommand(str, cmd, builder) {
  const token = `\\${cmd}`;
  let out = '';
  let i = 0;
  while (i < str.length) {
    if (str.startsWith(token, i)) {
      const next = str[i + token.length];
      if (!/[a-zA-Z]/.test(next || '')) {
        let j = i + token.length;
        while (str[j] === ' ') j += 1;
        const replaced = builder(str, j);
        if (replaced) {
          out += replaced.text;
          i = replaced.end;
          continue;
        }
      }
    }
    out += str[i];
    i += 1;
  }
  return out;
}

/** Convert user/editor LaTeX into nerdamer-friendly expression syntax. */
export function latexToExpr(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';

  // Remove math delimiters if pasted
  s = s.replace(/^\$\$|\$\$$/g, '').replace(/^\$|\$$/g, '');

  // Handle \frac{a}{b} (supports nesting via iteration)
  for (let pass = 0; pass < 6; pass += 1) {
    const prev = s;
    s = replaceLatexCommand(s, 'frac', (str, pos) => {
      const num = readBraced(str, pos);
      if (!num) return null;
      let j = num.end;
      while (str[j] === ' ') j += 1;
      const den = readBraced(str, j);
      if (!den) return null;
      return { text: `((${latexToExpr(num.content)})/(${latexToExpr(den.content)}))`, end: den.end };
    });
    s = replaceLatexCommand(s, 'sqrt', (str, pos) => {
      if (str[pos] === '[') {
        const close = str.indexOf(']', pos + 1);
        if (close > pos) {
          const deg = str.slice(pos + 1, close).trim();
          let j = close + 1;
          while (str[j] === ' ') j += 1;
          const body = readBraced(str, j);
          if (body) {
            return { text: `((${latexToExpr(body.content)})^(1/(${latexToExpr(deg)})))`, end: body.end };
          }
        }
      }
      const body = readBraced(str, pos);
      if (!body) return null;
      return { text: `sqrt(${latexToExpr(body.content)})`, end: body.end };
    });
    if (s === prev) break;
  }

  // Operators & constants
  s = s
    .replace(/\\cdot|\\times/g, '*')
    .replace(/\\div/g, '/')
    .replace(/\\pi\b/g, 'pi')
    .replace(/\\left|\\right/g, '')
    .replace(/\\ln\b/g, 'log')
    .replace(/\\sin\b/g, 'sin')
    .replace(/\\cos\b/g, 'cos')
    .replace(/\\tan\b/g, 'tan')
    .replace(/\\,/g, ' ')
    .replace(/×/g, '*')
    .replace(/·/g, '*')
    .replace(/−/g, '-')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3');

  // Replace simple {expr} power braces with (expr)
  s = s.replace(/\^\{([^{}]+)\}/g, '^($1)');
  s = s.replace(/\{([^{}]+)\}/g, '($1)');

  // Insert explicit multiplication where obvious: 2x -> 2*x, 2(x) -> 2*(x), )( -> )*(
  s = s
    .replace(/(\d)\s*([a-zA-Z(])/g, '$1*$2')
    .replace(/\)\s*(\d|[a-zA-Z(])/g, ')*$1');

  // Restore function calls broken by implicit-mult rule above if any (safety)
  s = s.replace(/\b(sqrt|sin|cos|tan|log|abs)\*\(/g, '$1(');

  // Clean whitespace around operators
  s = s.replace(/\s*\*\s*/g, '*').replace(/\s+/g, ' ').trim();
  return s;
}

function pickVariable(nerdamer, expr) {
  try {
    const vars = nerdamer(expr).variables();
    if (!Array.isArray(vars) || !vars.length) return 'x';
    if (vars.includes('x')) return 'x';
    return vars[0];
  } catch {
    return 'x';
  }
}

export function runCas(input, mode = 'simplify', nerdamerImpl = null) {
  const n = nerdamerImpl || (typeof window !== 'undefined' ? window.nerdamer : null);
  if (!n) {
    return { ok: false, error: 'Mathe-Engine ist noch nicht geladen.' };
  }
  const meta = CAS_MODES[mode] || CAS_MODES.simplify;
  const inputExpr = String(input || '').trim();
  if (!inputExpr) {
    return { ok: false, error: 'Bitte gib zuerst eine Formel ein.' };
  }

  try {
    let variable = 'x';
    let out;

    if (mode === 'solve') {
      const target = inputExpr.includes('=') ? inputExpr : `${inputExpr} = 0`;
      variable = pickVariable(n, target.replace('=', '-(') + ')');
      out = n.solve(target, variable);
      const rawText = out.text();
      const rawLatex = out.toTeX ? out.toTeX() : rawText;
      const resultText = `${variable} = ${rawText}`;
      const resultLatex = `${variable} = ${rawLatex.replace(/\\left\[/g, '').replace(/\\right\]/g, '')}`;
      return { ok: true, mode, modeLabel: meta.label, inputExpr: target, variable, resultText, resultLatex };
    }

    variable = pickVariable(n, inputExpr);
    if (mode === 'expand') {
      out = n(`expand(${inputExpr})`);
    } else if (mode === 'factor') {
      out = n(`factor(${inputExpr})`);
    } else if (mode === 'diff') {
      out = n(`diff(${inputExpr}, ${variable})`);
    } else if (mode === 'integrate') {
      out = n(`integrate(${inputExpr}, ${variable})`);
    } else {
      out = n(inputExpr);
    }

    const resultText = out.text();
    const resultLatex = (out.toTeX ? out.toTeX() : resultText) + (mode === 'integrate' ? ' + C' : '');
    return {
      ok: true,
      mode,
      modeLabel: meta.label,
      inputExpr,
      variable,
      resultText: mode === 'integrate' ? `${resultText} + C` : resultText,
      resultLatex,
    };
  } catch (err) {
    return {
      ok: false,
      error: `Das konnte ich nicht direkt berechnen (${err?.message || 'Syntax prüfen'}).`,
    };
  }
}

export function buildCasPrompt({ latex, inputExpr, mode, modeLabel, resultLatex, variable }) {
  const shown = latex && latex.trim() ? `$${latex.trim()}$` : `\`${inputExpr}\``;
  const action = {
    simplify: 'vereinfache den Ausdruck',
    expand: 'multipliziere den Ausdruck aus',
    factor: 'faktorisiere den Ausdruck',
    diff: `leite den Ausdruck nach \`${variable || 'x'}\` ab`,
    integrate: `bilde die Stammfunktion nach \`${variable || 'x'}\``,
    solve: `löse die Gleichung nach \`${variable || 'x'}\``,
  }[mode] || 'vereinfache den Ausdruck';

  return (
    `Bitte ${action} Schritt für Schritt und erkläre jeden Umformungsschritt einfach und verständlich:\n\n` +
    `Aufgabe (${modeLabel}): ${shown}\n\n` +
    `Geprüftes Endergebnis unserer Mathe-Engine (bitte exakt darauf hinarbeiten): $${resultLatex}$`
  );
}
