/* --------------------------- KI-Hilfe panel -------------------------- */
import { buildEditPrompt, splitAnswer, diffLines, hasLineNumbers, stripLineNumbers, SYNTAX_REFERENCE } from '/code-assist.js';

const AI_HISTORY_KEY = 'ks_ai_history';
const AI_HISTORY_MAX = 12;

function computeLineDiff(oldText, newText) {
  const a = String(oldText || '').split('\n');
  const b = String(newText || '').split('\n');
  const m = a.length;
  const n = b.length;
  // Fast guard for huge files
  if (m * n > 90000) {
    return b.map((line, i) => ({ type: a[i] === line ? 'same' : 'add', line }));
  }
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', line: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: 'del', line: a[i] });
      i += 1;
    } else {
      out.push({ type: 'add', line: b[j] });
      j += 1;
    }
  }
  while (i < m) out.push({ type: 'del', line: a[i++] });
  while (j < n) out.push({ type: 'add', line: b[j++] });
  return out;
}

function renderDiffInto(container, oldText, newText) {
  const ops = computeLineDiff(oldText, newText);
  container.innerHTML = '';
  container.classList.add('ai-diff-view');
  for (const op of ops) {
    const row = document.createElement('div');
    row.className = `ai-diff-line ai-diff-${op.type}`;
    const prefix = op.type === 'add' ? '+ ' : op.type === 'del' ? '− ' : '  ';
    row.textContent = prefix + op.line;
    container.append(row);
  }
}

