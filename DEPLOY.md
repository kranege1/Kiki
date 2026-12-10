# Deployment auf Netlify

Diese Anleitung führt von „Ordner auf dem Mac" zu einer laufenden App unter
`https://<name>.netlify.app`. Rechne mit **10–15 Minuten** beim ersten Mal.

---

## 0. Voraussetzungen

- Netlify-Konto (kostenlos): <https://app.netlify.com/signup>
- Node.js 20 oder neuer: `node -v` prüfen
- Ein API-Key für DeepSeek **oder** Gemini (oder beides)
- Dieser Ordner (`AI for Kids`) mit `netlify.toml`, `public/`, `netlify/functions/`

Vorher lokal testen (optional, aber empfohlen):

```bash
cd "/Users/gerald/Documents/WebApps/AI for Kids"
npm run dev          # http://localhost:8787
npm run smoke        # 40 Checks
```

---

## 1. Variante A – Netlify CLI (ohne Git)

Der schnellste Weg. Du brauchst kein GitHub-Konto.

### 1.1 Anmelden

```bash
cd "/Users/gerald/Documents/WebApps/AI for Kids"
npx netlify-cli@latest login
```

Der Browser öffnet sich, du bestätigst den Zugriff. Zurück im Terminal steht
„Logged in".

### 1.2 Deployen

```bash
npx netlify-cli@latest deploy --build --prod
```

Beim ersten Mal fragt die CLI:

| Frage | Antwort |
|---|---|
| „No site configured" | **Create & configure a new site** |
| Team | dein Team (meist dein Name) |
| Site name | frei lassen (Zufallsname) oder z. B. `kiki-familie-gerald` |
| Build command / publish | **einfach Enter** – kommt aus `netlify.toml` |

Am Ende erscheint:

```
Admin URL:    https://app.netlify.com/projects/kiki-xyz   ← nur Verwaltung, Login nötig
Website URL:  https://kiki-xyz.netlify.app                ← das ist die App
Deploying to production...
✔ Deployed
```

