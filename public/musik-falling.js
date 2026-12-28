/* Pure-Canvas Vertical Falling Notes View (Synthesia-style) for Kiki Musik-Werkstatt (/musik) */

const IS_BLACK = [false, true, false, true, false, false, true, false, true, false, true, false];
const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11]; // C, D, E, F, G, A, B
const NOTE_LABELS_DE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'H'];

export const LIVE_OCTAVE_COUNT = 3;
export const WHITE_KEYS_PER_OCTAVE = 7;
export const TOTAL_WHITE_KEYS = LIVE_OCTAVE_COUNT * WHITE_KEYS_PER_OCTAVE; // 21

/**
 * Computes exact horizontal lane geometry { x, w, isBlack } inside [0..width]
 * matching the CSS 3-octave Live-Klaviatur pixel-for-pixel.
 */
export function getKeyGeometry(midi, baseOctave, width, octaveCount = LIVE_OCTAVE_COUNT) {
  const safeCount = Math.max(2, Math.min(8, Math.round(octaveCount || LIVE_OCTAVE_COUNT)));
  const totalWhite = safeCount * WHITE_KEYS_PER_OCTAVE;
  const startMidi = (baseOctave + 1) * 12;
  const rel = midi - startMidi;
  const totalSemis = safeCount * 12;
  if (rel < 0 || rel >= totalSemis) return null;

  const oct = Math.floor(rel / 12);
  const pc = rel % 12;
  const whiteW = width / totalWhite;

  if (!IS_BLACK[pc]) {
    const wi = oct * 7 + WHITE_OFFSETS.indexOf(pc);
    return { x: wi * whiteW, w: whiteW, isBlack: false };
  }
  // Black key sits centered right on the boundary after the preceding white key
  const prevWhitePc = pc - 1;
  const wi = oct * 7 + WHITE_OFFSETS.indexOf(prevWhitePc);
  const blackW = whiteW * 0.62;
  return { x: (wi + 1) * whiteW - blackW / 2, w: blackW, isBlack: true };
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/**
 * Renders upcoming falling note bars flowing vertically onto the 3-octave keyboard.
 */
export function renderFallingNotesCanvas(canvas, {
  notes = [],
  nowSec = 0,
  totalSec = 0,
  loop = false,
  baseOctave = 3,
  octaveCount = LIVE_OCTAVE_COUNT,
  lookAheadSec = 2.8,
  bpm = 120,
}) {
  if (!canvas) return;
  const safeOctCount = Math.max(2, Math.min(8, Math.round(octaveCount || LIVE_OCTAVE_COUNT)));
  const totalWhite = safeOctCount * WHITE_KEYS_PER_OCTAVE;
  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(240, Math.floor(rect.width));
  const cssH = Math.max(120, Math.floor(rect.height));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Dark stage backdrop for crisp falling colors
  const bg = ctx.createLinearGradient(0, 0, 0, cssH);
  bg.addColorStop(0, '#181411');
  bg.addColorStop(1, '#26201b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cssW, cssH);

  const whiteW = cssW / totalWhite;
  const startMidi = (baseOctave + 1) * 12;

  // Vertical key lane columns (subtle octave lines + dark black-key tracks)
  for (let wi = 0; wi < totalWhite; wi++) {
    const x = wi * whiteW;
    const isOct = wi % 7 === 0;
    ctx.strokeStyle = isOct ? 'rgba(255,244,230,0.16)' : 'rgba(255,244,230,0.05)';
    ctx.lineWidth = isOct ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, cssH);
    ctx.stroke();

    if (isOct) {
      const octNum = baseOctave + Math.floor(wi / 7);
      ctx.fillStyle = 'rgba(255,244,230,0.34)';
      ctx.font = '700 10px system-ui, -apple-system, sans-serif';
      ctx.fillText(`C${octNum}`, x + 4, 14);
    }
  }

  // Slight darker lanes behind black keys
  for (let m = startMidi; m < startMidi + safeOctCount * 12; m++) {
    if (!IS_BLACK[m % 12]) continue;
    const g = getKeyGeometry(m, baseOctave, cssW, safeOctCount);
    if (!g) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(g.x, 0, g.w, cssH);
  }

  // Horizontal beat guide lines drifting down in sync with BPM
  const beatSec = 60 / Math.max(5, Math.min(240, bpm || 120));
  const pxPerSec = (cssH - 6) / lookAheadSec;
  const firstBeat = Math.floor(nowSec / beatSec);
  const lastBeat = Math.ceil((nowSec + lookAheadSec) / beatSec);
  for (let b = firstBeat; b <= lastBeat; b++) {
    const t = b * beatSec;
    const y = cssH - 4 - (t - nowSec) * pxPerSec;
    if (y < 0 || y > cssH) continue;
    const isBar = b % 4 === 0;
    ctx.strokeStyle = isBar ? 'rgba(255,244,230,0.16)' : 'rgba(255,244,230,0.06)';
    ctx.lineWidth = isBar ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(cssW, y);
    ctx.stroke();
  }

  // Draw notes across active pass (+ wrapped next loop pass when loop enabled)
  const passes = (loop && totalSec > 0.2) ? [0, totalSec] : [0];
  const hitGlows = [];

  for (const offset of passes) {
    for (const n of notes) {
      if (n.isDrum) continue;
      const t0 = n.startSec + offset;
      const t1 = t0 + Math.max(0.05, n.durSec);
      if (t1 < nowSec - 0.02 || t0 > nowSec + lookAheadSec + 0.05) continue;

      const geo = getKeyGeometry(n.midi, baseOctave, cssW, safeOctCount);
      if (!geo) continue;

      const yBottom = cssH - 4 - (t0 - nowSec) * pxPerSec;
      const yTop = cssH - 4 - (t1 - nowSec) * pxPerSec;
      const clampedTop = Math.max(-10, yTop);
      const clampedBot = Math.min(cssH - 2, yBottom);
      const h = Math.max(8, clampedBot - clampedTop);
      const pad = geo.isBlack ? 1 : 1.5;
      const x = geo.x + pad;
      const w = Math.max(6, geo.w - pad * 2);

      const isLH = Boolean(n.isLeftHand || (n.voice === 'bass') || (n.voice === 'piano' && n.midi < 60));
      const isHit = nowSec >= t0 && nowSec < t1;

      const customCol = n.color && /^#[0-9a-f]{6}$/i.test(n.color) ? n.color : '';
      const fillTop = customCol || (isLH ? (geo.isBlack ? '#3b82f6' : '#60a5fa') : (geo.isBlack ? '#ea580c' : '#fb923c'));
      const fillBot = customCol || (isLH ? (geo.isBlack ? '#1d4ed8' : '#2563eb') : (geo.isBlack ? '#c2410c' : '#e8723f'));
      const grad = ctx.createLinearGradient(x, clampedTop, x, clampedBot);
      grad.addColorStop(0, isHit ? '#fff3c4' : fillTop);
      grad.addColorStop(1, fillBot);

      ctx.save();
      if (isHit) {
        ctx.shadowColor = isLH ? 'rgba(96,165,250,0.9)' : 'rgba(251,146,60,0.9)';
        ctx.shadowBlur = 14;
        hitGlows.push({ x: geo.x + geo.w / 2, w: geo.w, isLH });
      }
      roundRectPath(ctx, x, clampedTop, w, h - 1, 5);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = isHit ? '#fff' : 'rgba(255,255,255,0.38)';
      ctx.lineWidth = isHit ? 1.5 : 0.8;
      ctx.stroke();

      // Glossy top-edge sheen + note label inside bar
      if (h >= 20 && w >= 14) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.font = `700 ${w >= 24 ? 10 : 8.5}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        const lbl = NOTE_LABELS_DE[((n.midi % 12) + 12) % 12];
        ctx.fillText(lbl, x + w / 2, clampedBot - 6);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }
  }

  // Impact line right at the top edge of the 3-octave keyboard
  const lineGrad = ctx.createLinearGradient(0, cssH - 4, 0, cssH);
  lineGrad.addColorStop(0, 'rgba(232,114,63,0.9)');
  lineGrad.addColorStop(1, 'rgba(255,248,238,0.65)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(0, cssH - 3, cssW, 3);

  for (const hg of hitGlows) {
    const r = Math.max(12, hg.w * 0.9);
    const rg = ctx.createRadialGradient(hg.x, cssH - 1, 2, hg.x, cssH - 1, r);
    rg.addColorStop(0, hg.isLH ? 'rgba(147,197,253,0.95)' : 'rgba(255,230,170,0.95)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(hg.x - r, cssH - r, r * 2, r);
  }
}
