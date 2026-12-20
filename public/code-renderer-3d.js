/* ------------------------- 3D Canvas Renderer ------------------------ */

export function createRenderer3D({ getCtx, getSize, getView, niceStep, formatTick, getTexts }) {
  let mode3d = false;
  let world3d = { xmin: -5, xmax: 5, ymin: -5, ymax: 5, zmin: -5, zmax: 5 };
  let camYaw = 38;
  let camPitch = 24;
  let items3d = [];

  function project3D(x, y, z) {
    const { W, H } = getSize();
    const { viewZoom, viewPanX, viewPanY } = getView();
    const cx = (world3d.xmin + world3d.xmax) / 2;
    const cy = (world3d.ymin + world3d.ymax) / 2;
    const cz = (world3d.zmin + world3d.zmax) / 2;
    const span = Math.max(
      1,
      world3d.xmax - world3d.xmin,
      world3d.ymax - world3d.ymin,
      world3d.zmax - world3d.zmin
    );
    const scale = (Math.min(W, H) * 0.62 * viewZoom) / span;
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
    };
  }

  function drawLine3D(x1, y1, z1, x2, y2, z2, color, width = 2, dashed = false) {
    const ctx = getCtx();
    const p1 = project3D(x1, y1, z1);
    const p2 = project3D(x2, y2, z2);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.6, width);
    ctx.setLineDash(dashed ? [7, 5] : []);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawRing3D(cx, cy, cz, r, plane, color, width = 2, dashed = false, segs = 36) {
    const ctx = getCtx();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.6, width);
    ctx.setLineDash(dashed ? [7, 5] : []);
    ctx.beginPath();
    for (let i = 0; i <= segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      let x = cx, y = cy, z = cz;
      if (plane === 'xy') { x += r * Math.cos(a); y += r * Math.sin(a); }
      else if (plane === 'xz') { x += r * Math.cos(a); z += r * Math.sin(a); }
      else { y += r * Math.cos(a); z += r * Math.sin(a); }
      const p = project3D(x, y, z);
      if (i === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function render3D() {
    const ctx = getCtx();
    ctx.lineCap = 'round';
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

    // Render 3D primitives
    for (const it of items3d) {
      if (it.kind === 'line') {
        drawLine3D(it.x1, it.y1, it.z1, it.x2, it.y2, it.z2, it.color, it.width, it.dashed);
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
        const { x, y, z, dx, dy, dz, color, width, dashed } = it;
        const v = [
          [x, y, z], [x + dx, y, z], [x + dx, y + dy, z], [x, y + dy, z],
          [x, y, z + dz], [x + dx, y, z + dz], [x + dx, y + dy, z + dz], [x, y + dy, z + dz],
        ];
        const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
        for (const [a, b] of edges) drawLine3D(...v[a], ...v[b], color, width, dashed);
      } else if (it.kind === 'cone') {
        const { x, y, z, r, h, color, width, dashed } = it;
        drawRing3D(x, y, z, r, 'xy', color, width, dashed);
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2;
          drawLine3D(x + r * Math.cos(a), y + r * Math.sin(a), z, x, y, z + h, color, i % 2 === 0 ? width : Math.max(1, width * 0.6), i % 2 === 1 || dashed);
        }
      } else if (it.kind === 'cylinder') {
        const { x, y, z, r, h, color, width, dashed } = it;
        drawRing3D(x, y, z, r, 'xy', color, width, dashed);
        drawRing3D(x, y, z + h, r, 'xy', color, width, dashed);
        for (let i = 0; i < 4; i += 1) {
          const a = (i / 4) * Math.PI * 2;
          drawLine3D(x + r * Math.cos(a), y + r * Math.sin(a), z, x + r * Math.cos(a), y + r * Math.sin(a), z + h, color, width, dashed);
        }
      } else if (it.kind === 'sphere') {
        const { x, y, z, r, color, width, dashed } = it;
        drawRing3D(x, y, z, r, 'xy', color, width, dashed);
        drawRing3D(x, y, z, r, 'xz', color, width, dashed);
        drawRing3D(x, y, z, r, 'yz', color, width, dashed);
      } else if (it.kind === 'pyramid') {
        const { x, y, z, b, h, color, width, dashed } = it;
        const hs = b / 2;
        const base = [[x - hs, y - hs, z], [x + hs, y - hs, z], [x + hs, y + hs, z], [x - hs, y + hs, z]];
        const apex = [x, y, z + h];
        for (let i = 0; i < 4; i += 1) {
          drawLine3D(...base[i], ...base[(i + 1) % 4], color, width, dashed);
          drawLine3D(...base[i], ...apex, color, width, dashed);
        }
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