> **Nicht die „Admin URL" aufrufen.** `app.netlify.com` ist das Netlify-Dashboard
> und verlangt immer einen Netlify-Login („This site is private / Sign in to
> Netlify"). Die App für Kinder und Eltern liegt ausschließlich unter
> `https://<name>.netlify.app` – dort gibt es keinen Netlify-Login.

Das `--build` ist wichtig: es installiert die Abhängigkeiten, die der
Speicher (`@netlify/blobs`) braucht.

### 1.3 Erster Check

Öffne:

```
https://DEINE-SITE.netlify.app/api/health
```

Erwartet:

```json
{"ok":true,"storage":"blobs","time":"..."}
```

Steht dort `"storage":"memory"`, siehe Abschnitt 11.

---

## 2. Variante B – über Git (Auto-Deploy)

Sinnvoll, wenn du die App später bequem aktualisieren willst.

1. Ordner in ein GitHub-/GitLab-Repository pushen.
   Die URS-`.md`-Dateien dürfen mit rein, veröffentlicht wird nur `public/`.
2. Netlify → **Add new site → Import an existing project** → Repo wählen.
3. Einstellungen werden aus `netlify.toml` gelesen:
   - Publish directory: `public`
   - Functions directory: `netlify/functions`
   - Build command: **leer**
4. **Deploy site**.

Jeder `git push` auf den Hauptbranch deployt danach automatisch.

---

## 3. Was nicht funktioniert: „Netlify Drop"

`public/` per Drag & Drop hochladen reicht **nicht**. Die App braucht die
Server-Funktion (`/api/*`), sonst läge der API-Key im Browser und der Chat
wäre kaputt. Immer Variante A oder B verwenden.

---

## 4. Nach dem Deploy – Checkliste

0. **Projekt-Sichtbarkeit prüfen:** Steht oben im Projekt neben dem Namen
   **„Private"**, dann auf **„Make public"** klicken. Sonst sehen alle
   Besucher nur „This site is private – Sign in to Netlify". Das ist die
   Sichtbarkeit der Website, nicht zu verwechseln mit dem „Make public"
   bei einem Secret in den Umgebungsvariablen.
1. **`/api/health`** → `"storage":"blobs"`.
2. **`/admin`** öffnen → Admin-Passwort festlegen (min. 8 Zeichen).
3. **Einstellungen → Anbieter**:
   - Key eintragen (DeepSeek: `AI_API_KEY`, Gemini: `GEMINI_API_KEY`)
   - **Hauptmodell** wählen
   - optional **Ausweichmodell**
   - Speichern
4. **Übersicht** → „Key vorhanden" muss stehen.
5. **`/`** öffnen → Profil wählen → Frage stellen.
6. **`/how-to`** öffnen → Anleitung wird angezeigt.
7. iPad: Safari → *Teilen → Zum Home-Bildschirm*.
8. Foto testen (nur mit Gemini/OpenAI, Vision muss an sein).

Ohne Key läuft die App automatisch im **Übungsmodus** – gut zum Prüfen der
Oberfläche, aber ohne echte Antworten.

---

## 5. Keys als Umgebungsvariablen (optional)

Sauberer als Keys in der Datenbank: *Site configuration → Environment
variables → Add a variable*.

| Variable | Zweck |
|---|---|
| `GEMINI_API_KEY` | Gemini-Key |
| `AI_API_KEY` | DeepSeek-Key |
| `OPENAI_API_KEY` | OpenAI-Key |
| `ADMIN_PASSWORD` | legt das Admin-Passwort fest (überspringt den Setup-Dialog) |
| `SESSION_SECRET` | empfohlen: stabiler Schlüssel für Admin-Sessions über mehrere Function-Instanzen |
| `PRIMARY_PROVIDER` | `deepseek` / `gemini` / `openai` / `local` / `mock` |
| `FALLBACK_PROVIDER` | optionales Ausweichmodell |
| `MONTHLY_BUDGET_EUR` | Budgetanzeige (Standard 15) |
| `MAX_TOKENS` | maximale Antwortlänge (Standard 500) |
| `RETENTION_DAYS` | automatische Löschung (Standard 90) |

Nach dem Setzen **neu deployen**, damit die Werte greifen:

```bash
npx netlify-cli@latest deploy --build --prod
```

Hinweis: `ADMIN_PASSWORD` in der Umgebung hat Vorrang vor dem im Browser
gesetzten Passwort. Ein vergessenes Passwort lässt sich so zurücksetzen.
Solange die Variable gesetzt ist, ist „Passwort ändern“ im Admin deaktiviert –
Änderungen nur in Netlify, danach neu deployen.

**Passwort vergessen:**

---

## 6. Eigene Domain (optional)

*Domain management → Add a domain* → z. B. `kiki.example.at`.
Netlify zeigt die nötigen DNS-Einträge (CNAME oder Nameserver).
HTTPS wird automatisch per Let's Encrypt ausgestellt (dauert einige Minuten).

Danach auf dem iPad die neue Adresse als Home-Bildschirm-App anlegen und in
der Bildschirmzeit den neuen Host eintragen.

---

## 7. Updates einspielen

```bash
npx netlify-cli@latest deploy --build --prod
```

Bei Git: pushen, Netlify baut automatisch.

Nach einem Update im Browser **einmal neu laden**. Falls Änderungen nicht
ankommen: Hard-Reload (Mac `Cmd+Shift+R`, iPad Tab schließen und neu öffnen).
Der Service Worker ist seit v1.1 auf *network-first* gestellt, danach tritt
das Problem nicht mehr auf.

---

## 8. Zurückrollen

Netlify → **Deploys** → gewünschten früheren Deploy öffnen →
**Publish deploy**. Die App läuft dann wieder auf dem alten Stand,
inklusive der zugehörigen Function-Version.

---

## 9. Logs und Diagnose

```bash
npx netlify-cli@latest logs:function api
```

Oder im UI: *Functions → api → Logs*.

Nützliche Endpunkte:

| URL | Zweck |
|---|---|
| `/api/health` | Speicherart, Uhrzeit |
| `/api/bootstrap` | Kinderprofile, Provider-Status (ohne Secrets) |
| `/admin` → Übersicht | Speicher, Modell, Key-Status |

Fehler beim Modellaufruf erscheinen in den Function-Logs mit
`[chat] <anbieter> fehlgeschlagen …` – das ist der Fallback-Mechanismus.

---

## 10. Backup und Umzug

- Kompletter Export: **Admin → Einstellungen → „Alles exportieren (JSON)"**.
  Enthält Chats, Kinder, Kosten; **ohne** Keys und Session-Secret.
- Fragen-Log als CSV: **Admin → Fragen-Log → CSV**.
- Umzug auf eine andere Instanz: neu deployen, Admin einrichten, Export
  aufbewahren. Ein Import ist derzeit nicht eingebaut (bewusst, um
  versehentliches Überschreiben zu vermeiden).

---

## 11. Speicher: Blobs statt Datei

Lokal schreibt die App nach `.data/db.json`. Auf Netlify ist das Dateisystem
flüchtig, deshalb **Netlify Blobs**. Das passiert automatisch, sobald die
Funktion auf Netlify läuft.

Prüfen:

```
/api/health  →  "storage":"blobs"
```

Steht `memory`:

1. lokal `npm install` ausführen (installiert `@netlify/blobs`)
2. `npx netlify-cli@latest deploy --build --prod`
3. erneut prüfen

Bei `memory` gehen Daten beim Neustart der Function verloren – dann nicht
weiter chatten, bevor das behoben ist.

---

## 12. Kosten und Limits (Free Tier)

| Posten | Free Tier | Bedarf einer Familie |
|---|---|---|
| Bandbreite | 100 GB/Monat | weit darunter |
| Function-Aufrufe | 125.000/Monat | ca. 2.000–6.000 |
| Build-Minuten | 300/Monat | wenige |
| Blobs | 1 GB | wenige MB |

Die einzigen echten Kosten sind die Modell-Tokens: bei DeepSeek ca.
**2–3 €/Monat** für ~45 Minuten täglich.

---

## 13. Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `404` auf `/api/health` | Functions nicht deployt | `deploy --build --prod`, `netlify.toml` im Ordner prüfen |
| `"storage":"memory"` oder `"storage":"file"` | Blobs-Bibliothek fehlt oder Blobs-Kontext nicht verfügbar | `npm install`, neu deployen; Details stehen in `storageNote` unter `/api/health` |
| Login klappt, aber Daten verschwinden | flüchtiger Speicher | wie oben, `/api/health` muss `blobs` zeigen |
| „Ich bin noch nicht ganz eingerichtet" | kein API-Key | Admin → Einstellungen → Key |
| „Der API-Key wurde abgelehnt" | Key falsch/abgelaufen | Key neu erzeugen |
| „kein Guthaben" | Anbieter-Konto leer | dort aufladen |
| Foto wird nicht verstanden | Vision aus oder Modell kann es nicht | Gemini/OpenAI + Vision-Haken |
| Login-Schleife nach dem ersten Login | kein gemeinsamer Speicher (`storage=memory`) → jede Function-Instanz hat ihr eigenes Secret | `npm install` sicherstellen, `SESSION_SECRET` setzen, neu deployen, `/api/health` prüfen |
| „This site is private / Sign in to Netlify" | Projekt steht auf **Private** | Im Projekt auf **Make public** klicken, dann URL neu laden |
| Login-Schleife | Cookies blockiert | HTTPS nutzen, keine Privatmodus-Sperren |
| Alte Oberfläche nach Update | Service-Worker-Cache | Hard-Reload |
| Build schlägt fehl | Node-Version | `NODE_VERSION=20` ist in `netlify.toml` gesetzt |
| Antwort bricht ab | Function-Timeout | `MAX_TOKENS` senken (z. B. 300) |
| `/how-to` oder `/admin` → 404 | Redirect fehlt | `netlify.toml` mit den Redirects deployen |

---

## 14. Weitergabe an eine andere Familie

Nicht den eigenen Link weitergeben – jede Familie betreibt eine **eigene
Instanz**:

1. Ordner kopieren (oder Repo forken).
2. Eigenes Netlify-Konto, eigener Deploy.
3. Eigener API-Key, eigenes Admin-Passwort.

Damit sind Daten, Kosten und Verantwortung sauber getrennt. Es gibt keine
gemeinsame Datenbank und keinen gemeinsamen Key.

---

## 15. Sicherheit – kurz

- Die Website ist öffentlich erreichbar; der Adminbereich ist durch das
  Passwort geschützt.
- Wer die Chat-URL kennt, kann als eines der Kinderprofile chatten.
  Für eine Familie gedacht, nicht für öffentliche Links.
- API-Keys bleiben serverseitig und werden nie an den Browser geschickt.
- Admin-Passwort wird als scrypt-Hash gespeichert, nie im Klartext.
- Die Admin-Sitzung läuft nach **30 Minuten** ab; „angemeldet bleiben“ verlängert auf 8 Stunden.
  Auf einem geteilten Gerät ohne Häkchen nutzen und im Admin auf „Abmelden" tippen.
- **Kinder-Passwörter** werden im Klartext gespeichert, damit Eltern sie im Admin nachlesen können.
  Dort keine Passwörter verwenden, die auch für andere Dienste gelten – für Kinder besser eine kurze PIN.
- Chats werden nach `RETENTION_DAYS` automatisch gelöscht (Standard 90).
- Vor Weitergabe des Repos: prüfen, dass keine `.env` mit Keys eingecheckt ist
  (`.gitignore` deckt sie ab).
