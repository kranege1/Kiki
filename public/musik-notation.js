/* Pure-SVG 5-line Musical Staff Notation Editor for Kiki Musik-Werkstatt (/musik) */

const SVG_NS = 'http://www.w3.org/2000/svg';

const PC_TO_DIAT = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; // C, C#, D, D#, E, F, F#, G, G#, A, A#, B
const PC_IS_SHARP = [false, true, false, true, false, false, true, false, true, false, true, false];
const DIAT_TO_SEMI = [0, 2, 4, 5, 7, 9, 11];
const DIAT_LABEL_DE = ['C', 'D', 'E', 'F', 'G', 'A', 'H'];

const DRUM_STAFF_LANES = [
  { midi: 42, diatOffset: 7, label: 'HH', kind: 'x' },    // above top line
  { midi: 39, diatOffset: 6, label: 'Cl', kind: 'x' },    // top space
  { midi: 38, diatOffset: 4, label: 'Sn', kind: 'dot' },  // middle line (Snare)
  { midi: 36, diatOffset: 1, label: 'Bd', kind: 'dot' },  // bottom space (Kick)
];

export const CLEF_CONFIG = {
  treble: { symbol: '𝄞', bottomDiat: 4 * 7 + 2, midDiat: 4 * 7 + 6, label: 'Violinschlüssel' }, // E4..F5 (mid B4)
  bass: { symbol: '𝄢', bottomDiat: 2 * 7 + 4, midDiat: 3 * 7 + 1, label: 'Bassschlüssel' },     // G2..A3 (mid D3)
};

export function midiToDiat(midi) {
  const m = Math.max(12, Math.min(108, Math.round(midi)));
  const oct = Math.floor(m / 12) - 1;
  const pc = m % 12;
  return { diat: oct * 7 + PC_TO_DIAT[pc], sharp: PC_IS_SHARP[pc], oct, pc };
}

export function diatToMidi(diat, sharp = false) {
  const d = Math.round(diat);
  const oct = Math.floor(d / 7);
  const step = ((d % 7) + 7) % 7;
  let midi = (oct + 1) * 12 + DIAT_TO_SEMI[step];
  if (sharp && step !== 2 && step !== 6) midi += 1; // no E#/H#
  return Math.max(12, Math.min(108, midi));
}

export function formatGermanNote(midi) {
  const { oct, pc, sharp } = midiToDiat(midi);
  const base = DIAT_LABEL_DE[PC_TO_DIAT[pc]];
  return `${base}${sharp ? '#' : ''}${oct}`;
}

export function defaultClefForTrack(track) {
  if (!track || track.isDrum) return 'treble';
  if (track.voice === 'bass') return 'bass';
  if (Array.isArray(track.notes) && track.notes.length) {
    const avg = track.notes.reduce((s, n) => s + n.midi, 0) / track.notes.length;
    if (avg < 52) return 'bass';
  }
  return 'treble';
}

function el(tag, attrs = {}, text = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined) node.setAttribute(k, String(v));
  }
  if (text !== null) node.textContent = text;
  return node;
}

function classifyLength(lenSteps) {
  const l = Math.max(1, Math.round(lenSteps || 1));
  if (l >= 16) return { kind: 'whole', dotted: false, flags: 0, hollow: true, stem: false };
  if (l >= 12) return { kind: 'half', dotted: true, flags: 0, hollow: true, stem: true };
  if (l >= 8) return { kind: 'half', dotted: false, flags: 0, hollow: true, stem: true };
  if (l >= 6) return { kind: 'quarter', dotted: true, flags: 0, hollow: false, stem: true };
  if (l >= 4) return { kind: 'quarter', dotted: false, flags: 0, hollow: false, stem: true };
  if (l >= 3) return { kind: 'eighth', dotted: true, flags: 1, hollow: false, stem: true };
  if (l >= 2) return { kind: 'eighth', dotted: false, flags: 1, hollow: false, stem: true };
  return { kind: 'sixteenth', dotted: false, flags: 2, hollow: false, stem: true };
}

