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
  parabel: `REM Parabel im Koordinatensystem (zoombar mit Form_Zoom!)
CLS
HT
DRAWAXIS -4, 4, -2, 8, vbAxisCenter

SUB Zeichne()
  CLS
  DRAWAXIS vbXMin, vbXMax, vbYMin, vbYMax, vbAxisCenter
  SOLID
  COLOR "blau"
  PENWIDTH 2
  PU
  FOR x = vbXMin TO vbXMax STEP vbStep
    y = x * x - 1
    SETXY x, y
    PD
  NEXT x
  COLOR "rot"
  DASHED
  ARROW 0, 0, 2, 3
  SOLID
  LEGEND "f(x) = x^2 - 1"
END SUB

SUB Form_Load()
  CALL Zeichne()
END SUB

SUB Form_Zoom()
  CALL Zeichne()
END SUB`,
  dreieck: `REM Dreieck mit echten 1:1 Winkeln
CLS
HT
DRAWAXIS -6, 7, -5, 5, vbAxisCenter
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
  welle: `REM Gedämpfte Schwingung (Rahmen-Achsen + zoombar mit Form_Zoom!)
CLS
HT
RAD
DRAWAXIS -8, 8, -3.5, 3.5, vbAxisFrame

SUB Zeichne()
  CLS
  DRAWAXIS vbXMin, vbXMax, vbYMin, vbYMax, vbAxisFrame
  COLOR "blau"
  PENWIDTH 2.2
  PU
  FOR x = vbXMin TO vbXMax STEP vbStep
    y = 3 * EXP(-0.2 * x * x) * COS(x)
    SETXY x, y
    PD
  NEXT x
  LEGEND "f(x) = 3 * e^(-0.2 * x^2) * COS(x)"
END SUB

SUB Form_Load()
  CALL Zeichne()
END SUB

SUB Form_Zoom()
  CALL Zeichne()
END SUB`,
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

  ui_demo: `' === FORM_LAYOUT ===
LABEL "lblTitle", "Wie heißt du?", 40, 42, 220, 28, vbCanvas
TEXTBOX "txtName", 40, 78, 220, 36, "Anna", vbCanvas
BUTTON "btnHallo", "Hallo sagen!", 40, 128, 126, 36, vbCanvas
BUTTON "btnClear", "Leeren", 176, 128, 84, 36, vbCanvas
LABEL "lblResult", "Tippe deinen Namen ein und klicke auf Hallo!", 40, 182, 360, 28, vbCanvas
' === END_FORM_LAYOUT ===

REM VB6-Style Form: feste 100%-Ansicht mit vbCanvas-Elementen
CLS
HT

SUB btnHallo_Click()
  n = txtName.Text
  IF n = "" THEN n = "Freund"
  lblResult.Text = "Hallo " & n & "!"
  PRINT "Hallo "; n; "!"
  BEEP
END SUB

SUB btnClear_Click()
  txtName.Text = ""
  lblResult.Text = "Textfeld geleert!"
  PRINT "Textfeld geleert!"
END SUB`,

  // 6. Benchmark & Leistung
  benchmark: `REM Kiki-BASIC Benchmark-Test (Rechnen, Primzahlen, Grafik)
CLS
HT
PRINT "=== Kiki-BASIC Benchmark ==="
PRINT "1) Rechnen (2500 x SIN/COS/SQR)..."
t0 = TIMER
sum = 0
FOR i = 1 TO 2500
  sum = sum + SQR(ABS(SIN(i) * COS(i * 1.3)) + 1)
NEXT i
msMath = INT((TIMER - t0) * 1000)
PRINT "   -> "; msMath; " ms"

PRINT "2) Primzahlen bis 400 suchen..."
t0 = TIMER
anz = 0
FOR n = 2 TO 400
  isP = 1
  lim = INT(SQR(n))
  FOR d = 2 TO lim
    IF (n MOD d) = 0 THEN
      isP = 0
      EXIT FOR
    END IF
  NEXT d
  IF isP = 1 THEN anz = anz + 1
NEXT n
msPrime = INT((TIMER - t0) * 1000)
PRINT "   -> "; anz; " Primzahlen in "; msPrime; " ms"

