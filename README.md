# Kiki – ein sicherer Lernbuddy für Kinder

Eine kleine Web-App (PWA), in der ein Kind Fragen stellen, Fotos von Hausaufgaben
schicken und sich Antworten vorlesen lassen kann. Eltern verwalten alles über einen
passwortgeschützten Bereich.

**Betriebsmodell:** eine Installation = eine Familie. Kein Signup, keine Konten,
keine gemeinsame Datenbank. Wer die App nutzen will, deployt eine eigene Instanz
mit eigenem API-Key.

Technik: statisches Frontend (kein Build-Schritt), eine Netlify Function als API,
JSON-Speicher (lokal Datei, auf Netlify Blobs). Läuft auch ohne Internet-Key im
**Übungsmodus**.

---

## 1. Schnellstart lokal

Voraussetzung: Node.js 20 oder neuer.

```bash
cd "AI for Kids"
npm run dev
```

Dann öffnen:

| Seite | URL |
|---|---|
| Chat fürs Kind | http://localhost:8787 |
| Anleitung | http://localhost:8787/how-to |
| Elternbereich | http://localhost:8787/admin |

Beim **ersten Start** wirst du nach einem **Admin-Passwort** gefragt (mindestens
8 Zeichen). Danach wird automatisch ein Kinderprofil „Kind“ angelegt.

Beim ersten Start **ohne API-Key** schaltet die App automatisch in den
**Übungsmodus**: Du kannst sofort chatten, die Antworten sind aber Platzhalter
und kosten nichts. Das ist praktisch zum Ausprobieren der Oberfläche.

Für echte Antworten:

1. `/admin` öffnen und anmelden.
2. **Einstellungen → Anbieter**: Art (DeepSeek/OpenAI/lokal) wählen, Key eintragen, speichern.
3. `/` öffnen und fragen.

---

## 2. Wie wird das Admin-Passwort festgelegt?

Es gibt zwei Wege, in dieser Reihenfolge:

**a) Beim ersten Start im Browser (Standard)**
Die App zeigt eine Setup-Seite. Du wählst das Passwort selbst. Gespeichert wird
nur ein **scrypt-Hash** in der Datenbank – nie das Passwort.

**b) Über die Umgebungsvariable `ADMIN_PASSWORD`**
Wenn gesetzt, hat sie Vorrang und die Setup-Seite entfällt. Praktisch für
Deployments, bei denen du das Passwort zentral verwalten willst.

```bash
ADMIN_PASSWORD="mein-langes-passwort" npm run dev
```

Auf Netlify: *Site configuration → Environment variables → `ADMIN_PASSWORD`*.

**Passwort ändern:** im Admin unter *Einstellungen → Passwort ändern* (nur bei
Weg a). Bei Weg b muss der Wert in der Umgebung geändert werden.

**Passwort vergessen:** Bei Weg a die Datenbank löschen (lokal `.data/db.json`,
auf Netlify den Blob `kidsafe/db.json`) und neu einrichten – **alle Chats gehen
dabei verloren**. Bei Weg b einfach die Env-Variable ändern.

---

## 3. Was die App kann

