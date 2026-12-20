/* ---- Zero-dependency real PDF 1.4 generator (works on iPadOS & PWAs) ---- */

const WINANSI_MAP = {
  '\u20AC': 0x80, '\u201A': 0x82, '\u201E': 0x84, '\u2026': 0x85,
  '\u2018': 0x91, '\u2019': 0x92, '\u201C': 0x93, '\u201D': 0x94,
  '\u2022': 0x95, '\u2013': 0x96, '\u2014': 0x97, '\u2122': 0x99,
  '\u203A': 0x9B, '\u2039': 0x8B,
};

function encodePdfText(str) {
  const clean = String(str || '')
    .replace(/\t/g, '  ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');
  let out = '';
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const code = ch.charCodeAt(0);
    let b = 0x20;
    if (code >= 0x20 && code <= 0x7E) b = code;
    else if (code >= 0xA0 && code <= 0xFF) b = code;
    else if (WINANSI_MAP[ch] !== undefined) b = WINANSI_MAP[ch];
    else continue;
    if (b === 0x28 || b === 0x29 || b === 0x5C) {
      out += '\\' + String.fromCharCode(b);
    } else if (b < 0x80) {
      out += String.fromCharCode(b);
    } else {
      out += '\\' + b.toString(8).padStart(3, '0');
    }
  }
  return out;
}

