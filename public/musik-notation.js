/* Pure-SVG 5-line & Grand Staff Musical Notation Editor for Kiki Musik-Werkstatt (/musik) */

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
  if (track.hand === 'left') return 'bass';
  if (track.hand === 'right') return 'treble';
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

/**
 * Crisp vector treble (G) clef centered mathematically on the G4 line (y = gLineY).
 */
function drawTrebleClef(parent, cx, gLineY, scale = 1) {
  const g = el('g', {
    transform: `translate(${cx}, ${gLineY}) scale(${scale})`,
    fill: 'none', stroke: '#1f1b17', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  });
  g.append(el('path', {
    d: 'M 1.5 -43 C 7.5 -43, 8.5 -31, 0 -22 C -10.5 -11, -12.5 1.5, -3 8 C 4.5 13, 12 7.5, 11 -1 C 10 -8.5, 2.5 -11, -2.5 -7 C -6.5 -4, -6 1.5, -1.5 3.5',
    'stroke-width': 2.5,
  }));
  g.append(el('path', {
    d: 'M 1.5 -43 C -3.5 -43, -4 -33, -1 -20 L 2.5 18 C 3 25, -4 28, -8 24.5',
    'stroke-width': 2.3,
  }));
  g.append(el('circle', { cx: -7.5, cy: 22.8, r: 2.8, fill: '#1f1b17', stroke: 'none' }));
  parent.append(g);
}

/**
 * Crisp vector bass (F) clef centered mathematically on the F3 line (y = fLineY).
 */
function drawBassClef(parent, cx, fLineY, scale = 1) {
  const g = el('g', { transform: `translate(${cx}, ${fLineY}) scale(${scale})` });
  g.append(el('circle', { cx: -7, cy: 0, r: 3.6, fill: '#1f1b17' }));
  g.append(el('path', {
    d: 'M -7 0 C -9 -10, 4 -14, 9 -5 C 13 3, 5 18, -9 27',
    fill: 'none', stroke: '#1f1b17', 'stroke-width': 2.8, 'stroke-linecap': 'round',
  }));
  g.append(el('circle', { cx: 14, cy: -5.5, r: 2.2, fill: '#1f1b17' }));
  g.append(el('circle', { cx: 14, cy: 5.5, r: 2.2, fill: '#1f1b17' }));
  parent.append(g);
}

/**
 * Classic curly piano brace joining treble & bass staves.
 */
function drawGrandBrace(parent, x, topY, bottomY) {
  const midY = (topY + bottomY) / 2;
  const d = `M ${x + 12} ${topY}
    C ${x - 2} ${topY + 4}, ${x + 3} ${midY - 14}, ${x - 8} ${midY}
    C ${x + 3} ${midY + 14}, ${x - 2} ${bottomY - 4}, ${x + 12} ${bottomY}
    C ${x + 3} ${bottomY - 6}, ${x + 7} ${midY + 16}, ${x - 3} ${midY}
    C ${x + 7} ${midY - 16}, ${x + 3} ${topY + 6}, ${x + 12} ${topY} Z`;
  parent.append(el('path', { d, fill: '#1f1b17' }));
}

function drawLedgerLines(parent, x, diat, clefBottomDiat, yForDiat, halfWidth = 11.5) {
  const topDiat = clefBottomDiat + 8;
  if (diat < clefBottomDiat - 1) {
    for (let d = clefBottomDiat - 2; d >= diat; d -= 2) {
      const ly = yForDiat(d);
      parent.append(el('line', { x1: x - halfWidth, y1: ly, x2: x + halfWidth, y2: ly, stroke: '#5a4e43', 'stroke-width': 1.25 }));
    }
  } else if (diat > topDiat + 1) {
    for (let d = topDiat + 2; d <= diat; d += 2) {
      const ly = yForDiat(d);
      parent.append(el('line', { x1: x - halfWidth, y1: ly, x2: x + halfWidth, y2: ly, stroke: '#5a4e43', 'stroke-width': 1.25 }));
    }
  }
}

