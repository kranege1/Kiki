# URS – Lernkarten-App („Kiki Lernkarten“)

**Projekt:** Kiki – ein sicherer Lernbuddy für Kinder (`kidsafe`)  
**Status:** Entwurf zur Abstimmung  
**Ziel:** Integration einer kindgerechten, motivierenden Lernkarten- und Vokabeltrainer-App in Kiki, nahtlos erreichbar über ein eigenes Icon (analog zu `🧪 Programmieren`).

---

## 1. Einbindung in die bestehende App (Punkt 8)

- **Eigene Seite:** `/lernkarten` (`public/lernkarten.html` + `public/lernkarten.js` + Redirect in `netlify.toml` + Eintrag in `public/sw.js` für PWA-Offline-Shell).
- **Aufruf über Icon:**
  - Im Haupt-Header (`public/index.html`) neben `🧪 Programmieren` ein neues Icon-Button-Link, z. B. `🃏` (oder `📚`) mit `title="Lernkarten"` → `/lernkarten`.
  - Optional auch als Quick-Chip auf der Startseite (`🃏 Lernkarten`) sowie Erwähnung in `public/help.html`.
- **Integration mit dem Chat:**
  - In Chat-Antworten von Kiki (wenn z. B. Vokabeln oder eine Tabelle erkannt werden oder über einen Button „🃏 In Lernkarten speichern“) können Vokabeln direkt in eine bestehende oder neue Gruppe übernommen werden.
- **Kind-Kontext & Sicherheit:**
  - Nutzt das aktuell gewählte Kinderprofil (`ks_child_id`), damit jedes Kind auf demselben Gerät seine eigenen Lernkarten, Gruppen und Lernfortschritte hat.
  - Alle KI-Funktionen (Scan-Extraktion, Satz-Bewertung, optional Chat-Extraktion) laufen serverseitig über `/api/...`, beachten das **Tagesbudget** (Fragen-Limit / Minuten-Limit), den **Pause-Schalter** und die **Sicherheits-/Moderationsregeln**.

---

## 2. Gruppen-Verwaltung für Tests & Schularbeiten (Punkt 1 & 4)

- **Gruppen anlegen & benennen:**
  - Jede Gruppe hat einen Namen (z. B. *„Englisch Unit 3 – Schularbeit“*, *„Unregelmäßige Verben“*), optional ein Fach/Sprachpaar (Standard: `DE ↔ EN`), ein optionales Prüfungsdatum (Countdown „noch X Tage bis zur Schularbeit“) und ein Emoji/Icon oder eine Farbe.
- **Gruppen teilen (Split):**
  - Eine große Gruppe lässt sich einfach aufteilen:
    - *Manuell:* Karten auswählen → „In neue Gruppe verschieben/kopieren“.
    - *Automatisch:* „In X gleich große Teile teilen“ oder „Schwierige/noch nicht gelernte Karten in eigene Gruppe auslagern“.
- **Gruppen zusammenfügen (Merge):**
  - Zwei oder mehr Gruppen auswählen → „Zusammenfügen“ (entweder in eine neue Gruppe oder in eine bestehende Zielgruppe).
  - Duplikate (gleiches Wortpaar) werden erkannt und optional übersprungen oder zusammengeführt.
- **Karten bearbeiten:**
  - Einzelne Karten hinzufügen, bearbeiten, löschen, tauschen (DE/EN) oder in eine andere Gruppe verschieben.

---

## 3. Import-Möglichkeiten (Punkt 2, 3, 6, 7)

### 3.1 Aus der letzten KI-Antwort (Punkt 2)
- Direkt aus der Lernkarten-App („Aus letztem Chat importieren“) oder per Button direkt an einer KI-Nachricht im Chat:
  - Extrahiert automatisch Vokabelpaare (und falls vorhanden Beispielsätze) aus der letzten Kiki-Antwort (z. B. Markdown-Tabellen, Listen oder per KI-Strukturierung).
  - Zeigt eine **Vorschau mit Häkchen**, damit das Kind kontrollieren und auswählen kann, welche Karten in welche Gruppe gespeichert werden.