PRINT "3) Grafik (40 Kreise zeichnen)..."
DRAWAXIS -10, 10, -10, 10, vbNone
t0 = TIMER
NOFILL
FOR i = 1 TO 40
  COLOR RGB(60 + i * 4, 130, 220 - i * 3)
  CIRCLE 0, 0, i * 0.22
NEXT i
msDraw = INT((TIMER - t0) * 1000)
PRINT "   -> "; msDraw; " ms"

ges = msMath + msPrime + msDraw
IF ges < 1 THEN ges = 1
punkte = INT(10000 / ges)
PRINT "----------------------------"
PRINT "Gesamt: "; ges; " ms | Score: "; punkte; " Punkte"

topY = MAX(msMath, MAX(msPrime, msDraw))
IF topY < 10 THEN topY = 10
CLS
DRAWAXIS 0, 4, 0, INT(topY * 1.25), vbAxisFrame
FILL
COLOR vbBlue
RECT 0.65, 0, 0.7, msMath
COLOR vbGreen
RECT 1.65, 0, 0.7, msPrime
COLOR vbOrange
RECT 2.65, 0, 0.7, msDraw
NOFILL
COLOR vbBlack
TEXT "Rechnen", 0.62, topY * 0.04
TEXT CSTR(msMath) & " ms", 0.7, msMath + topY * 0.04
TEXT "Prim", 1.78, topY * 0.04
TEXT CSTR(msPrime) & " ms", 1.7, msPrime + topY * 0.04
TEXT "Grafik", 2.7, topY * 0.04
TEXT CSTR(msDraw) & " ms", 2.7, msDraw + topY * 0.04
LEGEND "Benchmark: " & CSTR(ges) & " ms · Score " & CSTR(punkte)`,

  // 7. Spiele
  zielscheibe: `REM Zielscheiben-Spiel: Triff 10 Ziele so schnell wie möglich!
CLS
HT
RANDOMIZE TIMER
DRAWAXIS -10, 10, -10, 10, vbNone
treffer = 0
ziel = 10
tx = RND(14) - 7
ty = RND(12) - 6
held = 0
startT = TIMER

DO WHILE treffer < ziel
  CLS
  FILL
  COLOR vbRed
  CIRCLE tx, ty, 1.8
  COLOR vbWhite
  CIRCLE tx, ty, 1.2
  COLOR vbRed
  CIRCLE tx, ty, 0.6
  NOFILL
  COLOR vbBlack
  zeit = INT((TIMER - startT) * 10) / 10
  LEGEND "Treffer: " & CSTR(treffer) & "/" & CSTR(ziel) & " · Zeit: " & CSTR(zeit) & " s"

  IF MOUSEBTN = 1 AND held = 0 THEN
    dx = MOUSEX - tx
    dy = MOUSEY - ty
    dist = SQR(dx * dx + dy * dy)
    IF dist <= 1.9 THEN
      BEEP
      treffer = treffer + 1
      tx = RND(14) - 7
      ty = RND(12) - 6
    END IF
  END IF
  held = MOUSEBTN
  PAUSE 25
LOOP

gesamt = INT((TIMER - startT) * 100) / 100
CLS
COLOR vbGreen
TEXT "GESCHAFFT!", -3.2, 1.2
COLOR vbBlack
TEXT "10 Ziele in " & CSTR(gesamt) & " s", -4.5, -0.6
PRINT "10 Treffer in "; gesamt; " Sekunden!"
PRINT "Schnitt pro Ziel: "; INT(gesamt * 100) / 1000; " s"`,

  pong: `REM Pong gegen Kiki (Maus/Finger hoch & runter bewegen!)
CLS
HT
RANDOMIZE TIMER
DRAWAXIS -10, 10, -7, 7, vbAxisFrame
bx = 0
by = 0
vx = 0.28
vy = 0.19
py = 0
cy = 0
pScore = 0
cScore = 0