function drawSingleHead(parent, x, y, lenSteps, { color, isDrumX = false } = {}) {
  const info = classifyLength(lenSteps);
  if (isDrumX) {
    parent.append(
      el('line', { x1: x - 5, y1: y - 5, x2: x + 5, y2: y + 5, stroke: color, 'stroke-width': 2.1, 'stroke-linecap': 'round' }),
      el('line', { x1: x + 5, y1: y - 5, x2: x - 5, y2: y + 5, stroke: color, 'stroke-width': 2.1, 'stroke-linecap': 'round' })
    );
  } else {
    parent.append(el('ellipse', {
      cx: x,
      cy: y,
      rx: info.kind === 'whole' ? 7.8 : 6.5,
      ry: info.kind === 'whole' ? 5.1 : 4.7,
      transform: info.kind === 'whole' ? null : `rotate(-18 ${x} ${y})`,
      fill: info.hollow ? '#fffdf9' : color,
      stroke: color,
      'stroke-width': info.hollow ? 2.1 : 1.0,
    }));
  }
  if (info.dotted) {
    parent.append(el('circle', { cx: x + 10.5, cy: y - 1, r: 2.0, fill: color }));
  }
  return info;
}

function drawSharedStem(parent, x, minY, maxY, lenSteps, { color, stemUp }) {
  const info = classifyLength(lenSteps);
  if (!info.stem) return;
  const stemX = stemUp ? x + 5.7 : x - 5.7;
  const yStart = stemUp ? maxY : minY;
  const yEnd = stemUp ? minY - 32 : maxY + 32;
  parent.append(el('line', {
    x1: stemX, y1: yStart, x2: stemX, y2: yEnd,
    stroke: color, 'stroke-width': 1.8, 'stroke-linecap': 'round',
  }));
  for (let f = 0; f < info.flags; f++) {
    const fy = stemUp ? yEnd + f * 7.2 : yEnd - f * 7.2;
    const d = stemUp
      ? `M ${stemX} ${fy} C ${stemX + 8.5} ${fy + 2.5}, ${stemX + 9.5} ${fy + 8.5}, ${stemX + 4.5} ${fy + 12.5}`
      : `M ${stemX} ${fy} C ${stemX + 8.5} ${fy - 2.5}, ${stemX + 9.5} ${fy - 8.5}, ${stemX + 4.5} ${fy - 12.5}`;
    parent.append(el('path', { d, fill: 'none', stroke: color, 'stroke-width': 2.0, 'stroke-linecap': 'round' }));
  }
}

/**
 * Draws chords & single notes cleanly onto one staff:
 * - ONE shared stem + flag per chord step (no overlapping triple stems!)
 * - Horizontal offset for adjacent 2nd intervals (e.g., E+F#)
 * - Staggered sharp (♯) columns so accidentals never collide
 * - Crisp non-overlapping note-name stack below the staff
 */