**Kind**
- Chat mit Streaming-Antworten, Verlauf, „Neu“, Chat löschen
- **Tabellen** werden sauber dargestellt (Kopfzeile, Zebra-Streifen, seitliches Scrollen)
- Vorschlagsfragen für den Einstieg
- **Foto** schicken (Kamera/Galerie) – im Browser verkleinert, EXIF/GPS entfernt
- **Vorlesen** (🔊) und **Diktieren** (🎤, Browser-Spracherkennung)
- Freundliche Fehlermeldungen, Stopp-Taste, Retry
- **Sprachreferenz** unter `/sprache`: alle Befehle, Parameter und Beispiele, per Knopf im Programmierer erreichbar
- **Programmieren** unter `/programmieren`: BASIC im VB6-Stil (`IF … END IF`, `FOR … NEXT`, `SUB`/`FUNCTION`, `DIM x AS INTEGER`) mit Turtle-Grafik (`SETXY`, `CIRCLE x, y, r`, `PENWIDTH`, `FILL`, `TEXT`, `PSET`, `LINE`, `BEEP`), `WHILE … WEND` mit `EXIT WHILE`, `CONST`, `&`-Verkettung (`TRIM`, `REPLACE`, `SPACE`, `TIMER`), **Felder** (`DIM a(3)`, VB6-kompatibel 0-basiert, `UBOUND`/`LBOUND`), Text-/Mathe-Funktionen, `INPUT`-Dialog, **Syntax-Coloring**, **Autovervollständigung inkl. Parameter-Hinweisen** **Live-Fehleranzeige** (markierte Zeile + Fehlerliste) und **Debugger** (F5/F6/F8/F9, Haltepunkte im Rand, Variablenfenster, Werte per Hover) – eigener Parser, kein `eval`, Schrittlimit gegen Endlosschleifen
- **KI-Hilfe im Programmierer**: aktuellen Code mit Anweisung an Kiki schicken („ab Zeile 90 rückwärts zählen") – geteilte Vorschau (Erklärung links, Code rechts), geänderte Zeilen farbig im Editor, Übernehmen/Verwerfen; zählt als Frage im Tagesbudget
- **Programme speichern und laden**: benannte Programme liegen lokal auf dem Gerät (`localStorage`)
- **Chat-Knopf „🧪 Programmieren"**: springt direkt in den Editor (ohne Dialog); Codeblöcke im Chat bekommen „Im Programmierer öffnen"
- **Passwort pro Kind** (optional): nach der Profilwahl wird es abgefragt; 30 Tage gültig
- **Tagesbudget sichtbar**: „💬 noch 12 Fragen · ⏱ 25 Minuten" direkt über dem Eingabefeld
- **Eigene Hilfe für Kinder** unter `/help` (der ?-Knopf zeigt nur Kind-Inhalte)
- Funktioniert als PWA (Zum Homescreen hinzufügen), hell/dunkel

**Eltern**
- Passwortgeschützter Bereich, 30-Minuten-Session (optional „angemeldet bleiben“ für 8 Stunden)
- **Pause-Schalter** (global): „Der Assistent macht gerade Pause.“
- Mehrere Kinderprofile (Name, Avatar, Altersgruppe, Leseniveau)
- **Passwort/PIN pro Kind** einsehen, ändern und per Knopf vorschlagen (wird im Klartext gespeichert)
- **Tageslimit** (Minuten und Fragen pro Kind), serverseitig geprüft
- System-Prompt bearbeiten
- **Altersspezifische Grundanweisung**: eigener System-Prompt pro Altersgruppe (5–7, 8–10, 11–13, 14+), im Admin editierbar, mit „Vorschlag einsetzen"
- **Modelle**: DeepSeek, Gemini, OpenAI oder lokaler Server – Hauptmodell wählen, optional ein Ausweichmodell
- **🔄 Modelle & Preise prüfen**: holt die Modellliste live vom Anbieter, markiert neue Modelle und lässt Preise direkt pro Modell eintragen (Anbieter haben keine Preis-API); neue Modelle erscheinen danach im Dropdown
- **Kosten**: Tokens, Cache-Quote, Kosten pro Tag/Monat, Monatsbudget – mit eigenem Preisbuch pro Anbieter
- Alle Chats einsehen, einzeln löschen, komplett als JSON exportieren
- **Fragen-Log:** jede einzelne gestellte Frage (nicht nur die erste pro Chat), filterbar nach Kind, Datum und Text, mit Antwort-Vorschau, Tokens (inkl. Cache) und Kosten pro Frage sowie CSV-Export
- **Löschschutz:** löscht ein Kind einen Chat, verschwindet er nur bei ihm – im Elternbereich bleibt er als Audit-Eintrag sichtbar
- Moderation: riskante Eingaben werden abgefangen und im Dashboard markiert

**Sicherheit**
- API-Key bleibt serverseitig, wird nie an den Browser geschickt
- Keine klickbaren Links in Antworten
- Selbstverletzungs-Hinweise lösen eine feste, geprüfte Antwort aus
- Automatische Löschung nach 90 Tagen (einstellbar)
- Rate-Limit: 20 Anfragen pro 10 Minuten pro Kind

---

## 4. Testen

### Automatisch

```bash
npm run test:markdown   # Renderer: Tabellen, Listen, Escaping
npm run smoke           # 19 Checks gegen die API
```

Startet einen Testserver auf Port 8799 mit Übungsmodus und prüft 19 Punkte:
Setup, Login, Chat-Streaming, Verlauf, Kosten, Pause-Schalter, Export, Löschen,
zweites Kind, falsches Passwort.

### Manuell – Checkliste (5 Minuten)

1. `npm run dev`, `/admin` öffnen → Passwort setzen.
2. Einstellungen → Anbieter „Übungsmodus“ → speichern.
3. `/` öffnen: Profil antippen, Frage stellen → Antwort erscheint Wort für Wort.
4. Auf **🔊** tippen → Antwort wird vorgelesen (Safari/Chrome).
5. Auf **＋** tippen, Foto wählen → Bild wird angezeigt und mitgeschickt.
   (Hinweis: Der Übungsmodus und DeepSeek können keine Bilder lesen; die App
   sagt das freundlich. Für Bilder ein Vision-Modell wählen.)
6. **☰** öffnen → Chat erscheint in der Liste; Chat löschen.
7. `/admin` → Übersicht: Fragen und Kosten von heute.
8. **Pause einschalten**, dann im Chat etwas senden → Pause-Meldung.
9. **Pause beenden**.
10. Chat öffnen, Nachricht prüfen, Chat löschen, Export herunterladen.
11. In der Anleitung `/how-to` nachsehen.

### Auf dem iPad

1. Seite in Safari öffnen.
2. *Teilen → Zum Home-Bildschirm* → App startet ohne Adressleiste.
3. Optional: *Bildschirmzeit → App-Limits* für die Domain setzen.

---

## 5. Auf Netlify deployen

> Schritt-für-Schritt mit Befehlen, Checkliste und Fehlerbehebung:
> **[DEPLOY.md](DEPLOY.md)**

Die App braucht **Functions** (der Key darf nicht in den Browser) und **Blobs**
(Speicher). Ein reines „Static Drop“ funktioniert deshalb nicht.

### Variante A: über Git (empfohlen)

1. Diesen Ordner in ein Git-Repository legen (GitHub/GitLab).
2. Netlify → *Add new site → Import an existing project* → Repo wählen.
3. Build-Einstellungen kommen aus `netlify.toml`:
   - Publish directory: `public`
   - Functions directory: `netlify/functions`
   - Build command: *(leer)*
4. Unter *Environment variables* setzen:
   - `AI_API_KEY` = dein DeepSeek-Key (oder OpenAI)
   - optional `ADMIN_PASSWORD`
   - optional `PROVIDER_KIND=deepseek`
5. Deployen. Danach `/admin` öffnen.

### Variante B: über die CLI

```bash
npm install -g netlify-cli
netlify login
netlify init
netlify env:set AI_API_KEY "sk-..."
netlify deploy --prod
```

### Nach dem Deploy prüfen

- `/api/health` → `{"ok":true,"storage":"blobs",...}`
- Admin → Übersicht: „Speicher: blobs“
- Chat: eine Frage stellen.

> **Wichtig:** Erscheint „Speicher: memory“, ist Netlify Blobs nicht aktiv –
> dann werden Daten beim Neustart der Function verloren. In dem Fall
> `@netlify/blobs` installieren (`npm install`) und neu deployen.

---

## 6. Konfiguration

| Variable | Standard | Bedeutung |
|---|---|---|
| `ADMIN_PASSWORD` | – | Admin-Passwort; hat Vorrang vor dem Setup-Dialog |
| `SESSION_SECRET` | – | optional, empfohlen auf Netlify: hält Admin-Sessions über Function-Instanzen stabil |
| `PRIMARY_PROVIDER` | `deepseek` | Hauptmodell: `deepseek`, `gemini`, `openai`, `local`, `mock` |
| `FALLBACK_PROVIDER` | – | optionales Ausweichmodell |
| `AI_API_KEY` | – | DeepSeek-Key (Alternative: im Admin eintragen) |
| `GEMINI_API_KEY` | – | Gemini-Key (alternativ `GOOGLE_API_KEY`) |
| `OPENAI_API_KEY` | – | OpenAI-Key |
| `FX_RATE` | `0.92` | USD → EUR |
| `MONTHLY_BUDGET_EUR` | `15` | nur Anzeige/Alarm, keine harte Sperre |
| `MAX_TOKENS` | `500` | maximale Antwortlänge |
| `RETENTION_DAYS` | `90` | automatische Löschung |
| `DATA_DIR` | `./.data` | nur lokal |

Preise werden **pro Anbieter** im Admin-Bereich gepflegt (Startwerte aus dem
Modellkatalog), nicht mehr über Umgebungsvariablen.

Anbieter-Presets:

| Anbieter | Basis-URL | Modelle (Auswahl) | Bilder |
|---|---|---|---|
| DeepSeek | `https://api.deepseek.com` | `deepseek-chat`, `deepseek-reasoner` | nein |
| Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.0-flash` | ja |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini`, `gpt-4o`, `gpt-4.1` | ja |
| Ollama (lokal) | `http://localhost:11434/v1` | `llama3.2`, `qwen2.5`, … | nein |
| LM Studio | `http://localhost:1234/v1` | Modellname | modellabhängig |

**Haupt- und Ausweichmodell:** Im Admin wählst du, welcher Anbieter antwortet.
Ist der Hauptanbieter nicht erreichbar (oder hat keinen Key), springt automatisch
das Ausweichmodell ein – aber nur, solange noch kein Text angezeigt wurde.
Jeder Anbieter hat einen eigenen Key und ein eigenes Preisbuch, damit die
Kosten pro Antwort korrekt bleiben.

---

## 7. Kosten

Bei einer Familie mit ~45 Minuten pro Tag liegt DeepSeek typischerweise bei
**2–3 € pro Monat** (Cache-Trefferquote meist 80–98 %). Netlify und Neon/Blobs
sind im Free-Tier ausreichend.

Die Kostenansicht zeigt Listenpreis, Cache-Quote und die geschätzten Kosten pro
Nachricht. Die Preise sind im Admin-Bereich editierbar und sollten gelegentlich
mit der Preisliste des Anbieters abgeglichen werden.

---

## 8. Grenzen (bewusst)

- **Kein Kind-Login.** Wer die URL hat, kann als eines der Profile chatten.
  Das ist für eine Familie gedacht, nicht für öffentliche Links.
- **Keine Websuche.** Das Modell antwortet aus seinem Wissen; das aktuelle Datum
  wird injiziert.
- **Bilder** nur mit einem Vision-Modell (DeepSeek kann das nicht).
- **Moderation** ist eine einfache Blockliste plus feste Krisen-Antwort – kein
  Klassifikator. Kein Ersatz für elterliche Begleitung.
- **Rate-Limit** liegt im Speicher der Function und gilt pro Instanz.
- **Monatsbudget** warnt, sperrt aber nicht hart (Tageslimits sperren).
- **Kein E-Mail-Versand**, keine Passwort-Zurücksetzen-Funktion.

---

## 9. Projektstruktur

```
dev-server.mjs              lokaler Server (statisch + API)
netlify/functions/api.mjs   komplette API (eine Function)
lib/store.mjs               Speicher: Datei / Netlify Blobs
lib/auth.mjs                scrypt-Passwort, Session-Cookie
lib/providers.mjs           OpenAI-kompatibler Client + Übungsmodus + Kosten
lib/safety.mjs              Eingangs-/Ausgangsprüfung, Krisen-Text
public/index.html           Chat
public/how-to.html          Anleitung
public/admin.html           Elternbereich
public/app.js, admin.js     Frontend-Logik (ohne Framework)
public/styles.css           Design-System
test/smoke.mjs              19 automatisierte Checks
```

---

## 10. Wenn etwas nicht geht

| Symptom | Ursache / Lösung |
|---|---|
| „Noch nicht ganz eingerichtet“ | Kein API-Key und Anbieter nicht auf „Übungsmodus“ |
| „Kein Guthaben“ | Beim Anbieter aufladen |
| „Der API-Key wurde abgelehnt“ | Key falsch oder abgelaufen |
| Bilder werden nicht verstanden | Vision-Modell wählen (OpenAI/Gemini) oder Text tippen |
| Daten weg nach Deploy | „Speicher: memory“ → Blobs prüfen |
| Chat antwortet nicht | Admin → Pause-Schalter prüfen |
| Vorlesen/Diktieren fehlt | Browser unterstützt es nicht (Safari/Chrome nutzen) |