DO WHILE pScore < 5 AND cScore < 5
  py = MOUSEY
  IF py > 5.2 THEN py = 5.2
  IF py < -5.2 THEN py = -5.2

  IF cy < by - 0.18 THEN cy = cy + 0.16
  IF cy > by + 0.18 THEN cy = cy - 0.16
  IF cy > 5.2 THEN cy = 5.2
  IF cy < -5.2 THEN cy = -5.2

  bx = bx + vx
  by = by + vy

  IF by > 6.6 OR by < -6.6 THEN vy = -vy
  IF bx < -8.6 AND bx > -9.4 AND ABS(by - py) < 1.8 THEN
    vx = ABS(vx) * 1.04
    vy = (by - py) * 0.14
    BEEP
  END IF
  IF bx > 8.6 AND bx < 9.4 AND ABS(by - cy) < 1.8 THEN
    vx = -ABS(vx) * 1.04
    vy = (by - cy) * 0.14
    BEEP
  END IF

  IF bx < -10 THEN
    cScore = cScore + 1
    bx = 0
    by = 0
    vx = 0.28
    vy = (RND - 0.5) * 0.3
  END IF
  IF bx > 10 THEN
    pScore = pScore + 1
    bx = 0
    by = 0
    vx = -0.28
    vy = (RND - 0.5) * 0.3
  END IF

  CLS
  FILL
  COLOR vbBlue
  RECT -9.2, py - 1.5, 0.55, 3
  COLOR vbRed
  RECT 8.65, cy - 1.5, 0.55, 3
  COLOR vbBlack
  CIRCLE bx, by, 0.38
  NOFILL
  LEGEND "Du " & CSTR(pScore) & " : " & CSTR(cScore) & " Kiki  (bis 5)"
  PAUSE 25
LOOP

IF pScore >= 5 THEN
  TEXT "DU GEWINNST!", -3.8, 0
  PRINT "Sieg! Endstand "; pScore; " : "; cScore
ELSE
  TEXT "KIKI GEWINNT!", -3.8, 0
  PRINT "Knapp! Endstand "; pScore; " : "; cScore
END IF`,

  ausweichen: `REM Asteroiden-Ausweichspiel (Maus/Finger links & rechts!)
CLS
HT
RANDOMIZE TIMER
DRAWAXIS -10, 10, -8, 8, vbNone
BGCOLOR "#141824"
px = 0
ax = RND(16) - 8
ay = 8.5
a2x = RND(16) - 8
a2y = 14
tempo = 0.28
punkte = 0
alive = 1

DO WHILE alive = 1
  px = MOUSEX
  IF px < -9 THEN px = -9
  IF px > 9 THEN px = 9

  ay = ay - tempo
  a2y = a2y - tempo * 0.9

  IF ay < -8.5 THEN
    ay = 8.5
    ax = RND(16) - 8
    punkte = punkte + 1
    tempo = tempo + 0.015
  END IF
  IF a2y < -8.5 THEN
    a2y = 8.5
    a2x = RND(16) - 8
    punkte = punkte + 1
  END IF

  IF ABS(ax - px) < 1.3 AND ABS(ay - (-6.2)) < 1.3 THEN alive = 0
  IF ABS(a2x - px) < 1.3 AND ABS(a2y - (-6.2)) < 1.3 THEN alive = 0

  CLS
  BGCOLOR "#141824"
  FILL
  COLOR vbGreen
  TRIANGLE px - 0.8, -6.9, px + 0.8, -6.9, px, -5.1
  COLOR vbRed
  CIRCLE ax, ay, 0.9
  COLOR vbOrange
  CIRCLE a2x, a2y, 0.9
  NOFILL
  LEGEND "Ausgewichen: " & CSTR(punkte) & "  (Maus/Finger steuert)"
  PAUSE 25
LOOP

BEEP
COLOR vbWhite
TEXT "CRASH! Score: " & CSTR(punkte), -4.2, 0
PRINT "Game Over! Ausgewichene Asteroiden: "; punkte`,

  zahlenraten: `REM Zahlenraten-Spiel (1 bis 100)
CLS
RANDOMIZE TIMER
geheim = RND(100) + 1
versuche = 0
PRINT "Ich habe mir eine Zahl zwischen 1 und 100 gemerkt!"
DO
  INPUT "Dein Tipp (1-100)"; tipp
  versuche = versuche + 1
  IF tipp < geheim THEN
    PRINT versuche; ". Versuch: "; tipp; " ist zu KLEIN!"
  ELSEIF tipp > geheim THEN
    PRINT versuche; ". Versuch: "; tipp; " ist zu GROSS!"
  END IF