function renderStaffNotes(notesLayer, staff, notes, {
  trackRef,
  xForStep,
  noteColor,
  showNames,
  printMode,
  isDrum,
  onToggleNote,
}) {
  const { clefMeta, yForDiat, staffBottom, labelBaseY } = staff;
  // Group notes by step so chord notes share one stem & staggered accidentals
  const byStep = new Map();
  for (const n of notes) {
    if (!byStep.has(n.step)) byStep.set(n.step, []);
    byStep.get(n.step).push(n);
  }

  for (const [step, list] of byStep.entries()) {
    const x = xForStep(step);
    const items = list.map((n) => {
      if (isDrum) {
        const lane = DRUM_STAFF_LANES.find((l) => l.midi === n.midi) || DRUM_STAFF_LANES[2];
        return { n, diat: clefMeta.bottomDiat + lane.diatOffset, sharp: false, isDrumX: lane.kind === 'x', label: lane.label, y: yForDiat(clefMeta.bottomDiat + lane.diatOffset) };
      }
      const { diat, sharp } = midiToDiat(n.midi);
      return { n, diat, sharp, isDrumX: false, label: formatGermanNote(n.midi).replace(/\d+$/, ''), y: yForDiat(diat) };
    }).sort((a, b) => a.diat - b.diat); // low -> high

    // Stem direction determined by note farthest from middle line
    let stemUp = true;
    if (isDrum) {
      stemUp = items.some((it) => it.n.midi !== 36);
    } else {
      const avgDiat = (items[0].diat + items[items.length - 1].diat) / 2;
      stemUp = avgDiat < clefMeta.midDiat;
    }

    // Offset second intervals horizontally so heads don't smash together
    for (let i = 1; i < items.length; i++) {
      if (!isDrum && items[i].diat - items[i - 1].diat === 1 && !items[i - 1].offsetX) {
        items[i].offsetX = stemUp ? 11.5 : -11.5;
      }
    }

    // Stagger sharp accidentals into neat columns (top -> bottom)
    const sharpCols = []; // stores last diat placed in each column
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (!it.sharp) continue;
      let col = 0;
      while (col < sharpCols.length && Math.abs(sharpCols[col] - it.diat) <= 4) col++;
      sharpCols[col] = it.diat;
      it.sharpCol = col;
    }

    // Shared stem using shortest note duration in the chord (crisp & readable)
    const stemLenRef = Math.min(...items.map((it) => it.n.len || 1));
    const minY = Math.min(...items.map((it) => it.y));
    const maxY = Math.max(...items.map((it) => it.y));
    if (!isDrum || items.length > 0) {
      drawSharedStem(notesLayer, x, minY, maxY, stemLenRef, { color: noteColor, stemUp });
    }

    // Draw each notehead, ledger lines, sharp, & click target
    for (const it of items) {
      const nx = x + (it.offsetX || 0);
      if (!isDrum) drawLedgerLines(notesLayer, nx, it.diat, clefMeta.bottomDiat, yForDiat);
      if (it.sharp) {
        const sx = x - 14.5 - (it.sharpCol || 0) * 10 - (it.offsetX < 0 ? 11 : 0);
        notesLayer.append(el('text', {
          x: sx, y: it.y + 4.5,
          'font-size': 14.5, 'font-weight': 700, fill: noteColor, 'font-family': 'serif',
        }, '♯'));
      }
      const ng = el('g', { class: 'mk-score-note' });
      drawSingleHead(ng, nx, it.y, it.n.len || 1, { color: noteColor, isDrumX: it.isDrumX });
      if (!printMode) {
        ng.style.cursor = 'pointer';
        const title = document.createElementNS(SVG_NS, 'title');
        title.textContent = isDrum
          ? `${it.label} auf Schritt ${it.n.step + 1} (Klick: löschen)`
          : `${formatGermanNote(it.n.midi)} · Länge ${it.n.len || 1}/16 (Klick: löschen)`;
        ng.append(title);
        ng.addEventListener('click', (e) => {
          e.stopPropagation();
          onToggleNote?.({ existing: it.n, track: trackRef });
        });
        ng.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggleNote?.({ existing: it.n, track: trackRef });
        });
      }
      notesLayer.append(ng);
    }

    // Clean, non-overlapping note-name stack below the staff (highest -> lowest or bottom-up)
    if (showNames && items.length) {
      const lowestNoteY = Math.max(staffBottom, maxY) + (stemUp ? 16 : 44);
      const startY = Math.max(labelBaseY, lowestNoteY);
      const uniq = [];
      for (let i = items.length - 1; i >= 0; i--) {
        if (!uniq.includes(items[i].label)) uniq.push(items[i].label);
      }
      uniq.forEach((lbl, idx) => {
        notesLayer.append(el('text', {
          x,
          y: startY + idx * 10.5,
          'text-anchor': 'middle',
          'font-size': 9.2,
          'font-weight': 700,
          fill: '#6c5a4a',
          'font-family': 'system-ui, -apple-system, sans-serif',
        }, lbl));
      });
    }
  }
}

/**
 * Renders an interactive 5-line SVG staff (or connected Piano Grand Staff: Treble + Bass!).
 * Returns { stepToX(step) } for smooth playhead animation.
 */