function drawNoteGlyph(parent, x, y, lenSteps, { color = '#1f1b17', stemUp = true, isDrumX = false, label = null } = {}) {
  const info = classifyLength(lenSteps);
  const g = el('g', { class: 'mk-score-note' });

  if (isDrumX) {
    g.append(
      el('line', { x1: x - 5, y1: y - 5, x2: x + 5, y2: y + 5, stroke: color, 'stroke-width': 2.1, 'stroke-linecap': 'round' }),
      el('line', { x1: x + 5, y1: y - 5, x2: x - 5, y2: y + 5, stroke: color, 'stroke-width': 2.1, 'stroke-linecap': 'round' })
    );
  } else {
    g.append(el('ellipse', {
      cx: x,
      cy: y,
      rx: info.kind === 'whole' ? 7.8 : 6.6,
      ry: info.kind === 'whole' ? 5.2 : 4.8,
      transform: info.kind === 'whole' ? null : `rotate(-18 ${x} ${y})`,
      fill: info.hollow ? '#fffdf9' : color,
      stroke: color,
      'stroke-width': info.hollow ? 2.2 : 1.1,
    }));
  }

  if (info.dotted) {
    g.append(el('circle', { cx: x + 10.5, cy: y - 1, r: 2.1, fill: color }));
  }

  if (info.stem) {
    const stemX = stemUp ? x + 5.8 : x - 5.8;
    const stemLen = 32;
    const y2 = stemUp ? y - stemLen : y + stemLen;
    g.append(el('line', {
      x1: stemX, y1: y, x2: stemX, y2,
      stroke: color, 'stroke-width': 1.8, 'stroke-linecap': 'round',
    }));
    for (let f = 0; f < info.flags; f++) {
      const fy = stemUp ? y2 + f * 7.2 : y2 - f * 7.2;
      const d = stemUp
        ? `M ${stemX} ${fy} C ${stemX + 8.5} ${fy + 2.5}, ${stemX + 9.5} ${fy + 8.5}, ${stemX + 4.5} ${fy + 12.5}`
        : `M ${stemX} ${fy} C ${stemX + 8.5} ${fy - 2.5}, ${stemX + 9.5} ${fy - 8.5}, ${stemX + 4.5} ${fy - 12.5}`;
      g.append(el('path', { d, fill: 'none', stroke: color, 'stroke-width': 2.0, 'stroke-linecap': 'round' }));
    }
  }

  if (label) {
    g.append(el('text', {
      x,
      y: y + (stemUp ? 17 : -12),
      'text-anchor': 'middle',
      'font-size': 9.5,
      'font-weight': 700,
      fill: '#6c5a4a',
      'font-family': 'system-ui, -apple-system, sans-serif',
    }, label));
  }
  parent.append(g);
  return g;
}

/**
 * Draws a crisp vector treble (G) clef mathematically centered on the G4 line (y = gLineY).
 * The spiral curls around (cx, gLineY) so it sits dead-on line 2 from the bottom on every OS.
 */