LOOP WHILE tipp <> geheim

PRINT "RICHTIG! Die Zahl war "; geheim; "!"
PRINT "Du hast "; versuche; " Versuche gebraucht."
SELECT CASE versuche
  CASE 1, 2, 3, 4
    PRINT "Bewertung: Spitzenklasse!"
  CASE 5, 6, 7
    PRINT "Bewertung: Sehr stark!"
  CASE ELSE
    PRINT "Bewertung: Gut geloest!"
END SELECT`,

  ssp: `REM Schere-Stein-Papier (5 Runden gegen Kiki)
CLS
HT
RANDOMIZE TIMER
du = 0
kiki = 0
remis = 0
FOR r = 1 TO 5
  PRINT "=== Runde "; r; " von 5 ==="
  INPUT "1=Schere, 2=Stein, 3=Papier"; wahl
  IF wahl < 1 OR wahl > 3 THEN wahl = 1
  kw = RND(3) + 1
  SELECT CASE kw
    CASE 1
      kName = "Schere"
    CASE 2
      kName = "Stein"
    CASE ELSE
      kName = "Papier"
  END SELECT
  PRINT "Runde "; r; ": Kiki nimmt "; kName
  IF wahl = kw THEN
    PRINT "  -> Unentschieden!"
    remis = remis + 1
  ELSEIF (wahl = 1 AND kw = 3) OR (wahl = 2 AND kw = 1) OR (wahl = 3 AND kw = 2) THEN
    PRINT "  -> Du gewinnst die Runde!"
    du = du + 1
  ELSE
    PRINT "  -> Kiki gewinnt die Runde!"
    kiki = kiki + 1
  END IF
NEXT r

DRAWAXIS 0, 4, 0, 6, vbAxisFrame
FILL
COLOR vbGreen
RECT 0.65, 0, 0.7, du
COLOR vbRed
RECT 1.65, 0, 0.7, kiki
COLOR vbOrange
RECT 2.65, 0, 0.7, remis
NOFILL
COLOR vbBlack
TEXT "Du", 0.85, du + 0.3
TEXT "Kiki", 1.78, kiki + 0.3
TEXT "Remis", 2.7, remis + 0.3
LEGEND "Du " & CSTR(du) & " · Kiki " & CSTR(kiki) & " · Remis " & CSTR(remis)
PRINT "Endstand: Du "; du; " : "; kiki; " Kiki (Remis: "; remis; ")"`,

  slider_sinus: `' === FORM_LAYOUT ===
SLIDER "sldAmp", 16, 18, 0.5, 4, 2, 0.1, 150, vbCanvas
SLIDER "sldFreq", 180, 18, 0.5, 5, 1.5, 0.1, 150, vbCanvas
CHECKBOX "chkGrid", "Achsen", 346, 20, 1, vbCanvas
LABEL "lblInfo", "y = 2.0 * SIN(1.5 * x)", 16, 56, 260, 26, vbCanvas
BUTTON "btnReset", "Reset", 448, 18, 84, 34, vbCanvas
' === END_FORM_LAYOUT ===

REM Live-Sinus mit Slider, Checkbox, Label & Zoom-Anbindung (VB6 Form-Modus)
HT
DRAWAXIS -6, 6, -4.5, 4.5, vbAxisCenter

SUB Zeichne()
  a = sldAmp.Value
  f = sldFreq.Value
  CLS
  BGCOLOR "#fffdf9"
  IF chkGrid.Checked = 1 THEN
    DRAWAXIS vbXMin, vbXMax, vbYMin, vbYMax, vbAxisCenter
  ELSE
    DRAWAXIS vbXMin, vbXMax, vbYMin, vbYMax, vbNone
  END IF
  lblInfo.Text = "y = " & CSTR(ROUND(a, 1)) & " * SIN(" & CSTR(ROUND(f, 1)) & " * x)"
  COLOR vbBlue
  PENWIDTH 3
  erster = 1
  FOR x = vbXMin TO vbXMax STEP vbStep
    y = a * SIN(DEG(f * x))
    IF erster = 1 THEN
      PU
      SETXY x, y
      PD
      erster = 0
    ELSE
      SETXY x, y
    END IF
  NEXT x
