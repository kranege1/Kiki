/**
 * Real IntelliSense engine for Kiki-BASIC (/programmieren).
 * Pure parsing/spec helpers + caret pixel measurement for floating popups.
 */

export const AXIS_STYLE_VALUES = ['vbAxisCenter', 'vbAxisFrame', 'vbNone'];
export const TYPE_VALUES = ['INTEGER', 'LONG', 'SINGLE', 'DOUBLE', 'STRING', 'BOOLEAN', 'COLOR'];

export const CONTROL_PROPS = [
  { name: 'Text', doc: 'Beschriftung (Button/Label/Checkbox) oder Inhalt (Textfeld)' },
  { name: 'Value', doc: 'Zahlenwert (Slider/Checkbox) oder Text' },
  { name: 'Checked', doc: 'Ankreuzfeld: TRUE oder FALSE' },
  { name: 'Min', doc: 'Kleinster Wert eines Sliders' },
  { name: 'Max', doc: 'Größter Wert eines Sliders' },
  { name: 'Step', doc: 'Schrittweite eines Sliders' },
  { name: 'Left', doc: 'X-Position (Pixel oder Achse je nach Anker)' },
  { name: 'Top', doc: 'Y-Position (Pixel oder Achse je nach Anker)' },
  { name: 'Width', doc: 'Breite (0 = automatisch)' },
  { name: 'Height', doc: 'Höhe (0 = automatisch)' },
  { name: 'Visible', doc: 'Sichtbar: TRUE oder FALSE' },
  { name: 'Enabled', doc: 'Aktiv / bedienbar: TRUE oder FALSE' },
  { name: 'Color', doc: 'Farbe (z. B. vbGreen oder "rot")' },
  { name: 'BackColor', doc: 'Hintergrundfarbe (Form oder Element)' },
  { name: 'FontSize', doc: 'Schriftgröße in Pixeln (z. B. 16)' },
  { name: 'Caption', doc: 'VB6-Alias für Text (Beschriftung)' },
];

const CONTROL_PROPS_BY_KIND = {
  form: ['BackColor'],
  button: ['Text', 'Left', 'Top', 'Width', 'Height', 'Visible', 'Enabled', 'Color', 'FontSize', 'Caption'],
  label: ['Text', 'Left', 'Top', 'Width', 'Height', 'Visible', 'Color', 'FontSize', 'Caption'],
  textbox: ['Text', 'Left', 'Top', 'Width', 'Height', 'Visible', 'Enabled', 'Color', 'FontSize'],
  checkbox: ['Checked', 'Text', 'Value', 'Left', 'Top', 'Visible', 'Enabled', 'Color', 'FontSize', 'Caption'],
  slider: ['Value', 'Min', 'Max', 'Step', 'Left', 'Top', 'Width', 'Visible', 'Enabled', 'Color'],
};

export function getPropsForKind(kind) {
  const names = CONTROL_PROPS_BY_KIND[String(kind || '').toLowerCase()];
  if (!names) return CONTROL_PROPS;
  const byName = new Map(CONTROL_PROPS.map((pr) => [pr.name, pr]));
  return names.map((n) => byName.get(n)).filter(Boolean);
}

export const COLOR_VALUES = [
  '"rot"',
  '"orange"',
  '"gelb"',
  '"gruen"',
  '"blau"',
  '"lila"',
  '"braun"',
  '"schwarz"',
  '"weiss"',
  'vbRed',
  'vbBlue',
  'vbGreen',
  'vbYellow',
  'vbOrange',
  'vbBlack',
  'vbWhite',
  'vbCyan',
  'vbMagenta',
  'RGB(r, g, b)',
];

const p = (name, desc, values) => (values ? { name, desc, values } : { name, desc });

export const VALUE_DOCS = {
  vbAxisCenter: 'Achsen in der Mitte (1, Standard)',
  vbAxisFrame: 'Achsen als Rahmen am Rand (2, wie in MATLAB)',
  vbNone: 'Achsen ausblenden (0)',
  vbCanvas: 'Position in Canvas-Pixeln von oben links (fest am Rand)',
  vbAxis: 'Position in DRAWAXIS-Koordinaten (wandert beim Verschieben/Zoomen mit)',
  vbXMin: 'Linker sichtbarer X-Rand nach aktuellem Zoom/Pan',
  vbXMax: 'Rechter sichtbarer X-Rand nach aktuellem Zoom/Pan',
  vbYMin: 'Unterer sichtbarer Y-Rand nach aktuellem Zoom/Pan',
  vbYMax: 'Oberer sichtbarer Y-Rand nach aktuellem Zoom/Pan',
  vbStep: 'Passende Schrittweite für FOR x = vbXMin TO vbXMax STEP vbStep (~250 Punkte)',
  vbAxisNone: 'Achsen ausblenden (0)',
  vbRed: 'Farbe Rot',
  vbBlue: 'Farbe Blau',
  vbGreen: 'Farbe Grün',
  vbYellow: 'Farbe Gelb',
  vbOrange: 'Farbe Orange',
  vbBlack: 'Farbe Schwarz',
  vbWhite: 'Farbe Weiß',
  vbCyan: 'Farbe Cyan (Türkis)',
  vbMagenta: 'Farbe Magenta (Pink)',
  vbCrLf: 'Zeilenumbruch',
  vbNewLine: 'Zeilenumbruch',
  vbTab: 'Tabulator-Abstand',
  INTEGER: 'Ganze Zahl (z. B. 42)',
  LONG: 'Große ganze Zahl',
  SINGLE: 'Kommazahl',
  DOUBLE: 'Genaue Kommazahl',
  STRING: 'Text (z. B. "Hallo")',
  BOOLEAN: 'Wahr (TRUE / 1) oder Falsch (FALSE / 0)',
  COLOR: 'Farbe (z. B. "rot", vbBlue, RGB(r, g, b))',
  TRUE: 'Wahr (1)',
  FALSE: 'Falsch (0)',
  PI: 'Kreiszahl π ≈ 3,14159',
  TIMER: 'Sekunden seit Programmstart',
  MOUSEX: 'aktuelle X-Position der Maus',
  MOUSEY: 'aktuelle Y-Position der Maus',
  MOUSEBTN: '1 wenn Maustaste/Finger gedrückt, sonst 0',
  LASTKEY: 'zuletzt gedrückte Taste (z. B. "a", "Enter", "ArrowLeft")',
  '"rot"': 'Farbe Rot',
  '"orange"': 'Farbe Orange',
  '"gelb"': 'Farbe Gelb',
  '"gruen"': 'Farbe Grün',
  '"blau"': 'Farbe Blau',
  '"lila"': 'Farbe Lila',
  '"braun"': 'Farbe Braun',
  '"schwarz"': 'Farbe Schwarz',
  '"weiss"': 'Farbe Weiß',
  'RGB(r, g, b)': 'Eigene Farbe aus Rot, Grün, Blau (0–255)',
  HOCH: 'Stift hoch (nicht zeichnen)',
  RUNTER: 'Stift runter (zeichnen)',
};

/**
 * Complete parameter specs for Kiki-BASIC commands and builtins.
 * No $-suffix string functions (project convention).
 */
