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
LABEL "lblScene", "1/3 · Abendgasse", 16, 12, 290, 24, vbCanvas
LABEL "lblInv", "Inventar: (leer)", 318, 12, 306, 24, vbCanvas
LABEL "lblDialog", "Eine alte Eisentür klemmt. Klicke dich durch den Uhrturm!", 16, 316, 608, 34, vbCanvas
BUTTON "btnLook", "Schauen", 16, 358, 92, 34, vbCanvas
BUTTON "btnTake", "Nehmen", 114, 358, 92, 34, vbCanvas
BUTTON "btnTalk", "Reden", 212, 358, 84, 34, vbCanvas
BUTTON "btnUse", "Benutzen", 302, 358, 96, 34, vbCanvas
BUTTON "btnGo", "Ins Café →", 404, 358, 122, 34, vbCanvas
BUTTON "btnReset", "Neu", 534, 358, 90, 34, vbCanvas
TEXTBOX "txtCode", 16, 400, 120, 30, "", vbCanvas
BUTTON "btnCode", "Code prüfen", 144, 400, 132, 30, vbCanvas
LABEL "lblHint", "Tipp: Klicke Objekte auch direkt oben im Bild an!", 288, 400, 336, 30, vbCanvas
' === END_FORM_LAYOUT ===

REM Das Geheimnis im alten Uhrturm (Mini-Adventure à la Baphomets Fluch)
HT
szene = 1
hatNotiz = 0
hatOel = 0
hatSchluessel = 0
sprachLeni = 0
tuerGeoelt = 0
tuerOffen = 0
gewonnen = 0

SUB MaleLaterne(x, y, licht AS COLOR)
  FILL
  COLOR "#2a2d36"
  RECT x - 1, y, 2, 24
  RECT x - 3, y + 24, 6, 4
  COLOR licht
  CIRCLE x, y + 26, 6
  COLOR "#fff5cc"
  CIRCLE x, y + 26, 2.5
  NOFILL
END SUB

SUB MaleZahnrad(x, y, r, farbe AS COLOR)
  COLOR farbe
  PENWIDTH 2
  CIRCLE x, y, r
  CIRCLE x, y, r * 0.35
  FOR w = 0 TO 315 STEP 45
    x1 = x + COS(w) * (r * 0.85)
    y1 = y + SIN(w) * (r * 0.85)
    x2 = x + COS(w) * (r * 1.25)
    y2 = y + SIN(w) * (r * 1.25)
    LINE x1, y1, x2, y2
  NEXT w
END SUB

SUB UpdateUI()
  inv = ""
  IF hatNotiz = 1 THEN inv = inv & "Notiz  "
  IF hatOel = 1 THEN inv = inv & "Ölkanne  "
  IF hatSchluessel = 1 THEN inv = inv & "Schlüssel"
  IF inv = "" THEN inv = "(leer)"
  lblInv.Text = "Inventar: " & inv
  IF szene = 1 THEN
    lblScene.Text = "1/3 · Abendgasse"
    IF tuerOffen = 1 THEN
      btnGo.Text = "Turm öffnen →"
    ELSE
      btnGo.Text = "Ins Café →"
    END IF
  ELSEIF szene = 2 THEN
    lblScene.Text = "2/3 · Kleines Café"
    btnGo.Text = "← Zur Gasse"
  ELSE
    lblScene.Text = "3/3 · Glockenkammer"
    btnGo.Text = "← Zur Gasse"
  END IF
  IF szene = 3 AND gewonnen = 0 THEN
    txtCode.Visible = TRUE
    btnCode.Visible = TRUE
    lblHint.Text = "Zahlenschloss: 3 Ziffern aus der Notiz!"
  ELSE
    txtCode.Visible = FALSE
    btnCode.Visible = FALSE
    IF gewonnen = 1 THEN
      lblHint.Text = "Geschafft! Klicke 'Neu' zum Nochmal-Spielen."
    ELSE
      lblHint.Text = "Tipp: Klicke Objekte direkt oben im Bild an!"
    END IF
  END IF