### 3.2 Buchseite scannen / Foto-OCR mit KI-Vision (Punkt 2 & 3)
- Kamera oder Foto aus der Galerie wählen (wie im Chat: Bild wird im Browser verkleinert, EXIF/GPS entfernt).
- Ein Vision-fähiges Modell liest die Buchseite aus und extrahiert **genau die abgebildeten Vokabeln** inklusive:
  - Fremdwort (z. B. Englisch)
  - Übersetzung (Deutsch)
  - **Beispielsatz** (falls auf der Seite vorhanden – exakt übernommen, ohne eigene Wörter dazuzuerfinden; falls keiner vorhanden, bleibt das Feld leer oder wird optional markiert).
- **Wichtiger Hinweis:** Falls im Admin kein Vision-fähiges Modell aktiv ist (z. B. Übungsmodus oder reines Textmodell), erscheint ein freundlicher Hinweis.
- **Vorschau & Korrektur:** Vor dem Speichern werden alle erkannten Einträge in einer editierbaren Liste angezeigt, damit Tippfehler oder OCR-Fehler sofort korrigiert werden können.

### 3.3 CSV-Import & CSV-Export (Punkt 6)
- **Export:** Jede Gruppe (oder alle Gruppen) lässt sich als `.csv`-Datei herunterladen (UTF-8 mit BOM, damit Excel auf Mac/Windows Umlaute sauber öffnet; Trennzeichen `;` oder `,`).
  - Spaltenvorschlag: `group;word_de;word_en;example_de;example_en;box;streak;next_due` (oder vereinfacht für Austausch).
- **Import:** `.csv`-Dateien hochladen mit automatischer Erkennung von Trennzeichen (`,`, `;`, Tab) und Spaltenzuordnung (Vorschau der ersten Zeilen).

### 3.4 Import aus anderen Apps (Punkt 7)
- Unterstützung gängiger Formate durch flexiblen Text-/Datei-Parser:
  - **Quizlet / Anki / Phase6 / Karteikarten-Text:** Copy-Paste von Tab-getrennten (`wort\tübersetzung`), Semikolon- oder Bindestrich-Listen (`apple - Apfel`), inkl. Anki-TSV/TXT-Exporten.
  - **Optional:** `.apkg` (Anki-Pakete) oder JSON-Backup der eigenen App.

---

## 4. Abfrage-Varianten & Lernmodi (Punkt 5)

Alle Modi lassen sich pro Übungssitzung frei wählen und kombinieren:

- **Richtung & Sprachpaar:**
  - Festgelegtes Sprachpaar: **Deutsch ↔ Englisch** (`de-DE` / `en-US` bzw. `en-GB` für Vorlesen & Spracherkennung).
  - **DE → EN** (Deutsch wird gezeigt, Englisch gefragt)
  - **EN → DE** (Englisch wird gezeigt, Deutsch gefragt)
  - **Gemischt** (zufällig pro Karte)
2. **Antwort-Art:**
   - **Auswahlfelder (Multiple Choice – 4 Felder):** 1 richtige Antwort + 3 plausible Ablenker aus derselben Gruppe (oder Notfall-Pool, falls Gruppe < 4 Karten hat).
   - **Eintippen:** Texteingabe mit kindgerechter Toleranz (Groß-/Kleinschreibung ignorieren, überflüssige Leerzeichen ignorieren, optional Tippfehler-Hinweis „Fast richtig!“ bei 1 Buchstaben Abweichung).
   - **Karteikarte umdrehen (Selbsttest):** Erst überlegen, dann umdrehen und selbst bewerten („Gewusst“ / „Unsicher“ / „Noch üben“).
   - **Sprechen per Mikrofon (Speech-to-Text):** Antwort einsprechen über Browser-Spracherkennung (`SpeechRecognition` / `webkitSpeechRecognition` mit Sprache `en-US`/`en-GB` bzw. `de-DE`).
   - **Hören & Schreiben / Diktat (Vorschlag):** Die App liest das englische Wort per Sprachausgabe (`speechSynthesis`) vor, das Kind tippt oder spricht die Übersetzung bzw. das gehörte Wort.
   - **Buchstabensalat / Lückentext (Vorschlag):** Aus gemischten Buchstaben das Wort zusammenklicken – ideal für jüngere Kinder (5–10 Jahre) zum Rechtschreib-Training.
