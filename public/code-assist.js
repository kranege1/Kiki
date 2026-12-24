/**
 * Helpers for "change my program" prompts. Pure functions so they can be tested.
 */

/** Adds the line numbers the editor shows on the left (10, 20, 30 …). */
export function numberedListing(code) {
  let n = 10;
  return String(code)
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => {
      if (!line.trim()) return '';
      if (/^\s*\d+\s/.test(line)) return line;
      const out = `${n} ${line}`;
      n += 10;
      return out;
    })
    .join('\n');
}

export const SYNTAX_REFERENCE = `Dialekt (exakt einhalten, keine anderen Befehle erfinden):
- Keine Zeilennummern.
- Ausgabe: PRINT ausdruck [; ausdruck …]   (Semikolon = ohne Abstand, Komma = mit Abstand)
- Variable: x = 5   oder   LET x = 5
- Typen optional: DIM x AS INTEGER   (INTEGER, LONG, SINGLE, DOUBLE, STRING, BOOLEAN)
- Konstante: CONST PI = 3.14   (nicht änderbar)
- Feld: DIM a(3)  legt die Indizes 0 bis 3 an (VB6, 0-basiert); a(0) = 5; PRINT a(0); UBOUND(a) ergibt 3
- Bedingung:
  IF bedingung THEN
    ...
  ELSEIF bedingung THEN
    ...
  ELSE
    ...
  END IF
- Schleife: FOR i = start TO ende [STEP n] ... NEXT i
- Bedingte Schleife: WHILE bedingung ... WEND   (vorzeitig raus: EXIT WHILE)
- Unterprogramm: SUB name(a, b) ... END SUB   – Aufruf: CALL name(1, 2)
- Funktion: FUNCTION name(a) ... RETURN wert ... END FUNCTION
- Rechnen: + - * / ^ ( )   Text verbinden: &   Vergleiche: = <> < > <= >=   Logik: AND OR NOT MOD
- Eingebaute Funktionen, immer MIT Klammern:
  Mathe: ABS(x), INT(x), ROUND(x), SQR(x), SIN(grad), COS(grad), TAN(grad),
         ATN(x), EXP(x), LOG(x), SGN(x), FIX(x), MIN(a, b), MAX(a, b), RND(n), PI (ohne Klammern)
  Text:  LEN(t), UCASE(t), LCASE(t), TRIM(t), LEFT(t, n), RIGHT(t, n), MID(t, start[, len]),
         INSTR(t, suche), REPLACE(t, alt, neu), SPACE(n), VAL(t), STR(zahl), CHR(zahl), ASC(t)
  Farbe: RGB(r, g, b)   Zeit: TIMER (Sekunden seit Start, ohne Klammern)
  RND(n) liefert eine ganze Zahl von 0 bis n-1, z. B. RND(100) -> 0..99. RND ohne Klammern liefert 0..1 (z. B. RND * 400).
- Grafik:
  HOME, FD n, BK n, RT grad, LT grad, PU, PD, CLS
  SETXY x, y    (Position: 0,0 = Mitte, x nach rechts, y nach oben)
  PENWIDTH n    (Stiftdicke, z. B. PENWIDTH 6)
  FILL / NOFILL (Formen füllen oder nur Umriss)
  TEXT "Hallo", x, y   (Text auf die Fläche)
  PSET x, y     (Punkt setzen)
  LINE x1, y1, x2, y2   (Linie zeichnen)
  RECT x, y, breite, hoehe   (Rechteck zeichnen)
  ELLIPSE x, y, rx, ry       (Ellipse zeichnen)
  TRIANGLE x1, y1, x2, y2, x3, y3   (Dreieck zeichnen)
  ARC x, y, r, start, end   (Kreisbogen zeichnen; Grad oder RAD je nach Modus)
  DEG / RAD     (Winkelmodus ab hier umschalten; Standard: DEG. Als Funktion: DEG(rad), RAD(grad), ATN2(y, x))
  HT / ST       (Schildkröte ausblenden / einblenden)
  DRAWAXIS xmin, xmax, ymin, ymax [, vbAxisCenter|vbAxisFrame|vbNone]   (Koordinatenbereich + Achsenstil: Mitte, Rahmen am Rand, oder ausgeblendet)
  LEGEND "Text" (Legenden-Zeile fest oben links auf der Fläche)
  DASHED / SOLID (gestrichelte Linien ein / aus)
  BGCOLOR "schwarz" (Hintergrundfarbe der Zeichenfläche)
  ARROW x1, y1, x2, y2 (Pfeil zeichnen)
  PAUSE 50      (kurz warten in Millisekunden, für Animationen)
  Maus (ohne Klammern): MOUSEX | MOUSEY | MOUSEBTN (1 wenn gedrückt, sonst 0)
  Unterprogramme: SUB Name ... END SUB und CALL Name (KEIN GOSUB!; BYVAL/BYREF erlaubt)
  Schleifen & Auswahl: DO [WHILE|UNTIL bed] ... LOOP [WHILE|UNTIL bed] | EXIT DO | SELECT CASE x ... CASE 1, 2 ... CASE ELSE ... END SELECT
  Hilfsbefehle: RANDOMIZE | SWAP a, b | Ganzzahl-Division \ | CINT, CLNG, CDBL, CSTR, CBOOL, IIF(bed, a, b)
  Konstanten: TRUE, FALSE, vbRed, vbBlue, vbGreen, vbYellow, vbOrange, vbBlack, vbWhite, vbCyan, vbMagenta, vbCrLf, vbNewLine, vbTab, vbAxisCenter, vbAxisFrame, vbNone
  3D-Grafik (mit Maus drehbar): DRAWAXIS3D [bereich] | LINE3D x1,y1,z1,x2,y2,z2 | ARROW3D x1,y1,z1,x2,y2,z2 | POINT3D x,y,z | TEXT3D "t",x,y,z | BOX3D x,y,z,dx,dy,dz | CONE3D x,y,z,r,h | CYLINDER3D x,y,z,r,h | SPHERE3D x,y,z,r | PYRAMID3D x,y,z,b,h | TORUS3D x,y,z,R,r | CAMERA yaw,pitch
  BEEP          (kurzer Ton)
  COLOR "rot"   (Farben: rot, orange, gelb, gruen, blau, lila, braun, schwarz, weiss)
  COLOR RGB(0, 0, 255)   (beliebige Farbe, Werte 0–255)
  CIRCLE r      (Kreis am aktuellen Punkt)
  CIRCLE x, y, r (Kreis an der Position x, y)
- Eingabe: INPUT "Frage"; name   (öffnet einen Eingabedialog; sparsam einsetzen)
- Befehle dürfen auch mit Klammern geschrieben werden: FD(50), COLOR("rot"), CIRCLE(0, 0, 50).
- VERBOTEN (gibt es in diesem Dialekt NICHT): SCREEN, GOSUB, Sprung-Labels (wie MAIN_LOOP:), MOUSE x, y, btn, SLEEP, INKEY$, $-Suffix-Funktionen (nutze LEFT/MID/CHR statt LEFT$/MID$/CHR$).`;