END SUB

SUB MaleGasse()
  FILL
  ' Nachthimmel & Mond
  COLOR "#1d2740"
  RECT 0, 48, 100, 44
  COLOR "#ffe89e"
  CIRCLE 82, 81, 5
  COLOR "#1d2740"
  CIRCLE 84, 82.5, 4.4
  ' Kopfsteinpflaster & Hauswand
  COLOR "#3b3a44"
  RECT 0, 29, 100, 19
  COLOR "#594c46"
  RECT 26, 40, 68, 42
  COLOR "#3a302d"
  TRIANGLE 24, 82, 60, 91, 96, 82
  ' Laterne links
  CALL MaleLaterne(29, 34, "#ffb74d")
  ' Papierkorb links
  COLOR "#4d6b57"
  RECT 10, 31, 11, 13
  COLOR "#2f4738"
  RECT 9, 44, 13, 2.5
  IF hatNotiz = 0 THEN
    COLOR "#fff8dc"
    RECT 13, 45, 4.5, 3.2
  END IF
  ' Alte Eisentür (Mitte)
  IF tuerOffen = 1 THEN
    COLOR "#ffcf66"
    RECT 42, 31, 16, 32
    COLOR "#4a3320"
    RECT 41, 31, 4, 32
  ELSE
    COLOR "#404552"
    RECT 42, 31, 16, 32
    COLOR "#252933"
    ARC 50, 56, 8, 0, 180
    COLOR "#d9a441"
    CIRCLE 50, 51, 3.2
    CIRCLE 54, 44, 1.3
  END IF
  ' Warme Café-Tür rechts
  COLOR "#7a3b2e"
  RECT 72, 31, 15, 29
  COLOR "#ffd27a"
  RECT 74, 42, 11, 14
  COLOR "#fffdf9"
  TEXT "CAFE", 74.5, 63
  NOFILL
END SUB

SUB MaleCafe()
  FILL
  ' Warme Café-Wand & Theke
  COLOR "#f0d2b0"
  RECT 0, 44, 100, 48
  COLOR "#6b3e26"
  RECT 0, 29, 100, 18
  COLOR "#8d5533"
  RECT 0, 46, 100, 3
  ' Regal rechts
  COLOR "#59331d"
  RECT 64, 62, 26, 2.5
  ' Kupferne Ölkanne (verschwindet nach dem Nehmen)
  IF hatOel = 0 THEN
    COLOR "#d97724"
    RECT 70, 64.5, 8, 9
    TRIANGLE 78, 69, 85, 74, 78, 72
    COLOR "#a65212"
    RECT 72, 73.5, 4, 2
  END IF
  ' Oma Leni hinter der Theke
  COLOR "#b5483a"
  RECT 41, 48, 14, 15
  COLOR "#f3c7a2"
  CIRCLE 48, 69, 6
  COLOR "#d8d4cf"
  CIRCLE 48, 75.5, 3.6
  COLOR "#2c2a28"
  CIRCLE 46, 70, 0.9
  CIRCLE 50, 70, 0.9
  ' Uhr-Schlüssel auf der Theke
  IF hatSchluessel = 0 THEN
    COLOR "#e6b800"
    CIRCLE 19, 52, 2.6
    RECT 21, 51, 9, 2
    RECT 27, 49, 1.5, 2.5
  END IF
  ' Kaffeetasse links
  COLOR "#fffdf9"
  RECT 30, 49, 5.5, 5
  COLOR "#6e473b"
  RECT 30.8, 52.8, 3.9, 1.2
  ' Schild
  COLOR "#3a2518"
  TEXT "Oma Leni", 40.5, 82
  NOFILL
END SUB