3. **Beispielsätze im Training:**
   - **Bei der Antwort einblenden:** Nach dem Prüfen (egal ob richtig oder falsch) wird der gespeicherte Beispielsatz angezeigt und auf Wunsch vorgelesen (🔊).
   - **Beispielsatz aktiv abfragen:** Zu einem Vokabelwort soll das Kind einen eigenen Beispielsatz eintippen oder einsprechen.
     - **Intelligente Prüfung (KI):** Der Satz muss **nicht exakt** zum gespeicherten Satz passen! Kiki prüft per KI, ob das Zielwort sinnvoll, grammatikalisch passend und inhaltlich richtig verwendet wurde, und gibt kurzes, ermutigendes Feedback (inkl. sanfter Korrektur, falls ein kleiner Fehler drin war).

---

## 5. Intelligentes Wiederholungssystem / Spaced Repetition (Punkt 10)

Damit noch nicht gelernte Vokabeln oft geprüft werden und beherrschte seltener:
- **Leitner-Kasten-System (5 Fächer / Boxen) + Fehler-Wiederholung:**
  - **Box 1 (Neu / Schwierig):** Sofort in derselben Runde am Ende erneut fragen, bis es 1× sitzt; danach Intervall **1 Tag**.
  - **Box 2:** Intervall **2 Tage**.
  - **Box 3:** Intervall **4 Tage**.
  - **Box 4:** Intervall **7 Tage**.
  - **Box 5 (Gemeistert):** Intervall **14 Tage** (oder „Kann ich sicher!“).
- **Verhalten bei Fehlern:** Fällt eine Karte durch, wandert sie zurück in **Box 1** und wird in der aktuellen Lernsession nach ein paar Karten nochmals abgefragt.
- **Prüfungs-Turbo („Schularbeit naht!“):**
  - Unabhängig vom Fälligkeitsdatum gibt es einen Modus **„Alle Karten der Gruppe für den Test üben“**, bei dem Box-1/2-Karten trotzdem häufiger gezogen werden (gewichtete Auswahl).
- **Fortschrittsanzeige:** Klar sichtbarer Balken pro Gruppe („12 von 20 sicher gelernt“, Box-Verteilung).

---

## 6. Datenhaltung & Persistenz (Punkt 6 & Architektur)

- **Zentral pro Kind (`.data/db.json` / Netlify Blobs) + `localStorage`-Cache:**
  - Speicherung zentral pro Kinderprofil über `GET/PUT /api/flashcards` in `db.json` bzw. Netlify Blobs, damit Eltern am Mac/iPhone scannen und Kinder am iPad sofort üben können.
  - `localStorage` (`ks_flashcards_v1_<childId>`) dient als schneller Offline-Cache; vorhandene lokale Karten werden beim ersten Laden automatisch auf den Server übertragen.
  - Vollständiger **CSV-Import & CSV-Export** (sowie JSON-Backup/Übertragung).
- **Scannen für Kinder & Eltern:**
  - Kinder können direkt in `/lernkarten` Buchseiten scannen (mit Bildverkleinerung & EXIF-Entfernung, zählt gegen das Tagesbudget).
  - Eltern können ebenfalls im Elternbereich (`/admin`) oder direkt in `/lernkarten` Buchseiten scannen und als CSV oder direkt ins lokale Profil übernehmen.

---

## 7. Kindgerechte Grafik, Animationen & Sounds (Punkt 11)