END SUB

SUB Form_Load()
  CALL Zeichne()
END SUB

SUB Form_Zoom()
  CALL Zeichne()
END SUB

SUB sldAmp_Change()
  CALL Zeichne()
END SUB

SUB sldFreq_Change()
  CALL Zeichne()
END SUB

SUB chkGrid_Change()
  CALL Zeichne()
END SUB

  SUB btnReset_Click()
  sldAmp.Value = 2
  sldFreq.Value = 1.5
  chkGrid.Checked = 1
  CALL Zeichne()
END SUB`,

  uhrturm: `' === FORM_LAYOUT ===
LABEL "lblScene", "1/3 · Abendgasse", 12, 10, 196, 24, vbCanvas
LABEL "lblInv", "🎒 (leer)", 216, 10, 260, 24, vbCanvas
LABEL "lblDialog", "Eine alte Eisentür klemmt. Klicke dich durch den Uhrturm!", 12, 360, 616, 30, vbCanvas
BUTTON "btnLook", "👀", 12, 396, 46, 32, vbCanvas
BUTTON "btnTake", "✋", 64, 396, 46, 32, vbCanvas
BUTTON "btnTalk", "💬", 116, 396, 46, 32, vbCanvas
BUTTON "btnUse", "🔧", 168, 396, 46, 32, vbCanvas
BUTTON "btnGo", "🚪→", 220, 396, 62, 32, vbCanvas
BUTTON "btnReset", "↺", 288, 396, 46, 32, vbCanvas
TEXTBOX "txtCode", 344, 396, 96, 32, "", vbCanvas
BUTTON "btnCode", "🔑 OK", 446, 396, 80, 32, vbCanvas
BUTTON "btnMute", "🔊", 582, 396, 46, 32, vbCanvas
' === END_FORM_LAYOUT ===

REM Das Geheimnis im alten Uhrturm (mit BGIMAGE + Varianten + Icon-Menü + Musik!)
HT
szene = 1
hatNotiz = 0
hatOel = 0
hatSchluessel = 0
sprachLeni = 0
tuerGeoelt = 0
tuerOffen = 0
gewonnen = 0
stumm = 0
letzteSzene = 0

SUB UpdateUI()
  inv = ""
  IF hatNotiz = 1 THEN inv = inv & "📜 Notiz  "
  IF hatOel = 1 THEN inv = inv & "🛢 Öl  "
  IF hatSchluessel = 1 THEN inv = inv & "🔑 Schlüssel"
  IF inv = "" THEN inv = "(leer)"
  lblInv.Text = "🎒 " & inv
  IF szene = 1 THEN
    lblScene.Text = "1/3 · Abendgasse"
    IF tuerOffen = 1 THEN
      btnGo.Text = "🏰→"
    ELSE
      btnGo.Text = "☕→"
    END IF
  ELSEIF szene = 2 THEN
    lblScene.Text = "2/3 · Kleines Café"
    btnGo.Text = "←🌙"
  ELSE
    lblScene.Text = "3/3 · Glockenkammer"
    btnGo.Text = "←🌙"
  END IF
  IF szene = 3 AND gewonnen = 0 THEN
    txtCode.Visible = TRUE
    btnCode.Visible = TRUE
  ELSE
    txtCode.Visible = FALSE
    btnCode.Visible = FALSE
  END IF
END SUB

SUB MaleGasse()
  IF hatNotiz = 0 THEN
    BGIMAGE "/images/uhrturm-gasse.jpg"
  ELSE
    BGIMAGE "/images/uhrturm-gasse-leer.jpg"
  END IF
  IF tuerOffen = 1 THEN
    ' Warmes Licht aus der geöffneten Eisentür
    FILL
    COLOR "#ffd66b"
    CIRCLE 47, 46, 7.5
    COLOR "#fff8d6"
    CIRCLE 47, 46, 4.2
    NOFILL
  END IF
END SUB