export function buildEditPrompt(code, instruction, { fresh = false } = {}) {
  const parts = [
    'Du hilfst beim Bauen eines BASIC-Programms im Kiki-Dialekt (angelehnt an VB6).',
    '',
    SYNTAX_REFERENCE,
    '',
  ];

  if (fresh) {
    parts.push(
      'Der Editor ist leer bzw. der vorhandene Code soll NICHT verwendet werden.',
      'Schreibe ein vollständig neues Programm von Grund auf.'
    );
  } else {
    parts.push(
      'Der folgende Code ist der aktuelle Stand. Er ist vollständig und nur Kontext –',
      'er ist NICHT Teil der Aufgabe und nicht abgeschnitten:',
      '--- CODE ANFANG ---',
      numberedListing(code),
      '--- CODE ENDE ---'
    );
  }

  parts.push(
    '',
    `Aufgabe: ${instruction}`,
    '',
    'Antworte so:',
    '1) Zuerst eine kurze Erklärung in 2 bis 4 einfachen Sätzen (für ein Kind verständlich):',
    '   was du gemacht hast und warum.',
    '2) Danach genau ein Codeblock mit dem kompletten Programm, ohne Zeilennummern:',
    '```basic',
    '...',
    '```',
    'Behalte beim Ändern alles bei, was nicht geändert werden soll. Halte das Programm unter 80 Zeilen.',
    'Prüfe vor der Antwort: Jede Funktion hat Klammern, CIRCLE hat genau einen Radius,',
    'und es kommen nur die oben genannten Befehle vor.'
  );

  return parts.join('\n');
}

/** True when the source already uses explicit line numbers. */
export function hasLineNumbers(code) {
  const lines = String(code).split('\n').filter((l) => l.trim());
  return lines.length > 0 && lines.every((l) => /^\s*\d+\s/.test(l));
}