export const COMMAND_SPECS = {
  // --- Runtime bare values ---
  vbXMin: { kind: 'val', paren: false, doc: 'Linker sichtbarer X-Rand nach aktuellem Zoom/Pan', params: [] },
  vbXMax: { kind: 'val', paren: false, doc: 'Rechter sichtbarer X-Rand nach aktuellem Zoom/Pan', params: [] },
  vbYMin: { kind: 'val', paren: false, doc: 'Unterer sichtbarer Y-Rand nach aktuellem Zoom/Pan', params: [] },
  vbYMax: { kind: 'val', paren: false, doc: 'Oberer sichtbarer Y-Rand nach aktuellem Zoom/Pan', params: [] },
  vbStep: { kind: 'val', paren: false, doc: 'Passende Schrittweite (~250 Punkte) für FOR x = vbXMin TO vbXMax STEP vbStep', params: [] },

  // --- Turtle & basic drawing ---
  FD: {
    kind: 'cmd',
    paren: false,
    doc: 'Schildkröte vorwärts bewegen',
    params: [p('schritte', 'Strecke nach vorne in Zeichen-Einheiten')],
  },
  FORWARD: {
    kind: 'cmd',
    paren: false,
    doc: 'Schildkröte vorwärts bewegen (wie FD)',
    params: [p('schritte', 'Strecke nach vorne in Zeichen-Einheiten')],
  },
  BK: {
    kind: 'cmd',
    paren: false,
    doc: 'Schildkröte rückwärts bewegen',
    params: [p('schritte', 'Strecke nach hinten in Zeichen-Einheiten')],
  },
  BACK: {
    kind: 'cmd',
    paren: false,
    doc: 'Schildkröte rückwärts bewegen (wie BK)',
    params: [p('schritte', 'Strecke nach hinten in Zeichen-Einheiten')],
  },
  RT: {
    kind: 'cmd',
    paren: false,
    doc: 'Schildkröte nach rechts drehen',
    params: [p('winkel', 'Drehwinkel rechts (Grad oder RAD je nach Modus)')],
  },
  RIGHT: {
    kind: 'cmd',
    paren: false,
    doc: 'Nach rechts drehen (Befehl) · letzte Zeichen eines Textes (Funktion)',
    params: [p('winkel', 'Drehwinkel rechts')],
    fnParams: [
      p('text', 'Text, aus dem Zeichen genommen werden'),
      p('anzahl', 'Wie viele Zeichen von rechts'),
    ],
  },
  LT: {
    kind: 'cmd',
    paren: false,
    doc: 'Schildkröte nach links drehen',
    params: [p('winkel', 'Drehwinkel links (Grad oder RAD je nach Modus)')],
  },
  LEFT: {
    kind: 'cmd',
    paren: false,
    doc: 'Nach links drehen (Befehl) · erste Zeichen eines Textes (Funktion)',
    params: [p('winkel', 'Drehwinkel links')],
    fnParams: [
      p('text', 'Text, aus dem Zeichen genommen werden'),
      p('anzahl', 'Wie viele Zeichen von links'),
    ],
  },
  SETXY: {
    kind: 'cmd',
    paren: false,
    doc: 'Schildkröte zu einer Position bewegen',
    params: [
      p('x', 'X-Position (0 = Mitte, rechts positiv)'),
      p('y', 'Y-Position (0 = Mitte, oben positiv)'),
    ],
  },
  COLOR: {
    kind: 'cmd',
    paren: false,
    doc: 'Stiftfarbe ändern',
    params: [p('farbe', 'Farbname, vb-Konstante oder RGB(r, g, b)', COLOR_VALUES)],
  },
  PEN: {
    kind: 'cmd',
    paren: false,
    doc: 'Stiftfarbe ändern (wie COLOR)',
    params: [p('farbe', 'Farbname, vb-Konstante oder RGB(r, g, b)', COLOR_VALUES)],
  },
  BGCOLOR: {
    kind: 'cmd',
    paren: false,
    doc: 'Hintergrundfarbe der Zeichenfläche ändern',
    params: [p('farbe', 'Farbname, vb-Konstante oder RGB(r, g, b)', COLOR_VALUES)],
  },
  BGIMAGE: {
    kind: 'cmd',
    paren: false,
    doc: 'Hintergrundbild über die ganze Zeichenfläche legen ("" blendet es aus)',
    params: [p('url', 'Bild-Pfad oder URL, z. B. "/images/uhrturm-gasse.png"')],
  },
  DRAWIMAGE: {
    kind: 'cmd',
    paren: false,
    doc: 'Bild oder Sprite zentriert an (x, y) zeichnen – ideal für Spiele mit mehreren Figuren, Gegenständen & Gegnern',
    params: [
      p('url', 'Bild-Pfad, z. B. "/images/brawl-gem.png"'),
      p('x', 'Mittelpunkt X'),
      p('y', 'Mittelpunkt Y'),
      p('groesse', 'Höhe in Koordinaten-Einheiten (negativ = links/rechts gespiegelt)'),
      p('winkel', 'Optional: Drehung in Grad (0 = aufrecht)'),
      p('deckkraft', 'Optional: Transparenz 0..1 (1 = voll sichtbar)'),
    ],
  },
  SAVEFILE: {
    kind: 'cmd',
    paren: false,
    doc: 'Text oder Arena-Map als Datei herunterladen',
    params: [p('dateiname', 'z. B. "meine-map.txt"'), p('inhalt', 'Text-Inhalt zum Speichern')],
  },
  LOADFILE: {
    kind: 'cmd',
    paren: false,
    doc: 'Text- oder Map-Datei vom Gerät hochladen und in eine Variable laden',
    params: [p('variable', 'Ziel-Variable für den Datei-Inhalt, z. B. mapText')],
  },
  SAVEDATA: {
    kind: 'cmd',
    paren: false,
    doc: 'Spielstand dauerhaft im Browser (localStorage) speichern',
    params: [p('schluessel', 'Name des Spielstands, z. B. "kiki_brawl"'), p('wert', 'Text/Daten zum Speichern')],
  },
  LOADDATA: {
    kind: 'cmd',
    paren: false,
    doc: 'Dauerhaft gespeicherten Spielstand aus dem Browser laden',
    params: [p('schluessel', 'Name des Spielstands, z. B. "kiki_brawl"'), p('variable', 'Ziel-Variable, z. B. saveStr')],
  },
  PENWIDTH: {
    kind: 'cmd',
    paren: false,
    doc: 'Stiftdicke in Pixeln einstellen',
    params: [p('dicke', 'Linienbreite, z. B. 2 oder 6')],
  },
  STIFT: {
    kind: 'cmd',
    paren: false,
    doc: 'Stift anheben oder aufsetzen',
    params: [p('zustand', 'HOCH oder RUNTER', ['HOCH', 'RUNTER'])],
  },
  CIRCLE: {
    kind: 'cmd',
    paren: false,
    doc: 'Kreis zeichnen (am Punkt oder bei x, y)',
    params: [
      p('x', 'Mittelpunkt X (oder nur Radius bei 1 Angabe)'),
      p('y', 'Mittelpunkt Y'),
      p('r', 'Radius des Kreises'),
    ],
    overloads: [
      { count: 1, params: [p('r', 'Radius des Kreises an der aktuellen Position')] },
      {
        count: 3,
        params: [
          p('x', 'Mittelpunkt X'),
          p('y', 'Mittelpunkt Y'),
          p('r', 'Radius des Kreises'),
        ],
      },
    ],
    note: 'Kurzform: CIRCLE r  oder  CIRCLE x, y, r',
  },
  PSET: {
    kind: 'cmd',
    paren: false,
    doc: 'Einen einzelnen Punkt setzen',
    params: [p('x', 'X-Position des Punktes'), p('y', 'Y-Position des Punktes')],
  },
  LINE: {
    kind: 'cmd',
    paren: false,
    doc: 'Linie von (x1, y1) nach (x2, y2) zeichnen',
    params: [
      p('x1', 'Startpunkt X'),
      p('y1', 'Startpunkt Y'),
      p('x2', 'Endpunkt X'),
      p('y2', 'Endpunkt Y'),
    ],
  },
  ARROW: {
    kind: 'cmd',
    paren: false,
    doc: 'Pfeil von (x1, y1) nach (x2, y2) zeichnen',
    params: [
      p('x1', 'Startpunkt X'),
      p('y1', 'Startpunkt Y'),
      p('x2', 'Pfeilspitze X'),
      p('y2', 'Pfeilspitze Y'),
    ],
  },
  RECT: {
    kind: 'cmd',
    paren: false,
    doc: 'Rechteck zeichnen',
    params: [
      p('x', 'Ecke links X'),
      p('y', 'Ecke oben/unten Y'),
      p('breite', 'Breite des Rechtecks'),
      p('hoehe', 'Höhe des Rechtecks'),
    ],
  },
  ELLIPSE: {
    kind: 'cmd',
    paren: false,
    doc: 'Ellipse zeichnen',
    params: [
      p('x', 'Mittelpunkt X'),
      p('y', 'Mittelpunkt Y'),
      p('rx', 'Waagerechter Radius'),
      p('ry', 'Senkrechter Radius'),
    ],
  },
  TRIANGLE: {
    kind: 'cmd',
    paren: false,
    doc: 'Dreieck aus drei Eckpunkten zeichnen',
    params: [
      p('x1', 'Ecke 1 X'),
      p('y1', 'Ecke 1 Y'),
      p('x2', 'Ecke 2 X'),
      p('y2', 'Ecke 2 Y'),
      p('x3', 'Ecke 3 X'),
      p('y3', 'Ecke 3 Y'),
    ],
  },
  ARC: {
    kind: 'cmd',
    paren: false,
    doc: 'Kreisbogen zeichnen',
    params: [
      p('x', 'Mittelpunkt X'),
      p('y', 'Mittelpunkt Y'),
      p('r', 'Radius des Bogens'),
      p('startGrad', 'Startwinkel (Grad oder RAD je nach Modus)'),
      p('endGrad', 'Endwinkel (Grad oder RAD je nach Modus)'),
    ],
  },
  TEXT: {
    kind: 'cmd',
    paren: false,
    doc: 'Text auf die Zeichenfläche schreiben',
    params: [
      p('text', 'Text in Anführungszeichen oder Variable'),
      p('x', 'X-Position'),
      p('y', 'Y-Position'),
    ],
  },
  LEGEND: {
    kind: 'cmd',
    paren: false,
    doc: 'Legenden-Zeile oben links anzeigen',
    params: [p('text', 'Beschriftungstext für die Legende')],
  },
  DRAWAXIS: {
    kind: 'cmd',
    paren: false,
    doc: 'Koordinaten-Achsen und Bereich festlegen',
    params: [
      p('xmin', 'Kleinster X-Wert (linker Rand)'),
      p('xmax', 'Größter X-Wert (rechter Rand, muss > xmin sein)'),
      p('ymin', 'Kleinster Y-Wert (unterer Rand)'),
      p('ymax', 'Größter Y-Wert (oberer Rand, muss > ymin sein)'),
      p('stil', 'Optional: Achsen-Darstellung', AXIS_STYLE_VALUES),
    ],
    overloads: [
      { count: 1, params: [p('stil', 'Achsen-Darstellung (oder xmin bei 4–5 Angaben)', AXIS_STYLE_VALUES)] },
      {
        count: 2,
        params: [
          p('xmax', 'Bereich von -xmax bis +xmax'),
          p('ymax', 'Bereich von -ymax bis +ymax'),
        ],
      },
      {
        count: 3,
        params: [
          p('xmax', 'Bereich von -xmax bis +xmax'),
          p('ymax', 'Bereich von -ymax bis +ymax'),
          p('stil', 'Achsen-Darstellung', AXIS_STYLE_VALUES),
        ],
      },
      {
        count: 4,
        params: [
          p('xmin', 'Kleinster X-Wert (linker Rand)'),
          p('xmax', 'Größter X-Wert (rechter Rand, muss > xmin sein)'),
          p('ymin', 'Kleinster Y-Wert (unterer Rand)'),
          p('ymax', 'Größter Y-Wert (oberer Rand, muss > ymin sein)'),
        ],
      },
      {
        count: 5,
        params: [
          p('xmin', 'Kleinster X-Wert (linker Rand)'),
          p('xmax', 'Größter X-Wert (rechter Rand, muss > xmin sein)'),
          p('ymin', 'Kleinster Y-Wert (unterer Rand)'),
          p('ymax', 'Größter Y-Wert (oberer Rand, muss > ymin sein)'),
          p('stil', 'Achsen-Darstellung', AXIS_STYLE_VALUES),
        ],
      },
    ],
    note: 'Formen: DRAWAXIS stil | xmax, ymax [, stil] | xmin, xmax, ymin, ymax [, stil]',
  },

  // --- 3D drawing ---
  DRAWAXIS3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Koordinatensystem mit drehbarer Kamera',
    params: [p('bereich', 'Optional: halbe Achsenlänge (z. B. 5) – oder 6 Angaben xmin..zmax')],
    overloads: [
      { count: 1, params: [p('bereich', 'Halbe Achsenlänge, z. B. 5 für -5..5')] },
      {
        count: 6,
        params: [
          p('xmin', 'Kleinster X-Wert'),
          p('xmax', 'Größter X-Wert'),
          p('ymin', 'Kleinster Y-Wert'),
          p('ymax', 'Größter Y-Wert'),
          p('zmin', 'Kleinster Z-Wert'),
          p('zmax', 'Größter Z-Wert'),
        ],
      },
    ],
  },
  LINE3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Linie zeichnen',
    params: [
      p('x1', 'Start X'),
      p('y1', 'Start Y'),
      p('z1', 'Start Z'),
      p('x2', 'Ende X'),
      p('y2', 'Ende Y'),
      p('z2', 'Ende Z'),
    ],
  },
  ARROW3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Pfeil (Vektor) zeichnen',
    params: [
      p('x1', 'Start X'),
      p('y1', 'Start Y'),
      p('z1', 'Start Z'),
      p('x2', 'Spitze X'),
      p('y2', 'Spitze Y'),
      p('z2', 'Spitze Z'),
    ],
  },
  POINT3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Punkt setzen',
    params: [p('x', 'X-Koordinate'), p('y', 'Y-Koordinate'), p('z', 'Z-Koordinate')],
  },
  TEXT3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Beschriftung an einer Position',
    params: [
      p('text', 'Beschriftungstext'),
      p('x', 'X-Koordinate'),
      p('y', 'Y-Koordinate'),
      p('z', 'Z-Koordinate'),
    ],
  },
  BOX3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Quader oder Würfel zeichnen',
    params: [
      p('x', 'Mittelpunkt/Ecke X'),
      p('y', 'Mittelpunkt/Ecke Y'),
      p('z', 'Mittelpunkt/Ecke Z'),
      p('dx', 'Breite in X-Richtung'),
      p('dy', 'Tiefe in Y-Richtung'),
      p('dz', 'Höhe in Z-Richtung'),
    ],
  },
  CONE3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Kegel zeichnen',
    params: [
      p('x', 'Basis-Mittelpunkt X'),
      p('y', 'Basis-Mittelpunkt Y'),
      p('z', 'Basis-Mittelpunkt Z'),
      p('r', 'Radius der Grundfläche'),
      p('h', 'Höhe des Kegels'),
    ],
  },
  CYLINDER3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Zylinder zeichnen',
    params: [
      p('x', 'Basis-Mittelpunkt X'),
      p('y', 'Basis-Mittelpunkt Y'),
      p('z', 'Basis-Mittelpunkt Z'),
      p('r', 'Radius der Grundfläche'),
      p('h', 'Höhe des Zylinders'),
    ],
  },
  SPHERE3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Kugel zeichnen',
    params: [
      p('x', 'Mittelpunkt X'),
      p('y', 'Mittelpunkt Y'),
      p('z', 'Mittelpunkt Z'),
      p('r', 'Radius der Kugel'),
    ],
  },
  PYRAMID3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Pyramide zeichnen',
    params: [
      p('x', 'Basis-Mittelpunkt X'),
      p('y', 'Basis-Mittelpunkt Y'),
      p('z', 'Basis-Mittelpunkt Z'),
      p('breite', 'Seitenlänge der quadratischen Grundfläche'),
      p('hoehe', 'Höhe der Pyramide'),
    ],
  },
  TORUS3D: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Torus (Donut) zeichnen',
    params: [
      p('x', 'Mittelpunkt X'),
      p('y', 'Mittelpunkt Y'),
      p('z', 'Mittelpunkt Z'),
      p('R', 'Großer Ring-Radius'),
      p('r', 'Kleiner Rohr-Radius'),
    ],
  },
  CAMERA: {
    kind: 'cmd',
    paren: false,
    doc: '3D-Kamerawinkel festlegen',
    params: [
      p('yaw', 'Seitliche Drehung in Grad (z. B. 35)'),
      p('pitch', 'Neigung nach oben/unten in Grad (z. B. 25)'),
    ],
  },

  // --- Flow / IO / Mode commands ---
  PRINT: {
    kind: 'cmd',
    paren: false,
    doc: 'Text oder Zahlen in der Ausgabe anzeigen',
    params: [p('ausdruck', 'Wert oder Text (; ohne Abstand, , mit Abstand)')],
  },
  INPUT: {
    kind: 'cmd',
    paren: false,
    doc: 'Eingabe vom Benutzer abfragen',
    params: [p('"Frage"; variable', 'Eingabetext und Variable für die Antwort')],
  },
  PAUSE: {
    kind: 'cmd',
    paren: false,
    doc: 'Kurz warten (für Animationen)',
    params: [p('ms', 'Wartezeit in Millisekunden (1000 = 1 Sekunde)')],
  },
  WAIT: {
    kind: 'cmd',
    paren: false,
    doc: 'Kurz warten (wie PAUSE)',
    params: [p('ms', 'Wartezeit in Millisekunden (1000 = 1 Sekunde)')],
  },
  BUTTON: {
    kind: 'cmd',
    paren: false,
    doc: 'Klickbaren Button auf der Zeichenfläche platzieren',
    params: [
      p('name', 'Eindeutiger Name in Anführungszeichen, z. B. "btnStart"'),
      p('text', 'Beschriftung auf dem Button, z. B. "Los!"'),
      p('x', 'X-Position (Pixel bei vbCanvas, sonst Achse bei vbAxis)'),
      p('y', 'Y-Position (Pixel bei vbCanvas, sonst Achse bei vbAxis)'),
      p('modus/breite', 'Optional: vbCanvas | vbAxis (oder Breite)', ['vbCanvas', 'vbAxis']),
      p('hoehe', 'Optional: Höhe'),
      p('modus', 'Optional: vbCanvas (fest) oder vbAxis (mit Achsen verschiebbar)', ['vbCanvas', 'vbAxis']),
    ],
  },
  TEXTBOX: {
    kind: 'cmd',
    paren: false,
    doc: 'Eingabe-Textfeld auf der Zeichenfläche platzieren',
    params: [
      p('name', 'Eindeutiger Name in Anführungszeichen, z. B. "txtName"'),
      p('x', 'X-Position (Pixel bei vbCanvas, sonst Achse bei vbAxis)'),
      p('y', 'Y-Position (Pixel bei vbCanvas, sonst Achse bei vbAxis)'),
      p('modus/breite', 'Optional: vbCanvas | vbAxis (oder Breite)', ['vbCanvas', 'vbAxis']),
      p('hoehe', 'Optional: Höhe'),
      p('starttext', 'Optional: vorgefüllter Text'),
      p('modus', 'Optional: vbCanvas (fest) oder vbAxis (mit Achsen verschiebbar)', ['vbCanvas', 'vbAxis']),
    ],
  },
  SETTEXT: {
    kind: 'cmd',
    paren: false,
    doc: 'Text eines Textfelds, Labels oder Buttons ändern',
    params: [
      p('name', 'Name des Elements, z. B. "txtName"'),
      p('wert', 'Neuer Text'),
    ],
  },
  LABEL: {
    kind: 'cmd',
    paren: false,
    doc: 'Text-Beschriftung ohne Rahmen auf der Form',
    params: [
      p('name', 'Eindeutiger Name, z. B. "lblTitel"'),
      p('text', 'Angezeigter Text'),
      p('x', 'X-Position'),
      p('y', 'Y-Position'),
      p('modus/breite', 'Optional: vbCanvas | vbAxis (oder Breite)', ['vbCanvas', 'vbAxis']),
    ],
  },
  CHECKBOX: {
    kind: 'cmd',
    paren: false,
    doc: 'Ankreuzfeld (TRUE/FALSE) auf der Form',
    params: [
      p('name', 'Eindeutiger Name, z. B. "chkGitter"'),
      p('text', 'Beschriftung neben dem Kästchen'),
      p('x', 'X-Position'),
      p('y', 'Y-Position'),
      p('wert', 'Optional: TRUE/FALSE (oder 1/0)'),
      p('modus', 'Optional: vbCanvas | vbAxis', ['vbCanvas', 'vbAxis']),
    ],
  },
  SLIDER: {
    kind: 'cmd',
    paren: false,
    doc: 'Schieberegler für Zahlenwerte (ideal für Parameter/Mathe)',
    params: [
      p('name', 'Eindeutiger Name, z. B. "sldAmp"'),
      p('x', 'X-Position'),
      p('y', 'Y-Position'),
      p('min', 'Kleinster Wert'),
      p('max', 'Größter Wert'),
      p('wert', 'Startwert'),
      p('step', 'Optional: Schrittweite (z. B. 0.1)'),
      p('breite', 'Optional: Breite in Pixeln'),
      p('modus', 'Optional: vbCanvas | vbAxis', ['vbCanvas', 'vbAxis']),
    ],
  },
  SETVAL: {
    kind: 'cmd',
    paren: false,
    doc: 'Zahlenwert eines Sliders oder einer Checkbox setzen',
    params: [
      p('name', 'Name des Elements, z. B. "sldAmp"'),
      p('wert', 'Zahl (oder TRUE/FALSE)'),
    ],
  },
  GETVAL: {
    kind: 'fn',
    paren: true,
    doc: 'Zahlenwert eines Sliders oder einer Checkbox (1/0) lesen',
    params: [p('name', 'Name des Elements, z. B. "sldAmp"')],
  },
  CLEARUI: { kind: 'cmd', paren: false, doc: 'Alle Buttons und Textfelder entfernen', params: [] },
  WAITKEY: {
    kind: 'cmd',
    paren: false,
    doc: 'Wartet, bis eine Taste gedrückt wird',
    params: [p('variable', 'Optional: Variable für den Tastennamen, z. B. k')],
  },
  CLICKED: {
    kind: 'fn',
    paren: true,
    doc: '1, wenn ein Button gerade angeklickt wurde (danach wieder 0)',
    params: [p('name', 'Name des Buttons, z. B. "btnStart"')],
  },
  GETTEXT: {
    kind: 'fn',
    paren: true,
    doc: 'Aktuellen Text aus einem Textfeld lesen',
    params: [p('name', 'Name des Textfelds, z. B. "txtName"')],
  },
  KEYDOWN: {
    kind: 'fn',
    paren: true,
    doc: '1, solange eine Taste gedrückt gehalten wird',
    params: [p('taste', 'Tastenname, z. B. "ArrowLeft", "a", "space", "Enter"')],
  },
  SWAP: {
    kind: 'cmd',
    paren: false,
    doc: 'Werte zweier Variablen vertauschen',
    params: [p('a', 'Erste Variable'), p('b', 'Zweite Variable')],
  },
  HOME: { kind: 'cmd', paren: false, doc: 'Schildkröte zurück in die Mitte (0, 0)', params: [] },
  CLS: { kind: 'cmd', paren: false, doc: 'Zeichenfläche und Textausgabe leeren', params: [] },
  PU: { kind: 'cmd', paren: false, doc: 'Stift hoch (nicht zeichnen)', params: [] },
  PENUP: { kind: 'cmd', paren: false, doc: 'Stift hoch (wie PU)', params: [] },
  PD: { kind: 'cmd', paren: false, doc: 'Stift runter (zeichnen)', params: [] },
  PENDOWN: { kind: 'cmd', paren: false, doc: 'Stift runter (wie PD)', params: [] },
  UP: { kind: 'cmd', paren: false, doc: 'Stift hoch (wie PU)', params: [] },
  DOWN: { kind: 'cmd', paren: false, doc: 'Stift runter (wie PD)', params: [] },
  HOCH: { kind: 'cmd', paren: false, doc: 'Stift hoch', params: [] },
  RUNTER: { kind: 'cmd', paren: false, doc: 'Stift runter', params: [] },
  FILL: { kind: 'cmd', paren: false, doc: 'Formen ab jetzt ausfüllen', params: [] },
  NOFILL: { kind: 'cmd', paren: false, doc: 'Formen wieder nur als Umriss zeichnen', params: [] },
  DASHED: { kind: 'cmd', paren: false, doc: 'Ab jetzt gestrichelte Linien zeichnen', params: [] },
  SOLID: { kind: 'cmd', paren: false, doc: 'Ab jetzt durchgezogene Linien zeichnen', params: [] },
  HT: { kind: 'cmd', paren: false, doc: 'Schildkröte ausblenden', params: [] },
  HIDETURTLE: { kind: 'cmd', paren: false, doc: 'Schildkröte ausblenden', params: [] },
  ST: { kind: 'cmd', paren: false, doc: 'Schildkröte einblenden', params: [] },
  SHOWTURTLE: { kind: 'cmd', paren: false, doc: 'Schildkröte einblenden', params: [] },
  BEEP: { kind: 'cmd', paren: false, doc: 'Kurzen Signalton abspielen', params: [] },
  TONE: {
    kind: 'cmd',
    paren: false,
    doc: 'Einzelnen Ton in Hertz für eine Dauer spielen',
    params: [p('freq', 'Tonhöhe in Hz (z. B. 440 = A4)'), p('ms', 'Dauer in Millisekunden (z. B. 250)')],
  },
  PLAY: {
    kind: 'cmd',
    paren: false,
    doc: 'Melodie in QBasic-MML-Notation abspielen',
    params: [
      p('melodie', 'z. B. "T120 O4 Ibell C4 D4 E4 G2"'),
      p('loop', 'Optional: TRUE für Endlosschleife', ['TRUE', 'FALSE']),
    ],
  },
  PLAYMIDI: {
    kind: 'cmd',
    paren: false,
    doc: 'Hochgeladene .mid-Musikdatei abspielen',
    params: [
      p('datei', 'Dateiname aus dem 🎵 Musik-Menü, z. B. "song.mid"'),
      p('loop', 'Optional: TRUE für Endlosschleife', ['TRUE', 'FALSE']),
    ],
  },
  STOPMUSIC: { kind: 'cmd', paren: false, doc: 'Laufende Musik / MIDI sofort stoppen', params: [] },
  MUSICVOL: {
    kind: 'cmd',
    paren: false,
    doc: 'Musik-Lautstärke einstellen (0–100)',
    params: [p('prozent', 'Lautstärke von 0 (stumm) bis 100 (laut)')],
  },
  SFX: {
    kind: 'cmd',
    paren: false,
    doc: 'Sound-Effekt parallel zur Musik abspielen (Hybrid: echte Datei in /sfx/ oder eingebauter Synth)',
    params: [p('effekt', 'Effektname oder Dateiname', ['"paper"', '"pickup"', '"oil"', '"unlock"', '"door"', '"bell"', '"cafe"', '"footstep"', '"error"', '"chest"', '"win"', '"click"'])],
  },
  SFXVOL: {
    kind: 'cmd',
    paren: false,
    doc: 'Lautstärke der Sound-Effekte einstellen (0–100)',
    params: [p('prozent', 'Lautstärke von 0 (stumm) bis 100 (laut)')],
  },
  SAY: {
    kind: 'cmd',
    paren: true,
    doc: 'Text vorlesen lassen (Gemini-Stimme mit Offline-Fallback, Musik wird kurz leiser)',
    params: [
      p('text', 'Satz, der gesprochen werden soll'),
      p('geschlecht', 'Optional: "W" (weiblich) oder "M" (männlich) – oder direkt ein Stimmenname', ['"W"', '"M"']),
      p('stimme', 'Optional: Stimmenname (z. B. "Leda", "Charon", "system")', ['"Leda"', '"Aoede"', '"Kore"', '"Zephyr"', '"Charon"', '"Puck"', '"Fenrir"', '"Orus"', '"system"']),
    ],
  },
  SPRITE: {
    kind: 'cmd',
    paren: false,
    doc: 'Spielfigur an Position (x, y) setzen (Fußpunkt-Anker)',
    params: [
      p('bild', 'Bild-URL (z. B. "/images/uhrturm-held.png") oder "" zum Ausblenden'),
      p('x', 'X-Position (im DRAWAXIS-Bereich)'),
      p('y', 'Y-Position der Füße'),
      p('groessePct', 'Optional: Höhe in % der Zeichenfläche (Standard: 32)'),
    ],
  },
  WALK: {
    kind: 'cmd',
    paren: false,
    doc: 'Spielfigur sanft animiert zu (x, y) laufen lassen (bleibt im WALKAREA-Boden)',
    params: [
      p('x', 'Ziel-X'),
      p('y', 'Ziel-Y (Fußpunkt)'),
      p('tempo', 'Optional: Geschwindigkeit in Einheiten/Sek. (Standard: 38)'),
    ],
  },
  SPRITEFRAMES: {
    kind: 'cmd',
    paren: false,
    doc: 'Lauf-Animationsbilder (Standbild, Schritt 1, Schritt 2…) festlegen',
    params: [
      p('stand', 'Bild-URL im Stehen'),
      p('walk1', 'Bild-URL Schritt 1'),
      p('walk2', 'Optional: Bild-URL Schritt 2'),
    ],
  },
  WALKAREA: {
    kind: 'cmd',
    paren: false,
    doc: 'Begehbaren Bodenbereich als Polygon festlegen – Figur läuft nie in die Luft',
    params: [
      p('ecken', 'x1, y1, x2, y2, x3, y3… (mind. 3 Ecken) oder DEBUG / OFF', ['DEBUG', 'OFF']),
    ],
  },
  RANDOMIZE: { kind: 'cmd', paren: false, doc: 'Zufallszahlen neu mischen', params: [] },
  DEG: {
    kind: 'cmd',
    paren: false,
    doc: 'Auf Grad umschalten · oder DEG(rad) → Grad',
    params: [],
    fnParams: [p('rad', 'Winkel in Radiant (Bogenmaß), der in Grad umgerechnet wird')],
  },
  RAD: {
    kind: 'cmd',
    paren: false,
    doc: 'Auf Bogenmaß umschalten · oder RAD(grad) → Radiant',
    params: [],
    fnParams: [p('grad', 'Winkel in Grad, der in Radiant umgerechnet wird')],
  },

  // --- Math functions ---
  ABS: { kind: 'fn', paren: true, doc: 'Betrag einer Zahl (ohne Minus)', params: [p('zahl', 'Zahl')] },
  INT: { kind: 'fn', paren: true, doc: 'Auf die nächstkleinere ganze Zahl abrunden', params: [p('zahl', 'Zahl, die abgerundet wird')] },
  FIX: { kind: 'fn', paren: true, doc: 'Nachkommastellen abschneiden', params: [p('zahl', 'Zahl')] },
  ROUND: {
    kind: 'fn',
    paren: true,
    doc: 'Zahl runden (optional auf n Stellen)',
    params: [p('zahl', 'Zahl, die gerundet wird'), p('stellen', 'Optional: Nachkommastellen (Standard 0)')],
  },
  SQR: { kind: 'fn', paren: true, doc: 'Quadratwurzel berechnen', params: [p('zahl', 'Nicht-negative Zahl')] },
  SGN: { kind: 'fn', paren: true, doc: 'Vorzeichen: -1, 0 oder 1', params: [p('zahl', 'Zahl')] },
  SIN: { kind: 'fn', paren: true, doc: 'Sinus (Grad oder RAD je nach Modus)', params: [p('winkel', 'Winkel (Standard: Grad)')] },
  COS: { kind: 'fn', paren: true, doc: 'Cosinus (Grad oder RAD je nach Modus)', params: [p('winkel', 'Winkel (Standard: Grad)')] },
  TAN: { kind: 'fn', paren: true, doc: 'Tangens (Grad oder RAD je nach Modus)', params: [p('winkel', 'Winkel (Standard: Grad)')] },
  ATN: { kind: 'fn', paren: true, doc: 'Arkustangens (Grad oder RAD je nach Modus)', params: [p('wert', 'Verhältnis y / x')] },
  ATN2: {
    kind: 'fn',
    paren: true,
    doc: 'Winkel aus y und x (alle Quadranten)',
    params: [p('y', 'Gegenkathete / Y-Differenz'), p('x', 'Ankathete / X-Differenz')],
  },
  EXP: { kind: 'fn', paren: true, doc: 'Exponentialfunktion e^x', params: [p('x', 'Exponent')] },
  LOG: { kind: 'fn', paren: true, doc: 'Natürlicher Logarithmus ln(x)', params: [p('x', 'Positive Zahl')] },
  MIN: {
    kind: 'fn',
    paren: true,
    doc: 'Kleinere von zwei Zahlen',
    params: [p('a', 'Erste Zahl'), p('b', 'Zweite Zahl')],
  },
  MAX: {
    kind: 'fn',
    paren: true,
    doc: 'Größere von zwei Zahlen',
    params: [p('a', 'Erste Zahl'), p('b', 'Zweite Zahl')],
  },
  RND: {
    kind: 'fn',
    paren: true,
    doc: 'Zufallszahl: RND (0..1) oder RND(n) (0..n-1)',
    params: [p('n', 'Optional: ganze Zahl von 0 bis n-1')],
  },
  RGB: {
    kind: 'fn',
    paren: true,
    doc: 'Farbe aus Rot, Grün und Blau mischen',
    params: [
      p('r', 'Rot-Anteil (0–255)'),
      p('g', 'Grün-Anteil (0–255)'),
      p('b', 'Blau-Anteil (0–255)'),
    ],
  },
  IIF: {
    kind: 'fn',
    paren: true,
    doc: 'Inline-Wenn: gibt wahrWert oder falschWert zurück',
    params: [
      p('bedingung', 'Test, z. B. x > 0'),
      p('wahrWert', 'Ergebnis wenn wahr'),
      p('falschWert', 'Ergebnis wenn falsch'),
    ],
  },

  // --- Conversion & array functions ---
  CINT: { kind: 'fn', paren: true, doc: 'In ganze Zahl runden', params: [p('wert', 'Zahl oder Text')] },
  CLNG: { kind: 'fn', paren: true, doc: 'In große ganze Zahl umwandeln', params: [p('wert', 'Zahl oder Text')] },
  CDBL: { kind: 'fn', paren: true, doc: 'In Kommazahl umwandeln', params: [p('wert', 'Zahl oder Text')] },
  CSTR: { kind: 'fn', paren: true, doc: 'In Text umwandeln', params: [p('wert', 'Beliebiger Wert')] },
  CBOOL: { kind: 'fn', paren: true, doc: 'In Wahrheitswert (TRUE/FALSE) umwandeln', params: [p('wert', 'Zahl oder Ausdruck')] },
  UBOUND: { kind: 'fn', paren: true, doc: 'Höchster Index eines Feldes', params: [p('array', 'Name des Feldes, z. B. a')] },
  LBOUND: { kind: 'fn', paren: true, doc: 'Kleinster Index eines Feldes (0)', params: [p('array', 'Name des Feldes, z. B. a')] },

  // --- String functions (no $-suffix!) ---
  LEN: { kind: 'fn', paren: true, doc: 'Anzahl Zeichen eines Textes', params: [p('text', 'Text')] },
  MID: {
    kind: 'fn',
    paren: true,
    doc: 'Teil eines Textes ausschneiden',
    params: [
      p('text', 'Quelltext'),
      p('start', 'Startposition (ab 1)'),
      p('laenge', 'Optional: Anzahl Zeichen'),
    ],
  },
  INSTR: {
    kind: 'fn',
    paren: true,
    doc: 'Position eines Suchtextes finden (0 = nicht gefunden)',
    params: [
      p('text', 'Text, in dem gesucht wird'),
      p('suche', 'Gesuchter Teiltext'),
    ],
  },
  REPLACE: {
    kind: 'fn',
    paren: true,
    doc: 'Textstellen ersetzen',
    params: [
      p('text', 'Ausgangstext'),
      p('alt', 'Was ersetzt werden soll'),
      p('neu', 'Wodurch ersetzt wird'),
    ],
  },
  SPACE: { kind: 'fn', paren: true, doc: 'Mehrere Leerzeichen erzeugen', params: [p('anzahl', 'Wie viele Leerzeichen')] },
  UCASE: { kind: 'fn', paren: true, doc: 'Text in Großbuchstaben', params: [p('text', 'Text')] },
  LCASE: { kind: 'fn', paren: true, doc: 'Text in Kleinbuchstaben', params: [p('text', 'Text')] },
  TRIM: { kind: 'fn', paren: true, doc: 'Leerzeichen links und rechts entfernen', params: [p('text', 'Text')] },
  VAL: { kind: 'fn', paren: true, doc: 'Text in Zahl umwandeln', params: [p('text', 'Zahl als Text, z. B. "42"')] },
  STR: { kind: 'fn', paren: true, doc: 'Zahl in Text umwandeln', params: [p('zahl', 'Zahl')] },
  CHR: { kind: 'fn', paren: true, doc: 'Zeichen zum ASCII/Unicode-Code', params: [p('code', 'Zeichencode, z. B. 65 → "A"')] },
  ASC: { kind: 'fn', paren: true, doc: 'Code des ersten Zeichens', params: [p('text', 'Text (erstes Zeichen wird geprüft)')] },
};