function drawTrebleClef(parent, cx, gLineY) {
  const g = el('g', { transform: `translate(${cx}, ${gLineY})`, fill: 'none', stroke: '#1f1b17', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  // Vertical backbone + top loop + bottom curl
  g.append(el('path', {
    d: 'M 1.5 -43 C 7.5 -43, 8.5 -31, 0 -22 C -10.5 -11, -12.5 1.5, -3 8 C 4.5 13, 12 7.5, 11 -1 C 10 -8.5, 2.5 -11, -2.5 -7 C -6.5 -4, -6 1.5, -1.5 3.5',
    'stroke-width': 2.5,
  }));
  // Inner G-line dot accent (reinforces the spiral wrapping right around G4 = y 0)
  g.append(el('path', {
    d: 'M 1.5 -43 C -3.5 -43, -4 -33, -1 -20 L 2.5 18 C 3 25, -4 28, -8 24.5',
    'stroke-width': 2.3,
  }));
  g.append(el('circle', { cx: -7.5, cy: 22.8, r: 2.8, fill: '#1f1b17', stroke: 'none' }));
  parent.append(g);
}

/**
 * Draws a crisp vector bass (F) clef mathematically centered on the F3 line (y = fLineY).
 * Both the bulb and the colon dots straddle line 4 from the bottom on every OS.
 */
function drawBassClef(parent, cx, fLineY) {
  const g = el('g', { transform: `translate(${cx}, ${fLineY})` });
  g.append(el('circle', { cx: -7, cy: 0, r: 3.6, fill: '#1f1b17' }));
  g.append(el('path', {
    d: 'M -7 0 C -9 -10, 4 -14, 9 -5 C 13 3, 5 18, -9 27',
    fill: 'none', stroke: '#1f1b17', 'stroke-width': 2.8, 'stroke-linecap': 'round',
  }));
  g.append(el('circle', { cx: 14, cy: -5.5, r: 2.2, fill: '#1f1b17' }));
  g.append(el('circle', { cx: 14, cy: 5.5, r: 2.2, fill: '#1f1b17' }));
  parent.append(g);
}

function drawLedgerLines(parent, x, diat, clefBottomDiat, yForDiat) {
  const topDiat = clefBottomDiat + 8;
  if (diat < clefBottomDiat - 1) {
    for (let d = clefBottomDiat - 2; d >= diat; d -= 2) {
      const ly = yForDiat(d);
      parent.append(el('line', { x1: x - 11, y1: ly, x2: x + 11, y2: ly, stroke: '#5a4e43', 'stroke-width': 1.3 }));
    }
  } else if (diat > topDiat + 1) {
    for (let d = topDiat + 2; d <= diat; d += 2) {
      const ly = yForDiat(d);
      parent.append(el('line', { x1: x - 11, y1: ly, x2: x + 11, y2: ly, stroke: '#5a4e43', 'stroke-width': 1.3 }));
    }
  }
}

/**
 * Renders the interactive 5-line SVG staff inside `container`.
 * Returns { stepToX(step) } for smooth playhead animation.
 */
export function renderNotationView(container, {
  pattern,
  track,
  timeSig = 4,
  clef = 'treble',
  noteLen = 4,
  sharpMode = false,
  eraseMode = false,
  showNames = true,
  printMode = false,
  onToggleNote,
  onPreviewMidi,
  onHoverInfo,
}) {
  container.innerHTML = '';
  if (!pattern || !track) return { stepToX: () => 0 };

  const spb = (timeSig || 4) * 4;
  const totalSteps = (pattern.bars || 1) * spb;
  const stepW = printMode ? 24 : 30;
  const leftPad = track.isDrum ? 68 : 88;
  const rightPad = 36;
  const lineGap = 11; // pixels between adjacent staff lines
  const halfStep = lineGap / 2; // pixels per diatonic step
  const staffTop = printMode ? 48 : 66;
  const staffBottom = staffTop + 4 * lineGap;
  const svgH = printMode ? 148 : 196;
  const svgW = Math.max(480, leftPad + totalSteps * stepW + rightPad);

  const clefMeta = CLEF_CONFIG[clef] || CLEF_CONFIG.treble;
  const yForDiat = (d) => staffBottom - (d - clefMeta.bottomDiat) * halfStep;
  const xForStep = (s) => leftPad + s * stepW + stepW * 0.5;
  const xForBoundary = (s) => leftPad + s * stepW;

  const svg = el('svg', {
    class: 'mk-score-svg',
    width: svgW,
    height: svgH,
    viewBox: `0 0 ${svgW} ${svgH}`,
    role: 'img',
    'aria-label': `Notensystem für ${track.name}`,
  });

  // Warm paper background
  svg.append(el('rect', {
    x: 0, y: 0, width: svgW, height: svgH,
    fill: printMode ? '#ffffff' : '#fffdf8',
    rx: printMode ? 0 : 10,
  }));

  // Light beat & bar guides (edit mode only)
  if (!printMode) {
    for (let s = 0; s < totalSteps; s++) {
      const isBeat = s % 4 === 0;
      const isBar = s % spb === 0;
      if (isBeat && !isBar) {
        svg.append(el('line', {
          x1: xForBoundary(s), y1: staffTop - 10,
          x2: xForBoundary(s), y2: staffBottom + 10,
          stroke: 'rgba(0,0,0,0.06)', 'stroke-width': 1, 'stroke-dasharray': '3 3',
        }));
      }
      // Subtle beat number
      if (isBeat) {
        svg.append(el('text', {
          x: xForStep(s), y: staffTop - 28,
          'text-anchor': 'middle', 'font-size': 9, fill: '#9a8a78',
          'font-weight': 600,
        }, String(Math.floor((s % spb) / 4) + 1)));
      }
    }
  }

  // Five staff lines
  for (let i = 0; i < 5; i++) {
    const ly = staffTop + i * lineGap;
    svg.append(el('line', {
      x1: 14, y1: ly, x2: svgW - 14, y2: ly,
      stroke: '#3a322a', 'stroke-width': 1.25,
    }));
  }

  // Measure bar lines + bar numbers
  for (let bar = 0; bar <= (pattern.bars || 1); bar++) {
    const bx = bar === 0 ? 14 : xForBoundary(bar * spb);
    svg.append(el('line', {
      x1: bx, y1: staffTop, x2: bx, y2: staffBottom,
      stroke: '#2c251f', 'stroke-width': bar === pattern.bars ? 2.4 : 1.3,
    }));
    if (bar < (pattern.bars || 1)) {
      svg.append(el('text', {
        x: xForBoundary(bar * spb) + 4, y: staffTop - 42,
        'font-size': 10, 'font-weight': 700, fill: '#6c5a4a',
      }, `Takt ${bar + 1}`));
    }
  }
  // Closing double barline
  const endX = xForBoundary(totalSteps);
  if (endX > 24) {
    svg.append(el('line', {
      x1: endX - 4.5, y1: staffTop, x2: endX - 4.5, y2: staffBottom,
      stroke: '#2c251f', 'stroke-width': 1.2,
    }));
  }

  // Clef symbol or Drum label
  if (track.isDrum) {
    svg.append(el('line', { x1: 28, y1: staffTop + 12, x2: 28, y2: staffBottom - 12, stroke: '#2c251f', 'stroke-width': 4 }));
    svg.append(el('line', { x1: 38, y1: staffTop + 12, x2: 38, y2: staffBottom - 12, stroke: '#2c251f', 'stroke-width': 4 }));
    for (const lane of DRUM_STAFF_LANES) {
      svg.append(el('text', {
        x: 52, y: yForDiat(clefMeta.bottomDiat + lane.diatOffset) + 3,
        'font-size': 8.5, 'font-weight': 700, fill: '#6c5a4a',
      }, lane.label));
    }
  } else if (clef === 'bass') {
    // 4th line from bottom = F3 (staffTop + 1 * lineGap)
    drawBassClef(svg, 34, staffTop + lineGap);
  } else {
    // 2nd line from bottom = G4 (staffTop + 3 * lineGap)
    drawTrebleClef(svg, 35, staffTop + 3 * lineGap);
  }

  // Time signature
  svg.append(
    el('text', {
      x: leftPad - 20, y: staffTop + 17, 'text-anchor': 'middle',
      'font-size': 18, 'font-weight': 800, fill: '#1f1b17', 'font-family': 'serif',
    }, String(timeSig || 4)),
    el('text', {
      x: leftPad - 20, y: staffTop + 37, 'text-anchor': 'middle',
      'font-size': 18, 'font-weight': 800, fill: '#1f1b17', 'font-family': 'serif',
    }, '4')
  );

  // Subtle rest markers for completely empty beats (melodic tracks)
  if (!track.isDrum) {
    const occupied = new Set();
    for (const n of track.notes) {
      for (let s = n.step; s < n.step + (n.len || 1); s++) occupied.add(s);
    }
    for (let bar = 0; bar < (pattern.bars || 1); bar++) {
      const bStart = bar * spb;
      const barEmpty = Array.from({ length: spb }, (_, i) => bStart + i).every((s) => !occupied.has(s));
      if (barEmpty) {
        svg.append(el('rect', {
          x: xForStep(bStart + spb / 2 - 0.5) - 7, y: staffTop + lineGap + 1,
          width: 14, height: 5, fill: '#8e7d6c', opacity: 0.7,
        }));
      } else {
        for (let b = 0; b < timeSig; b++) {
          const s0 = bStart + b * 4;
          const beatEmpty = [0, 1, 2, 3].every((k) => !occupied.has(s0 + k));
          if (beatEmpty) {
            svg.append(el('text', {
              x: xForStep(s0 + 1.5), y: staffTop + 30,
              'text-anchor': 'middle', 'font-size': 22, fill: '#8e7d6c', opacity: 0.65, 'font-family': 'serif',
            }, '𝄽'));
          }
        }
      }
    }
  }

  // Hover ghost preview (edit mode only)
  const ghostLayer = el('g', { class: 'mk-score-ghost', opacity: 0.4, 'pointer-events': 'none' });
  svg.append(ghostLayer);

  // Draw notes
  const noteColor = printMode ? '#1f1b17' : (track.color || '#e8723f');
  const notesLayer = el('g', { class: 'mk-score-notes' });
  svg.append(notesLayer);

  for (const n of track.notes) {
    if (n.step >= totalSteps) continue;
    const x = xForStep(n.step);
    let y;
    let isDrumX = false;
    let stemUp = true;
    let label = null;

    if (track.isDrum) {
      const lane = DRUM_STAFF_LANES.find((l) => l.midi === n.midi) || DRUM_STAFF_LANES[2];
      y = yForDiat(clefMeta.bottomDiat + lane.diatOffset);
      isDrumX = lane.kind === 'x';
      stemUp = lane.midi !== 36;
      label = showNames ? lane.label : null;
    } else {
      const { diat, sharp } = midiToDiat(n.midi);
      y = yForDiat(diat);
      drawLedgerLines(notesLayer, x, diat, clefMeta.bottomDiat, yForDiat);
      if (sharp) {
        notesLayer.append(el('text', {
          x: x - 14.5, y: y + 4.5,
          'font-size': 15, 'font-weight': 700, fill: noteColor, 'font-family': 'serif',
        }, '♯'));
      }
      stemUp = diat < clefMeta.midDiat;
      label = showNames ? formatGermanNote(n.midi).replace(/\d+$/, '') : null;
    }

    const ng = drawNoteGlyph(notesLayer, x, y, n.len || 1, { color: noteColor, stemUp, isDrumX, label });
    if (!printMode) {
      ng.style.cursor = 'pointer';
      const title = document.createElementNS(SVG_NS, 'title');
      title.textContent = track.isDrum
        ? `Schlag auf Schritt ${n.step + 1} (Klick: löschen)`
        : `${formatGermanNote(n.midi)} · Länge ${n.len || 1}/16 (Klick: löschen)`;
      ng.append(title);
      ng.addEventListener('click', (e) => {
        e.stopPropagation();
        onToggleNote?.({ existing: n });
      });
      ng.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggleNote?.({ existing: n });
      });
    }
  }

  // Playhead line
  if (!printMode) {
    svg.append(el('line', {
      id: 'mkScorePlayhead',
      x1: leftPad, y1: 12, x2: leftPad, y2: svgH - 12,
      stroke: '#e11d48', 'stroke-width': 2.2,
      style: 'display:none;pointer-events:none;',
    }));
  }

  // Interactive pointer mapping for placing notes directly on lines/spaces
  if (!printMode) {
    const pointerToTarget = (ev) => {
      const rect = svg.getBoundingClientRect();
      const sx = ((ev.clientX - rect.left) / rect.width) * svgW;
      const sy = ((ev.clientY - rect.top) / rect.height) * svgH;
      if (sx < leftPad || sx > xForBoundary(totalSteps)) return null;
      const rawStep = Math.floor((sx - leftPad) / stepW);
      const step = Math.max(0, Math.min(totalSteps - 1, rawStep));

      if (track.isDrum) {
        let best = DRUM_STAFF_LANES[0];
        let bestDist = Infinity;
        for (const l of DRUM_STAFF_LANES) {
          const ly = yForDiat(clefMeta.bottomDiat + l.diatOffset);
          const dist = Math.abs(sy - ly);
          if (dist < bestDist) { bestDist = dist; best = l; }
        }
        return { step, midi: best.midi, y: yForDiat(clefMeta.bottomDiat + best.diatOffset), label: best.label, isDrumX: best.kind === 'x' };
      }

      const rawDiat = Math.round((staffBottom - sy) / halfStep) + clefMeta.bottomDiat;
      const clampedDiat = Math.max(clefMeta.bottomDiat - 5, Math.min(clefMeta.bottomDiat + 13, rawDiat));
      const midi = diatToMidi(clampedDiat, sharpMode);
      return {
        step,
        midi,
        diat: clampedDiat,
        y: yForDiat(clampedDiat),
        label: formatGermanNote(midi),
        isDrumX: false,
      };
    };

    svg.addEventListener('pointermove', (ev) => {
      ghostLayer.innerHTML = '';
      if (eraseMode) { onHoverInfo?.('Radierer aktiv – Note anklicken zum Löschen'); return; }
      const tgt = pointerToTarget(ev);
      if (!tgt) { onHoverInfo?.(''); return; }
      const x = xForStep(tgt.step);
      if (!track.isDrum) drawLedgerLines(ghostLayer, x, tgt.diat, clefMeta.bottomDiat, yForDiat);
      drawNoteGlyph(ghostLayer, x, tgt.y, track.isDrum ? 1 : noteLen, {
        color: noteColor,
        stemUp: track.isDrum ? tgt.midi !== 36 : tgt.diat < clefMeta.midDiat,
        isDrumX: tgt.isDrumX,
      });
      onHoverInfo?.(`${tgt.label} · Takt ${Math.floor(tgt.step / spb) + 1}, Schritt ${(tgt.step % spb) + 1}`);
    });
    svg.addEventListener('pointerleave', () => {
      ghostLayer.innerHTML = '';
      onHoverInfo?.('');
    });
    svg.addEventListener('click', (ev) => {
      if (eraseMode) return;
      const tgt = pointerToTarget(ev);
      if (!tgt) return;
      const len = track.isDrum ? 1 : Math.max(1, Math.min(noteLen, totalSteps - tgt.step));
      onPreviewMidi?.(tgt.midi, len);
      onToggleNote?.({ add: { midi: tgt.midi, step: tgt.step, len, vel: 0.85 } });
    });
  }

  container.append(svg);

  return {
    stepToX: (step) => leftPad + step * stepW + stepW * 0.5,
  };
}