export function renderNotationView(container, {
  pattern,
  track,
  grandStaff = false,
  trebleTrack = null,
  bassTrack = null,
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

  const useGrand = Boolean(grandStaff && !track.isDrum);
  const spb = (timeSig || 4) * 4;
  const totalSteps = (pattern.bars || 1) * spb;
  const stepW = printMode ? 32 : 42; // generous spacing so chords never look cramped!
  const leftPad = track.isDrum ? 74 : (useGrand ? 112 : 98);
  const rightPad = 40;
  const lineGap = 12;
  const halfStep = lineGap / 2;

  const staves = [];
  let svgH;
  if (useGrand) {
    const trebleTop = printMode ? 52 : 66;
    const trebleBottom = trebleTop + 4 * lineGap;
    const bassTop = trebleBottom + 78; // wide breathing gap between hands!
    const bassBottom = bassTop + 4 * lineGap;
    staves.push({
      role: 'treble',
      clef: 'treble',
      clefMeta: CLEF_CONFIG.treble,
      staffTop: trebleTop,
      staffBottom: trebleBottom,
      yForDiat: (d) => trebleBottom - (d - CLEF_CONFIG.treble.bottomDiat) * halfStep,
      labelBaseY: trebleBottom + 18,
      trackRef: trebleTrack || track,
    });
    staves.push({
      role: 'bass',
      clef: 'bass',
      clefMeta: CLEF_CONFIG.bass,
      staffTop: bassTop,
      staffBottom: bassBottom,
      yForDiat: (d) => bassBottom - (d - CLEF_CONFIG.bass.bottomDiat) * halfStep,
      labelBaseY: bassBottom + 18,
      trackRef: bassTrack || track,
    });
    svgH = bassBottom + (showNames ? 78 : 48);
  } else {
    const staffTop = printMode ? 52 : 68;
    const staffBottom = staffTop + 4 * lineGap;
    const cm = CLEF_CONFIG[clef] || CLEF_CONFIG.treble;
    staves.push({
      role: clef,
      clef,
      clefMeta: cm,
      staffTop,
      staffBottom,
      yForDiat: (d) => staffBottom - (d - cm.bottomDiat) * halfStep,
      labelBaseY: staffBottom + 20,
      trackRef: track,
    });
    svgH = staffBottom + (showNames ? 82 : 52);
  }

  const svgW = Math.max(540, leftPad + totalSteps * stepW + rightPad);
  const xForStep = (s) => leftPad + s * stepW + stepW * 0.5;
  const xForBoundary = (s) => leftPad + s * stepW;
  const topStaffTop = staves[0].staffTop;
  const botStaffBottom = staves[staves.length - 1].staffBottom;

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

  // Light beat guides & numbers
  if (!printMode) {
    for (let s = 0; s < totalSteps; s++) {
      const isBeat = s % 4 === 0;
      const isBar = s % spb === 0;
      if (isBeat && !isBar) {
        svg.append(el('line', {
          x1: xForBoundary(s), y1: topStaffTop - 8,
          x2: xForBoundary(s), y2: botStaffBottom + 8,
          stroke: 'rgba(0,0,0,0.06)', 'stroke-width': 1, 'stroke-dasharray': '3 3',
        }));
      }
      if (isBeat) {
        svg.append(el('text', {
          x: xForStep(s), y: topStaffTop - 28,
          'text-anchor': 'middle', 'font-size': 9.5, fill: '#9a8a78', 'font-weight': 700,
        }, String(Math.floor((s % spb) / 4) + 1)));
      }
    }
  }

  // Draw five staff lines for each staff
  const startLineX = useGrand ? 28 : 14;
  for (const st of staves) {
    for (let i = 0; i < 5; i++) {
      const ly = st.staffTop + i * lineGap;
      svg.append(el('line', {
        x1: startLineX, y1: ly, x2: svgW - 16, y2: ly,
        stroke: '#3a322a', 'stroke-width': 1.25,
      }));
    }
    if (useGrand) {
      svg.append(el('text', {
        x: startLineX + 4, y: st.staffTop - 10,
        'font-size': 8.5, 'font-weight': 700, fill: '#8e7d6c',
      }, st.clef === 'treble' ? 'Rechte Hand' : 'Linke Hand'));
    }
  }

  // Curly piano brace joining treble & bass staves
  if (useGrand) {
    drawGrandBrace(svg, 16, topStaffTop, botStaffBottom);
  }

  // Measure bar lines connecting all staves + bar numbers
  for (let bar = 0; bar <= (pattern.bars || 1); bar++) {
    const bx = bar === 0 ? startLineX : xForBoundary(bar * spb);
    svg.append(el('line', {
      x1: bx, y1: topStaffTop, x2: bx, y2: botStaffBottom,
      stroke: '#2c251f', 'stroke-width': bar === pattern.bars ? 2.4 : 1.3,
    }));
    if (bar < (pattern.bars || 1)) {
      svg.append(el('text', {
        x: xForBoundary(bar * spb) + 4, y: topStaffTop - 42,
        'font-size': 10, 'font-weight': 700, fill: '#6c5a4a',
      }, `Takt ${bar + 1}`));
    }
  }
  const endX = xForBoundary(totalSteps);
  if (endX > 28) {
    svg.append(el('line', {
      x1: endX - 4.5, y1: topStaffTop, x2: endX - 4.5, y2: botStaffBottom,
      stroke: '#2c251f', 'stroke-width': 1.2,
    }));
  }

  // Clefs & time signatures on each staff
  for (const st of staves) {
    if (track.isDrum) {
      svg.append(el('line', { x1: 28, y1: st.staffTop + 12, x2: 28, y2: st.staffBottom - 12, stroke: '#2c251f', 'stroke-width': 4 }));
      svg.append(el('line', { x1: 38, y1: st.staffTop + 12, x2: 38, y2: st.staffBottom - 12, stroke: '#2c251f', 'stroke-width': 4 }));
      for (const lane of DRUM_STAFF_LANES) {
        svg.append(el('text', {
          x: 52, y: st.yForDiat(st.clefMeta.bottomDiat + lane.diatOffset) + 3,
          'font-size': 8.5, 'font-weight': 700, fill: '#6c5a4a',
        }, lane.label));
      }
    } else if (st.clef === 'bass') {
      drawBassClef(svg, startLineX + 22, st.staffTop + lineGap, 1.05);
    } else {
      drawTrebleClef(svg, startLineX + 23, st.staffTop + 3 * lineGap, 1.05);
    }
    svg.append(
      el('text', {
        x: leftPad - 22, y: st.staffTop + 18, 'text-anchor': 'middle',
        'font-size': 19, 'font-weight': 800, fill: '#1f1b17', 'font-family': 'serif',
      }, String(timeSig || 4)),
      el('text', {
        x: leftPad - 22, y: st.staffTop + 39, 'text-anchor': 'middle',
        'font-size': 19, 'font-weight': 800, fill: '#1f1b17', 'font-family': 'serif',
      }, '4')
    );
  }

  // Hover ghost preview layer
  const ghostLayer = el('g', { class: 'mk-score-ghost', opacity: 0.42, 'pointer-events': 'none' });
  svg.append(ghostLayer);

  // Notes layer
  const notesLayer = el('g', { class: 'mk-score-notes' });
  svg.append(notesLayer);

  if (useGrand) {
    // Same track or separate RH/LH tracks!
    const sameTrack = trebleTrack && bassTrack && trebleTrack.id === bassTrack.id;
    let rhNotes, lhNotes;
    if (trebleTrack && bassTrack && !sameTrack) {
      rhNotes = trebleTrack.notes.filter((n) => n.step < totalSteps);
      lhNotes = bassTrack.notes.filter((n) => n.step < totalSteps);
    } else {
      const src = (trebleTrack || track).notes.filter((n) => n.step < totalSteps);
      rhNotes = src.filter((n) => n.midi >= 60);
      lhNotes = src.filter((n) => n.midi < 60);
    }
    const rhColor = printMode ? '#1f1b17' : ((trebleTrack || track).color || '#e8723f');
    const lhColor = printMode ? '#1f1b17' : ((bassTrack && bassTrack !== trebleTrack ? bassTrack.color : '#3b82f6') || '#3b82f6');
    renderStaffNotes(notesLayer, staves[0], rhNotes, { trackRef: trebleTrack || track, xForStep, noteColor: rhColor, showNames, printMode, isDrum: false, onToggleNote });
    renderStaffNotes(notesLayer, staves[1], lhNotes, { trackRef: bassTrack || track, xForStep, noteColor: lhColor, showNames, printMode, isDrum: false, onToggleNote });
  } else {
    const color = printMode ? '#1f1b17' : (track.color || '#e8723f');
    renderStaffNotes(notesLayer, staves[0], track.notes.filter((n) => n.step < totalSteps), { trackRef: track, xForStep, noteColor: color, showNames, printMode, isDrum: track.isDrum, onToggleNote });
  }

  // Playhead spanning all staves
  if (!printMode) {
    svg.append(el('line', {
      id: 'mkScorePlayhead',
      x1: leftPad, y1: 12, x2: leftPad, y2: botStaffBottom + 14,
      stroke: '#e11d48', 'stroke-width': 2.3,
      style: 'display:none;pointer-events:none;',
    }));
  }

  // Interactive pointer mapping across single or Grand Staff
  if (!printMode) {
    const pointerToTarget = (ev) => {
      const rect = svg.getBoundingClientRect();
      const sx = ((ev.clientX - rect.left) / rect.width) * svgW;
      const sy = ((ev.clientY - rect.top) / rect.height) * svgH;
      if (sx < leftPad || sx > xForBoundary(totalSteps)) return null;
      const step = Math.max(0, Math.min(totalSteps - 1, Math.floor((sx - leftPad) / stepW)));

      // Pick nearest staff vertically
      let st = staves[0];
      if (staves.length > 1) {
        const splitY = (staves[0].staffBottom + staves[1].staffTop) / 2;
        st = sy >= splitY ? staves[1] : staves[0];
      }

      if (track.isDrum) {
        let best = DRUM_STAFF_LANES[0];
        let bestDist = Infinity;
        for (const l of DRUM_STAFF_LANES) {
          const ly = st.yForDiat(st.clefMeta.bottomDiat + l.diatOffset);
          const dist = Math.abs(sy - ly);
          if (dist < bestDist) { bestDist = dist; best = l; }
        }
        return { staff: st, step, midi: best.midi, y: st.yForDiat(st.clefMeta.bottomDiat + best.diatOffset), label: best.label, isDrumX: best.kind === 'x' };
      }

      const rawDiat = Math.round((st.staffBottom - sy) / halfStep) + st.clefMeta.bottomDiat;
      const clampedDiat = Math.max(st.clefMeta.bottomDiat - 5, Math.min(st.clefMeta.bottomDiat + 13, rawDiat));
      const midi = diatToMidi(clampedDiat, sharpMode);
      return {
        staff: st,
        step,
        midi,
        diat: clampedDiat,
        y: st.yForDiat(clampedDiat),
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
      const col = tgt.staff.role === 'bass' && useGrand ? '#3b82f6' : (track.color || '#e8723f');
      if (!track.isDrum) drawLedgerLines(ghostLayer, x, tgt.diat, tgt.staff.clefMeta.bottomDiat, tgt.staff.yForDiat);
      drawSingleHead(ghostLayer, x, tgt.y, track.isDrum ? 1 : noteLen, { color: col, isDrumX: tgt.isDrumX });
      const hand = useGrand ? (tgt.staff.clef === 'bass' ? ' (Links)' : ' (Rechts)') : '';
      onHoverInfo?.(`${tgt.label}${hand} · Takt ${Math.floor(tgt.step / spb) + 1}, Schritt ${(tgt.step % spb) + 1}`);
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
      onPreviewMidi?.(tgt.midi, len, tgt.staff.trackRef);
      onToggleNote?.({ add: { midi: tgt.midi, step: tgt.step, len, vel: 0.85 }, track: tgt.staff.trackRef });
    });
  }

  container.append(svg);

  return {
    stepToX: (step) => leftPad + step * stepW + stepW * 0.5,
  };
}

/**
 * Opens a clean print-ready sheet music popup window for the active pattern (supports Grand Staff!).
 */
export function printSheetMusic({ songName, pattern, track, grandStaff, trebleTrack, bassTrack, bpm, timeSig, clef, showNames }) {
  const host = document.createElement('div');
  renderNotationView(host, { pattern, track, grandStaff, trebleTrack, bassTrack, timeSig, clef, showNames, printMode: true });
  const win = window.open('', '_blank', 'width=1020,height=720');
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
  <div class="meta">${safe(grandStaff ? 'Klavier (Violin- & Bassschlüssel)' : track.name)} · ${safe(pattern.name)} (${pattern.bars} Takte) · ${bpm} BPM · ${timeSig}/4-Takt</div>
  <div class="sheet">${host.innerHTML}</div>
  <p style="margin-top:20px"><button onclick="window.print()" style="padding:8px 16px;font-size:0.95rem;cursor:pointer">🖨 Drucken / Als PDF speichern</button></p>
</body></html>`);
  win.document.close();
  return true;
}
