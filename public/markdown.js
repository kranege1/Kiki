/* Minimal, safe Markdown + Math renderer (no dependencies).
   Supports: paragraphs, **bold**, *italic*, `code`, fenced code,
   ordered/unordered lists, headings, GitHub-style tables, and LaTeX math. */

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readBraced(str, startIdx) {
  if (str[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < str.length; i++) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: str.slice(startIdx + 1, i), end: i + 1 };
      }
    }
  }
  return null;
}

export function renderLatexMath(expr) {
  let s = String(expr ?? '').trim();

  // Recursively replace \frac{a}{b} and \dfrac{a}{b}
  let guard = 0;
  while (/\\d?frac\s*\{/.test(s) && guard++ < 20) {
    const m = s.match(/\\d?frac\s*\{/);
    if (!m) break;
    const idx = m.index;
    const firstBrace = idx + m[0].length - 1;
    const num = readBraced(s, firstBrace);
    if (!num) break;
    let denStart = num.end;
    while (denStart < s.length && /\s/.test(s[denStart])) denStart++;
    const den = readBraced(s, denStart);
    if (!den) break;
    const html = `<span class="math-frac"><span class="math-num">${renderLatexMath(num.content)}</span><span class="math-den">${renderLatexMath(den.content)}</span></span>`;
    s = s.slice(0, idx) + html + s.slice(den.end);
  }

  // \sqrt[n]{x} and \sqrt{x}
  guard = 0;
  while (/\\sqrt\s*(?:\[[^\]]+\]\s*)?\{/.test(s) && guard++ < 20) {
    const m = s.match(/\\sqrt\s*(?:\[([^\]]+)\]\s*)?\{/);
    if (!m) break;
    const idx = m.index;
    const deg = m[1] ? `<sup>${renderLatexMath(m[1])}</sup>` : '';
    const braceIdx = idx + m[0].length - 1;
    const inner = readBraced(s, braceIdx);
    if (!inner) break;
    const html = `<span class="math-sqrt-wrap">${deg}<span class="math-rad">√</span><span class="math-sqrt">${renderLatexMath(inner.content)}</span></span>`;
    s = s.slice(0, idx) + html + s.slice(inner.end);
  }

  // \text{...}, \mathrm{...}, \mathbf{...}, and German decimal comma {,}
  s = s
    .replace(/\{,\}/g, ',')
    .replace(/\{\.\}/g, '.')
    .replace(/\\\\/g, '<br>')
    .replace(/\\%/g, '%')
    .replace(/\\(?:text|mathrm|mathbf|textit|operatorname)\s*\{([^}]*)\}/g, '<span class="math-text">$1</span>');

  // Common LaTeX symbols
  const symbols = {
    '\\cdot': '·',
    '\\times': '×',
    '\\div': '÷',
    '\\pm': '±',
    '\\mp': '∓',
    '\\leq': '≤',
    '\\le': '≤',
    '\\geq': '≥',
    '\\ge': '≥',
    '\\neq': '≠',
    '\\ne': '≠',
    '\\approx': '≈',
    '\\equiv': '≡',
    '\\infty': '∞',
    '\\sum': '∑',
    '\\prod': '∏',
    '\\int': '∫',
    '\\lim': 'lim',
    '\\log': 'log',
    '\\ln': 'ln',
    '\\sin': 'sin',
    '\\cos': 'cos',
    '\\tan': 'tan',
    '\\cot': 'cot',
    '\\arcsin': 'arcsin',
    '\\arccos': 'arccos',
    '\\arctan': 'arctan',
    '\\det': 'det',
    '\\land': '∧',
    '\\lor': '∨',
    '\\notin': '∉',
    '\\in': '∈',
    '\\subset': '⊂',
    '\\forall': '∀',
    '\\exists': '∃',
    '\\pi': 'π',
    '\\alpha': 'α',
    '\\beta': 'β',
    '\\gamma': 'γ',
    '\\delta': 'δ',
    '\\Delta': 'Δ',
    '\\degree': '°',
    '\\circ': '°',
    '\\rightarrow': '→',
    '\\to': '→',
    '\\leftarrow': '←',
    '\\leftrightarrow': '↔',
    '\\quad': ' ',
    '\\qquad': '  ',
    '\\,': ' ',
    '\\;': ' ',
    '\\left': '',
    '\\right': '',
    '\\bigl': '',
    '\\bigr': '',
    '\\Bigl': '',
    '\\Bigr': '',
    '\\big': '',
    '\\Big': '',
  };
  s = s.replace(/\\([a-zA-Z]+|[,;])/g, (full) => (full in symbols ? symbols[full] : full));

  // Superscripts & subscripts: ^{2} / ^2, _{1} / _1
  s = s
    .replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>')
    .replace(/\^([A-Za-z0-9°])/g, '<sup>$1</sup>')
    .replace(/_\{([^}]+)\}/g, '<sub>$1</sub>')
    .replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>');

  return s;
}

