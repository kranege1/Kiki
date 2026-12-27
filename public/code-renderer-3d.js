/* ------------------------- 3D Canvas Renderer ------------------------ */

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function norm3(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

const colorRgbCache = new Map();
function parseColorRgb(color) {
  const key = String(color || '#3b82f6');
  if (colorRgbCache.has(key)) return colorRgbCache.get(key);
  let rgb = [90, 120, 200];
  try {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(key.trim());
    if (m) {
      const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
      rgb = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    } else if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const g = c.getContext('2d');
      g.fillStyle = key;
      g.fillRect(0, 0, 1, 1);
      const d = g.getImageData(0, 0, 1, 1).data;
      rgb = [d[0], d[1], d[2]];
    }
  } catch {}
  colorRgbCache.set(key, rgb);
  return rgb;
}

function shadeColor(color, brightness) {
  const [r, g, b] = parseColorRgb(color);
  // Compute perceived luminance so very dark colors (e.g. default #2c2a28) still show crisp 3D depth
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const br = Math.max(0, Math.min(1, brightness));
  const lift = Math.pow(br, 1.6) * (lum < 0.25 ? 0.52 : 0.34);
  const ambient = lum < 0.25 ? 0.58 : 0.48;
  const mult = ambient + (1 - ambient) * br;
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const rr = r * mult + (255 - r * mult) * lift;
  const gg = g * mult + (255 - g * mult) * lift;
  const bb = b * mult + (255 - b * mult) * lift;
  return `rgb(${clamp(rr)}, ${clamp(gg)}, ${clamp(bb)})`;
}

function edgeShadeColor(color, brightness) {
  const [r, g, b] = parseColorRgb(color);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const br = Math.max(0, Math.min(1, brightness));
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  if (lum < 0.25) {
    const v = 55 + Math.round(br * 55);
    return `rgb(${v}, ${v}, ${v + 4})`;
  }
  const f = 0.42 + br * 0.32;
  return `rgb(${clamp(r * f)}, ${clamp(g * f)}, ${clamp(b * f)})`;
}

