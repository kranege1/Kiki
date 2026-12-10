/* Minimal, safe Markdown renderer (no dependencies).
   Supports: paragraphs, **bold**, *italic*, `code`, fenced code,
   ordered/unordered lists, headings and GitHub-style tables. */

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function inline(s) {
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>');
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

    flush();
    if (/^#{1,6}\s/.test(line)) html += `<p><strong>${inline(line.replace(/^#{1,6}\s+/, ''))}</strong></p>`;
    else html += `<p>${inline(line)}</p>`;
  }

  flush();
  return html;
}

export function renderMarkdown(raw) {
  const text = escapeHtml(raw);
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
