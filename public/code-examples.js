/* ----------------------- Example BASIC programs ---------------------- */

export const EXAMPLES = {
  // 1. Einstieg & Turtle
  sterne: `REM Ein Stern
COLOR "orange"
FOR S = 1 TO 5
  FD 80
  RT 144
NEXT S`,
  haus: `REM Ein Haus
HOME
COLOR "braun"
FOR I = 1 TO 4
  FD 80
  RT 90
NEXT I
PU
FD 80
RT 30
PD
COLOR "rot"
FOR I = 1 TO 3
  FD 92
  RT 120
NEXT I`,
  quadrate: `REM Viele Quadrate
HOME
FOR I = 1 TO 12
  COLOR "blau"
  FOR Q = 1 TO 4
    FD 60
    RT 90
  NEXT Q
  RT 96
NEXT I`,
  spirale: `REM Regenbogen-Spirale mit RGB()
CLS
HT
BGCOLOR "schwarz"
HOME
PENWIDTH 2
FOR I = 1 TO 90
  r = 127 + INT(127 * SIN(I * 4))
  g = 127 + INT(127 * SIN(I * 4 + 120))
  b = 127 + INT(127 * SIN(I * 4 + 240))
  COLOR RGB(r, g, b)
  FD I * 2.1
  RT 61
NEXT I
LEGEND "RGB-Spirale (90 Schritte)"`,
  blume: `REM Geometrische Blume mit FILL
CLS
HT
BGCOLOR "#fffdf9"
FILL
FOR I = 0 TO 11
  a = I * 30
  COLOR RGB(230, 90 + I * 12, 120)
  CIRCLE COS(a) * 55, SIN(a) * 55, 32
NEXT I
COLOR "gelb"
CIRCLE 0, 0, 34
NOFILL
COLOR "braun"
PENWIDTH 2
CIRCLE 0, 0, 34
LEGEND "12 Blütenblätter mit SIN/COS"`,

  // 2. Programmieren & VB6
  einmaleins: `REM Das kleine Einmaleins
FOR I = 1 TO 10
  PRINT "7 x "; I; " = "; 7 * I
NEXT I`,
  unterprogramm: `REM Ein Stern als Unterprogramm
SUB stern()
  FOR S = 1 TO 5
    FD 70
    RT 144
  NEXT S
END SUB

HOME
COLOR "lila"
CALL stern()
PU
FD 110
PD
COLOR "orange"
CALL stern()`,
  wuerfel: `REM 100 Würfelwürfe als Balkendiagramm
CLS
HT
RANDOMIZE TIMER
DIM h(6)
FOR I = 1 TO 100
  w = RND(6) + 1
  h(w) = h(w) + 1
NEXT I
DRAWAXIS 0, 7, 0, 35, vbAxisFrame
FILL
FOR w = 1 TO 6
  hw = h(w)
  COLOR vbBlue
  RECT w - 0.35, 0, 0.7, hw
  COLOR vbBlack
  TEXT CSTR(hw), w - 0.15, hw + 1.5
  PRINT "Augenzahl "; w; ": "; hw; "x"
NEXT w
NOFILL
LEGEND "100 Würfelwürfe (RND + Array)"`,
  bubblesort: `REM BubbleSort mit SWAP, DO/LOOP & SELECT CASE
CLS
HT
RANDOMIZE TIMER
DIM a(8)
FOR I = 1 TO 8
  a(I) = RND(45) + 5
NEXT I
DO
  changed = FALSE
  FOR I = 1 TO 7
    IF a(I) > a(I + 1) THEN
      tmp = a(I)
      a(I) = a(I + 1)
      a(I + 1) = tmp
      changed = TRUE
    END IF
  NEXT I
LOOP WHILE changed
DRAWAXIS 0, 9, 0, 55, vbAxisFrame
FILL
FOR I = 1 TO 8
  SELECT CASE I
    CASE 1, 2, 3
      COLOR vbGreen
    CASE 4, 5, 6
      COLOR vbOrange
    CASE ELSE
      COLOR vbRed
  END SELECT
  ai = a(I)
  RECT I - 0.35, 0, 0.7, ai
  COLOR vbBlack
  TEXT CSTR(ai), I - 0.2, ai + 2
NEXT I
NOFILL
PRINT "Sortierte Werte:"
FOR I = 1 TO 8
  PRINT a(I)
NEXT I
LEGEND "Sortiert mit SWAP & SELECT CASE"`,

  // 3. Mathe & Funktionen
  parabel: `REM Parabel im Koordinatensystem
CLS
HT
DRAWAXIS -4, 4, -2, 8
COLOR "blau"
PENWIDTH 2
PU
FOR x = -3 TO 3 STEP 0.2
  y = x * x - 1
  SETXY x, y
  PD
NEXT x
COLOR "rot"
DASHED
ARROW 0, 0, 2, 3
LEGEND "f(x) = x^2 - 1"`,
  dreieck: `REM Dreieck mit echten 1:1 Winkeln
CLS
HT
DRAWAXIS -6, 7, -5, 5
COLOR "blau"
PENWIDTH 2.5
LINE -4, -3, 5, -3
LINE 5, -3, 2, 3
LINE 2, 3, -4, -3
COLOR "orange"
DASHED
LINE 2, -3, 2, 3
SOLID
ARC -4, -3, 1.3, 0, 45
ARC 5, -3, 1.3, 116.6, 180
ARC 2, 3, 1.3, 225, 296.6
COLOR "schwarz"
TEXT "alpha = 45.0°", -2.5, -2.5
TEXT "beta = 63.4°", 2.8, -2.5
TEXT "gamma = 71.6°", 0.7, 1.3
TEXT "c = 9", 0.2, -3.6
TEXT "h = 6", 2.3, 0.1
LEGEND "A(-4,-3), B(5,-3), C(2,3) · 1:1 maßstabsgetreu"`,
  welle: `REM Gedämpfte Schwingung (Rahmen-Achsen + Live f(x))
CLS
HT
RAD
DRAWAXIS -8, 8, -3.5, 3.5, vbAxisFrame
COLOR "blau"
PENWIDTH 2.2
PU
FOR x = -8 TO 8 STEP 0.08
  y = 3 * EXP(-0.2 * x * x) * COS(x)
  SETXY x, y
  PD
NEXT x
LEGEND "f(x) = 3 * e^(-0.2 * x^2) * COS(x)"`,
  lissajous: `REM Lissajous-Figur (parametrisch in RAD)
CLS
HT
RAD
DRAWAXIS -4, 4, -4, 4, vbNone
COLOR "lila"
PENWIDTH 2
PU
FOR t = 0 TO 2 * PI STEP 0.02
  x = 3.2 * SIN(3 * t + PI / 2)
  y = 3.2 * SIN(2 * t)
  SETXY x, y
  PD
NEXT t
LEGEND "Lissajous 3:2 (Maus drehen = nein, 2D)"`,

  // 4. 3D-Welten
  dreiD: `REM 3D-Szene (mit der Maus drehen!)
CLS
DRAWAXIS3D 5
COLOR "orange"
PENWIDTH 2
BOX3D -3, -3, 0, 2.5, 2.5, 2.5
COLOR "blau"
CONE3D 2, -1, 0, 1.5, 4
TEXT3D "S", 2, -1, 4.3
COLOR "lila"
SPHERE3D -1, 2.5, 2, 1.2
LEGEND "Maus ziehen = 3D drehen · Massiv testen!"`,
  torus: `REM 3D-Torus (Donut)
CLS
DRAWAXIS3D 8
CAMERA 35, 28
COLOR "orange"
PENWIDTH 1.6
R = 5
r = 1.8
TORUS3D 0, 0, 0, R, r
COLOR "schwarz"
TEXT3D "M", 0, 0, 0
LINE3D 0, 0, 0, R, 0, 0
TEXT3D "R", R / 2, 0, 0.5
LEGEND "Grosser Radius R = 5", "Kleiner Radius r = 1.8", "Tipp: Massiv & Fein testen!"`,
  rakete: `REM 3D-Rakete
CLS
DRAWAXIS3D 8
CAMERA 40, 20
COLOR "blau"
CYLINDER3D 0, 0, -3, 1.4, 6
COLOR "rot"
CONE3D 0, 0, 3, 1.4, 3.2
TEXT3D "Spitze", 0, 0, 6.7
COLOR "orange"
BOX3D 1.1, -0.25, -3, 1.3, 0.5, 2.2
BOX3D -2.4, -0.25, -3, 1.3, 0.5, 2.2
BOX3D -0.25, 1.1, -3, 0.5, 1.3, 2.2
BOX3D -0.25, -2.4, -3, 0.5, 1.3, 2.2
COLOR "gelb"
SPHERE3D 0, 0, -4.1, 1.1
LEGEND "Kiki-Rakete 3D (drehen!)"`,
  pyramide: `REM 3D-Pyramiden von Gizeh
CLS
DRAWAXIS3D 10
CAMERA 35, 26
COLOR "orange"
PYRAMID3D -3, -2, 0, 5, 4.5
PYRAMID3D 3.5, 1.5, 0, 4, 3.6
COLOR "gelb"
PYRAMID3D 2, -5, 0, 2.4, 2.2
COLOR "braun"
TEXT3D "Cheops", -3, -2, 5.1
LEGEND "3D-Pyramiden (Massiv-Button drücken!)"`,

  // 5. Interaktiv & Animation
  mausmaler: `REM Interaktiver Maus-Maler (Stopp zum Beenden)
CLS
HT
DRAWAXIS -10, 10, -10, 10, vbNone
COLOR "blau"
PENWIDTH 3
LEGEND "Maus/Finger ziehen & gedrückt halten zum Malen!"
WHILE 1
  IF MOUSEBTN THEN
    COLOR RGB(220, 80 + ABS(INT(MOUSEX * 12)), 140)
    CIRCLE MOUSEX, MOUSEY, 0.45
  END IF
  PAUSE 20
WEND`,
  radar: `REM Animierter Radar-Scanner
CLS
HT
BGCOLOR "schwarz"
FOR a = 0 TO 360 STEP 6
  CLS
  COLOR "gruen"
  PENWIDTH 1.5
  CIRCLE 0, 0, 150
  CIRCLE 0, 0, 100
  CIRCLE 0, 0, 50
  LINE -160, 0, 160, 0
  LINE 0, -160, 0, 160
  PENWIDTH 3
  LINE 0, 0, 150 * COS(a), 150 * SIN(a)
  COLOR "rot"
  FILL
  CIRCLE 75, 65, 6
  CIRCLE -60, -80, 6
  NOFILL
  PAUSE 35
NEXT a
LEGEND "Radar-Animation"`,
};