SUB MaleKammer()
  FILL
  ' Dunkle Glockenkammer mit Mondlicht
  COLOR "#2c2426"
  RECT 0, 29, 100, 63
  COLOR "#4d5e80"
  RECT 8, 54, 14, 26
  ' Zahnräder
  NOFILL
  CALL MaleZahnrad(28, 70, 7, "#b8893c")
  CALL MaleZahnrad(72, 68, 8, "#b8893c")
  ' Große Bronze-Glocke
  FILL
  COLOR "#c4943a"
  TRIANGLE 38, 63, 50, 86, 62, 63
  RECT 38, 61, 24, 3
  COLOR "#6e4f19"
  CIRCLE 50, 60, 2.8
  ' Schatztruhe
  IF gewonnen = 1 THEN
    COLOR "#ffd54f"
    RECT 39, 32, 22, 16
    COLOR "#7a4b23"
    RECT 39, 32, 22, 9
    ' Funkelnde Sterne beim Gewinn!
    FOR i = 1 TO 14
      sx = 15 + RND(70)
      sy = 46 + RND(40)
      COLOR RGB(255, 180 + RND(75), 60 + RND(140))
      CIRCLE sx, sy, 1.6
    NEXT i
    COLOR "#fffdf9"
    TEXT "GEWONNEN!", 40, 52
  ELSE
    COLOR "#7a4b23"
    RECT 39, 32, 22, 14
    COLOR "#523116"
    RECT 39, 44, 22, 4
    COLOR "#f2c14e"
    RECT 48, 39, 4, 5
  END IF
  NOFILL
END SUB

SUB MaleSzene()
  CLS
  BGCOLOR "#1d2740"
  DRAWAXIS 0, 100, 0, 100, vbNone
  IF szene = 1 THEN
    CALL MaleGasse()
  ELSEIF szene = 2 THEN
    CALL MaleCafe()
  ELSE
    CALL MaleKammer()
  END IF
  CALL UpdateUI()
END SUB

SUB Sag(msg AS STRING)
  lblDialog.Text = msg
END SUB

SUB NimmNotiz()
  IF hatNotiz = 0 THEN
    hatNotiz = 1
    BEEP
    CALL Sag("Im Papierkorb liegt ein Zettel: 'III - VI - IX' (3-6-9)!")
    CALL MaleSzene()
  ELSE
    CALL Sag("Der Papierkorb ist jetzt leer.")
  END IF
END SUB

SUB NimmOel()
  IF hatOel = 0 THEN
    hatOel = 1
    BEEP
    CALL Sag("Du nimmst die kupferne Ölkanne vom Regal.")
    CALL MaleSzene()
  ELSE
    CALL Sag("Das Regal ist schon leer.")
  END IF
END SUB

SUB NimmSchluessel()
  IF hatSchluessel = 1 THEN
    CALL Sag("Den Uhr-Schlüssel hast du schon.")
  ELSEIF sprachLeni = 0 THEN
    CALL Sag("Frag lieber erst Oma Leni, ob du ihn nehmen darfst!")
  ELSE
    hatSchluessel = 1
    BEEP
    CALL Sag("Du steckst den goldenen Uhr-Schlüssel ein.")
    CALL MaleSzene()
  END IF
END SUB

SUB OeffneTuer()
  IF tuerOffen = 1 THEN
    szene = 3
    CALL Sag("Du steigst in die dunkle Glockenkammer hinauf.")
    CALL MaleSzene()
  ELSEIF hatOel = 0 THEN
    CALL Sag("Das Schloss ist völlig verrostet! Du brauchst erst Öl.")
  ELSEIF tuerGeoelt = 0 THEN
    tuerGeoelt = 1
    BEEP
    CALL Sag("Zisch! Das Öl löst den Rost. Jetzt fehlt der Schlüssel!")
  ELSEIF hatSchluessel = 0 THEN
    CALL Sag("Die Tür ist geölt – jetzt brauchst du den Uhr-Schlüssel.")
  ELSE
    tuerOffen = 1
    szene = 3
    BEEP
    CALL Sag("Klick! Die Eisentür geht auf – willkommen im Uhrturm!")
    CALL MaleSzene()
  END IF