/**
 * Opens a clean print-ready sheet music popup window for the active pattern.
 */
export function printSheetMusic({ songName, pattern, track, bpm, timeSig, clef, showNames }) {
  const host = document.createElement('div');
  renderNotationView(host, { pattern, track, timeSig, clef, showNames, printMode: true });
  const win = window.open('', '_blank', 'width=960,height=640');
  if (!win) return false;
  const safe = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  win.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8" /><title>${safe(songName)} – Noten</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #1f1b17; margin: 28px; background: #fff; }
  h1 { margin: 0 0 4px; font-size: 1.45rem; }
  .meta { color: #666; font-size: 0.9rem; margin-bottom: 18px; }
  .sheet { overflow-x: auto; }
  svg { max-width: 100%; height: auto; }
  @media print { button { display: none; } body { margin: 12mm; } }
</style></head><body>
  <h1>🎼 ${safe(songName)}</h1>
  <div class="meta">${safe(track.name)} · ${safe(pattern.name)} (${pattern.bars} Takte) · ${bpm} BPM · ${timeSig}/4-Takt</div>
  <div class="sheet">${host.innerHTML}</div>
  <p style="margin-top:20px"><button onclick="window.print()" style="padding:8px 16px;font-size:0.95rem;cursor:pointer">🖨 Drucken / Als PDF speichern</button></p>
</body></html>`);
  win.document.close();
  return true;
}
