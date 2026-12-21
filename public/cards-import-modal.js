/* --- Smart AI extractor modal: Chat reply -> Vocab or Flashcards (JSON) --- */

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
      let evt;
      try {
        evt = JSON.parse(line.slice(5).trim());
      } catch {
        continue;
      }
      if (evt.type === 'delta') text += evt.text;
      if (evt.type === 'error') throw new Error(evt.error || 'Fehler beim Extrahieren.');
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

function parseExtractJson(raw) {
  const s = String(raw || '').trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1].trim() : s).replace(/,\s*([}\]])/g, '$1');
  let groupName = '';
  let items = [];
  try {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    const parsed = JSON.parse(start >= 0 && end > start ? candidate.slice(start, end + 1) : candidate);
    groupName = String(parsed?.groupName || '').trim();
    items = Array.isArray(parsed?.items) ? parsed.items : Array.isArray(parsed) ? parsed : [];
  } catch {
    for (const chunk of extractBalancedObjects(candidate)) {
      try {
        const obj = JSON.parse(chunk.replace(/,\s*}/g, '}'));
        if (obj && (obj.de || obj.en || obj.front || obj.back)) items.push(obj);
      } catch {}
    }
  }
  return { groupName, items };
}

function cleanText(s) {
  return String(s || '')
    .replace(/\*\*|__|`/g, '')
    .replace(/^#+\s*/, '')
    .trim();
}

export function openCardsImportModal(sourceText, { childId } = {}) {
  document.getElementById('kikiCardsImportOverlay')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'kikiCardsImportOverlay';
  overlay.className = 'quiz-overlay';

  const card = document.createElement('div');
  card.className = 'quiz-card';
  overlay.append(card);
  document.body.append(overlay);

  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  const renderChoice = () => {
    card.innerHTML = `
      <div class="quiz-head">
        <strong>🗂️ In Lernkarten übernehmen</strong>
        <button type="button" class="quiz-close" aria-label="Schließen">✕</button>
      </div>
      <div class="quiz-body quiz-setup">
        <p>Was soll Kiki aus dieser Antwort machen?</p>
        <div class="cards-kind-grid">
          <button type="button" class="cards-kind-btn" data-kind="vocab">
            <span class="k-ico">🗣️</span>
            <strong>Vokabeln</strong>
            <small>Wortpaare DE ↔ Fremdsprache</small>
          </button>
          <button type="button" class="cards-kind-btn" data-kind="quiz">
            <span class="k-ico">🧠</span>
            <strong>Lernkarten</strong>
            <small>Frage / Begriff ↔ Antwort</small>
          </button>
        </div>
        <div class="cards-lang-row">
          <label for="cardsLangSel">Sprache (für Vokabeln):</label>
          <select id="cardsLangSel">
            <option value="en">Englisch (EN)</option>
            <option value="it">Italienisch (IT)</option>
            <option value="fr">Französisch (FR)</option>
            <option value="es">Spanisch (ES)</option>
          </select>
        </div>
        <div class="quiz-actions">
          <button type="button" class="quiz-btn" id="cardsCancelBtn">Abbrechen</button>
        </div>
      </div>
    `;
    card.querySelector('.quiz-close').onclick = close;
    card.querySelector('#cardsCancelBtn').onclick = close;
    card.querySelectorAll('.cards-kind-btn').forEach((btn) => {
      btn.onclick = () => runExtraction(btn.dataset.kind, card.querySelector('#cardsLangSel')?.value || 'en');
    });
  };

  const runExtraction = async (kind, lang) => {
    if (!childId) {
      card.querySelector('.quiz-body').innerHTML = '<p class="quiz-err">Bitte zuerst ein Profil wählen.</p>';
      return;
    }
    card.innerHTML = `
      <div class="quiz-head">
        <strong>${kind === 'vocab' ? '🗣️ Vokabeln extrahieren' : '🧠 Lernkarten erstellen'}</strong>
        <button type="button" class="quiz-close" aria-label="Schließen">✕</button>
      </div>
      <div class="quiz-body quiz-loading">
        <div class="quiz-spinner">🦊</div>
        <p>Kiki sortiert Begrüßungen &amp; Fülltext aus und baut saubere Karten …</p>
      </div>
    `;
    card.querySelector('.quiz-close').onclick = close;

    const langLabel = { en: 'Englisch', it: 'Italienisch', fr: 'Französisch', es: 'Spanisch' }[lang] || 'Fremdsprache';
    const prompt = kind === 'vocab'
      ? [
          `Extrahiere aus dem folgenden Text NUR echte Vokabel- oder Redewendungspaare (Deutsch ↔ ${langLabel}).`,
          'Antworte AUSSCHLIESSLICH mit gültigem JSON im Format:',
          '{"groupName":"Kurzer Themenname","items":[{"de":"Deutsch","en":"' + langLabel + '","exampleDe":"","exampleEn":""}]}',
          'REGELN:',
          '- Ignoriere Begrüßungen (z. B. "Hallo Andi!"), Einleitungen ("Sehr gerne…"), Markdown ("**", "#") und leere Zeilen!',
          '- Jeder Eintrag MUSS sowohl "de" als auch "en" sinnvoll gefüllt haben.',
          '- Verwende innerhalb von Texten NIEMALS gerade doppelte Anführungszeichen (") – nur (\') oder („…“).',
          '- Max. 25 Einträge.',
          '',
          '--- TEXT ---',
          String(sourceText || '').slice(0, 16000),
        ].join('\n')
      : [
          'Erstelle aus dem folgenden Text saubere Lernkarten (Frage/Begriff auf der Vorderseite, kurze präzise Antwort auf der Rückseite).',
          'Antworte AUSSCHLIESSLICH mit gültigem JSON im Format:',
          '{"groupName":"Kurzer Themenname","items":[{"de":"Frage oder Begriff","en":"Kurze Antwort"}]}',
          'REGELN:',
          '- Ignoriere Begrüßungen (z. B. "Hallo Andi!"), Einleitungen ("Sehr gerne…"), Markdown ("**", "#") und Platzhalter wie "Name: ____"!',
          '- Jeder Eintrag MUSS eine sinnvolle Frage/Begriff in "de" und eine klare Antwort in "en" haben.',
          '- Verwende innerhalb von Texten NIEMALS gerade doppelte Anführungszeichen (") – nur (\') oder („…“).',
          '- Max. 25 Karten.',
          '',
          '--- TEXT ---',
          String(sourceText || '').slice(0, 16000),
        ].join('\n');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          childId,
          message: prompt,
          displayMessage: kind === 'vocab' ? 'Vokabeln aus Antwort extrahieren' : 'Lernkarten aus Antwort erstellen',
          rawPrompt: true,
          maxTokens: 3200,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Extraktion fehlgeschlagen.');
      }
      const raw = await readSseAnswer(res);
      const { groupName, items } = parseExtractJson(raw);
      const cleaned = items
        .map((x) => ({
          de: cleanText(x.de ?? x.front),
          en: cleanText(x.en ?? x.back),
          exampleDe: cleanText(x.exampleDe),
          exampleEn: cleanText(x.exampleEn),
        }))
        .filter((x) => x.de && x.en && !/^[-_.*#:]+$/.test(x.de) && !/^[-_.*#:]+$/.test(x.en));

      if (!cleaned.length) {
        throw new Error('Kiki hat in dieser Antwort keine passenden Karten gefunden.');
      }

      const payload = {
        version: 2,
        kind: kind === 'vocab' ? 'vocab' : 'quiz',
        lang: kind === 'vocab' ? lang : 'de',
        groupName: cleanText(groupName) || (kind === 'vocab' ? 'Kiki Vokabeln' : 'Kiki Lernkarten'),
        items: cleaned,
      };
      localStorage.setItem('ks_flashcards_chat_import', JSON.stringify(payload));
      location.href = '/lernkarten?import=chat';
    } catch (err) {
      const body = card.querySelector('.quiz-body');
      if (body) {
        body.className = 'quiz-body';
        body.innerHTML = `<p class="quiz-err">😕 ${String(err.message || err)}</p>`;
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'quiz-btn primary';
        back.textContent = 'Zurück';
        back.onclick = renderChoice;
        body.append(back);
      }
    }
  };

  renderChoice();
}
