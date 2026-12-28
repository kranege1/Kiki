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
  brawl: `' ⚔️ Kiki Arena – ALLE Modi (3v3 Juwelen, 6er Showdown, Brawl Ball, Hot Zone, Heist), 12 Brawler, Gadgets, Sprungpads, Teleporter, Kamera-Zoom, Pins & Spielstand!
' Steuerung: ←↑↓→ = Laufen · Maus = Zielen · Klick = Schießen · Leertaste = SUPER · G = GADGET · V = Kamera-Zoom · 1/2/3 = Emote-Pins · M = Menü
' Map-Format (.txt): .=Boden, W=Mauer, B=Busch, K=Kiste, ~=Wasser, G=Brunnen, S=Turbo, J=Sprungpad, T=Teleporter (12×20)

CONST START_TROPHAEEN = 0
CONST START_MUENZEN = 45
CONST ZIEL_JUWELEN = 7
CONST KUGEL_TEMPO = 2.65
CONST BOT_TEMPO = 0.64
CONST BOT_MAX_HP = 75
CONST MAP_W = 20
CONST MAP_H = 12
CONST TILE = 5
CONST MAX_BOTS = 5
CONST MAX_JUWELEN = 14
CONST MAX_SCHUSS = 34
CONST MAX_BRAWLER = 12
CONST MAX_MAPS = 5
CONST MAX_MODI = 5

' --- Brawler-Daten (12 Brawler: 3 Klassiker + 9 neue Arena-Helden!) ---
' brStyle: 1=Einzel, 2=3er-Fächer, 3=Splash, 4=Nahkampf-Welle, 5=Doppel-Laser, 6=Abprall-Laser
' brGadget: 1=Turbo-Dash, 2=Heil-Schild, 3=Nova-Stoß
DIM brName(12), brImg(12), brHP(12), brSpd(12), brDmg(12), brStyle(12), brGadget(12), brSuperTxt(12), brShotCol(12), brCostCoins(12), brCostTr(12), brOwn(12)

brName(1) = "BLITZ"
brImg(1) = "/images/brawl-player.png"
brHP(1) = 100 : brSpd(1) = 1.18 : brDmg(1) = 24 : brStyle(1) = 1 : brGadget(1) = 1 : brSuperTxt(1) = "5er-Stern" : brShotCol(1) = "#f97316" : brCostCoins(1) = 0 : brCostTr(1) = 0 : brOwn(1) = 1

brName(2) = "STEIN"
brImg(2) = "/images/brawl-tank.png"
brHP(2) = 155 : brSpd(2) = 0.96 : brDmg(2) = 17 : brStyle(2) = 2 : brGadget(2) = 2 : brSuperTxt(2) = "360°-Schock" : brShotCol(2) = "#38bdf8" : brCostCoins(2) = 60 : brCostTr(2) = 15 : brOwn(2) = 0

brName(3) = "FUNKE"
brImg(3) = "/images/brawl-fire.png"
brHP(3) = 95 : brSpd(3) = 1.12 : brDmg(3) = 34 : brStyle(3) = 3 : brGadget(3) = 3 : brSuperTxt(3) = "Feuersturm" : brShotCol(3) = "#ef4444" : brCostCoins(3) = 120 : brCostTr(3) = 35 : brOwn(3) = 0

brName(4) = "KÄPT'N"
brImg(4) = "/images/brawl-pirate.png"
brHP(4) = 130 : brSpd(4) = 1.24 : brDmg(4) = 22 : brStyle(4) = 4 : brGadget(4) = 2 : brSuperTxt(4) = "Geister-Kugel" : brShotCol(4) = "#22d3ee" : brCostCoins(4) = 80 : brCostTr(4) = 20 : brOwn(4) = 0

brName(5) = "TENGU"
brImg(5) = "/images/brawl-tengu.png"
brHP(5) = 92 : brSpd(5) = 1.10 : brDmg(5) = 22 : brStyle(5) = 3 : brGadget(5) = 3 : brSuperTxt(5) = "Laternen-Bombe" : brShotCol(5) = "#fb923c" : brCostCoins(5) = 100 : brCostTr(5) = 25 : brOwn(5) = 0

brName(6) = "MEISTER"
brImg(6) = "/images/brawl-master.svg"
brHP(6) = 105 : brSpd(6) = 1.14 : brDmg(6) = 28 : brStyle(6) = 3 : brGadget(6) = 3 : brSuperTxt(6) = "5er-Chi-Flut" : brShotCol(6) = "#f59e0b" : brCostCoins(6) = 90 : brCostTr(6) = 22 : brOwn(6) = 0

brName(7) = "KITSUNE"
brImg(7) = "/images/brawl-kitsune.png"
brHP(7) = 100 : brSpd(7) = 1.20 : brDmg(7) = 15 : brStyle(7) = 2 : brGadget(7) = 1 : brSuperTxt(7) = "7er-Fuchs-Salve" : brShotCol(7) = "#f472b6" : brCostCoins(7) = 140 : brCostTr(7) = 40 : brOwn(7) = 0

brName(8) = "SCHATTEN"
brImg(8) = "/images/brawl-shadow.png"
brHP(8) = 95 : brSpd(8) = 1.22 : brDmg(8) = 18 : brStyle(8) = 5 : brGadget(8) = 1 : brSuperTxt(8) = "6er-Laser-Salve" : brShotCol(8) = "#e11d48" : brCostCoins(8) = 150 : brCostTr(8) = 45 : brOwn(8) = 0

brName(9) = "ONI"
brImg(9) = "/images/brawl-oni.svg"
brHP(9) = 125 : brSpd(9) = 1.08 : brDmg(9) = 18 : brStyle(9) = 2 : brGadget(9) = 2 : brSuperTxt(9) = "8er-Oni-Ring" : brShotCol(9) = "#38bdf8" : brCostCoins(9) = 160 : brCostTr(9) = 50 : brOwn(9) = 0

brName(10) = "BOSS-BOT"
brImg(10) = "/images/brawl-bossbot.svg"
brHP(10) = 108 : brSpd(10) = 1.16 : brDmg(10) = 23 : brStyle(10) = 6 : brGadget(10) = 3 : brSuperTxt(10) = "Abprall-Salve" : brShotCol(10) = "#06b6d4" : brCostCoins(10) = 180 : brCostTr(10) = 60 : brOwn(10) = 0

brName(11) = "TIGRO"
brImg(11) = "/images/brawl-tigro.svg"
brHP(11) = 175 : brSpd(11) = 1.04 : brDmg(11) = 21 : brStyle(11) = 4 : brGadget(11) = 2 : brSuperTxt(11) = "Tiger-Beben" : brShotCol(11) = "#fb923c" : brCostCoins(11) = 130 : brCostTr(11) = 35 : brOwn(11) = 0

brName(12) = "KÜRBIS"
brImg(12) = "/images/brawl-pumpkin.svg"
brHP(12) = 135 : brSpd(12) = 1.26 : brDmg(12) = 32 : brStyle(12) = 1 : brGadget(12) = 1 : brSuperTxt(12) = "Kürbis-Kick" : brShotCol(12) = "#f97316" : brCostCoins(12) = 170 : brCostTr(12) = 55 : brOwn(12) = 0

' --- Tile-Map (1..240 = Zeile 1..12, Spalte 1..20) + Backup für zerstörbare Mauern ---
DIM mapT(240), origMapT(240), crateHP(240)
DIM mapId AS INTEGER, mapName AS STRING, mapTheme AS STRING
mapId = 1 : mapName = "Bazaar-Garten" : mapTheme = "bazaar"

' --- Dauerhafte Fortschritte, Quests, Match-Stats & Map-Editor ---
DIM trophaeen AS INTEGER, muenzen AS INTEGER, aktivBrawler AS INTEGER, brPage AS INTEGER
DIM xpLevel AS INTEGER, xpPoints AS INTEGER, lastDeltaXP AS INTEGER
DIM qKills AS INTEGER, qWins AS INTEGER, qDmg AS INTEGER
DIM statDmgDealt AS INTEGER, statHealed AS INTEGER, statDmgTaken AS INTEGER, statKills AS INTEGER
DIM upHP AS INTEGER, upDmg AS INTEGER, upSpd AS INTEGER
DIM spielModus AS INTEGER ' 1=Juwelen 3v3, 2=Showdown 6er, 3=Brawl Ball 3v3, 4=Hot Zone 3v3, 5=Heist 3v3
DIM screen AS INTEGER     ' 0=Spiel, 1=Ergebnis, 2=Lobby, 3=Brawler, 4=Shop, 5=Map-Editor
DIM shopMsg AS STRING, shopMsgTick AS INTEGER
DIM endTitel AS STRING, endText AS STRING, endWin AS INTEGER
DIM lastDeltaT AS INTEGER, lastDeltaC AS INTEGER
DIM rawMap AS STRING, saveBuf AS STRING
DIM edBrush AS STRING, edSym AS INTEGER

trophaeen = START_TROPHAEEN
muenzen = START_MUENZEN
aktivBrawler = 1 : brPage = 1
xpLevel = 1 : xpPoints = 0 : lastDeltaXP = 0
qKills = 0 : qWins = 0 : qDmg = 0
statDmgDealt = 0 : statHealed = 0 : statDmgTaken = 0 : statKills = 0
upHP = 0 : upDmg = 0 : upSpd = 0
spielModus = 1 : screen = 2
shopMsg = "" : shopMsgTick = 0
edBrush = "W" : edSym = 1

' --- 5 Bots (3v3: 2 blaue Verbündete + 3 rote Gegner | Showdown: 5 Solo-Rivalen!) ---
DIM bX(5), bY(5), bHP(5), bMaxHP(5), bG(5), bPow(5), bCD(5), bResp(5), bDir(5), bHit(5), bAlive(5), bRev(5), bTeam(5), bPin(5), bPinTick(5), bMove(5)
' --- Juwelen / Power-Cubes ---
DIM gOn(14), gX(14), gY(14), gType(14)
' --- Projektile (inkl. Splash, Abpraller, Team & Wand-Zerstörung bei Super!) ---
DIM sOn(34), sOwn(34), sTeam(34), sX(34), sY(34), sVX(34), sVY(34), sSup(34), sLife(34), sDmg(34), sSplash(34), sBounce(34)
' --- Treffer-Blitze & Schwebende Schadenszahlen ---
DIM fOn(12), fX(12), fY(12), fLife(12), fCol(12)
DIM dOn(12), dX(12), dY(12), dLife(12), dTxt(12), dCol(12)

' --- Spieler-Zustand, Gadgets, Sprungpad, Teleporter, Pins & Kamera ---
DIM pX AS DOUBLE, pY AS DOUBLE, pHP AS INTEGER, pMaxHP AS INTEGER, pGems AS INTEGER, pPow AS INTEGER
DIM pAmmo AS DOUBLE, pSuper AS DOUBLE, pDir AS INTEGER, pCD AS INTEGER
DIM pResp AS INTEGER, pHit AS INTEGER, pHealTick AS INTEGER, pMoving AS INTEGER
DIM pGadget AS INTEGER, pGadgetCD AS INTEGER
DIM pJump AS INTEGER, pJumpVX AS DOUBLE, pJumpVY AS DOUBLE, pTeleCD AS INTEGER
DIM pPin AS STRING, pPinTick AS INTEGER
DIM camZoom AS INTEGER, camX AS DOUBLE, camY AS DOUBLE
DIM vx0 AS DOUBLE, vy0 AS DOUBLE, vw AS DOUBLE, vh AS DOUBLE
DIM lastVKey AS INTEGER, lastGKey AS INTEGER
DIM moveDirX AS DOUBLE, moveDirY AS DOUBLE, aimX AS DOUBLE, aimY AS DOUBLE
DIM lastAimMX AS DOUBLE, lastAimMY AS DOUBLE, useMouseAim AS INTEGER
DIM killMsg AS STRING, killTick AS INTEGER
DIM wellX AS DOUBLE, wellY AS DOUBLE
DIM spawnTimer AS INTEGER, tick AS INTEGER, countdown AS DOUBLE
DIM holdOwner AS INTEGER, sturm AS DOUBLE, sturmTick AS INTEGER

' --- Modus-Objekte: Brawl Ball, Hot Zone & Heist-Tresore ---
DIM ballX AS DOUBLE, ballY AS DOUBLE, ballVX AS DOUBLE, ballVY AS DOUBLE, ballHold AS INTEGER, ballCD AS INTEGER
DIM scoreBlue AS INTEGER, scoreRed AS INTEGER
DIM hzBlue AS DOUBLE, hzRed AS DOUBLE
DIM safeBlue AS INTEGER, safeRed AS INTEGER

DIM lastMausBtn AS INTEGER, clickOnce AS INTEGER
DIM i AS INTEGER, j AS INTEGER

' --- Arena vorbereiten & Spielstand laden ---
camZoom = 1 : camX = 50 : camY = 31
vx0 = 0 : vy0 = 0 : vw = 100 : vh = 62
lastVKey = 0 : lastGKey = 0
DRAWAXIS 0, 100, 0, 62, vbAxisNone
BGIMAGE ""
HT
RANDOMIZE

CALL LadeFortschritt()
CALL LadeMapPreset(1)

' --- Haupt-Schleife ---
WHILE 1
  tick = tick + 1
  DIM curBtn AS INTEGER
  curBtn = MOUSEBTN
  clickOnce = 0
  IF curBtn = 1 AND lastMausBtn = 0 THEN clickOnce = 1
  IF shopMsgTick > 0 THEN shopMsgTick = shopMsgTick - 1

  IF screen <> 0 THEN
    DRAWAXIS 0, 100, 0, 62, vbAxisNone
    vx0 = 0 : vy0 = 0 : vw = 100 : vh = 62
  END IF

  IF screen = 2 THEN
    CALL UpdateLobby()
    CALL MaleLobby()
  ELSEIF screen = 3 THEN
    CALL UpdateBrawlerMenu()
    CALL MaleBrawlerMenu()
  ELSEIF screen = 4 THEN
    CALL UpdateShop()
    CALL MaleShop()
  ELSEIF screen = 5 THEN
    CALL UpdateMapEditor()
    CALL MaleMapEditor()
  ELSEIF screen = 1 THEN
    CALL UpdateErgebnis()
    CALL MaleErgebnis()
  ELSE
    IF KEYDOWN("m") THEN
      screen = 2
      SFX "click"
    ELSE
      CALL UpdateKameraTaste()
      CALL UpdateSpieler()
      CALL UpdateBots()
      CALL UpdateSchuesse()
      CALL UpdateModusObjekte()
      CALL UpdateSturm()
      CALL UpdateEffekte()
      CALL CheckSpielEnde()
      CALL MaleSzene()
    END IF
  END IF

  lastMausBtn = curBtn
  PAUSE 30
WEND

' ============================================================
' DAUERHAFTES SPEICHERN (SAVEDATA / LOADDATA) + QUESTS
' ============================================================
FUNCTION SplitPart(s, idx)
  DIM cur AS INTEGER, p1 AS INTEGER, p2 AS INTEGER
  cur = 1 : p1 = 1
  WHILE cur < idx
    p2 = INSTR(p1, s, "|")
    IF p2 = 0 THEN
      SplitPart = ""
      EXIT FUNCTION
    END IF
    p1 = p2 + 1
    cur = cur + 1
  WEND
  p2 = INSTR(p1, s, "|")
  IF p2 = 0 THEN
    SplitPart = MID(s, p1, LEN(s) - p1 + 1)
  ELSE
    SplitPart = MID(s, p1, p2 - p1)
  END IF
END FUNCTION

SUB SpeichereFortschritt()
  DIM bits AS STRING, bi AS INTEGER, outStr AS STRING
  bits = ""
  FOR bi = 1 TO MAX_BRAWLER
    bits = bits & IIF(brOwn(bi) = 1, "1", "0")
  NEXT bi
  outStr = trophaeen & "|" & muenzen & "|" & xpLevel & "|" & xpPoints & "|" & aktivBrawler & "|" & upHP & "|" & upDmg & "|" & upSpd & "|" & qKills & "|" & qWins & "|" & qDmg & "|" & bits
  SAVEDATA "kiki_brawl_v1", outStr
END SUB

SUB LadeFortschritt()
  saveBuf = ""
  LOADDATA "kiki_brawl_v1", saveBuf
  IF LEN(saveBuf) < 10 THEN
    EXIT SUB
  END IF
  trophaeen = MAX(0, INT(VAL(SplitPart(saveBuf, 1))))
  muenzen = MAX(0, INT(VAL(SplitPart(saveBuf, 2))))
  xpLevel = MAX(1, INT(VAL(SplitPart(saveBuf, 3))))
  xpPoints = MAX(0, MIN(99, INT(VAL(SplitPart(saveBuf, 4)))))
  aktivBrawler = MAX(1, MIN(MAX_BRAWLER, INT(VAL(SplitPart(saveBuf, 5)))))
  upHP = MAX(0, MIN(5, INT(VAL(SplitPart(saveBuf, 6)))))
  upDmg = MAX(0, MIN(5, INT(VAL(SplitPart(saveBuf, 7)))))
  upSpd = MAX(0, MIN(4, INT(VAL(SplitPart(saveBuf, 8)))))
  qKills = MAX(0, INT(VAL(SplitPart(saveBuf, 9))))
  qWins = MAX(0, INT(VAL(SplitPart(saveBuf, 10))))
  qDmg = MAX(0, INT(VAL(SplitPart(saveBuf, 11))))
  DIM bits AS STRING, bi AS INTEGER
  bits = SplitPart(saveBuf, 12)
  FOR bi = 1 TO MAX_BRAWLER
    IF bi <= LEN(bits) THEN
      brOwn(bi) = IIF(MID(bits, bi, 1) = "1", 1, 0)
    END IF
  NEXT bi
  brOwn(1) = 1
END SUB

FUNCTION ModusName(m)
  IF m = 1 THEN
    ModusName = "💎 JUWELEN 3v3"
  ELSEIF m = 2 THEN
    ModusName = "☠️ SHOWDOWN 6er"
  ELSEIF m = 3 THEN
    ModusName = "⚽ BRAWL BALL"
  ELSEIF m = 4 THEN
    ModusName = "🔥 HOT ZONE"
  ELSE
    ModusName = "🏦 HEIST TRESOR"
  END IF
END FUNCTION

FUNCTION ModusCol(m)
  IF m = 1 THEN
    ModusCol = "#9333ea"
  ELSEIF m = 2 THEN
    ModusCol = "#16a34a"
  ELSEIF m = 3 THEN
    ModusCol = "#0284c7"
  ELSEIF m = 4 THEN
    ModusCol = "#dc2626"
  ELSE
    ModusCol = "#d97706"
  END IF
END FUNCTION

' ============================================================
' 5 STARTER-MAPS + SPRUNGPADS (J) + TELEPORTER (T) + IMPORT/EXPORT
' ============================================================
FUNCTION GetTile(col, row)
  IF col < 1 OR col > MAP_W OR row < 1 OR row > MAP_H THEN
    GetTile = "W"
  ELSE
    GetTile = mapT((row - 1) * MAP_W + col)
  END IF
END FUNCTION

SUB LadeMapPreset(nr)
  mapId = nr
  IF nr = 1 THEN
    mapName = "Bazaar-Garten"
    mapTheme = "bazaar"
    CALL SetMapRow(1,  "....................")
    CALL SetMapRow(2,  ".BB..T.WWWW...BB.K..")
    CALL SetMapRow(3,  ".BB....W......BB.W..")
    CALL SetMapRow(4,  "....K...BB......WW..")
    CALL SetMapRow(5,  ".WWWW...BB...BB..J..")
    CALL SetMapRow(6,  ".........GG..BB...K.")
    CALL SetMapRow(7,  ".K..BB...GG..WW.....")
    CALL SetMapRow(8,  "..J.BB...WW..W..WWWW")
    CALL SetMapRow(9,  "..WW..K..WW..BB.....")
    CALL SetMapRow(10, "..W...BB.....BB..K..")
    CALL SetMapRow(11, "......BB.....T......")
    CALL SetMapRow(12, "....................")
  ELSEIF nr = 2 THEN
    mapName = "Nacht-Arena"
    mapTheme = "night"
    CALL SetMapRow(1,  ".BB....~~..K...BB...")
    CALL SetMapRow(2,  ".BB.T..~~..W...BB.K.")
    CALL SetMapRow(3,  "...WW.....WWW.......")
    CALL SetMapRow(4,  "...W..BB...K..BB..~~")
    CALL SetMapRow(5,  ".K..J.BB......BB..~~")
    CALL SetMapRow(6,  "....W....GG..W......")
    CALL SetMapRow(7,  "....W....GG..W..K...")
    CALL SetMapRow(8,  "~~..BB...K...BBJ.W..")
    CALL SetMapRow(9,  "~~..BB..WWW..BB..WW.")
    CALL SetMapRow(10, ".....K.......~~.....")
    CALL SetMapRow(11, ".BB...W......~~T.BB.")
    CALL SetMapRow(12, ".BB..............BB.")
  ELSEIF nr = 3 THEN
    mapName = "Turbo-Canyon"
    mapTheme = "canyon"
    CALL SetMapRow(1,  "BB.......SS.......BB")
    CALL SetMapRow(2,  "BB..JW...SS...WJ..BB")
    CALL SetMapRow(3,  "BB..WW...SS...WW..BB")
    CALL SetMapRow(4,  ".....K..~SS~..K.....")
    CALL SetMapRow(5,  ".BB..W...SS...W..BB.")
    CALL SetMapRow(6,  ".BB.T..SSGGSS..T.BB.")
    CALL SetMapRow(7,  ".BB....SSGGSS....BB.")
    CALL SetMapRow(8,  ".BB..W...SS...W..BB.")
    CALL SetMapRow(9,  ".....K..~SS~..K.....")
    CALL SetMapRow(10, "BB..WW...SS...WW..BB")
    CALL SetMapRow(11, "BB..JW........WJ..BB")
    CALL SetMapRow(12, "BB................BB")
  ELSEIF nr = 4 THEN
    mapName = "Schatten-Labyrinth"
    mapTheme = "night"
    CALL SetMapRow(1,  "BBBB..WW....WW..BBBB")
    CALL SetMapRow(2,  "BB..T..K....K.....BB")
    CALL SetMapRow(3,  "B..~~...WWWW...~~..B")
    CALL SetMapRow(4,  "...~~.BB....BB.~~...")
    CALL SetMapRow(5,  ".WW..JB..KK..B...WW.")
    CALL SetMapRow(6,  "....K....GG....K....")
    CALL SetMapRow(7,  "....K....GG....K....")
    CALL SetMapRow(8,  ".WW...B..KK..BJ..WW.")
    CALL SetMapRow(9,  "...~~.BB....BB.~~...")
    CALL SetMapRow(10, "B..~~...WWWW...~~..B")
    CALL SetMapRow(11, "BB.............T..BB")
    CALL SetMapRow(12, "BBBB..WW....WW..BBBB")
  ELSE
    mapName = "Frost-Festung"
    mapTheme = "ice"
    CALL SetMapRow(1,  "..WW............WW..")
    CALL SetMapRow(2,  "..W..BB..SS..BB..W..")
    CALL SetMapRow(3,  "..J.KBB..SS..BBK.J..")
    CALL SetMapRow(4,  ".~~..WW..SS..WW..~~.")
    CALL SetMapRow(5,  ".~~.T..........T.~~.")
    CALL SetMapRow(6,  "....SSSS.GG.SSSS....")
    CALL SetMapRow(7,  "....SSSS.GG.SSSS....")
    CALL SetMapRow(8,  ".~~..............~~.")
    CALL SetMapRow(9,  ".~~..WW..SS..WW..~~.")
    CALL SetMapRow(10, "..J.KBB..SS..BBK.J..")
    CALL SetMapRow(11, "..W..BB......BB..W..")
    CALL SetMapRow(12, "..WW............WW..")
  END IF
  CALL BackupMap()
  CALL SucheBrunnen()
END SUB

SUB SetMapRow(row, strVal)
  DIM c AS INTEGER, ch AS STRING, idx AS INTEGER
  FOR c = 1 TO MAP_W
    ch = "."
    IF c <= LEN(strVal) THEN ch = MID(strVal, c, 1)
    IF ch <> "." AND ch <> "W" AND ch <> "B" AND ch <> "K" AND ch <> "~" AND ch <> "G" AND ch <> "S" AND ch <> "J" AND ch <> "T" THEN ch = "."
    idx = (row - 1) * MAP_W + c
    mapT(idx) = ch
    crateHP(idx) = IIF(ch = "K", 48, 0)
  NEXT c
END SUB

SUB BackupMap()
  DIM idx AS INTEGER
  FOR idx = 1 TO MAP_W * MAP_H
    origMapT(idx) = mapT(idx)
  NEXT idx
END SUB

SUB RestoreMap()
  DIM idx AS INTEGER
  FOR idx = 1 TO MAP_W * MAP_H
    mapT(idx) = origMapT(idx)
    crateHP(idx) = IIF(mapT(idx) = "K", 48, 0)
  NEXT idx
END SUB

SUB SucheBrunnen()
  wellX = 50 : wellY = 30
  DIM r AS INTEGER, c AS INTEGER, sumX AS DOUBLE, sumY AS DOUBLE, cnt AS INTEGER
  sumX = 0 : sumY = 0 : cnt = 0
  FOR r = 1 TO MAP_H
    FOR c = 1 TO MAP_W
      IF GetTile(c, r) = "G" THEN
        sumX = sumX + (c - 0.5) * TILE
        sumY = sumY + (MAP_H - r + 0.5) * TILE
        cnt = cnt + 1
      END IF
    NEXT c
  NEXT r
  IF cnt > 0 THEN
    wellX = sumX / cnt
    wellY = sumY / cnt
  END IF
END SUB

FUNCTION ExportMapText()
  DIM outStr AS STRING, r AS INTEGER, c AS INTEGER
  outStr = "NAME=" & mapName & CHR(10) & "THEME=" & mapTheme & CHR(10)
  FOR r = 1 TO MAP_H
    FOR c = 1 TO MAP_W
      outStr = outStr & origMapT((r - 1) * MAP_W + c)
    NEXT c
    outStr = outStr & CHR(10)
  NEXT r
  ExportMapText = outStr
END FUNCTION

SUB ImportMapText(txt)
  DIM pos AS INTEGER, nl AS INTEGER, ln AS STRING, rowIdx AS INTEGER, loadedName AS STRING
  pos = 1 : rowIdx = 0 : loadedName = "Eigene Map"
  WHILE pos <= LEN(txt) AND rowIdx < MAP_H
    nl = INSTR(pos, txt, CHR(10))
    IF nl = 0 THEN
      ln = MID(txt, pos, LEN(txt) - pos + 1)
      pos = LEN(txt) + 1
    ELSE
      ln = MID(txt, pos, nl - pos)
      pos = nl + 1
    END IF
    ln = REPLACE(TRIM(ln), CHR(13), "")
    IF LEN(ln) > 0 THEN
      IF LEFT(UCASE(ln), 5) = "NAME=" THEN
        loadedName = MID(ln, 6, 28)
      ELSEIF LEFT(UCASE(ln), 6) = "THEME=" THEN
        IF INSTR(LCASE(ln), "night") > 0 OR INSTR(LCASE(ln), "nacht") > 0 THEN
          mapTheme = "night"
        ELSEIF INSTR(LCASE(ln), "canyon") > 0 THEN
          mapTheme = "canyon"
        ELSEIF INSTR(LCASE(ln), "ice") > 0 OR INSTR(LCASE(ln), "eis") > 0 OR INSTR(LCASE(ln), "frost") > 0 THEN
          mapTheme = "ice"
        ELSE
          mapTheme = "bazaar"
        END IF
      ELSEIF LEN(ln) >= 10 THEN
        rowIdx = rowIdx + 1
        CALL SetMapRow(rowIdx, ln)
      END IF
    END IF
  WEND
  IF rowIdx >= 4 THEN
    mapId = 1
    mapName = loadedName
    CALL BackupMap()
    CALL SucheBrunnen()
    shopMsg = "✓ Map „" & mapName & "“ geladen!"
    shopMsgTick = 120
    SFX "win"
  ELSE
    shopMsg = "Ungültige Map-Datei (min. 12×20 Zeilen)"
    shopMsgTick = 110
    SFX "error"
  END IF
END SUB

' ============================================================
' HILFSFUNKTIONEN UI (ROYAL-BLAUER BRAWL-STIL!)
' ============================================================
FUNCTION HitRect(mx, my, rx, ry, rw, rh)
  IF mx >= rx AND mx <= rx + rw AND my >= ry AND my <= ry + rh THEN
    HitRect = 1
  ELSE
    HitRect = 0
  END IF
END FUNCTION

SUB MaleBrawlBg()
  FILL
  COLOR "#0b4fd6"
  RECT 0, 0, 100, 62
  DIM bx AS INTEGER, by AS INTEGER
  COLOR "#135ce8"
  FOR bx = 0 TO 9
    FOR by = 0 TO 5
      IF (bx + by) MOD 2 = 0 THEN
        RECT bx * 10, by * 10.5, 10, 10.5
      END IF
    NEXT by
  NEXT bx
  COLOR "#09142b"
  RECT 0, 54.0, 100, 8.0
  COLOR "#1e3a8a"
  RECT 0, 53.4, 100, 0.7
END SUB

SUB DrawBtn(rx, ry, rw, rh, bgCol, hiCol, txtCol, btnText, txOff)
  DIM hover AS INTEGER
  hover = HitRect(MOUSEX, MOUSEY, rx, ry, rw, rh)
  FILL
  COLOR "#09142b"
  RECT rx - 0.5, ry - 0.9, rw + 1.0, rh + 1.4
  COLOR IIF(hover = 1, hiCol, bgCol)
  RECT rx, ry, rw, rh
  COLOR "#ffffff"
  RECT rx + 0.5, ry + rh - 0.9, rw - 1.0, 0.55
  COLOR txtCol
  TEXT btnText, rx + txOff, ry + rh * 0.52
END SUB

' ============================================================
' MATCH START & ENDE + QUEST-BELOHNUNGEN
' ============================================================
SUB StarteMatch()
  CALL RestoreMap()
  pMaxHP = brHP(aktivBrawler) + upHP * 15
  pHP = pMaxHP
  pX = 50 : pY = 5.5 : pGems = 0 : pPow = 0
  pAmmo = 3 : pSuper = 0 : pDir = 1 : pCD = 0 : pResp = 0 : pHit = 0 : pHealTick = 0 : pMoving = 0
  pGadget = 3 : pGadgetCD = 0
  pJump = 0 : pJumpVX = 0 : pJumpVY = 0 : pTeleCD = 0
  pPin = "" : pPinTick = 0
  camX = pX : camY = pY
  moveDirX = 0 : moveDirY = 1 : aimX = 0 : aimY = 1
  lastAimMX = MOUSEX : lastAimMY = MOUSEY : useMouseAim = 0
  statDmgDealt = 0 : statHealed = 0 : statDmgTaken = 0 : statKills = 0
  killMsg = "" : killTick = 0
  spawnTimer = 50 : countdown = 0 : holdOwner = 0
  sturm = 0 : sturmTick = 0

  ' Modus-Objekte zurücksetzen
  ballX = wellX : ballY = wellY : ballVX = 0 : ballVY = 0 : ballHold = 0 : ballCD = 0
  scoreBlue = 0 : scoreRed = 0
  hzBlue = 0 : hzRed = 0
  safeBlue = 500 : safeRed = 500

  ' 5 Bots initialisieren:
  ' Showdown (Modus 2): 5 Solo-Rivalen (bTeam = 0)
  ' Alle 3v3-Modi (1,3,4,5): Bot 1+2 = Blaues Team (Verbündete!), Bot 3+4+5 = Rotes Team (Gegner!)
  DIM bi AS INTEGER
  FOR bi = 1 TO MAX_BOTS
    bMaxHP(bi) = BOT_MAX_HP : bHP(bi) = BOT_MAX_HP
    bG(bi) = 0 : bPow(bi) = 0 : bCD(bi) = 25 + bi * 8 : bResp(bi) = 0
    bDir(bi) = IIF(bi MOD 2 = 0, -1, 1) : bHit(bi) = 0 : bAlive(bi) = 1 : bRev(bi) = 0
    bPin(bi) = "" : bPinTick(bi) = 0 : bMove(bi) = 0
    IF spielModus = 2 THEN
      bTeam(bi) = 0
      IF bi = 1 THEN
        bX(bi) = 14 : bY(bi) = 52
      ELSEIF bi = 2 THEN
        bX(bi) = 86 : bY(bi) = 52
      ELSEIF bi = 3 THEN
        bX(bi) = 50 : bY(bi) = 53
      ELSEIF bi = 4 THEN
        bX(bi) = 14 : bY(bi) = 22
      ELSE
        bX(bi) = 86 : bY(bi) = 22
      END IF
    ELSE
      IF bi <= 2 THEN
        bTeam(bi) = 1
        bX(bi) = IIF(bi = 1, 26, 74) : bY(bi) = 7.5
      ELSE
        bTeam(bi) = 2
        bX(bi) = IIF(bi = 3, 20, IIF(bi = 4, 50, 80)) : bY(bi) = 52.5
      END IF
    END IF
  NEXT bi

  FOR i = 1 TO MAX_JUWELEN
    gOn(i) = 0
  NEXT i
  FOR i = 1 TO MAX_SCHUSS
    sOn(i) = 0
  NEXT i
  FOR i = 1 TO 12
    fOn(i) = 0
    dOn(i) = 0
  NEXT i

  IF spielModus = 1 THEN
    CALL SpawnPickup(wellX, wellY, 1)
    CALL SpawnPickup(wellX - 6, wellY, 1)
    CALL SpawnPickup(wellX + 6, wellY, 1)
  ELSEIF spielModus = 2 THEN
    CALL SpawnPickup(wellX, wellY, 2)
    CALL SpawnPickup(wellX - 8, wellY, 2)
    CALL SpawnPickup(wellX + 8, wellY, 2)
  END IF

  screen = 0
  SFX "powerup"
END SUB

SUB BeendeMatch(sieg, titel, subTxt, dT, dC)
  endWin = sieg
  endTitel = titel
  endText = subTxt
  lastDeltaT = dT
  lastDeltaC = dC
  lastDeltaXP = IIF(sieg = 1, 28 + statKills * 6, 12 + statKills * 4)
  xpPoints = xpPoints + lastDeltaXP
  WHILE xpPoints >= 100
    xpPoints = xpPoints - 100
    xpLevel = xpLevel + 1
  WEND
  trophaeen = MAX(0, trophaeen + dT)
  muenzen = muenzen + dC

  ' Quests fortschreiben & automatisch belohnen!
  qKills = qKills + statKills
  qDmg = qDmg + statDmgDealt
  IF sieg = 1 THEN qWins = qWins + 1
  DIM qBonus AS INTEGER
  qBonus = 0
  IF qKills >= 3 THEN
    qKills = qKills - 3 : qBonus = qBonus + 35
  END IF
  IF qWins >= 1 THEN
    qWins = qWins - 1 : qBonus = qBonus + 40
  END IF
  IF qDmg >= 400 THEN
    qDmg = qDmg - 400 : qBonus = qBonus + 30
  END IF
  IF qBonus > 0 THEN
    muenzen = muenzen + qBonus
    lastDeltaC = lastDeltaC + qBonus
    shopMsg = "🎯 QUEST ERFÜLLT! +" & qBonus & " 🪙 Bonus!"
    shopMsgTick = 150
  END IF

  CALL SpeichereFortschritt()
  screen = 1
  IF sieg = 1 THEN
    SFX "win"
  ELSE
    SFX "error"
  END IF
END SUB

' ============================================================
' HAUPTMENÜ / LOBBY (ROYAL-BLAUER BRAWL-STIL + QUESTS)
' ============================================================
SUB UpdateLobby()
  IF clickOnce = 1 THEN
    IF HitRect(MOUSEX, MOUSEY, 66, 3.0, 30, 9.2) = 1 THEN
      CALL StarteMatch()
    ELSEIF HitRect(MOUSEX, MOUSEY, 4, 3.0, 28, 8.6) = 1 THEN
      screen = 3 : shopMsg = "" : SFX "click"
    ELSEIF HitRect(MOUSEX, MOUSEY, 35, 3.0, 28, 8.6) = 1 THEN
      screen = 4 : shopMsg = "" : SFX "click"
    ELSEIF HitRect(MOUSEX, MOUSEY, 4, 15.2, 32, 7.6) = 1 THEN
      spielModus = IIF(spielModus < MAX_MODI, spielModus + 1, 1)
      shopMsg = "Modus: " & ModusName(spielModus) : shopMsgTick = 75 : SFX "click"
    ELSEIF HitRect(MOUSEX, MOUSEY, 38, 15.2, 24, 7.6) = 1 THEN
      CALL LadeMapPreset(IIF(mapId < MAX_MAPS, mapId + 1, 1))
      shopMsg = "🗺 Map " & mapId & "/" & MAX_MAPS & ": " & mapName : shopMsgTick = 75 : SFX "click"
    ELSEIF HitRect(MOUSEX, MOUSEY, 64, 15.2, 15, 7.6) = 1 THEN
      camZoom = IIF(camZoom = 1, 0, 1)
      shopMsg = IIF(camZoom = 1, "🎥 Kamera: Brawl-Zoom", "🗺 Kamera: Gesamt-Ansicht") : shopMsgTick = 75 : SFX "click"
    ELSEIF HitRect(MOUSEX, MOUSEY, 81, 15.2, 15, 7.6) = 1 THEN
      screen = 5 : shopMsg = "" : SFX "click"
    END IF
  END IF
  IF KEYDOWN("enter") OR KEYDOWN("space") THEN
    CALL StarteMatch()
  END IF
END SUB

SUB MaleLobby()
  CLS
  CALL MaleBrawlBg()

  COLOR "#facc15" : TEXT "⚔️ KIKI ARENA", 3.0, 58.0
  COLOR "#38bdf8" : TEXT "⭐ LVL " & xpLevel, 28, 58.0
  COLOR "#fde047" : TEXT "🏆 " & trophaeen, 46, 58.0
  COLOR "#fbbf24" : TEXT "🪙 " & muenzen, 62, 58.0
  COLOR "#4ade80" : TEXT "💾 AUTO-SAVE", 78, 58.0

  ' Linke Karte: Hero Stats & Gadget
  COLOR "#09142b" : RECT 3.4, 25.4, 29.2, 26.2
  COLOR "#0e317a" : RECT 4.0, 26.0, 28.0, 25.0
  COLOR "#1565d8" : RECT 4.0, 45.2, 28.0, 5.8
  COLOR "#ffffff" : TEXT "HERO & GADGET [G]", 6.2, 48.1
  COLOR "#0c265c" : RECT 5.5, 39.4, 25.0, 4.4
  COLOR "#4ade80" : TEXT "❤ HP: " & (brHP(aktivBrawler) + upHP * 15) & " · ⚔ " & (brDmg(aktivBrawler) + upDmg * 5), 6.8, 41.6
  COLOR "#0c265c" : RECT 5.5, 33.8, 25.0, 4.4
  COLOR "#fde047" : TEXT "⚡ " & brSuperTxt(aktivBrawler), 6.8, 36.0
  COLOR "#0c265c" : RECT 5.5, 28.2, 25.0, 4.4
  DIM gName AS STRING
  gName = IIF(brGadget(aktivBrawler) = 1, "Turbo-Dash", IIF(brGadget(aktivBrawler) = 2, "Heil-Schild", "Nova-Stoß"))
  COLOR "#38bdf8" : TEXT "🟢 Gadget: " & gName, 6.8, 30.4

  ' Mitte: Brawler-Showcase
  COLOR "#09142b" : RECT 34.4, 25.4, 31.2, 26.2
  COLOR "#1565d8" : RECT 35.0, 26.0, 30.0, 25.0
  COLOR "#0e317a" : RECT 35.6, 26.6, 28.8, 6.2
  COLOR "#38bdf8" : ELLIPSE 50, 34.0, 7.6, 2.3
  COLOR "#09142b" : ELLIPSE 50, 34.0, 6.0, 1.7
  DRAWIMAGE brImg(aktivBrawler), 50, 41.0 + SIN(tick * 0.12) * 0.8, 16.5
  COLOR "#ffffff" : TEXT brName(aktivBrawler), 44.0, 29.7

  ' Rechte Karte: Live-Quests & Map-Info
  COLOR "#09142b" : RECT 67.4, 25.4, 29.2, 26.2
  COLOR "#0e317a" : RECT 68.0, 26.0, 28.0, 25.0
  COLOR ModusCol(spielModus) : RECT 68.0, 45.2, 28.0, 5.8
  COLOR "#ffffff" : TEXT "🎯 QUESTS (+🪙)", 72.0, 48.1
  COLOR "#fde047" : TEXT "⚔ Kills: " & qKills & "/3 (+35🪙)", 69.5, 41.6
  COLOR "#4ade80" : TEXT "🏆 Siege: " & qWins & "/1 (+40🪙)", 69.5, 37.2
  COLOR "#f472b6" : TEXT "💥 DMG: " & qDmg & "/400 (+30🪙)", 69.5, 32.8
  COLOR "#93c5fd" : TEXT "🗺 " & mapName, 69.5, 28.4

  ' Event-, Map-, Kamera- & Editor-Leiste
  CALL DrawBtn(4, 15.2, 32, 7.6, ModusCol(spielModus), "#a855f7", "#fff", ModusName(spielModus) & " ▸", 2.5)
  CALL DrawBtn(38, 15.2, 24, 7.6, "#0284c7", "#38bdf8", "#fff", "🗺 MAP " & mapId & "/" & MAX_MAPS, 4.0)
  CALL DrawBtn(64, 15.2, 15, 7.6, IIF(camZoom = 1, "#16a34a", "#475569"), "#22c55e", "#fff", IIF(camZoom = 1, "🎥 ZOOM", "🗺 VOLL"), 1.8)
  CALL DrawBtn(81, 15.2, 15, 7.6, "#ea580c", "#fb923c", "#fff", "🛠 MAP", 2.4)

  ' Untere Hauptbuttons
  CALL DrawBtn(4, 3.0, 28, 8.6, "#2563eb", "#3b82f6", "#fff", "🦸 BRAWLER (12)", 3.5)
  CALL DrawBtn(35, 3.0, 28, 8.6, "#dc2626", "#ef4444", "#fff", "🛒 SHOP", 8.0)
  CALL DrawBtn(66, 3.0, 30, 9.2, "#facc15", "#fde047", "#09142b", "▶ SPIELEN", 7.8)

  IF shopMsgTick > 0 THEN
    COLOR "#09142b" : RECT 22, 23.0, 56, 4.2
    COLOR "#fde047" : TEXT shopMsg, 26, 25.1
  END IF
END SUB

' ============================================================
' BRAWLER-AUSWAHL (4 SEITEN) & SHOP
' ============================================================
SUB UpdateBrawlerMenu()
  DIM maxPages AS INTEGER
  maxPages = INT((MAX_BRAWLER + 2) / 3)
  IF clickOnce = 1 THEN
    IF HitRect(MOUSEX, MOUSEY, 2, 54.4, 16, 6.2) = 1 THEN
      screen = 2
      SFX "click"
      EXIT SUB
    END IF
    IF HitRect(MOUSEX, MOUSEY, 20, 54.4, 7.5, 6.2) = 1 THEN
      brPage = IIF(brPage > 1, brPage - 1, maxPages)
      SFX "click"
      EXIT SUB
    END IF
    IF HitRect(MOUSEX, MOUSEY, 53.5, 54.4, 7.5, 6.2) = 1 THEN
      brPage = IIF(brPage < maxPages, brPage + 1, 1)
      SFX "click"
      EXIT SUB
    END IF
    DIM slot AS INTEGER, bi AS INTEGER, bx AS DOUBLE
    FOR slot = 1 TO 3
      bi = (brPage - 1) * 3 + slot
      IF bi <= MAX_BRAWLER THEN
        bx = 5 + (slot - 1) * 31
        IF HitRect(MOUSEX, MOUSEY, bx + 2.5, 9.6, 22, 7.8) = 1 THEN
          IF brOwn(bi) = 1 THEN
            aktivBrawler = bi : shopMsg = brName(bi) & " ausgewählt!" : shopMsgTick = 70 : SFX "click"
            CALL SpeichereFortschritt()
          ELSEIF trophaeen >= brCostTr(bi) THEN
            brOwn(bi) = 1 : aktivBrawler = bi : shopMsg = "🎉 " & brName(bi) & " freigeschaltet!" : shopMsgTick = 110 : SFX "win"
            CALL SpeichereFortschritt()
          ELSEIF muenzen >= brCostCoins(bi) THEN
            muenzen = muenzen - brCostCoins(bi) : brOwn(bi) = 1 : aktivBrawler = bi
            shopMsg = "🎉 " & brName(bi) & " gekauft!" : shopMsgTick = 110 : SFX "win"
            CALL SpeichereFortschritt()
          ELSE
            shopMsg = "Braucht " & brCostCoins(bi) & "🪙 oder " & brCostTr(bi) & "🏆!" : shopMsgTick = 90 : SFX "error"
          END IF
        END IF
      END IF
    NEXT slot
  END IF
  IF KEYDOWN("m") THEN screen = 2
END SUB

SUB MaleBrawlerMenu()
  CLS
  CALL MaleBrawlBg()
  DIM maxPages AS INTEGER
  maxPages = INT((MAX_BRAWLER + 2) / 3)
  CALL DrawBtn(2, 55.0, 16, 5.8, "#334155", "#475569", "#fff", "◀ ZURÜCK", 2.0)
  CALL DrawBtn(20, 55.0, 7.5, 5.8, "#2563eb", "#3b82f6", "#fff", "◀", 2.6)
  COLOR "#ffffff" : TEXT "🦸 BRAWLER " & brPage & "/" & maxPages, 29.0, 58.0
  CALL DrawBtn(53.5, 55.0, 7.5, 5.8, "#2563eb", "#3b82f6", "#fff", "▶", 2.6)
  COLOR "#fde047" : TEXT "🏆 " & trophaeen & "  🪙 " & muenzen, 64.5, 58.0

  DIM slot AS INTEGER, bi AS INTEGER, bx AS DOUBLE, bLabel AS STRING, bCol AS STRING, bHi AS STRING, bTxt AS STRING
  FOR slot = 1 TO 3
    bi = (brPage - 1) * 3 + slot
    IF bi <= MAX_BRAWLER THEN
      bx = 5 + (slot - 1) * 31
      COLOR IIF(aktivBrawler = bi, "#facc15", "#09142b") : RECT bx - 0.7, 7.4, 28.4, 44.0
      COLOR "#0e317a" : RECT bx, 8.0, 27.0, 42.8
      COLOR "#1565d8" : RECT bx, 31.2, 27.0, 19.6
      DRAWIMAGE brImg(bi), bx + 13.5, 41.2, 15.2
      COLOR "#ffffff" : TEXT brName(bi), bx + 7.5, 29.0
      COLOR "#0c265c" : RECT bx + 1.4, 23.6, 11.6, 3.6
      COLOR "#4ade80" : TEXT "❤" & (brHP(bi) + upHP * 15), bx + 2.4, 25.4
      COLOR "#0c265c" : RECT bx + 14.0, 23.6, 11.6, 3.6
      COLOR "#f472b6" : TEXT "⚔" & (brDmg(bi) + upDmg * 5), bx + 15.0, 25.4
      COLOR "#0c265c" : RECT bx + 1.4, 19.0, 24.2, 3.6
      COLOR "#fde047" : TEXT "⚡ " & brSuperTxt(bi), bx + 2.6, 20.8

      IF aktivBrawler = bi THEN
        bCol = "#16a34a" : bHi = "#22c55e" : bTxt = "#fff" : bLabel = "✓ AKTIV"
      ELSEIF brOwn(bi) = 1 THEN
        bCol = "#2563eb" : bHi = "#3b82f6" : bTxt = "#fff" : bLabel = "WÄHLEN"
      ELSE
        bCol = "#facc15" : bHi = "#fde047" : bTxt = "#09142b"
        bLabel = brCostCoins(bi) & "🪙 / " & brCostTr(bi) & "🏆"
      END IF
      CALL DrawBtn(bx + 2.5, 9.6, 22, 7.6, bCol, bHi, bTxt, bLabel, IIF(brOwn(bi) = 1, 5.2, 2.0))
    END IF
  NEXT slot

  IF shopMsgTick > 0 THEN
    COLOR "#09142b" : RECT 22, 1.0, 56, 5.2
    COLOR "#fde047" : TEXT shopMsg, 26, 3.6
  END IF
END SUB

SUB UpdateShop()
  IF clickOnce = 1 THEN
    IF HitRect(MOUSEX, MOUSEY, 4, 54.5, 18, 6.4) = 1 THEN
      screen = 2
      SFX "click"
      EXIT SUB
    END IF
    IF HitRect(MOUSEX, MOUSEY, 6.5, 21.0, 17, 8) = 1 THEN
      IF upHP >= 5 THEN
        shopMsg = "HP-Booster schon MAX!" : shopMsgTick = 80 : SFX "error"
      ELSEIF muenzen >= 35 THEN
        muenzen = muenzen - 35 : upHP = upHP + 1 : shopMsg = "❤ +15 Max-HP gekauft!" : shopMsgTick = 95 : SFX "powerup"
        CALL SpeichereFortschritt()
      ELSE
        shopMsg = "Braucht 35🪙!" : shopMsgTick = 80 : SFX "error"
      END IF
    ELSEIF HitRect(MOUSEX, MOUSEY, 29.5, 21.0, 17, 8) = 1 THEN
      IF upDmg >= 5 THEN
        shopMsg = "Schaden schon MAX!" : shopMsgTick = 80 : SFX "error"
      ELSEIF muenzen >= 45 THEN
        muenzen = muenzen - 45 : upDmg = upDmg + 1 : shopMsg = "⚔ +5 DMG gekauft!" : shopMsgTick = 95 : SFX "powerup"
        CALL SpeichereFortschritt()
      ELSE
        shopMsg = "Braucht 45🪙!" : shopMsgTick = 80 : SFX "error"
      END IF
    ELSEIF HitRect(MOUSEX, MOUSEY, 52.5, 21.0, 17, 8) = 1 THEN
      IF upSpd >= 4 THEN
        shopMsg = "Turbo schon MAX!" : shopMsgTick = 80 : SFX "error"
      ELSEIF muenzen >= 40 THEN
        muenzen = muenzen - 40 : upSpd = upSpd + 1 : shopMsg = "👟 +Turbo-Tempo gekauft!" : shopMsgTick = 95 : SFX "powerup"
        CALL SpeichereFortschritt()
      ELSE
        shopMsg = "Braucht 40🪙!" : shopMsgTick = 80 : SFX "error"
      END IF
    ELSEIF HitRect(MOUSEX, MOUSEY, 75.5, 21.0, 17, 8) = 1 THEN
      IF muenzen >= 50 THEN
        muenzen = muenzen - 50
        DIM roll AS INTEGER
        roll = INT(RND * 100)
        IF roll < 35 THEN
          DIM bonus AS INTEGER
          bonus = 60 + INT(RND * 45) : muenzen = muenzen + bonus
          shopMsg = "🎁 MEGA-KISTE: +" & bonus & " Münzen!"
        ELSEIF roll < 65 THEN
          trophaeen = trophaeen + 5 : shopMsg = "🎁 MEGA-KISTE: +5 🏆 Trophäen!"
        ELSEIF roll < 85 THEN
          upHP = MIN(5, upHP + 1) : shopMsg = "🎁 MEGA-KISTE: GRATIS +15 HP!"
        ELSE
          upDmg = MIN(5, upDmg + 1) : shopMsg = "🎁 MEGA-KISTE: GRATIS +5 DMG!"
        END IF
        shopMsgTick = 120 : SFX "win"
        CALL SpeichereFortschritt()
      ELSE
        shopMsg = "Braucht 50🪙!" : shopMsgTick = 80 : SFX "error"
      END IF
    END IF
  END IF
  IF KEYDOWN("m") THEN screen = 2
END SUB

SUB MaleShop()
  CLS
  CALL MaleBrawlBg()
  CALL DrawBtn(4, 55.0, 18, 5.8, "#334155", "#475569", "#fff", "◀ ZURÜCK", 3.0)
  COLOR "#ffffff" : TEXT "🛒 SHOP", 38, 58.0
  COLOR "#fde047" : TEXT "🏆 " & trophaeen & "   🪙 " & muenzen, 66, 58.0

  DIM sx AS INTEGER
  FOR sx = 0 TO 3
    COLOR "#09142b" : RECT 4.4 + sx * 23, 17.4, 21.2, 32.6
    COLOR "#0e317a" : RECT 5.0 + sx * 23, 18.0, 20.0, 31.4
    COLOR "#1565d8" : RECT 5.0 + sx * 23, 42.6, 20.0, 6.8
  NEXT sx

  COLOR "#4ade80" : TEXT "❤ +15 HP", 8.2, 46.0
  COLOR "#e5e7eb" : TEXT "Stufe " & upHP & "/5", 9.8, 36.5
  CALL DrawBtn(6.5, 21.0, 17, 8, IIF(upHP >= 5, "#4b5563", "#16a34a"), "#22c55e", "#fff", IIF(upHP >= 5, "MAX", "35 🪙"), 4.5)

  COLOR "#f472b6" : TEXT "⚔ +5 DMG", 30.8, 46.0
  COLOR "#e5e7eb" : TEXT "Stufe " & upDmg & "/5", 32.8, 36.5
  CALL DrawBtn(29.5, 21.0, 17, 8, IIF(upDmg >= 5, "#4b5563", "#16a34a"), "#22c55e", "#fff", IIF(upDmg >= 5, "MAX", "45 🪙"), 4.5)

  COLOR "#38bdf8" : TEXT "👟 TURBO", 54.0, 46.0
  COLOR "#e5e7eb" : TEXT "Stufe " & upSpd & "/4", 55.8, 36.5
  CALL DrawBtn(52.5, 21.0, 17, 8, IIF(upSpd >= 4, "#4b5563", "#16a34a"), "#22c55e", "#fff", IIF(upSpd >= 4, "MAX", "40 🪙"), 4.5)

  COLOR "#fde047" : TEXT "🎁 KISTE", 77.2, 46.0
  DRAWIMAGE "/images/brawl-crate.png", 84.0, 35.8, 9.8
  CALL DrawBtn(75.5, 21.0, 17, 8, "#facc15", "#fde047", "#09142b", "50 🪙", 4.5)

  IF shopMsgTick > 0 THEN
    COLOR "#09142b" : RECT 18, 5.5, 64, 7.0
    COLOR "#fde047" : TEXT shopMsg, 24, 9.0
  ELSE
    COLOR "#fef3c7" : TEXT "Dein Fortschritt wird automatisch im Browser gespeichert!", 20, 9.0
  END IF
END SUB

SUB UpdateErgebnis()
  IF clickOnce = 1 THEN
    IF HitRect(MOUSEX, MOUSEY, 38, 3.0, 28, 8.8) = 1 THEN
      CALL StarteMatch()
    ELSEIF HitRect(MOUSEX, MOUSEY, 69, 3.0, 27, 8.8) = 1 THEN
      screen = 2 : SFX "click"
    END IF
  END IF
  IF KEYDOWN("r") OR KEYDOWN("enter") THEN CALL StarteMatch()
  IF KEYDOWN("m") THEN screen = 2
END SUB

SUB MaleErgebnis()
  CLS
  CALL MaleBrawlBg()

  COLOR IIF(endWin = 1, "#fde047", "#f87171") : TEXT endTitel, 4.0, 58.0
  COLOR "#fde047" : TEXT "🏆 " & IIF(lastDeltaT >= 0, "+" & lastDeltaT, "" & lastDeltaT) & "   (Gesamt: " & trophaeen & ")", 56.0, 58.0

  ' Linke Spalte: Brawler-Karte + Rang
  COLOR "#09142b" : RECT 3.4, 3.0, 31.6, 48.6
  COLOR "#1565d8" : RECT 4.0, 3.6, 30.4, 47.4
  COLOR "#0e317a" : RECT 4.0, 3.6, 30.4, 13.0
  DRAWIMAGE brImg(aktivBrawler), 19.2, 33.5, 19.5
  COLOR "#ffffff" : TEXT brName(aktivBrawler), 13.5, 13.2
  COLOR "#09142b" : RECT 6.5, 6.4, 25.4, 3.8
  COLOR "#facc15" : RECT 7.0, 6.9, 24.4 * MIN(1, (trophaeen MOD 100) / 100 + 0.1), 2.8
  COLOR "#09142b" : TEXT "RANG " & (INT(trophaeen / 25) + 1) & " · 🏆 " & trophaeen, 9.5, 8.3

  ' Mitte oben: EXPERIENCE
  COLOR "#09142b" : RECT 37.4, 34.4, 29.2, 17.2
  COLOR "#0e317a" : RECT 38.0, 35.0, 28.0, 16.0
  COLOR "#1565d8" : RECT 38.0, 45.6, 28.0, 5.4
  COLOR "#ffffff" : TEXT "EXPERIENCE", 43.5, 48.3
  COLOR "#38bdf8" : TEXT "⭐ LVL " & xpLevel & "  (+" & lastDeltaXP & " XP)", 41.0, 42.0
  COLOR "#09142b" : RECT 40.0, 37.0, 24.0, 3.2
  COLOR "#38bdf8" : RECT 40.4, 37.4, 23.2 * (xpPoints / 100), 2.4

  ' Mitte unten: BELOHNUNG
  COLOR "#09142b" : RECT 37.4, 14.4, 29.2, 17.6
  COLOR "#0e317a" : RECT 38.0, 15.0, 28.0, 16.4
  COLOR "#1565d8" : RECT 38.0, 26.0, 28.0, 5.4
  COLOR "#ffffff" : TEXT "BELOHNUNG", 44.0, 28.7
  COLOR "#fde047" : TEXT "+" & lastDeltaC & " 🪙  Münzen", 42.5, 22.0
  COLOR "#93c5fd" : TEXT "Gesamt: " & muenzen & " 🪙", 42.5, 17.6

  ' Rechts: MATCH STATS
  COLOR "#09142b" : RECT 68.4, 14.4, 28.2, 37.2
  COLOR "#0e317a" : RECT 69.0, 15.0, 27.0, 36.0
  COLOR "#1565d8" : RECT 69.0, 45.6, 27.0, 5.4
  COLOR "#ffffff" : TEXT "📊 STATS", 76.5, 48.3
  COLOR "#93c5fd" : TEXT "SCHADEN: " & statDmgDealt, 71.2, 40.5
  COLOR "#4ade80" : TEXT "HEILUNG: " & statHealed, 71.2, 34.5
  COLOR "#f87171" : TEXT "ERLITTEN: " & statDmgTaken, 71.2, 28.5
  COLOR "#fde047" : TEXT "KILLS: " & statKills, 71.2, 22.5
  COLOR "#cbd5e1" : TEXT endText, 70.5, 17.0

  CALL DrawBtn(38, 3.0, 28, 8.8, "#facc15", "#fde047", "#09142b", "▶ NOCHMAL", 6.2)
  CALL DrawBtn(69, 3.0, 27, 8.8, "#2563eb", "#3b82f6", "#fff", "🏠 MENÜ", 6.5)

  IF shopMsgTick > 0 THEN
    COLOR "#09142b" : RECT 37.4, 52.0, 59.2, 4.0
    COLOR "#fde047" : TEXT shopMsg, 41.0, 54.0
  END IF
END SUB

' ============================================================
' INTERAKTIVER MAP-EDITOR (9 WERKZEUGE INKL. SPRUNGPAD & TELEPORTER)
' ============================================================
SUB UpdateMapEditor()
  IF clickOnce = 1 THEN
    IF HitRect(MOUSEX, MOUSEY, 1.5, 55.2, 13.5, 5.6) = 1 THEN
      CALL BackupMap()
      screen = 2
      SFX "click"
      EXIT SUB
    END IF
    IF HitRect(MOUSEX, MOUSEY, 16.0, 55.2, 16.5, 5.6) = 1 THEN
      IF mapTheme = "bazaar" THEN
        mapTheme = "night"
      ELSEIF mapTheme = "night" THEN
        mapTheme = "canyon"
      ELSEIF mapTheme = "canyon" THEN
        mapTheme = "ice"
      ELSE
        mapTheme = "bazaar"
      END IF
      SFX "click"
      EXIT SUB
    END IF
    IF HitRect(MOUSEX, MOUSEY, 33.5, 55.2, 14.5, 5.6) = 1 THEN
      edSym = IIF(edSym = 1, 0, 1)
      SFX "click"
      EXIT SUB
    END IF
    IF HitRect(MOUSEX, MOUSEY, 49.0, 55.2, 11.5, 5.6) = 1 THEN
      DIM rClr AS INTEGER
      FOR rClr = 1 TO MAP_H
        CALL SetMapRow(rClr, "....................")
      NEXT rClr
      CALL BackupMap()
      mapName = "Eigene Arena"
      CALL SucheBrunnen()
      SFX "click"
      EXIT SUB
    END IF
    IF HitRect(MOUSEX, MOUSEY, 61.5, 55.2, 8.5, 5.6) = 1 THEN
      CALL BackupMap()
      SAVEFILE "kiki-map-" & mapTheme & ".txt", ExportMapText()
      shopMsg = "💾 Map gespeichert!" : shopMsgTick = 80 : SFX "pickup"
      EXIT SUB
    END IF
    IF HitRect(MOUSEX, MOUSEY, 71.0, 55.2, 8.5, 5.6) = 1 THEN
      rawMap = ""
      LOADFILE rawMap
      IF LEN(rawMap) > 0 THEN CALL ImportMapText(rawMap)
      EXIT SUB
    END IF
    IF HitRect(MOUSEX, MOUSEY, 80.5, 55.2, 18.0, 5.6) = 1 THEN
      CALL BackupMap()
      CALL SucheBrunnen()
      CALL StarteMatch()
      EXIT SUB
    END IF

    ' 9 Werkzeuge unten (je 10.6 Breite)
    IF HitRect(MOUSEX, MOUSEY, 1.2, 1.2, 10.2, 5.8) = 1 THEN edBrush = "." : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 12.1, 1.2, 10.2, 5.8) = 1 THEN edBrush = "W" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 23.0, 1.2, 10.2, 5.8) = 1 THEN edBrush = "B" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 33.9, 1.2, 10.2, 5.8) = 1 THEN edBrush = "K" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 44.8, 1.2, 10.2, 5.8) = 1 THEN edBrush = "~" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 55.7, 1.2, 10.2, 5.8) = 1 THEN edBrush = "G" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 66.6, 1.2, 10.2, 5.8) = 1 THEN edBrush = "S" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 77.5, 1.2, 10.2, 5.8) = 1 THEN edBrush = "J" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 88.4, 1.2, 10.4, 5.8) = 1 THEN edBrush = "T" : SFX "click"
  END IF

  IF MOUSEBTN = 1 THEN
    IF HitRect(MOUSEX, MOUSEY, 5.0, 8.5, 90.0, 45.0) = 1 THEN
      DIM ec AS INTEGER, er AS INTEGER, eIdx AS INTEGER, sIdx AS INTEGER
      ec = MAX(1, MIN(MAP_W, INT((MOUSEX - 5.0) / 4.5) + 1))
      er = MAX(1, MIN(MAP_H, MAP_H - INT((MOUSEY - 8.5) / 3.75)))
      eIdx = (er - 1) * MAP_W + ec
      mapT(eIdx) = edBrush : origMapT(eIdx) = edBrush
      crateHP(eIdx) = IIF(edBrush = "K", 48, 0)
      IF edSym = 1 THEN
        sIdx = (MAP_H - er) * MAP_W + (MAP_W - ec + 1)
        mapT(sIdx) = edBrush : origMapT(sIdx) = edBrush
        crateHP(sIdx) = IIF(edBrush = "K", 48, 0)
      END IF
      mapName = "Eigene Arena"
    END IF
  END IF
  IF KEYDOWN("m") THEN
    CALL BackupMap()
    screen = 2
  END IF
END SUB

SUB MaleMapEditor()
  CLS
  CALL MaleBrawlBg()

  CALL DrawBtn(1.5, 55.2, 13.5, 5.6, "#334155", "#475569", "#fff", "◀ MENÜ", 1.8)
  CALL DrawBtn(16.0, 55.2, 16.5, 5.6, "#0284c7", "#38bdf8", "#fff", "🎨 " & UCASE(mapTheme), 2.0)
  CALL DrawBtn(33.5, 55.2, 14.5, 5.6, IIF(edSym = 1, "#16a34a", "#475569"), "#22c55e", "#fff", IIF(edSym = 1, "⚖ SYM: AN", "⚖ SYM: AUS"), 1.5)
  CALL DrawBtn(49.0, 55.2, 11.5, 5.6, "#dc2626", "#ef4444", "#fff", "🧹 LEER", 1.5)
  CALL DrawBtn(61.5, 55.2, 8.5, 5.6, "#0d9488", "#2dd4bf", "#fff", "💾", 2.8)
  CALL DrawBtn(71.0, 55.2, 8.5, 5.6, "#6366f1", "#818cf8", "#fff", "📂", 2.8)
  CALL DrawBtn(80.5, 55.2, 18.0, 5.6, "#facc15", "#fde047", "#09142b", "▶ TESTEN", 3.5)

  COLOR "#09142b" : RECT 4.4, 8.0, 91.2, 46.0
  DIM r AS INTEGER, c AS INTEGER, tx AS DOUBLE, ty AS DOUBLE, ch AS STRING
  DIM floorA AS STRING, floorB AS STRING
  floorA = IIF(mapTheme = "night", "#2a2048", IIF(mapTheme = "ice", "#cbd5e1", IIF(mapTheme = "canyon", "#e29d63", "#f0a968")))
  floorB = IIF(mapTheme = "night", "#322756", IIF(mapTheme = "ice", "#dbeafe", IIF(mapTheme = "canyon", "#d99054", "#e99e5b")))

  FOR r = 1 TO MAP_H
    FOR c = 1 TO MAP_W
      tx = 5.0 + (c - 1) * 4.5
      ty = 8.5 + (MAP_H - r) * 3.75
      ch = GetTile(c, r)
      COLOR IIF((r + c) MOD 2 = 0, floorA, floorB)
      RECT tx, ty, 4.5, 3.75
      IF ch = "W" THEN
        COLOR IIF(mapTheme = "night", "#6d5ca8", IIF(mapTheme = "ice", "#38bdf8", IIF(mapTheme = "canyon", "#b45309", "#0d9488")))
        RECT tx + 0.25, ty + 0.25, 4.0, 3.25
      ELSEIF ch = "B" THEN
        COLOR IIF(mapTheme = "night", "#0284c7", IIF(mapTheme = "canyon", "#16a34a", "#ec4899"))
        RECT tx + 0.3, ty + 0.3, 3.9, 3.15
      ELSEIF ch = "K" THEN
        COLOR "#d97706" : RECT tx + 0.4, ty + 0.4, 3.7, 2.95
        COLOR "#fde047" : RECT tx + 1.2, ty + 1.0, 2.1, 1.75
      ELSEIF ch = "~" THEN
        COLOR "#0ea5e9" : RECT tx + 0.2, ty + 0.2, 4.1, 3.35
      ELSEIF ch = "G" THEN
        COLOR "#9333ea" : ELLIPSE tx + 2.25, ty + 1.88, 1.6, 1.4
      ELSEIF ch = "S" THEN
        COLOR "#22c55e" : RECT tx + 0.25, ty + 0.25, 4.0, 3.25
      ELSEIF ch = "J" THEN
        COLOR "#facc15" : RECT tx + 0.35, ty + 0.35, 3.8, 3.05
        COLOR "#ea580c" : ELLIPSE tx + 2.25, ty + 1.88, 1.1, 0.9
      ELSEIF ch = "T" THEN
        COLOR "#06b6d4" : ELLIPSE tx + 2.25, ty + 1.88, 1.7, 1.45
        COLOR "#a855f7" : ELLIPSE tx + 2.25, ty + 1.88, 0.9, 0.8
      END IF
    NEXT c
  NEXT r

  IF HitRect(MOUSEX, MOUSEY, 5.0, 8.5, 90.0, 45.0) = 1 THEN
    DIM hc AS INTEGER, hr AS INTEGER
    hc = MAX(1, MIN(MAP_W, INT((MOUSEX - 5.0) / 4.5) + 1))
    hr = MAX(1, MIN(MAP_H, MAP_H - INT((MOUSEY - 8.5) / 3.75)))
    NOFILL
  PENWIDTH 2
  COLOR "#fde047"
    RECT 5.0 + (hc - 1) * 4.5, 8.5 + (MAP_H - hr) * 3.75, 4.5, 3.75
    FILL
  END IF

  COLOR "#09142b" : RECT 0, 0, 100, 8.0
  CALL DrawBtn(1.2, 1.2, 10.2, 5.8, IIF(edBrush = ".", "#facc15", "#1e3a8a"), "#3b82f6", IIF(edBrush = ".", "#09142b", "#fff"), "⬜ LEER", 0.8)
  CALL DrawBtn(12.1, 1.2, 10.2, 5.8, IIF(edBrush = "W", "#facc15", "#0d9488"), "#14b8a6", IIF(edBrush = "W", "#09142b", "#fff"), "🧱 WAND", 0.8)
  CALL DrawBtn(23.0, 1.2, 10.2, 5.8, IIF(edBrush = "B", "#facc15", "#db2777"), "#ec4899", IIF(edBrush = "B", "#09142b", "#fff"), "🌿 BUSCH", 0.6)
  CALL DrawBtn(33.9, 1.2, 10.2, 5.8, IIF(edBrush = "K", "#facc15", "#b45309"), "#d97706", IIF(edBrush = "K", "#09142b", "#fff"), "📦 KISTE", 0.6)
  CALL DrawBtn(44.8, 1.2, 10.2, 5.8, IIF(edBrush = "~", "#facc15", "#0284c7"), "#38bdf8", IIF(edBrush = "~", "#09142b", "#fff"), "💧 SEE", 1.2)
  CALL DrawBtn(55.7, 1.2, 10.2, 5.8, IIF(edBrush = "G", "#facc15", "#7e22ce"), "#a855f7", IIF(edBrush = "G", "#09142b", "#fff"), "💎 GEM", 1.2)
  CALL DrawBtn(66.6, 1.2, 10.2, 5.8, IIF(edBrush = "S", "#facc15", "#16a34a"), "#22c55e", IIF(edBrush = "S", "#09142b", "#fff"), "⚡ SPEED", 0.6)
  CALL DrawBtn(77.5, 1.2, 10.2, 5.8, IIF(edBrush = "J", "#facc15", "#ea580c"), "#fb923c", IIF(edBrush = "J", "#09142b", "#fff"), "🦘 PAD", 1.2)
  CALL DrawBtn(88.4, 1.2, 10.4, 5.8, IIF(edBrush = "T", "#facc15", "#0891b2"), "#22d3ee", IIF(edBrush = "T", "#09142b", "#fff"), "🌀 PORT", 0.8)

  IF shopMsgTick > 0 THEN
    COLOR "#09142b" : RECT 28, 48.0, 44, 4.6
    COLOR "#fde047" : TEXT shopMsg, 32, 50.3
  END IF
END SUB

' ============================================================
' GAMEPLAY + KOLLISION + TELEPORTER + SPRUNGPAD + KAMERA
' ============================================================
FUNCTION WorldTile(px, py)
  DIM col AS INTEGER, row AS INTEGER
  col = INT(px / TILE) + 1
  row = MAP_H - INT(py / TILE)
  WorldTile = GetTile(col, row)
END FUNCTION

FUNCTION BlockiertGehen(px, py)
  DIM t1 AS STRING, t2 AS STRING, t3 AS STRING, t4 AS STRING
  t1 = WorldTile(px - 1.4, py - 1.4)
  t2 = WorldTile(px + 1.4, py - 1.4)
  t3 = WorldTile(px - 1.4, py + 1.2)
  t4 = WorldTile(px + 1.4, py + 1.2)
  IF t1 = "W" OR t1 = "K" OR t1 = "~" OR t2 = "W" OR t2 = "K" OR t2 = "~" OR t3 = "W" OR t3 = "K" OR t3 = "~" OR t4 = "W" OR t4 = "K" OR t4 = "~" THEN
    BlockiertGehen = 1
  ELSE
    BlockiertGehen = 0
  END IF
END FUNCTION

FUNCTION ImBusch(px, py)
  IF WorldTile(px, py) = "B" THEN
    ImBusch = 1
  ELSE
    ImBusch = 0
  END IF
END FUNCTION

SUB AddDmg(dx, dy, txt, col)
  DIM di AS INTEGER
  FOR di = 1 TO 12
    IF dOn(di) = 0 THEN
      dOn(di) = 1 : dX(di) = dx : dY(di) = dy : dLife(di) = 18 : dTxt(di) = txt : dCol(di) = col
      EXIT SUB
    END IF
  NEXT di
END SUB

SUB UpdateKameraTaste()
  DIM vNow AS INTEGER
  vNow = IIF(KEYDOWN("v"), 1, 0)
  IF vNow = 1 AND lastVKey = 0 THEN
    camZoom = IIF(camZoom = 1, 0, 1)
    killMsg = IIF(camZoom = 1, "🎥 Brawl-Kamera: ZOOM", "🗺 Brawl-Kamera: GESAMT")
    killTick = 50
    SFX "click"
  END IF
  lastVKey = vNow
END SUB

SUB NutzeTeleporterSpieler()
  DIM r AS INTEGER, c AS INTEGER, tx AS DOUBLE, ty AS DOUBLE, d AS DOUBLE
  FOR r = 1 TO MAP_H
    FOR c = 1 TO MAP_W
      IF GetTile(c, r) = "T" THEN
        tx = (c - 0.5) * TILE
        ty = (MAP_H - r + 0.5) * TILE
        d = SQR((tx - pX) ^ 2 + (ty - pY) ^ 2)
        IF d > 8 THEN
          CALL AddFx(pX, pY, "#22d3ee")
          pX = tx : pY = ty : pTeleCD = 55
          CALL AddFx(pX, pY, "#a855f7")
          SFX "powerup"
          EXIT SUB
        END IF
      END IF
    NEXT c
  NEXT r
END SUB

SUB AktiviereGadget()
  IF pGadget <= 0 OR pGadgetCD > 0 THEN
    EXIT SUB
  END IF
  pGadget = pGadget - 1
  pGadgetCD = 60
  DIM gType AS INTEGER
  gType = brGadget(aktivBrawler)
  IF gType = 1 THEN
    ' Turbo-Dash in Laufrichtung!
    DIM stepI AS INTEGER, nx AS DOUBLE, ny AS DOUBLE
    FOR stepI = 1 TO 5
      nx = MAX(3, MIN(97, pX + moveDirX * 2.1))
      ny = MAX(3, MIN(57, pY + moveDirY * 2.1))
      IF BlockiertGehen(nx, pY) = 0 THEN pX = nx
      IF BlockiertGehen(pX, ny) = 0 THEN pY = ny
    NEXT stepI
    CALL AddFx(pX, pY, "#38bdf8")
    CALL AddDmg(pX, pY + 4, "⚡ DASH!", "#38bdf8")
    SFX "powerup"
  ELSEIF gType = 2 THEN
    ' Heil-Schild (+40 HP!)
    DIM healAmt AS INTEGER
    healAmt = MIN(40, pMaxHP - pHP)
    pHP = MIN(pMaxHP, pHP + 40)
    statHealed = statHealed + MAX(0, healAmt)
    CALL AddFx(pX, pY, "#4ade80")
    CALL AddDmg(pX, pY + 4, "+40 HP 💚", "#4ade80")
    SFX "pickup"
  ELSE
    ' Nova-Stoß (28 Flächenschaden + Rückstoß!)
    CALL AddFx(pX, pY, "#f97316")
    CALL AddDmg(pX, pY + 4, "💥 NOVA!", "#fb923c")
    DIM bi AS INTEGER, d AS DOUBLE
    FOR bi = 1 TO MAX_BOTS
      IF bAlive(bi) = 1 AND bResp(bi) = 0 AND bTeam(bi) <> 1 THEN
        d = SQR((bX(bi) - pX) ^ 2 + (bY(bi) - pY) ^ 2)
        IF d < 18 THEN
          bHP(bi) = bHP(bi) - 28 : statDmgDealt = statDmgDealt + 28 : bHit(bi) = 8
          CALL AddDmg(bX(bi), bY(bi) + 4, "-28", "#fb923c")
          IF bHP(bi) <= 0 THEN CALL BotBesiegt(bi, 1)
        END IF
      END IF
    NEXT bi
    SFX "explosion"
  END IF
END SUB

SUB UpdateSpieler()
  IF pResp > 0 THEN
    pResp = pResp - 1
    IF pResp = 0 THEN
      pX = 50 : pY = 5.5 : pHP = pMaxHP : pAmmo = 3 : pJump = 0
    END IF
    EXIT SUB
  END IF

  IF pHit > 0 THEN pHit = pHit - 1
  IF pCD > 0 THEN pCD = pCD - 1
  IF pGadgetCD > 0 THEN pGadgetCD = pGadgetCD - 1
  IF pTeleCD > 0 THEN pTeleCD = pTeleCD - 1
  IF pPinTick > 0 THEN pPinTick = pPinTick - 1
  IF pAmmo < 3 THEN pAmmo = MIN(3, pAmmo + 0.045)

  ' Emote-Pins [1], [2], [3]
  IF KEYDOWN("1") THEN
    pPin = "😀" : pPinTick = 75
  ELSEIF KEYDOWN("2") THEN
    pPin = "😎" : pPinTick = 75
  ELSEIF KEYDOWN("3") THEN
    pPin = "🔥" : pPinTick = 75
  END IF

  ' Gadget [G]
  DIM gNow AS INTEGER
  gNow = IIF(KEYDOWN("g"), 1, 0)
  IF gNow = 1 AND lastGKey = 0 THEN CALL AktiviereGadget()
  lastGKey = gNow

  ' Sprungpad-Flug (fliegt über Mauern & Wasser hinweg!)
  IF pJump > 0 THEN
    pJump = pJump - 1
    pX = MAX(3.5, MIN(96.5, pX + pJumpVX))
    pY = MAX(3.5, MIN(56.5, pY + pJumpVY))
    IF pJump = 0 THEN
      CALL AddFx(pX, pY, "#facc15")
      SFX "hit"
    END IF
    EXIT SUB
  END IF

  DIM tempo AS DOUBLE, dx AS DOUBLE, dy AS DOUBLE, vecLen AS DOUBLE, nx AS DOUBLE, ny AS DOUBLE
  tempo = brSpd(aktivBrawler) + upSpd * 0.12
  IF WorldTile(pX, pY) = "S" THEN tempo = tempo * 1.38
  dx = 0 : dy = 0
  IF KEYDOWN("left") THEN dx = dx - 1
  IF KEYDOWN("right") THEN dx = dx + 1
  IF KEYDOWN("up") THEN dy = dy + 1
  IF KEYDOWN("down") THEN dy = dy - 1

  pMoving = 0
  IF dx <> 0 OR dy <> 0 THEN
    pMoving = 1
    vecLen = SQR(dx * dx + dy * dy)
    moveDirX = dx / vecLen
    moveDirY = dy / vecLen
    nx = MAX(2.8, MIN(97.2, pX + moveDirX * tempo))
    ny = MAX(2.8, MIN(56.5, pY + moveDirY * tempo))
    IF BlockiertGehen(nx, pY) = 0 THEN pX = nx
    IF BlockiertGehen(pX, ny) = 0 THEN pY = ny
    IF dx < 0 THEN pDir = -1
    IF dx > 0 THEN pDir = 1
    pHealTick = 0
  ELSE
    pHealTick = pHealTick + 1
    IF pHealTick > 55 AND pHP < pMaxHP THEN
      IF ImBusch(pX, pY) = 1 THEN
        pHP = MIN(pMaxHP, pHP + 2)
        statHealed = statHealed + 2
      ELSEIF pHealTick MOD 2 = 0 THEN
        pHP = MIN(pMaxHP, pHP + 1)
        statHealed = statHealed + 1
      END IF
    END IF
  END IF

  ' Sprungpad (J) & Teleporter (T) prüfen
  IF WorldTile(pX, pY) = "J" THEN
    DIM jdx AS DOUBLE, jdy AS DOUBLE, jd AS DOUBLE
    jdx = wellX - pX : jdy = wellY - pY
    jd = MAX(1, SQR(jdx * jdx + jdy * jdy))
    pJump = 15 : pJumpVX = (jdx / jd) * 1.65 : pJumpVY = (jdy / jd) * 1.65
    CALL AddFx(pX, pY, "#facc15")
    SFX "powerup"
    EXIT SUB
  END IF
  IF WorldTile(pX, pY) = "T" AND pTeleCD = 0 THEN
    CALL NutzeTeleporterSpieler()
  END IF

  ' 360° Maus-Zielen oder Auto-Aim
  IF ABS(MOUSEX - lastAimMX) > 0.3 OR ABS(MOUSEY - lastAimMY) > 0.3 OR MOUSEBTN = 1 THEN
    useMouseAim = 1
    lastAimMX = MOUSEX : lastAimMY = MOUSEY
  END IF
  IF useMouseAim = 1 THEN
    aimX = MOUSEX - pX : aimY = MOUSEY - pY
  ELSE
    aimX = moveDirX : aimY = moveDirY
    DIM bestBi AS INTEGER, bestDist AS DOUBLE, biA AS INTEGER, dA AS DOUBLE, botVis AS INTEGER
    bestBi = 0 : bestDist = 48
    FOR biA = 1 TO MAX_BOTS
      IF bAlive(biA) = 1 AND bResp(biA) = 0 AND bTeam(biA) <> 1 THEN
        dA = SQR((bX(biA) - pX) ^ 2 + (bY(biA) - pY) ^ 2)
        botVis = IIF(ImBusch(bX(biA), bY(biA)) = 0 OR dA < 14 OR bRev(biA) > 0, 1, 0)
        IF botVis = 1 AND dA < bestDist THEN
          bestDist = dA : bestBi = biA
        END IF
      END IF
    NEXT biA
    IF bestBi > 0 THEN
      aimX = bX(bestBi) - pX : aimY = bY(bestBi) - pY
    END IF
  END IF
  IF aimX < -0.5 THEN pDir = -1
  IF aimX > 0.5 THEN pDir = 1

  ' Brawl Ball: Ball schießen wenn man ihn hält!
  DIM fireNow AS INTEGER
  fireNow = 0
  IF MOUSEBTN = 1 THEN fireNow = 1
  IF KEYDOWN("space") AND pSuper < 100 THEN fireNow = 1
  IF spielModus = 3 AND ballHold = -1 AND (fireNow = 1 OR (KEYDOWN("space") AND pSuper >= 100)) THEN
    DIM bLen AS DOUBLE, kickSpd AS DOUBLE
    bLen = MAX(0.1, SQR(aimX * aimX + aimY * aimY))
    kickSpd = IIF(KEYDOWN("space") AND pSuper >= 100, 3.6, 2.5)
    IF KEYDOWN("space") AND pSuper >= 100 THEN pSuper = 0
    ballHold = 0 : ballCD = 12
    ballVX = (aimX / bLen) * kickSpd : ballVY = (aimY / bLen) * kickSpd
    SFX "laser"
    EXIT SUB
  END IF

  DIM pDmgNow AS INTEGER, hasSplash AS INTEGER, pStyle AS INTEGER, pBounce AS INTEGER
  pDmgNow = brDmg(aktivBrawler) + upDmg * 5 + pPow * 5
  pStyle = brStyle(aktivBrawler)
  hasSplash = IIF(pStyle = 3, 1, 0)
  pBounce = IIF(pStyle = 6, 2, 0)

  IF fireNow = 1 AND pCD = 0 AND pAmmo >= 1 THEN
    IF pStyle = 2 THEN
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow, -14, 0, 0)
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow, 0, 0, 0)
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow, 14, 0, 0)
    ELSEIF pStyle = 4 THEN
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow, -22, 0, 0)
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow + 4, 0, 0, 0)
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow, 22, 0, 0)
    ELSEIF pStyle = 5 THEN
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow, -4, 0, 0)
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow, 4, 0, 0)
    ELSEIF aktivBrawler = 5 THEN
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow, -10, 1, 0)
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow, 10, 1, 0)
    ELSE
      CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 0, pDmgNow, 0, hasSplash, pBounce)
    END IF
    pAmmo = pAmmo - 1
    pCD = IIF(pStyle = 2 OR pStyle = 4, 7, 5)
    pHealTick = 0
    SFX "laser"
  END IF

  IF KEYDOWN("space") AND pSuper >= 100 THEN
    DIM k AS INTEGER
    IF aktivBrawler = 2 OR aktivBrawler = 9 OR aktivBrawler = 11 THEN
      FOR k = 0 TO 7
        CALL FeuerRichtung(1, 1, pX, pY, COS(k * 45), SIN(k * 45), 1, pDmgNow + 10, 0, 0, 0)
      NEXT k
    ELSEIF aktivBrawler = 4 OR aktivBrawler = 10 THEN
      FOR k = -1 TO 1
        CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 1, pDmgNow + 12, k * 14, 0, 4)
      NEXT k
    ELSEIF aktivBrawler = 7 THEN
      FOR k = -3 TO 3
        CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 1, pDmgNow + 4, k * 9, 0, 0)
      NEXT k
    ELSEIF aktivBrawler = 8 THEN
      FOR k = -2 TO 3
        CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 1, pDmgNow + 6, (k - 0.5) * 6, 0, 0)
      NEXT k
    ELSE
      FOR k = -2 TO 2
        CALL FeuerRichtung(1, 1, pX, pY, aimX, aimY, 1, pDmgNow + IIF(hasSplash = 1, 12, 8), k * 13, hasSplash, 0)
      NEXT k
    END IF
    pSuper = 0 : pHealTick = 0
    CALL AddFx(pX, pY, "#ffcf40")
    SFX "powerup"
  END IF
END SUB

' ============================================================
' 3v3 TEAM-KI & 6er-SHOWDOWN BOT-KI (MODUS-SPEZIFISCH + RÜCKZUG!)
' ============================================================
SUB UpdateBots()
  DIM bi AS INTEGER, tx AS DOUBLE, ty AS DOUBLE, bestD AS DOUBLE, gi AS INTEGER
  DIM d AS DOUBLE, nx AS DOUBLE, ny AS DOUBLE, tX2 AS DOUBLE, tY2 AS DOUBLE
  DIM foundGoal AS INTEGER, dxB AS DOUBLE, dyB AS DOUBLE, altY AS DOUBLE, altX AS DOUBLE
  DIM aimTX AS DOUBLE, aimTY AS DOUBLE, aimBest AS DOUBLE, oi AS INTEGER, isEnemy AS INTEGER
  DIM bSpd AS DOUBLE
  FOR bi = 1 TO MAX_BOTS
    IF bAlive(bi) = 1 THEN
      IF bResp(bi) > 0 THEN
        bResp(bi) = bResp(bi) - 1
        IF bResp(bi) = 0 THEN
          IF bTeam(bi) = 1 THEN
            bX(bi) = IIF(bi = 1, 26, 74) : bY(bi) = 7.5
          ELSE
            bX(bi) = IIF(bi = 3, 20, IIF(bi = 4, 50, 80)) : bY(bi) = 52.5
          END IF
          bHP(bi) = bMaxHP(bi)
        END IF
      ELSE
        IF bHit(bi) > 0 THEN bHit(bi) = bHit(bi) - 1
        IF bCD(bi) > 0 THEN bCD(bi) = bCD(bi) - 1
        IF bRev(bi) > 0 THEN bRev(bi) = bRev(bi) - 1
        IF bPinTick(bi) > 0 THEN bPinTick(bi) = bPinTick(bi) - 1

        ' Nächsten Feind suchen (für 3v3 Team vs Gegner ODER Showdown Jeder gegen Jeden!)
        aimBest = 999 : aimTX = pX : aimTY = pY
        IF bTeam(bi) <> 1 AND pResp = 0 THEN
          d = SQR((pX - bX(bi)) ^ 2 + (pY - bY(bi)) ^ 2)
          IF ImBusch(pX, pY) = 0 OR d < 13 THEN
            aimBest = d : aimTX = pX : aimTY = pY
          END IF
        END IF
        FOR oi = 1 TO MAX_BOTS
          IF oi <> bi AND bAlive(oi) = 1 AND bResp(oi) = 0 THEN
            isEnemy = IIF(spielModus = 2 OR bTeam(oi) <> bTeam(bi), 1, 0)
            IF isEnemy = 1 THEN
              d = SQR((bX(oi) - bX(bi)) ^ 2 + (bY(oi) - bY(bi)) ^ 2)
              IF d < aimBest THEN
                aimBest = d : aimTX = bX(oi) : aimTY = bY(oi)
              END IF
            END IF
          END IF
        NEXT oi

        ' Bewegungsziel je nach Modus + Rückzug bei <28% HP!
        foundGoal = 0 : tx = aimTX : ty = aimTY
        IF bHP(bi) < bMaxHP(bi) * 0.28 AND spielModus <> 2 THEN
          tx = IIF(bTeam(bi) = 1, 30 + bi * 15, 20 + bi * 12)
          ty = IIF(bTeam(bi) = 1, 8, 52)
          foundGoal = 1
        ELSEIF spielModus = 1 THEN
          bestD = 999
          FOR gi = 1 TO MAX_JUWELEN
            IF gOn(gi) = 1 THEN
              d = SQR((gX(gi) - bX(bi)) ^ 2 + (gY(gi) - bY(bi)) ^ 2)
              IF d < bestD THEN
                bestD = d : tx = gX(gi) : ty = gY(gi) : foundGoal = 1
              END IF
            END IF
          NEXT gi
          IF bG(bi) >= 4 THEN
            tx = IIF(bTeam(bi) = 1, 50, 50) + SIN(tick * 0.05 + bi) * 14
            ty = IIF(bTeam(bi) = 1, 10, 50)
            foundGoal = 1
          END IF
        ELSEIF spielModus = 3 THEN
          ' Brawl Ball: Ball jagen, und mit Ball Richtung gegnerisches Tor laufen & schießen!
          IF ballHold = bi THEN
            tx = 50 : ty = IIF(bTeam(bi) = 1, 56, 4)
            foundGoal = 1
            IF (bTeam(bi) = 1 AND bY(bi) > 38) OR (bTeam(bi) = 2 AND bY(bi) < 22) THEN
              ballHold = 0 : ballCD = 14
              DIM gDx AS DOUBLE, gDy AS DOUBLE, gL AS DOUBLE
              gDx = 50 - bX(bi) : gDy = IIF(bTeam(bi) = 1, 58, 2) - bY(bi)
              gL = MAX(0.1, SQR(gDx * gDx + gDy * gDy))
              ballVX = (gDx / gL) * 2.5 : ballVY = (gDy / gL) * 2.5
              SFX "laser"
            END IF
          ELSE
            tx = ballX : ty = ballY : foundGoal = 1
          END IF
        ELSEIF spielModus = 4 THEN
          ' Hot Zone: in die Zone bewegen & verteidigen!
          tx = wellX + SIN(tick * 0.04 + bi * 1.9) * 7
          ty = wellY + COS(tick * 0.04 + bi * 1.9) * 6
          foundGoal = 1
        ELSEIF spielModus = 5 THEN
          ' Heist: gegnerischen Tresor angreifen!
          tx = 50 + SIN(tick * 0.04 + bi * 2.1) * 14
          ty = IIF(bTeam(bi) = 1, 44, 16)
          foundGoal = 1
        ELSE
          ' Showdown: Power-Cubes sammeln oder Gegner jagen!
          bestD = 32
          FOR gi = 1 TO MAX_JUWELEN
            IF gOn(gi) = 1 THEN
              d = SQR((gX(gi) - bX(bi)) ^ 2 + (gY(gi) - bY(bi)) ^ 2)
              IF d < bestD THEN
                bestD = d : tx = gX(gi) : ty = gY(gi) : foundGoal = 1
              END IF
            END IF
          NEXT gi
        END IF

        IF foundGoal = 0 THEN
          tx = aimTX + SIN(tick * 0.055 + bi * 2.1) * 16
          ty = aimTY + COS(tick * 0.045 + bi * 2.1) * 13
        END IF

        tx = MAX(6 + sturm, MIN(94 - sturm, tx))
        ty = MAX(6 + sturm * 0.55, MIN(54 - sturm * 0.55, ty))

        bSpd = BOT_TEMPO * IIF(WorldTile(bX(bi), bY(bi)) = "S", 1.35, 1.0)
        dxB = tx - bX(bi) : dyB = ty - bY(bi)
        d = SQR(dxB * dxB + dyB * dyB)
        bMove(bi) = 0
        IF d > 1.5 THEN
          bMove(bi) = 1
          nx = MAX(3.5 + sturm * 0.6, MIN(96.5 - sturm * 0.6, bX(bi) + (dxB / d) * bSpd))
          ny = MAX(3.5 + sturm * 0.4, MIN(55.5 - sturm * 0.4, bY(bi) + (dyB / d) * bSpd))
          IF BlockiertGehen(nx, bY(bi)) = 0 THEN
            bX(bi) = nx
          ELSE
            altY = bY(bi) + IIF(dyB >= 0, bSpd, -bSpd)
            IF BlockiertGehen(bX(bi), altY) = 0 THEN
              bY(bi) = MAX(3.5, MIN(55.5, altY))
            ELSEIF BlockiertGehen(bX(bi), bY(bi) - IIF(dyB >= 0, bSpd, -bSpd)) = 0 THEN
              bY(bi) = MAX(3.5, MIN(55.5, bY(bi) - IIF(dyB >= 0, bSpd, -bSpd)))
            END IF
          END IF
          IF BlockiertGehen(bX(bi), ny) = 0 THEN
            bY(bi) = ny
          ELSE
            altX = bX(bi) + IIF(dxB >= 0, bSpd, -bSpd)
            IF BlockiertGehen(altX, bY(bi)) = 0 THEN
              bX(bi) = MAX(3.5, MIN(96.5, altX))
            ELSEIF BlockiertGehen(bX(bi) - IIF(dxB >= 0, bSpd, -bSpd), bY(bi)) = 0 THEN
              bX(bi) = MAX(3.5, MIN(96.5, bX(bi) - IIF(dxB >= 0, bSpd, -bSpd)))
            END IF
          END IF
          IF tx < bX(bi) - 0.5 THEN bDir(bi) = -1
          IF tx > bX(bi) + 0.5 THEN bDir(bi) = 1
        END IF

        ' Schießen auf Feind ODER im Heist auf gegnerischen Tresor!
        IF bCD(bi) = 0 THEN
          IF spielModus = 5 THEN
            tX2 = 50 : tY2 = IIF(bTeam(bi) = 1, 52.5, 7.5)
            IF SQR((tX2 - bX(bi)) ^ 2 + (tY2 - bY(bi)) ^ 2) < 28 THEN
              CALL FeuerRichtung(2, bTeam(bi), bX(bi), bY(bi), tX2 - bX(bi), tY2 - bY(bi), 0, 14, 0, 0, 0)
              bCD(bi) = 42 : bRev(bi) = 25
            END IF
          END IF
          IF bCD(bi) = 0 AND aimBest < 40 THEN
            CALL FeuerRichtung(2, bTeam(bi), bX(bi), bY(bi), aimTX - bX(bi) + (RND - 0.5) * 5, aimTY - bY(bi) + (RND - 0.5) * 5, 0, 14 + bPow(bi) * 3, 0, 0, 0)
            bRev(bi) = 25
            bCD(bi) = 40 + INT(RND * 22)
          END IF
        END IF
      END IF
    END IF
  NEXT bi
END SUB

SUB FeuerRichtung(owner, teamId, sx, sy, dx, dy, istSuper, dmg, rotDeg, splash, bounce)
  DIM si AS INTEGER, rx AS DOUBLE, ry AS DOUBLE, d AS DOUBLE, spd AS DOUBLE
  rx = dx * COS(rotDeg) - dy * SIN(rotDeg)
  ry = dx * SIN(rotDeg) + dy * COS(rotDeg)
  d = SQR(rx * rx + ry * ry)
  IF d < 0.01 THEN
    rx = 1
    ry = 0
    d = 1
  END IF
  spd = IIF(istSuper = 1, KUGEL_TEMPO * 1.15, KUGEL_TEMPO)
  IF owner = 2 THEN spd = KUGEL_TEMPO * 0.68
  FOR si = 1 TO MAX_SCHUSS
    IF sOn(si) = 0 THEN
      sOn(si) = 1 : sOwn(si) = owner : sTeam(si) = teamId
      sX(si) = sx + (rx / d) * 2.6 : sY(si) = sy + (ry / d) * 2.6
      sVX(si) = (rx / d) * spd : sVY(si) = (ry / d) * spd
      sSup(si) = istSuper : sDmg(si) = dmg : sSplash(si) = splash : sBounce(si) = bounce
      sLife(si) = IIF(istSuper = 1 OR bounce > 0, 34, 26)
      EXIT SUB
    END IF
  NEXT si
END SUB

SUB SplashExplosion(ex, ey, dmg, teamId)
  DIM bi AS INTEGER, d AS DOUBLE, spDmg AS INTEGER
  spDmg = MAX(6, INT(dmg * 0.5))
  CALL AddFx(ex, ey, "#f97316")
  FOR bi = 1 TO MAX_BOTS
    IF bAlive(bi) = 1 AND bResp(bi) = 0 AND (spielModus = 2 OR bTeam(bi) <> teamId) THEN
      d = SQR((ex - bX(bi)) ^ 2 + (ey - (bY(bi) + 0.5)) ^ 2)
      IF d < 9.5 THEN
        bHP(bi) = bHP(bi) - spDmg : bHit(bi) = 6 : bRev(bi) = 30
        IF teamId = 1 THEN statDmgDealt = statDmgDealt + spDmg
        CALL AddDmg(bX(bi), bY(bi) + 4.5, "-" & spDmg, "#fb923c")
        IF bHP(bi) <= 0 THEN CALL BotBesiegt(bi, teamId)
      END IF
    END IF
  NEXT bi
END SUB

SUB BotBesiegt(bi, killerOwn)
  CALL AddFx(bX(bi), bY(bi), "#e879f9")
  SFX "explosion"
  IF ballHold = bi THEN ballHold = 0
  IF killerOwn = 1 THEN
    statKills = statKills + 1
    killMsg = "💥 " & brName(aktivBrawler) & " hat BOT " & bi & " besiegt!"
    killTick = 80
  END IF
  IF spielModus = 2 THEN
    CALL DropPickups(bX(bi), bY(bi), 1, 2)
    bAlive(bi) = 0
  ELSE
    IF spielModus = 1 THEN CALL DropPickups(bX(bi), bY(bi), bG(bi), 1)
    bG(bi) = 0 : bResp(bi) = 90
  END IF
END SUB

SUB UpdateSchuesse()
  DIM si AS INTEGER, subStep AS INTEGER, bi AS INTEGER, d AS DOUBLE, t AS STRING, col AS INTEGER, row AS INTEGER, idx AS INTEGER
  DIM kbX AS DOUBLE, kbY AS DOUBLE, vLen AS DOUBLE, hitBot AS INTEGER
  FOR si = 1 TO MAX_SCHUSS
    IF sOn(si) = 1 THEN
      sLife(si) = sLife(si) - 1
      FOR subStep = 1 TO 2
        IF sOn(si) = 1 THEN
          sX(si) = sX(si) + sVX(si) * 0.5
          sY(si) = sY(si) + sVY(si) * 0.5

          col = INT(sX(si) / TILE) + 1
          row = MAP_H - INT(sY(si) / TILE)
          t = GetTile(col, row)

          ' Zerstörbare Mauern durch SUPER-Schüsse!
          IF t = "W" AND sSup(si) = 1 AND col > 1 AND col < MAP_W AND row > 1 AND row < MAP_H THEN
            idx = (row - 1) * MAP_W + col
            mapT(idx) = "."
            CALL AddFx(sX(si), sY(si), "#f97316")
            CALL AddDmg(sX(si), sY(si) + 2, "💥", "#fde047")
            SFX "explosion"
            sOn(si) = 0
          ELSEIF (t = "W" OR sX(si) < 1 OR sX(si) > 99 OR sY(si) < 1 OR sY(si) > 59) AND sBounce(si) > 0 AND sLife(si) > 0 THEN
            sBounce(si) = sBounce(si) - 1
            sX(si) = sX(si) - sVX(si) * 0.5 : sY(si) = sY(si) - sVY(si) * 0.5
            IF sX(si) < 2 OR sX(si) > 98 OR WorldTile(sX(si) + sVX(si) * 0.6, sY(si)) = "W" THEN
              sVX(si) = -sVX(si)
            ELSE
              sVY(si) = -sVY(si)
            END IF
            CALL AddFx(sX(si), sY(si), "#22d3ee")
            SFX "click"
          ELSEIF t = "W" OR sX(si) < 1 OR sX(si) > 99 OR sY(si) < 1 OR sY(si) > 59 OR sLife(si) <= 0 THEN
            IF sSplash(si) = 1 AND sOwn(si) = 1 THEN CALL SplashExplosion(sX(si), sY(si), sDmg(si), sTeam(si))
            CALL AddFx(sX(si), sY(si), "#ffd166")
            sOn(si) = 0
          ELSEIF t = "K" THEN
            idx = (row - 1) * MAP_W + col
            IF spielModus = 2 OR sSup(si) = 1 THEN
              crateHP(idx) = crateHP(idx) - sDmg(si)
              CALL AddDmg(sX(si), sY(si) + 2, "-" & sDmg(si), "#fde047")
              IF crateHP(idx) <= 0 THEN
                mapT(idx) = "."
                IF spielModus = 2 THEN CALL SpawnPickup((col - 0.5) * TILE, (MAP_H - row + 0.5) * TILE, 2)
                SFX "explosion"
              END IF
            END IF
            IF sSplash(si) = 1 AND sOwn(si) = 1 THEN CALL SplashExplosion(sX(si), sY(si), sDmg(si), sTeam(si))
            CALL AddFx(sX(si), sY(si), "#ffd166")
            sOn(si) = 0
          ELSE
            ' Heist-Tresore treffen!
            IF spielModus = 5 THEN
              IF sTeam(si) = 1 AND SQR((sX(si) - 50) ^ 2 + (sY(si) - 52.5) ^ 2) < 5.2 THEN
                safeRed = MAX(0, safeRed - sDmg(si))
                IF sOwn(si) = 1 THEN statDmgDealt = statDmgDealt + sDmg(si)
                IF sOwn(si) = 1 AND sSup(si) = 0 THEN pSuper = MIN(100, pSuper + 18)
                CALL AddFx(50, 52.5, "#f97316")
                CALL AddDmg(50, 56, "-" & sDmg(si), "#fde047")
                SFX "hit"
                sOn(si) = 0
              ELSEIF sTeam(si) = 2 AND SQR((sX(si) - 50) ^ 2 + (sY(si) - 7.5) ^ 2) < 5.2 THEN
                safeBlue = MAX(0, safeBlue - sDmg(si))
                CALL AddFx(50, 7.5, "#ef4444")
                CALL AddDmg(50, 11, "-" & sDmg(si), "#f87171")
                SFX "hit"
                sOn(si) = 0
              END IF
            END IF

            ' Gegner-Bots treffen
            IF sOn(si) = 1 THEN
              FOR bi = 1 TO MAX_BOTS
                hitBot = IIF(bAlive(bi) = 1 AND bResp(bi) = 0 AND sOn(si) = 1, 1, 0)
                IF hitBot = 1 AND (spielModus = 2 OR bTeam(bi) <> sTeam(si)) THEN
                  d = SQR((sX(si) - bX(bi)) ^ 2 + (sY(si) - (bY(bi) + 0.5)) ^ 2)
                  IF d < 5.2 THEN
                    bHP(bi) = bHP(bi) - sDmg(si)
                    bHit(bi) = 6 : bRev(bi) = 35
                    IF sOwn(si) = 1 THEN
                      statDmgDealt = statDmgDealt + sDmg(si)
                      IF sSup(si) = 0 THEN pSuper = MIN(100, pSuper + 24)
                    END IF
                    vLen = MAX(0.1, SQR(sVX(si) ^ 2 + sVY(si) ^ 2))
                    kbX = MAX(3.5, MIN(96.5, bX(bi) + (sVX(si) / vLen) * 1.4))
                    kbY = MAX(3.5, MIN(55.5, bY(bi) + (sVY(si) / vLen) * 1.4))
                    IF BlockiertGehen(kbX, bY(bi)) = 0 THEN bX(bi) = kbX
                    IF BlockiertGehen(bX(bi), kbY) = 0 THEN bY(bi) = kbY
                    CALL AddFx(bX(bi), bY(bi), "#ff8a3d")
                    CALL AddDmg(bX(bi), bY(bi) + 3.8, "-" & sDmg(si), "#fef08a")
                    SFX "hit"
                    sOn(si) = 0
                    IF bHP(bi) <= 0 THEN
                      CALL BotBesiegt(bi, sOwn(si))
                    ELSEIF sSplash(si) = 1 AND sOwn(si) = 1 THEN
                      CALL SplashExplosion(sX(si), sY(si), sDmg(si), sTeam(si))
                    END IF
                  END IF
                END IF
              NEXT bi
            END IF

            ' Spieler treffen (nur feindliche Schüsse!)
            IF sOn(si) = 1 AND sOwn(si) = 2 AND sTeam(si) <> 1 AND pResp = 0 AND pJump = 0 THEN
              d = SQR((sX(si) - pX) ^ 2 + (sY(si) - (pY + 0.5)) ^ 2)
              IF d < 4.8 THEN
                pHP = pHP - sDmg(si)
                statDmgTaken = statDmgTaken + sDmg(si)
                pHit = 6 : pHealTick = 0
                vLen = MAX(0.1, SQR(sVX(si) ^ 2 + sVY(si) ^ 2))
                kbX = MAX(3.0, MIN(97.0, pX + (sVX(si) / vLen) * 1.1))
                kbY = MAX(3.0, MIN(56.0, pY + (sVY(si) / vLen) * 1.1))
                IF BlockiertGehen(kbX, pY) = 0 THEN pX = kbX
                IF BlockiertGehen(pX, kbY) = 0 THEN pY = kbY
                CALL AddFx(pX, pY, "#60a5fa")
                CALL AddDmg(pX, pY + 3.8, "-" & sDmg(si), "#f87171")
                SFX "hit"
                sOn(si) = 0
                IF pHP <= 0 THEN
                  CALL AddFx(pX, pY, "#ef4444")
                  IF ballHold = -1 THEN ballHold = 0
                  IF spielModus = 2 THEN
                    DIM aliveCnt AS INTEGER, kB AS INTEGER
                    aliveCnt = 0
                    FOR kB = 1 TO MAX_BOTS
                      aliveCnt = aliveCnt + bAlive(kB)
                    NEXT kB
                    IF aliveCnt <= 1 THEN
                      CALL BeendeMatch(1, "🥈 PLATZ 2!", "Starke Showdown-Runde!", 5, 22)
                    ELSE
                      CALL BeendeMatch(0, "💥 PLATZ " & (aliveCnt + 1), "Bleib in Deckung & sammle Cubes!", -2, 12)
                    END IF
                  ELSE
                    IF spielModus = 1 THEN CALL DropPickups(pX, pY, pGems, 1)
                    pGems = 0 : pResp = 85 : SFX "error"
                  END IF
                END IF
              END IF
            END IF
          END IF
        END IF
      NEXT subStep
    END IF
  NEXT si
END SUB

' ============================================================
' MODUS-OBJEKTE: JUWELEN, BRAWL BALL, HOT ZONE & HEIST
' ============================================================
SUB UpdateModusObjekte()
  DIM gi AS INTEGER, bi AS INTEGER, d AS DOUBLE
  IF spielModus = 1 OR spielModus = 2 THEN
    IF spielModus = 1 THEN
      spawnTimer = spawnTimer + 1
      IF spawnTimer > 110 THEN
        spawnTimer = 0
        CALL SpawnPickup(wellX + (RND - 0.5) * 6, wellY + (RND - 0.5) * 6, 1)
      END IF
    END IF
    FOR gi = 1 TO MAX_JUWELEN
      IF gOn(gi) = 1 THEN
        IF pResp = 0 THEN
          d = SQR((pX - gX(gi)) ^ 2 + (pY - gY(gi)) ^ 2)
          IF d < 5.2 THEN
            gOn(gi) = 0
            IF gType(gi) = 1 THEN
              pGems = pGems + 1
            ELSE
              pPow = pPow + 1 : pMaxHP = pMaxHP + 15 : pHP = MIN(pMaxHP, pHP + 15)
              CALL AddDmg(pX, pY + 4, "+15 HP", "#4ade80")
            END IF
            CALL AddFx(gX(gi), gY(gi), IIF(gType(gi) = 1, "#e879f9", "#4ade80"))
            SFX "pickup"
          END IF
        END IF
        IF gOn(gi) = 1 THEN
          FOR bi = 1 TO MAX_BOTS
            IF bAlive(bi) = 1 AND bResp(bi) = 0 AND gOn(gi) = 1 THEN
              d = SQR((bX(bi) - gX(gi)) ^ 2 + (bY(bi) - gY(gi)) ^ 2)
              IF d < 5.0 THEN
                gOn(gi) = 0
                IF gType(gi) = 1 THEN
                  bG(bi) = bG(bi) + 1
                ELSE
                  bPow(bi) = bPow(bi) + 1 : bMaxHP(bi) = bMaxHP(bi) + 12 : bHP(bi) = MIN(bMaxHP(bi), bHP(bi) + 12)
                END IF
                CALL AddFx(gX(gi), gY(gi), "#c084fc")
              END IF
            END IF
          NEXT bi
        END IF
      END IF
    NEXT gi
  ELSEIF spielModus = 3 THEN
    ' BRAWL BALL PHYSIK & TORE!
    IF ballCD > 0 THEN ballCD = ballCD - 1
    IF ballHold = -1 THEN
      ballX = pX + moveDirX * 2.4 : ballY = pY + moveDirY * 2.4
    ELSEIF ballHold > 0 THEN
      ballX = bX(ballHold) : ballY = bY(ballHold) - 1.5
    ELSE
      DIM nbx AS DOUBLE, nby AS DOUBLE
      nbx = ballX + ballVX : nby = ballY + ballVY
      IF nbx < 3 OR nbx > 97 OR WorldTile(nbx, ballY) = "W" THEN
        ballVX = -ballVX * 0.75
      ELSE
        ballX = nbx
      END IF
      IF nby < 2 OR nby > 58 OR WorldTile(ballX, nby) = "W" THEN
        ballVY = -ballVY * 0.75
      ELSE
        ballY = nby
      END IF
      ballVX = ballVX * 0.90 : ballVY = ballVY * 0.90

      IF ballCD = 0 THEN
        IF pResp = 0 AND SQR((pX - ballX) ^ 2 + (pY - ballY) ^ 2) < 4.5 THEN
          ballHold = -1 : SFX "pickup"
        ELSE
          FOR bi = 1 TO MAX_BOTS
            IF bAlive(bi) = 1 AND bResp(bi) = 0 AND ballHold = 0 THEN
              IF SQR((bX(bi) - ballX) ^ 2 + (bY(bi) - ballY) ^ 2) < 4.4 THEN
                ballHold = bi
              END IF
            END IF
          NEXT bi
        END IF
      END IF
    END IF

    ' Tor oben (Blau punktet!) oder Tor unten (Rot punktet!)
    IF ballX >= 35 AND ballX <= 65 AND ballY >= 55.5 THEN
      scoreBlue = scoreBlue + 1
      ballX = wellX : ballY = wellY : ballVX = 0 : ballVY = 0 : ballHold = 0
      killMsg = "⚽ TOR FÜR BLAU! (" & scoreBlue & ":" & scoreRed & ")" : killTick = 90
      pPin = "🔥" : pPinTick = 70
      SFX "win"
    ELSEIF ballX >= 35 AND ballX <= 65 AND ballY <= 4.5 THEN
      scoreRed = scoreRed + 1
      ballX = wellX : ballY = wellY : ballVX = 0 : ballVY = 0 : ballHold = 0
      killMsg = "⚽ TOR FÜR ROT! (" & scoreBlue & ":" & scoreRed & ")" : killTick = 90
      SFX "error"
    END IF
  ELSEIF spielModus = 4 THEN
    ' HOT ZONE: Fortschritt in der Mitte sammeln!
    DIM blueIn AS INTEGER, redIn AS INTEGER
    blueIn = 0 : redIn = 0
    IF pResp = 0 AND SQR((pX - wellX) ^ 2 + (pY - wellY) ^ 2) < 11.5 THEN blueIn = 1
    FOR bi = 1 TO MAX_BOTS
      IF bAlive(bi) = 1 AND bResp(bi) = 0 THEN
        IF SQR((bX(bi) - wellX) ^ 2 + (bY(bi) - wellY) ^ 2) < 11.5 THEN
          IF bTeam(bi) = 1 THEN blueIn = 1
          IF bTeam(bi) = 2 THEN redIn = 1
        END IF
      END IF
    NEXT bi
    IF blueIn = 1 THEN hzBlue = MIN(100, hzBlue + 0.24)
    IF redIn = 1 THEN hzRed = MIN(100, hzRed + 0.20)
  END IF
END SUB

SUB UpdateSturm()
  IF spielModus <> 2 THEN
    EXIT SUB
  END IF
  IF sturm < 32 THEN sturm = sturm + 0.008
  sturmTick = sturmTick + 1
  IF sturmTick >= 28 THEN
    sturmTick = 0
    IF pX < 4 + sturm OR pX > 96 - sturm OR pY < 3 + sturm * 0.55 OR pY > 57 - sturm * 0.55 THEN
      pHP = pHP - 6 : statDmgTaken = statDmgTaken + 6 : pHit = 4
      CALL AddDmg(pX, pY + 3.5, "-6", "#4ade80")
      SFX "hit"
      IF pHP <= 0 THEN
        CALL BeendeMatch(0, "☠️ GIFT-STURM!", "Bleib in der sicheren Mitte!", -2, 12)
      END IF
    END IF
    DIM bi AS INTEGER
    FOR bi = 1 TO MAX_BOTS
      IF bAlive(bi) = 1 THEN
        IF bX(bi) < 4 + sturm OR bX(bi) > 96 - sturm OR bY(bi) < 3 + sturm * 0.55 OR bY(bi) > 57 - sturm * 0.55 THEN
          bHP(bi) = bHP(bi) - 6
          IF bHP(bi) <= 0 THEN
            bAlive(bi) = 0 : CALL AddFx(bX(bi), bY(bi), "#4ade80") : SFX "explosion"
          END IF
        END IF
      END IF
    NEXT bi
  END IF
END SUB

SUB CheckSpielEnde()
  IF screen <> 0 THEN
    EXIT SUB
  END IF
  IF spielModus = 2 THEN
    DIM aliveRivals AS INTEGER, kB AS INTEGER
    aliveRivals = 0
    FOR kB = 1 TO MAX_BOTS
      aliveRivals = aliveRivals + bAlive(kB)
    NEXT kB
    IF aliveRivals = 0 THEN
      CALL BeendeMatch(1, "🏆 #1 SHOWDOWN-SIEG!", "Alle 5 Rivalen besiegt!", 10, 45)
    END IF
    EXIT SUB
  ELSEIF spielModus = 3 THEN
    IF scoreBlue >= 2 THEN
      CALL BeendeMatch(1, "⚽ BRAWL BALL SIEG!", "Endstand " & scoreBlue & ":" & scoreRed, 8, 35)
    ELSEIF scoreRed >= 2 THEN
      CALL BeendeMatch(0, "⚽ NIEDERLAGE!", "Endstand " & scoreBlue & ":" & scoreRed, -2, 12)
    END IF
    EXIT SUB
  ELSEIF spielModus = 4 THEN
    IF hzBlue >= 100 THEN
      CALL BeendeMatch(1, "🔥 HOT ZONE SIEG!", "Zone 100% erobert!", 8, 35)
    ELSEIF hzRed >= 100 THEN
      CALL BeendeMatch(0, "🔥 ZONE VERLOREN!", "Rot war schneller!", -2, 12)
    END IF
    EXIT SUB
  ELSEIF spielModus = 5 THEN
    IF safeRed <= 0 THEN
      CALL BeendeMatch(1, "🏦 HEIST SIEG!", "Roter Tresor geknackt!", 9, 40)
    ELSEIF safeBlue <= 0 THEN
      CALL BeendeMatch(0, "🏦 TRESOR ZERSTÖRT!", "Schütze deinen Tresor!", -2, 12)
    END IF
    EXIT SUB
  END IF

  ' Juwelenjagd 3v3: Blaues Team vs Rotes Team
  DIM blueGems AS INTEGER, redGems AS INTEGER
  blueGems = pGems + bG(1) + bG(2)
  redGems = bG(3) + bG(4) + bG(5)
  IF blueGems >= ZIEL_JUWELEN AND blueGems > redGems THEN
    IF holdOwner <> 1 THEN
      holdOwner = 1 : countdown = 8
    ELSE
      countdown = countdown - 0.032
      IF countdown <= 0 THEN
        CALL BeendeMatch(1, "🏆 3v3 SIEG!", "Team Blau gewinnt Juwelenjagd!", 8, 35)
      END IF
    END IF
  ELSEIF redGems >= ZIEL_JUWELEN AND redGems > blueGems THEN
    IF holdOwner <> 2 THEN
      holdOwner = 2 : countdown = 8
    ELSE
      countdown = countdown - 0.032
      IF countdown <= 0 THEN
        CALL BeendeMatch(0, "💥 NIEDERLAGE!", "Team Rot hatte mehr Juwelen!", -2, 12)
      END IF
    END IF
  ELSE
    holdOwner = 0 : countdown = 0
  END IF
END SUB

SUB SpawnPickup(px, py, pType)
  DIM gi AS INTEGER
  FOR gi = 1 TO MAX_JUWELEN
    IF gOn(gi) = 0 THEN
      gOn(gi) = 1 : gType(gi) = pType
      gX(gi) = MAX(6, MIN(94, px)) : gY(gi) = MAX(6, MIN(54, py))
      EXIT SUB
    END IF
  NEXT gi
END SUB

SUB DropPickups(dx, dy, anzahl, pType)
  DIM k AS INTEGER
  FOR k = 1 TO anzahl
    CALL SpawnPickup(dx + (RND - 0.5) * 14, dy + (RND - 0.5) * 10, pType)
  NEXT k
END SUB

SUB AddFx(fx, fy, col)
  DIM fi AS INTEGER
  FOR fi = 1 TO 12
    IF fOn(fi) = 0 THEN
      fOn(fi) = 1 : fX(fi) = fx : fY(fi) = fy : fLife(fi) = 7 : fCol(fi) = col
      EXIT SUB
    END IF
  NEXT fi
END SUB

SUB UpdateEffekte()
  IF killTick > 0 THEN killTick = killTick - 1
  DIM fi AS INTEGER
  FOR fi = 1 TO 12
    IF fOn(fi) = 1 THEN
      fLife(fi) = fLife(fi) - 1
      IF fLife(fi) <= 0 THEN fOn(fi) = 0
    END IF
    IF dOn(fi) = 1 THEN
      dY(fi) = dY(fi) + 0.25
      dLife(fi) = dLife(fi) - 1
      IF dLife(fi) <= 0 THEN dOn(fi) = 0
    END IF
  NEXT fi
END SUB

' ============================================================
' RENDERING (ARENA, SPRUNGPADS, TELEPORTER, KAMERA-ZOOM & HUD)
' ============================================================
SUB MaleTileBoden()
  FILL
  DIM r AS INTEGER, c AS INTEGER, x AS DOUBLE, y AS DOUBLE, t AS STRING, isNight AS INTEGER, isIce AS INTEGER, isCanyon AS INTEGER
  isNight = IIF(mapTheme = "night", 1, 0)
  isIce = IIF(mapTheme = "ice", 1, 0)
  isCanyon = IIF(mapTheme = "canyon", 1, 0)

  COLOR IIF(isNight = 1, "#2a2048", IIF(isIce = 1, "#cbd5e1", IIF(isCanyon = 1, "#e29d63", "#f0a968")))
  RECT 0, 0, 100, 62

  FOR r = 1 TO MAP_H
    FOR c = 1 TO MAP_W
      x = (c - 1) * TILE : y = (MAP_H - r) * TILE : t = GetTile(c, r)
      IF (r + c) MOD 2 = 0 THEN
        COLOR IIF(isNight = 1, "#302552", IIF(isIce = 1, "#dbeafe", IIF(isCanyon = 1, "#d99054", "#e99e5b")))
        RECT x, y, TILE, TILE
      END IF
      IF t = "~" THEN
        COLOR IIF(isNight = 1, "#16a34a", "#0284c7") : RECT x, y, TILE, TILE
        COLOR IIF(isNight = 1, "#22c55e", "#38bdf8") : RECT x + 0.4, y + 0.6, TILE - 0.8, TILE - 1.0
      ELSEIF t = "G" THEN
        COLOR "#4c1d95" : RECT x, y, TILE, TILE
        COLOR "#a855f7" : ELLIPSE x + 2.5, y + 2.5, 2.0, 2.0
      ELSEIF t = "S" THEN
        COLOR "#15803d" : RECT x, y, TILE, TILE
        COLOR "#22c55e" : RECT x + 0.4, y + 0.4, TILE - 0.8, TILE - 0.8
        COLOR "#bbf7d0" : RECT x + 1.5, y + 1.8, 2.0, 1.4
      ELSEIF t = "J" THEN
        ' Gelb-oranges Sprungpad
        COLOR "#b45309" : RECT x + 0.3, y + 0.3, TILE - 0.6, TILE - 0.6
        COLOR "#facc15" : RECT x + 0.7, y + 0.7, TILE - 1.4, TILE - 1.4
        COLOR "#ea580c" : ELLIPSE x + 2.5, y + 2.5, 1.1, 1.1
      ELSEIF t = "T" THEN
        ' Leuchtender Teleporter
        COLOR "#0e7490" : ELLIPSE x + 2.5, y + 2.5, 2.3, 2.3
        COLOR "#22d3ee" : ELLIPSE x + 2.5, y + 2.5, 1.6 + SIN(tick * 0.2) * 0.25, 1.6 + SIN(tick * 0.2) * 0.25
        COLOR "#a855f7" : ELLIPSE x + 2.5, y + 2.5, 0.85, 0.85
      END IF
    NEXT c
  NEXT r

  FOR r = 1 TO MAP_H
    FOR c = 1 TO MAP_W
      x = (c - 1) * TILE : y = (MAP_H - r) * TILE : t = GetTile(c, r)
      IF t = "W" THEN
        COLOR IIF(isNight = 1, "#3b2f66", IIF(isIce = 1, "#0284c7", IIF(isCanyon = 1, "#7c2d12", "#b45309")))
        RECT x, y, TILE, TILE
        COLOR IIF(isNight = 1, "#6d5ca8", IIF(isIce = 1, "#38bdf8", IIF(isCanyon = 1, "#c2410c", "#0d9488")))
        RECT x, y + 1.4, TILE, TILE - 1.4
        COLOR IIF(isNight = 1, "#8b78cc", IIF(isIce = 1, "#bae6fd", IIF(isCanyon = 1, "#ea580c", "#2dd4bf")))
        RECT x + 0.4, y + 1.9, TILE - 0.8, TILE - 2.3
      ELSEIF t = "B" THEN
        COLOR IIF(isNight = 1, "#0284c7", IIF(isIce = 1, "#0ea5e9", IIF(isCanyon = 1, "#15803d", "#db2777")))
        RECT x, y, TILE, TILE
        COLOR IIF(isNight = 1, "#38bdf8", IIF(isIce = 1, "#7dd3fc", IIF(isCanyon = 1, "#22c55e", "#f472b6")))
        ELLIPSE x + 1.6, y + 3.0, 1.8, 1.7
        ELLIPSE x + 3.4, y + 2.8, 1.8, 1.7
        ELLIPSE x + 2.5, y + 1.8, 2.1, 1.7
      ELSEIF t = "K" THEN
        DRAWIMAGE "/images/brawl-crate.png", x + 2.5, y + 2.6, 6.2
        DIM ci AS INTEGER
        ci = (r - 1) * MAP_W + c
        IF crateHP(ci) < 48 THEN
          COLOR "#111827" : RECT x + 0.4, y + 4.9, 4.2, 0.9
          COLOR "#facc15" : RECT x + 0.6, y + 5.05, 3.8 * MAX(0, crateHP(ci) / 48), 0.6
        END IF
      END IF
    NEXT c
  NEXT r
END SUB

SUB MaleSzene()
  ' Dynamische Brawl-Kamera (Zoom + Follow!) oder Gesamt-Ansicht
  IF camZoom = 1 THEN
    camX = camX + (pX - camX) * 0.16
    camY = camY + (pY - camY) * 0.16
    vw = 70 : vh = 43.4
    vx0 = MAX(0, MIN(100 - vw, camX - vw * 0.5))
    vy0 = MAX(0, MIN(62 - vh, camY - vh * 0.5))
    DRAWAXIS vx0, vx0 + vw, vy0, vy0 + vh, vbAxisNone
  ELSE
    vx0 = 0 : vy0 = 0 : vw = 100 : vh = 62
    DRAWAXIS 0, 100, 0, 62, vbAxisNone
  END IF

  CLS
  CALL MaleTileBoden()
  FILL

  ' Modus-Objekte zeichnen: Brawl Ball Tore, Hot Zone Kreis, Heist Tresore
  IF spielModus = 3 THEN
    COLOR "#1e3a8a" : RECT 35, 0, 30, 4.2
    COLOR "#3b82f6" : RECT 36, 0.5, 28, 3.0
    COLOR "#7f1d1d" : RECT 35, 55.8, 30, 4.2
    COLOR "#ef4444" : RECT 36, 56.3, 28, 3.0
    ' Fußball
    COLOR "#09142b" : ELLIPSE ballX, ballY, 2.3, 2.3
    COLOR "#ffffff" : ELLIPSE ballX, ballY, 1.8, 1.8
    COLOR "#1e293b" : ELLIPSE ballX, ballY, 0.7, 0.7
  ELSEIF spielModus = 4 THEN
    NOFILL
    PENWIDTH 4
    COLOR "#facc15" : ELLIPSE wellX, wellY, 11.5, 11.5
    COLOR "#3b82f6" : ELLIPSE wellX, wellY, 11.2 * (hzBlue / 100), 11.2 * (hzBlue / 100)
    FILL
  ELSEIF spielModus = 5 THEN
    ' Blauer Tresor unten & Roter Tresor oben
    COLOR "#1e3a8a" : RECT 45.5, 4.0, 9.0, 7.0
    COLOR "#3b82f6" : RECT 46.3, 4.8, 7.4, 5.4
    COLOR "#fde047" : TEXT "🏦", 48.2, 7.5
    COLOR "#111827" : RECT 44, 11.6, 12, 1.6
    COLOR "#38bdf8" : RECT 44.3, 11.85, 11.4 * MAX(0, safeBlue / 500), 1.1

    COLOR "#7f1d1d" : RECT 45.5, 49.0, 9.0, 7.0
    COLOR "#ef4444" : RECT 46.3, 49.8, 7.4, 5.4
    COLOR "#fde047" : TEXT "🏦", 48.2, 52.5
    COLOR "#111827" : RECT 44, 56.6, 12, 1.6
    COLOR "#f87171" : RECT 44.3, 56.85, 11.4 * MAX(0, safeRed / 500), 1.1
  END IF

  ' Showdown Gift-Wolken
  IF spielModus = 2 AND sturm > 0.1 THEN
    DIM wc AS INTEGER, bob AS DOUBLE, edgeX AS DOUBLE, edgeY AS DOUBLE
    edgeX = 4 + sturm : edgeY = 3 + sturm * 0.55
    FOR wc = 0 TO 7
      bob = SIN(tick * 0.06 + wc * 1.3) * 1.4
      COLOR "#166534"
      ELLIPSE edgeX * 0.55 + bob * 0.4, wc * 8.5 + 2, MAX(3.5, edgeX * 0.68), 6.2
      ELLIPSE 100 - edgeX * 0.55 - bob * 0.4, wc * 8.5 + 4, MAX(3.5, edgeX * 0.68), 6.2
      COLOR "#22c55e"
      ELLIPSE edgeX * 0.35 - bob * 0.3, wc * 8.5 + 3.5, MAX(2.6, edgeX * 0.5), 4.6
      ELLIPSE 100 - edgeX * 0.35 + bob * 0.3, wc * 8.5 + 1.8, MAX(2.6, edgeX * 0.5), 4.6
    NEXT wc
    FOR wc = 0 TO 10
      bob = COS(tick * 0.05 + wc * 1.1) * 1.2
      COLOR "#166534"
      ELLIPSE wc * 10 + 2, edgeY * 0.45 + bob * 0.3, 7.6, MAX(2.8, edgeY * 0.68)
      ELLIPSE wc * 10 + 5, 62 - edgeY * 0.45 - bob * 0.3, 7.6, MAX(2.8, edgeY * 0.68)
    NEXT wc
  END IF

  ' Juwelen & Power-Cubes
  DIM puls AS DOUBLE
  puls = 5.0 + SIN(tick * 0.22) * 0.6
  FOR i = 1 TO MAX_JUWELEN
    IF gOn(i) = 1 THEN
      IF gType(i) = 1 THEN
        COLOR "#86198f" : ELLIPSE gX(i), gY(i) - 1.8, 1.9, 0.8
        DRAWIMAGE "/images/brawl-gem.png", gX(i), gY(i) + SIN(tick * 0.18 + i) * 0.5, puls
      ELSE
        COLOR "#14532d" : RECT gX(i) - 2.0, gY(i) - 2.0, 4.0, 4.0
        COLOR "#4ade80" : RECT gX(i) - 1.4, gY(i) - 1.4, 2.8, 2.8
        COLOR "#fff" : TEXT "⚡", gX(i) - 1.1, gY(i)
      END IF
    END IF
  NEXT i

  ' Bots (Team Blau = Cyan-Ring, Gegner/Rivalen = Roter Ring) mit Lauf-Wackeln!
  DIM bDistP AS DOUBLE, bSichtbar AS INTEGER, bTilt AS DOUBLE
  FOR i = 1 TO MAX_BOTS
    IF bAlive(i) = 1 AND bResp(i) = 0 THEN
      bDistP = SQR((bX(i) - pX) ^ 2 + (bY(i) - pY) ^ 2)
      bSichtbar = IIF(bTeam(i) = 1 OR ImBusch(bX(i), bY(i)) = 0 OR bDistP < 14 OR bRev(i) > 0, 1, 0)
      IF bSichtbar = 1 THEN
        COLOR IIF(bTeam(i) = 1, "#38bdf8", "#ef4444") : ELLIPSE bX(i), bY(i) - 2.6, 3.8, 1.5
        COLOR "#1c1917" : ELLIPSE bX(i), bY(i) - 2.6, 2.9, 1.1
        bTilt = IIF(bMove(i) = 1, SIN(tick * 0.42 + i) * 6, 0)
        DRAWIMAGE IIF(bTeam(i) = 1, brImg(IIF(i = 1, 4, 7)), "/images/brawl-enemy.png"), bX(i), bY(i) + 0.5 + ABS(SIN(tick * 0.42 + i)) * IIF(bMove(i) = 1, 0.5, 0), 9.6 * bDir(i), bTilt, IIF(bHit(i) > 0, 0.55, IIF(ImBusch(bX(i), bY(i)) = 1, 0.72, 1))
        COLOR "#1f2937" : RECT bX(i) - 4.4, bY(i) + 5.6, 8.8, 1.6
        COLOR IIF(bTeam(i) = 1, "#38bdf8", "#ef4444") : RECT bX(i) - 4.1, bY(i) + 5.85, 8.2 * MAX(0, bHP(i) / bMaxHP(i)), 1.1
        IF spielModus = 1 AND bG(i) > 0 THEN
          COLOR "#f0abfc" : TEXT "💎" & bG(i), bX(i) - 2.2, bY(i) + 8.9
        ELSEIF spielModus = 2 AND bPow(i) > 0 THEN
          COLOR "#4ade80" : TEXT "⚡" & bPow(i), bX(i) - 2.2, bY(i) + 8.9
        END IF
      END IF
    END IF
  NEXT i

  ' Spieler mit Lauf-Wackeln, Sprungpad-Höhe & Emote-Pin!
  IF pResp = 0 THEN
    DIM jumpArc AS DOUBLE, pTilt AS DOUBLE, pAlpha AS DOUBLE
    jumpArc = IIF(pJump > 0, SIN((pJump / 15) * 180) * 4.5, 0)
    COLOR IIF(pSuper >= 100, "#fde047", "#38bdf8")
    ELLIPSE pX, pY - 2.6, 4.1 + IIF(pSuper >= 100, SIN(tick * 0.35) * 0.5, 0), 1.6
    COLOR "#0f172a" : ELLIPSE pX, pY - 2.6, 3.0, 1.1
    pAlpha = IIF(pHit > 0, 0.55, IIF(ImBusch(pX, pY) = 1, 0.68, 1))
    pTilt = IIF(pMoving = 1, SIN(tick * 0.48) * 7, 0)
    DRAWIMAGE brImg(aktivBrawler), pX, pY + 0.5 + jumpArc + ABS(SIN(tick * 0.48)) * IIF(pMoving = 1, 0.55, 0), (10.2 + jumpArc * 0.9) * pDir, pTilt, pAlpha
    COLOR "#1f2937" : RECT pX - 4.7, pY + 5.8 + jumpArc, 9.4, 1.7
    COLOR "#22c55e" : RECT pX - 4.4, pY + 6.05 + jumpArc, 8.8 * MAX(0, pHP / pMaxHP), 1.2
    FOR j = 1 TO 3
      COLOR "#334155" : RECT pX - 4.6 + (j - 1) * 3.2, pY + 4.3 + jumpArc, 2.8, 1.0
      IF pAmmo >= j THEN
        COLOR "#f59e0b" : RECT pX - 4.6 + (j - 1) * 3.2, pY + 4.3 + jumpArc, 2.8, 1.0
      ELSEIF pAmmo > j - 1 THEN
        COLOR "#fbbf24" : RECT pX - 4.6 + (j - 1) * 3.2, pY + 4.3 + jumpArc, 2.8 * (pAmmo - (j - 1)), 1.0
      END IF
    NEXT j
    IF pPinTick > 0 THEN
      COLOR "#ffffff" : ELLIPSE pX + 4.5, pY + 8.5 + jumpArc, 2.8, 2.4
      COLOR "#09142b" : TEXT pPin, pX + 3.2, pY + 8.5 + jumpArc
    END IF
    IF spielModus = 1 AND pGems > 0 THEN
      COLOR "#f0abfc" : TEXT "💎" & pGems, pX - 2.2, pY + 9.2
    ELSEIF spielModus = 2 AND pPow > 0 THEN
      COLOR "#4ade80" : TEXT "⚡" & pPow, pX - 2.2, pY + 9.2
    END IF
  END IF

  ' Projektile
  FOR i = 1 TO MAX_SCHUSS
    IF sOn(i) = 1 THEN
      IF sOwn(i) = 1 THEN
        IF sSup(i) = 1 THEN
          COLOR "#fde047" : ELLIPSE sX(i), sY(i), 2.2, 2.2
          COLOR brShotCol(aktivBrawler) : ELLIPSE sX(i), sY(i), 1.15, 1.15
        ELSE
          COLOR brShotCol(aktivBrawler) : ELLIPSE sX(i), sY(i), 1.35, 1.35
          COLOR "#fff7ed" : ELLIPSE sX(i), sY(i), 0.65, 0.65
        END IF
      ELSE
        COLOR IIF(sTeam(i) = 1, "#38bdf8", "#ef4444") : ELLIPSE sX(i), sY(i), 1.3, 1.3
        COLOR "#ffffff" : ELLIPSE sX(i), sY(i), 0.55, 0.55
      END IF
    END IF
  NEXT i

  ' Treffer-Ringe & Schadenszahlen
  NOFILL
  PENWIDTH 3
  FOR i = 1 TO 12
    IF fOn(i) = 1 THEN
      COLOR fCol(i) : ELLIPSE fX(i), fY(i), (9 - fLife(i)) * 0.85, (9 - fLife(i)) * 0.85
    END IF
  NEXT i
  FILL
  FOR i = 1 TO 12
    IF dOn(i) = 1 THEN
      COLOR dCol(i) : TEXT dTxt(i), dX(i) - 1.5, dY(i)
    END IF
  NEXT i

  ' Ziel-Linie & Fadenkreuz
  IF pResp = 0 THEN
    DIM aLen AS DOUBLE
    aLen = SQR(aimX * aimX + aimY * aimY)
    IF aLen > 0.2 THEN
      NOFILL
      DASHED
      PENWIDTH 2
      COLOR IIF(pSuper >= 100, "#fde047", "#38bdf8")
      LINE pX, pY + 0.5, pX + (aimX / aLen) * 15, pY + 0.5 + (aimY / aLen) * 15
      SOLID
    END IF
  END IF
  NOFILL
  PENWIDTH 2
  COLOR "#fde047"
  ELLIPSE MOUSEX, MOUSEY, 1.8, 1.8
  LINE MOUSEX - 2.6, MOUSEY, MOUSEX + 2.6, MOUSEY
  LINE MOUSEX, MOUSEY - 2.6, MOUSEX, MOUSEY + 2.6
  FILL

  ' HUD relativ zum aktuellen Kamera-Viewport (bleibt beim Zoomen sauber am Rand!)
  DIM hY AS DOUBLE, bY2 AS DOUBLE
  hY = vy0 + vh - 4.2 : bY2 = vy0 + 0.8
  IF killTick > 0 THEN
    COLOR "#09142b" : RECT vx0 + vw * 0.28, hY - 4.6, vw * 0.44, 3.6
    COLOR "#fde047" : TEXT killMsg, vx0 + vw * 0.30, hY - 2.8
  END IF

  COLOR "#09142b"
  RECT vx0 + vw * 0.02, hY, vw * 0.28, 3.6
  RECT vx0 + vw * 0.70, hY, vw * 0.28, 3.6
  IF spielModus = 1 THEN
    DIM bGAll AS INTEGER, rGAll AS INTEGER
    bGAll = pGems + bG(1) + bG(2) : rGAll = bG(3) + bG(4) + bG(5)
    COLOR "#1e3a8a" : RECT vx0 + vw * 0.025, hY + 0.4, vw * 0.27, 2.8
    COLOR "#3b82f6" : RECT vx0 + vw * 0.025, hY + 0.4, vw * 0.27 * MIN(1, bGAll / ZIEL_JUWELEN), 2.8
    COLOR "#7f1d1d" : RECT vx0 + vw * 0.705, hY + 0.4, vw * 0.27, 2.8
    COLOR "#ef4444" : RECT vx0 + vw * 0.705, hY + 0.4, vw * 0.27 * MIN(1, rGAll / ZIEL_JUWELEN), 2.8
    COLOR "#ffffff" : TEXT "💎 " & bGAll & "/" & ZIEL_JUWELEN, vx0 + vw * 0.04, hY + 1.8
    COLOR "#ffffff" : TEXT "💎 " & rGAll & "/" & ZIEL_JUWELEN, vx0 + vw * 0.73, hY + 1.8
  ELSEIF spielModus = 2 THEN
    DIM aliveNow AS INTEGER, ai AS INTEGER
    aliveNow = 1
    FOR ai = 1 TO MAX_BOTS
      aliveNow = aliveNow + bAlive(ai)
    NEXT ai
    COLOR "#15803d" : RECT vx0 + vw * 0.025, hY + 0.4, vw * 0.27, 2.8
    COLOR "#ffffff" : TEXT "LEBEND: " & aliveNow & "/6", vx0 + vw * 0.04, hY + 1.8
    COLOR "#fde047" : TEXT "[V] Zoom · [M] Menü", vx0 + vw * 0.72, hY + 1.8
  ELSEIF spielModus = 3 THEN
    COLOR "#2563eb" : RECT vx0 + vw * 0.025, hY + 0.4, vw * 0.27, 2.8
    COLOR "#dc2626" : RECT vx0 + vw * 0.705, hY + 0.4, vw * 0.27, 2.8
    COLOR "#ffffff" : TEXT "⚽ BLAU: " & scoreBlue & "/2", vx0 + vw * 0.04, hY + 1.8
    COLOR "#ffffff" : TEXT "⚽ ROT: " & scoreRed & "/2", vx0 + vw * 0.73, hY + 1.8
  ELSEIF spielModus = 4 THEN
    COLOR "#1e3a8a" : RECT vx0 + vw * 0.025, hY + 0.4, vw * 0.27, 2.8
    COLOR "#3b82f6" : RECT vx0 + vw * 0.025, hY + 0.4, vw * 0.27 * (hzBlue / 100), 2.8
    COLOR "#7f1d1d" : RECT vx0 + vw * 0.705, hY + 0.4, vw * 0.27, 2.8
    COLOR "#ef4444" : RECT vx0 + vw * 0.705, hY + 0.4, vw * 0.27 * (hzRed / 100), 2.8
    COLOR "#ffffff" : TEXT "🔥 " & INT(hzBlue) & "%", vx0 + vw * 0.04, hY + 1.8
    COLOR "#ffffff" : TEXT "🔥 " & INT(hzRed) & "%", vx0 + vw * 0.73, hY + 1.8
  ELSE
    COLOR "#1e3a8a" : RECT vx0 + vw * 0.025, hY + 0.4, vw * 0.27, 2.8
    COLOR "#3b82f6" : RECT vx0 + vw * 0.025, hY + 0.4, vw * 0.27 * (safeBlue / 500), 2.8
    COLOR "#7f1d1d" : RECT vx0 + vw * 0.705, hY + 0.4, vw * 0.27, 2.8
    COLOR "#ef4444" : RECT vx0 + vw * 0.705, hY + 0.4, vw * 0.27 * (safeRed / 500), 2.8
    COLOR "#ffffff" : TEXT "🏦 " & safeBlue, vx0 + vw * 0.04, hY + 1.8
    COLOR "#ffffff" : TEXT "🏦 " & safeRed, vx0 + vw * 0.73, hY + 1.8
  END IF

  ' SUPER-Balken + GADGET-Badge unten
  COLOR "#09142b" : RECT vx0 + vw * 0.32, bY2, vw * 0.34, 3.2
  COLOR IIF(pSuper >= 100, "#fde047", "#eab308")
  RECT vx0 + vw * 0.325, bY2 + 0.4, vw * 0.33 * (pSuper / 100), 2.4
  COLOR IIF(pSuper >= 100, "#09142b", "#fef3c7")
  TEXT IIF(pSuper >= 100, "⚡ SUPER! [SPACE]", "SUPER " & INT(pSuper) & "%"), vx0 + vw * 0.35, bY2 + 1.6

  COLOR "#09142b" : RECT vx0 + vw * 0.68, bY2, vw * 0.28, 3.2
  COLOR IIF(pGadget > 0 AND pGadgetCD = 0, "#16a34a", "#475569")
  RECT vx0 + vw * 0.685, bY2 + 0.4, vw * 0.27, 2.4
  COLOR "#ffffff" : TEXT "🟢 [G] GADGET: " & pGadget & "/3", vx0 + vw * 0.70, bY2 + 1.6

  IF holdOwner > 0 AND screen = 0 THEN
    COLOR IIF(holdOwner = 1, "#22c55e", "#ef4444")
    TEXT IIF(holdOwner = 1, "HALTEN! " & INT(countdown + 1) & "s", "ACHTUNG! " & INT(countdown + 1) & "s"), vx0 + vw * 0.41, hY + 1.8
  END IF
  IF pResp > 0 AND screen = 0 THEN
    COLOR "#fef08a" : TEXT "WIEDER DA IN " & INT(pResp / 30 + 1) & "s...", vx0 + vw * 0.38, vy0 + vh * 0.5
  END IF
END SUB`,
};