export function inline(s) {
  const tokens = [];
  const hold = (html) => {
    const id = `\u0000M${tokens.length}\u0000`;
    tokens.push(html);
    return id;
  };

  const mathBlock = (m) => {
    const raw = String(m).trim();
    const attr = raw.replace(/"/g, '&quot;');
    return `<span class="math-block" data-latex="${attr}">${renderLatexMath(raw)}<button type="button" class="math-edit-btn" data-edit-latex="${attr}" title="Im Formel-Editor öffnen &amp; berechnen" aria-label="Im Formel-Editor öffnen">½</button></span>`;
  };
  let out = String(s)
    .replace(/`([^`]+)`/g, (_, code) => hold(`<code>${code}</code>`))
    .replace(/!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)/g, (_, alt, url) => {
      const safeAlt = String(alt || 'Bild').replace(/"/g, '&quot;');
      const safeUrl = String(url).replace(/"/g, '&quot;');
      return hold(`<figure class="chat-img-card"><img src="${safeUrl}" alt="${safeAlt}" loading="lazy" referrerpolicy="no-referrer" /><figcaption>${safeAlt}</figcaption></figure>`);
    })
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => hold(mathBlock(m)))
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => hold(mathBlock(m)))
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => hold(`<span class="math-inline">${renderLatexMath(m)}</span>`))
    .replace(/(^|[^\\$])\$([^\s$][^$\n]*?[^\s$]|[^\s$])\$(?!\d)/g, (_, pre, m) =>
      `${pre}${hold(`<span class="math-inline">${renderLatexMath(m)}</span>`)}`
    );

  out = out
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>');

  return out.replace(/\u0000M(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
}

const hasPipe = (line) => line.includes('|') && !/^\s*[-*•]\s+/.test(line) && !/^\s*\d+[.)]\s+/.test(line);
const TABLE_SEP = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)+\|?\s*$/;

function cells(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function alignOf(cell) {
  const left = cell.startsWith(':');
  const right = cell.endsWith(':');
  if (left && right) return 'center';
  if (left) return 'left';
  if (right) return 'right';
  return '';
}

function renderTable(header, align, body) {
  const alignAttr = (i) => (align[i] ? ` style="text-align:${align[i]}"` : '');
  const head = header.map((c, i) => `<th${alignAttr(i)}>${inline(c)}</th>`).join('');
  const rows = body
    .map(
      (row) =>
        `<tr>${header
          .map((_, i) => `<td${alignAttr(i)}>${inline(row[i] ?? '')}</td>`)
          .join('')}</tr>`
    )
    .join('');
  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function renderText(text) {
  const lines = text.split('\n');
  let html = '';
  let list = null;

  const flush = () => {
    if (list) {
      html += `</${list}>`;
      list = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }

    // Table: header row + separator row + body rows
    if (hasPipe(line) && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
      flush();
      const header = cells(line);
      const align = cells(lines[i + 1]).map(alignOf);
      const body = [];
      let j = i + 2;
      while (j < lines.length && hasPipe(lines[j])) {
        body.push(cells(lines[j]));
        j++;
      }
      html += renderTable(header, align, body);
      i = j - 1;
      continue;
    }

    const ul = line.match(/^\s*[-*•]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      const type = ul ? 'ul' : 'ol';
      if (list !== type) {
        flush();
        html += `<${type}>`;
        list = type;
      }
      html += `<li>${inline(ul ? ul[1] : ol[1])}</li>`;
      continue;
    }

    const trimmed = line.trim();
    if (trimmed === '$$' || trimmed === '\\[') {
      flush();
      const close = trimmed === '$$' ? '$$' : '\\]';
      const mathLines = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== close) {
        mathLines.push(lines[j]);
        j++;
      }
      if (j < lines.length) {
        const raw = mathLines.join('\n').trim();
        const attr = raw.replace(/"/g, '&quot;');
        html += `<div class="math-block" data-latex="${attr}">${renderLatexMath(raw)}<button type="button" class="math-edit-btn" data-edit-latex="${attr}" title="Im Formel-Editor öffnen &amp; berechnen" aria-label="Im Formel-Editor öffnen">½</button></div>`;
        i = j;
        continue;
      }
    }

    if (/^\$\$[\s\S]+\$\$$/.test(trimmed) || /^\\\[[\s\S]+\\\]$/.test(trimmed)) {
      flush();
      const inner = trimmed.slice(2, -2).trim();
      const attr = inner.replace(/"/g, '&quot;');
      html += `<div class="math-block" data-latex="${attr}">${renderLatexMath(inner)}<button type="button" class="math-edit-btn" data-edit-latex="${attr}" title="Im Formel-Editor öffnen &amp; berechnen" aria-label="Im Formel-Editor öffnen">½</button></div>`;
      continue;
    }

    const bq = line.match(/^&gt;\s?(.*)$/);
    if (bq) {
      flush();
      const bqLines = [inline(bq[1])];
      while (i + 1 < lines.length && /^&gt;\s?(.*)$/.test(lines[i + 1].trimEnd())) {
        i += 1;
        bqLines.push(inline(lines[i].trimEnd().replace(/^&gt;\s?/, '')));
      }
      html += `<blockquote><p>${bqLines.join('<br>')}</p></blockquote>`;
      continue;
    }

    if (/^\s*(?:---|\*\*\*)\s*$/.test(line)) {
      flush();
      html += '<hr />';
      continue;
    }

    flush();
    const hm = line.match(/^(#{1,6})\s+(.*)$/);
    if (hm) {
      const level = Math.min(5, hm[1].length + 2); // # -> h3, ## -> h4, ###+ -> h5
      html += `<h${level}>${inline(hm[2])}</h${level}>`;
    } else html += `<p>${inline(line)}</p>`;
  }

  flush();
  return html;
}

export function renderMarkdown(raw) {
  const stripped = String(raw || '').replace(/<!--\s*PDF_(?:START|END)\s*-->\n?/gi, '');
  const text = escapeHtml(stripped);
  const parts = text.split(/```/);
  let html = '';
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      const clean = part.replace(/^[a-zA-Z0-9_-]*\n/, '');
      html += `<pre><code>${clean}</code></pre>`;
    } else {
      html += renderText(part);
    }
  });
  return html;
}