- **Design:** Passend zur warmen Kiki-Welt (`#FFF8EE`, Fuchs-Maskottchen 🦊), große gut tippbare Kacheln (iPad-freundlich), klare Typografie, Hell-/Dunkelmodus-Unterstützung.
- **Animationen:**
  - Weiche 3D-Karten-Flip-Animation beim Umdrehen.
  - Sanftes Wackeln bei falscher Antwort, fröhliches Hüpfen / Konfetti-Burst bei richtiger Antwort oder abgeschlossener Runde.
  - Animierter Fortschrittsbalken & „Fuchs-Reaktion“ (jubelt, feuert an, tröstet freundlich).
- **Sounds (Web Audio API – ohne externe Audio-Dateien, funktioniert offline):**
  - Freundlicher Pling/Erfolgs-Akkord bei richtiger Antwort.
  - Sanfter, nicht erschreckender „Oops“-Ton bei falscher Antwort.
  - Kleine Fanfare bei abgeschlossener Übungsrunde / neuem Level.
  - **Stumm-Schalter (🔇/🔊)** gut sichtbar im Header (Einstellung wird gemerkt).
- **Sprachausgabe (TTS):**
  - Vorlesen von Wörtern und Beispielsätzen in der jeweiligen Sprache (`en-US`/`en-GB` für Englisch, `de-DE` für Deutsch) per `speechSynthesis`.

---

## 8. Wichtige Ergänzungen (Best Practices für Kinder-Lernapps)

- **Kurze Lerneinheiten:** Standardmäßig z. B. 10 Karten pro Runde („Schaffbare Häppchen“), danach Zwischenbilanz & Wahl: „Noch eine Runde“ oder „Fertig für heute“.
- **Fehler-Runde:** Am Ende einer Session optional „Nur die schwierigen Wörter nochmal wiederholen“.
- **Motivations-System (kindgerecht, ohne Sucht-Druck):** Sterne/Pfotenabdrücke für abgeschlossene Runden, Lernserie (Streak) ohne Bestrafung bei Pausen.
- **Eltern-Sicht (optional im `/admin`):** Eltern könnten im Admin-Bereich sehen, welche Gruppen/wie viele Karten geübt wurden (oder für das Kind Gruppen vorab anlegen/importieren).
- **Barrierefreiheit & Eingabehilfe:** Großes Touch-Target auf dem iPad, Tastaturkürzel am Desktop (`Enter` zum Prüfen/Weiter, `1–4` für Multiple Choice, `Leertaste` zum Umdrehen/Vorlesen).
- **Automatisierte Tests:** Unit-Tests für Spaced-Repetition-Logik, CSV-Import/Export, Gruppen-Teilen/Zusammenfügen und API-Endpunkte.

---

## 9. Allgemeine Lernkarten für alle Schulfächer (Erweiterung)

Zusätzlich zu den **DE ↔ EN Vokabeln** unterstützt `/lernkarten` nun auch **allgemeine Lernkarten (Frage ↔ Antwort)** für beliebige Schulfächer (Biologie, Geschichte, Geografie, Physik, Chemie, Mathe, Sachkunde, Deutsch, etc.):

- **Gruppen-Typ & Fach:**
  - Beim Anlegen einer Gruppe wählt man **Vokabeln (`DE ↔ EN`)** oder **Lernkarten / Wissen (`Frage ↔ Antwort`)** sowie optional ein **Fach** (`🧬 Biologie`, `🏛️ Geschichte`, `🌍 Geografie`, `⚡ Physik`, `📐 Mathe`, `🌿 Sachkunde`, etc.).
- **KI-Fragen-Generator (`POST /api/flashcards/generate`):**
  - Freie Eingabe wie *„Erstelle mir 25 Fragen zu Biologie 2. Klasse“* oder *„Erstelle mir 25 Fragen zu Biologie Thema 'Laubbäume'“* (inkl. optionalem Schwierigkeitsgrad `Leicht / Mittel / Schwer`).
  - Liefert Frage, Antwort und eine kurze kindgerechte **Erklärung / Eselsbrücke** in einer bearbeitbaren Vorschau mit Häkchen.