export function setupAI({
  editor,
  aiPrompt,
  aiSend,
  aiStatus,
  aiPreview,
  aiExplain,
  aiCode,
  aiApply,
  aiRetry,
  aiDiscard,
  aiHistory,
  aiExamples,
  aiSplit,
  aiExplainTitle,
  proposalBanner,
  hideSuggestions,
  updateGutter,
  updateHighlight,
  updateParamHint,
  refreshEditor,
  runProgram,
  getSource,
}) {
  const readSource = () => (typeof getSource === 'function' ? getSource() : editor.value);
  let proposal = null;
  let diffPreview = null;
  let lastInstruction = '';
  const aiModeInputs = document.querySelectorAll('input[name="aiMode"]');

  function setAiStatus(text, error = false) {
    aiStatus.textContent = text || '';
    aiStatus.classList.toggle('err', error);
  }

  async function readAnswer(response) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let index;
      while ((index = buffer.indexOf('\n\n')) !== -1) {
        const chunk = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        const line = chunk.split('\n').find((l) => l.startsWith('data:'));
        if (!line) continue;
        let event;
        try {
          event = JSON.parse(line.slice(5).trim());
        } catch {
          continue;
        }
        if (event.type === 'delta') text += event.text;
        if (event.type === 'error') throw new Error(event.error || 'Unbekannter Fehler');
      }
    }
    return text;
  }

  function loadHistory() {
    try {
      const list = JSON.parse(localStorage.getItem(AI_HISTORY_KEY) || '[]');
      return Array.isArray(list) ? list.filter((item) => typeof item === 'string' && item.trim()) : [];
    } catch {
      return [];
    }
  }

  function renderHistory() {
    if (!aiHistory) return;
    const list = loadHistory();
    aiHistory.innerHTML = '';
    if (!list.length) {
      aiHistory.hidden = true;
      return;
    }
    aiHistory.hidden = false;
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Letzte Anfragen …';
    aiHistory.append(placeholder);
    for (const item of list) {
      const option = document.createElement('option');
      option.value = item;
      option.textContent = item.length > 90 ? `${item.slice(0, 90)}…` : item.replace(/\s+/g, ' ');
      aiHistory.append(option);
    }
    aiHistory.value = '';
  }

  function rememberInstruction(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    const list = loadHistory().filter((item) => item !== clean);
    list.unshift(clean);
    try {
      localStorage.setItem(AI_HISTORY_KEY, JSON.stringify(list.slice(0, AI_HISTORY_MAX)));
    } catch {}
    renderHistory();
  }

  function resizePrompt() {
    aiPrompt.style.height = 'auto';
    aiPrompt.style.height = `${Math.min(132, Math.max(42, aiPrompt.scrollHeight))}px`;
  }

  function aiModeValue() {
    return document.querySelector('input[name="aiMode"]:checked')?.value || 'edit';
  }

  function getChildId() {
    return localStorage.getItem('ks_child_id');
  }

  async function askQuestion(question) {
    const childId = getChildId();
    if (!childId) {
      setAiStatus('Bitte zuerst im Chat ein Profil wählen – dann klappt es mit der KI-Hilfe.', true);
      return;
    }
    aiSend.disabled = true;
    setAiStatus('Kiki antwortet …');
    try {
      const source = String(readSource() || '').trim();
      const statusText = String(document.getElementById('status')?.textContent || '').trim();
      const outText = String(document.getElementById('out')?.textContent || '').trim().slice(-800);
      const contextParts = [];
      if (source) {
        contextParts.push(
          '--- AKTUELLER CODE IM EDITOR (nur Kontext, antworte nur mit Text außer das Kind bittet um Code) ---',
          source.slice(0, 4000),
          '--- CODE ENDE ---'
        );
      }
      if (statusText) contextParts.push(`Letzte Status-/Fehlermeldung: ${statusText}`);
      if (outText) contextParts.push(`Letzte Ausgabe:\n${outText}`);

      const message = [
        'Du beantwortest eine Frage zum Kiki-BASIC-Dialekt.',
        'Hier ist die genaue Sprachreferenz – antworte nur mit Befehlen, die darin vorkommen:',
        '',
        SYNTAX_REFERENCE,
        ...(contextParts.length ? ['', ...contextParts] : []),
        '',
        `Frage: ${question}`,
      ].join('\n');

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ childId, message, displayMessage: question, maxTokens: 900 }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setAiStatus(data.error || 'Kiki antwortet gerade nicht. Versuch es nochmal.', true);
        return;
      }
      const answer = await readAnswer(response);
      // If Kiki replied with a code block even in "Fragen" mode, open it directly as a red/green diff proposal
      if (splitAnswer(answer).code) {
        showProposal(answer, editor.value);
      } else {
        showAnswer(answer);
      }
    } catch {
      setAiStatus('Verbindung fehlgeschlagen. Bitte nochmal versuchen.', true);
    } finally {
      aiSend.disabled = false;
    }
  }

  function showAnswer(answer) {
    proposal = null;
    diffPreview = null;
    if (proposalBanner) proposalBanner.hidden = true;
    if (aiSplit) aiSplit.classList.add('single');
    if (aiExplainTitle) aiExplainTitle.textContent = 'Kikis Antwort';
    aiPreview.hidden = false;
    aiExplain.textContent = String(answer || '').trim() || 'Kiki hat keine Antwort geschickt.';
    aiCode.textContent = '';
    aiApply.hidden = true;
    aiRetry.hidden = false;
    aiDiscard.textContent = 'Schließen';
    setAiStatus('Antwort von Kiki.');
  }

  async function requestEdit(strong = false) {
    if (proposal) return;
    let instruction = aiPrompt.value.trim();
    if (!instruction) {
      setAiStatus('Schreib zuerst, was du wissen oder ändern möchtest.', true);
      aiPrompt.focus();
      return;
    }
    rememberInstruction(instruction);
    if (aiModeValue() === 'ask') {
      lastInstruction = instruction;
      askQuestion(instruction);
      return;
    }
    const childId = getChildId();
    if (!childId) {
      setAiStatus('Bitte zuerst im Chat ein Profil wählen – dann klappt es mit der KI-Hilfe.', true);
      return;
    }

    const fresh = !editor.value.trim() || aiModeValue() === 'new';
    lastInstruction = instruction;
    if (strong) {
      instruction += '\n\nWichtig: Antworte mit einem kurzen Satz Erklärung und dann genau einem Codeblock.';
    }
    const source = readSource();
    const displayInstruction = aiPrompt.value.trim();
    const prompt = buildEditPrompt(source, instruction, { fresh });
    aiSend.disabled = true;
    aiPreview.hidden = true;
    proposal = null;
    diffPreview = null;
    setAiStatus('Kiki denkt nach …');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ childId, message: prompt, displayMessage: displayInstruction, maxTokens: 1500 }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        if (data.code === 'locked') {
          setAiStatus('Bitte zuerst im Chat mit Passwort anmelden.', true);
        } else if (data.code === 'time-limit' || data.code === 'message-limit') {
          setAiStatus(data.error || 'Für heute ist das Budget aufgebraucht.', true);
        } else {
          setAiStatus(data.error || 'Das hat nicht geklappt.', true);
        }
        return;
      }

      const answer = await readAnswer(response);
      showProposal(answer, source);
    } catch (err) {
      setAiStatus('Verbindung fehlgeschlagen: ' + err.message, true);
    } finally {
      aiSend.disabled = Boolean(proposal);
    }
  }

  function showProposal(answer, source) {
    if (aiSplit) aiSplit.classList.remove('single');
    if (aiExplainTitle) aiExplainTitle.textContent = 'Kikis Erklärung';
    const { explanation, code } = splitAnswer(answer);
    if (!code) {
      proposal = null;
      diffPreview = null;
      aiPreview.hidden = false;
      aiExplain.textContent = explanation || 'Kiki hat nur Text geschickt.';
      aiCode.textContent = '(kein Programm im Codeblock)';
      aiApply.hidden = true;
      aiRetry.hidden = false;
      if (proposalBanner) proposalBanner.hidden = true;
      aiDiscard.textContent = 'Schließen';
      setAiStatus('Kiki hat kein Programm zurückgegeben – hier steht, was sie geschrieben hat.', true);
      aiSend.disabled = false;
      return;
    }
    aiApply.hidden = false;
    aiRetry.hidden = true;
    aiDiscard.textContent = 'Verwerfen';

    let cleaned = code;
    if (!hasLineNumbers(source)) cleaned = stripLineNumbers(cleaned);

    const diff = diffLines(source, cleaned);
    proposal = { original: source, code: cleaned };

    // A completely new program would paint every line green – that is just noise.
    const sourceLines = source.split('\n').filter((line) => line.trim()).length;
    const wholeRewrite =
      sourceLines > 0 && diff.changed.length > Math.max(5, Math.ceil(sourceLines * 0.6));
    diffPreview = wholeRewrite ? null : new Set(diff.changed);

    editor.value = cleaned;
    editor.readOnly = true;
    if (proposalBanner) proposalBanner.hidden = false;
    aiExplain.textContent = explanation || 'Kiki hat den Code angepasst.';
    renderDiffInto(aiCode, source, cleaned);
    aiPreview.hidden = false;

    hideSuggestions();
    updateGutter();
    updateHighlight();
    updateParamHint();
    setAiStatus(
      diff.changed.length === 0
        ? 'Kiki sieht keinen Unterschied – der Code bleibt gleich.'
        : wholeRewrite
          ? `Vorschlag für ein neues Programm – ${cleaned.split('\n').length} Zeilen.`
          : `Vorschlag bereit – ${diff.changed.length === 1 ? '1 Zeile' : diff.changed.length + ' Zeilen'} geändert.`
    );
    aiSend.disabled = true;
  }

  function endProposal() {
    proposal = null;
    diffPreview = null;
    editor.readOnly = false;
    aiPreview.hidden = true;
    aiApply.hidden = false;
    aiRetry.hidden = true;
    aiDiscard.textContent = 'Verwerfen';
    aiSend.disabled = false;
    if (proposalBanner) proposalBanner.hidden = true;
    if (aiSplit) aiSplit.classList.remove('single');
    if (aiExplainTitle) aiExplainTitle.textContent = 'Kikis Erklärung';
  }

  function updateAiMode() {
    const mode = aiModeValue();
    aiSend.textContent = mode === 'new' ? 'Erstellen' : mode === 'ask' ? 'Fragen' : 'Ändern';
    aiPrompt.placeholder =
      mode === 'new'
        ? 'Was soll Kiki bauen?'
        : mode === 'ask'
          ? 'Was möchtest du wissen?'
          : 'Was soll geändert werden?';
    if (aiExamples) aiExamples.hidden = mode !== 'ask';
  }

  aiSend.addEventListener('click', () => requestEdit(false));
  for (const input of aiModeInputs) {
    input.addEventListener('change', updateAiMode);
  }
  for (const button of aiExamples.querySelectorAll('button[data-q]')) {
    button.addEventListener('click', () => {
      aiPrompt.value = button.dataset.q;
      resizePrompt();
      aiPrompt.focus();
    });
  }
  updateAiMode();

  aiRetry.addEventListener('click', () => {
    aiPreview.hidden = true;
    aiRetry.hidden = true;
    aiApply.hidden = false;
    aiDiscard.textContent = 'Verwerfen';
    aiPrompt.value = lastInstruction;
    requestEdit(true);
  });
  aiPrompt.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      requestEdit(false);
    }
  });
  aiPrompt.addEventListener('input', resizePrompt);
  aiHistory.addEventListener('change', () => {
    if (!aiHistory.value) return;
    aiPrompt.value = aiHistory.value;
    resizePrompt();
    aiPrompt.focus();
  });
  renderHistory();
  resizePrompt();

  aiApply.addEventListener('click', () => {
    if (!proposal) return;
    endProposal();
    setAiStatus('Übernommen und gestartet.');
    refreshEditor();
    runProgram();
  });
  aiDiscard.addEventListener('click', () => {
    if (proposal) editor.value = proposal.original;
    endProposal();
    setAiStatus('Vorschlag verworfen.');
    refreshEditor();
  });

  return {
    hasProposal: () => Boolean(proposal),
    getDiffPreview: () => diffPreview,
    endProposal,
  };
}
