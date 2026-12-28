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
  brawl: `' ⚔️ Kiki Arena – Brawl-Menüs, 12 Brawler, 5 Starter-Maps & interaktiver Map-Editor!
' Steuerung: Pfeiltasten (←↑↓→) = Laufen · Maus = Zielen · Klick = Schießen · Leertaste = SUPER · M = Menü
' Map-Format (.txt): .=Boden, W=Mauer, B=Busch, K=Kiste, ~=Wasser, G=Brunnen, S=Turbo-Feld (12×20)

CONST START_TROPHAEEN = 0
CONST START_MUENZEN = 45
CONST ZIEL_JUWELEN = 7
CONST KUGEL_TEMPO = 2.65
CONST BOT_TEMPO = 0.62
CONST BOT_MAX_HP = 70
CONST MAP_W = 20
CONST MAP_H = 12
CONST TILE = 5
CONST MAX_BOTS = 2
CONST MAX_JUWELEN = 12
CONST MAX_SCHUSS = 28
CONST MAX_BRAWLER = 12
CONST MAX_MAPS = 5

' --- Brawler-Daten (12 Brawler: 3 Klassiker + 9 neue Arena-Helden!) ---
' brStyle: 1=Einzel, 2=3er-Fächer, 3=Splash, 4=Nahkampf-Welle, 5=Doppel-Laser, 6=Abprall-Laser
DIM brName(12), brImg(12), brHP(12), brSpd(12), brDmg(12), brStyle(12), brSuperTxt(12), brShotCol(12), brCostCoins(12), brCostTr(12), brOwn(12)

brName(1) = "BLITZ"
brImg(1) = "/images/brawl-player.png"
brHP(1) = 100 : brSpd(1) = 1.18 : brDmg(1) = 24 : brStyle(1) = 1 : brSuperTxt(1) = "5er-Stern" : brShotCol(1) = "#f97316" : brCostCoins(1) = 0 : brCostTr(1) = 0 : brOwn(1) = 1

brName(2) = "STEIN"
brImg(2) = "/images/brawl-tank.png"
brHP(2) = 155 : brSpd(2) = 0.96 : brDmg(2) = 17 : brStyle(2) = 2 : brSuperTxt(2) = "360°-Schock" : brShotCol(2) = "#38bdf8" : brCostCoins(2) = 60 : brCostTr(2) = 15 : brOwn(2) = 0

brName(3) = "FUNKE"
brImg(3) = "/images/brawl-fire.png"
brHP(3) = 95 : brSpd(3) = 1.12 : brDmg(3) = 34 : brStyle(3) = 3 : brSuperTxt(3) = "Feuersturm" : brShotCol(3) = "#ef4444" : brCostCoins(3) = 120 : brCostTr(3) = 35 : brOwn(3) = 0

brName(4) = "KÄPT'N"
brImg(4) = "/images/brawl-pirate.png"
brHP(4) = 130 : brSpd(4) = 1.24 : brDmg(4) = 22 : brStyle(4) = 4 : brSuperTxt(4) = "Geister-Kugel" : brShotCol(4) = "#22d3ee" : brCostCoins(4) = 80 : brCostTr(4) = 20 : brOwn(4) = 0

brName(5) = "TENGU"
brImg(5) = "/images/brawl-tengu.png"
brHP(5) = 92 : brSpd(5) = 1.10 : brDmg(5) = 22 : brStyle(5) = 3 : brSuperTxt(5) = "Laternen-Bombe" : brShotCol(5) = "#fb923c" : brCostCoins(5) = 100 : brCostTr(5) = 25 : brOwn(5) = 0

brName(6) = "MEISTER"
brImg(6) = "/images/brawl-master.svg"
brHP(6) = 105 : brSpd(6) = 1.14 : brDmg(6) = 28 : brStyle(6) = 3 : brSuperTxt(6) = "5er-Chi-Flut" : brShotCol(6) = "#f59e0b" : brCostCoins(6) = 90 : brCostTr(6) = 22 : brOwn(6) = 0

brName(7) = "KITSUNE"
brImg(7) = "/images/brawl-kitsune.png"
brHP(7) = 100 : brSpd(7) = 1.20 : brDmg(7) = 15 : brStyle(7) = 2 : brSuperTxt(7) = "7er-Fuchs-Salve" : brShotCol(7) = "#f472b6" : brCostCoins(7) = 140 : brCostTr(7) = 40 : brOwn(7) = 0

brName(8) = "SCHATTEN"
brImg(8) = "/images/brawl-shadow.png"
brHP(8) = 95 : brSpd(8) = 1.22 : brDmg(8) = 18 : brStyle(8) = 5 : brSuperTxt(8) = "6er-Laser-Salve" : brShotCol(8) = "#e11d48" : brCostCoins(8) = 150 : brCostTr(8) = 45 : brOwn(8) = 0

brName(9) = "ONI"
brImg(9) = "/images/brawl-oni.svg"
brHP(9) = 125 : brSpd(9) = 1.08 : brDmg(9) = 18 : brStyle(9) = 2 : brSuperTxt(9) = "8er-Oni-Ring" : brShotCol(9) = "#38bdf8" : brCostCoins(9) = 160 : brCostTr(9) = 50 : brOwn(9) = 0

brName(10) = "BOSS-BOT"
brImg(10) = "/images/brawl-bossbot.svg"
brHP(10) = 108 : brSpd(10) = 1.16 : brDmg(10) = 23 : brStyle(10) = 6 : brSuperTxt(10) = "Abprall-Salve" : brShotCol(10) = "#06b6d4" : brCostCoins(10) = 180 : brCostTr(10) = 60 : brOwn(10) = 0

brName(11) = "TIGRO"
brImg(11) = "/images/brawl-tigro.svg"
brHP(11) = 175 : brSpd(11) = 1.04 : brDmg(11) = 21 : brStyle(11) = 4 : brSuperTxt(11) = "Tiger-Beben" : brShotCol(11) = "#fb923c" : brCostCoins(11) = 130 : brCostTr(11) = 35 : brOwn(11) = 0

brName(12) = "KÜRBIS"
brImg(12) = "/images/brawl-pumpkin.svg"
brHP(12) = 135 : brSpd(12) = 1.26 : brDmg(12) = 32 : brStyle(12) = 1 : brSuperTxt(12) = "Kürbis-Kick" : brShotCol(12) = "#f97316" : brCostCoins(12) = 170 : brCostTr(12) = 55 : brOwn(12) = 0

' --- Tile-Map (1..240 = Zeile 1..12, Spalte 1..20; Zeilen 1=oben, 12=unten) ---
DIM mapT(240), crateHP(240)
DIM mapId AS INTEGER, mapName AS STRING, mapTheme AS STRING
mapId = 1 : mapName = "Bazaar-Garten" : mapTheme = "bazaar"

' --- Dauerhafte Fortschritte, Match-Stats & Map-Editor ---
DIM trophaeen AS INTEGER, muenzen AS INTEGER, aktivBrawler AS INTEGER, brPage AS INTEGER
DIM xpLevel AS INTEGER, xpPoints AS INTEGER, lastDeltaXP AS INTEGER
DIM statDmgDealt AS INTEGER, statHealed AS INTEGER, statDmgTaken AS INTEGER, statKills AS INTEGER
DIM upHP AS INTEGER, upDmg AS INTEGER, upSpd AS INTEGER
DIM spielModus AS INTEGER ' 1 = Juwelenjagd, 2 = Showdown
DIM screen AS INTEGER     ' 0 = Spiel, 1 = Ergebnis, 2 = Hauptmenü, 3 = Brawler, 4 = Shop, 5 = Map-Editor
DIM shopMsg AS STRING, shopMsgTick AS INTEGER
DIM endTitel AS STRING, endText AS STRING, endWin AS INTEGER
DIM lastDeltaT AS INTEGER, lastDeltaC AS INTEGER
DIM rawMap AS STRING
DIM edBrush AS STRING, edSym AS INTEGER

trophaeen = START_TROPHAEEN
muenzen = START_MUENZEN
aktivBrawler = 1
brPage = 1
xpLevel = 1 : xpPoints = 0 : lastDeltaXP = 0
statDmgDealt = 0 : statHealed = 0 : statDmgTaken = 0 : statKills = 0
upHP = 0 : upDmg = 0 : upSpd = 0
spielModus = 1
screen = 2
shopMsg = "" : shopMsgTick = 0
edBrush = "W" : edSym = 1

' --- Bots ---
DIM bX(2), bY(2), bHP(2), bMaxHP(2), bG(2), bPow(2), bCD(2), bResp(2), bDir(2), bHit(2), bAlive(2), bRev(2)
' --- Juwelen / Power-Cubes (gType: 1=Juwel, 2=Power-Cube) ---
DIM gOn(12), gX(12), gY(12), gType(12)
' --- Projektile (inkl. Splash & Wand-Abpraller für Boss-Bot / Käpt'n!) ---
DIM sOn(28), sOwn(28), sX(28), sY(28), sVX(28), sVY(28), sSup(28), sLife(28), sDmg(28), sSplash(28), sBounce(28)
' --- Treffer-Blitze & Schwebende Schadenszahlen ---
DIM fOn(10), fX(10), fY(10), fLife(10), fCol(10)
DIM dOn(10), dX(10), dY(10), dLife(10), dTxt(10), dCol(10)

' --- Spieler-Zustand ---
DIM pX AS DOUBLE, pY AS DOUBLE, pHP AS INTEGER, pMaxHP AS INTEGER, pGems AS INTEGER, pPow AS INTEGER
DIM pAmmo AS DOUBLE, pSuper AS DOUBLE, pDir AS INTEGER, pCD AS INTEGER
DIM pResp AS INTEGER, pHit AS INTEGER, pHealTick AS INTEGER
DIM moveDirX AS DOUBLE, moveDirY AS DOUBLE, aimX AS DOUBLE, aimY AS DOUBLE
DIM lastAimMX AS DOUBLE, lastAimMY AS DOUBLE, useMouseAim AS INTEGER
DIM killMsg AS STRING, killTick AS INTEGER
DIM wellX AS DOUBLE, wellY AS DOUBLE
DIM spawnTimer AS INTEGER, tick AS INTEGER, countdown AS DOUBLE
DIM holdOwner AS INTEGER, sturm AS DOUBLE, sturmTick AS INTEGER
DIM lastMausBtn AS INTEGER, clickOnce AS INTEGER
DIM i AS INTEGER, j AS INTEGER, gx AS INTEGER, gy AS INTEGER

' --- Arena vorbereiten ---
DRAWAXIS 0, 100, 0, 62, vbAxisNone
BGIMAGE ""
HT
RANDOMIZE

CALL LadeMapPreset(1)

' --- Haupt-Schleife ---
WHILE 1
  tick = tick + 1
  DIM curBtn AS INTEGER
  curBtn = MOUSEBTN
  clickOnce = 0
  IF curBtn = 1 AND lastMausBtn = 0 THEN clickOnce = 1
  IF shopMsgTick > 0 THEN shopMsgTick = shopMsgTick - 1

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
      CALL UpdateSpieler()
      CALL UpdateBots()
      CALL UpdateSchuesse()
      CALL UpdateJuwelen()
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
' TILE-MAP PRESETS + IMPORT / EXPORT
' ============================================================
FUNCTION TileIdx(col, row)
  TileIdx = (row - 1) * MAP_W + col
END FUNCTION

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
    CALL SetMapRow(2,  ".BB...WWWW...BB..K..")
    CALL SetMapRow(3,  ".BB...W......BB..W..")
    CALL SetMapRow(4,  "....K...BB......WW..")
    CALL SetMapRow(5,  ".WWWW...BB...BB.....")
    CALL SetMapRow(6,  ".........GG..BB...K.")
    CALL SetMapRow(7,  ".K..BB...GG..WW.....")
    CALL SetMapRow(8,  "....BB...WW..W..WWWW")
    CALL SetMapRow(9,  "..WW..K..WW..BB.....")
    CALL SetMapRow(10, "..W...BB.....BB..K..")
    CALL SetMapRow(11, "......BB.....K......")
    CALL SetMapRow(12, "....................")
  ELSEIF nr = 2 THEN
    mapName = "Nacht-Arena"
    mapTheme = "night"
    CALL SetMapRow(1,  ".BB....~~..K...BB...")
    CALL SetMapRow(2,  ".BB....~~..W...BB.K.")
    CALL SetMapRow(3,  "...WW.....WWW.......")
    CALL SetMapRow(4,  "...W..BB...K..BB..~~")
    CALL SetMapRow(5,  ".K....BB......BB..~~")
    CALL SetMapRow(6,  "....W....GG..W......")
    CALL SetMapRow(7,  "....W....GG..W..K...")
    CALL SetMapRow(8,  "~~..BB...K...BB..W..")
    CALL SetMapRow(9,  "~~..BB..WWW..BB..WW.")
    CALL SetMapRow(10, ".....K.......~~.....")
    CALL SetMapRow(11, ".BB...W......~~..BB.")
    CALL SetMapRow(12, ".BB..............BB.")
  ELSEIF nr = 3 THEN
    mapName = "Turbo-Canyon"
    mapTheme = "canyon"
    CALL SetMapRow(1,  "BB.......SS.......BB")
    CALL SetMapRow(2,  "BB...W...SS...W...BB")
    CALL SetMapRow(3,  "BB..WW...SS...WW..BB")
    CALL SetMapRow(4,  ".....K..~SS~..K.....")
    CALL SetMapRow(5,  ".BB..W...SS...W..BB.")
    CALL SetMapRow(6,  ".BB....SSGGSS....BB.")
    CALL SetMapRow(7,  ".BB....SSGGSS....BB.")
    CALL SetMapRow(8,  ".BB..W...SS...W..BB.")
    CALL SetMapRow(9,  ".....K..~SS~..K.....")
    CALL SetMapRow(10, "BB..WW...SS...WW..BB")
    CALL SetMapRow(11, "BB...W........W...BB")
    CALL SetMapRow(12, "BB................BB")
  ELSEIF nr = 4 THEN
    mapName = "Schatten-Labyrinth"
    mapTheme = "night"
    CALL SetMapRow(1,  "BBBB..WW....WW..BBBB")
    CALL SetMapRow(2,  "BB.....K....K.....BB")
    CALL SetMapRow(3,  "B..~~...WWWW...~~..B")
    CALL SetMapRow(4,  "...~~.BB....BB.~~...")
    CALL SetMapRow(5,  ".WW...B..KK..B...WW.")
    CALL SetMapRow(6,  "....K....GG....K....")
    CALL SetMapRow(7,  "....K....GG....K....")
    CALL SetMapRow(8,  ".WW...B..KK..B...WW.")
    CALL SetMapRow(9,  "...~~.BB....BB.~~...")
    CALL SetMapRow(10, "B..~~...WWWW...~~..B")
    CALL SetMapRow(11, "BB................BB")
    CALL SetMapRow(12, "BBBB..WW....WW..BBBB")
  ELSE
    mapName = "Frost-Festung"
    mapTheme = "ice"
    CALL SetMapRow(1,  "..WW............WW..")
    CALL SetMapRow(2,  "..W..BB..SS..BB..W..")
    CALL SetMapRow(3,  "....KBB..SS..BBK....")
    CALL SetMapRow(4,  ".~~..WW..SS..WW..~~.")
    CALL SetMapRow(5,  ".~~..............~~.")
    CALL SetMapRow(6,  "....SSSS.GG.SSSS....")
    CALL SetMapRow(7,  "....SSSS.GG.SSSS....")
    CALL SetMapRow(8,  ".~~..............~~.")
    CALL SetMapRow(9,  ".~~..WW..SS..WW..~~.")
    CALL SetMapRow(10, "....KBB..SS..BBK....")
    CALL SetMapRow(11, "..W..BB......BB..W..")
    CALL SetMapRow(12, "..WW............WW..")
  END IF
  CALL SucheBrunnen()
END SUB

SUB SetMapRow(row, strVal)
  DIM c AS INTEGER, ch AS STRING, idx AS INTEGER
  FOR c = 1 TO MAP_W
    ch = "."
    IF c <= LEN(strVal) THEN ch = MID(strVal, c, 1)
    IF ch <> "." AND ch <> "W" AND ch <> "B" AND ch <> "K" AND ch <> "~" AND ch <> "G" AND ch <> "S" THEN ch = "."
    idx = (row - 1) * MAP_W + c
    mapT(idx) = ch
    crateHP(idx) = IIF(ch = "K", 48, 0)
  NEXT c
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
      outStr = outStr & GetTile(c, r)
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
    mapId = 3
    mapName = loadedName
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
' HILFSFUNKTIONEN UI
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
  ' Royal-Blauer Brawl-Menü-Hintergrund mit dezenten Kacheln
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
  ' Dunkle Kopfzeile im Brawl-Stil
  COLOR "#09142b"
  RECT 0, 54.0, 100, 8.0
  COLOR "#1e3a8a"
  RECT 0, 53.4, 100, 0.7
END SUB

SUB DrawBtn(rx, ry, rw, rh, bgCol, hiCol, txtCol, btnText, txOff)
  DIM hover AS INTEGER
  hover = HitRect(MOUSEX, MOUSEY, rx, ry, rw, rh)
  FILL
  ' Fetter schwarzer Comic-Rahmen + 3D-Schattenlippe
  COLOR "#09142b"
  RECT rx - 0.5, ry - 0.9, rw + 1.0, rh + 1.4
  COLOR IIF(hover = 1, hiCol, bgCol)
  RECT rx, ry, rw, rh
  ' Dezente helle Glanzkante oben
  COLOR "#ffffff"
  RECT rx + 0.5, ry + rh - 0.9, rw - 1.0, 0.55
  COLOR txtCol
  TEXT btnText, rx + txOff, ry + rh * 0.52
END SUB

' ============================================================
SUB StarteMatch()
  ' Kisten-HP vor Match wiederherstellen
  DIM idx AS INTEGER
  FOR idx = 1 TO MAP_W * MAP_H
    IF mapT(idx) = "K" THEN crateHP(idx) = 48
  NEXT idx
  pMaxHP = brHP(aktivBrawler) + upHP * 15
  pHP = pMaxHP
  pX = 50 : pY = 5.5 : pGems = 0 : pPow = 0
  pAmmo = 3 : pSuper = 0 : pDir = 1 : pCD = 0 : pResp = 0 : pHit = 0 : pHealTick = 0
  moveDirX = 0 : moveDirY = 1 : aimX = 0 : aimY = 1
  lastAimMX = MOUSEX : lastAimMY = MOUSEY : useMouseAim = 0
  statDmgDealt = 0 : statHealed = 0 : statDmgTaken = 0 : statKills = 0
  killMsg = "" : killTick = 0
  spawnTimer = 50 : countdown = 0 : holdOwner = 0
  sturm = 0 : sturmTick = 0

  bX(1) = 18 : bY(1) = 51 : bMaxHP(1) = BOT_MAX_HP : bHP(1) = BOT_MAX_HP : bG(1) = 0 : bPow(1) = 0 : bCD(1) = 35 : bResp(1) = 0 : bDir(1) = 1 : bHit(1) = 0 : bAlive(1) = 1 : bRev(1) = 0
  bX(2) = 82 : bY(2) = 51 : bMaxHP(2) = BOT_MAX_HP : bHP(2) = BOT_MAX_HP : bG(2) = 0 : bPow(2) = 0 : bCD(2) = 50 : bResp(2) = 0 : bDir(2) = -1 : bHit(2) = 0 : bAlive(2) = 1 : bRev(2) = 0

  FOR i = 1 TO MAX_JUWELEN
    gOn(i) = 0
  NEXT i
  FOR i = 1 TO MAX_SCHUSS
    sOn(i) = 0
  NEXT i
  FOR i = 1 TO 10
    fOn(i) = 0
    dOn(i) = 0
  NEXT i

  IF spielModus = 1 THEN
    CALL SpawnPickup(wellX, wellY, 1)
    CALL SpawnPickup(wellX - 6, wellY, 1)
    CALL SpawnPickup(wellX + 6, wellY, 1)
  ELSE
    CALL SpawnPickup(wellX, wellY, 2)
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
  lastDeltaXP = IIF(sieg = 1, 24 + statKills * 6, 10 + statKills * 4)
  xpPoints = xpPoints + lastDeltaXP
  WHILE xpPoints >= 100
    xpPoints = xpPoints - 100
    xpLevel = xpLevel + 1
  WEND
  trophaeen = MAX(0, trophaeen + dT)
  muenzen = muenzen + dC
  screen = 1
  IF sieg = 1 THEN
    SFX "win"
  ELSE
    SFX "error"
  END IF
END SUB

' ============================================================
' HAUPTMENÜ / LOBBY (IM ROYAL-BLAUEN BRAWL-STIL!)
' ============================================================
SUB UpdateLobby()
  IF clickOnce = 1 THEN
    IF HitRect(MOUSEX, MOUSEY, 66, 3.0, 30, 9.2) = 1 THEN
      CALL StarteMatch()
    ELSEIF HitRect(MOUSEX, MOUSEY, 4, 3.0, 28, 8.6) = 1 THEN
      screen = 3 : shopMsg = "" : SFX "click"
    ELSEIF HitRect(MOUSEX, MOUSEY, 35, 3.0, 28, 8.6) = 1 THEN
      screen = 4 : shopMsg = "" : SFX "click"
    ELSEIF HitRect(MOUSEX, MOUSEY, 4, 15.2, 22, 7.6) = 1 THEN
      spielModus = 1 : SFX "click"
    ELSEIF HitRect(MOUSEX, MOUSEY, 28, 15.2, 22, 7.6) = 1 THEN
      spielModus = 2 : SFX "click"
    ELSEIF HitRect(MOUSEX, MOUSEY, 52, 15.2, 22, 7.6) = 1 THEN
      CALL LadeMapPreset(IIF(mapId < MAX_MAPS, mapId + 1, 1))
      shopMsg = "🗺 Map " & mapId & "/" & MAX_MAPS & ": " & mapName : shopMsgTick = 75 : SFX "click"
    ELSEIF HitRect(MOUSEX, MOUSEY, 76, 15.2, 20, 7.6) = 1 THEN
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

  ' Kopfzeile
  COLOR "#facc15" : TEXT "⚔️ KIKI ARENA", 3.0, 58.0
  COLOR "#38bdf8" : TEXT "⭐ LVL " & xpLevel, 30, 58.0
  COLOR "#fde047" : TEXT "🏆 " & trophaeen, 49, 58.0
  COLOR "#fbbf24" : TEXT "🪙 " & muenzen, 66, 58.0
  COLOR "#93c5fd" : TEXT "🗺 " & mapName, 80, 58.0

  ' Linke Info-Karte: Aktiver Brawler & Stats
  COLOR "#09142b" : RECT 3.4, 25.4, 29.2, 26.2
  COLOR "#0e317a" : RECT 4.0, 26.0, 28.0, 25.0
  COLOR "#1565d8" : RECT 4.0, 45.2, 28.0, 5.8
  COLOR "#ffffff" : TEXT "HERO STATS", 9.0, 48.1
  COLOR "#0c265c" : RECT 5.5, 39.2, 25.0, 4.6
  COLOR "#4ade80" : TEXT "❤ HP: " & (brHP(aktivBrawler) + upHP * 15), 7.5, 41.5
  COLOR "#0c265c" : RECT 5.5, 33.4, 25.0, 4.6
  COLOR "#f472b6" : TEXT "⚔ DMG: " & (brDmg(aktivBrawler) + upDmg * 5), 7.5, 35.7
  COLOR "#0c265c" : RECT 5.5, 27.6, 25.0, 4.6
  COLOR "#fde047" : TEXT "⚡ " & brSuperTxt(aktivBrawler), 7.0, 29.9

  ' Mitte: Große Brawler-Showcase-Karte
  COLOR "#09142b" : RECT 34.4, 25.4, 31.2, 26.2
  COLOR "#1565d8" : RECT 35.0, 26.0, 30.0, 25.0
  COLOR "#0e317a" : RECT 35.6, 26.6, 28.8, 6.2
  COLOR "#38bdf8" : ELLIPSE 50, 34.0, 7.6, 2.3
  COLOR "#09142b" : ELLIPSE 50, 34.0, 6.0, 1.7
  DRAWIMAGE brImg(aktivBrawler), 50, 41.0 + SIN(tick * 0.12) * 0.8, 16.5
  COLOR "#ffffff" : TEXT brName(aktivBrawler), 44.0, 29.7

  ' Rechte Karte: Aktuelle Map & Event-Info
  COLOR "#09142b" : RECT 67.4, 25.4, 29.2, 26.2
  COLOR "#0e317a" : RECT 68.0, 26.0, 28.0, 25.0
  COLOR IIF(spielModus = 1, "#9333ea", "#16a34a") : RECT 68.0, 45.2, 28.0, 5.8
  COLOR "#ffffff" : TEXT IIF(spielModus = 1, "💎 JUWELENJAGD", "☠️ SHOWDOWN"), 71.0, 48.1
  COLOR "#93c5fd" : TEXT "Map " & mapId & "/" & MAX_MAPS & ":", 70.0, 41.5
  COLOR "#fde047" : TEXT mapName, 70.0, 37.5
  COLOR "#e5e7eb" : TEXT "Theme: " & UCASE(mapTheme), 70.0, 33.0
  COLOR "#cbd5e1" : TEXT "Steuerung: ←↑↓→ + Maus", 69.5, 28.5

  ' Event- & Map-Leiste
  CALL DrawBtn(4, 15.2, 22, 7.6, IIF(spielModus = 1, "#9333ea", "#1e3a8a"), "#a855f7", "#fff", "💎 JUWELEN", 3.5)
  CALL DrawBtn(28, 15.2, 22, 7.6, IIF(spielModus = 2, "#16a34a", "#1e3a8a"), "#22c55e", "#fff", "☠️ SHOWDOWN", 2.4)
  CALL DrawBtn(52, 15.2, 22, 7.6, "#0284c7", "#38bdf8", "#fff", "🗺 MAP " & mapId & "/" & MAX_MAPS, 4.0)
  CALL DrawBtn(76, 15.2, 20, 7.6, "#ea580c", "#fb923c", "#fff", "🛠 EDITOR", 3.5)

  ' Untere Brawl-Hauptbuttons
  CALL DrawBtn(4, 3.0, 28, 8.6, "#2563eb", "#3b82f6", "#fff", "🦸 BRAWLER (12)", 3.5)
  CALL DrawBtn(35, 3.0, 28, 8.6, "#dc2626", "#ef4444", "#fff", "🛒 SHOP", 8.0)
  CALL DrawBtn(66, 3.0, 30, 9.2, "#facc15", "#fde047", "#09142b", "▶ SPIELEN", 7.8)

  IF shopMsgTick > 0 THEN
    COLOR "#09142b" : RECT 22, 23.0, 56, 4.2
    COLOR "#fde047" : TEXT shopMsg, 26, 25.1
  END IF
END SUB

' ============================================================
' BRAWLER-AUSWAHL & SHOP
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
        bx = 6 + (slot - 1) * 31
        IF HitRect(MOUSEX, MOUSEY, bx + 2, 10, 22, 8.5) = 1 THEN
          IF brOwn(bi) = 1 THEN
            aktivBrawler = bi : shopMsg = brName(bi) & " ausgewählt!" : shopMsgTick = 70 : SFX "click"
          ELSEIF trophaeen >= brCostTr(bi) THEN
            brOwn(bi) = 1 : aktivBrawler = bi : shopMsg = "🎉 " & brName(bi) & " freigeschaltet!" : shopMsgTick = 110 : SFX "win"
          ELSEIF muenzen >= brCostCoins(bi) THEN
            muenzen = muenzen - brCostCoins(bi) : brOwn(bi) = 1 : aktivBrawler = bi
            shopMsg = "🎉 " & brName(bi) & " gekauft!" : shopMsgTick = 110 : SFX "win"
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
      ' Grüne HP- & Pink-DMG-Pill im Brawl-Stats-Stil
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
      ELSE
        shopMsg = "Braucht 35🪙!" : shopMsgTick = 80 : SFX "error"
      END IF
    ELSEIF HitRect(MOUSEX, MOUSEY, 29.5, 21.0, 17, 8) = 1 THEN
      IF upDmg >= 5 THEN
        shopMsg = "Schaden schon MAX!" : shopMsgTick = 80 : SFX "error"
      ELSEIF muenzen >= 45 THEN
        muenzen = muenzen - 45 : upDmg = upDmg + 1 : shopMsg = "⚔ +5 DMG gekauft!" : shopMsgTick = 95 : SFX "powerup"
      ELSE
        shopMsg = "Braucht 45🪙!" : shopMsgTick = 80 : SFX "error"
      END IF
    ELSEIF HitRect(MOUSEX, MOUSEY, 52.5, 21.0, 17, 8) = 1 THEN
      IF upSpd >= 4 THEN
        shopMsg = "Turbo schon MAX!" : shopMsgTick = 80 : SFX "error"
      ELSEIF muenzen >= 40 THEN
        muenzen = muenzen - 40 : upSpd = upSpd + 1 : shopMsg = "👟 +Turbo-Tempo gekauft!" : shopMsgTick = 95 : SFX "powerup"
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
    COLOR "#fef3c7" : TEXT "Sammle 🏆 und 🪙 in Juwelenjagd & Showdown!", 24, 9.0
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

  ' Kopfzeile: Sieg / Niederlage + Trophäen-Delta
  COLOR IIF(endWin = 1, "#fde047", "#f87171") : TEXT endTitel, 4.0, 58.0
  COLOR "#fde047" : TEXT "🏆 " & IIF(lastDeltaT >= 0, "+" & lastDeltaT, "" & lastDeltaT) & "   (Gesamt: " & trophaeen & ")", 58.0, 58.0

  ' Linke Spalte: Brawler-Karte mit Rang & Trophäen-Balken (wie im Original!)
  COLOR "#09142b" : RECT 3.4, 3.0, 31.6, 48.6
  COLOR "#1565d8" : RECT 4.0, 3.6, 30.4, 47.4
  COLOR "#0e317a" : RECT 4.0, 3.6, 30.4, 13.0
  DRAWIMAGE brImg(aktivBrawler), 19.2, 33.5, 19.5
  COLOR "#ffffff" : TEXT brName(aktivBrawler), 13.5, 13.2
  COLOR "#09142b" : RECT 6.5, 6.4, 25.4, 3.8
  COLOR "#facc15" : RECT 7.0, 6.9, 24.4 * MIN(1, (trophaeen MOD 100) / 100 + 0.1), 2.8
  COLOR "#09142b" : TEXT "RANG " & (INT(trophaeen / 25) + 1) & " · 🏆 " & trophaeen, 9.5, 8.3

  ' Mitte oben: EXPERIENCE / XP-Karte
  COLOR "#09142b" : RECT 37.4, 34.4, 29.2, 17.2
  COLOR "#0e317a" : RECT 38.0, 35.0, 28.0, 16.0
  COLOR "#1565d8" : RECT 38.0, 45.6, 28.0, 5.4
  COLOR "#ffffff" : TEXT "EXPERIENCE", 43.5, 48.3
  COLOR "#38bdf8" : TEXT "⭐ LVL " & xpLevel & "  (+" & lastDeltaXP & " XP)", 41.0, 42.0
  COLOR "#09142b" : RECT 40.0, 37.0, 24.0, 3.2
  COLOR "#38bdf8" : RECT 40.4, 37.4, 23.2 * (xpPoints / 100), 2.4

  ' Mitte unten: BELOHNUNG / REWARDS
  COLOR "#09142b" : RECT 37.4, 14.4, 29.2, 17.6
  COLOR "#0e317a" : RECT 38.0, 15.0, 28.0, 16.4
  COLOR "#1565d8" : RECT 38.0, 26.0, 28.0, 5.4
  COLOR "#ffffff" : TEXT "BELOHNUNG", 44.0, 28.7
  COLOR "#fde047" : TEXT "+" & lastDeltaC & " 🪙  Münzen", 42.5, 22.0
  COLOR "#93c5fd" : TEXT "Gesamt: " & muenzen & " 🪙", 42.5, 17.6

  ' Rechte Spalte: MATCH STATS (Schaden, Heilung, Erlitten, Kills)
  COLOR "#09142b" : RECT 68.4, 14.4, 28.2, 37.2
  COLOR "#0e317a" : RECT 69.0, 15.0, 27.0, 36.0
  COLOR "#1565d8" : RECT 69.0, 45.6, 27.0, 5.4
  COLOR "#ffffff" : TEXT "📊 STATS", 76.5, 48.3
  COLOR "#93c5fd" : TEXT "SCHADEN:", 71.5, 41.8
  COLOR "#ffffff" : TEXT "" & statDmgDealt, 71.5, 38.0
  COLOR "#4ade80" : TEXT "HEILUNG:", 71.5, 33.2
  COLOR "#ffffff" : TEXT "" & statHealed, 71.5, 29.4
  COLOR "#f87171" : TEXT "ERLITTEN:", 71.5, 24.6
  COLOR "#ffffff" : TEXT "" & statDmgTaken, 71.5, 20.8
  COLOR "#fde047" : TEXT "KILLS: " & statKills, 71.5, 16.8

  ' Unten rechts: Gelber NOCHMAL + Blauer MENÜ Button
  CALL DrawBtn(38, 3.0, 28, 8.8, "#facc15", "#fde047", "#09142b", "▶ NOCHMAL", 6.2)
  CALL DrawBtn(69, 3.0, 27, 8.8, "#2563eb", "#3b82f6", "#fff", "🏠 MENÜ", 6.5)
END SUB

' ============================================================
' INTERAKTIVER MAP-EDITOR (SCREEN 5)
' ============================================================
SUB UpdateMapEditor()
  IF clickOnce = 1 THEN
    ' Kopfzeile
    IF HitRect(MOUSEX, MOUSEY, 1.5, 55.2, 13.5, 5.6) = 1 THEN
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
      mapName = "Eigene Arena"
      CALL SucheBrunnen()
      SFX "click"
      EXIT SUB
    END IF
    IF HitRect(MOUSEX, MOUSEY, 61.5, 55.2, 8.5, 5.6) = 1 THEN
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
      CALL SucheBrunnen()
      CALL StarteMatch()
      EXIT SUB
    END IF

    ' Pinsel-Palette unten (7 Werkzeuge)
    IF HitRect(MOUSEX, MOUSEY, 2.0, 1.2, 12.8, 5.8) = 1 THEN edBrush = "." : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 15.8, 1.2, 12.8, 5.8) = 1 THEN edBrush = "W" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 29.6, 1.2, 12.8, 5.8) = 1 THEN edBrush = "B" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 43.4, 1.2, 12.8, 5.8) = 1 THEN edBrush = "K" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 57.2, 1.2, 12.8, 5.8) = 1 THEN edBrush = "~" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 71.0, 1.2, 12.8, 5.8) = 1 THEN edBrush = "G" : SFX "click"
    IF HitRect(MOUSEX, MOUSEY, 84.8, 1.2, 13.2, 5.8) = 1 THEN edBrush = "S" : SFX "click"
  END IF

  ' Klicken & Ziehen auf dem 20×12 Raster (x=5..95, y=8.5..53.5)
  IF MOUSEBTN = 1 THEN
    IF HitRect(MOUSEX, MOUSEY, 5.0, 8.5, 90.0, 45.0) = 1 THEN
      DIM ec AS INTEGER, er AS INTEGER, eIdx AS INTEGER, sIdx AS INTEGER
      ec = MAX(1, MIN(MAP_W, INT((MOUSEX - 5.0) / 4.5) + 1))
      er = MAX(1, MIN(MAP_H, MAP_H - INT((MOUSEY - 8.5) / 3.75)))
      eIdx = (er - 1) * MAP_W + ec
      mapT(eIdx) = edBrush
      crateHP(eIdx) = IIF(edBrush = "K", 48, 0)
      IF edSym = 1 THEN
        sIdx = (MAP_H - er) * MAP_W + (MAP_W - ec + 1)
        mapT(sIdx) = edBrush
        crateHP(sIdx) = IIF(edBrush = "K", 48, 0)
      END IF
      mapName = "Eigene Arena"
    END IF
  END IF

  IF KEYDOWN("m") THEN screen = 2
END SUB

SUB MaleMapEditor()
  CLS
  CALL MaleBrawlBg()

  ' Kopfzeile
  CALL DrawBtn(1.5, 55.2, 13.5, 5.6, "#334155", "#475569", "#fff", "◀ MENÜ", 1.8)
  CALL DrawBtn(16.0, 55.2, 16.5, 5.6, "#0284c7", "#38bdf8", "#fff", "🎨 " & UCASE(mapTheme), 2.0)
  CALL DrawBtn(33.5, 55.2, 14.5, 5.6, IIF(edSym = 1, "#16a34a", "#475569"), "#22c55e", "#fff", IIF(edSym = 1, "⚖ SYM: AN", "⚖ SYM: AUS"), 1.5)
  CALL DrawBtn(49.0, 55.2, 11.5, 5.6, "#dc2626", "#ef4444", "#fff", "🧹 LEER", 1.5)
  CALL DrawBtn(61.5, 55.2, 8.5, 5.6, "#0d9488", "#2dd4bf", "#fff", "💾", 2.8)
  CALL DrawBtn(71.0, 55.2, 8.5, 5.6, "#6366f1", "#818cf8", "#fff", "📂", 2.8)
  CALL DrawBtn(80.5, 55.2, 18.0, 5.6, "#facc15", "#fde047", "#09142b", "▶ TESTEN", 3.5)

  ' Spielfeld-Rahmen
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
        COLOR "#d97706"
        RECT tx + 0.4, ty + 0.4, 3.7, 2.95
        COLOR "#fde047"
        RECT tx + 1.2, ty + 1.0, 2.1, 1.75
      ELSEIF ch = "~" THEN
        COLOR "#0ea5e9"
        RECT tx + 0.2, ty + 0.2, 4.1, 3.35
      ELSEIF ch = "G" THEN
        COLOR "#9333ea"
        ELLIPSE tx + 2.25, ty + 1.88, 1.6, 1.4
      ELSEIF ch = "S" THEN
        COLOR "#22c55e"
        RECT tx + 0.25, ty + 0.25, 4.0, 3.25
        COLOR "#bbf7d0"
        RECT tx + 1.4, ty + 1.1, 1.7, 1.5
      END IF
    NEXT c
  NEXT r

  ' Hover-Cursor im Raster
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

  ' Untere Werkzeug-Leiste
  COLOR "#09142b" : RECT 0, 0, 100, 8.0
  CALL DrawBtn(2.0, 1.2, 12.8, 5.8, IIF(edBrush = ".", "#facc15", "#1e3a8a"), "#3b82f6", IIF(edBrush = ".", "#09142b", "#fff"), "⬜ BODEN", 1.2)
  CALL DrawBtn(15.8, 1.2, 12.8, 5.8, IIF(edBrush = "W", "#facc15", "#0d9488"), "#14b8a6", IIF(edBrush = "W", "#09142b", "#fff"), "🧱 MAUER", 1.2)
  CALL DrawBtn(29.6, 1.2, 12.8, 5.8, IIF(edBrush = "B", "#facc15", "#db2777"), "#ec4899", IIF(edBrush = "B", "#09142b", "#fff"), "🌿 BUSCH", 1.2)
  CALL DrawBtn(43.4, 1.2, 12.8, 5.8, IIF(edBrush = "K", "#facc15", "#b45309"), "#d97706", IIF(edBrush = "K", "#09142b", "#fff"), "📦 KISTE", 1.4)
  CALL DrawBtn(57.2, 1.2, 12.8, 5.8, IIF(edBrush = "~", "#facc15", "#0284c7"), "#38bdf8", IIF(edBrush = "~", "#09142b", "#fff"), "💧 SEE", 2.0)
  CALL DrawBtn(71.0, 1.2, 12.8, 5.8, IIF(edBrush = "G", "#facc15", "#7e22ce"), "#a855f7", IIF(edBrush = "G", "#09142b", "#fff"), "💎 GEM", 2.0)
  CALL DrawBtn(84.8, 1.2, 13.2, 5.8, IIF(edBrush = "S", "#facc15", "#16a34a"), "#22c55e", IIF(edBrush = "S", "#09142b", "#fff"), "⚡ TURBO", 1.4)

  IF shopMsgTick > 0 THEN
    COLOR "#09142b" : RECT 28, 48.0, 44, 4.6
    COLOR "#fde047" : TEXT shopMsg, 32, 50.3
  END IF
END SUB

' ============================================================
' GAMEPLAY + TILE-KOLLISION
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
  FOR di = 1 TO 10
    IF dOn(di) = 0 THEN
      dOn(di) = 1 : dX(di) = dx : dY(di) = dy : dLife(di) = 18 : dTxt(di) = txt : dCol(di) = col
      EXIT SUB
    END IF
  NEXT di
END SUB

SUB UpdateSpieler()
  IF pResp > 0 THEN
    pResp = pResp - 1
    IF pResp = 0 THEN
      pX = 50 : pY = 5.5 : pHP = pMaxHP : pAmmo = 3
    END IF
    EXIT SUB
  END IF

  IF pHit > 0 THEN pHit = pHit - 1
  IF pCD > 0 THEN pCD = pCD - 1
  IF pAmmo < 3 THEN pAmmo = MIN(3, pAmmo + 0.045)

  DIM tempo AS DOUBLE, dx AS DOUBLE, dy AS DOUBLE, vecLen AS DOUBLE, nx AS DOUBLE, ny AS DOUBLE
  tempo = brSpd(aktivBrawler) + upSpd * 0.12
  IF WorldTile(pX, pY) = "S" THEN tempo = tempo * 1.38
  dx = 0 : dy = 0
  IF KEYDOWN("left") THEN dx = dx - 1
  IF KEYDOWN("right") THEN dx = dx + 1
  IF KEYDOWN("up") THEN dy = dy + 1
  IF KEYDOWN("down") THEN dy = dy - 1

  IF dx <> 0 OR dy <> 0 THEN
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

  ' Zielrichtung bestimmen: Maus (360° inkl. diagonal!) ODER Auto-Aim / diagonale Laufrichtung
  IF ABS(MOUSEX - lastAimMX) > 0.3 OR ABS(MOUSEY - lastAimMY) > 0.3 OR MOUSEBTN = 1 THEN
    useMouseAim = 1
    lastAimMX = MOUSEX : lastAimMY = MOUSEY
  END IF

  IF useMouseAim = 1 THEN
    aimX = MOUSEX - pX
    aimY = MOUSEY - pY
  ELSE
    ' Brawl-Stars Auto-Aim: nächster sichtbarer Bot, sonst aktuelle (auch diagonale!) Laufrichtung
    aimX = moveDirX : aimY = moveDirY
    DIM bestBi AS INTEGER, bestDist AS DOUBLE, biA AS INTEGER, dA AS DOUBLE, botVis AS INTEGER
    bestBi = 0 : bestDist = 48
    FOR biA = 1 TO MAX_BOTS
      IF bAlive(biA) = 1 AND bResp(biA) = 0 THEN
        dA = SQR((bX(biA) - pX) ^ 2 + (bY(biA) - pY) ^ 2)
        botVis = IIF(ImBusch(bX(biA), bY(biA)) = 0 OR dA < 14 OR bRev(biA) > 0, 1, 0)
        IF botVis = 1 AND dA < bestDist THEN
          bestDist = dA : bestBi = biA
        END IF
      END IF
    NEXT biA
    IF bestBi > 0 THEN
      aimX = bX(bestBi) - pX
      aimY = bY(bestBi) - pY
    END IF
  END IF

  IF aimX < -0.5 THEN pDir = -1
  IF aimX > 0.5 THEN pDir = 1

  DIM pDmgNow AS INTEGER, hasSplash AS INTEGER, pStyle AS INTEGER, pBounce AS INTEGER
  pDmgNow = brDmg(aktivBrawler) + upDmg * 5 + pPow * 5
  pStyle = brStyle(aktivBrawler)
  hasSplash = IIF(pStyle = 3, 1, 0)
  pBounce = IIF(pStyle = 6, 2, 0)

  ' Schießen (Linksklick = 360° Maus-Zielen, Leertaste = Auto-Aim / Laufrichtung wenn SUPER noch lädt!)
  DIM fireNow AS INTEGER
  fireNow = 0
  IF MOUSEBTN = 1 THEN fireNow = 1
  IF KEYDOWN("space") AND pSuper < 100 THEN fireNow = 1
  IF fireNow = 1 AND pCD = 0 AND pAmmo >= 1 THEN
    IF pStyle = 2 THEN
      ' 3er-Fächer (STEIN, KITSUNE, ONI)
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow, -14, 0, 0)
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow, 0, 0, 0)
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow, 14, 0, 0)
    ELSEIF pStyle = 4 THEN
      ' Nahkampf-Welle (KÄPT'N, TIGRO): breiter 3er-Schwung!
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow, -22, 0, 0)
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow + 4, 0, 0, 0)
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow, 22, 0, 0)
    ELSEIF pStyle = 5 THEN
      ' Doppel-Laser (SCHATTEN): zwei enge Hochgeschwindigkeits-Strahlen!
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow, -4, 0, 0)
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow, 4, 0, 0)
    ELSEIF aktivBrawler = 5 THEN
      ' TENGU: wirft 2 explosive Laternen!
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow, -10, 1, 0)
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow, 10, 1, 0)
    ELSE
      CALL FeuerRichtung(1, pX, pY, aimX, aimY, 0, pDmgNow, 0, hasSplash, pBounce)
    END IF
    pAmmo = pAmmo - 1
    pCD = IIF(pStyle = 2 OR pStyle = 4, 7, 5)
    pHealTick = 0
    SFX "laser"
  END IF

  IF KEYDOWN("space") AND pSuper >= 100 THEN
    DIM k AS INTEGER
    IF aktivBrawler = 2 OR aktivBrawler = 9 OR aktivBrawler = 11 THEN
      ' 360°-Ring (STEIN, ONI, TIGRO)
      FOR k = 0 TO 7
        CALL FeuerRichtung(1, pX, pY, COS(k * 45), SIN(k * 45), 1, pDmgNow + 10, 0, 0, 0)
      NEXT k
    ELSEIF aktivBrawler = 4 OR aktivBrawler = 10 THEN
      ' Abprall-Super (KÄPT'N Geister-Kugel / BOSS-BOT Abprall-Salve)
      FOR k = -1 TO 1
        CALL FeuerRichtung(1, pX, pY, aimX, aimY, 1, pDmgNow + 12, k * 14, 0, 4)
      NEXT k
    ELSEIF aktivBrawler = 7 THEN
      ' KITSUNE: 7er-Fuchs-Salve
      FOR k = -3 TO 3
        CALL FeuerRichtung(1, pX, pY, aimX, aimY, 1, pDmgNow + 4, k * 9, 0, 0)
      NEXT k
    ELSEIF aktivBrawler = 8 THEN
      ' SCHATTEN: 6er-Laser-Salve
      FOR k = -2 TO 3
        CALL FeuerRichtung(1, pX, pY, aimX, aimY, 1, pDmgNow + 6, (k - 0.5) * 6, 0, 0)
      NEXT k
    ELSE
      ' 5er-Fächer (BLITZ, FUNKE, TENGU, MEISTER, KÜRBIS)
      FOR k = -2 TO 2
        CALL FeuerRichtung(1, pX, pY, aimX, aimY, 1, pDmgNow + IIF(hasSplash = 1, 12, 8), k * 13, hasSplash, 0)
      NEXT k
    END IF
    pSuper = 0 : pHealTick = 0
    CALL AddFx(pX, pY, "#ffcf40")
    SFX "powerup"
  END IF
END SUB

SUB UpdateBots()
  DIM bi AS INTEGER, tx AS DOUBLE, ty AS DOUBLE, bestD AS DOUBLE, gi AS INTEGER
  DIM d AS DOUBLE, nx AS DOUBLE, ny AS DOUBLE, distP AS DOUBLE
  DIM foundGem AS INTEGER, dxB AS DOUBLE, dyB AS DOUBLE, altY AS DOUBLE, altX AS DOUBLE
  FOR bi = 1 TO MAX_BOTS
    IF bAlive(bi) = 1 THEN
      IF bResp(bi) > 0 THEN
        bResp(bi) = bResp(bi) - 1
        IF bResp(bi) = 0 THEN
          bX(bi) = IIF(bi = 1, 18, 82) : bY(bi) = 51 : bHP(bi) = bMaxHP(bi)
        END IF
      ELSE
        IF bHit(bi) > 0 THEN bHit(bi) = bHit(bi) - 1
        IF bCD(bi) > 0 THEN bCD(bi) = bCD(bi) - 1
        IF bRev(bi) > 0 THEN bRev(bi) = bRev(bi) - 1

        ' 1) Nächstes Juwel / Power-Cube suchen
        foundGem = 0 : tx = pX : ty = pY : bestD = 999
        FOR gi = 1 TO MAX_JUWELEN
          IF gOn(gi) = 1 THEN
            d = SQR((gX(gi) - bX(bi)) ^ 2 + (gY(gi) - bY(bi)) ^ 2)
            IF d < bestD THEN
              bestD = d : tx = gX(gi) : ty = gY(gi) : foundGem = 1
            END IF
          END IF
        NEXT gi

        ' 2) Kein Juwel frei / Showdown: Spieler aktiv jagen + umkreisen (nie stillstehen!)
        distP = SQR((pX - bX(bi)) ^ 2 + (pY - bY(bi)) ^ 2)
        IF spielModus = 1 AND bG(bi) >= 5 THEN
          tx = IIF(bi = 1, 18, 82) + SIN(tick * 0.06 + bi) * 8
          ty = 48 + COS(tick * 0.05 + bi) * 5
        ELSEIF foundGem = 0 OR (spielModus = 2 AND bestD > 28) THEN
          tx = pX + SIN(tick * 0.055 + bi * 2.4) * 18
          ty = pY + COS(tick * 0.045 + bi * 2.4) * 14
        END IF

        tx = MAX(6 + sturm, MIN(94 - sturm, tx))
        ty = MAX(6 + sturm * 0.55, MIN(54 - sturm * 0.55, ty))

        dxB = tx - bX(bi) : dyB = ty - bY(bi)
        d = SQR(dxB * dxB + dyB * dyB)
        IF d > 1.5 THEN
          nx = MAX(3.5 + sturm * 0.6, MIN(96.5 - sturm * 0.6, bX(bi) + (dxB / d) * BOT_TEMPO))
          ny = MAX(3.5 + sturm * 0.4, MIN(55.5 - sturm * 0.4, bY(bi) + (dyB / d) * BOT_TEMPO))

          IF BlockiertGehen(nx, bY(bi)) = 0 THEN
            bX(bi) = nx
          ELSE
            ' Smart um Hindernis herum ausweichen (hoch ODER runter!)
            altY = bY(bi) + IIF(dyB >= 0, BOT_TEMPO, -BOT_TEMPO)
            IF BlockiertGehen(bX(bi), altY) = 0 THEN
              bY(bi) = MAX(3.5, MIN(55.5, altY))
            ELSEIF BlockiertGehen(bX(bi), bY(bi) - IIF(dyB >= 0, BOT_TEMPO, -BOT_TEMPO)) = 0 THEN
              bY(bi) = MAX(3.5, MIN(55.5, bY(bi) - IIF(dyB >= 0, BOT_TEMPO, -BOT_TEMPO)))
            END IF
          END IF

          IF BlockiertGehen(bX(bi), ny) = 0 THEN
            bY(bi) = ny
          ELSE
            ' Smart seitlich um Hindernis herum (links ODER rechts!)
            altX = bX(bi) + IIF(dxB >= 0, BOT_TEMPO, -BOT_TEMPO)
            IF BlockiertGehen(altX, bY(bi)) = 0 THEN
              bX(bi) = MAX(3.5, MIN(96.5, altX))
            ELSEIF BlockiertGehen(bX(bi) - IIF(dxB >= 0, BOT_TEMPO, -BOT_TEMPO), bY(bi)) = 0 THEN
              bX(bi) = MAX(3.5, MIN(96.5, bX(bi) - IIF(dxB >= 0, BOT_TEMPO, -BOT_TEMPO)))
            END IF
          END IF

          IF tx < bX(bi) - 0.5 THEN bDir(bi) = -1
          IF tx > bX(bi) + 0.5 THEN bDir(bi) = 1
        END IF

        IF pResp = 0 THEN
          DIM versteckt AS INTEGER
          versteckt = IIF(ImBusch(pX, pY) = 1 AND distP > 13, 1, 0)
          IF versteckt = 0 AND distP < 44 AND bCD(bi) = 0 THEN
            CALL FeuerRichtung(2, bX(bi), bY(bi), pX - bX(bi) + (RND - 0.5) * 5, pY - bY(bi) + (RND - 0.5) * 5, 0, 15 + bPow(bi) * 3, 0, 0, 0)
            bRev(bi) = 25
            bCD(bi) = 40 + INT(RND * 22)
          END IF
        END IF
      END IF
    END IF
  NEXT bi
END SUB

SUB FeuerRichtung(owner, sx, sy, dx, dy, istSuper, dmg, rotDeg, splash, bounce)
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
  IF owner = 2 THEN spd = KUGEL_TEMPO * 0.65
  FOR si = 1 TO MAX_SCHUSS
    IF sOn(si) = 0 THEN
      sOn(si) = 1 : sOwn(si) = owner
      sX(si) = sx + (rx / d) * 2.6 : sY(si) = sy + (ry / d) * 2.6
      sVX(si) = (rx / d) * spd : sVY(si) = (ry / d) * spd
      sSup(si) = istSuper : sDmg(si) = dmg : sSplash(si) = splash : sBounce(si) = bounce
      sLife(si) = IIF(istSuper = 1 OR bounce > 0, 34, 26)
      EXIT SUB
    END IF
  NEXT si
END SUB

SUB SplashExplosion(ex, ey, dmg)
  DIM bi AS INTEGER, d AS DOUBLE, spDmg AS INTEGER
  spDmg = MAX(6, INT(dmg * 0.5))
  CALL AddFx(ex, ey, "#f97316")
  FOR bi = 1 TO MAX_BOTS
    IF bAlive(bi) = 1 AND bResp(bi) = 0 THEN
      d = SQR((ex - bX(bi)) ^ 2 + (ey - (bY(bi) + 0.5)) ^ 2)
      IF d < 9.5 THEN
        bHP(bi) = bHP(bi) - spDmg : bHit(bi) = 6 : bRev(bi) = 30
        CALL AddDmg(bX(bi), bY(bi) + 4.5, "-" & spDmg, "#fb923c")
        IF bHP(bi) <= 0 THEN
          CALL BotBesiegt(bi)
        END IF
      END IF
    END IF
  NEXT bi
END SUB

SUB BotBesiegt(bi)
  CALL AddFx(bX(bi), bY(bi), "#e879f9")
  SFX "explosion"
  statKills = statKills + 1
  killMsg = "💥 " & brName(aktivBrawler) & " hat BOT " & bi & " besiegt!"
  killTick = 80
  IF spielModus = 1 THEN
    CALL DropPickups(bX(bi), bY(bi), bG(bi), 1)
    bG(bi) = 0 : bResp(bi) = 95
  ELSE
    CALL DropPickups(bX(bi), bY(bi), 1, 2)
    bAlive(bi) = 0
  END IF
END SUB

SUB UpdateSchuesse()
  DIM si AS INTEGER, subStep AS INTEGER, bi AS INTEGER, d AS DOUBLE, t AS STRING, col AS INTEGER, row AS INTEGER, idx AS INTEGER
  DIM kbX AS DOUBLE, kbY AS DOUBLE, vLen AS DOUBLE
  FOR si = 1 TO MAX_SCHUSS
    IF sOn(si) = 1 THEN
      sLife(si) = sLife(si) - 1
      ' 2x Sub-Stepping pro Frame: kein Durchfliegen durch Gegner, Kisten oder Ecken!
      FOR subStep = 1 TO 2
        IF sOn(si) = 1 THEN
          sX(si) = sX(si) + sVX(si) * 0.5
          sY(si) = sY(si) + sVY(si) * 0.5

          col = INT(sX(si) / TILE) + 1
          row = MAP_H - INT(sY(si) / TILE)
          t = GetTile(col, row)

          IF (t = "W" OR sX(si) < 1 OR sX(si) > 99 OR sY(si) < 1 OR sY(si) > 59) AND sBounce(si) > 0 AND sLife(si) > 0 THEN
            sBounce(si) = sBounce(si) - 1
            sX(si) = sX(si) - sVX(si) * 0.5
            sY(si) = sY(si) - sVY(si) * 0.5
            IF sX(si) < 2 OR sX(si) > 98 OR WorldTile(sX(si) + sVX(si) * 0.6, sY(si)) = "W" THEN
              sVX(si) = -sVX(si)
            ELSE
              sVY(si) = -sVY(si)
            END IF
            CALL AddFx(sX(si), sY(si), "#22d3ee")
            SFX "click"
          ELSEIF t = "W" OR sX(si) < 1 OR sX(si) > 99 OR sY(si) < 1 OR sY(si) > 59 OR sLife(si) <= 0 THEN
            IF sSplash(si) = 1 AND sOwn(si) = 1 THEN CALL SplashExplosion(sX(si), sY(si), sDmg(si))
            CALL AddFx(sX(si), sY(si), "#ffd166")
            sOn(si) = 0
          ELSEIF t = "K" THEN
            idx = (row - 1) * MAP_W + col
            IF spielModus = 2 THEN
              crateHP(idx) = crateHP(idx) - sDmg(si)
              CALL AddDmg(sX(si), sY(si) + 2, "-" & sDmg(si), "#fde047")
              IF crateHP(idx) <= 0 THEN
                mapT(idx) = "."
                CALL SpawnPickup((col - 0.5) * TILE, (MAP_H - row + 0.5) * TILE, 2)
                SFX "explosion"
              END IF
            END IF
            IF sSplash(si) = 1 AND sOwn(si) = 1 THEN CALL SplashExplosion(sX(si), sY(si), sDmg(si))
            CALL AddFx(sX(si), sY(si), "#ffd166")
            sOn(si) = 0
          ELSEIF sOwn(si) = 1 THEN
            FOR bi = 1 TO MAX_BOTS
              IF bAlive(bi) = 1 AND bResp(bi) = 0 AND sOn(si) = 1 THEN
                d = SQR((sX(si) - bX(bi)) ^ 2 + (sY(si) - (bY(bi) + 0.5)) ^ 2)
                IF d < 5.4 THEN
                  bHP(bi) = bHP(bi) - sDmg(si)
                  statDmgDealt = statDmgDealt + sDmg(si)
                  bHit(bi) = 6 : bRev(bi) = 35
                  IF sSup(si) = 0 THEN pSuper = MIN(100, pSuper + 26)
                  ' Knockback-Rückstoß in Schussrichtung!
                  vLen = MAX(0.1, SQR(sVX(si) ^ 2 + sVY(si) ^ 2))
                  kbX = MAX(3.5, MIN(96.5, bX(bi) + (sVX(si) / vLen) * 1.5))
                  kbY = MAX(3.5, MIN(55.5, bY(bi) + (sVY(si) / vLen) * 1.5))
                  IF BlockiertGehen(kbX, bY(bi)) = 0 THEN bX(bi) = kbX
                  IF BlockiertGehen(bX(bi), kbY) = 0 THEN bY(bi) = kbY
                  CALL AddFx(bX(bi), bY(bi), "#ff8a3d")
                  CALL AddDmg(bX(bi), bY(bi) + 3.8, "-" & sDmg(si), "#fef08a")
                  SFX "hit"
                  sOn(si) = 0
                  IF bHP(bi) <= 0 THEN
                    CALL BotBesiegt(bi)
                  ELSEIF sSplash(si) = 1 THEN
                    CALL SplashExplosion(sX(si), sY(si), sDmg(si))
                  END IF
                END IF
              END IF
            NEXT bi
          ELSE
            IF pResp = 0 THEN
              d = SQR((sX(si) - pX) ^ 2 + (sY(si) - (pY + 0.5)) ^ 2)
              IF d < 4.9 THEN
                pHP = pHP - sDmg(si)
                statDmgTaken = statDmgTaken + sDmg(si)
                pHit = 6 : pHealTick = 0
                vLen = MAX(0.1, SQR(sVX(si) ^ 2 + sVY(si) ^ 2))
                kbX = MAX(3.0, MIN(97.0, pX + (sVX(si) / vLen) * 1.2))
                kbY = MAX(3.0, MIN(56.0, pY + (sVY(si) / vLen) * 1.2))
                IF BlockiertGehen(kbX, pY) = 0 THEN pX = kbX
                IF BlockiertGehen(pX, kbY) = 0 THEN pY = kbY
                CALL AddFx(pX, pY, "#60a5fa")
                CALL AddDmg(pX, pY + 3.8, "-" & sDmg(si), "#f87171")
                SFX "hit"
                sOn(si) = 0
                IF pHP <= 0 THEN
                  CALL AddFx(pX, pY, "#ef4444")
                  IF spielModus = 1 THEN
                    CALL DropPickups(pX, pY, pGems, 1)
                    pGems = 0 : pResp = 85 : SFX "error"
                  ELSE
                    DIM aliveBots AS INTEGER
                    aliveBots = bAlive(1) + bAlive(2)
                    IF aliveBots = 1 THEN
                      CALL BeendeMatch(1, "🥈 PLATZ 2!", "Starke Runde im Showdown!", 4, 18)
                    ELSE
                      CALL BeendeMatch(0, "💥 PLATZ 3", "Weiter üben & im Shop upgraden!", -2, 10)
                    END IF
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

SUB UpdateJuwelen()
  IF spielModus = 1 THEN
    spawnTimer = spawnTimer + 1
    IF spawnTimer > 115 THEN
      spawnTimer = 0
      CALL SpawnPickup(wellX + (RND - 0.5) * 6, wellY + (RND - 0.5) * 6, 1)
    END IF
  END IF

  DIM gi AS INTEGER, bi AS INTEGER, d AS DOUBLE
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
      pHP = pHP - 6 : pHit = 4
      CALL AddDmg(pX, pY + 3.5, "-6", "#4ade80")
      SFX "hit"
      IF pHP <= 0 THEN
        DIM ab AS INTEGER
        ab = bAlive(1) + bAlive(2)
        IF ab = 1 THEN
          CALL BeendeMatch(1, "🥈 PLATZ 2!", "Der Gift-Sturm hat dich erwischt!", 4, 18)
        ELSE
          CALL BeendeMatch(0, "☠️ PLATZ 3", "Bleib in der Mitte vom Sturm!", -2, 10)
        END IF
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
    IF bAlive(1) = 0 AND bAlive(2) = 0 THEN
      CALL BeendeMatch(1, "🏆 #1 SHOWDOWN-SIEG!", "Du hast alle Rivalen besiegt!", 10, 40)
    END IF
    EXIT SUB
  END IF

  DIM botGems AS INTEGER
  botGems = bG(1) + bG(2)
  IF pGems >= ZIEL_JUWELEN AND pGems > botGems THEN
    IF holdOwner <> 1 THEN
      holdOwner = 1 : countdown = 8
    ELSE
      countdown = countdown - 0.032
      IF countdown <= 0 THEN
        CALL BeendeMatch(1, "🏆 GEWONNEN!", "Juwelenjagd erfolgreich gemeistert!", 8, 30)
      END IF
    END IF
  ELSEIF botGems >= ZIEL_JUWELEN AND botGems > pGems THEN
    IF holdOwner <> 2 THEN
      holdOwner = 2 : countdown = 8
    ELSE
      countdown = countdown - 0.032
      IF countdown <= 0 THEN
        CALL BeendeMatch(0, "💥 VERLOREN!", "Die Bots hatten zu viele Juwelen!", -2, 10)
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
      gX(gi) = MAX(6, MIN(94, px))
      gY(gi) = MAX(6, MIN(54, py))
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
  FOR fi = 1 TO 10
    IF fOn(fi) = 0 THEN
      fOn(fi) = 1 : fX(fi) = fx : fY(fi) = fy : fLife(fi) = 7 : fCol(fi) = col
      EXIT SUB
    END IF
  NEXT fi
END SUB

SUB UpdateEffekte()
  IF killTick > 0 THEN killTick = killTick - 1
  DIM fi AS INTEGER
  FOR fi = 1 TO 10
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
' RENDERING (BAZAAR & NACHT TILE-ARENEN!)
' ============================================================
SUB MaleTileBoden()
  FILL
  DIM r AS INTEGER, c AS INTEGER, x AS DOUBLE, y AS DOUBLE, t AS STRING, isNight AS INTEGER, isIce AS INTEGER, isCanyon AS INTEGER
  isNight = IIF(mapTheme = "night", 1, 0)
  isIce = IIF(mapTheme = "ice", 1, 0)
  isCanyon = IIF(mapTheme = "canyon", 1, 0)

  ' Grundboden je nach Theme
  COLOR IIF(isNight = 1, "#2a2048", IIF(isIce = 1, "#cbd5e1", IIF(isCanyon = 1, "#e29d63", "#f0a968")))
  RECT 0, 0, 100, 62

  ' Dezentes Schachbrett-Muster + Wasser + Brunnen + Turbo-Felder (S)
  FOR r = 1 TO MAP_H
    FOR c = 1 TO MAP_W
      x = (c - 1) * TILE
      y = (MAP_H - r) * TILE
      t = GetTile(c, r)
      IF (r + c) MOD 2 = 0 THEN
        COLOR IIF(isNight = 1, "#302552", IIF(isIce = 1, "#dbeafe", IIF(isCanyon = 1, "#d99054", "#e99e5b")))
        RECT x, y, TILE, TILE
      END IF
      IF t = "~" THEN
        COLOR IIF(isNight = 1, "#16a34a", "#0284c7")
        RECT x, y, TILE, TILE
        COLOR IIF(isNight = 1, "#22c55e", "#38bdf8")
        RECT x + 0.4, y + 0.6, TILE - 0.8, TILE - 1.0
      ELSEIF t = "G" THEN
        COLOR "#4c1d95"
        RECT x, y, TILE, TILE
        COLOR "#a855f7"
        ELLIPSE x + 2.5, y + 2.5, 2.0, 2.0
      ELSEIF t = "S" THEN
        ' Grünes Turbo-Speed-Feld (wie in Brawl Stars Canyon!)
        COLOR "#15803d"
        RECT x, y, TILE, TILE
        COLOR "#22c55e"
        RECT x + 0.4, y + 0.4, TILE - 0.8, TILE - 0.8
        COLOR "#bbf7d0"
        RECT x + 1.5, y + 1.8, 2.0, 1.4
      END IF
    NEXT c
  NEXT r

  ' 3D-Mauern (W), Büsche (B) & Kisten (K)
  FOR r = 1 TO MAP_H
    FOR c = 1 TO MAP_W
      x = (c - 1) * TILE
      y = (MAP_H - r) * TILE
      t = GetTile(c, r)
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
        COLOR IIF(isNight = 1, "#7dd3fc", IIF(isIce = 1, "#e0f2fe", IIF(isCanyon = 1, "#86efac", "#f9a8d4")))
        ELLIPSE x + 2.0, y + 3.6, 1.0, 0.7
      ELSEIF t = "K" THEN
        DRAWIMAGE "/images/brawl-crate.png", x + 2.5, y + 2.6, 6.2
        DIM ci AS INTEGER
        ci = (r - 1) * MAP_W + c
        IF spielModus = 2 AND crateHP(ci) < 48 THEN
          COLOR "#111827" : RECT x + 0.4, y + 4.9, 4.2, 0.9
          COLOR "#facc15" : RECT x + 0.6, y + 5.05, 3.8 * MAX(0, crateHP(ci) / 48), 0.6
        END IF
      END IF
    NEXT c
  NEXT r
END SUB

SUB MaleSzene()
  CLS
  CALL MaleTileBoden()
  FILL

  ' Showdown Gift-Wolken (flauschige, langsam wandernde Wolken!)
  IF spielModus = 2 AND sturm > 0.1 THEN
    DIM wc AS INTEGER, bob AS DOUBLE, edgeX AS DOUBLE, edgeY AS DOUBLE
    edgeX = 4 + sturm
    edgeY = 3 + sturm * 0.55
    ' Linke & rechte Wolkenwand
    FOR wc = 0 TO 7
      bob = SIN(tick * 0.06 + wc * 1.3) * 1.4
      COLOR "#166534"
      ELLIPSE edgeX * 0.55 + bob * 0.4, wc * 8.5 + 2, MAX(3.5, edgeX * 0.68), 6.2
      ELLIPSE 100 - edgeX * 0.55 - bob * 0.4, wc * 8.5 + 4, MAX(3.5, edgeX * 0.68), 6.2
      COLOR "#22c55e"
      ELLIPSE edgeX * 0.35 - bob * 0.3, wc * 8.5 + 3.5, MAX(2.6, edgeX * 0.5), 4.6
      ELLIPSE 100 - edgeX * 0.35 + bob * 0.3, wc * 8.5 + 1.8, MAX(2.6, edgeX * 0.5), 4.6
      COLOR "#86efac"
      ELLIPSE edgeX * 0.22 + bob * 0.2, wc * 8.5 + 5, MAX(1.8, edgeX * 0.28), 2.8
      ELLIPSE 100 - edgeX * 0.22 - bob * 0.2, wc * 8.5 + 0.8, MAX(1.8, edgeX * 0.28), 2.8
    NEXT wc
    ' Untere & obere Wolkenwand
    FOR wc = 0 TO 10
      bob = COS(tick * 0.05 + wc * 1.1) * 1.2
      COLOR "#166534"
      ELLIPSE wc * 10 + 2, edgeY * 0.45 + bob * 0.3, 7.6, MAX(2.8, edgeY * 0.68)
      ELLIPSE wc * 10 + 5, 62 - edgeY * 0.45 - bob * 0.3, 7.6, MAX(2.8, edgeY * 0.68)
      COLOR "#22c55e"
      ELLIPSE wc * 10 + 4, edgeY * 0.28 - bob * 0.2, 5.6, MAX(2.0, edgeY * 0.48)
      ELLIPSE wc * 10 + 1, 62 - edgeY * 0.28 + bob * 0.2, 5.6, MAX(2.0, edgeY * 0.48)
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

  ' Gegner-Bots mit rotem Boden-Ring (im Busch unsichtbar bis nah dran oder Schuss!)
  DIM bDistP AS DOUBLE, bSichtbar AS INTEGER
  FOR i = 1 TO MAX_BOTS
    IF bAlive(i) = 1 AND bResp(i) = 0 THEN
      bDistP = SQR((bX(i) - pX) ^ 2 + (bY(i) - pY) ^ 2)
      bSichtbar = IIF(ImBusch(bX(i), bY(i)) = 0 OR bDistP < 14 OR bRev(i) > 0, 1, 0)
      IF bSichtbar = 1 THEN
        COLOR "#ef4444" : ELLIPSE bX(i), bY(i) - 2.6, 3.8, 1.5
        COLOR "#1c1917" : ELLIPSE bX(i), bY(i) - 2.6, 2.9, 1.1
        DRAWIMAGE "/images/brawl-enemy.png", bX(i), bY(i) + 0.5, 9.8 * bDir(i), 0, IIF(bHit(i) > 0, 0.55, IIF(ImBusch(bX(i), bY(i)) = 1, 0.72, 1))
        COLOR "#1f2937" : RECT bX(i) - 4.4, bY(i) + 5.6, 8.8, 1.6
        COLOR "#ef4444" : RECT bX(i) - 4.1, bY(i) + 5.85, 8.2 * MAX(0, bHP(i) / bMaxHP(i)), 1.1
        IF spielModus = 1 AND bG(i) > 0 THEN
          COLOR "#f0abfc" : TEXT "💎" & bG(i), bX(i) - 2.2, bY(i) + 8.9
        ELSEIF spielModus = 2 AND bPow(i) > 0 THEN
          COLOR "#4ade80" : TEXT "⚡" & bPow(i), bX(i) - 2.2, bY(i) + 8.9
        END IF
      END IF
    END IF
  NEXT i

  ' Spieler mit Cyan-Ring (Gold wenn SUPER bereit!)
  IF pResp = 0 THEN
    COLOR IIF(pSuper >= 100, "#fde047", "#38bdf8")
    ELLIPSE pX, pY - 2.6, 4.1 + IIF(pSuper >= 100, SIN(tick * 0.35) * 0.5, 0), 1.6
    COLOR "#0f172a" : ELLIPSE pX, pY - 2.6, 3.0, 1.1
    DIM pAlpha AS DOUBLE
    pAlpha = IIF(pHit > 0, 0.55, IIF(ImBusch(pX, pY) = 1, 0.68, 1))
    DRAWIMAGE brImg(aktivBrawler), pX, pY + 0.5, 10.2 * pDir, 0, pAlpha
    COLOR "#1f2937" : RECT pX - 4.7, pY + 5.8, 9.4, 1.7
    COLOR "#22c55e" : RECT pX - 4.4, pY + 6.05, 8.8 * MAX(0, pHP / pMaxHP), 1.2
    FOR j = 1 TO 3
      COLOR "#334155" : RECT pX - 4.6 + (j - 1) * 3.2, pY + 4.3, 2.8, 1.0
      IF pAmmo >= j THEN
        COLOR "#f59e0b" : RECT pX - 4.6 + (j - 1) * 3.2, pY + 4.3, 2.8, 1.0
      ELSEIF pAmmo > j - 1 THEN
        COLOR "#fbbf24" : RECT pX - 4.6 + (j - 1) * 3.2, pY + 4.3, 2.8 * (pAmmo - (j - 1)), 1.0
      END IF
    NEXT j
    IF spielModus = 1 AND pGems > 0 THEN
      COLOR "#f0abfc" : TEXT "💎" & pGems, pX - 2.2, pY + 9.2
    ELSEIF spielModus = 2 AND pPow > 0 THEN
      COLOR "#4ade80" : TEXT "⚡" & pPow, pX - 2.2, pY + 9.2
    END IF
  END IF

  ' Projektile (in der Signaturfarbe des aktiven Brawlers!)
  FOR i = 1 TO MAX_SCHUSS
    IF sOn(i) = 1 THEN
      IF sOwn(i) = 1 THEN
        IF sSup(i) = 1 THEN
          COLOR "#fde047"
          ELLIPSE sX(i), sY(i), IIF(sSplash(i) = 1, 2.4, 2.0), IIF(sSplash(i) = 1, 2.4, 2.0)
          COLOR brShotCol(aktivBrawler) : ELLIPSE sX(i), sY(i), 1.15, 1.15
        ELSE
          COLOR brShotCol(aktivBrawler)
          ELLIPSE sX(i), sY(i), 1.35, 1.35
          COLOR "#fff7ed" : ELLIPSE sX(i), sY(i), 0.65, 0.65
        END IF
      ELSE
        COLOR "#3b82f6" : ELLIPSE sX(i), sY(i), 1.35, 1.35
        COLOR "#dbeafe" : ELLIPSE sX(i), sY(i), 0.65, 0.65
      END IF
    END IF
  NEXT i

  ' Treffer-Ringe & schwebende Schadenszahlen
  NOFILL
  PENWIDTH 3
  FOR i = 1 TO 10
    IF fOn(i) = 1 THEN
      COLOR fCol(i) : ELLIPSE fX(i), fY(i), (9 - fLife(i)) * 0.85, (9 - fLife(i)) * 0.85
    END IF
  NEXT i
  FILL
  FOR i = 1 TO 10
    IF dOn(i) = 1 THEN
      COLOR dCol(i) : TEXT dTxt(i), dX(i) - 1.5, dY(i)
    END IF
  NEXT i

  ' Ziel-Linie (Brawl-Stars Aim-Indicator!) + Fadenkreuz an der Mausposition
  IF pResp = 0 THEN
    DIM aLen AS DOUBLE
    aLen = SQR(aimX * aimX + aimY * aimY)
    IF aLen > 0.2 THEN
      NOFILL
      DASHED
      PENWIDTH 2
      COLOR IIF(pSuper >= 100, "#fde047", "#38bdf8")
      LINE pX, pY + 0.5, pX + (aimX / aLen) * 16, pY + 0.5 + (aimY / aLen) * 16
      SOLID
    END IF
  END IF
  NOFILL
  PENWIDTH 2
  COLOR "#fde047"
  ELLIPSE MOUSEX, MOUSEY, 2.0, 2.0
  LINE MOUSEX - 3.0, MOUSEY, MOUSEX + 3.0, MOUSEY
  LINE MOUSEX, MOUSEY - 3.0, MOUSEX, MOUSEY + 3.0
  FILL

  ' Kill-Feed-Meldung oben (wie im Original!)
  IF killTick > 0 THEN
    COLOR "#0f172a" : RECT 29, 51.8, 42, 4.0
    COLOR "#fde047" : TEXT killMsg, 31.5, 53.8
  END IF

  ' Brawl-Stars-Team-HUD oben links/rechts
  COLOR "#0f172a"
  RECT 2, 57.2, 26, 3.8
  RECT 72, 57.2, 26, 3.8
  IF spielModus = 1 THEN
    COLOR "#1e3a8a" : RECT 2.5, 57.7, 25, 2.8
    COLOR "#3b82f6" : RECT 2.5, 57.7, 25 * MIN(1, pGems / ZIEL_JUWELEN), 2.8
    COLOR "#7f1d1d" : RECT 72.5, 57.7, 25, 2.8
    COLOR "#ef4444" : RECT 72.5, 57.7, 25 * MIN(1, (bG(1) + bG(2)) / ZIEL_JUWELEN), 2.8
    COLOR "#ffffff" : TEXT "💎 " & pGems & "/" & ZIEL_JUWELEN, 4.5, 59.1
    COLOR "#ffffff" : TEXT "💎 " & (bG(1) + bG(2)) & "/" & ZIEL_JUWELEN, 75, 59.1
  ELSE
    COLOR "#15803d" : RECT 2.5, 57.7, 25, 2.8
    COLOR "#ffffff" : TEXT "LEBEND: " & (1 + bAlive(1) + bAlive(2)) & "/3", 4.5, 59.1
    COLOR "#fde047" : TEXT "🏆 " & trophaeen & "  [M] Menü", 74, 59.1
  END IF

  ' SUPER-Balken unten
  COLOR "#0f172a" : RECT 35, 0.8, 30, 3.4
  COLOR IIF(pSuper >= 100, "#fde047", "#eab308")
  RECT 35.5, 1.25, 29 * (pSuper / 100), 2.5
  COLOR IIF(pSuper >= 100, "#1c1917", "#fef3c7")
  TEXT IIF(pSuper >= 100, "⚡ SUPER! [LEERTASTE]", "SUPER " & INT(pSuper) & "%"), 38.5, 2.5

  IF holdOwner > 0 AND screen = 0 THEN
    COLOR IIF(holdOwner = 1, "#22c55e", "#ef4444")
    TEXT IIF(holdOwner = 1, "HALTEN! " & INT(countdown + 1) & "s", "ACHTUNG! " & INT(countdown + 1) & "s"), 42, 59.1
  END IF
  IF pResp > 0 AND screen = 0 THEN
    COLOR "#fef08a" : TEXT "WIEDER DA IN " & INT(pResp / 30 + 1) & "s...", 40, 31
  END IF
END SUB`,
};