- **Schulbuch- / Heft-Scan für Lernkarten (`POST /api/flashcards/scan` mit Modus `quiz`):**
  - Fotografiert eine Buchseite, ein Arbeitsblatt oder Heftnotizen und erstellt daraus automatisch passende Frage–Antwort-Lernkarten inkl. Merkhilfe.
- **Abfrage-Modi für Wissenskarten:**
  - **4 Auswahlfelder (Multiple Choice)**, **Karteikarte (3D-Flip)**, **Eintippen**, **Sprechen per Mikrofon 🎤** (auf Deutsch), **Hören & Antworten 🔊**.
  - **Inhaltliche KI-Antwortprüfung (`POST /api/flashcards/check-answer`):** Bei offenen Sachfragen prüft Kiki flexibel, ob die Antwort des Kindes *inhaltlich* stimmt (ohne exakten Wortlaut zu verlangen), und gibt ermutigendes Feedback.
  - **Prüfungssimulation (Test-Modus):** Abfrage einer festen Fragenzahl ohne Zwischenauflösung, am Ende Gesamtauswertung (Punkte, Prozent, Fehlerliste zum Nachlernen).
  - **Erklärung / Eselsbrücke einblenden:** Nach der Antwort wird die gespeicherte Merkhilfe angezeigt und auf Wunsch auf Deutsch vorgelesen.

---

## Read-Along-Funktion (Lesetrainer – `/lesetrainer`)

Ein interaktiver Lesetrainer für Kinder, der beim lauten Vorlesen Wort für Wort mitliest, bei Stocken gezielt hilft und Lesefortschritte mit Punkten, Sternen und einem Eltern-geschützten Belohnungs-Shop motiviert.

### 1. Frontend & Wort-für-Wort-Tracking (Das Herzstück)
- **Text-Tokenisierung (`tokenizeReadAlongText`):**
  - Zerlegt den Zieltext in ein Array aus einzelnen Wörtern (bereinigt von Satzzeichen und in Kleinbuchstaben für den Vergleich, aber mit Original-Satzzeichen und Zeilenumbrüchen für die Anzeige).
  - Unterstützt auch Zahlwörter (z. B. `3` ↔ `drei`), Umlaute/ß-Normalisierung und mehrere Sprachen (`de-DE`, `en-US`, `fr-FR`, `it-IT`, `es-ES`).
- **DOM-Rendering & Cursor:**
  - Jedes Wort wird als eigenes `<span>` mit laufender ID (`word-0`, `word-1`, …) gerendert.
  - Ein Cursor (`currentIndex`) zeigt auf das aktuell erwartete Wort, hebt es farbig hervor und scrollt den Lesebereich automatisch mit.
  - Bereits gelesene Wörter werden grün/abgehakt dargestellt, Wörter mit Hilfestellung dezent gelb markiert.
- **Tolerantes Echtzeit-Matching (`matchSpokenWords`):**
  - Verarbeitet laufend Zwischenergebnisse (`interimResults`) aus der Spracherkennung und prüft das erwartete Wort (inkl. Lookahead um 1–2 Wörter, falls ein einzelnes kurzes Wort von der Spracherkennung verschluckt wurde).
  - Fallback-Bedienung per „Weiter“-Button oder Leertaste, falls auf einem Gerät kein Mikrofon verfügbar ist.

### 2. Echtzeit-Spracherkennung
- **Web-App (Browser):**
  - Nutzt `SpeechRecognition` / `webkitSpeechRecognition` mit `continuous = true`, `interimResults = true` und automatischem Neustart bei kurzen Sprechpausen.
  - Zeigt einen Live-Mikrofon-Pegel (`AudioContext` / `AnalyserNode`), damit das Kind sofort sieht, ob das Mikrofon aktiv ist.
- **Native iOS/iPadOS App mit Apples Speech-Framework (`SFSpeechRecognizer`):**
  - Auf dem iPad läuft `SFSpeechRecognizer` mit `shouldReportPartialResults = true` extrem schnell, stabil und komplett offline (`requiresOnDeviceRecognition = true`), ohne dass Kinderstimmen in die Cloud geschickt werden müssen.
  - Damit entsteht eine echte native iPad-App, bei der keine User-Agent-Tricks oder Browser-Workarounds nötig sind; das Web-Datenmodell (`/api/readalong`) kann direkt über die bestehende JSON-API synchronisiert werden.