function wrapText(text, maxChars) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) line = w;
    else if (line.length + 1 + w.length <= maxChars) line += ' ' + w;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function stripInlineMd(s) {
  return String(s || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim();
}

export function buildPdfBlob(markdown, { title = 'Kiki Lernblatt' } = {}) {
  const PAGE_W = 595.28; // A4 width pt
  const PAGE_H = 841.89; // A4 height pt
  const MARGIN = 48;
  const USABLE_W = PAGE_W - MARGIN * 2;
  const TOP_Y = PAGE_H - MARGIN;
  const BOT_Y = MARGIN + 18;

  const pages = [];
  let ops = [];
  let y = TOP_Y;

  const newPage = () => {
    if (ops.length) pages.push(ops.join('\n'));
    ops = [];
    y = TOP_Y;
    // Header line
    ops.push(`0.88 0.48 0.24 RG 1.2 w ${MARGIN} ${PAGE_H - 36} m ${PAGE_W - MARGIN} ${PAGE_H - 36} l S`);
    ops.push(`0.4 0.4 0.4 rg BT /F1 9 Tf ${MARGIN} ${PAGE_H - 30} Td (${encodePdfText('Kiki - Lernblatt')}) Tj ET`);
    const dateStr = new Date().toLocaleDateString('de-AT');
    ops.push(`0.4 0.4 0.4 rg BT /F1 9 Tf ${PAGE_W - MARGIN - 54} ${PAGE_H - 30} Td (${encodePdfText(dateStr)}) Tj ET`);
    y = PAGE_H - 60;
  };

  const ensureSpace = (needed) => {
    if (y - needed < BOT_Y) newPage();
  };

  const drawTextLine = (txt, { font = '/F1', size = 11, leading = 15, indent = 0, r = 0.14, g = 0.13, b = 0.12 } = {}) => {
    ensureSpace(leading);
    ops.push(`${r} ${g} ${b} rg BT ${font} ${size} Tf ${MARGIN + indent} ${y.toFixed(1)} Td (${encodePdfText(txt)}) Tj ET`);
    y -= leading;
  };

  newPage();

  const rawLines = String(markdown || '').replace(/\r/g, '').split('\n');
  let inCode = false;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();

    if (/^```/.test(trimmed)) {
      inCode = !inCode;
      y -= 4;
      continue;
    }

    if (inCode) {
      const wrapped = wrapText(rawLine, 84);
      for (const wl of wrapped) {
        drawTextLine(wl, { font: '/F3', size: 9.5, leading: 13, indent: 10, r: 0.2, g: 0.2, b: 0.22 });
      }
      continue;
    }

    if (!trimmed) {
      y -= 7;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      ensureSpace(12);
      ops.push(`0.8 0.78 0.75 RG 0.6 w ${MARGIN} ${y.toFixed(1)} m ${PAGE_W - MARGIN} ${y.toFixed(1)} l S`);
      y -= 12;
      continue;
    }

    const hMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const size = level === 1 ? 17 : level === 2 ? 14 : 12;
      const leading = level === 1 ? 23 : level === 2 ? 19 : 16;
      const maxChars = Math.floor(USABLE_W / (size * 0.52));
      y -= level === 1 ? 4 : 6;
      for (const wl of wrapText(stripInlineMd(hMatch[2]), maxChars)) {
        drawTextLine(wl, { font: '/F2', size, leading, r: 0.12, g: 0.11, b: 0.1 });
      }
      y -= 2;
      continue;
    }

    if (/^\|[\s:|-]+\|$/.test(trimmed)) continue; // skip markdown table separator

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed.slice(1, -1).split('|').map((c) => stripInlineMd(c));
      const rowText = cells.join('   |   ');
      for (const wl of wrapText(rowText, 86)) {
        drawTextLine(wl, { size: 10, leading: 14, indent: 4 });
      }
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      const content = stripInlineMd(bulletMatch[1]);
      const wrapped = wrapText(content, 80);
      wrapped.forEach((wl, idx) => {
        drawTextLine((idx === 0 ? '- ' : '  ') + wl, { size: 11, leading: 15, indent: 12 });
      });
      continue;
    }

    const numMatch = trimmed.match(/^(\d+[.)])\s+(.*)$/);
    if (numMatch) {
      const content = stripInlineMd(numMatch[2]);
      const wrapped = wrapText(content, 78);
      wrapped.forEach((wl, idx) => {
        const prefix = idx === 0 ? `${numMatch[1]} ` : '   ';
        drawTextLine(prefix + wl, { size: 11, leading: 15, indent: 10 });
      });
      continue;
    }

    const bqMatch = trimmed.match(/^>\s*(.*)$/);
    if (bqMatch) {
      const content = stripInlineMd(bqMatch[1]);
      for (const wl of wrapText(content, 78)) {
        ensureSpace(15);
        ops.push(`0.88 0.48 0.24 RG 2 w ${MARGIN + 4} ${(y - 2).toFixed(1)} m ${MARGIN + 4} ${(y + 11).toFixed(1)} l S`);
        drawTextLine(wl, { font: '/F1', size: 10.5, leading: 15, indent: 14, r: 0.3, g: 0.28, b: 0.26 });
      }
      continue;
    }

    const plain = stripInlineMd(trimmed);
    for (const wl of wrapText(plain, 84)) {
      drawTextLine(wl, { size: 11, leading: 15 });
    }
  }

  if (ops.length) pages.push(ops.join('\n'));

  // Build PDF 1.4 objects
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length; // 1-based object number
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj('');   // placeholder 2
  const f1Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const f3Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');

  const pageIds = [];
  for (const stream of pages) {
    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R /F3 ${f3Id} 0 R >> >> ` +
      `/Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return new Blob([bytes], { type: 'application/pdf' });
}

export async function downloadPdfFromMarkdown(markdown, title = 'Kiki-Lernblatt') {
  const safeName = String(title || 'Kiki-Lernblatt')
    .replace(/[^a-zA-Z0-9äöüÄÖÜß_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'Kiki-Lernblatt';
  const filename = `${safeName}.pdf`;
  const blob = buildPdfBlob(markdown, { title });

  // Best experience on iPadOS / iOS: native Share Sheet with actual PDF file ("In Dateien sichern" / "Drucken")
  if (typeof File !== 'undefined' && navigator.canShare) {
    const file = new File([blob], filename, { type: 'application/pdf' });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title });
        return 'shared';
      } catch (err) {
        if (err?.name === 'AbortError') return 'cancelled';
      }
    }
  }

  // Fallback: direct file download via anchor link
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 4000);
  return 'downloaded';
}