const CODE_START =
  /^(REM\b|\d+\s|PRINT\b|LET\b|DIM\b|CONST\b|IF\b|ELSEIF\b|ELSE\b|END\b|FOR\b|NEXT\b|WHILE\b|WEND\b|SUB\b|FUNCTION\b|CALL\b|RETURN\b|EXIT\b|GOTO\b|CLS\b|HOME\b|FD\b|BK\b|RT\b|LT\b|PU\b|PD\b|COLOR\b|PEN\b|CIRCLE\b|SETXY\b|PENWIDTH\b|FILL\b|NOFILL\b|TEXT\b|INPUT\b|PSET\b|LINE\b|RECT\b|ELLIPSE\b|TRIANGLE\b|ARC\b|HT\b|HIDETURTLE\b|ST\b|SHOWTURTLE\b|DRAWAXIS\b|DRAWAXIS3D\b|LINE3D\b|ARROW3D\b|POINT3D\b|TEXT3D\b|BOX3D\b|CONE3D\b|CYLINDER3D\b|SPHERE3D\b|PYRAMID3D\b|TORUS3D\b|CAMERA\b|LEGEND\b|DASHED\b|SOLID\b|BGCOLOR\b|ARROW\b|PAUSE\b|WAIT\b|DEG\b|RAD\b|BEEP\b)/i;

const CODE_ASSIGN = /^\s*[A-Za-zÄÖÜäöüß_]\w*\s*(\([^)]*\))?\s*=/;

/** Finds the longest block of lines that look like BASIC. */
function codeFromText(text) {
  const lines = String(text).replace(/\r/g, '').split('\n');
  const isCode = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return false;
    return CODE_START.test(trimmed) || CODE_ASSIGN.test(line);
  };

  let best = [];
  let current = [];

  const flush = () => {
    while (current.length && !current[current.length - 1].trim()) current.pop();
    if (current.length > best.length) best = [...current];
    current = [];
  };

  for (const line of lines) {
    if (isCode(line)) current.push(line);
    else if (!line.trim() && current.length) current.push(line);
    else flush();
  }
  flush();

  return best.length ? best.join('\n') : null;
}

/** Pulls the code out of a model answer — fenced or plain. */
export function extractCode(answer) {
  const text = String(answer || '');

  const fenced = text.match(/(?:```|~~~)[^\n]*\n([\s\S]*?)(?:```|~~~)/);
  if (fenced) return fenced[1].replace(/\r/g, '').trimEnd();

  // Fence opened but never closed (e.g. answer was cut off)
  const open = text.match(/(?:```|~~~)[^\n]*\n([\s\S]*)$/);
  if (open && /[A-Za-z]/.test(open[1])) return open[1].replace(/\r/g, '').trimEnd();

  return codeFromText(text);
}

/** Removes "10 " style prefixes from every line. */
export function stripLineNumbers(code) {
  return String(code)
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/^\s*\d+\s+/, ''))
    .join('\n');
}


/**
 * Splits a model answer into the explanation text and the code block.
 * Handles closed fences, unclosed fences (truncated answers) and plain code.
 */
export function splitAnswer(answer) {
  const text = String(answer || '');

  const closed = text.match(/(?:```|~~~)[^\n]*\n([\s\S]*?)(?:```|~~~)/);
  if (closed) {
    const explanation = (text.slice(0, closed.index) + '\n' + text.slice(closed.index + closed[0].length)).trim();
    return { explanation, code: closed[1].replace(/\r/g, '').trimEnd() };
  }

  const open = text.match(/(?:```|~~~)[^\n]*\n([\s\S]*)$/);
  if (open) {
    return { explanation: text.slice(0, open.index).trim(), code: open[1].replace(/\r/g, '').trimEnd() };
  }

  const code = extractCode(text);
  if (code) {
    return { explanation: text.replace(code, '').trim(), code };
  }
  return { explanation: text.trim(), code: '' };
}

/**
 * Line diff via LCS. Returns the indices of lines in `newCode` that are new or
 * changed, plus counts. Used to paint the proposal inside the editor.
 */
export function diffLines(oldCode, newCode) {
  const a = String(oldCode).replace(/\r/g, '').split('\n');
  const b = String(newCode).replace(/\r/g, '').split('\n');
  const n = a.length;
  const m = b.length;

  if (n > 500 || m > 500) {
    return { changed: b.map((_, index) => index), added: m, removed: n };
  }

  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const matchedB = new Set();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      matchedB.add(j);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const changed = [];
  for (let index = 0; index < m; index++) if (!matchedB.has(index)) changed.push(index);
  return { changed, added: changed.length, removed: n - matchedB.size };
}