### 3. Direkte Hilfe bei Stocken & Vorlesefunktion
- **Timeout-Timer (Standard 3,5 Sekunden, einstellbar):**
  - Startet bei jedem neuen Wort (`currentIndex`) neu.
  - Kommt bis dahin kein Treffer, wird das Wort gelb markiert (`is-stuck`) und per Text-to-Speech (`window.speechSynthesis` im Web mit bevorzugter hochwertiger deutscher Stimme bzw. `AVSpeechSynthesizer` in Swift) langsam vorgelesen (`rate = 0.72`).
- **Tippen auf jedes Wort:**
  - Tippt das Kind auf ein schwieriges Wort, wird es sofort vorgelesen – wahlweise im **Silben-Modus** (visuelle Silbentrennung + langsames Vorlesen, danach normale Aussprache).
- **Vorlesen als Orientierung:** Optionaler Button zum Vorlesen des aktuellen Satzes oder des gesamten Textes.

### 4. Belohnungs-, Punkte-, Abzeichen- & Elternsystem
- **Punkte & Streak:**
  - `+10 Punkte` für beim ersten Versuch (ohne Hilfe) gelesene Wörter.
  - `+5 Punkte` für Wörter nach Hilfestellung (Timeout-Hilfe oder Antippen).
  - `+25 Streak-Bonus` für jeweils `10 Wörter` am Stück ohne Fehler/Hilfe.
  - `★ Sterne` für vollständig gelesene Texte (abhängig von Textlänge und Genauigkeit).
- **Abzeichen & Belohnungs-Shop (Eltern-Passwort-geschützt):**
  - Freischaltbare Lese-Abzeichen/Avatare ab bestimmten Meilensteinen (z. B. *Erster Text*, *10er-Streak*, *100 Wörter*, *500 Punkte*, *Lesefuchs*).
  - **Belohnungs-Shop:** Vom Eltern-Passwort geschützter Bereich, in dem eigene Belohnungen definiert werden können (z. B. *„15 Minuten extra Spielzeit“* für 500 Punkte oder *„Gemeinsames Brettspiel“* für 300 Punkte). Einlösen erfordert Eltern-Bestätigung per Passwort, damit Kinder Punkte nicht selbst zurücksetzen oder Belohnungen freigeben.
- **Eigene Texte & Foto-OCR:**
  - Elternbereich (oder passwortgeschützter Tab) zum Einfügen eigener Hausübungs- oder Lesebuchtexte.
  - Foto-Upload / Zwischenablage mit KI-Texterkennung (`/api/readalong/extract`), um gedruckte Lesebuchseiten direkt als Lesetext zu übernehmen, sowie KI-Textgenerator (`/api/readalong/generate`) für altersgerechte Übungstexte.
  - Zentrale Speicherung pro Kind in Netlify Blobs (`/api/readalong`), sodass Texte, Punkte, Sterne, Abzeichen und Shop-Belohnungen auf allen Geräten synchron bleiben.


---

## Musik-Werkstatt („Kiki Musik Studio“ – `/musik`)

Eine vollwertige, kindgerechte Web-DAW und Klavier-/MIDI-Lern-App in Kiki (`public/musik.html`, `public/musik-studio.js`, `public/musik-notation.js`, `public/musik-falling.js`, `public/musik-midi.js`, `public/musik-soundfont.js`, `public/code-audio.js`), nahtlos verbunden mit Kikis Audio- und BASIC-System.

