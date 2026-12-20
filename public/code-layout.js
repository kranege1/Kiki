/* ------------------- Layout: Fullscreen & Splitters ------------------ */

const FS_EXPAND_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>';
const FS_EXIT_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>';

export function setupLayout({ onResize, onEditorFullscreen }) {
  const canvasStage = document.getElementById('canvasStage');
  const canvasFsBtn = document.getElementById('canvasFsBtn');
  const editorStage = document.getElementById('editorStage');
  const editorFsBtn = document.getElementById('editorFsBtn');
  const consoleStage = document.getElementById('consoleStage');
  const consoleFsBtn = document.getElementById('consoleFsBtn');

  function togglePaneFullscreen(stage, btn, active) {
    if (!stage || !btn) return;
    stage.classList.toggle('is-fullscreen', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.title = active ? 'Vollbild beenden' : 'Vollbild';
    btn.innerHTML = active ? FS_EXIT_SVG : FS_EXPAND_SVG;
    onResize?.();
  }

  function setCanvasFullscreen(active) {
    togglePaneFullscreen(canvasStage, canvasFsBtn, active);
  }

  if (canvasFsBtn) {
    canvasFsBtn.addEventListener('click', () =>
      setCanvasFullscreen(!canvasStage.classList.contains('is-fullscreen'))
    );
  }
  if (editorFsBtn && editorStage) {
    editorFsBtn.addEventListener('click', () => {
      togglePaneFullscreen(editorStage, editorFsBtn, !editorStage.classList.contains('is-fullscreen'));
      onEditorFullscreen?.();
    });
  }
  if (consoleFsBtn && consoleStage) {
    consoleFsBtn.addEventListener('click', () => {
      togglePaneFullscreen(consoleStage, consoleFsBtn, !consoleStage.classList.contains('is-fullscreen'));
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (canvasStage?.classList.contains('is-fullscreen')) setCanvasFullscreen(false);
    if (editorStage?.classList.contains('is-fullscreen')) togglePaneFullscreen(editorStage, editorFsBtn, false);
    if (consoleStage?.classList.contains('is-fullscreen')) togglePaneFullscreen(consoleStage, consoleFsBtn, false);
  });

  // Draggable splitters (horizontal & vertical) persisted in localStorage
  const codeGrid = document.getElementById('codeGrid');
  const codeSide = document.getElementById('codeSide');
  const splitV = document.getElementById('splitV');
  const splitH = document.getElementById('splitH');

  const savedSplitX = localStorage.getItem('ks_code_split_x');
  if (savedSplitX && codeGrid) codeGrid.style.setProperty('--split-x', savedSplitX);
  const savedSplitY = localStorage.getItem('ks_code_split_y');
  if (savedSplitY && codeSide) codeSide.style.setProperty('--split-y', savedSplitY);

  if (splitV && codeGrid) {
    let draggingV = false;
    splitV.addEventListener('pointerdown', (e) => {
      draggingV = true;
      splitV.classList.add('is-dragging');
      splitV.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });
    splitV.addEventListener('pointermove', (e) => {
      if (!draggingV) return;
      const rect = codeGrid.getBoundingClientRect();
      const pct = Math.max(25, Math.min(75, ((e.clientX - rect.left) / rect.width) * 100));
      const val = `${pct.toFixed(1)}%`;
      codeGrid.style.setProperty('--split-x', val);
      localStorage.setItem('ks_code_split_x', val);
    });
    const stopV = () => {
      draggingV = false;
      splitV.classList.remove('is-dragging');
    };
    splitV.addEventListener('pointerup', stopV);
    splitV.addEventListener('pointercancel', stopV);
  }

  if (splitH && codeSide) {
    let draggingH = false;
    splitH.addEventListener('pointerdown', (e) => {
      draggingH = true;
      splitH.classList.add('is-dragging');
      splitH.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });
    splitH.addEventListener('pointermove', (e) => {
      if (!draggingH) return;
      const rect = codeSide.getBoundingClientRect();
      const pct = Math.max(25, Math.min(82, ((e.clientY - rect.top) / rect.height) * 100));
      const val = `${pct.toFixed(1)}%`;
      codeSide.style.setProperty('--split-y', val);
      localStorage.setItem('ks_code_split_y', val);
    });
    const stopH = () => {
      draggingH = false;
      splitH.classList.remove('is-dragging');
    };
    splitH.addEventListener('pointerup', stopH);
    splitH.addEventListener('pointercancel', stopH);
  }

  return { setCanvasFullscreen };
}