export function createRenderer3D({ getCtx, getSize, getView, getStrokeScale = () => 1, niceStep, formatTick, getTexts }) {
  let mode3d = false;
  let usePerspective = false;
  let solidMode = false;
  let detailScale = 1;
  let world3d = { xmin: -5, xmax: 5, ymin: -5, ymax: 5, zmin: -5, zmax: 5 };
  let camYaw = 38;
  let camPitch = 24;
  let items3d = [];

  function getSpan() {
    return Math.max(
      1,
      world3d.xmax - world3d.xmin,
      world3d.ymax - world3d.ymin,
      world3d.zmax - world3d.zmin
    );
  }

  function getScale() {
    const { W, H } = getSize();
    const { viewZoom } = getView();
    return (Math.min(W, H) * 0.62 * viewZoom) / getSpan();
  }

  // Unit vector pointing FROM scene center TOWARD the viewer
  function cameraDir() {
    const yaw = (camYaw * Math.PI) / 180;
    const pitch = (camPitch * Math.PI) / 180;
    return [
      Math.sin(yaw) * Math.cos(pitch),
      Math.cos(yaw) * Math.cos(pitch),
      Math.sin(pitch),
    ];
  }

  function project3D(x, y, z) {
    const { W, H } = getSize();
    const { viewPanX, viewPanY } = getView();
    const cx = (world3d.xmin + world3d.xmax) / 2;
    const cy = (world3d.ymin + world3d.ymax) / 2;
    const cz = (world3d.zmin + world3d.zmax) / 2;
    const span = getSpan();
    const scale = getScale();
    const yaw = (camYaw * Math.PI) / 180;
    const pitch = (camPitch * Math.PI) / 180;
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const rx = dx * Math.cos(yaw) - dy * Math.sin(yaw);
    const ry = dx * Math.sin(yaw) + dy * Math.cos(yaw);
    const depth = ry * Math.cos(pitch) + dz * Math.sin(pitch);
    const fovDist = span * 2.6;
    const persp = usePerspective ? fovDist / Math.max(span * 0.35, fovDist - depth) : 1;
    return {
      sx: W / 2 + (rx - viewPanX) * scale * persp,
      sy: H / 2 - (dz * Math.cos(pitch) - ry * Math.sin(pitch) - viewPanY) * scale * persp,
      depth,
      persp,
    };
  }

  function drawLine3D(x1, y1, z1, x2, y2, z2, color, width = 2, dashed = false, alpha = 1) {
    const ctx = getCtx();
    const p1 = project3D(x1, y1, z1);
    const p2 = project3D(x2, y2, z2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.4, width * getStrokeScale());
    ctx.setLineDash(dashed ? [6, 5] : []);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
    ctx.restore();
  }

  function drawPoly3D(pts, fillColor, alpha, strokeColor = null, strokeWidth = 0.6) {
    const ctx = getCtx();
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    pts.forEach((pt, i) => {
      const p = project3D(pt[0], pt[1], pt[2]);
      if (i === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    });
    ctx.closePath();
    ctx.fill();
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(0.35, strokeWidth);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRing3D(cx, cy, cz, r, plane, color, width = 2, forceDashed = false, forceSolid = false, segs = Math.max(16, Math.round(48 * detailScale))) {
    const ctx = getCtx();
    const centerDepth = project3D(cx, cy, cz).depth;
    const pts = [];
    for (let i = 0; i <= segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      let x = cx, y = cy, z = cz;
      if (plane === 'xy') { x += r * Math.cos(a); y += r * Math.sin(a); }
      else if (plane === 'xz') { x += r * Math.cos(a); z += r * Math.sin(a); }
      else { y += r * Math.cos(a); z += r * Math.sin(a); }
      pts.push(project3D(x, y, z));
    }
    for (let i = 0; i < segs; i += 1) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const isHidden = !forceSolid && (forceDashed || (p1.depth + p2.depth) / 2 < centerDepth - 1e-4);
      ctx.save();
      ctx.globalAlpha = isHidden ? 0.52 : 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = (isHidden ? Math.max(0.5, width * 0.68) : Math.max(0.5, width)) * getStrokeScale();
      ctx.setLineDash(isHidden ? [5, 5] : []);
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();
      ctx.restore();
    }
  }

  function avgDepth(pts) {
    let sum = 0;
    for (const pt of pts) sum += project3D(pt[0], pt[1], pt[2]).depth;
    return pts.length ? sum / pts.length : 0;
  }

  // Enqueue a polyhedron into global per-face draw ops (layer 0=hidden edges, 1=faces, 2=visible edges)
  function enqueuePolyhedron(ops, verts, faces, color, width, dashed, filled, toCam) {
    const lightDir = norm3([toCam[0] * 0.5 + 0.35, toCam[1] * 0.5 + 0.4, toCam[2] * 0.5 + 0.75]);
    const faceInfo = faces.map((idx) => {
      const p0 = verts[idx[0]];
      const p1 = verts[idx[1]];
      const p2 = verts[idx[2]];
      const n = norm3(cross3(sub3(p1, p0), sub3(p2, p0)));
      const front = dot3(n, toCam) > 1e-5;
      const pts = idx.map((vi) => verts[vi]);
      return { idx, pts, n, front, depth: avgDepth(pts) };
    });

    const edgeVisible = new Map();
    const edgeList = [];
    for (const f of faceInfo) {
      const len = f.idx.length;
      for (let i = 0; i < len; i += 1) {
        const a = f.idx[i];
        const b = f.idx[(i + 1) % len];
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (!edgeVisible.has(key)) {
          edgeVisible.set(key, f.front);
          edgeList.push([a, b, key]);
        } else if (f.front) {
          edgeVisible.set(key, true);
        }
      }
    }

    // Hidden edges drawn behind faces (skipped in opaque Solid mode)
    if (!solidMode) {
      for (const [a, b, key] of edgeList) {
        if (!edgeVisible.get(key)) {
          const d = (project3D(...verts[a]).depth + project3D(...verts[b]).depth) / 2;
          ops.push({
            layer: 0,
            depth: d,
            draw: () => drawLine3D(...verts[a], ...verts[b], color, Math.max(0.9, width * 0.68), true, 0.5),
          });
        }
      }
    }

    // Filled front faces sorted globally by depth across ALL objects
    if (filled || solidMode) {
      for (const f of faceInfo) {
        if (!f.front) continue;
        const brightness = Math.max(0, dot3(f.n, lightDir));
        if (solidMode) {
          const shade = shadeColor(color, brightness);
          const edgeShade = edgeShadeColor(color, brightness);
          ops.push({
            layer: 1,
            depth: f.depth,
            draw: () => drawPoly3D(f.pts, shade, 1, edgeShade, Math.max(0.7, width * 0.5 * getStrokeScale())),
          });
        } else {
          const alpha = 0.14 + brightness * 0.22;
          ops.push({
            layer: 1,
            depth: f.depth,
            draw: () => drawPoly3D(f.pts, color, alpha),
          });
        }
      }
    }

    // Visible front edges (skipped in solidMode since shaded face borders are drawn together by depth)
    if (!solidMode) {
      for (const [a, b, key] of edgeList) {
        if (edgeVisible.get(key)) {
          const d = (project3D(...verts[a]).depth + project3D(...verts[b]).depth) / 2;
          ops.push({
            layer: 2,
            depth: d,
            draw: () => drawLine3D(...verts[a], ...verts[b], color, width, dashed, 1),
          });
        }
      }
    }
  }

  function render3D() {
    const ctx = getCtx();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const toCam = cameraDir();
    const lightDir = norm3([toCam[0] * 0.5 + 0.35, toCam[1] * 0.5 + 0.4, toCam[2] * 0.5 + 0.75]);
    const stepX = niceStep(world3d.xmax - world3d.xmin, 6);
    const stepY = niceStep(world3d.ymax - world3d.ymin, 6);
    const stepZ = niceStep(world3d.zmax - world3d.zmin, 6);

    // Floor grid on z = 0 plane
    for (let x = Math.ceil(world3d.xmin / stepX) * stepX; x <= world3d.xmax + 1e-6; x += stepX) {
      drawLine3D(x, world3d.ymin, 0, x, world3d.ymax, 0, 'rgba(120,100,80,0.16)', 1, false);
    }
    for (let y = Math.ceil(world3d.ymin / stepY) * stepY; y <= world3d.ymax + 1e-6; y += stepY) {
      drawLine3D(world3d.xmin, y, 0, world3d.xmax, y, 0, 'rgba(120,100,80,0.16)', 1, false);
    }

    // Colored X (red), Y (green), Z (blue) axes + arrows + labels
    const axes = [
      { from: [world3d.xmin, 0, 0], to: [world3d.xmax, 0, 0], color: '#d9483b', label: 'x', step: stepX, min: world3d.xmin, max: world3d.xmax, axis: 'x' },
      { from: [0, world3d.ymin, 0], to: [0, world3d.ymax, 0], color: '#2e7d32', label: 'y', step: stepY, min: world3d.ymin, max: world3d.ymax, axis: 'y' },
      { from: [0, 0, world3d.zmin], to: [0, 0, world3d.zmax], color: '#1e88e5', label: 'z', step: stepZ, min: world3d.zmin, max: world3d.zmax, axis: 'z' },
    ];
    for (const ax of axes) {
      drawLine3D(...ax.from, ...ax.to, ax.color, 2, false);
      const pEnd = project3D(...ax.to);
      const pStart = project3D(...ax.from);
      const ang = Math.atan2(pEnd.sy - pStart.sy, pEnd.sx - pStart.sx);
      ctx.fillStyle = ax.color;
      ctx.beginPath();
      ctx.moveTo(pEnd.sx, pEnd.sy);
      ctx.lineTo(pEnd.sx - 9 * Math.cos(ang - 0.45), pEnd.sy - 9 * Math.sin(ang - 0.45));
      ctx.lineTo(pEnd.sx - 9 * Math.cos(ang + 0.45), pEnd.sy - 9 * Math.sin(ang + 0.45));
      ctx.closePath();
      ctx.fill();
      ctx.font = '700 13px -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ax.label, pEnd.sx + 14 * Math.cos(ang), pEnd.sy + 14 * Math.sin(ang));

      ctx.font = '600 10px -apple-system, "Segoe UI", sans-serif';
      for (let v = Math.ceil(ax.min / ax.step) * ax.step; v <= ax.max + 1e-6; v += ax.step) {
        if (Math.abs(v) < 1e-4) continue;
        const pt = ax.axis === 'x' ? [v, 0, 0] : ax.axis === 'y' ? [0, v, 0] : [0, 0, v];
        const p = project3D(...pt);
        ctx.fillText(formatTick(v), p.sx, p.sy + 9);
      }
    }

    // Collect global per-face/per-edge draw operations for accurate sorting
    const ops = [];
    const placedLabels = [];

    for (const it of items3d) {
      if (it.kind === 'line') {
        ops.push({
          layer: 2,
          depth: avgDepth([[it.x1, it.y1, it.z1], [it.x2, it.y2, it.z2]]),
          draw: () => drawLine3D(it.x1, it.y1, it.z1, it.x2, it.y2, it.z2, it.color, it.width, it.dashed),
        });
      } else if (it.kind === 'arrow') {
        ops.push({
          layer: 2,
          depth: avgDepth([[it.x1, it.y1, it.z1], [it.x2, it.y2, it.z2]]),
          draw: () => {
            drawLine3D(it.x1, it.y1, it.z1, it.x2, it.y2, it.z2, it.color, it.width, it.dashed);
            const p1 = project3D(it.x1, it.y1, it.z1);
            const p2 = project3D(it.x2, it.y2, it.z2);
            const ang = Math.atan2(p2.sy - p1.sy, p2.sx - p1.sx);
            const head = Math.max(8, it.width * 3.8);
            ctx.fillStyle = it.color;
            ctx.beginPath();
            ctx.moveTo(p2.sx, p2.sy);
            ctx.lineTo(p2.sx - head * Math.cos(ang - 0.42), p2.sy - head * Math.sin(ang - 0.42));
            ctx.lineTo(p2.sx - head * Math.cos(ang + 0.42), p2.sy - head * Math.sin(ang + 0.42));
            ctx.closePath();
            ctx.fill();
          },
        });
      } else if (it.kind === 'point') {
        const p = project3D(it.x, it.y, it.z);
        ops.push({
          layer: 2,
          depth: p.depth,
          draw: () => {
            ctx.fillStyle = it.color;
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, Math.max(3, it.width * p.persp), 0, Math.PI * 2);
            ctx.fill();
          },
        });
      } else if (it.kind === 'text') {
        const p = project3D(it.x, it.y, it.z);
        ops.push({
          layer: 3,
          depth: p.depth,
          draw: () => {
            const { W, H } = getSize();
            ctx.font = '700 13.5px -apple-system, "Segoe UI", sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            const w = ctx.measureText(it.text).width;
            const h = 18;
            let lx = Math.max(6, Math.min(W - w - 8, p.sx));
            let ly = Math.max(12, Math.min(H - 12, p.sy));
            const overlaps = (tx, ty) =>
              placedLabels.some((b) => tx < b.x + b.w + 6 && tx + w + 6 > b.x && ty - h / 2 < b.y + h / 2 + 2 && ty + h / 2 + 2 > b.y - h / 2);
            if (overlaps(lx, ly)) {
              const offsets = [
                [0, -20], [18, 0], [0, 20], [-22, 0],
                [18, -20], [18, 20], [-22, -20], [-22, 20],
                [36, 0], [0, -38], [0, 38], [-38, 0],
              ];
              for (const [ox, oy] of offsets) {
                const nx = Math.max(6, Math.min(W - w - 8, p.sx + ox));
                const ny = Math.max(12, Math.min(H - 12, p.sy + oy));
                if (!overlaps(nx, ny)) {
                  lx = nx;
                  ly = ny;
                  break;
                }
              }
            }
            placedLabels.push({ x: lx, y: ly, w, h });
            if (Math.hypot(lx - p.sx, ly - p.sy) > 8) {
              ctx.save();
              ctx.strokeStyle = 'rgba(90, 83, 76, 0.45)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(p.sx, p.sy);
              ctx.lineTo(lx + (lx < p.sx ? w : 0), ly);
              ctx.stroke();
              ctx.restore();
            }
            ctx.fillStyle = 'rgba(255,253,249,0.9)';
            ctx.fillRect(lx - 3, ly - 9, w + 6, h);
            ctx.fillStyle = it.color;
            ctx.fillText(it.text, lx, ly);
          },
        });
      } else if (it.kind === 'box') {
        const { x, y, z, dx, dy, dz, color, width, dashed, filled } = it;
        const v = [
          [x, y, z], [x + dx, y, z], [x + dx, y + dy, z], [x, y + dy, z],
          [x, y, z + dz], [x + dx, y, z + dz], [x + dx, y + dy, z + dz], [x, y + dy, z + dz],
        ];
        const faces = [
          [0, 3, 2, 1], [4, 5, 6, 7],
          [0, 1, 5, 4], [2, 3, 7, 6],
          [1, 2, 6, 5], [3, 0, 4, 7],
        ];
        enqueuePolyhedron(ops, v, faces, color, width, dashed, filled, toCam);
      } else if (it.kind === 'pyramid') {
        const { x, y, z, b, h, color, width, dashed, filled } = it;
        const hs = b / 2;
        const v = [
          [x - hs, y - hs, z], [x + hs, y - hs, z], [x + hs, y + hs, z], [x - hs, y + hs, z],
          [x, y, z + h],
        ];
        const faces = [
          [0, 3, 2, 1],
          [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4],
        ];
        enqueuePolyhedron(ops, v, faces, color, width, dashed, filled, toCam);
      } else if (it.kind === 'cone') {
        const { x, y, z, r, h, color, width, dashed, filled } = it;
        const viewingFromBelow = toCam[2] < -1e-4;
        const xyLen = Math.hypot(toCam[0], toCam[1]);
        const baseAngle = Math.atan2(toCam[1], toCam[0]);
        const k = -(r * toCam[2]) / (Math.max(1e-6, Math.abs(h)) * Math.max(1e-6, xyLen));
        // Tangent angle offset on base ring where cone surface normal · toCam === 0
        const hasSilhouette = !viewingFromBelow && Math.abs(k) < 1;
        const delta = hasSilhouette ? Math.acos(Math.max(-1, Math.min(1, k))) : 0;

        if (filled || solidMode) {
          const segs = Math.max(12, Math.round(32 * detailScale));
          if (viewingFromBelow) {
            const basePts = [];
            for (let i = 0; i < segs; i += 1) {
              const a = (i / segs) * Math.PI * 2;
              basePts.push([x + r * Math.cos(a), y + r * Math.sin(a), z]);
            }
            const fc = solidMode ? shadeColor(color, 0.2) : color;
            ops.push({ layer: 1, depth: avgDepth(basePts), draw: () => drawPoly3D(basePts, fc, solidMode ? 1 : 0.22, solidMode ? edgeShadeColor(color, 0.2) : null) });
          }
          for (let i = 0; i < segs; i += 1) {
            const a1 = (i / segs) * Math.PI * 2;
            const a2 = ((i + 1) / segs) * Math.PI * 2;
            const mid = (a1 + a2) / 2;
            const n = norm3([Math.cos(mid) * Math.abs(h), Math.sin(mid) * Math.abs(h), r]);
            if (dot3(n, toCam) > 0) {
              const tri = [
                [x + r * Math.cos(a1), y + r * Math.sin(a1), z],
                [x + r * Math.cos(a2), y + r * Math.sin(a2), z],
                [x, y, z + h],
              ];
              if (solidMode) {
                const br = Math.max(0, dot3(n, lightDir));
                const fc = shadeColor(color, br);
                ops.push({ layer: 1, depth: avgDepth(tri), draw: () => drawPoly3D(tri, fc, 1, fc, 0.6) });
              } else {
                ops.push({ layer: 1, depth: avgDepth(tri), draw: () => drawPoly3D(tri, color, 0.18) });
              }
            }
          }
        }
        if (!solidMode) {
          const coneDepth = project3D(x, y, z + h / 2).depth;
          ops.push({
            layer: 2,
            depth: coneDepth,
            draw: () => {
            const segs = Math.max(20, Math.round(64 * detailScale));
            const pts = [];
            for (let i = 0; i <= segs; i += 1) {
              const a = (i / segs) * Math.PI * 2;
              pts.push({ a, p: project3D(x + r * Math.cos(a), y + r * Math.sin(a), z) });
            }
            for (let i = 0; i < segs; i += 1) {
              const p1 = pts[i];
              const p2 = pts[i + 1];
              const mid = (p1.a + p2.a) / 2;
              const isFront =
                viewingFromBelow ||
                !hasSilhouette ||
                dot3([Math.cos(mid) * Math.abs(h), Math.sin(mid) * Math.abs(h), r], toCam) >= 0;
              ctx.save();
              ctx.globalAlpha = isFront ? 1 : 0.52;
              ctx.strokeStyle = color;
              ctx.lineWidth = (isFront ? Math.max(0.5, width) : Math.max(0.5, width * 0.68)) * getStrokeScale();
              ctx.setLineDash(isFront && !dashed ? [] : [5, 5]);
              ctx.beginPath();
              ctx.moveTo(p1.p.sx, p1.p.sy);
              ctx.lineTo(p2.p.sx, p2.p.sy);
              ctx.stroke();
              ctx.restore();
            }
            // Exact outer silhouette lines from tangent points to apex (always solid unless DASHED)
            if (hasSilhouette) {
              const a1 = baseAngle + delta;
              const a2 = baseAngle - delta;
              drawLine3D(x + r * Math.cos(a1), y + r * Math.sin(a1), z, x, y, z + h, color, width, dashed, 1);
              drawLine3D(x + r * Math.cos(a2), y + r * Math.sin(a2), z, x, y, z + h, color, width, dashed, 1);
            }
          },
        });
        }
      } else if (it.kind === 'cylinder') {
        const { x, y, z, r, h, color, width, dashed, filled } = it;
        const topVisible = toCam[2] >= 0;
        const baseAngle = Math.atan2(toCam[1], toCam[0]);
        if (filled || solidMode) {
          const segs = Math.max(12, Math.round(32 * detailScale));
          for (let i = 0; i < segs; i += 1) {
            const a1 = (i / segs) * Math.PI * 2;
            const a2 = ((i + 1) / segs) * Math.PI * 2;
            const mid = (a1 + a2) / 2;
            const n = [Math.cos(mid), Math.sin(mid), 0];
            if (dot3(n, toCam) > 0) {
              const quad = [
                [x + r * Math.cos(a1), y + r * Math.sin(a1), z],
                [x + r * Math.cos(a2), y + r * Math.sin(a2), z],
                [x + r * Math.cos(a2), y + r * Math.sin(a2), z + h],
                [x + r * Math.cos(a1), y + r * Math.sin(a1), z + h],
              ];
              if (solidMode) {
                const br = Math.max(0, dot3(n, lightDir));
                const fc = shadeColor(color, br);
                ops.push({ layer: 1, depth: avgDepth(quad), draw: () => drawPoly3D(quad, fc, 1, fc, 0.6) });
              } else {
                ops.push({ layer: 1, depth: avgDepth(quad), draw: () => drawPoly3D(quad, color, 0.18) });
              }
            }
          }
          const capZ = topVisible ? z + h : z;
          const capPts = [];
          for (let i = 0; i < segs; i += 1) {
            const a = (i / segs) * Math.PI * 2;
            capPts.push([x + r * Math.cos(a), y + r * Math.sin(a), capZ]);
          }
          if (solidMode) {
            const br = topVisible ? Math.max(0, lightDir[2]) : 0.15;
            const fc = shadeColor(color, br);
            ops.push({ layer: 1, depth: avgDepth(capPts), draw: () => drawPoly3D(capPts, fc, 1, edgeShadeColor(color, br), 0.7) });
          } else {
            ops.push({ layer: 1, depth: avgDepth(capPts), draw: () => drawPoly3D(capPts, color, 0.28) });
          }
        }
        if (!solidMode) {
          const cylDepth = project3D(x, y, z + h / 2).depth;
          ops.push({
            layer: 2,
            depth: cylDepth,
            draw: () => {
              drawRing3D(x, y, z, r, 'xy', color, width, dashed, !topVisible);
              drawRing3D(x, y, z + h, r, 'xy', color, width, dashed, topVisible);
              // Exact outer silhouette edges at baseAngle ± 90° (always solid unless DASHED)
              const a1 = baseAngle + Math.PI / 2;
              const a2 = baseAngle - Math.PI / 2;
              drawLine3D(x + r * Math.cos(a1), y + r * Math.sin(a1), z, x + r * Math.cos(a1), y + r * Math.sin(a1), z + h, color, width, dashed, 1);
              drawLine3D(x + r * Math.cos(a2), y + r * Math.sin(a2), z, x + r * Math.cos(a2), y + r * Math.sin(a2), z + h, color, width, dashed, 1);
            },
          });
        }
      } else if (it.kind === 'sphere') {
        const { x, y, z, r, color, width, dashed, filled } = it;
        const pc = project3D(x, y, z);
        const pr = Math.max(1, r * getScale() * pc.persp);
        if (solidMode) {
          ops.push({
            layer: 1,
            depth: pc.depth,
            draw: () => {
              const grad = ctx.createRadialGradient(
                pc.sx - pr * 0.32, pc.sy - pr * 0.32, pr * 0.08,
                pc.sx, pc.sy, pr
              );
              grad.addColorStop(0, shadeColor(color, 1.0));
              grad.addColorStop(0.55, shadeColor(color, 0.55));
              grad.addColorStop(1, shadeColor(color, 0.08));
              ctx.save();
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(pc.sx, pc.sy, pr, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = shadeColor(color, 0.25);
              ctx.lineWidth = Math.max(0.6, width * 0.5 * getStrokeScale());
              ctx.stroke();
              ctx.restore();
            },
          });
        } else {
          if (filled) {
            ops.push({
              layer: 1,
              depth: pc.depth,
              draw: () => {
                ctx.save();
                ctx.globalAlpha = 0.2;
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(pc.sx, pc.sy, pr, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              },
            });
          }
          ops.push({
            layer: 2,
            depth: pc.depth,
            draw: () => {
              drawRing3D(x, y, z, r, 'xy', color, width, dashed, false);
              drawRing3D(x, y, z, r, 'xz', color, width, dashed, false);
              drawRing3D(x, y, z, r, 'yz', color, width, dashed, false);
            },
          });
        }
      } else if (it.kind === 'torus') {
        const { x, y, z, R, r, color, width, dashed, filled } = it;
        const uSegs = Math.max(8, Math.round(28 * detailScale));
        const vSegs = Math.max(6, Math.round(16 * detailScale));
        const grid = [];
        for (let i = 0; i < uSegs; i += 1) {
          const u = (i / uSegs) * Math.PI * 2;
          const cu = Math.cos(u), su = Math.sin(u);
          const row = [];
          for (let j = 0; j < vSegs; j += 1) {
            const v = (j / vSegs) * Math.PI * 2;
            const cv = Math.cos(v), sv = Math.sin(v);
            row.push([x + (R + r * cv) * cu, y + (R + r * cv) * su, z + r * sv]);
          }
          grid.push(row);
        }
        const frontGrid = [];
        for (let i = 0; i < uSegs; i += 1) {
          const um = ((i + 0.5) / uSegs) * Math.PI * 2;
          const fRow = [];
          for (let j = 0; j < vSegs; j += 1) {
            const vm = ((j + 0.5) / vSegs) * Math.PI * 2;
            const n = [Math.cos(vm) * Math.cos(um), Math.cos(vm) * Math.sin(um), Math.sin(vm)];
            const front = dot3(n, toCam) > 1e-4;
            fRow.push(front);
            if ((filled || solidMode) && front) {
              const i2 = (i + 1) % uSegs;
              const j2 = (j + 1) % vSegs;
              const quad = [grid[i][j], grid[i2][j], grid[i2][j2], grid[i][j2]];
              const brightness = Math.max(0, dot3(n, lightDir));
              if (solidMode) {
                const fc = shadeColor(color, brightness);
                const ec = edgeShadeColor(color, brightness);
                ops.push({
                  layer: 1,
                  depth: avgDepth(quad),
                  draw: () => drawPoly3D(quad, fc, 1, ec, Math.max(0.4, width * 0.35 * getStrokeScale())),
                });
              } else {
                const alpha = 0.14 + brightness * 0.24;
                ops.push({ layer: 1, depth: avgDepth(quad), draw: () => drawPoly3D(quad, color, alpha) });
              }
            }
          }
          frontGrid.push(fRow);
        }
        // Draw each mesh edge once (skipped in solidMode since shaded quads already include crisp borders)
        if (!solidMode) {
          for (let i = 0; i < uSegs; i += 1) {
            const iPrev = (i + uSegs - 1) % uSegs;
            const i2 = (i + 1) % uSegs;
            for (let j = 0; j < vSegs; j += 1) {
              const jPrev = (j + vSegs - 1) % vSegs;
              const j2 = (j + 1) % vSegs;
              const p0 = grid[i][j];
              // v-direction edge (small tube ring)
              const visV = frontGrid[i][j] || frontGrid[iPrev][j];
              const pv = grid[i][j2];
              ops.push({
                layer: visV ? 2 : 0,
                depth: (project3D(...p0).depth + project3D(...pv).depth) / 2,
                draw: () => drawLine3D(...p0, ...pv, color, visV ? width : Math.max(0.55, width * 0.62), dashed || !visV, visV ? 1 : 0.4),
              });
              // u-direction edge (longitudinal ring)
              const visU = frontGrid[i][j] || frontGrid[i][jPrev];
              const pu = grid[i2][j];
              ops.push({
                layer: visU ? 2 : 0,
                depth: (project3D(...p0).depth + project3D(...pu).depth) / 2,
                draw: () => drawLine3D(...p0, ...pu, color, visU ? width : Math.max(0.55, width * 0.62), dashed || !visU, visU ? 1 : 0.4),
              });
            }
          }
        }
      }
    }

    // Sort globally: hidden edges -> faces -> visible edges -> text, back-to-front inside each layer
    ops.sort((a, b) => (a.layer !== b.layer ? a.layer - b.layer : a.depth - b.depth));
    for (const op of ops) op.draw();
  }

  return {
    isActive: () => mode3d,
    isPerspective: () => usePerspective,
    setPerspective: (val) => { usePerspective = Boolean(val); },
    togglePerspective: () => {
      usePerspective = !usePerspective;
      return usePerspective;
    },
    isSolid: () => solidMode,
    toggleSolid: () => {
      solidMode = !solidMode;
      return solidMode;
    },
    getDetail: () => detailScale,
    setDetail: (val) => {
      const n = Number(val);
      detailScale = Number.isFinite(n) && n > 0 ? Math.max(0.4, Math.min(2.5, n)) : 1;
    },
    getAxis: () => ({ ...world3d }),
    setAxis: (w) => {
      mode3d = true;
      world3d = w;
    },
    addItem: (it) => {
      mode3d = true;
      items3d.push(it);
    },
    reset: () => {
      mode3d = false;
      items3d = [];
      world3d = { xmin: -5, xmax: 5, ymin: -5, ymax: 5, zmin: -5, zmax: 5 };
    },
    getCamera: () => ({ yaw: camYaw, pitch: camPitch }),
    setCamera: (yaw, pitch) => {
      camYaw = yaw;
      camPitch = Math.max(-85, Math.min(85, pitch));
    },
    resetCamera: () => {
      camYaw = 38;
      camPitch = 24;
    },
    fitToContent: (padding = 1.35) => {
      if (!items3d.length) return false;
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let minZ = Infinity, maxZ = -Infinity;
      const include = (x, y, z) => {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      };
      for (const it of items3d) {
        if (it.kind === 'box') {
          include(it.x, it.y, it.z);
          include(it.x + it.dx, it.y + it.dy, it.z + it.dz);
        } else if (it.kind === 'cone' || it.kind === 'cylinder') {
          const rr = Math.abs(it.r || 0);
          include(it.x - rr, it.y - rr, it.z);
          include(it.x + rr, it.y + rr, it.z + (it.h || 0));
        } else if (it.kind === 'sphere') {
          const rr = Math.abs(it.r || 0);
          include(it.x - rr, it.y - rr, it.z - rr);
          include(it.x + rr, it.y + rr, it.z + rr);
        } else if (it.kind === 'pyramid') {
          const hs = Math.abs(it.b || 0) / 2;
          include(it.x - hs, it.y - hs, it.z);
          include(it.x + hs, it.y + hs, it.z + (it.h || 0));
        } else if (it.kind === 'torus') {
          const ext = Math.abs(it.R || 0) + Math.abs(it.r || 0);
          const rr = Math.abs(it.r || 0);
          include(it.x - ext, it.y - ext, it.z - rr);
          include(it.x + ext, it.y + ext, it.z + rr);
        } else if (it.kind === 'line' || it.kind === 'arrow') {
          include(it.x1, it.y1, it.z1);
          include(it.x2, it.y2, it.z2);
        } else if (it.kind === 'point' || it.kind === 'text') {
          include(it.x, it.y, it.z);
        }
      }
      if (!Number.isFinite(minX)) return false;
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const cz = (minZ + maxZ) / 2;
      const halfSpan = Math.max(1, maxX - minX, maxY - minY, maxZ - minZ) * 0.5 * padding;
      world3d = {
        xmin: Math.floor((cx - halfSpan) * 10) / 10,
        xmax: Math.ceil((cx + halfSpan) * 10) / 10,
        ymin: Math.floor((cy - halfSpan) * 10) / 10,
        ymax: Math.ceil((cy + halfSpan) * 10) / 10,
        zmin: Math.floor((cz - halfSpan) * 10) / 10,
        zmax: Math.ceil((cz + halfSpan) * 10) / 10,
      };
      return true;
    },
    render: render3D,
  };
}
