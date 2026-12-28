/* ----------------------------- Debugger ------------------------------ */
import { runBasic, BasicError } from '/basic.js';

export function setupDebugger({
  editor,
  highlight,
  gutter,
  bpLayer,
  editorArea,
  varTip,
  dbgContinue,
  dbgStep,
  dbgPause,
  dbgStop,
  dbgMark,
  dbgStatus,
  debugVars,
  debugVarList,
  output,
  appendOutput,
  setStatus,
  lineNumberLabels,
  updateHighlight,
  runValidation,
  hasErrors,
  resetScene,
  handlers,
  ui,
  hasProposal,
  onRunStateChange,
  onFormSession,
}) {
  const reportState = (state, text, perf = null) => {
    if (typeof onRunStateChange === 'function') onRunStateChange(state, text, perf);
  };
  const breakpoints = new Set();
  let debugSession = null;
  let debugLine = null;
  let debugRunning = false;
  let debugPauseRequested = false;
  let debugWaitingKey = false;

  function currentUI() {
    return typeof ui === 'function' ? ui() : ui;
  }

  async function sleepSlice(ms) {
    let remaining = Math.max(0, ms || 0);
    if (remaining <= 60) {
      await new Promise((resolve) => setTimeout(resolve, remaining));
      return;
    }
    while (remaining > 0 && debugSession && !debugPauseRequested) {
      const slice = Math.min(remaining, 50);
      await new Promise((resolve) => setTimeout(resolve, slice));
      remaining -= slice;
    }
  }

  async function awaitKeyIfNeeded(snap) {
    const uiCtl = currentUI();
    if (!snap?.waitingKey || !uiCtl?.waitKey) return { status: 'skip', key: null };
    refreshDebugView(snap, 'Warte auf Tastendruck…');
    debugWaitingKey = true;
    const pressed = await uiCtl.waitKey();
    debugWaitingKey = false;
    if (!debugSession || debugPauseRequested || pressed === null) {
      return { status: 'break', key: null };
    }
    debugSession.supplyKey?.(pressed);
    return { status: 'continue', key: pressed };
  }

  function debugLineHeight() {
    return parseFloat(getComputedStyle(editor).lineHeight) || 23;
  }

  function debugPaddingTop() {
    return parseFloat(getComputedStyle(editor).paddingTop) || 14;
  }

  function lineLabelFor(index) {
    if (index === null || index === undefined) return '?';
    return lineNumberLabels()[index] || String(index + 1);
  }

  function renderDebugLayer() {
    if (!bpLayer) return;
    bpLayer.innerHTML = '';
    const lh = debugLineHeight();
    const pad = debugPaddingTop();
    const height = bpLayer.clientHeight || 0;

    const place = (className, index, text) => {
      const top = pad + index * lh - editor.scrollTop;
      if (top < -lh || (height && top > height)) return;
      const marker = document.createElement('span');
      marker.className = className;
      marker.style.top = `${top + 4}px`;
      if (text) marker.textContent = text;
      bpLayer.append(marker);
    };

    for (const index of breakpoints) place('bp-dot', index);
    if (debugLine !== null) place('dbg-arrow', debugLine, '▶');
  }

  function toggleBreakpoint(index) {
    if (index === null || index === undefined || index < 0) return;
    if (!lineNumberLabels()[index]) return;
    if (breakpoints.has(index)) breakpoints.delete(index);
    else breakpoints.add(index);
    renderDebugLayer();
  }

  function caretLine() {
    return editor.value.slice(0, editor.selectionStart).split('\n').length - 1;
  }

  function renderVariables(variables) {
    if (!debugVarList) return;
    debugVarList.innerHTML = '';
    for (const variable of variables) {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.className = 'vname';
      name.textContent = variable.name;
      const kind = document.createElement('span');
      kind.className = 'vkind';
      kind.textContent = variable.kind;
      const value = document.createElement('span');
      value.textContent = variable.value;
      li.append(name, kind, value);
      if (variable.items?.length) {
        const sub = document.createElement('span');
        sub.className = 'vsub';
        sub.textContent = variable.items.join('   ');
        li.append(sub);
      }
      debugVarList.append(li);
    }
  }

  function handleDebugError(error) {
    if (error instanceof BasicError) {
      setStatus(`Zeile ${error.line ?? '?'}: ${error.message}`, true);
      dbgStatus.textContent = `Fehler in Zeile ${error.line ?? '?'}`;
    } else {
      setStatus('Da ist etwas schiefgelaufen: ' + error.message, true);
      dbgStatus.textContent = 'Fehler';
    }
  }

  function refreshDebugView(snap, message) {
    if (snap.error) {
      debugLine = null;
      updateHighlight();
      renderVariables(snap.variables);
      handleDebugError(snap.error);
      reportState('error', 'Fehler');
      return;
    }
    debugLine = snap.done ? null : snap.line;
    updateHighlight();
    renderVariables(snap.variables);
    if (snap.done) {
      const enteredForm = debugSession && onFormSession ? Boolean(onFormSession(debugSession)) : false;
      releaseDebugInteraction();
      if (enteredForm) {
        dbgStatus.textContent = 'Form aktiv (Debug) – ⏹ beendet.';
      } else {
        dbgStatus.textContent = 'Fertig.';
        const uiCtl = typeof ui === 'function' ? ui() : ui;
        uiCtl?.setRuntimeLocked?.(false);
        reportState('done', 'Fertig');
      }
    } else {
      acquireDebugInteraction();
      dbgStatus.textContent = message || `Pause bei Zeile ${lineLabelFor(snap.line)}`;
      reportState('paused', 'Pausiert');
    }
  }

  function acquireDebugInteraction() {
    highlight.style.pointerEvents = 'auto';
    highlight.style.zIndex = '3';
    editor.readOnly = true;
  }

  function releaseDebugInteraction() {
    highlight.style.pointerEvents = '';
    highlight.style.zIndex = '';
    editor.readOnly = Boolean(hasProposal());
    varTip.hidden = true;
  }

  function stopDebug(silent = false) {
    debugPauseRequested = true;
    debugRunning = false;
    debugWaitingKey = false;
    currentUI()?.cancelWaitKey?.();
    if (debugSession) {
      try { debugSession.stop(); } catch {}
      debugSession = null;
    }
    onFormSession?.(null);
    debugLine = null;
    releaseDebugInteraction();
    updateHighlight();
    if (debugVars) debugVars.hidden = true;
    if (dbgStatus && !silent) dbgStatus.textContent = 'Debugger gestoppt.';
    if (!silent) reportState('idle', 'Bereit');
    renderDebugLayer();
  }

  function startDebug() {
    stopDebug(true);
    runValidation();
    if (hasErrors()) {
      setStatus('Bitte zuerst die Fehler beheben.', true);
      return;
    }
    setStatus('');
    output.textContent = '';
    resetScene();
    const uiCtl = typeof ui === 'function' ? ui() : ui;
    uiCtl?.applyFormControls?.();
    uiCtl?.setDesignerActive?.(false);
    uiCtl?.setRuntimeLocked?.(true);
    try {
      const result = runBasic(editor.value, {
        onPrint: appendOutput,
        onClear: () => { output.textContent = ''; },
        onWarning: ({ line, message }) => setStatus(`Zeile ${line ?? '?'}: ${message}`, false, true),
        turtle: handlers,
        ui: uiCtl,
        ask: (message) => window.prompt(message, ''),
        maxSteps: 200000,
        maxOutput: 20000,
        debug: true,
      });
      debugSession = result.debug;
      debugPauseRequested = false;
      debugVars.hidden = false;
      refreshDebugView(debugSession.snapshot(), 'Bereit – F8 für den ersten Schritt.');
    } catch (error) {
      if (error instanceof BasicError) setStatus(`Zeile ${error.line ?? '?'}: ${error.message}`, true);
      else setStatus('Da ist etwas schiefgelaufen: ' + error.message, true);
    }
  }

  async function debugStep() {
    if (debugRunning || debugWaitingKey) return;
    if (!debugSession) {
      startDebug();
      if (!debugSession) return;
    }
    const cur = debugSession.snapshot();
    if (cur.waitingKey && currentUI()?.waitKey) {
      const res = await awaitKeyIfNeeded(cur);
      if (debugSession) {
        if (res.status === 'continue') {
          refreshDebugView(debugSession.snapshot(), `Taste „${res.key}“ übernommen – F8 für nächsten Schritt.`);
        } else {
          refreshDebugView(debugSession.snapshot(), 'Warten auf Tastendruck abgebrochen.');
        }
      }
      return;
    }
    const snap = debugSession.step();
    refreshDebugView(snap);
    if (snap.done) debugSession = null;
  }

  async function debugContinue() {
    if (debugRunning) return;
    if (!debugSession) {
      startDebug();
      if (!debugSession) return;
    }
    if (debugSession.snapshot().done) {
      startDebug();
      if (!debugSession) return;
    }

    debugRunning = true;
    debugPauseRequested = false;
    reportState('running', 'Läuft…');
    let counter = 0;
    let resumed = false;
    let pauseConsumed = false;
    let winStart = performance.now();
    let busyMs = 0;

    while (debugSession) {
      let before = debugSession.snapshot();
      if (before.done || debugPauseRequested) break;
      // At the breakpoint we are currently paused on, F5 continues past it.
      if (resumed && breakpoints.has(before.line)) break;

      if (before.waitingKey && currentUI()?.waitKey) {
        const res = await awaitKeyIfNeeded(before);
        if (res.status === 'break') break;
        reportState('running', 'Läuft…');
        before = debugSession.snapshot();
        if (before.done || debugPauseRequested) break;
      }
      if (before.pauseMs > 0 && !pauseConsumed) {
        pauseConsumed = true;
        await sleepSlice(before.pauseMs);
        if (!debugSession || debugPauseRequested) break;
      }
      resumed = true;
      pauseConsumed = false;

      const t0 = performance.now();
      const snap = debugSession.step();
      busyMs += performance.now() - t0;
      counter++;
      if (snap.error) {
        debugRunning = false;
        refreshDebugView(snap);
        return;
      }
      if (snap.done) {
        debugRunning = false;
        refreshDebugView(snap);
        debugSession = null;
        return;
      }
      if (breakpoints.has(snap.line)) break;
      if (snap.waitingKey && currentUI()?.waitKey) {
        const res = await awaitKeyIfNeeded(snap);
        if (res.status === 'break') break;
        reportState('running', 'Läuft…');
        continue;
      }
      if (snap.pauseMs > 0) {
        pauseConsumed = true;
        await sleepSlice(snap.pauseMs);
        if (!debugSession || debugPauseRequested) break;
        continue;
      }
      if (counter % 300 === 0) {
        const now = performance.now();
        if (now - winStart >= 220) {
          const cpuPct = Math.min(100, Math.round((busyMs / Math.max(1, now - winStart)) * 100));
          reportState('running', 'Läuft…', { cpuPct });
          winStart = now;
          busyMs = 0;
        }
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }

    debugRunning = false;
    if (debugSession) refreshDebugView(debugSession.snapshot());
  }

  function debugPause() {
    debugPauseRequested = true;
    if (debugWaitingKey) currentUI()?.cancelWaitKey?.();
    if (dbgStatus) dbgStatus.textContent = 'Pause angefordert…';
  }

  function debugWordAt(x, y) {
    if (!document.caretRangeFromPoint) return null;
    const range = document.caretRangeFromPoint(x, y);
    if (!range) return null;

    let node = range.startContainer;
    let offset = range.startOffset;
    let absolute = null;

    if (node === editor) {
      absolute = offset;
    } else {
      const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
      const lineEl = element?.closest?.('.hl-line');
      if (lineEl && lineEl.parentElement) {
        const lineIndex = [...lineEl.parentElement.children].indexOf(lineEl);
        let column = 0;
        const walker = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT);
        let found = false;
        while (walker.nextNode()) {
          if (walker.currentNode === node) {
            column += offset;
            found = true;
            break;
          }
          column += walker.currentNode.textContent.length;
        }
        if (found) {
          const lines = editor.value.split('\n');
          absolute = 0;
          for (let i = 0; i < lineIndex; i++) absolute += (lines[i] || '').length + 1;
          absolute += column;
        }
      }
    }

    if (absolute === null) return null;
    const text = editor.value;
    if (absolute > text.length) return null;

    let start = absolute;
    let end = absolute;
    while (start > 0 && /[A-Za-z0-9_ÄÖÜäöüß]/.test(text[start - 1])) start--;
    while (end < text.length && /[A-Za-z0-9_ÄÖÜäöüß]/.test(text[end])) end++;
    return end > start ? text.slice(start, end) : null;
  }

  dbgContinue.addEventListener('click', debugContinue);
  dbgStep.addEventListener('click', debugStep);
  dbgPause.addEventListener('click', debugPause);
  dbgStop.addEventListener('click', () => stopDebug(false));
  dbgMark.addEventListener('click', () => toggleBreakpoint(caretLine()));

  gutter.addEventListener('click', (event) => {
    const lh = debugLineHeight();
    const rect = gutter.getBoundingClientRect();
    const line = Math.floor((event.clientY - rect.top + gutter.scrollTop - debugPaddingTop()) / lh);
    toggleBreakpoint(line);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'F5') {
      event.preventDefault();
      if (event.shiftKey) stopDebug(false);
      else debugContinue();
    } else if (event.key === 'F8') {
      event.preventDefault();
      debugStep();
    } else if (event.key === 'F6') {
      event.preventDefault();
      debugPause();
    } else if (event.key === 'F9') {
      event.preventDefault();
      toggleBreakpoint(caretLine());
    }
  });

  editorArea.addEventListener('mousemove', (event) => {
    if (!debugSession || debugSession.snapshot().done) {
      varTip.hidden = true;
      return;
    }
    const word = debugWordAt(event.clientX, event.clientY);
    const info = word ? debugSession.lookup(word) : null;
    if (!info) {
      varTip.hidden = true;
      return;
    }
    varTip.textContent = info;
    varTip.hidden = false;
    varTip.style.left = `${Math.min(window.innerWidth - 120, event.clientX + 14)}px`;
    varTip.style.top = `${event.clientY + 18}px`;
  });

  editorArea.addEventListener('mouseleave', () => { varTip.hidden = true; });
  editorArea.addEventListener('wheel', (event) => {
    if (highlight.style.pointerEvents === 'auto') {
      editor.scrollTop += event.deltaY;
      event.preventDefault();
    }
  }, { passive: false });

  return {
    stopDebug,
    renderDebugLayer,
    getDebugLine: () => debugLine,
    isRunning: () => debugRunning,
  };
}