### 1. Ansichten & Bearbeitung
- **🎹 Piano-Roll (Horizontal):** Interaktives Raster zum Setzen, Verschieben, Verlängern und Löschen von Noten; farbige Spuren, direktes Vorhören und unterbrechungsfreies Editieren.
- **⬇ Fallende Noten (Vertikale Piano-Roll):** Synthesia-artige Notenbalken laufen vertikal direkt auf die Live-Klaviatur zu und zeigen exakt, wann und wie lange jede Taste gedrückt werden muss.
- **🎼 Musiknoten-Ansicht (Klavier-Doppelsystem):**
  - Klassisches **Violinschlüssel- und Bassschlüssel-System** mit sauberer Positionierung der Notenschlüssel (G-Linie / F-Linie) und übersichtlichem Notenabstand.
  - Direktes Setzen und Bearbeiten von Noten per Maus/Touch inklusive Live-Vorschau-Schatten an der exakten Zielposition.
  - **Flüssiges Mitscrollen / Vorab-Umblättern** während der Wiedergabe, sodass der Positionszeiger (Playhead) nie aus dem sichtbaren Bereich verschwindet.
- **Durchgängiger Song-Aufbau:** Keine künstliche Aufteilung in „Teile“/Muster und kein 3.000-Noten-Limit — auch lange klassische MIDI-Stücke werden vollständig als ein zusammenhängendes Stück mit exakter Gesamt-Notenzahl geladen und abgespielt.

### 2. Live-Klaviatur, Tastatur & Web-MIDI-Keyboard
- **Live-Klaviatur:**
  - **2 bis 8 Oktaven** stufenlos einstellbar über einen kompakten Inline-Slider direkt neben dem `＋`-Button sowie Oktav-Verschiebung (`−` / `＋`).
  - **QWERTZ-Tastaturbelegung** (deutschsprachiges Layout mit `Z` statt `Y`).
  - **Echtes Noten-Halten:** Solange eine Taste (Maus, Touch, Tastatur, MIDI-Keyboard oder Song-Wiedergabe) gehalten wird, klingt der Ton realistisch weiter und die entsprechende Taste leuchtet timing-genau auf der Klaviatur auf.
- **Web-MIDI-Keyboard-Anbindung (`public/musik-midi.js`):**
  - Automatische Hot-Plug-Erkennung von angeschlossenen USB- oder Bluetooth-MIDI-Keyboards.
  - Unterstützung für **Anschlagsdynamik (Velocity)** und **Sustain-Pedal (CC 64)**.
  - **Aufnahme direkt in Kiki (`● Rec`):** Gespielte Noten werden live mit exaktem Timing (freies Einspielen oder Raster-Aufnahme) direkt in die aktive Spur aufgenommen.

### 3. Studio-Instrumente, SoundFonts & Kiki-SFX
- **9 gesampelte Studio-Instrumente (110 MP3-Samples, ~4,2 MB, Offline-Cache `kiki-instruments-v2`):**
  - Echte Multi-Samples (CC-BY 3.0 `tonejs-instruments` + CC0 `VCSL`) für **Klavier (Flügel), Gitarre, Streicher, Orgel, Flöte, Trompete, Marimba, Bass und Synth** — automatisches Vorladen beim Spurwechsel.
- **Eigene SoundFonts (`.sf2` / `.sf3`) via `spessasynth_lib` (`public/musik-soundfont.js`):**
  - Beliebige externe SoundFont-Dateien können lokal geladen und dauerhaft in **IndexedDB** gespeichert werden, um alle General-MIDI-Instrumente in voller Orchesterqualität abzuspielen.
- **Spuren-Mixer (Synthesia-Stil):**
  - Beliebig viele Spuren mit **Instrument-Auswahl direkt pro Spur** (alle 11 Stimmen/Instrumente live umschaltbar inkl. Sample-Preload & SoundFont-Programmwahl), **freier Farb-Auswahl** (Farbpunkt-Picker — färbt Piano-Roll, Fallende Noten, Notenblatt & leuchtende Klaviatur-Tasten ein), **Hand-Zuweisung** (`✋ Rechts` = Violinschlüssel, `🤚 Links` = Bassschlüssel, `👐 Beide`, `🎧 Begl.`), **Mute (`M`)**, **Solo (`S`)**, Lautstärke-Regler, Notenzähler rechts oben und ein-/ausblendbarer Spuren-Seitenleiste.
