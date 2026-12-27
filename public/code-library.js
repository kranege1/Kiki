/* ------------------------ Saved program library ---------------------- */

const PROGRAMS_KEY = 'ks_basic_programs';

function readLibrary() {
  try {
    return JSON.parse(localStorage.getItem(PROGRAMS_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeLibrary(library) {
  try {
    localStorage.setItem(PROGRAMS_KEY, JSON.stringify(library));
  } catch {}
}

export function setupLibrary({ editor, saveName, saveProgram, savedPrograms, setStatus, refreshEditor, clearProposal, getSource, setSource }) {
  function renderLibrary() {
    const library = readLibrary();
    const names = Object.keys(library).sort((a, b) =>
      String(library[b].savedAt || '').localeCompare(String(library[a].savedAt || ''))
    );
    savedPrograms.innerHTML = '';

    if (!names.length) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'Noch nichts gespeichert.';
      savedPrograms.append(li);
      return;
    }

    for (const name of names) {
      const entry = library[name] || {};
      const li = document.createElement('li');

      const label = document.createElement('span');
      label.className = 'name';
      const strong = document.createElement('strong');
      strong.textContent = name;
      const small = document.createElement('small');
      small.className = 'muted';
      small.textContent = entry.savedAt
        ? new Date(entry.savedAt).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })
        : '';
      label.append(strong, document.createElement('br'), small);

      const load = document.createElement('button');
      load.className = 'btn small ghost';
      load.textContent = 'Laden';
      load.addEventListener('click', () => {
        clearProposal?.();
        if (typeof setSource === 'function') setSource(entry.code || '');
        else editor.value = entry.code || '';
        saveName.value = name;
        refreshEditor();
        setStatus(`„${name}" geladen.`);
      });

      const remove = document.createElement('button');
      remove.className = 'btn small ghost';
      remove.textContent = 'Löschen';
      remove.addEventListener('click', () => {
        if (!confirm(`„${name}" löschen?`)) return;
        const next = readLibrary();
        delete next[name];
        writeLibrary(next);
        renderLibrary();
        setStatus(`„${name}" gelöscht.`);
      });

      li.append(label, load, remove);
      savedPrograms.append(li);
    }
  }

  function saveCurrent(customName = '') {
    const name =
      String(customName || '').trim() ||
      saveName.value.trim() ||
      `Programm ${new Date().toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })}`;
    const library = readLibrary();
    const existed = Boolean(library[name]);
    const code = typeof getSource === 'function' ? getSource() : editor.value;
    library[name] = { code, savedAt: new Date().toISOString() };
    writeLibrary(library);
    renderLibrary();
    saveName.value = '';
    setStatus(existed ? `„${name}" überschrieben.` : `„${name}" gespeichert.`);
    return name;
  }

  saveProgram.addEventListener('click', () => {
    saveCurrent();
  });

  saveName.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      saveProgram.click();
    }
  });

  renderLibrary();
  return { renderLibrary, saveCurrent };
}
