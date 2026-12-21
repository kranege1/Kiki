/* --------------- Interactive Quiz Modal from any Kiki reply -------- */

async function readSseAnswer(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf('\n\n')) !== -1) {
      const chunk = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const line = chunk.split('\n').find((l) => l.startsWith('data:'));
      if (!line) continue;
      try {
        const evt = JSON.parse(line.slice(5).trim());
        if (evt.type === 'delta') text += evt.text;
        if (evt.type === 'error') throw new Error(evt.error || 'Fehler beim Quiz-Erstellen');
      } catch (e) {
        if (e.message && !e.message.includes('JSON')) throw e;
      }
    }
  }
  return text;
}

function extractBalancedObjects(str) {
  const objs = [];
  let inStr = false;
  let escaped = false;
  let depth = 0;
  let start = -1;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (inStr) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        objs.push(str.slice(start, i + 1));
        start = -1;
      }
    }
  }
  return objs;
}

function parseQuizJson(raw) {
  const s = String(raw || '').trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1].trim() : s)
    .replace(/,\s*([}\]])/g, '$1');
  const start = candidate.indexOf('[');
  const objStart = candidate.indexOf('{');
  let jsonStr = candidate;
  if (objStart >= 0 && (start < 0 || objStart < start)) {
    const objEnd = candidate.lastIndexOf('}');
    if (objEnd > objStart) jsonStr = candidate.slice(objStart, objEnd + 1);
  } else if (start >= 0) {
    const end = candidate.lastIndexOf(']');
    if (end > start) jsonStr = candidate.slice(start, end + 1);
  }

  let list = [];
  try {
    const parsed = JSON.parse(jsonStr);
    list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : [];
  } catch {
    // Fallback: salvage every valid individual question object even if one had bad quotes or output truncated
    for (const chunk of extractBalancedObjects(candidate)) {
      try {
        const obj = JSON.parse(chunk.replace(/,\s*}/g, '}'));
        if (obj && obj.q) list.push(obj);
      } catch {}
    }
    if (!list.length) {
      throw new Error('Kikis Quiz-Antwort war leider nicht lesbar. Bitte einfach nochmal versuchen!');
    }
  }
  return list
    .map((q) => {
      if (!q || !q.q) return null;
      if (q.type === 'input' || !Array.isArray(q.options) || q.options.length < 2) {
        const ans = String(q.answer ?? '').trim();
        if (!ans) return null;
        return {
          type: 'input',
          q: String(q.q).trim(),
          answer: ans,
          explain: String(q.explain || '').trim(),
        };
      }
      const options = q.options.slice(0, 4).map((o) => String(o).trim());
      let answer = Number(q.answer);
      if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) {
        const matchIdx = options.findIndex((o) => o.toLowerCase() === String(q.answer ?? '').trim().toLowerCase());
        answer = matchIdx >= 0 ? matchIdx : 0;
      }
      return {
        type: 'mc',
        q: String(q.q).trim(),
        options,
        answer,
        explain: String(q.explain || '').trim(),
      };
    })
    .filter(Boolean);
}

function normAnswer(v) {
  return String(v || '')
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ');
}

function closeExisting() {
  document.getElementById('kikiQuizOverlay')?.remove();
}