SUB MaleCafe()
  IF hatOel = 0 AND hatSchluessel = 0 THEN
    BGIMAGE "/images/uhrturm-cafe.jpg"
  ELSEIF hatOel = 1 AND hatSchluessel = 0 THEN
    BGIMAGE "/images/uhrturm-cafe-ohne-oel.jpg"
  ELSEIF hatOel = 0 AND hatSchluessel = 1 THEN
    BGIMAGE "/images/uhrturm-cafe-ohne-schluessel.jpg"
  ELSE
    BGIMAGE "/images/uhrturm-cafe-leer.jpg"
  END IF
END SUB

SUB MaleKammer()
  IF gewonnen = 1 THEN
    BGIMAGE "/images/uhrturm-kammer-offen.jpg"
    COLOR "#ffe699"
    TEXT "GEWONNEN!", 43, 44
  ELSE
    BGIMAGE "/images/uhrturm-kammer.jpg"
  END IF
END SUB

SUB MaleSzene()
  CLS
  BGCOLOR "#151c33"
  DRAWAXIS 0, 100, 0, 100, vbNone
  IF szene = 1 THEN
    CALL MaleGasse()
    WALKAREA 14, 14, 18, 18, 28, 21, 34, 25, 56, 25, 66, 24, 84, 22, 88, 17, 74, 12, 28, 12
    IF szene <> letzteSzene THEN
      SPRITE "/images/uhrturm-held.png", 34, 20, 32
    END IF
  ELSEIF szene = 2 THEN
    CALL MaleCafe()
    ' Nahaufnahme im Café: Figur steht in natürlicher Kindergröße vor dem Tresen am Boden
    WALKAREA 10, 2, 10, 15, 24, 10, 48, 4, 82, 4, 86, 10, 86, 2
    IF szene <> letzteSzene THEN
      SPRITE "/images/uhrturm-held.png", 16, 4, 62
    END IF
  ELSE
    CALL MaleKammer()
    WALKAREA 12, 13, 20, 16, 33, 18.5, 69, 18.5, 84, 13, 88, 9, 12, 9
    IF szene <> letzteSzene THEN
      SPRITE "/images/uhrturm-held.png", 28, 14, 36
    END IF
  END IF
  SPRITEFRAMES "/images/uhrturm-held.png", "/images/uhrturm-held-walk1.png", "/images/uhrturm-held-walk2.png"
  letzteSzene = szene
  CALL UpdateUI()
END SUB

SUB Sag(msg AS STRING)
  lblDialog.Text = msg
  gesprochen = REPLACE(msg, "'", "")
  IF LEFT(msg, 5) = "Leni:" THEN
    gesprochen = REPLACE(gesprochen, "Leni: ", "")
    SAY gesprochen, "W", "Aoede"
  ELSE
    SAY gesprochen, "M", "Charon"
  END IF
END SUB

SUB NimmNotiz()
  WALK 20, 17
  IF hatNotiz = 0 THEN
    hatNotiz = 1
    SFX "paper"
    CALL Sag("Im Papierkorb liegt ein Zettel: 'III - VI - IX' (3-6-9)!")
    CALL MaleSzene()
  ELSE
    CALL Sag("Der Papierkorb ist jetzt leer.")
  END IF
END SUB

SUB NimmOel()
  WALK 78, 3
  IF hatOel = 0 THEN
    hatOel = 1
    SFX "pickup"
    CALL Sag("Du nimmst die kupferne Ölkanne vom Regal.")
    CALL MaleSzene()
  ELSE
    CALL Sag("Das Regal ist schon leer.")
  END IF
END SUB

SUB NimmSchluessel()
  WALK 24, 4
  IF hatSchluessel = 1 THEN
    CALL Sag("Den Uhr-Schlüssel hast du schon.")
  ELSEIF sprachLeni = 0 THEN
    SFX "error"
    CALL Sag("Frag lieber erst Oma Leni, ob du ihn nehmen darfst!")
  ELSE
    hatSchluessel = 1
    SFX "pickup"
    CALL Sag("Du steckst den goldenen Uhr-Schlüssel ein.")
    CALL MaleSzene()
  END IF
END SUB