- **Live-Tempo (5–240 BPM):**
  - Tempo-Änderungen während der Wiedergabe wirken sofort, ohne an den Song-Anfang zurückzuspringen.
- **12 Kiki-SFX-Effekte:** Direkt anspielbar und nutzbar in eigenen Songs oder BASIC-Spielen.

### 4. MIDI-Bibliothek, Import & Export
- **Eingebaute MIDI-Bibliothek:** Mehrere vorkategorisierte Untergruppen (Klassik, Klavier, Ensemble, Melodien) mit spielfertigen `.mid`-Beispielsongs.
- **Import & Export:** Beliebige `.mid`-Dateien vom Gerät importieren, eigene Kompositionen als `.mid` exportieren oder als MML/BASIC-Code (`PLAY`, `PLAYMIDI`) direkt in `/programmieren` weiterverwenden.

---

## 3D-Werkstatt („Kiki 3D Studio“ – `/3d`)

- Interaktiver **Three.js 3D-Editor** (`public/3d.html`, `public/3d-studio.js`, `public/3d-studio.css`) für Kinder zum Erstellen eigener 3D-Figuren und Szenen.
- **Funktionen:** Grundkörper (Box, Kugel, Zylinder, Kegel, Torus), Farb- & Bild-Texturen, Materialeigenschaften (Glanz/Spiegelung/Metall), Licht & Schatten, Keyframe-Animationen, Foto-zu-3D-Modellierung mit Detailgrad-Steuerung sowie **`.glb`-Export und `.glb`-Import** zur Nutzung in Kiki-Projekten.

---

## Kiki Arena, Standalone-Player (`/play.html`), HTML-Export & 60-FPS JS-Ableger (`/arena.html`)

- **⚔️ Kiki Arena (BASIC-Beispiel & nativer 60-FPS-JS-Ableger `/arena.html`):**
  - **12 spielbare Brawler** (3 Klassiker + 9 neue Arena-Helden mit eigenen Waffen, Supers & Gadgets).
  - **5 Spielmodi:** 💎 Juwelenjagd (3v3 mit Team-KI), ☠️ Showdown (6er Battle Royale mit Giftwolken & Power-Cubes), ⚽ Brawl Ball (3v3), 🔥 Hot Zone (3v3) und 🏦 Heist / Tresor (3v3).
  - **5 Starter-Maps & interaktiver Map-Editor:** 9 Werkzeuge (Boden, Mauer, Busch, Kiste, See, Brunnen, Turbo-Feld, Sprungpad, Teleporter), automatische Punktsymmetrie (`⚖ SYM`), 4 Themes sowie `.txt`-Download/Upload (`SAVEFILE`/`LOADFILE`).
  - **2.5D-Optik & Game-Feel (`/arena.html`):** Tiefen-Sortierung (Y-Sorting), Bodenschatten, waffenabhängige Projektile inkl. Bogenwürfe über Mauern, Rauch-/Trümmer-Explosionen bei zerstörbaren Mauern, Ziel-Kegel/-Kreise am Boden, Hypercharge, Match-Timer, Emote-Pins (`1–3`), Lobby-/Match-Hintergrundmusik und automatische **Dual-Joystick Touch-Steuerung** für Handy & iPad.
  - **Dauerhafter Spielstand:** `SAVEDATA`/`LOADDATA` (`localStorage`, synchron zwischen BASIC-Version und `/arena.html`) für Trophäen, Münzen, XP-Level, Shop-Upgrades, freigeschaltete Brawler und Live-Quests.
- **Vollbild-Player (`/play.html`) & 1-Klick-Export (`kiki-export.js`):**
  - Jedes Kiki-BASIC-Programm lässt sich über **`🚀 Als App`** ohne IDE-Overhead im Vollbild starten oder über **`📦 Export`** als eigenständige, direkt per Doppelklick (`file://`) ausführbare `.html`-Datei herunterladen.