export async function openQuizFromText(sourceText, { childId } = {}) {
  closeExisting();
  const overlay = document.createElement('div');
  overlay.id = 'kikiQuizOverlay';
  overlay.className = 'quiz-overlay';

  const card = document.createElement('div');
  card.className = 'quiz-card';
  overlay.append(card);
  document.body.append(overlay);

  const onKey = (e) => {
    if (e.key === 'Escape') {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
    }
  };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
    }
  });

  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };

  const COUNT_KEY = 'ks_quiz_count';
  const savedCount = (() => {
    try { return localStorage.getItem(COUNT_KEY) || '10'; } catch { return '10'; }
  })();

  if (!childId) {
    card.innerHTML = `
      <div class="quiz-head">
        <strong>🎯 Kiki-Quiz</strong>
        <button type="button" class="quiz-close" aria-label="Schließen">✕</button>
      </div>
      <div class="quiz-body"><p>Bitte zuerst ein Profil wählen, damit Kiki das Quiz erstellen kann.</p></div>
    `;
    card.querySelector('.quiz-close').onclick = close;
    return;
  }

  let selectedCount = ['5', '10', '15', '20', 'all'].includes(savedCount) ? savedCount : '10';

  const startQuizGeneration = async (countChoice) => {
    try { localStorage.setItem(COUNT_KEY, countChoice); } catch {}
    const isAll = countChoice === 'all';
    const num = isAll ? 25 : Number(countChoice) || 10;
    const countInstruction = isAll
      ? 'Erstelle ALLE sinnvollen Fragen aus dem gesamten Text (so viele wie der Text hergibt, bis maximal 25 Fragen).'
      : `Erstelle genau ${num} abwechslungsreiche Fragen aus dem gesamten Text (wenn der Text weniger hergibt, so viele wie sinnvoll möglich).`;
    const maxTokens = isAll ? 6000 : Math.min(6000, Math.max(1800, num * 280));

    card.innerHTML = `
      <div class="quiz-head">
        <strong>🎯 Kiki-Quiz</strong>
        <button type="button" class="quiz-close" aria-label="Schließen">✕</button>
      </div>
      <div class="quiz-body quiz-loading">
        <div class="quiz-spinner">🦊</div>
        <p>Kiki baut gerade dein Quiz (${isAll ? 'alle Fragen' : `${num} Fragen`}) …</p>
      </div>
    `;
    card.querySelector('.quiz-close').onclick = close;

    let questions = [];
    try {
      const prompt = [
        'Erstelle aus dem folgenden Arbeitsblatt / Text ein interaktives Quiz für Kinder.',
        'Antworte AUSSCHLIESSLICH mit einem gültigen JSON-Array (kein Text davor oder danach, keine Erklärungen außerhalb des JSON!).',
        'WICHTIG: Verwende innerhalb von Texten/Fragen/Antworten NIEMALS gerade doppelte Anführungszeichen (") – nutze stattdessen einfache (\') oder typografische („…“)!',
        'Jeder Eintrag hat genau dieses Format:',
        'Multiple-Choice: {"type":"mc","q":"Frage?","options":["A","B","C","D"],"answer":0,"explain":"Kurze freundliche Erklärung"}',
        'Lückentext/Eingabe (optional, z. B. für kurze Wörter oder Zahlen): {"type":"input","q":"Ergänze: ...","answer":"richtige Antwort","explain":"Kurze Erklärung"}',
        `Regeln: ${countInstruction} Nutze den gesamten Inhalt unten und halte \`answer\` bei mc als 0-basierten Index (0..3).`,
        '',
        '--- TEXT ---',
        String(sourceText || '').slice(0, 24000),
      ].join('\n');

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          childId,
          message: prompt,
          displayMessage: 'Quiz aus Arbeitsblatt erstellen',
          rawPrompt: true,
          maxTokens,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Quiz konnte nicht geladen werden.');
      }
      const raw = await readSseAnswer(res);
      questions = parseQuizJson(raw);
      if (!questions.length) throw new Error('Kiki hat keine Quiz-Fragen erkannt.');
    } catch (err) {
      const body = card.querySelector('.quiz-body');
      if (body) {
        body.className = 'quiz-body';
        body.innerHTML = `<p class="quiz-err">😕 ${String(err.message || err)}</p>`;
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'quiz-btn primary';
        retry.textContent = 'Nochmal versuchen';
        retry.onclick = () => startQuizGeneration(countChoice);
        body.append(retry);
      }
      return;
    }

    runQuiz(questions);
  };

  // Step 1: let the child choose how many questions they want
  const choices = [
    { id: '5', label: '5' },
    { id: '10', label: '10' },
    { id: '15', label: '15' },
    { id: '20', label: '20' },
    { id: 'all', label: 'Alle' },
  ];
  card.innerHTML = `
    <div class="quiz-head">
      <strong>🎯 Kiki-Quiz starten</strong>
      <button type="button" class="quiz-close" aria-label="Schließen">✕</button>
    </div>
    <div class="quiz-body quiz-setup">
      <p>Wie viele Fragen möchtest du beantworten?</p>
      <div class="quiz-count-row">
        ${choices.map((c) => `<button type="button" class="quiz-count-btn${c.id === selectedCount ? ' active' : ''}" data-count="${c.id}">${c.label}</button>`).join('')}
      </div>
      <div class="quiz-actions">
        <button type="button" class="quiz-btn primary" id="quizStartBtn">▶ Quiz starten</button>
        <button type="button" class="quiz-btn" id="quizCancelBtn">Abbrechen</button>
      </div>
    </div>
  `;
  card.querySelector('.quiz-close').onclick = close;
  card.querySelector('#quizCancelBtn').onclick = close;
  card.querySelectorAll('.quiz-count-btn').forEach((btn) => {
    btn.onclick = () => {
      selectedCount = btn.dataset.count;
      card.querySelectorAll('.quiz-count-btn').forEach((b) => b.classList.toggle('active', b === btn));
    };
  });
  card.querySelector('#quizStartBtn').onclick = () => startQuizGeneration(selectedCount);

  function runQuiz(questions) {
    let index = 0;
    let score = 0;
    let answered = false;

  function renderResults() {
    const pct = Math.round((score / questions.length) * 100);
    const stars = pct >= 90 ? '⭐⭐⭐' : pct >= 60 ? '⭐⭐' : '⭐';
    const msg =
      pct >= 90
        ? 'Fantastisch gemacht! Du bist ein echter Profi!'
        : pct >= 60
          ? 'Super! Das meiste hast du schon drauf.'
          : 'Guter Versuch! Spiel es gleich nochmal zum Üben.';

    card.innerHTML = `
      <div class="quiz-head">
        <strong>🎯 Quiz fertig!</strong>
        <button type="button" class="quiz-close" aria-label="Schließen">✕</button>
      </div>
      <div class="quiz-body quiz-results">
        <div class="quiz-stars">${stars}</div>
        <div class="quiz-score">${score} von ${questions.length} richtig (${pct}%)</div>
        <p>${msg}</p>
        <div class="quiz-actions">
          <button type="button" class="quiz-btn primary" id="quizRestart">🔁 Nochmal spielen</button>
          <button type="button" class="quiz-btn" id="quizDone">Schließen</button>
        </div>
      </div>
    `;
    card.querySelector('.quiz-close').onclick = close;
    card.querySelector('#quizDone').onclick = close;
    card.querySelector('#quizRestart').onclick = () => {
      index = 0;
      score = 0;
      answered = false;
      renderQuestion();
    };
  }

  function renderQuestion() {
    answered = false;
    const item = questions[index];
    const progressPct = Math.round((index / questions.length) * 100);

    card.innerHTML = `
      <div class="quiz-head">
        <strong>🎯 Frage ${index + 1} von ${questions.length}</strong>
        <span class="quiz-live-score">⭐ ${score}</span>
        <button type="button" class="quiz-close" aria-label="Schließen">✕</button>
      </div>
      <div class="quiz-progress"><div style="width:${progressPct}%"></div></div>
      <div class="quiz-body">
        <div class="quiz-question"></div>
        <div class="quiz-options"></div>
        <div class="quiz-feedback" hidden></div>
        <div class="quiz-actions">
          <button type="button" class="quiz-btn primary" id="quizNext" hidden>${index + 1 < questions.length ? 'Weiter →' : 'Ergebnis ansehen'}</button>
        </div>
      </div>
    `;
    card.querySelector('.quiz-close').onclick = close;
    card.querySelector('.quiz-question').textContent = item.q;
    const optsEl = card.querySelector('.quiz-options');
    const fbEl = card.querySelector('.quiz-feedback');
    const nextBtn = card.querySelector('#quizNext');

    const finishStep = (ok) => {
      answered = true;
      if (ok) score += 1;
      card.querySelector('.quiz-live-score').textContent = `⭐ ${score}`;
      fbEl.hidden = false;
      fbEl.className = `quiz-feedback ${ok ? 'ok' : 'bad'}`;
      const ansText = item.type === 'mc' ? item.options[item.answer] : item.answer;
      fbEl.textContent = (ok ? '✅ Richtig! ' : `❌ Fast! Richtig wäre: „${ansText}“. `) + (item.explain || '');
      nextBtn.hidden = false;
      nextBtn.focus();
    };

    nextBtn.onclick = () => {
      index += 1;
      if (index < questions.length) renderQuestion();
      else renderResults();
    };

    if (item.type === 'mc') {
      item.options.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'quiz-opt';
        btn.textContent = opt;
        btn.onclick = () => {
          if (answered) return;
          const ok = i === item.answer;
          const all = optsEl.querySelectorAll('.quiz-opt');
          all.forEach((b, bi) => {
            b.disabled = true;
            if (bi === item.answer) b.classList.add('correct');
            else if (bi === i && !ok) b.classList.add('wrong');
          });
          finishStep(ok);
        };
        optsEl.append(btn);
      });
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'quiz-input-wrap';
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'quiz-input';
      input.placeholder = 'Deine Antwort …';
      input.autocomplete = 'off';
      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'quiz-btn primary';
      checkBtn.textContent = 'Prüfen';
      const submit = () => {
        if (answered) return;
        const val = input.value.trim();
        if (!val) return;
        input.disabled = true;
        checkBtn.disabled = true;
        const ok = normAnswer(val) === normAnswer(item.answer);
        finishStep(ok);
      };
      checkBtn.onclick = submit;
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submit();
      });
      wrap.append(input, checkBtn);
      optsEl.append(wrap);
      setTimeout(() => input.focus(), 40);
    }
  }

  renderQuestion();
  }
}