SUB OeffneTuer()
  WALK 46, 25
  IF tuerOffen = 1 THEN
    szene = 3
    SFX "footstep"
    CALL Sag("Du steigst in die dunkle Glockenkammer hinauf.")
    CALL MaleSzene()
  ELSEIF hatOel = 0 THEN
    SFX "error"
    CALL Sag("Das Schloss ist völlig verrostet! Du brauchst erst Öl.")
  ELSEIF tuerGeoelt = 0 THEN
    tuerGeoelt = 1
    SFX "oil"
    CALL Sag("Zisch! Das Öl löst den Rost. Jetzt fehlt der Schlüssel!")
  ELSEIF hatSchluessel = 0 THEN
    SFX "error"
    CALL Sag("Die Tür ist geölt – jetzt brauchst du den Uhr-Schlüssel.")
  ELSE
    tuerOffen = 1
    szene = 3
    SFX "unlock"
    SFX "door"
    CALL Sag("Klick! Die Eisentür geht auf – willkommen im Uhrturm!")
    CALL MaleSzene()
  END IF
END SUB

SUB ResetSpiel()
  szene = 1
  letzteSzene = 0
  hatNotiz = 0
  hatOel = 0
  hatSchluessel = 0
  sprachLeni = 0
  tuerGeoelt = 0
  tuerOffen = 0
  gewonnen = 0
  txtCode.Text = ""
  IF stumm = 0 THEN
    MUSICVOL 80
    SFXVOL 85
  ELSE
    MUSICVOL 0
    SFXVOL 0
  END IF
  PLAYMIDI "bekannte_melodien_klavier_5min.mid", TRUE
  CALL Sag("Eine alte Eisentür klemmt. Klicke dich durch den Uhrturm!")
  CALL MaleSzene()
END SUB

SUB Form_Load()
  MUSICVOL 80
  SFXVOL 85
  PLAYMIDI "ruhige_klaviermusik.mid", TRUE
  CALL MaleSzene()
END SUB

SUB Form_Click()
  mx = MOUSEX
  my = MOUSEY
  IF szene = 1 THEN
    IF mx >= 6 AND mx <= 19 AND my >= 18 AND my <= 48 THEN
      CALL NimmNotiz()
    ELSEIF mx >= 37 AND mx <= 58 AND my >= 25 AND my <= 66 THEN
      CALL OeffneTuer()
    ELSEIF mx >= 68 AND mx <= 99 AND my >= 25 AND my <= 68 THEN
      WALK 75, 23
      szene = 2
      SFX "cafe"
      CALL Sag("Warmes Licht und Kaffeeduft. Oma Leni winkt dir zu.")
      CALL MaleSzene()
    ELSEIF mx >= 20 AND mx <= 33 AND my >= 22 AND my <= 90 THEN
      WALK 26, 19
      CALL Sag("Die alte Laterne wirft warmes Licht auf das Pflaster.")
    ELSE
      ' WALKAREA hält die Figur automatisch am Boden!
      WALK mx, my
    END IF
  ELSEIF szene = 2 THEN
    IF mx >= 41 AND mx <= 66 AND my >= 32 AND my <= 80 THEN
      CALL btnTalk_Click()
    ELSEIF mx >= 68 AND mx <= 88 AND my >= 60 AND my <= 88 THEN
      CALL NimmOel()
    ELSEIF mx >= 15 AND mx <= 32 AND my >= 35 AND my <= 54 THEN
      CALL NimmSchluessel()
    ELSE
      WALK mx, my
    END IF
  ELSE
    IF mx >= 39 AND mx <= 64 AND my >= 42 AND my <= 80 THEN
      WALK 36, 14
      SFX "bell"
      CALL Sag("DONNNG! Die alte Bronze-Glocke hallt durch den Turm.")
    ELSEIF mx >= 11 AND mx <= 37 AND my >= 28 AND my <= 66 THEN
      WALK 24, 15
      CALL Sag("Die Zahnräder sind bei III, VI und IX eingerastet.")
    ELSEIF mx >= 69 AND mx <= 93 AND my >= 28 AND my <= 70 THEN
      WALK 76, 14
      CALL Sag("Das Uhrwerk summt geheimnisvoll: III · VI · IX.")
    ELSEIF mx >= 40 AND mx <= 63 AND my >= 15 AND my <= 36 THEN
      WALK 36, 14
      IF gewonnen = 1 THEN
        CALL Sag("Der goldene Sonnen-Pokal gehört jetzt dir! Bravo!")
      ELSE
        CALL Sag("Die Truhe hat ein 3-stelliges Zahlenschloss unten.")
      END IF
    ELSE
      WALK mx, my
    END IF
  END IF