const CONTROL_START_SKIP = new Set([
  'IF', 'ELSEIF', 'ELSE', 'END', 'FOR', 'TO', 'STEP', 'NEXT', 'WHILE', 'WEND',
  'DO', 'LOOP', 'UNTIL', 'SELECT', 'CASE', 'SUB', 'FUNCTION', 'RETURN', 'EXIT',
  'GOTO', 'LET', 'DIM', 'AS', 'CONST', 'THEN', 'REM', 'STOP', 'RANDOMIZE',
]);

/**
 * Formats a parameter list like "xmin, xmax, ymin, ymax [, stil]".
 */
export function formatParamList(params) {
  if (!params || !params.length) return '';
  return params.map((param) => param.name).join(', ');
}

export function formatSignatureShort(name, spec) {
  if (!spec) return '';
  const list = spec.fnParams && spec.kind === 'fn' ? spec.fnParams : spec.params;
  if (!list || !list.length) return '';
  const body = formatParamList(list);
  return spec.paren ? `(${body})` : ` ${body}`;
}

/**
 * Extracts user-defined SUBs, FUNCTIONs and variables from editor source.
 * Variable names keep their original case (Kiki-BASIC is case-sensitive).
 */
export function extractUserSymbols(source, reserved = null) {
  const subs = new Map(); // UPPER -> { name, kind: 'sub'|'fn', params: string[] }
  const vars = new Map(); // exactCase -> { name, kind: 'var' }
  const lines = String(source || '').split('\n');

  const isReserved = (w) => {
    const up = w.toUpperCase();
    return (reserved && reserved.has(up)) || Boolean(COMMAND_SPECS[up]) || CONTROL_START_SKIP.has(up);
  };

  for (const raw of lines) {
    // Strip comments (outside strings)
    let line = '';
    let inStr = false;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (c === '"') {
        if (inStr && raw[i + 1] === '"') {
          line += '""';
          i++;
          continue;
        }
        inStr = !inStr;
      } else if (!inStr && c === "'") {
        break;
      }
      line += c;
    }
    const trimmed = line.trim();
    if (!trimmed || /^REM\b/i.test(trimmed)) continue;

    const procMatch = trimmed.match(/^(SUB|FUNCTION)\s+([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)\s*(?:\(([^)]*)\))?/i);
    if (procMatch) {
      const kind = procMatch[1].toUpperCase() === 'FUNCTION' ? 'fn' : 'sub';
      const name = procMatch[2];
      const rawParams = (procMatch[3] || '').split(',').map((s) => s.trim()).filter(Boolean);
      const params = [];
      const paramTypes = [];
      for (const rp of rawParams) {
        const cleaned = rp.replace(/^\s*(?:BYVAL|BYREF)\s+/i, '').trim();
        const tm = cleaned.match(/^([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)(?:\s+AS\s+([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*))?/i);
        if (!tm) continue;
        params.push(tm[1]);
        paramTypes.push(tm[2] ? tm[2].toUpperCase() : '');
      }
      subs.set(name.toUpperCase(), { name, kind, params, paramTypes });
      for (const param of params) {
        if (/^[A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*$/.test(param) && !isReserved(param)) {
          vars.set(param, { name: param, kind: 'var' });
        }
      }
      continue;
    }

    const dimMatch = trimmed.match(/^(?:DIM|CONST)\s+([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)/i);
    if (dimMatch && !isReserved(dimMatch[1])) {
      vars.set(dimMatch[1], { name: dimMatch[1], kind: 'var' });
    }

    const forMatch = trimmed.match(/^FOR\s+([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)\s*=/i);
    if (forMatch && !isReserved(forMatch[1])) {
      vars.set(forMatch[1], { name: forMatch[1], kind: 'var' });
    }

    const assignMatch = trimmed.match(/^(?:LET\s+)?([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)\s*(?:\([^)]*\))?\s*=/i);
    if (assignMatch && !isReserved(assignMatch[1])) {
      vars.set(assignMatch[1], { name: assignMatch[1], kind: 'var' });
    }

    const inputMatch = trimmed.match(/^INPUT\b.*[;,]\s*([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)\s*$/i);
    if (inputMatch && !isReserved(inputMatch[1])) {
      vars.set(inputMatch[1], { name: inputMatch[1], kind: 'var' });
    }
  }

  return { subs, vars };
}

/**
 * Returns true if caret is inside a comment or string literal on its line.
 */
export function isInCommentOrString(text, pos) {
  const lineStart = text.lastIndexOf('\n', pos - 1) + 1;
  let inString = false;
  for (let i = lineStart; i < pos; i++) {
    const c = text[i];
    if (c === '"') {
      if (inString && text[i + 1] === '"') {
        i++;
        continue;
      }
      inString = !inString;
    } else if (!inString && c === "'") {
      return { blocked: true, inComment: true, inString: false };
    } else if (!inString && /[Rr][Ee][Mm]\b/.test(text.slice(i, i + 4))) {
      const prev = i === lineStart ? ' ' : text[i - 1];
      if (!/[A-Za-z0-9_ÄÖÜäöüß]/.test(prev)) {
        return { blocked: true, inComment: true, inString: false };
      }
    }
  }
  return { blocked: inString, inComment: false, inString };
}

function splitArgStats(text, start, caret, end) {
  let argIndex = 0;
  let totalArgs = 1;
  let depth = 0;
  let inString = false;
  let argStart = start;
  let hasContent = false;

  for (let i = start; i < end; i++) {
    const c = text[i];
    if (c === '"') {
      if (inString && text[i + 1] === '"') {
        i++;
        continue;
      }
      inString = !inString;
      if (i >= start) hasContent = true;
      continue;
    }
    if (inString) continue;
    if (c === "'" && i >= start) break;
    if (c === '(') depth++;
    else if (c === ')') {
      if (depth === 0) break;
      depth--;
    } else if (c === ',' && depth === 0) {
      totalArgs++;
      if (i < caret) {
        argIndex++;
        argStart = i + 1;
      }
    } else if (!/\s/.test(c)) {
      hasContent = true;
    }
  }

  // Advance argStart past whitespace
  while (argStart < caret && /\s/.test(text[argStart])) argStart++;
  const argText = text.slice(argStart, caret);
  return { argIndex, totalArgs: hasContent || totalArgs > 1 ? totalArgs : 0, argStart, argText };
}

function resolveSpecParams(spec, totalArgs, inParens) {
  if (!spec) return [];
  if (inParens && spec.fnParams && spec.fnParams.length) {
    return spec.fnParams;
  }
  if (spec.overloads && spec.overloads.length) {
    const match = spec.overloads.find((o) => o.count === totalArgs);
    if (match) return match.params;
  }
  return spec.params || [];
}

/**
 * Detects the active call at `caret` — supports BOTH:
 *  1. Nested parenthesized calls like INT(runs/5) inside DRAWAXIS ...
 *  2. Space-separated BASIC commands like DRAWAXIS 0, 0, 0, INT(runs/5), vbAxisFrame
 */
export function getActiveCallContext(text, caret, userSymbols = { subs: new Map(), vars: new Map() }) {
  const lineStart = text.lastIndexOf('\n', caret - 1) + 1;
  let lineEnd = text.indexOf('\n', caret);
  if (lineEnd === -1) lineEnd = text.length;

  // Allow string-typing inside COLOR/BGCOLOR/etc., block comments.
  const lineState = isInCommentOrString(text, caret);
  if (lineState.inComment) return null;

  // 0) Type completion right after AS (e.g. SUB Kreis(farbe AS |  or  DIM c AS |)
  if (!lineState.inString) {
    const asMatch = text.slice(lineStart, caret).match(/\bAS[ \t]+([A-Za-zÄÖÜäöüß_]*)$/i);
    if (asMatch) {
      return {
        name: 'AS',
        kind: 'kw',
        doc: 'Datentyp wählen',
        note: 'COLOR ist ein Kiki-Alias für Farb-Strings (z. B. RGB(r, g, b), vbRed, "rot")',
        params: [p('typ', 'Datentyp für Variable oder Parameter', TYPE_VALUES)],
        argIndex: 0,
        rawArgIndex: 0,
        totalArgs: 1,
        argStart: caret - asMatch[1].length,
        argText: asMatch[1],
        inParens: false,
        inString: false,
      };
    }
  }

  // Find current statement bounds (split on top-level ':')
  let stmtStart = lineStart;
  let stmtEnd = lineEnd;
  {
    let inStr = false;
    let depth = 0;
    for (let i = lineStart; i < lineEnd; i++) {
      const c = text[i];
      if (c === '"') {
        if (inStr && text[i + 1] === '"') { i++; continue; }
        inStr = !inStr;
      } else if (!inStr) {
        if (c === "'") { stmtEnd = Math.min(stmtEnd, i); break; }
        if (c === '(') depth++;
        else if (c === ')') depth = Math.max(0, depth - 1);
        else if (c === ':' && depth === 0) {
          if (i < caret) stmtStart = i + 1;
          else { stmtEnd = i; break; }
        }
      }
    }
  }

  // 1) Scan backwards for innermost unclosed '(' (respecting strings)
  let depth = 0;
  let inStr = false;
  // Build mask of string positions inside [stmtStart, caret)
  const strMask = new Array(Math.max(0, caret - stmtStart)).fill(false);
  for (let i = stmtStart; i < caret; i++) {
    const c = text[i];
    if (c === '"') {
      strMask[i - stmtStart] = true;
      if (inStr && text[i + 1] === '"') {
        if (i + 1 < caret) strMask[i + 1 - stmtStart] = true;
        i++;
        continue;
      }
      inStr = !inStr;
    } else if (inStr) {
      strMask[i - stmtStart] = true;
    }
  }

  for (let i = caret - 1; i >= stmtStart; i--) {
    if (strMask[i - stmtStart]) continue;
    const c = text[i];
    if (c === ')') depth++;
    else if (c === '(') {
      if (depth === 0) {
        let j = i - 1;
        while (j >= stmtStart && /\s/.test(text[j])) j--;
        const endName = j + 1;
        while (j >= stmtStart && /[A-Za-z0-9_ÄÖÜäöüß]/.test(text[j])) j--;
        const rawName = text.slice(j + 1, endName);
        const upper = rawName.toUpperCase();
        const builtinSpec = COMMAND_SPECS[upper];
        const userSub = userSymbols.subs?.get(upper);
        if (builtinSpec || userSub) {
          const stats = splitArgStats(text, i + 1, caret, stmtEnd);
          const effectiveTotal = Math.max(stats.totalArgs, stats.argIndex + 1);
          const params = builtinSpec
            ? resolveSpecParams(builtinSpec, effectiveTotal, true)
            : userSub.params.map((name, idx) => {
                const t = userSub.paramTypes?.[idx] || '';
                if (t === 'COLOR') return p(`${name}: COLOR`, 'Farbe übergeben', COLOR_VALUES);
                return p(t ? `${name}: ${t}` : name, t ? `Eigener Parameter (${t})` : 'Eigener Parameter');
              });
          if (params.length > 0) {
            return {
              name: userSub && !builtinSpec ? userSub.name : upper,
              kind: builtinSpec ? (builtinSpec.fnParams ? 'fn' : builtinSpec.kind) : userSub.kind,
              doc: builtinSpec ? builtinSpec.doc : `Eigenes ${userSub.kind === 'fn' ? 'Funktion' : 'Unterprogramm'}`,
              note: builtinSpec?.note || '',
              params,
              argIndex: Math.min(stats.argIndex, params.length - 1),
              rawArgIndex: stats.argIndex,
              totalArgs: effectiveTotal,
              argStart: stats.argStart,
              argText: stats.argText,
              inParens: true,
              inString: lineState.inString,
            };
          }
        }
        // Unclosed paren of grouping expression like (a + b) — stop looking inside it
        break;
      }
      depth--;
    }
  }

  // 2) Space-separated BASIC statement command at stmtStart
  let s = stmtStart;
  while (s < caret && /\s/.test(text[s])) s++;
  // Skip optional line number
  const numMatch = text.slice(s, caret).match(/^\d+\s+/);
  if (numMatch) s += numMatch[0].length;
  // Skip optional CALL
  const callMatch = text.slice(s, caret).match(/^CALL\s+/i);
  if (callMatch) s += callMatch[0].length;

  const cmdMatch = text.slice(s, caret).match(/^([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)([ \t]+)/);
  if (!cmdMatch) return null;

  const rawCmd = cmdMatch[1];
  const upperCmd = rawCmd.toUpperCase();
  // Don't treat "IF ... THEN" or assignments "x = ..." as command calls
  if (CONTROL_START_SKIP.has(upperCmd)) return null;
  const afterCmdStart = s + cmdMatch[0].length;
  const afterCmdSlice = text.slice(afterCmdStart, caret);
  if (/^\s*=/.test(afterCmdSlice)) return null;

  const builtinSpec = COMMAND_SPECS[upperCmd];
  const userSub = userSymbols.subs?.get(upperCmd);
  if (!builtinSpec && !userSub) return null;
  if (builtinSpec && builtinSpec.paren) return null;

  const stats = splitArgStats(text, afterCmdStart, caret, stmtEnd);
  const effectiveTotal = Math.max(stats.totalArgs, stats.argIndex + 1);
  const params = builtinSpec
    ? resolveSpecParams(builtinSpec, effectiveTotal, false)
    : userSub.params.map((name) => p(name, 'Eigener Parameter'));

  if (!params.length) return null;

  return {
    name: userSub && !builtinSpec ? userSub.name : upperCmd,
    kind: builtinSpec ? builtinSpec.kind : userSub.kind,
    doc: builtinSpec ? builtinSpec.doc : 'Eigenes Unterprogramm',
    note: builtinSpec?.note || '',
    params,
    argIndex: Math.min(stats.argIndex, params.length - 1),
    rawArgIndex: stats.argIndex,
    totalArgs: effectiveTotal,
    argStart: stats.argStart,
    argText: stats.argText,
    inParens: false,
    inString: lineState.inString,
  };
}

/**
 * Returns the kind badge label & CSS class for a completion item.
 */
function kindMeta(kind) {
  if (kind === 'cmd') return { badge: 'B', cls: 'k-cmd', label: 'Befehl' };
  if (kind === 'fn') return { badge: 'f', cls: 'k-fn', label: 'Funktion' };
  if (kind === 'kw') return { badge: 'K', cls: 'k-kw', label: 'Struktur' };
  if (kind === 'sub') return { badge: 'S', cls: 'k-sub', label: 'Unterprog.' };
  if (kind === 'var') return { badge: 'v', cls: 'k-var', label: 'Variable' };
  if (kind === 'val') return { badge: 'E', cls: 'k-val', label: 'Wert' };
  return { badge: '•', cls: 'k-kw', label: '' };
}

/**
 * Builds ranked autocomplete suggestions for the caret position.
 */
export function buildCompletions({
  word,
  wordUpper,
  callCtx,
  candidates,
  snippets,
  descriptions,
  userSymbols,
  lineBefore = '',
  forceOpen = false,
}) {
  const results = [];
  const seen = new Set();

  const pushUnique = (item) => {
    const key = item.kind === 'var' ? `var:${item.label}` : `id:${item.label.toUpperCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push({ ...item, meta: kindMeta(item.kind) });
  };

  // Enum values for the active parameter slot (e.g. DRAWAXIS 5th arg, COLOR, STIFT)
  const activeParam = callCtx && callCtx.params ? callCtx.params[callCtx.argIndex] : null;
  const slotValues = activeParam?.values || null;
  const slotQuery = callCtx ? callCtx.argText.trim() : '';
  const slotQueryUp = slotQuery.toUpperCase();

  if (slotValues && (forceOpen || !slotQuery || slotQuery.length >= 1)) {
    const matches = slotValues.filter((val) => {
      const cleanVal = val.replace(/^"/, '').toUpperCase();
      const q = slotQueryUp.replace(/^"/, '');
      return !q || val.toUpperCase().startsWith(slotQueryUp) || cleanVal.startsWith(q);
    });
    matches.forEach((val, idx) => {
      const exactSame = val.toUpperCase() === slotQueryUp && !forceOpen;
      if (exactSame) return;
      pushUnique({
        label: val,
        insertText: val.startsWith('RGB(') ? 'RGB(' : val,
        replaceFrom: callCtx.argStart,
        kind: 'val',
        sig: '',
        doc: VALUE_DOCS[val] || (activeParam ? `für ${activeParam.name}` : ''),
        priority: 0,
        order: idx,
      });
    });
  }

  // Inside a string literal (e.g. COLOR "ro), only offer enum string values
  if (callCtx?.inString) {
    return results.filter((r) => r.kind === 'val' && r.label.startsWith('"')).slice(0, 12);
  }

  // Block snippet preview right after typing e.g. "FOR ", "IF ", "WHILE ", "DO ", "SELECT ", "SUB ", "FUNCTION "
  const BLOCK_SIGS = {
    FOR: 'i = 1 TO 10 … NEXT i',
    IF: 'bedingung THEN … END IF',
    WHILE: 'bedingung … WEND',
    DO: '… LOOP WHILE bedingung',
    SELECT: 'CASE ausdruck … END SELECT',
    SUB: 'name() … END SUB',
    FUNCTION: 'name() … END FUNCTION',
  };
  const leadMatch = !word && String(lineBefore || '').match(/^([ \t]*)(FOR|IF|WHILE|DO|SELECT|SUB|FUNCTION)[ \t]+$/i);
  if (leadMatch) {
    const kw = leadMatch[2].toUpperCase();
    if (snippets?.[kw]) {
      pushUnique({
        label: kw,
        insertText: null,
        snippetBlock: true,
        replaceFrom: leadMatch[1].length,
        kind: 'kw',
        sig: BLOCK_SIGS[kw] || '',
        doc: descriptions?.[kw] || `Komplettes ${kw}-Konstrukt einfügen (Tab / Enter)`,
        priority: 0,
        order: 0,
      });
      return results;
    }
  }

  // If we only triggered from an empty slot (no word typed yet), show enum values only
  if (!word && !forceOpen) {
    return results.slice(0, 12);
  }

  const beforeWord = String(lineBefore || '').slice(0, Math.max(0, String(lineBefore || '').length - word.length));
  const isRhsExpr = /(?:=|<>|<=|>=|<|>|\+|-|\*|\/|\^|&|\(|,|;|\b(?:PRINT|TO|STEP|THEN|AND|OR|NOT|MOD|RETURN))\s*$/i.test(beforeWord);
  const STMT_ONLY_KW = new Set(['IF', 'FOR', 'WHILE', 'DO', 'SELECT', 'CASE', 'SUB', 'FUNCTION', 'ELSE', 'ELSEIF', 'END', 'NEXT', 'WEND', 'LOOP', 'DIM', 'CONST', 'GOTO', 'CALL']);

  // Matching commands / builtins / keywords / constants
  for (const cand of candidates) {
    const up = cand.name.toUpperCase();
    const starts = !wordUpper || up.startsWith(wordUpper);
    const contains = wordUpper.length >= 2 && !starts && up.includes(wordUpper);
    if (!starts && !contains) continue;
    if (up === wordUpper && !snippets[up] && !forceOpen) continue;

    const spec = COMMAND_SPECS[up];
    const kind = cand.kind;
    const isConst = /^VB/.test(up) || up === 'TRUE' || up === 'FALSE' || up === 'PI' || up === 'TIMER' || up === 'MOUSEX' || up === 'MOUSEY' || up === 'MOUSEBTN';
    const displayKind = isConst ? 'val' : kind;
    const sig = spec ? formatSignatureShort(up, spec) : (BLOCK_SIGS[up] || '');
    const doc = spec?.doc || descriptions[up] || VALUE_DOCS[cand.name] || VALUE_DOCS[up] || '';
    const demoteStmt = isRhsExpr && kind === 'kw' && STMT_ONLY_KW.has(up);
    pushUnique({
      label: cand.name,
      insertText: null, // handled by acceptSuggestion (snippets / suffix)
      kind: displayKind,
      sig,
      doc,
      own: cand.own,
      raw: cand,
      priority: demoteStmt ? 7 : (starts ? (isConst && slotValues ? 1 : 2) : 5),
    });
  }

  // User SUB / FUNCTION
  if (userSymbols?.subs) {
    for (const sub of userSymbols.subs.values()) {
      const up = sub.name.toUpperCase();
      if (wordUpper && !up.startsWith(wordUpper)) continue;
      if (up === wordUpper && !forceOpen) continue;
      const sig = sub.params.length ? `(${sub.params.join(', ')})` : '()';
      pushUnique({
        label: sub.name,
        kind: sub.kind === 'fn' ? 'fn' : 'sub',
        sig,
        doc: sub.kind === 'fn' ? 'Eigene Funktion' : 'Eigenes Unterprogramm',
        own: true,
        raw: { name: sub.name, kind: sub.kind === 'fn' ? 'fn' : 'sub', own: true },
        priority: 3,
      });
    }
  }

  // User variables (case-sensitive!) – always show exact/prefix matches, prioritized on RHS expressions
  if (userSymbols?.vars && word.length >= 1) {
    for (const v of userSymbols.vars.values()) {
      const up = v.name.toUpperCase();
      if (!up.startsWith(wordUpper)) continue;
      const isExact = v.name === word;
      if (isExact && !forceOpen && !isRhsExpr) continue;
      pushUnique({
        label: v.name,
        kind: 'var',
        sig: '',
        doc: 'Variable',
        raw: { name: v.name, kind: 'var', own: true },
        priority: isExact ? (isRhsExpr ? 0 : 1) : (isRhsExpr ? 1 : 3),
      });
    }
  }

  return results
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        (a.priority === 0 ? (a.order ?? 0) - (b.order ?? 0) : 0) ||
        a.label.length - b.label.length ||
        a.label.localeCompare(b.label)
    )
    .slice(0, 12);
}

/* --------------------- caret pixel measurement ---------------------- */

let mirrorDiv = null;

/**
 * Computes caret pixel coordinates relative to `container` (e.g. #editorStage).
 */
export function getCaretCoords(textarea, pos, container) {
  if (!textarea || !container || typeof document === 'undefined') {
    return { left: 60, top: 14, bottom: 38, lineHeight: 24 };
  }
  const style = window.getComputedStyle(textarea);
  if (!mirrorDiv) {
    mirrorDiv = document.createElement('div');
    mirrorDiv.setAttribute('aria-hidden', 'true');
    mirrorDiv.style.position = 'fixed';
    mirrorDiv.style.top = '-9999px';
    mirrorDiv.style.left = '-9999px';
    mirrorDiv.style.visibility = 'hidden';
    mirrorDiv.style.pointerEvents = 'none';
    mirrorDiv.style.overflow = 'hidden';
    document.body.appendChild(mirrorDiv);
  }

  const copyProps = [
    'boxSizing', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle',
    'letterSpacing', 'textTransform', 'wordSpacing', 'tabSize',
    'lineHeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
  ];
  for (const prop of copyProps) {
    mirrorDiv.style[prop] = style[prop];
  }
  mirrorDiv.style.whiteSpace = 'pre';
  mirrorDiv.style.width = `${textarea.clientWidth}px`;

  const textBefore = textarea.value.slice(0, pos);
  mirrorDiv.textContent = textBefore;
  const marker = document.createElement('span');
  marker.textContent = '\u200b';
  mirrorDiv.appendChild(marker);

  const taRect = textarea.getBoundingClientRect();
  const cRect = container.getBoundingClientRect();
  const lineHeight = parseFloat(style.lineHeight) || (parseFloat(style.fontSize) || 15) * 1.55;

  const left = (taRect.left - cRect.left) + marker.offsetLeft - textarea.scrollLeft;
  const top = (taRect.top - cRect.top) + marker.offsetTop - textarea.scrollTop;
  return {
    left,
    top,
    bottom: top + lineHeight,
    lineHeight,
  };
}