END SUB

SUB ResetSpiel()
  szene = 1
  hatNotiz = 0
  hatOel = 0
  hatSchluessel = 0
  sprachLeni = 0
  tuerGeoelt = 0
  tuerOffen = 0
  gewonnen = 0
  txtCode.Text = ""
  CALL Sag("Eine alte Eisentür klemmt. Klicke dich durch den Uhrturm!")
  CALL MaleSzene()
END SUB

SUB Form_Load()
  MUSICVOL 45
  PLAY "T104 O4 L8 Ibell E4 G# B A G# F# E2 E4 G# B >C# <B A G#2", TRUE
  CALL MaleSzene()
END SUB

SUB Form_Click()
  mx = MOUSEX
  my = MOUSEY
  IF szene = 1 THEN
    IF mx >= 8 AND mx <= 24 AND my >= 29 AND my <= 50 THEN
      CALL NimmNotiz()
    ELSEIF mx >= 40 AND mx <= 60 AND my >= 30 AND my <= 68 THEN
      CALL OeffneTuer()
    ELSEIF mx >= 70 AND mx <= 90 AND my >= 30 AND my <= 68 THEN
      szene = 2
      CALL Sag("Warmes Licht und Kaffeeduft. Oma Leni winkt dir zu.")
      CALL MaleSzene()
    ELSEIF mx >= 25 AND mx <= 36 AND my >= 42 AND my <= 72 THEN
      CALL Sag("Die alte Laterne wirft warmes Licht auf das Pflaster.")
    END IF
  ELSEIF szene = 2 THEN
    IF mx >= 38 AND mx <= 60 AND my >= 44 AND my <= 82 THEN
      CALL btnTalk_Click()
    ELSEIF mx >= 67 AND mx <= 86 AND my >= 60 AND my <= 78 THEN
      CALL NimmOel()
    ELSEIF mx >= 15 AND mx <= 32 AND my >= 47 AND my <= 58 THEN
      CALL NimmSchluessel()
    END IF
  ELSE
    IF mx >= 36 AND mx <= 64 AND my >= 58 AND my <= 88 THEN
      BEEP
      CALL Sag("DONNNG! Die alte Bronze-Glocke hallt durch den Turm.")
    ELSEIF mx >= 20 AND mx <= 36 AND my >= 62 AND my <= 78 THEN
      CALL Sag("Die Zahnräder sind bei III, VI und IX eingerastet.")
    ELSEIF mx >= 64 AND mx <= 80 AND my >= 60 AND my <= 78 THEN
      CALL Sag("Ein großes Uhrwerk – drei römische Zahlen: III, VI, IX.")
    ELSEIF mx >= 38 AND mx <= 62 AND my >= 30 AND my <= 50 THEN
      IF gewonnen = 1 THEN
        CALL Sag("Der goldene Sonnen-Pokal gehört jetzt dir! Bravo!")
      ELSE
        CALL Sag("Die Truhe hat ein 3-stelliges Zahlenschloss unten.")
      END IF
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
      CALL Sag("Zurück in der geheimnisvollen Glockenkammer.")
    ELSE
      szene = 2
      CALL Sag("Warmes Licht und Kaffeeduft. Oma Leni winkt dir zu.")
    END IF
  ELSE
    szene = 1
    CALL Sag("Wieder in der ruhigen Abendgasse vor dem Uhrturm.")
  END IF
  CALL MaleSzene()
END SUB

SUB btnCode_Click()
  IF txtCode.Text = "369" THEN
    gewonnen = 1
    PLAY "T155 O5 Ibell C8 E8 G8 >C4", FALSE
    CALL Sag("KLICK! Der Sonnen-Pokal leuchtet! Abenteuer gelöst!")
    CALL MaleSzene()
  ELSE
    CALL Sag("Falscher Code! Schau auf die Notiz: III - VI - IX.")
  END IF
END SUB

SUB btnReset_Click()
  CALL ResetSpiel()
END SUB`,
};
