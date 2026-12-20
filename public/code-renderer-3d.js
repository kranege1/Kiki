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

function itemCenter(it) {
  if (it.kind === 'box') return [it.x + it.dx / 2, it.y + it.dy / 2, it.z + it.dz / 2];
  if (it.kind === 'cone' || it.kind === 'cylinder' || it.kind === 'pyramid') return [it.x, it.y, it.z + it.h / 2];
  if (it.kind === 'line') return [(it.x1 + it.x2) / 2, (it.y1 + it.y2) / 2, (it.z1 + it.z2) / 2];
  return [it.x, it.y, it.z];
}

export function createRenderer3D({ getCtx, getSize, getView, niceStep, formatTick, getTexts }) {
  let mode3d = false;
  let world3d = { xmin: -5, xmax: 5, ymin: -5, ymax: 5, zmin: -5, zmax: 5 };
  let camYaw = 38;
  let camPitch = 24;
  let items3d = [];

  function getScale() {
    const { W, H } = getSize();
    const { viewZoom } = getView();
    const span = Math.max(
      1,
      world3d.xmax - world3d.xmin,
      world3d.ymax - world3d.ymin,
      world3d.zmax - world3d.zmin
    );
    return (Math.min(W, H) * 0.62 * viewZoom) / span;
  }

  // Unit vector pointing FROM scene center TOWARD the viewer
  function cameraDir() {
    const yaw = (camYaw * Math.PI) / 180;
    const pitch = (camPitch * Math.PI) / 180;
    // Matches depth = (dx*sin(yaw) + dy*cos(yaw))*cos(pitch) + dz*sin(pitch)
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
    const scale = getScale();
    const yaw = (camYaw * Math.PI) / 180;
    const pitch = (camPitch * Math.PI) / 180;
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const rx = dx * Math.cos(yaw) - dy * Math.sin(yaw);
    const ry = dx * Math.sin(yaw) + dy * Math.cos(yaw);
    return {
      sx: W / 2 + (rx - viewPanX) * scale,
      sy: H / 2 - (dz * Math.cos(pitch) - ry * Math.sin(pitch) - viewPanY) * scale,
      depth: ry * Math.cos(pitch) + dz * Math.sin(pitch),
    };
  }

  function drawLine3D(x1, y1, z1, x2, y2, z2, color, width = 2, dashed = false, alpha = 1) {
    const ctx = getCtx();
    const p1 = project3D(x1, y1, z1);
    const p2 = project3D(x2, y2, z2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.6, width);
    ctx.setLineDash(dashed ? [6, 5] : []);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
    ctx.restore();
  }

  function drawPoly3D(pts, fillColor, alpha) {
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
    ctx.restore();
  }

  // Draws a 3D circle with automatic front/back visibility splitting
  function drawRing3D(cx, cy, cz, r, plane, color, width = 2, forceDashed = false, forceSolid = false, segs = 48) {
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
      ctx.lineWidth = isHidden ? Math.max(0.8, width * 0.68) : Math.max(0.8, width);
      ctx.setLineDash(isHidden ? [5, 5] : []);
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderPolyhedron(verts, faces, color, width, dashed, filled, toCam) {
    // Determine which faces point toward the viewer
    const faceInfo = faces.map((idx) => {
      const p0 = verts[idx[0]];
      const p1 = verts[idx[1]];
      const p2 = verts[idx[2]];
      const n = norm3(cross3(sub3(p1, p0), sub3(p2, p0)));
      const front = dot3(n, toCam) > 1e-5;
      const center = idx.reduce(
        (acc, vi) => [acc[0] + verts[vi][0] / idx.length, acc[1] + verts[vi][1] / idx.length, acc[2] + verts[vi][2] / idx.length],
        [0, 0, 0]
      );
      const depth = project3D(center[0], center[1], center[2]).depth;
      return { idx, n, front, depth };
    });

    // Build edge -> visibility map (visible if at least one adjacent face is front-facing)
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

    // 1. Draw hidden (back-only) edges first, dashed & lighter
    for (const [a, b, key] of edgeList) {
      if (!edgeVisible.get(key)) {
        drawLine3D(...verts[a], ...verts[b], color, Math.max(0.9, width * 0.68), true, 0.52);
      }
    }

    // 2. If filled, draw front-facing faces sorted back-to-front with subtle shading
    if (filled) {
      const lightDir = norm3([0.45, 0.65, 0.6]);
      const fronts = faceInfo.filter((f) => f.front).sort((a, b) => a.depth - b.depth);
      for (const f of fronts) {
        const brightness = Math.max(0, dot3(f.n, lightDir));
        const alpha = 0.14 + brightness * 0.2;
        drawPoly3D(f.idx.map((vi) => verts[vi]), color, alpha);
      }
    }

    // 3. Draw visible (front) edges on top, crisp & solid
    for (const [a, b, key] of edgeList) {
      if (edgeVisible.get(key)) {
        drawLine3D(...verts[a], ...verts[b], color, width, dashed, 1);
      }
    }
  }

  function render3D() {
    const ctx = getCtx();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const toCam = cameraDir();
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

    // Painter's Algorithm: sort primitives back-to-front by camera depth
    const sorted = items3d
      .map((it) => {
        const c = itemCenter(it);
        return { it, depth: project3D(c[0], c[1], c[2]).depth };
      })
      .sort((a, b) => a.depth - b.depth);

    for (const { it } of sorted) {
      if (it.kind === 'line') {
        drawLine3D(it.x1, it.y1, it.z1, it.x2, it.y2, it.z2, it.color, it.width, it.dashed);
      } else if (it.kind === 'arrow') {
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
      } else if (it.kind === 'point') {
        const p = project3D(it.x, it.y, it.z);
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(3, it.width), 0, Math.PI * 2);
        ctx.fill();
      } else if (it.kind === 'text') {
        const p = project3D(it.x, it.y, it.z);
        ctx.font = '600 14px -apple-system, "Segoe UI", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const w = ctx.measureText(it.text).width;
        ctx.fillStyle = 'rgba(255,253,249,0.85)';
        ctx.fillRect(p.sx - 3, p.sy - 9, w + 6, 18);
        ctx.fillStyle = it.color;
        ctx.fillText(it.text, p.sx, p.sy);
      } else if (it.kind === 'box') {
        const { x, y, z, dx, dy, dz, color, width, dashed, filled } = it;
        const v = [
          [x, y, z], [x + dx, y, z], [x + dx, y + dy, z], [x, y + dy, z],
          [x, y, z + dz], [x + dx, y, z + dz], [x + dx, y + dy, z + dz], [x, y + dy, z + dz],
        ];
        // Outward-facing CCW vertex winding (right-handed Z-up)
        const faces = [
          [0, 3, 2, 1], // bottom (-z)
          [4, 5, 6, 7], // top (+z)
          [0, 1, 5, 4], // -y side
          [2, 3, 7, 6], // +y side
          [1, 2, 6, 5], // +x side
          [3, 0, 4, 7], // -x side
        ];
        renderPolyhedron(v, faces, color, width, dashed, filled, toCam);
      } else if (it.kind === 'pyramid') {
        const { x, y, z, b, h, color, width, dashed, filled } = it;
        const hs = b / 2;
        const v = [
          [x - hs, y - hs, z],
          [x + hs, y - hs, z],
          [x + hs, y + hs, z],
          [x - hs, y + hs, z],
          [x, y, z + h], // apex
        ];
        const faces = [
          [0, 3, 2, 1], // base (-z)
          [0, 1, 4],    // -y side
          [1, 2, 4],    // +x side
          [2, 3, 4],    // +y side
          [3, 0, 4],    // -x side
        ];
        renderPolyhedron(v, faces, color, width, dashed, filled, toCam);
      } else if (it.kind === 'cone') {
        const { x, y, z, r, h, color, width, dashed, filled } = it;
        const viewingFromBelow = toCam[2] < -1e-4;
        if (filled) {
          const segs = 24;
          if (viewingFromBelow) {
            const basePts = [];
            for (let i = 0; i < segs; i += 1) {
              const a = (i / segs) * Math.PI * 2;
              basePts.push([x + r * Math.cos(a), y + r * Math.sin(a), z]);
            }
            drawPoly3D(basePts, color, 0.22);
          }
          for (let i = 0; i < segs; i += 1) {
            const a1 = (i / segs) * Math.PI * 2;
            const a2 = ((i + 1) / segs) * Math.PI * 2;
            const mid = (a1 + a2) / 2;
            const n = norm3([Math.cos(mid) * h, Math.sin(mid) * h, r]);
            if (dot3(n, toCam) > 0) {
              drawPoly3D(
                [[x + r * Math.cos(a1), y + r * Math.sin(a1), z], [x + r * Math.cos(a2), y + r * Math.sin(a2), z], [x, y, z + h]],
                color,
                0.18
              );
            }
          }
        }
        drawRing3D(x, y, z, r, 'xy', color, width, dashed, viewingFromBelow);
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2;
          const front = dot3([Math.cos(a), Math.sin(a), 0], toCam) >= 0;
          drawLine3D(
            x + r * Math.cos(a), y + r * Math.sin(a), z,
            x, y, z + h,
            color,
            front ? width : Math.max(0.85, width * 0.65),
            dashed || !front,
            front ? 1 : 0.5
          );
        }
      } else if (it.kind === 'cylinder') {
        const { x, y, z, r, h, color, width, dashed, filled } = it;
        const topVisible = toCam[2] >= 0;
        if (filled) {
          const segs = 24;
          for (let i = 0; i < segs; i += 1) {
            const a1 = (i / segs) * Math.PI * 2;
            const a2 = ((i + 1) / segs) * Math.PI * 2;
            const mid = (a1 + a2) / 2;
            if (dot3([Math.cos(mid), Math.sin(mid), 0], toCam) > 0) {
              drawPoly3D(
                [
                  [x + r * Math.cos(a1), y + r * Math.sin(a1), z],
                  [x + r * Math.cos(a2), y + r * Math.sin(a2), z],
                  [x + r * Math.cos(a2), y + r * Math.sin(a2), z + h],
                  [x + r * Math.cos(a1), y + r * Math.sin(a1), z + h],
                ],
                color,
                0.18
              );
            }
          }
          const capZ = topVisible ? z + h : z;
          const capPts = [];
          for (let i = 0; i < segs; i += 1) {
            const a = (i / segs) * Math.PI * 2;
            capPts.push([x + r * Math.cos(a), y + r * Math.sin(a), capZ]);
          }
          drawPoly3D(capPts, color, 0.28);
        }
        drawRing3D(x, y, z, r, 'xy', color, width, dashed, !topVisible);
        drawRing3D(x, y, z + h, r, 'xy', color, width, dashed, topVisible);
        for (let i = 0; i < 4; i += 1) {
          const a = (i / 4) * Math.PI * 2;
          const front = dot3([Math.cos(a), Math.sin(a), 0], toCam) >= 0;
          drawLine3D(
            x + r * Math.cos(a), y + r * Math.sin(a), z,
            x + r * Math.cos(a), y + r * Math.sin(a), z + h,
            color,
            front ? width : Math.max(0.85, width * 0.65),
            dashed || !front,
            front ? 1 : 0.5
          );
        }
      } else if (it.kind === 'sphere') {
        const { x, y, z, r, color, width, dashed, filled } = it;
        if (filled) {
          const pc = project3D(x, y, z);
          const pr = r * getScale();
          ctx.save();
          ctx.globalAlpha = 0.2;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(pc.sx, pc.sy, Math.max(1, pr), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        drawRing3D(x, y, z, r, 'xy', color, width, dashed, false);
        drawRing3D(x, y, z, r, 'xz', color, width, dashed, false);
        drawRing3D(x, y, z, r, 'yz', color, width, dashed, false);
      }
    }

    // Always draw Legend overlay on top-left in 3D mode too
    const legendTexts = getTexts().filter((t) => t.isLegend);
    if (legendTexts.length) {
      ctx.font = '600 13px -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const lineH = 19, padX = 10, padY = 8;
      const maxW = legendTexts.reduce((m, t) => Math.max(m, ctx.measureText(t.text).width), 0);
      ctx.fillStyle = 'rgba(255, 253, 249, 0.92)';
      ctx.strokeStyle = 'rgba(90, 83, 76, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(10, 10, maxW + padX * 2, legendTexts.length * lineH + padY * 2, 10);
      ctx.fill();
      ctx.stroke();
      legendTexts.forEach((t, idx) => {
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, 10 + padX, 10 + padY + idx * lineH + lineH / 2);
      });
    }
  }

  return {
    isActive: () => mode3d,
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
    render: render3D,
  };
}