END SUB

SUB btnLook_Click()
  SELECT CASE szene
    CASE 1
      IF hatNotiz = 0 THEN
        CALL Sag("Eisentür, Laterne, ein Café rechts – und ein Papierkorb!")
      ELSE
        CALL Sag("Eisentür (Mitte), Café-Eingang (rechts). Rost am Schloss!")
      END IF
    CASE 2
      CALL Sag("Oma Leni (Mitte), Ölkanne (Regal) & Schlüssel (Theke).")
    CASE ELSE
      IF gewonnen = 1 THEN
        CALL Sag("Die Schatztruhe ist offen – Sonnen-Pokal gefunden!")
      ELSE
        CALL Sag("Große Glocke, Zahnräder und eine verschlossene Truhe.")
      END IF
  END SELECT
END SUB

SUB btnTake_Click()
  SELECT CASE szene
    CASE 1
      CALL NimmNotiz()
    CASE 2
      IF hatOel = 0 THEN
        CALL NimmOel()
      ELSE
        CALL NimmSchluessel()
      END IF
    CASE ELSE
      CALL Sag("Die Truhe ist zu schwer – knacke erst das Zahlenschloss!")
  END SELECT
END SUB

SUB btnTalk_Click()
  IF szene = 2 THEN
    WALK 48, 3
    IF sprachLeni = 0 THEN
      sprachLeni = 1
      CALL Sag("Leni: 'Nimm den Schlüssel & das Öl – such im Papierkorb!'")
    ELSEIF hatOel = 0 OR hatSchluessel = 0 THEN
      CALL Sag("Leni: 'Ölkanne steht oben rechts, Schlüssel links!'")
    ELSE
      CALL Sag("Leni: 'Viel Glück da oben im alten Uhrturm, Kind!'")
    END IF
  ELSEIF szene = 1 THEN
    CALL Sag("Niemand auf der Gasse. Vielleicht weiß jemand im Café mehr?")
  ELSE
    CALL Sag("Nur das Echo der Glocke antwortet dir...")
  END IF
END SUB

SUB btnUse_Click()
  IF szene = 1 THEN
    CALL OeffneTuer()
  ELSEIF szene = 2 THEN
    CALL Sag("Hier brauchst du nichts benutzen – geh zurück zur Gasse!")
  ELSE
    CALL Sag("Gib den 3-stelligen Code unten in das Textfeld ein!")
  END IF
END SUB

SUB btnGo_Click()
  IF szene = 1 THEN
    IF tuerOffen = 1 THEN
      szene = 3
      SFX "footstep"
      CALL Sag("Zurück in der geheimnisvollen Glockenkammer.")
    ELSE
      szene = 2
      SFX "cafe"
      CALL Sag("Warmes Licht und Kaffeeduft. Oma Leni winkt dir zu.")
    END IF
  ELSE
    szene = 1
    SFX "footstep"
    CALL Sag("Wieder in der ruhigen Abendgasse vor dem Uhrturm.")
  END IF
  CALL MaleSzene()
END SUB

SUB btnCode_Click()
  WALK 36, 14
  IF txtCode.Text = "369" THEN
    gewonnen = 1
    SFX "win"
    CALL Sag("KLICK! Der Sonnen-Pokal leuchtet! Abenteuer gelöst!")
    CALL MaleSzene()
  ELSE
    SFX "error"
    CALL Sag("Falscher Code! Schau auf die Notiz: III - VI - IX.")
  END IF
END SUB

SUB btnMute_Click()
  IF stumm = 0 THEN
    stumm = 1
    MUSICVOL 0
    SFXVOL 0
    btnMute.Text = "🔇"
  ELSE
    stumm = 0
    MUSICVOL 80
    SFXVOL 85
    btnMute.Text = "🔊"
    SFX "click"
  END IF
END SUB

SUB btnReset_Click()
  CALL ResetSpiel()
END SUB`,
};
