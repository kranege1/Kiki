/**
 * A small, safe BASIC interpreter for the browser (VB6-flavoured).
 *
 * No eval(): the program is tokenised, parsed and executed step by step with
 * a hard budget, so a runaway loop or recursion cannot freeze the device.
 *
 * Structure:
 *   IF ... THEN        / ELSEIF ... THEN / ELSE / END IF
 *   FOR ... TO ... [STEP n] ... NEXT [i]
 *   SUB name(a, b) ... END SUB          (call with CALL name(1, 2))
 *   FUNCTION name(a) ... RETURN a * 2 ... END FUNCTION
 *
 * Commands:
 *   PRINT, LET, GOTO, RETURN, EXIT SUB/FUNCTION/FOR, END, REM
 *   Turtle: HOME, FD n, BK n, RT grad, LT grad, PU, PD, COLOR "rot", CIRCLE r, CLS
 *
 * Line numbers are optional; if absent they are assigned as 10, 20, 30 …
 */

export class BasicError extends Error {
  constructor(message, line = null) {
    super(message);
    this.name = 'BasicError';
    this.line = line;
  }
}

export const COLORS = {
  rot: '#e8734a', red: '#e8734a',
  orange: '#f0a04b',
  gelb: '#e8c547', yellow: '#e8c547',
  gruen: '#4c8c7a', grün: '#4c8c7a', green: '#4c8c7a',
  blau: '#4a7ec8', blue: '#4a7ec8',
  lila: '#9b6ec8', purple: '#9b6ec8',
  braun: '#8a6a4a', brown: '#8a6a4a',
  schwarz: '#2c2a28', black: '#2c2a28',
  weiss: '#ffffff', weiß: '#ffffff', white: '#ffffff',
};

const KEYWORDS = new Set([
  'LET', 'PRINT', 'IF', 'THEN', 'ELSE', 'ELSEIF', 'ENDIF', 'END',
  'GOTO', 'FOR', 'TO', 'STEP', 'NEXT', 'EXIT', 'RETURN', 'SUB', 'FUNCTION',
  'CALL', 'REM', 'CLS', 'HOME', 'FD', 'FORWARD', 'BK', 'BACK',
  'RT', 'RIGHT', 'LT', 'LEFT', 'PU', 'PENUP', 'PD', 'PENDOWN',
  'COLOR', 'PEN', 'CIRCLE', 'SETXY', 'AND', 'OR', 'NOT', 'MOD', 'STOP',
  'UP', 'DOWN', 'HOCH', 'RUNTER', 'STIFT',
  'DIM', 'AS', 'INTEGER', 'LONG', 'SINGLE', 'DOUBLE', 'STRING', 'BOOLEAN',
  'WHILE', 'WEND', 'DO', 'LOOP', 'UNTIL', 'SELECT', 'CASE', 'SWAP', 'RANDOMIZE', 'BYVAL', 'BYREF', 'PENWIDTH', 'FILL', 'NOFILL', 'TEXT', 'INPUT',
  'CONST', 'PSET', 'LINE', 'BEEP', 'TONE', 'PLAY', 'PLAYMIDI', 'STOPMUSIC', 'MUSICVOL', 'SFX', 'SFXVOL', 'SAY', 'SPRITE', 'SPRITEFRAMES', 'WALK', 'WALKAREA',
  'RECT', 'ELLIPSE', 'TRIANGLE', 'ARC', 'HT', 'HIDETURTLE', 'ST', 'SHOWTURTLE', 'DRAWAXIS', 'LEGEND', 'DASHED', 'SOLID',
  'BGCOLOR', 'BGIMAGE', 'DRAWIMAGE', 'SAVEFILE', 'LOADFILE', 'SAVEDATA', 'LOADDATA', 'ARROW', 'PAUSE', 'WAIT', 'DEG', 'RAD',
  'BUTTON', 'TEXTBOX', 'LABEL', 'CHECKBOX', 'SLIDER', 'SETTEXT', 'SETVAL', 'CLEARUI', 'WAITKEY',
  'DRAWAXIS3D', 'LINE3D', 'ARROW3D', 'POINT3D', 'TEXT3D', 'BOX3D', 'CONE3D', 'CYLINDER3D', 'SPHERE3D', 'PYRAMID3D', 'TORUS3D', 'CAMERA',
]);

const TURTLE_WORDS = new Set([
  'HOME', 'FD', 'FORWARD', 'BK', 'BACK', 'RT', 'RIGHT', 'LT', 'LEFT',
  'PU', 'PENUP', 'PD', 'PENDOWN', 'COLOR', 'PEN', 'CIRCLE', 'CLS',
]);

let currentRunStartedAt = 0;
let currentAngleMode = 'DEG';
let currentMouseGetter = null;
let currentViewGetter = null;
let currentUI = null;

function toRad(angle) {
  return currentAngleMode === 'RAD' ? angle : (angle * Math.PI) / 180;
}

function fromRad(rad) {
  return currentAngleMode === 'RAD' ? rad : (rad * 180) / Math.PI;
}

const NAMED_CONSTANTS = {
  VBNONE: 0,
  VBAXISNONE: 0,
  VBAXISCENTER: 1,
  VBAXISFRAME: 2,
  VBCANVAS: 'canvas',
  VBAXIS: 'axis',
  TRUE: 1,
  FALSE: 0,
  VBRED: '#e53935',
  VBBLUE: '#1e88e5',
  VBGREEN: '#43a047',
  VBYELLOW: '#fdd835',
  VBORANGE: '#fb8c00',
  VBBLACK: '#1e1c1a',
  VBWHITE: '#ffffff',
  VBCYAN: '#00acc1',
  VBMAGENTA: '#d81b60',
  VBCRLF: '\n',
  VBNEWLINE: '\n',
  VBTAB: '\t',
};

const isNum = (v) => typeof v === 'number';
const truth = (v) => (isNum(v) ? v !== 0 : String(v).length > 0);

const asNum = (v, line) => {
  if (isNum(v)) return v;
  if (typeof v === 'string' && Number.isFinite(Number(v))) return Number(v);
  throw new BasicError('Hier brauche ich eine Zahl.', line);
};

function formatNumber(n) {
  if (!Number.isFinite(n)) return '?';
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 1e6) / 1e6);
}


const TYPES = new Set(['INTEGER', 'LONG', 'SINGLE', 'DOUBLE', 'STRING', 'BOOLEAN', 'COLOR']);

/** Hard safety cap: an array may have indices 0..MAX_ARRAY_UPPER (inclusive). */
const MAX_ARRAY_UPPER = 100000;

function clampByte(value) {
  const n = Math.round(Number(value) || 0);
  return Math.max(0, Math.min(255, n));
}

function rgbHex(r, g, b) {
  return '#' + [r, g, b].map((v) => clampByte(v).toString(16).padStart(2, '0')).join('');
}
const BUILTIN_NAMES = new Set([
  'ABS', 'INT', 'ROUND', 'SQR', 'SIN', 'COS', 'RND', 'LEN', 'RGB',
  'UCASE', 'LCASE', 'LEFT', 'RIGHT', 'MID', 'INSTR', 'VAL', 'STR', 'CHR', 'ASC',
  'SGN', 'TAN', 'ATN', 'EXP', 'LOG', 'FIX', 'UBOUND', 'LBOUND',
  'TRIM', 'REPLACE', 'SPACE', 'TIMER', 'PI', 'MIN', 'MAX', 'MOUSEX', 'MOUSEY', 'MOUSEBTN',
  'VBXMIN', 'VBXMAX', 'VBYMIN', 'VBYMAX', 'VBSTEP',
  'LASTKEY', 'KEYDOWN', 'CLICKED', 'GETTEXT', 'GETVAL',
  'CINT', 'CLNG', 'CDBL', 'CSTR', 'CBOOL', 'IIF',
]);

function coerce(value, type, line) {
  switch (type) {
    case 'INTEGER':
    case 'LONG':
      return Math.round(asNum(value, line));
    case 'SINGLE':
    case 'DOUBLE':
      return asNum(value, line);
    case 'STRING':
    case 'COLOR':
      return String(value);
    case 'BOOLEAN':
      return truth(value) ? 1 : 0;
    default:
      return value;
  }
}

function emptyValue(type) {
  return type === 'STRING' ? '' : 0;
}

/* ------------------------------------------------------------------ */
/* Tokeniser                                                          */
/* ------------------------------------------------------------------ */

function tokenize(line) {
  const out = [];
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === ' ' || c === '\t') {
      i++;
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      let s = '';
      while (j < line.length) {
        if (line[j] === '"') {
          if (line[j + 1] === '"') {
            s += '"';
            j += 2;
            continue;
          }
          break;
        }
        s += line[j++];
      }
      if (j >= line.length) throw new BasicError('Hier fehlt ein schließendes Anführungszeichen.');
      out.push({ t: 'str', v: s });
      i = j + 1;
      continue;
    }
    if (/[0-9]/.test(c)) {
      let j = i;
      while (j < line.length && /[0-9.]/.test(line[j])) j++;
      const raw = line.slice(i, j);
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new BasicError(`„${raw}" ist keine Zahl.`);
      out.push({ t: 'num', v: value });
      i = j;
      continue;
    }
    if (/[A-Za-zÄÖÜäöüß_]/.test(c)) {
      let j = i;
      while (j < line.length && /[A-Za-zÄÖÜäöüß0-9_]/.test(line[j])) j++;
      const raw = line.slice(i, j);
      const upper = raw.toUpperCase();
      // Keywords & built-ins stay case-insensitive; variables & user names are case-sensitive (R !== r)
      const isReserved = KEYWORDS.has(upper) || BUILTIN_NAMES.has(upper) || upper === 'PI' || upper === 'TIMER' || upper === 'MOUSEX' || upper === 'MOUSEY' || upper === 'MOUSEBTN' || upper === 'LASTKEY' || upper === 'VBXMIN' || upper === 'VBXMAX' || upper === 'VBYMIN' || upper === 'VBYMAX' || upper === 'VBSTEP' || Object.prototype.hasOwnProperty.call(NAMED_CONSTANTS, upper);
      out.push({ t: 'ident', v: isReserved ? upper : raw });
      i = j;
      continue;
    }
    const two = line.slice(i, i + 2);
    if (['<=', '>=', '<>'].includes(two)) {
      out.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if ('+-*/\\^()=<>;,:?&.'.includes(c)) {
      out.push({ t: 'op', v: c });
      i++;
      continue;
    }
    throw new BasicError(`Das Zeichen „${c}" kenne ich nicht.`);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Expression parser                                                  */
/* ------------------------------------------------------------------ */

class Parser {
  constructor(tokens, line) {
    this.t = tokens;
    this.i = 0;
    this.line = line;
    this.getVar = () => 0;
    this.callUser = null;
    this.hasArray = null;
    this.getArrayItem = null;
    this.arrayBounds = null;
    this.timer = null;
  }
  peek(offset = 0) {
    return this.t[this.i + offset];
  }
  next() {
    return this.t[this.i++];
  }
  atEnd() {
    return this.i >= this.t.length;
  }
  isOp(v) {
    return this.peek()?.t === 'op' && this.peek().v === v;
  }
  isWord(w) {
    return this.peek()?.t === 'ident' && this.peek().v === w;
  }
  eatOp(v) {
    if (!this.isOp(v)) throw new BasicError(`Hier fehlt „${v}".`, this.line);
    this.i++;
  }
  eatWord(w) {
    if (!this.isWord(w)) throw new BasicError(`Hier fehlt „${w}".`, this.line);
    this.i++;
  }
  fail(msg) {
    throw new BasicError(msg, this.line);
  }
  expression() {
    return this.orExpr();
  }
  orExpr() {
    let v = this.andExpr();
    while (this.isWord('OR')) {
      this.i++;
      const rhs = this.andExpr();
      v = truth(v) || truth(rhs) ? 1 : 0;
    }
    return v;
  }
  andExpr() {
    let v = this.notExpr();
    while (this.isWord('AND')) {
      this.i++;
      const rhs = this.notExpr();
      v = truth(v) && truth(rhs) ? 1 : 0;
    }
    return v;
  }
  notExpr() {
    if (this.isWord('NOT')) {
      this.i++;
      return truth(this.notExpr()) ? 0 : 1;
    }
    return this.compare();
  }
  compare() {
    let v = this.add();
    while (['=', '<>', '<', '>', '<=', '>='].some((op) => this.isOp(op))) {
      const op = this.next().v;
      const r = this.add();
      if (typeof v === 'string' || typeof r === 'string') {
        const a = String(v);
        const b = String(r);
        v = op === '=' ? a === b ? 1 : 0
          : op === '<>' ? a !== b ? 1 : 0
          : op === '<' ? a < b ? 1 : 0
          : op === '>' ? a > b ? 1 : 0
          : op === '<=' ? a <= b ? 1 : 0
          : a >= b ? 1 : 0;
      } else {
        v = op === '=' ? v === r ? 1 : 0
          : op === '<>' ? v !== r ? 1 : 0
          : op === '<' ? v < r ? 1 : 0
          : op === '>' ? v > r ? 1 : 0
          : op === '<=' ? v <= r ? 1 : 0
          : v >= r ? 1 : 0;
      }
    }
    return v;
  }
  add() {
    let v = this.mul();
    while (this.isOp('+') || this.isOp('-') || this.isOp('&')) {
      const op = this.next().v;
      const r = this.mul();
      if (op === '&') {
        v = String(v) + String(r);
      } else if (op === '+' && (typeof v === 'string' || typeof r === 'string')) {
        v = String(v) + String(r);
      } else {
        v = op === '+' ? asNum(v, this.line) + asNum(r, this.line) : asNum(v, this.line) - asNum(r, this.line);
      }
    }
    return v;
  }
  mul() {
    let v = this.power();
    while (this.isOp('*') || this.isOp('/') || this.isOp('\\') || this.isWord('MOD')) {
      if (this.isWord('MOD')) {
        this.i++;
        const r = asNum(this.power(), this.line);
        if (r === 0) this.fail('Man kann nicht durch 0 teilen.');
        v = asNum(v, this.line) % r;
        continue;
      }
      const op = this.next().v;
      const r = asNum(this.power(), this.line);
      if (op === '*') v = asNum(v, this.line) * r;
      else if (op === '\\') {
        if (r === 0) this.fail('Man kann nicht durch 0 teilen.');
        v = Math.trunc(asNum(v, this.line) / r);
      } else {
        if (r === 0) this.fail('Man kann nicht durch 0 teilen.');
        v = asNum(v, this.line) / r;
      }
    }
    return v;
  }
  power() {
    const base = this.unary();
    if (this.isOp('^')) {
      this.i++;
      return Math.pow(asNum(base, this.line), asNum(this.power(), this.line));
    }
    return base;
  }
  unary() {
    if (this.isOp('-')) {
      this.i++;
      return -asNum(this.unary(), this.line);
    }
    if (this.isOp('+')) {
      this.i++;
      return asNum(this.unary(), this.line);
    }
    return this.primary();
  }
  primary() {
    const tok = this.peek();
    if (!tok) this.fail('Hier fehlt noch etwas.');
    if (tok.t === 'num' || tok.t === 'str') {
      this.i++;
      return tok.v;
    }
    if (tok.t === 'op' && tok.v === '(') {
      this.i++;
      const v = this.expression();
      this.eatOp(')');
      return v;
    }
    if (tok.t === 'ident') {
      this.i++;
      const name = tok.v;
      // VB6 dot-notation: btn1.Text, txt1.Text, btn1.Left, btn1.Visible, ...
      if (this.isOp('.') && this.peek(1)?.t === 'ident') {
        this.i++; // consume '.'
        const propTok = this.next();
        if (currentUI?.getProp) return currentUI.getProp(name, propTok.v);
        return '';
      }
      if ((name === 'UBOUND' || name === 'LBOUND') && this.isOp('(')) {
        const argument = this.peek(1);
        const close = this.peek(2);
        if (argument?.t === 'ident' && close?.t === 'op' && close.v === ')') {
          this.i += 3;
          const bounds = this.arrayBounds ? this.arrayBounds(argument.v) : null;
          if (!bounds) this.fail(`„${argument.v}" ist kein Feld.`);
          return name === 'UBOUND' ? bounds.upper : bounds.lower;
        }
      }

      if (this.isOp('(')) {
        this.i++;
        const args = [];
        if (!this.isOp(')')) {
          args.push(this.expression());
          while (this.isOp(',')) {
            this.i++;
            args.push(this.expression());
          }
        }
        this.eatOp(')');
        if (this.hasArray && this.hasArray(name)) {
          if (args.length !== 1) this.fail(`„${name}" braucht genau einen Index, z. B. ${name}(0).`);
          return this.getArrayItem(name, args[0], this.line);
        }
        return this.callFunction(name, args);
      }
      if (KEYWORDS.has(name)) this.fail(`„${name}" passt hier nicht.`);
      if (name === 'TIMER') return this.callFunction('TIMER', []);
      if (name === 'RND') return this.callFunction('RND', []);
      if (name === 'PI') return Math.PI;
      if (name === 'MOUSEX') return currentMouseGetter ? (Number(currentMouseGetter().x) || 0) : 0;
      if (name === 'MOUSEY') return currentMouseGetter ? (Number(currentMouseGetter().y) || 0) : 0;
      if (name === 'MOUSEBTN') return currentMouseGetter ? (currentMouseGetter().btn ? 1 : 0) : 0;
      if (name === 'VBXMIN') return currentViewGetter ? (Number(currentViewGetter().xmin) || -10) : -10;
      if (name === 'VBXMAX') return currentViewGetter ? (Number(currentViewGetter().xmax) || 10) : 10;
      if (name === 'VBYMIN') return currentViewGetter ? (Number(currentViewGetter().ymin) || -10) : -10;
      if (name === 'VBYMAX') return currentViewGetter ? (Number(currentViewGetter().ymax) || 10) : 10;
      if (name === 'VBSTEP') {
        if (!currentViewGetter) return 0.1;
        const vb = currentViewGetter();
        const span = Math.abs((Number(vb.xmax) || 10) - (Number(vb.xmin) || -10));
        return Number(vb.step) > 0 ? Number(vb.step) : Math.max(1e-6, span / 250);
      }
      if (name === 'LASTKEY') return currentUI?.getLastKey ? String(currentUI.getLastKey() || '') : '';
      if (Object.prototype.hasOwnProperty.call(NAMED_CONSTANTS, name)) return NAMED_CONSTANTS[name];
      if (BUILTIN_NAMES.has(name)) {
        this.fail(`„${name}" braucht Klammern, z. B. ${name}(10).`);
      }
      return this.getVar(name);
    }
    this.fail('Diesen Ausdruck verstehe ich nicht.');
  }
  callFunction(name, args) {
    const n = (i) => asNum(args[i] ?? 0, this.line);
    switch (name) {
      case 'ABS':
        return Math.abs(n(0));
      case 'INT':
        return Math.floor(n(0));
      case 'ROUND': {
        const digits = args.length >= 2 ? Math.max(0, Math.min(12, Math.trunc(n(1)))) : 0;
        if (!digits) return Math.round(n(0));
        const f = Math.pow(10, digits);
        return Math.round(n(0) * f) / f;
      }
      case 'SQR':
        return Math.sqrt(n(0));
      case 'SIN':
        return Math.sin(toRad(n(0)));
      case 'COS':
        return Math.cos(toRad(n(0)));
      case 'RND':
        return args.length ? Math.floor(Math.random() * n(0)) : Math.random();
      case 'LEN':
        return String(args[0] ?? '').length;
      case 'RGB':
        return rgbHex(n(0), n(1), n(2));
      case 'UCASE':
        return String(args[0] ?? '').toUpperCase();
      case 'LCASE':
        return String(args[0] ?? '').toLowerCase();
      case 'LEFT':
        return String(args[0] ?? '').slice(0, Math.max(0, Math.round(n(1))));
      case 'RIGHT': {
        const text = String(args[0] ?? '');
        const count = Math.max(0, Math.round(n(1)));
        return count ? text.slice(-count) : '';
      }
      case 'MID': {
        const text = String(args[0] ?? '');
        const start = Math.max(1, Math.round(n(1)));
        if (args.length > 2) return text.substr(start - 1, Math.max(0, Math.round(n(2))));
        return text.slice(start - 1);
      }
      case 'INSTR': {
        const haystack = String(args[0] ?? '');
        const needle = String(args[1] ?? '');
        return haystack.toLowerCase().indexOf(needle.toLowerCase()) + 1;
      }
      case 'VAL': {
        const match = String(args[0] ?? '').match(/-?\d+(\.\d+)?/);
        return match ? Number(match[0]) : 0;
      }
      case 'STR':
        return isNum(args[0]) ? formatNumber(args[0]) : String(args[0] ?? '');
      case 'CHR':
        return String.fromCharCode(Math.round(n(0)));
      case 'ASC':
        return String(args[0] ?? '').charCodeAt(0) || 0;
      case 'SGN': {
        const value = n(0);
        return value > 0 ? 1 : value < 0 ? -1 : 0;
      }
      case 'TAN':
        return Math.tan(toRad(n(0)));
      case 'ATN':
        return fromRad(Math.atan(n(0)));
      case 'ATN2':
        return fromRad(Math.atan2(n(0), n(1)));
      case 'DEG':
        return (n(0) * 180) / Math.PI;
      case 'RAD':
        return (n(0) * Math.PI) / 180;
      case 'EXP':
        return Math.exp(n(0));
      case 'LOG':
        return Math.log(n(0));
      case 'FIX':
        return Math.trunc(n(0));
      case 'TRIM':
        return String(args[0] ?? '').trim();
      case 'REPLACE':
        return String(args[0] ?? '').split(String(args[1] ?? '')).join(String(args[2] ?? ''));
      case 'SPACE':
        return ' '.repeat(Math.max(0, Math.min(2000, Math.round(n(0)))));
      case 'TIMER':
        return this.timer ? this.timer() : (Date.now() - currentRunStartedAt) / 1000;
      case 'MOUSEX':
        return currentMouseGetter ? (Number(currentMouseGetter().x) || 0) : 0;
      case 'MOUSEY':
        return currentMouseGetter ? (Number(currentMouseGetter().y) || 0) : 0;
      case 'MOUSEBTN':
        return currentMouseGetter ? (currentMouseGetter().btn ? 1 : 0) : 0;
      case 'VBXMIN':
        return currentViewGetter ? (Number(currentViewGetter().xmin) || -10) : -10;
      case 'VBXMAX':
        return currentViewGetter ? (Number(currentViewGetter().xmax) || 10) : 10;
      case 'VBYMIN':
        return currentViewGetter ? (Number(currentViewGetter().ymin) || -10) : -10;
      case 'VBYMAX':
        return currentViewGetter ? (Number(currentViewGetter().ymax) || 10) : 10;
      case 'VBSTEP': {
        if (!currentViewGetter) return 0.1;
        const vb = currentViewGetter();
        const span = Math.abs((Number(vb.xmax) || 10) - (Number(vb.xmin) || -10));
        return Number(vb.step) > 0 ? Number(vb.step) : Math.max(1e-6, span / 250);
      }
      case 'LASTKEY':
        return currentUI?.getLastKey ? String(currentUI.getLastKey() || '') : '';
      case 'KEYDOWN':
        return currentUI?.isKeyDown ? (currentUI.isKeyDown(String(args[0] ?? '')) ? 1 : 0) : 0;
      case 'CLICKED':
        return currentUI?.wasClicked ? (currentUI.wasClicked(String(args[0] ?? '')) ? 1 : 0) : 0;
      case 'GETTEXT':
        return currentUI?.getText ? String(currentUI.getText(String(args[0] ?? '')) ?? '') : '';
      case 'GETVAL':
        return currentUI?.getVal ? (Number(currentUI.getVal(String(args[0] ?? ''))) || 0) : 0;
      case 'PI':
        return Math.PI;
      case 'MIN':
        return Math.min(n(0), n(1));
      case 'MAX':
        return Math.max(n(0), n(1));
      case 'CINT':
      case 'CLNG':
        return Math.round(n(0));
      case 'CDBL':
        return n(0);
      case 'CSTR':
        return isNum(args[0]) ? formatNumber(args[0]) : String(args[0] ?? '');
      case 'CBOOL':
        return truth(args[0]) ? 1 : 0;
      case 'IIF':
        return truth(args[0]) ? (args[1] ?? '') : (args[2] ?? '');
      default:
        if (this.callUser) return this.callUser(name, args);
        this.fail(`Die Funktion „${name}" kenne ich nicht.`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Program parsing                                                    */
/* ------------------------------------------------------------------ */

function stripComment(raw) {
  let inString = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === '"') inString = !inString;
    if (inString) continue;
    if (c === "'") return raw.slice(0, i);
    if ((c === 'R' || c === 'r') && raw.slice(i, i + 3).toUpperCase() === 'REM') {
      const before = i === 0 || /[\s:]/.test(raw[i - 1]);
      const after = i + 3 >= raw.length || /[\s:]/.test(raw[i + 3]);
      if (before && after) return raw.slice(0, i);
    }
  }
  return raw;
}

export function parseProgram(source) {
  const entries = [];
  const rawLines = String(source).replace(/\r/g, '').split('\n');
  for (let sourceLine = 0; sourceLine < rawLines.length; sourceLine++) {
    const rawLine = rawLines[sourceLine];
    const line = stripComment(rawLine);
    if (!line.trim()) continue;
    const match = line.match(/^\s*(\d+)\s*(.*)$/);
    const number = match ? Number(match[1]) : null;
    const rest = match ? match[2] : line;

    let tokens;
    try {
      tokens = tokenize(rest);
    } catch (err) {
      throw new BasicError(err.message, number);
    }
    if (!tokens.length) continue;

    let current = [];
    for (const tok of tokens) {
      if (tok.t === 'op' && tok.v === ':') {
        if (current.length) entries.push({ number, tokens: current, sourceLine });
        current = [];
      } else current.push(tok);
    }
    if (current.length) entries.push({ number, tokens: current, sourceLine });
  }

  if (!entries.length) throw new BasicError('Das Programm ist noch leer.');

  if (entries.every((e) => e.number !== null)) {
    entries.sort((a, b) => a.number - b.number);
  }

  const labels = new Map();
  entries.forEach((entry, index) => {
    if (entry.number !== null && !labels.has(entry.number)) labels.set(entry.number, index);
  });

  return { entries, labels, numbered: entries.every((e) => e.number !== null) };
}

export function withImplicitLineNumbers(source) {
  const lines = String(source).replace(/\r/g, '').split('\n');
  const nonEmpty = lines.filter((l) => l.trim());
  const numbered = nonEmpty.filter((l) => /^\s*\d+\s*/.test(l)).length;

  if (numbered === 0) {
    return lines
      .map((line, i) => {
        if (!line.trim()) return line;
        return `${i + 1} ${line}`;
      })
      .join('\n');
  }
  if (numbered !== nonEmpty.length) {
    throw new BasicError('Bitte entweder alle Zeilen nummerieren oder keine.');
  }
  return source;
}

/* ------------------------------------------------------------------ */
/* Compile: block structure, subroutines, labels                      */
/* ------------------------------------------------------------------ */

const firstWord = (tokens) => (tokens[0]?.t === 'ident' ? tokens[0].v : null);


/** Index of the closing parenthesis for tokens[openIndex], or -1. */
function matchingParen(tokens, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.t !== 'op') continue;
    if (token.v === '(') depth++;
    else if (token.v === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Allows both "FD 50" and "FD(50)" — strips one outer pair of parentheses. */
function unwrapArgs(tokens) {
  if (tokens[0]?.t !== 'op' || tokens[0].v !== '(') return tokens;
  let depth = 0;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.t !== 'op') continue;
    if (token.v === '(') depth++;
    else if (token.v === ')') {
      depth--;
      if (depth === 0) return i === tokens.length - 1 ? tokens.slice(1, -1) : tokens;
    }
  }
  return tokens;
}

const isBlockIf = (tokens) => {
  if (tokens[0]?.v !== 'IF') return false;
  const last = tokens[tokens.length - 1];
  return last?.t === 'ident' && last.v === 'THEN';
};

function compile(entries) {
  const labels = new Map();
  entries.forEach((entry, index) => {
    if (entry.number !== null && !labels.has(entry.number)) labels.set(entry.number, index);
  });

  const ifInfo = new Array(entries.length).fill(null);
  const forEnd = new Map();
  const whileEnd = new Map();
  const whileStart = new Map();
  const doEnd = new Map();
  const doStart = new Map();
  const selectInfo = new Map();
  const subs = new Map();
  const defStart = new Map();

  // block structure
  const ifStack = [];
  const chains = new Map();
  const forStack = [];
  const whileStack = [];
  const doStack = [];
  const selectStack = [];

  for (let i = 0; i < entries.length; i++) {
    const tokens = entries[i].tokens;
    const word = firstWord(tokens);

    if (word === 'IF' && isBlockIf(tokens)) {
      ifStack.push(i);
      chains.set(i, [i]);
      ifInfo[i] = { kind: 'if' };
    } else if (word === 'ELSEIF') {
      const owner = ifStack[ifStack.length - 1];
      if (owner === undefined) throw new BasicError('ELSEIF ohne IF.', entries[i].number);
      chains.get(owner).push(i);
      ifInfo[i] = { kind: 'elseif', owner };
    } else if (word === 'ELSE') {
      const owner = ifStack[ifStack.length - 1];
      if (owner === undefined) throw new BasicError('ELSE ohne IF.', entries[i].number);
      chains.get(owner).push(i);
      ifInfo[i] = { kind: 'else', owner };
    } else if (word === 'END' && tokens[1]?.v === 'IF') {
      const owner = ifStack.pop();
      if (owner === undefined) throw new BasicError('END IF ohne IF.', entries[i].number);
      chains.get(owner).push(i);
      ifInfo[i] = { kind: 'endif', owner };
    } else if (word === 'WHILE') {
      whileStack.push(i);
    } else if (word === 'WEND') {
      const start = whileStack.pop();
      if (start === undefined) throw new BasicError('WEND ohne WHILE.', entries[i].number);
      whileEnd.set(start, i);
      whileStart.set(i, start);
    } else if (word === 'DO') {
      doStack.push(i);
    } else if (word === 'LOOP') {
      const start = doStack.pop();
      if (start === undefined) throw new BasicError('LOOP ohne DO.', entries[i].number);
      doEnd.set(start, i);
      doStart.set(i, start);
    } else if (word === 'SELECT' && tokens[1]?.v === 'CASE') {
      selectStack.push(i);
      selectInfo.set(i, { cases: [], elseIndex: null, endIndex: null });
    } else if (word === 'CASE') {
      const owner = selectStack[selectStack.length - 1];
      if (owner === undefined) throw new BasicError('CASE ohne SELECT CASE.', entries[i].number);
      const info = selectInfo.get(owner);
      if (tokens[1]?.v === 'ELSE') info.elseIndex = i;
      else info.cases.push(i);
    } else if (word === 'END' && tokens[1]?.v === 'SELECT') {
      const owner = selectStack.pop();
      if (owner === undefined) throw new BasicError('END SELECT ohne SELECT CASE.', entries[i].number);
      selectInfo.get(owner).endIndex = i;
    } else if (word === 'FOR') {
      forStack.push(i);
    } else if (word === 'NEXT') {
      const start = forStack.pop();
      if (start === undefined) throw new BasicError('NEXT ohne FOR.', entries[i].number);
      forEnd.set(start, i);
    }
  }
  if (ifStack.length) throw new BasicError('Hier fehlt ein END IF.');
  if (forStack.length) throw new BasicError('Hier fehlt ein NEXT.');
  if (whileStack.length) throw new BasicError('Hier fehlt ein WEND.');
  if (doStack.length) throw new BasicError('Hier fehlt ein LOOP.');
  if (selectStack.length) throw new BasicError('Hier fehlt ein END SELECT.');

  for (const [, list] of chains) {
    const end = list[list.length - 1];
    for (let k = 0; k < list.length; k++) {
      ifInfo[list[k]].next = list[k + 1] ?? end;
      ifInfo[list[k]].end = end;
    }
  }

  // subroutines / functions
  for (let i = 0; i < entries.length; i++) {
    const tokens = entries[i].tokens;
    const word = firstWord(tokens);
    if (word !== 'SUB' && word !== 'FUNCTION') continue;

    const kind = word === 'SUB' ? 'sub' : 'function';
    const name = tokens[1]?.v;
    if (!name) throw new BasicError(`Nach ${word} fehlt ein Name.`, entries[i].number);

    const params = [];
    let j = 2;
    if (tokens[j]?.v === '(') {
      j++;
      while (j < tokens.length && tokens[j].v !== ')') {
        if (tokens[j].t === 'ident' && (tokens[j].v === 'BYVAL' || tokens[j].v === 'BYREF')) {
          j++;
          continue;
        }
        if (tokens[j].t === 'ident') {
          const paramName = tokens[j].v;
          let paramType = null;
          if (tokens[j + 1]?.v === 'AS') {
            paramType = String(tokens[j + 2]?.v || '').toUpperCase();
            if (!TYPES.has(paramType)) {
              throw new BasicError(`Den Typ „${paramType}" kenne ich nicht.`, entries[i].number);
            }
            j += 2;
          }
          params.push({ name: paramName, type: paramType });
        }
        j++;
      }
    }

    if (tokens[j]?.v === ')') j++;

    let returnType = null;
    if (tokens[j]?.v === 'AS') {
      returnType = String(tokens[j + 1]?.v || '').toUpperCase();
      if (!TYPES.has(returnType)) {
        throw new BasicError(`Den Typ „${returnType}" kenne ich nicht.`, entries[i].number);
      }
    }

    let end = i + 1;
    while (end < entries.length) {
      const t = entries[end].tokens;
      if (t[0]?.v === 'END' && t[1]?.v === word) break;
      end++;
    }
    if (end >= entries.length) throw new BasicError(`Hier fehlt END ${word}.`, entries[i].number);

    subs.set(name, { kind, name, params, returnType, start: i, bodyStart: i + 1, end });
    defStart.set(i, end);
    i = end;
  }

  return { entries, labels, ifInfo, forEnd, whileEnd, whileStart, doEnd, doStart, selectInfo, subs, defStart };
}


/* ------------------------------------------------------------------ */
/* Static checks for the editor (VB6-like squiggles)                   */
/* ------------------------------------------------------------------ */

export function validateBasic(source) {
  const errors = [];
  const lines = String(source).replace(/\r/g, '').split('\n');
  const entries = [];

  lines.forEach((raw, index) => {
    const line = stripComment(raw);
    if (!line.trim()) return;
    let tokens;
    try {
      tokens = tokenize(line);
    } catch (err) {
      errors.push({ line: index, message: err.message });
      return;
    }
    if (tokens.length) entries.push({ index, tokens });
  });

  const add = (line, message) => {
    if (!errors.some((e) => e.line === line && e.message === message)) errors.push({ line, message });
  };

  const commas = (tokens) => {
    let depth = 0;
    let count = 0;
    for (const token of tokens) {
      if (token.t !== 'op') continue;
      if (token.v === '(') depth++;
      else if (token.v === ')') depth--;
      else if (token.v === ',' && depth === 0) count++;
    }
    return count;
  };

  for (const { index, tokens } of entries) {
    const open = tokens.filter((t) => t.t === 'op' && t.v === '(').length;
    const close = tokens.filter((t) => t.t === 'op' && t.v === ')').length;
    if (open > close) add(index, 'Hier fehlt eine schließende Klammer „)".');
    if (close > open) add(index, 'Hier ist eine Klammer zu viel.');

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.t === 'ident' && token.v !== 'TIMER' && token.v !== 'RND' && token.v !== 'PI' && token.v !== 'MOUSEX' && token.v !== 'MOUSEY' && token.v !== 'MOUSEBTN' && token.v !== 'LASTKEY' && token.v !== 'VBXMIN' && token.v !== 'VBXMAX' && token.v !== 'VBYMIN' && token.v !== 'VBYMAX' && token.v !== 'VBSTEP' && tokens[i - 1]?.v !== '.' && BUILTIN_NAMES.has(token.v) && tokens[i + 1]?.v !== '(') {
        add(index, `„${token.v}" braucht Klammern, z. B. ${token.v}(10).`);
      }
    }

    const word = firstWord(tokens);
    const rest = unwrapArgs(tokens.slice(1));
    const commaCount = commas(rest);

    if (word === 'BUTTON' && (commaCount < 3 || commaCount > 6)) {
      add(index, 'BUTTON braucht "name", "Text", x, y [, b, h [, vbCanvas|vbAxis]].');
    }
    if (word === 'TEXTBOX' && (commaCount < 2 || commaCount > 6)) {
      add(index, 'TEXTBOX braucht "name", x, y [, b, h [, "Starttext" [, vbCanvas|vbAxis]]].');
    }
    if (word === 'LABEL' && (commaCount < 3 || commaCount > 6)) {
      add(index, 'LABEL braucht "name", "Text", x, y [, b, h [, vbCanvas|vbAxis]].');
    }
    if (word === 'CHECKBOX' && (commaCount < 3 || commaCount > 5)) {
      add(index, 'CHECKBOX braucht "name", "Text", x, y [, wert [, vbCanvas|vbAxis]].');
    }
    if (word === 'SLIDER' && (commaCount < 5 || commaCount > 8)) {
      add(index, 'SLIDER braucht "name", x, y, min, max, wert [, step [, b [, vbCanvas|vbAxis]]].');
    }
    if (word === 'SETVAL' && commaCount !== 1) {
      add(index, 'SETVAL braucht "name", wert.');
    }
    if (word === 'SETTEXT' && commaCount !== 1) {
      add(index, 'SETTEXT braucht "name", "Text".');
    }
    if (word === 'SCREEN') {
      add(index, 'SCREEN gibt es hier nicht – die Zeichenfläche ist immer aktiv (nutze optional DRAWAXIS xmin, xmax, ymin, ymax).');
    } else if (word === 'GOSUB') {
      add(index, 'GOSUB gibt es hier nicht – nutze SUB Name … END SUB und CALL Name.');
    } else if (word === 'MOUSE') {
      add(index, 'MOUSE gibt es hier nicht – nutze MOUSEX, MOUSEY und MOUSEBTN (ohne Klammern).');
    } else if (word === 'SLEEP') {
      add(index, 'SLEEP gibt es hier nicht – nutze PAUSE ms (z. B. PAUSE 50).');
    } else if (tokens.length >= 2 && tokens[0].t === 'ident' && tokens[1].t === 'op' && tokens[1].v === ':' && !KEYWORDS.has(tokens[0].v.toUpperCase())) {
      add(index, `Sprung-Labels wie „${tokens[0].v}:“ gibt es hier nicht – nutze WHILE 1 … PAUSE 30 … WEND oder SUB … END SUB.`);
    }

    if (['FD', 'FORWARD', 'BK', 'BACK'].includes(word)) {
      if (!rest.length) add(index, `${word} braucht eine Zahl, z. B. ${word} 50.`);
      else if (commaCount > 0) add(index, `${word} nimmt nur eine Zahl, z. B. ${word} 50.`);
    }
    if (['RT', 'RIGHT', 'LT', 'LEFT'].includes(word)) {
      if (!rest.length) add(index, `${word} braucht einen Winkel, z. B. ${word} 90.`);
      else if (commaCount > 0) add(index, `${word} nimmt nur einen Winkel, z. B. ${word} 90.`);
    }
    if (word === 'SETXY' && commaCount !== 1) {
      add(index, 'SETXY braucht x und y, z. B. SETXY 10, 20.');
    }
    if (word === 'CIRCLE') {
      if (!rest.length) add(index, 'CIRCLE braucht einen Radius oder x, y, radius.');
      else if (commaCount !== 0 && commaCount !== 2) {
        add(index, 'CIRCLE nimmt einen Radius oder x, y, radius.');
      }
    }
    if (word === 'GOTO' && !rest.length) add(index, 'Nach GOTO fehlt eine Zeilennummer.');
    if ((word === 'IF' || word === 'ELSEIF') && !tokens.some((t) => t.t === 'ident' && t.v === 'THEN')) {
      add(index, 'Hier fehlt THEN.');
    }
    if (word === 'FOR') {
      if (!tokens.some((t) => t.t === 'op' && t.v === '=')) add(index, 'Nach dem Namen fehlt „=".');
      if (!tokens.some((t) => t.t === 'ident' && t.v === 'TO')) add(index, 'Hier fehlt TO.');
    }
    if (word === 'DIM' && !tokens.some((t) => t.v === 'AS') && !tokens.some((t) => t.v === '(')) {
      add(index, 'Schreibe z. B. DIM x AS INTEGER oder DIM a(5).');
    }
    if (word === 'LET') {
      if (tokens[1]?.t !== 'ident') add(index, 'Nach LET fehlt ein Name.');
      else if (tokens[2]?.v !== '=') add(index, 'Hier fehlt ein „=".');
    }
    if (word === 'CALL' && tokens[1]?.t !== 'ident') add(index, 'Nach CALL fehlt ein Name.');
    if ((word === 'SUB' || word === 'FUNCTION') && tokens[1]?.t !== 'ident') {
      add(index, `Nach ${word} fehlt ein Name.`);
    }
    if ((word === 'COLOR' || word === 'PEN') && !rest.length) add(index, `Nach ${word} fehlt eine Farbe.`);
    if (word === 'CONST') {
      if (tokens[1]?.t !== 'ident') add(index, 'Nach CONST fehlt ein Name.');
      else if (tokens[2]?.v !== '=') add(index, 'Schreibe z. B. CONST PI = 3.14.');
    }
    if (word === 'PSET' && commaCount !== 1) {
      add(index, 'PSET braucht x und y, z. B. PSET 10, 20.');
    }
    if (word === 'LINE' && commaCount !== 3) {
      add(index, 'LINE braucht x1, y1, x2, y2.');
    }
    if (word === 'RECT' && commaCount !== 3) {
      add(index, 'RECT braucht x, y, breite, hoehe.');
    }
    if (word === 'ELLIPSE' && commaCount !== 3) {
      add(index, 'ELLIPSE braucht x, y, rx, ry.');
    }
    if (word === 'TRIANGLE' && commaCount !== 5) {
      add(index, 'TRIANGLE braucht x1, y1, x2, y2, x3, y3.');
    }
    if (word === 'ARC' && commaCount !== 4) {
      add(index, 'ARC braucht x, y, radius, startGrad, endGrad.');
    }
    if (word === 'HT' || word === 'HIDETURTLE' || word === 'ST' || word === 'SHOWTURTLE' || word === 'DASHED' || word === 'SOLID') {
      if (tokens.length > 1) add(index, `${word} braucht keine Angaben.`);
    }
    if (word === 'DRAWAXIS') {
      if (rest.length && ![0, 1, 2, 3, 4].includes(commaCount)) {
        add(index, 'DRAWAXIS nimmt 0, 1 (Stil), 2 (xmax, ymax), 3 (xmax, ymax, Stil), 4 (xmin, xmax, ymin, ymax) oder 5 Angaben (xmin, xmax, ymin, ymax, Stil).');
      }
    }
    if (word === 'LEGEND' && !rest.length) {
      add(index, 'LEGEND braucht einen Text, z. B. LEGEND "r = Radius".');
    }
    if (word === 'BGCOLOR' && !rest.length) {
      add(index, 'Nach BGCOLOR fehlt eine Farbe, z. B. BGCOLOR "schwarz".');
    }
    if (word === 'ARROW' && commaCount !== 3) {
      add(index, 'ARROW braucht x1, y1, x2, y2.');
    }
    if (word === 'PAUSE' || word === 'WAIT') {
      if (!rest.length) add(index, `${word} braucht Millisekunden, z. B. ${word} 50.`);
      else if (commaCount > 0) add(index, `${word} nimmt nur eine Zahl.`);
    }
    if (word === 'DRAWAXIS3D') {
      if (rest.length && commaCount !== 0 && commaCount !== 5) {
        add(index, 'DRAWAXIS3D nimmt 0, 1 (Bereich) oder 6 Angaben (xmin, xmax, ymin, ymax, zmin, zmax).');
      }
    }
    if (word === 'LINE3D' && commaCount !== 5) add(index, 'LINE3D braucht x1, y1, z1, x2, y2, z2.');
    if (word === 'ARROW3D' && commaCount !== 5) add(index, 'ARROW3D braucht x1, y1, z1, x2, y2, z2.');
    if (word === 'CAMERA' && commaCount !== 1) add(index, 'CAMERA braucht yaw, pitch.');
    if (word === 'POINT3D' && commaCount !== 2) add(index, 'POINT3D braucht x, y, z.');
    if (word === 'TEXT3D' && commaCount !== 3) add(index, 'TEXT3D braucht "Text", x, y, z.');
    if (word === 'BOX3D' && commaCount !== 5) add(index, 'BOX3D braucht x, y, z, dx, dy, dz.');
    if ((word === 'CONE3D' || word === 'CYLINDER3D') && commaCount !== 4) {
      add(index, `${word} braucht x, y, z, r, h.`);
    }
    if (word === 'SPHERE3D' && commaCount !== 3) add(index, 'SPHERE3D braucht x, y, z, r.');
    if (word === 'PYRAMID3D' && commaCount !== 4) add(index, 'PYRAMID3D braucht x, y, z, breite, hoehe.');
    if (word === 'TORUS3D' && commaCount !== 4) add(index, 'TORUS3D braucht x, y, z, R, r.');
    if (word === 'BEEP' && tokens.length > 1) {
      add(index, 'BEEP braucht keine Angaben.');
    }
    if (word === 'BGIMAGE' && (!rest.length || commaCount > 0)) {
      add(index, 'BGIMAGE braucht eine Bild-Adresse in Anführungszeichen (oder "" zum Ausblenden).');
    }
    if (word === 'SAVEFILE' && commaCount !== 1) {
      add(index, 'SAVEFILE braucht "datei.txt", text.');
    }
    if (word === 'LOADFILE' && rest.length !== 1) {
      add(index, 'LOADFILE braucht genau eine Variable, z. B. LOADFILE inhalt$.');
    }
    if (word === 'SAVEDATA' && commaCount !== 1) {
      add(index, 'SAVEDATA braucht "schluessel", wert.');
    }
    if (word === 'LOADDATA' && commaCount !== 1) {
      add(index, 'LOADDATA braucht "schluessel", variable.');
    }
    if (word === 'STOPMUSIC' && tokens.length > 1) {
      add(index, 'STOPMUSIC braucht keine Angaben.');
    }
    if (word === 'TONE' && commaCount !== 1) {
      add(index, 'TONE braucht frequenz, dauerMs (z. B. TONE 440, 250).');
    }
    if (word === 'PLAY' && commaCount > 1) {
      add(index, 'PLAY braucht "melodie" [, TRUE|FALSE].');
    }
    if (word === 'PLAYMIDI' && commaCount > 1) {
      add(index, 'PLAYMIDI braucht "datei.mid" [, TRUE|FALSE].');
    }
    if (word === 'MUSICVOL' && (!rest.length || commaCount > 0)) {
      add(index, 'MUSICVOL braucht eine Lautstärke 0–100.');
    }
    if (word === 'SFX' && (!rest.length || commaCount > 0)) {
      add(index, 'SFX braucht einen Effektnamen oder Dateinamen, z. B. SFX "bell".');
    }
    if (word === 'SFXVOL' && (!rest.length || commaCount > 0)) {
      add(index, 'SFXVOL braucht eine Lautstärke 0–100.');
    }
    if (word === 'SAY' && (!rest.length || commaCount > 2)) {
      add(index, 'SAY braucht text [, "W"|"M" [, "Stimme"]].');
    }
    if (word === 'SPRITE' && (!rest.length || (commaCount !== 0 && commaCount !== 2 && commaCount !== 3))) {
      add(index, 'SPRITE braucht "" zum Ausblenden oder "bild.png", x, y [, groessePct].');
    }
    if (word === 'WALK' && (commaCount !== 1 && commaCount !== 2)) {
      add(index, 'WALK braucht x, y [, tempo].');
    }
    if (word === 'SPRITEFRAMES' && (commaCount < 1 || commaCount > 3)) {
      add(index, 'SPRITEFRAMES braucht 2 bis 4 Bild-URLs, z. B. SPRITEFRAMES "stand.png", "walk1.png", "walk2.png".');
    }
    if (word === 'WALKAREA') {
      const upper1 = rest[0]?.v?.toUpperCase?.();
      const isMode = rest.length === 1 && (upper1 === 'DEBUG' || upper1 === 'OFF' || upper1 === 'CLEAR');
      if (!isMode && (!rest.length || commaCount < 5 || (commaCount + 1) % 2 !== 0)) {
        add(index, 'WALKAREA braucht mindestens 3 Ecken (6 Zahlen: x1, y1, x2, y2, x3, y3…) oder DEBUG / OFF.');
      }
    }
    if (word === 'PENWIDTH') {
      if (!rest.length) add(index, 'PENWIDTH braucht eine Zahl, z. B. PENWIDTH 5.');
      else if (commaCount > 0) add(index, 'PENWIDTH nimmt nur eine Zahl.');
    }
    if (word === 'TEXT' && commaCount !== 2) {
      add(index, 'TEXT braucht Text, x und y, z. B. TEXT "Hallo", 0, 40.');
    }
    if (word === 'INPUT' && tokens.length < 2) {
      add(index, 'Nach INPUT fehlt ein Variablenname.');
    }
    if (word === 'WHILE' && !rest.length) add(index, 'Nach WHILE fehlt eine Bedingung.');
    if (word === 'FILL' || word === 'NOFILL') {
      if (tokens.length > 1) add(index, `${word} braucht keine Angaben.`);
    }
  }

  // block structure
  const stack = [];
  for (const { index, tokens } of entries) {
    const word = firstWord(tokens);
    const second = tokens[1]?.v;

    if (word === 'IF' && isBlockIf(tokens)) stack.push({ kind: 'IF', line: index });
    else if (word === 'ELSEIF' || word === 'ELSE') {
      if (!stack.some((entry) => entry.kind === 'IF')) add(index, `${word} ohne IF.`);
    } else if (word === 'END' && second === 'IF') {
      const top = stack.pop();
      if (!top || top.kind !== 'IF') add(index, 'END IF ohne IF.');
    } else if (word === 'WHILE') {
      stack.push({ kind: 'WHILE', line: index });
    } else if (word === 'WEND') {
      const top = stack.pop();
      if (!top || top.kind !== 'WHILE') add(index, 'WEND ohne WHILE.');
    } else if (word === 'DO') {
      stack.push({ kind: 'DO', line: index });
    } else if (word === 'LOOP') {
      const top = stack.pop();
      if (!top || top.kind !== 'DO') add(index, 'LOOP ohne DO.');
    } else if (word === 'SELECT' && second === 'CASE') {
      stack.push({ kind: 'SELECT', line: index });
    } else if (word === 'CASE') {
      if (!stack.some((entry) => entry.kind === 'SELECT')) add(index, 'CASE ohne SELECT CASE.');
    } else if (word === 'END' && second === 'SELECT') {
      const top = stack.pop();
      if (!top || top.kind !== 'SELECT') add(index, 'END SELECT ohne SELECT CASE.');
    } else if (word === 'FOR') {
      stack.push({ kind: 'FOR', line: index });
    } else if (word === 'NEXT') {
      const top = stack.pop();
      if (!top || top.kind !== 'FOR') add(index, 'NEXT ohne FOR.');
    } else if (word === 'SUB' || word === 'FUNCTION') {
      stack.push({ kind: word, line: index });
    } else if (word === 'END' && (second === 'SUB' || second === 'FUNCTION')) {
      const top = stack.pop();
      if (!top || top.kind !== second) add(index, `END ${second} ohne ${second}.`);
    }
  }

  for (const open of stack) {
    add(
      open.line,
      open.kind === 'FOR'
        ? 'Hier fehlt ein NEXT.'
        : open.kind === 'WHILE'
          ? 'Hier fehlt ein WEND.'
          : open.kind === 'IF'
            ? 'Hier fehlt ein END IF.'
            : `Hier fehlt END ${open.kind}.`
    );
  }

  return errors.sort((a, b) => a.line - b.line);
}

/* ------------------------------------------------------------------ */
/* Execution                                                          */
/* ------------------------------------------------------------------ */

export function runBasic(source, options = {}) {
  const {
    onPrint = () => {},
    onClear = () => {},
    onWarning = null,
    turtle = {},
    maxSteps = 200000,
    maxOutput = 20000,
    ask = typeof globalThis.prompt === 'function' ? (message) => globalThis.prompt(message, '') : () => '',
  } = options;

  currentRunStartedAt = Date.now();
  currentAngleMode = 'DEG';
  currentMouseGetter = typeof options.getMouse === 'function'
    ? options.getMouse
    : (typeof turtle.getMouse === 'function' ? turtle.getMouse : null);
  currentViewGetter = typeof options.getViewBounds === 'function'
    ? options.getViewBounds
    : (typeof turtle.getViewBounds === 'function' ? turtle.getViewBounds : null);
  currentUI = options.ui || turtle.ui || null;
  const parsed = parseProgram(withImplicitLineNumbers(source));
  const { entries, labels, ifInfo, forEnd, whileEnd, whileStart, doEnd, doStart, selectInfo, subs, defStart } = compile(parsed.entries);

  const state = { steps: 0, outputCount: 0, depth: 0, pendingPauseMs: 0, pendingWaitKey: false, waitKeyTarget: null, pendingLoadFile: false, loadFileTarget: null, warnedLongLoop: false };

  const print = (text, newline = true) => {
    state.outputCount++;
    if (state.outputCount > maxOutput) {
      throw new BasicError(
        `Das Programm schreibt zu viel: mehr als ${maxOutput} Ausgaben. Tipp: Gib weniger aus, z. B. nur jede 10. Zahl.`
      );
    }
    onPrint(text, newline);
  };

  const getVar = (frame, name) => {
    if (frame.locals.has(name)) return frame.locals.get(name);
    if (frame.globals.has(name)) return frame.globals.get(name);
    return 0;
  };

  const setVar = (frame, name, value, line = null) => {
    if (frame.consts?.has(name)) {
      throw new BasicError(`„${name}" ist eine Konstante und kann nicht geändert werden.`, line);
    }
    const type = frame.types?.get(name);
    const clean = type ? coerce(value, type, line) : value;
    if (frame.funcName && frame.funcName === name) {
      frame.returnValue = frame.returnType ? coerce(clean, frame.returnType, line) : clean;
    } else if (frame.globals && !frame.locals.has(name) && frame.globals.has(name)) {
      // Classic VB6 behavior: assigning to an existing module-level variable inside a SUB updates it.
      frame.globals.set(name, clean);
    } else {
      frame.locals.set(name, clean);
    }
  };

  const findArray = (frame, name) => frame.arrays.get(name) || frame.globalArrays?.get(name) || null;

  function getArrayItem(frame, name, index, line) {
    const arr = findArray(frame, name);
    if (!arr) throw new BasicError(`„${name}" ist kein Feld.`, line);
    const position = Math.round(asNum(index, line));
    if (position < arr.lower || position > arr.upper) {
      throw new BasicError(
        `Index ${position} gibt es nicht – „${name}" geht von ${arr.lower} bis ${arr.upper}.`,
        line
      );
    }
    return arr.values[position - arr.lower];
  }

  function setArrayItem(frame, name, index, value, line) {
    const arr = findArray(frame, name);
    if (!arr) throw new BasicError(`„${name}" ist kein Feld.`, line);
    const position = Math.round(asNum(index, line));
    if (position < arr.lower || position > arr.upper) {
      throw new BasicError(
        `Index ${position} gibt es nicht – „${name}" geht von ${arr.lower} bis ${arr.upper}.`,
        line
      );
    }
    arr.values[position - arr.lower] = arr.type ? coerce(value, arr.type, line) : value;
  }

  function evaluate(tokens, line, frame) {
    const p = new Parser(tokens, line);
    p.getVar = (name) => getVar(frame, name);
    p.callUser = (name, args) => callUser(name, args, frame, line);
    p.hasArray = (name) => Boolean(findArray(frame, name));
    p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
    p.arrayBounds = (name) => {
      const arr = findArray(frame, name);
      return arr ? { lower: arr.lower, upper: arr.upper } : null;
    }
    return p.expression();
  }

  function evaluateAll(tokens, line, frame, hint) {
    const p = new Parser(tokens, line);
    p.getVar = (name) => getVar(frame, name);
    p.callUser = (name, args) => callUser(name, args, frame, line);
    p.hasArray = (name) => Boolean(findArray(frame, name));
    p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
    p.arrayBounds = (name) => {
      const arr = findArray(frame, name);
      return arr ? { lower: arr.lower, upper: arr.upper } : null;
    }
    const value = p.expression();
    if (!p.atEnd()) throw new BasicError(hint || 'Hier steht zu viel.', line);
    return value;
  }

  function callUser(name, args, frame, line) {
    const def = subs.get(name);
    if (!def || def.kind !== 'function') {
      throw new BasicError(`Die Funktion „${name}" kenne ich nicht.`, line);
    }
    return invoke(def, args, frame, line);
  }

  function invoke(def, args, frame, line) {
    if (state.depth >= 40) throw new BasicError('Zu viele verschachtelte Aufrufe.', line);
    if (args.length !== def.params.length) {
      throw new BasicError(
        `${def.name} braucht ${def.params.length} Wert(e), bekommen ${args.length}.`,
        line
      );
    }
    const locals = new Map();
    def.params.forEach((param, index) => locals.set(param.name, args[index] ?? 0));
    const callFrame = {
      locals,
      globals: frame.globals,
      globalArrays: frame.globalArrays || frame.arrays,
      types: new Map(),
      arrays: new Map(),
      consts: new Set(),
      funcName: def.kind === 'function' ? def.name : null,
      returnType: def.returnType || null,
      returnValue: undefined,
    };
    def.params.forEach((param, index) => {
      if (param.type) {
        callFrame.types.set(param.name, param.type);
        callFrame.locals.set(param.name, coerce(locals.get(param.name), param.type, line));
      }
    });
    state.depth++;
    let signal;
    try {
      signal = runRange(def.bodyStart, def.end, callFrame);
    } finally {
      state.depth--;
    }
    if (callFrame.returnValue !== undefined) return callFrame.returnValue;
    return signal?.value ?? 0;
  }

  function findThen(tokens, line) {
    const index = tokens.findIndex((t) => t.t === 'ident' && t.v === 'THEN');
    if (index === -1) throw new BasicError('Hier fehlt THEN.', line);
    return index;
  }

  function evalCondition(tokens, line, frame) {
    const thenIndex = findThen(tokens, line);
    return truth(evaluate(tokens.slice(1, thenIndex), line, frame));
  }

  function colorValue(args, line, frame) {
    const first = args[0];
    // Resolve VB color constants (vbRed, vbGreen, …) and string variables before unquoted color names
    if (args.length === 1 && first && first.t === 'ident' && first.v !== 'RGB') {
      const upper = String(first.v).toUpperCase();
      if (upper in NAMED_CONSTANTS && typeof NAMED_CONSTANTS[upper] === 'string') {
        return NAMED_CONSTANTS[upper].toLowerCase();
      }
      if (frame?.locals?.has(first.v)) return String(frame.locals.get(first.v)).toLowerCase();
      if (frame?.globals?.has(first.v)) return String(frame.globals.get(first.v)).toLowerCase();
      if (frame?.locals?.has(upper)) return String(frame.locals.get(upper)).toLowerCase();
      if (frame?.globals?.has(upper)) return String(frame.globals.get(upper)).toLowerCase();
      return String(first.v).toLowerCase();
    }
    if (args.length === 1 && first && first.t === 'str') {
      return String(first.v).toLowerCase();
    }
    return String(evaluateAll(args, line, frame, 'COLOR braucht eine Farbe, z. B. COLOR "rot" oder COLOR RGB(0, 0, 255).')).toLowerCase();
  }

  function execSimple(tokens, line, frame) {
    const word = firstWord(tokens);

    if (word === 'PRINT') {
      const p = new Parser(tokens.slice(1), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      }
      let text = '';
      let suppress = false;
      while (!p.atEnd()) {
        const v = p.expression();
        text += isNum(v) ? formatNumber(v) : String(v);
        if (p.isOp(';')) {
          p.next();
          if (p.atEnd()) suppress = true;
          continue;
        }
        if (p.isOp(',')) {
          p.next();
          text += ' ';
          continue;
        }
        break;
      }
      if (!p.atEnd()) p.fail('Nach PRINT passt das nicht mehr.');
      print(text, !suppress);
      return {};
    }

    if (word === 'DIM') {
      let index = 1;
      while (index < tokens.length) {
        const nameToken = tokens[index++];
        if (!nameToken || nameToken.t !== 'ident') {
          throw new BasicError('Nach DIM fehlt ein Name.', line);
        }
        if (KEYWORDS.has(nameToken.v) || BUILTIN_NAMES.has(nameToken.v)) {
          throw new BasicError(`„${nameToken.v}" ist ein reservierter Name.`, line);
        }

        let upper = null;
        if (tokens[index]?.v === '(') {
          const close = matchingParen(tokens, index);
          if (close === -1) throw new BasicError('Hier fehlt eine schließende Klammer.', line);
          const sizeTokens = tokens.slice(index + 1, close);
          if (!sizeTokens.length) throw new BasicError('Nach DIM fehlt die Größe, z. B. DIM a(5).', line);
          upper = Math.round(asNum(evaluate(sizeTokens, line, frame), line));
          if (upper < 0 || upper > MAX_ARRAY_UPPER) {
            throw new BasicError(
              `Ein Feld darf höchstens ${MAX_ARRAY_UPPER.toLocaleString('de-AT')} als oberen Index haben (also ${(MAX_ARRAY_UPPER + 1).toLocaleString('de-AT')} Plätze).`,
              line
            );
          }
          index = close + 1;
        }

        let type = null;
        if (tokens[index]?.v === 'AS') {
          index++;
          const typeToken = tokens[index++];
          type = String(typeToken?.v || '').toUpperCase();
          if (!TYPES.has(type)) {
            throw new BasicError(
              `Den Typ „${type || '?'}" kenne ich nicht. Nimm INTEGER, LONG, SINGLE, DOUBLE, STRING, BOOLEAN oder COLOR.`,
              line
            );
          }
        }

        if (upper !== null) {
          const values = new Array(upper + 1).fill(emptyValue(type || 'NUMBER'));
          frame.arrays.set(nameToken.v, { lower: 0, upper, type, values });
        } else {
          if (!type) throw new BasicError('Schreibe z. B. „DIM zahl AS INTEGER" oder „DIM a(5)".', line);
          frame.locals.set(nameToken.v, emptyValue(type));
          frame.types.set(nameToken.v, type);
        }

        if (tokens[index]?.v === ',') {
          index++;
          continue;
        }
        break;
      }
      if (index < tokens.length) throw new BasicError('Nach DIM passt das nicht mehr.', line);
      return {};
    }

    if (word === 'CONST') {
      let index = 1;
      while (index < tokens.length) {
        const nameToken = tokens[index++];
        if (!nameToken || nameToken.t !== 'ident') throw new BasicError('Nach CONST fehlt ein Name.', line);
        if (tokens[index]?.v !== '=') throw new BasicError('Schreibe z. B. CONST PI = 3.14.', line);
        index++;
        let end = index;
        let depth = 0;
        while (end < tokens.length) {
          const value = tokens[end].v;
          if (value === '(') depth++;
          else if (value === ')') depth--;
          else if (value === ',' && depth === 0) break;
          end++;
        }
        setVar(frame, nameToken.v, evaluate(tokens.slice(index, end), line, frame), line);
        frame.consts.add(nameToken.v);
        index = end;
        if (tokens[index]?.v === ',') {
          index++;
          continue;
        }
        break;
      }
      if (index < tokens.length) throw new BasicError('Nach CONST passt das nicht mehr.', line);
      return {};
    }

    if (word === 'LET') {
      const name = tokens[1];
      if (!name || name.t !== 'ident') throw new BasicError('Nach LET fehlt ein Name.', line);
      if (tokens[2]?.v === '(') {
        const close = matchingParen(tokens, 2);
        if (close === -1) throw new BasicError('Hier fehlt eine schließende Klammer.', line);
        if (tokens[close + 1]?.v !== '=') throw new BasicError('Hier fehlt ein „=".', line);
        const indexValue = evaluate(tokens.slice(3, close), line, frame);
        const value = evaluate(tokens.slice(close + 2), line, frame);
        setArrayItem(frame, name.v, indexValue, value, line);
        return {};
      }
      if (tokens[2]?.v !== '=') throw new BasicError('Hier fehlt ein „=".', line);
      setVar(frame, name.v, evaluate(tokens.slice(3), line, frame), line);
      return {};
    }

    if (word === 'IF') {
      const thenIndex = findThen(tokens, line);
      if (truth(evaluate(tokens.slice(1, thenIndex), line, frame))) {
        const rest = tokens.slice(thenIndex + 1);
        if (!rest.length) return {};
        if (rest.length === 1 && rest[0].t === 'num') {
          const target = rest[0].v;
          if (!labels.has(target)) throw new BasicError(`Die Zeile ${target} gibt es nicht.`, line);
          return { jumpTo: labels.get(target) };
        }
        return execSimple(rest, line, frame);
      }
      return {};
    }

    if (word === 'GOTO') {
      const target = evaluateAll(tokens.slice(1), line, frame, 'GOTO nimmt nur eine Zeilennummer.');
      if (!labels.has(target)) throw new BasicError(`Die Zeile ${target} gibt es nicht.`, line);
      return { jumpTo: labels.get(target) };
    }

    if (word === 'CALL') {
      const p = new Parser(tokens.slice(1), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      }
      const nameToken = p.next();
      if (!nameToken || nameToken.t !== 'ident') throw new BasicError('Nach CALL fehlt ein Name.', line);
      const args = [];
      if (p.isOp('(')) {
        p.next();
        if (!p.isOp(')')) {
          args.push(p.expression());
          while (p.isOp(',')) {
            p.i++;
            args.push(p.expression());
          }
        }
        p.eatOp(')');
      }
      if (!p.atEnd()) p.fail('Nach dem Aufruf passt das nicht mehr.');
      const def = subs.get(nameToken.v);
      if (!def) throw new BasicError(`Das Unterprogramm „${nameToken.v}" kenne ich nicht.`, line);
      if (def.kind === 'function') {
        throw new BasicError(`„${nameToken.v}" ist eine Funktion – benutze sie in einer Rechnung.`, line);
      }
      invoke(def, args, frame, line);
      return {};
    }

    if (word && subs.has(word) && tokens[1]?.v === '(') {
      const def = subs.get(word);
      if (def.kind === 'sub') {
        const p = new Parser(tokens.slice(1), line);
        p.getVar = (name) => getVar(frame, name);
        p.callUser = (name, args) => callUser(name, args, frame, line);
        p.hasArray = (name) => Boolean(findArray(frame, name));
        p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
        p.arrayBounds = (name) => {
          const arr = findArray(frame, name);
          return arr ? { lower: arr.lower, upper: arr.upper } : null;
        }
        p.eatOp('(');
        const args = [];
        if (!p.isOp(')')) {
          args.push(p.expression());
          while (p.isOp(',')) {
            p.i++;
            args.push(p.expression());
          }
        }
        p.eatOp(')');
        invoke(def, args, frame, line);
        return {};
      }
    }

    if (word === 'PENWIDTH') {
      const width = asNum(
        evaluateAll(unwrapArgs(tokens.slice(1)), line, frame, 'PENWIDTH braucht eine Zahl, z. B. PENWIDTH 5.'),
        line
      );
      if (turtle.penWidth) turtle.penWidth(width);
      return {};
    }

    if (word === 'FILL') {
      if (turtle.fill) turtle.fill(true);
      return {};
    }

    if (word === 'NOFILL') {
      if (turtle.fill) turtle.fill(false);
      return {};
    }

    if (word === 'TEXT') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      }
      const text = String(p.expression());
      if (!p.isOp(',')) p.fail('TEXT braucht Text, x und y, z. B. TEXT "Hallo", 0, 40.');
      p.next();
      const x = asNum(p.expression(), line);
      p.eatOp(',');
      const y = asNum(p.expression(), line);
      if (!p.atEnd()) p.fail('TEXT braucht Text, x und y, z. B. TEXT "Hallo", 0, 40.');
      if (turtle.text) turtle.text(text, x, y);
      return {};
    }

    if (word === 'INPUT') {
      let promptText = 'Eingabe:';
      let variable;
      if (tokens.length === 2 && tokens[1].t === 'ident') {
        variable = tokens[1].v;
      } else {
        if (tokens[1]?.t !== 'str') throw new BasicError('Schreibe z. B. INPUT "Wie heißt du"; name.', line);
        promptText = tokens[1].v;
        const separator = tokens[2]?.v;
        if (separator !== ';' && separator !== ',') {
          throw new BasicError('Schreibe z. B. INPUT "Wie heißt du"; name.', line);
        }
        if (tokens[3]?.t !== 'ident') throw new BasicError('Nach INPUT fehlt ein Variablenname.', line);
        variable = tokens[3].v;
      }
      const raw = ask(promptText);
      const text = raw == null ? '' : String(raw).trim();
      const value = /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : text;
      setVar(frame, variable, value, line);
      return {};
    }

    if (word === 'PSET') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      };
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const x = asNum(p.expression(), line);
      if (!p.isOp(',')) p.fail('PSET braucht x und y, z. B. PSET 10, 20.');
      p.next();
      const y = asNum(p.expression(), line);
      if (!p.atEnd()) p.fail('PSET braucht x und y, z. B. PSET 10, 20.');
      if (turtle.pset) turtle.pset(x, y);
      return {};
    }

    if (word === 'LINE') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      };
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const x1 = asNum(p.expression(), line);
      if (!p.isOp(',')) p.fail('LINE braucht x1, y1, x2, y2.');
      p.next();
      const y1 = asNum(p.expression(), line);
      if (!p.isOp(',')) p.fail('LINE braucht x1, y1, x2, y2.');
      p.next();
      const x2 = asNum(p.expression(), line);
      if (!p.isOp(',')) p.fail('LINE braucht x1, y1, x2, y2.');
      p.next();
      const y2 = asNum(p.expression(), line);
      if (!p.atEnd()) p.fail('LINE braucht x1, y1, x2, y2.');
      if (turtle.line) turtle.line(x1, y1, x2, y2);
      return {};
    }

    if (word === 'RECT' || word === 'ELLIPSE' || word === 'TRIANGLE' || word === 'ARC') {
      const spec = {
        RECT: { count: 4, msg: 'RECT braucht x, y, breite, hoehe.' },
        ELLIPSE: { count: 4, msg: 'ELLIPSE braucht x, y, rx, ry.' },
        TRIANGLE: { count: 6, msg: 'TRIANGLE braucht x1, y1, x2, y2, x3, y3.' },
        ARC: { count: 5, msg: 'ARC braucht x, y, radius, startGrad, endGrad.' },
      }[word];
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      };
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const nums = [];
      for (let i = 0; i < spec.count; i += 1) {
        if (i > 0) {
          if (!p.isOp(',')) p.fail(spec.msg);
          p.next();
        }
        nums.push(asNum(p.expression(), line));
      }
      if (!p.atEnd()) p.fail(spec.msg);
      if (word === 'RECT' && turtle.rect) turtle.rect(...nums);
      if (word === 'ELLIPSE' && turtle.ellipse) turtle.ellipse(...nums);
      if (word === 'TRIANGLE' && turtle.triangle) turtle.triangle(...nums);
      if (word === 'ARC' && turtle.arc) {
        if (currentAngleMode === 'RAD') {
          turtle.arc(nums[0], nums[1], nums[2], (nums[3] * 180) / Math.PI, (nums[4] * 180) / Math.PI);
        } else {
          turtle.arc(...nums);
        }
      }
      return {};
    }

    if (word === 'DEG') {
      currentAngleMode = 'DEG';
      return {};
    }

    if (word === 'RAD') {
      currentAngleMode = 'RAD';
      return {};
    }

    if (word === 'HT' || word === 'HIDETURTLE') {
      if (turtle.hideTurtle) turtle.hideTurtle();
      return {};
    }

    if (word === 'ST' || word === 'SHOWTURTLE') {
      if (turtle.showTurtle) turtle.showTurtle();
      return {};
    }

    if (word === 'DRAWAXIS') {
      const argTokens = unwrapArgs(tokens.slice(1));
      let xmin = -10;
      let xmax = 10;
      let ymin = -10;
      let ymax = 10;
      let axisStyle = 1; // vbAxisCenter
      if (argTokens.length > 0) {
        const p = new Parser(argTokens, line);
        p.getVar = (name) => getVar(frame, name);
        p.callUser = (name, args) => callUser(name, args, frame, line);
        const vals = [asNum(p.expression(), line)];
        while (p.isOp(',')) {
          p.next();
          vals.push(asNum(p.expression(), line));
        }
        if (!p.atEnd() || ![1, 2, 3, 4, 5].includes(vals.length)) {
          p.fail('DRAWAXIS nimmt 0, 1 (Stil), 2 (xmax, ymax), 3 (xmax, ymax, Stil), 4 (xmin, xmax, ymin, ymax) oder 5 Angaben.');
        }
        if (vals.length === 1) {
          axisStyle = vals[0];
        } else if (vals.length === 2 || vals.length === 3) {
          xmax = Math.abs(vals[0]);
          xmin = -xmax;
          ymax = Math.abs(vals[1]);
          ymin = -ymax;
          if (vals.length === 3) axisStyle = vals[2];
        } else {
          [xmin, xmax, ymin, ymax] = vals;
          if (vals.length === 5) axisStyle = vals[4];
        }
      }
      if (xmin >= xmax || ymin >= ymax) {
        throw new BasicError('DRAWAXIS: xmin muss kleiner als xmax und ymin kleiner als ymax sein.', line);
      }
      const mode = axisStyle === 0 ? 'none' : axisStyle === 2 ? 'frame' : 'center';
      if (turtle.drawAxis) turtle.drawAxis(xmin, xmax, ymin, ymax, mode);
      return {};
    }

    if (word === 'LEGEND') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const values = [String(p.expression())];
      while (p.isOp(',')) {
        p.next();
        values.push(String(p.expression()));
      }
      if (!p.atEnd()) p.fail('LEGEND braucht einen oder mehrere Texte, z. B. LEGEND "r = Radius".');
      if (turtle.legend) {
        for (const v of values) turtle.legend(v);
      }
      return {};
    }

    if (word === 'DASHED') {
      if (turtle.setDashed) turtle.setDashed(true);
      return {};
    }

    if (word === 'SOLID') {
      if (turtle.setDashed) turtle.setDashed(false);
      return {};
    }

    if (word === 'BGCOLOR') {
      const value = evaluateAll(unwrapArgs(tokens.slice(1)), line, frame, 'Nach BGCOLOR fehlt eine Farbe.');
      if (turtle.bgColor) turtle.bgColor(String(value));
      return {};
    }

    if (word === 'ARROW') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const nums = [asNum(p.expression(), line)];
      for (let i = 0; i < 3; i += 1) {
        if (!p.isOp(',')) p.fail('ARROW braucht x1, y1, x2, y2.');
        p.next();
        nums.push(asNum(p.expression(), line));
      }
      if (!p.atEnd()) p.fail('ARROW braucht x1, y1, x2, y2.');
      if (turtle.arrow) turtle.arrow(...nums);
      return {};
    }

    if (word === 'PAUSE' || word === 'WAIT') {
      const ms = asNum(evaluateAll(unwrapArgs(tokens.slice(1)), line, frame, `${word} braucht eine Zahl in Millisekunden.`), line);
      state.pendingPauseMs = Math.max(0, Math.min(5000, ms));
      if (turtle.pause) turtle.pause(state.pendingPauseMs);
      return {};
    }

    if (word === 'BUTTON') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const args = [p.expression()];
      while (p.isOp(',')) { p.next(); args.push(p.expression()); }
      if (!p.atEnd() || args.length < 4 || args.length > 7) {
        p.fail('BUTTON braucht "name", "Text", x, y [, b, h [, vbCanvas|vbAxis]].');
      }
      let w = 0, h = 0, anchor = 'canvas';
      const isAnchor = (v) => v === 'canvas' || v === 'axis';
      if (args.length === 5 && isAnchor(args[4])) {
        anchor = args[4];
      } else {
        w = args[4] !== undefined ? asNum(args[4], line) : 0;
        h = args[5] !== undefined ? asNum(args[5], line) : 0;
        if (args[6] !== undefined && isAnchor(args[6])) anchor = args[6];
      }
      if (currentUI?.upsertButton) {
        currentUI.upsertButton(String(args[0] ?? ''), String(args[1] ?? ''), asNum(args[2], line), asNum(args[3], line), w, h, anchor);
      }
      return {};
    }

    if (word === 'TEXTBOX') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const args = [p.expression()];
      while (p.isOp(',')) { p.next(); args.push(p.expression()); }
      if (!p.atEnd() || args.length < 3 || args.length > 7) {
        p.fail('TEXTBOX braucht "name", x, y [, b, h [, "Starttext" [, vbCanvas|vbAxis]]].');
      }
      let w = 0, h = 0, initialText = null, anchor = 'canvas';
      const isAnchor = (v) => v === 'canvas' || v === 'axis';
      if (args.length === 4 && isAnchor(args[3])) {
        anchor = args[3];
      } else {
        w = args[3] !== undefined ? asNum(args[3], line) : 0;
        h = args[4] !== undefined ? asNum(args[4], line) : 0;
        if (args[5] !== undefined) {
          if (isAnchor(args[5]) && args[6] === undefined) anchor = args[5];
          else initialText = String(args[5] ?? '');
        }
        if (args[6] !== undefined && isAnchor(args[6])) anchor = args[6];
      }
      if (currentUI?.upsertTextbox) {
        currentUI.upsertTextbox(
          String(args[0] ?? ''),
          asNum(args[1], line),
          asNum(args[2], line),
          w,
          h,
          initialText,
          anchor
        );
      }
      return {};
    }

    if (word === 'LABEL') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const args = [p.expression()];
      while (p.isOp(',')) { p.next(); args.push(p.expression()); }
      if (!p.atEnd() || args.length < 4 || args.length > 7) {
        p.fail('LABEL braucht "name", "Text", x, y [, b, h [, vbCanvas|vbAxis]].');
      }
      let w = 0, h = 0, anchor = 'canvas';
      const isAnchor = (v) => v === 'canvas' || v === 'axis';
      if (args.length === 5 && isAnchor(args[4])) {
        anchor = args[4];
      } else {
        w = args[4] !== undefined ? asNum(args[4], line) : 0;
        h = args[5] !== undefined ? asNum(args[5], line) : 0;
        if (args[6] !== undefined && isAnchor(args[6])) anchor = args[6];
      }
      if (currentUI?.upsertLabel) {
        currentUI.upsertLabel(String(args[0] ?? ''), String(args[1] ?? ''), asNum(args[2], line), asNum(args[3], line), w, h, anchor);
      }
      return {};
    }

    if (word === 'CHECKBOX') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const args = [p.expression()];
      while (p.isOp(',')) { p.next(); args.push(p.expression()); }
      if (!p.atEnd() || args.length < 4 || args.length > 6) {
        p.fail('CHECKBOX braucht "name", "Text", x, y [, wert [, vbCanvas|vbAxis]].');
      }
      let checked = 0, anchor = 'canvas';
      const isAnchor = (v) => v === 'canvas' || v === 'axis';
      if (args.length === 5 && isAnchor(args[4])) {
        anchor = args[4];
      } else {
        if (args[4] !== undefined) checked = truth(args[4]) ? 1 : 0;
        if (args[5] !== undefined && isAnchor(args[5])) anchor = args[5];
      }
      if (currentUI?.upsertCheckbox) {
        currentUI.upsertCheckbox(String(args[0] ?? ''), String(args[1] ?? ''), asNum(args[2], line), asNum(args[3], line), checked, anchor);
      }
      return {};
    }

    if (word === 'SLIDER') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const args = [p.expression()];
      while (p.isOp(',')) { p.next(); args.push(p.expression()); }
      if (!p.atEnd() || args.length < 6 || args.length > 9) {
        p.fail('SLIDER braucht "name", x, y, min, max, wert [, step [, b [, vbCanvas|vbAxis]]].');
      }
      let step = 0.1, w = 160, anchor = 'canvas';
      const isAnchor = (v) => v === 'canvas' || v === 'axis';
      if (args.length === 7 && isAnchor(args[6])) {
        anchor = args[6];
      } else if (args.length === 8 && isAnchor(args[7])) {
        step = asNum(args[6], line);
        anchor = args[7];
      } else {
        if (args[6] !== undefined) step = asNum(args[6], line);
        if (args[7] !== undefined) w = asNum(args[7], line);
        if (args[8] !== undefined && isAnchor(args[8])) anchor = args[8];
      }
      if (currentUI?.upsertSlider) {
        currentUI.upsertSlider(
          String(args[0] ?? ''),
          asNum(args[1], line),
          asNum(args[2], line),
          asNum(args[3], line),
          asNum(args[4], line),
          asNum(args[5], line),
          step,
          w,
          anchor
        );
      }
      return {};
    }

    if (word === 'SETVAL') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const id = String(p.expression() ?? '');
      if (!p.isOp(',')) p.fail('SETVAL braucht "name", wert.');
      p.next();
      const val = asNum(p.expression(), line);
      if (!p.atEnd()) p.fail('SETVAL braucht "name", wert.');
      if (currentUI?.setVal) currentUI.setVal(id, val);
      return {};
    }

    if (word === 'SETTEXT') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const id = String(p.expression() ?? '');
      if (!p.isOp(',')) p.fail('SETTEXT braucht "name", "Text".');
      p.next();
      const val = p.expression();
      if (!p.atEnd()) p.fail('SETTEXT braucht "name", "Text".');
      if (currentUI?.setText) currentUI.setText(id, isNum(val) ? formatNumber(val) : String(val ?? ''));
      return {};
    }

    if (word === 'CLEARUI') {
      if (currentUI?.clear) currentUI.clear();
      return {};
    }

    if (word === 'WAITKEY') {
      const rest = unwrapArgs(tokens.slice(1));
      if (rest.length > 1) throw new BasicError('WAITKEY nimmt optional genau eine Variable, z. B. WAITKEY taste.', line);
      state.pendingWaitKey = true;
      state.waitKeyTarget = rest[0]?.t === 'ident' ? { frame, name: rest[0].v } : null;
      return {};
    }

    if (word === 'SAVEFILE') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      };
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const fname = String(p.expression() ?? 'datei.txt');
      if (!p.isOp(',')) p.fail('SAVEFILE braucht "datei.txt", inhalt.');
      p.next();
      const content = String(p.expression() ?? '');
      if (!p.atEnd()) p.fail('SAVEFILE braucht genau 2 Angaben: "datei.txt", inhalt.');
      if (turtle.saveFile) turtle.saveFile(fname, content);
      return {};
    }

    if (word === 'LOADFILE') {
      const rest = unwrapArgs(tokens.slice(1));
      if (rest.length !== 1 || rest[0]?.t !== 'ident') {
        throw new BasicError('LOADFILE braucht eine Variable, z. B. LOADFILE inhalt$.', line);
      }
      state.pendingLoadFile = true;
      state.loadFileTarget = { frame, name: rest[0].v };
      return {};
    }

    if (word === 'SAVEDATA') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      };
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const key = String(p.expression() ?? '').trim();
      if (!p.isOp(',')) p.fail('SAVEDATA braucht "schluessel", wert.');
      p.next();
      const val = String(p.expression() ?? '');
      if (!p.atEnd()) p.fail('SAVEDATA braucht genau 2 Angaben: "schluessel", wert.');
      if (key && turtle.saveData) turtle.saveData(key, val);
      return {};
    }

    if (word === 'LOADDATA') {
      const argTokens = unwrapArgs(tokens.slice(1));
      const commaIdx = argTokens.findIndex((t) => t.t === 'op' && t.v === ',');
      if (commaIdx <= 0 || commaIdx !== argTokens.length - 2 || argTokens[commaIdx + 1]?.t !== 'ident') {
        throw new BasicError('LOADDATA braucht "schluessel", variable.', line);
      }
      const p = new Parser(argTokens.slice(0, commaIdx), line);
      p.getVar = (name) => getVar(frame, name);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const key = String(p.expression() ?? '').trim();
      const targetName = argTokens[commaIdx + 1].v;
      const loaded = (key && turtle.loadData) ? String(turtle.loadData(key) ?? '') : '';
      setVar(frame, targetName, loaded);
      return {};
    }

    if (word === 'DRAWAXIS3D') {
      const argTokens = unwrapArgs(tokens.slice(1));
      let xmin = -5, xmax = 5, ymin = -5, ymax = 5, zmin = -5, zmax = 5;
      if (argTokens.length > 0) {
        const p = new Parser(argTokens, line);
        p.getVar = (name) => getVar(frame, name);
        p.callUser = (name, args) => callUser(name, args, frame, line);
        const vals = [asNum(p.expression(), line)];
        while (p.isOp(',')) {
          p.next();
          vals.push(asNum(p.expression(), line));
        }
        if (!p.atEnd() || (vals.length !== 1 && vals.length !== 6)) {
          p.fail('DRAWAXIS3D nimmt 0, 1 (Bereich) oder 6 Angaben.');
        }
        if (vals.length === 1) {
          const r = Math.max(1, Math.abs(vals[0]));
          xmin = -r; xmax = r; ymin = -r; ymax = r; zmin = -r; zmax = r;
        } else {
          [xmin, xmax, ymin, ymax, zmin, zmax] = vals;
        }
      }
      if (turtle.drawAxis3D) turtle.drawAxis3D(xmin, xmax, ymin, ymax, zmin, zmax);
      return {};
    }

    if (word === 'TEXT3D') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const value = p.expression();
      const nums = [];
      for (let i = 0; i < 3; i += 1) {
        if (!p.isOp(',')) p.fail('TEXT3D braucht "Text", x, y, z.');
        p.next();
        nums.push(asNum(p.expression(), line));
      }
      if (!p.atEnd()) p.fail('TEXT3D braucht "Text", x, y, z.');
      if (turtle.text3D) turtle.text3D(String(value), ...nums);
      return {};
    }

    if (['LINE3D', 'ARROW3D', 'POINT3D', 'BOX3D', 'CONE3D', 'CYLINDER3D', 'SPHERE3D', 'PYRAMID3D', 'TORUS3D', 'CAMERA'].includes(word)) {
      const spec = {
        LINE3D: { count: 6, fn: 'line3D' },
        ARROW3D: { count: 6, fn: 'arrow3D' },
        POINT3D: { count: 3, fn: 'point3D' },
        BOX3D: { count: 6, fn: 'box3D' },
        CONE3D: { count: 5, fn: 'cone3D' },
        CYLINDER3D: { count: 5, fn: 'cylinder3D' },
        SPHERE3D: { count: 4, fn: 'sphere3D' },
        PYRAMID3D: { count: 5, fn: 'pyramid3D' },
        TORUS3D: { count: 5, fn: 'torus3D' },
        CAMERA: { count: 2, fn: 'camera3D' },
      }[word];
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const nums = [asNum(p.expression(), line)];
      for (let i = 1; i < spec.count; i += 1) {
        if (!p.isOp(',')) p.fail(`${word} braucht ${spec.count} Zahlen.`);
        p.next();
        nums.push(asNum(p.expression(), line));
      }
      if (!p.atEnd()) p.fail(`${word} braucht genau ${spec.count} Zahlen.`);
      if (turtle[spec.fn]) turtle[spec.fn](...nums);
      return {};
    }

    if (word === 'BGIMAGE') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const url = String(p.expression() ?? '');
      if (!p.atEnd()) p.fail('BGIMAGE braucht genau eine Bild-Adresse.');
      if (turtle.bgImage) turtle.bgImage(url);
      return {};
    }

    if (word === 'DRAWIMAGE') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      };
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const url = String(p.expression() ?? '');
      if (!p.isOp(',')) p.fail('DRAWIMAGE braucht "bild.png", x, y, groesse.');
      p.next();
      const x = asNum(p.expression(), line);
      if (!p.isOp(',')) p.fail('DRAWIMAGE braucht "bild.png", x, y, groesse.');
      p.next();
      const y = asNum(p.expression(), line);
      if (!p.isOp(',')) p.fail('DRAWIMAGE braucht "bild.png", x, y, groesse.');
      p.next();
      const size = asNum(p.expression(), line);
      let angle = 0;
      let alpha = 1;
      if (p.isOp(',')) {
        p.next();
        angle = asNum(p.expression(), line);
      }
      if (p.isOp(',')) {
        p.next();
        alpha = asNum(p.expression(), line);
      }
      if (!p.atEnd()) p.fail('DRAWIMAGE nimmt höchstens 6 Angaben: "bild.png", x, y, groesse [, winkel [, deckkraft]].');
      if (turtle.drawImage) turtle.drawImage(url, x, y, size, angle, alpha);
      return {};
    }

    if (word === 'BEEP') {
      if (turtle.beep) turtle.beep();
      return {};
    }

    if (word === 'TONE') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const freq = asNum(p.expression(), line);
      if (!p.isOp(',')) p.fail('TONE braucht frequenz, dauerMs.');
      p.next();
      const ms = asNum(p.expression(), line);
      if (!p.atEnd()) p.fail('TONE nimmt genau zwei Zahlen: frequenz, dauerMs.');
      if (turtle.tone) turtle.tone(freq, ms);
      return {};
    }

    if (word === 'PLAY') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const mml = String(p.expression() ?? '');
      let loop = false;
      if (p.isOp(',')) {
        p.next();
        loop = truth(p.expression());
      }
      if (!p.atEnd()) p.fail('PLAY braucht "melodie" [, TRUE|FALSE].');
      if (turtle.playMml) turtle.playMml(mml, loop);
      return {};
    }

    if (word === 'PLAYMIDI') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const file = String(p.expression() ?? '');
      let loop = false;
      if (p.isOp(',')) {
        p.next();
        loop = truth(p.expression());
      }
      if (!p.atEnd()) p.fail('PLAYMIDI braucht "datei.mid" [, TRUE|FALSE].');
      if (turtle.playMidi) turtle.playMidi(file, loop);
      return {};
    }

    if (word === 'STOPMUSIC') {
      if (turtle.stopMusic) turtle.stopMusic();
      return {};
    }

    if (word === 'MUSICVOL') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const vol = asNum(p.expression(), line);
      if (!p.atEnd()) p.fail('MUSICVOL nimmt nur eine Zahl (0–100).');
      if (turtle.setMusicVol) turtle.setMusicVol(vol);
      return {};
    }

    if (word === 'SFX') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const name = String(p.expression() ?? '');
      if (!p.atEnd()) p.fail('SFX braucht einen Namen oder Pfad, z. B. SFX "bell".');
      if (turtle.playSfx) turtle.playSfx(name);
      return {};
    }

    if (word === 'SFXVOL') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const vol = asNum(p.expression(), line);
      if (!p.atEnd()) p.fail('SFXVOL nimmt nur eine Zahl (0–100).');
      if (turtle.setSfxVol) turtle.setSfxVol(vol);
      return {};
    }

    if (word === 'SAY') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const text = String(p.expression() ?? '');
      let gender = '';
      let voice = '';
      if (p.isOp(',')) {
        p.next();
        gender = String(p.expression() ?? '');
      }
      if (p.isOp(',')) {
        p.next();
        voice = String(p.expression() ?? '');
      }
      if (!p.atEnd()) p.fail('SAY braucht text [, "W"|"M" [, "Stimme"]].');
      if (turtle.say) turtle.say(text, gender, voice);
      return {};
    }

    if (word === 'SPRITE') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const url = String(p.expression() ?? '');
      let x = 50;
      let y = 20;
      let sizePct = null;
      if (p.isOp(',')) {
        p.next();
        x = asNum(p.expression(), line);
        if (!p.isOp(',')) p.fail('SPRITE braucht "bild.png", x, y [, groessePct].');
        p.next();
        y = asNum(p.expression(), line);
        if (p.isOp(',')) {
          p.next();
          sizePct = asNum(p.expression(), line);
        }
      }
      if (!p.atEnd()) p.fail('SPRITE braucht "bild.png", x, y [, groessePct].');
      if (turtle.setSprite) turtle.setSprite(url, x, y, sizePct);
      return {};
    }

    if (word === 'WALK') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const x = asNum(p.expression(), line);
      if (!p.isOp(',')) p.fail('WALK braucht x, y [, tempo].');
      p.next();
      const y = asNum(p.expression(), line);
      let speed = null;
      if (p.isOp(',')) {
        p.next();
        speed = asNum(p.expression(), line);
      }
      if (!p.atEnd()) p.fail('WALK braucht x, y [, tempo].');
      if (turtle.walkSprite) turtle.walkSprite(x, y, speed);
      return {};
    }

    if (word === 'SPRITEFRAMES') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const urls = [];
      while (true) {
        urls.push(String(p.expression() ?? ''));
        if (!p.isOp(',')) break;
        p.next();
      }
      if (urls.length < 2 || !p.atEnd()) p.fail('SPRITEFRAMES braucht 2–4 Bild-URLs.');
      if (turtle.setSpriteFrames) turtle.setSpriteFrames(urls);
      return {};
    }

    if (word === 'WALKAREA') {
      const inner = unwrapArgs(tokens.slice(1));
      if (inner.length === 1 && inner[0].t === 'ident') {
        const mode = inner[0].v.toUpperCase();
        if (mode === 'DEBUG') {
          if (turtle.setWalkAreaDebug) turtle.setWalkAreaDebug(true);
          return {};
        }
        if (mode === 'OFF' || mode === 'CLEAR') {
          if (turtle.clearWalkArea) turtle.clearWalkArea();
          return {};
        }
      }
      const p = new Parser(inner, line);
      p.getVar = (name) => getVar(frame, name);
      p.getArrayItem = (name, idx) => getArrayItem(frame, name, idx, line);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      const nums = [];
      while (true) {
        nums.push(asNum(p.expression(), line));
        if (!p.isOp(',')) break;
        p.next();
      }
      if (nums.length < 6 || nums.length % 2 !== 0 || !p.atEnd()) {
        p.fail('WALKAREA braucht mindestens 3 Ecken (x1, y1, x2, y2, x3, y3…).');
      }
      const pts = [];
      for (let i = 0; i < nums.length; i += 2) pts.push({ x: nums[i], y: nums[i + 1] });
      if (turtle.setWalkArea) turtle.setWalkArea(pts);
      return {};
    }

    if (word === 'RANDOMIZE') {
      return {};
    }

    if (word === 'SWAP') {
      const a = tokens[1];
      const comma = tokens[2];
      const b = tokens[3];
      if (a?.t !== 'ident' || comma?.v !== ',' || b?.t !== 'ident') {
        throw new BasicError('SWAP braucht zwei Variablen, z. B. SWAP a, b.', line);
      }
      const va = getVar(frame, a.v);
      const vb = getVar(frame, b.v);
      setVar(frame, a.v, vb, line);
      setVar(frame, b.v, va, line);
      return {};
    }

    if (word === 'CLS') {
      if (turtle.clear) turtle.clear();
      onClear();
      return {};
    }

    if (word === 'HOME') {
      if (turtle.home) turtle.home();
      return {};
    }

    if (word === 'FD' || word === 'FORWARD' || word === 'BK' || word === 'BACK') {
      const distance = asNum(
        evaluateAll(unwrapArgs(tokens.slice(1)), line, frame, `${word} nimmt nur eine Zahl, z. B. ${word} 50.`),
        line
      );
      if (turtle.forward) turtle.forward(word === 'BK' || word === 'BACK' ? -distance : distance);
      return {};
    }

    if (word === 'RT' || word === 'RIGHT' || word === 'LT' || word === 'LEFT') {
      const angle = asNum(
        evaluateAll(unwrapArgs(tokens.slice(1)), line, frame, `${word} nimmt nur einen Winkel, z. B. ${word} 90.`),
        line
      );
      if (turtle.turn) turtle.turn(word === 'LT' || word === 'LEFT' ? angle : -angle);
      return {};
    }

    if (word === 'PU' || word === 'PENUP' || word === 'UP' || word === 'HOCH') {
      if (turtle.penUp) turtle.penUp();
      return {};
    }
    if (word === 'PD' || word === 'PENDOWN' || word === 'DOWN' || word === 'RUNTER') {
      if (turtle.penDown) turtle.penDown();
      return {};
    }

    // "STIFT HOCH" / "STIFT RUNTER" and "PEN UP" / "PEN DOWN"
    if (word === 'STIFT') {
      const how = tokens[1]?.v;
      if (how === 'HOCH') {
        if (turtle.penUp) turtle.penUp();
      } else if (how === 'RUNTER') {
        if (turtle.penDown) turtle.penDown();
      } else {
        throw new BasicError('Schreibe „STIFT HOCH" oder „STIFT RUNTER".', line);
      }
      return {};
    }

    if (word === 'PEN') {
      const args = unwrapArgs(tokens.slice(1));
      const next = args[0]?.v;
      if (next === 'UP' || next === 'HOCH') {
        if (turtle.penUp) turtle.penUp();
        return {};
      }
      if (next === 'DOWN' || next === 'RUNTER') {
        if (turtle.penDown) turtle.penDown();
        return {};
      }
      if (!args[0]) throw new BasicError('Nach PEN fehlt eine Farbe.', line);
      if (turtle.color) turtle.color(colorValue(args, line, frame));
      return {};
    }

    if (word === 'COLOR') {
      const args = unwrapArgs(tokens.slice(1));
      if (!args[0]) throw new BasicError('Nach COLOR fehlt eine Farbe.', line);
      if (turtle.color) turtle.color(colorValue(args, line, frame));
      return {};
    }

    if (word === 'SETXY') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      }
      const x = asNum(p.expression(), line);
      if (!p.isOp(',')) p.fail('SETXY braucht x und y, z. B. SETXY 10, 20.');
      p.next();
      const y = asNum(p.expression(), line);
      if (!p.atEnd()) p.fail('SETXY braucht genau x und y, z. B. SETXY 10, 20.');
      if (turtle.setXY) turtle.setXY(x, y);
      return {};
    }

    if (word === 'CIRCLE') {
      const p = new Parser(unwrapArgs(tokens.slice(1)), line);
      p.getVar = (name) => getVar(frame, name);
      p.callUser = (name, args) => callUser(name, args, frame, line);
      p.hasArray = (name) => Boolean(findArray(frame, name));
      p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
      p.arrayBounds = (name) => {
        const arr = findArray(frame, name);
        return arr ? { lower: arr.lower, upper: arr.upper } : null;
      }
      const first = asNum(p.expression(), line);
      if (p.isOp(',')) {
        p.next();
        const y = asNum(p.expression(), line);
        if (!p.isOp(',')) p.fail('CIRCLE nimmt einen Radius oder x, y, radius.');
        p.next();
        const radius = asNum(p.expression(), line);
        if (!p.atEnd()) p.fail('CIRCLE nimmt einen Radius oder x, y, radius.');
        if (turtle.circleAt) turtle.circleAt(first, y, radius);
        return {};
      }
      if (!p.atEnd()) p.fail('CIRCLE nimmt einen Radius oder x, y, radius.');
      if (turtle.circle) turtle.circle(first);
      return {};
    }

    // assignment without LET: array element first
    if (tokens[0]?.t === 'ident' && tokens[1]?.v === '(') {
      const close = matchingParen(tokens, 1);
      if (close !== -1 && tokens[close + 1]?.v === '=') {
        const indexValue = evaluate(tokens.slice(2, close), line, frame);
        const value = evaluate(tokens.slice(close + 2), line, frame);
        setArrayItem(frame, tokens[0].v, indexValue, value, line);
        return {};
      }
    }

    // VB6 dot-notation property assignment: btn1.Text = "Clicked", btn1.Left = 40, btn1.Visible = FALSE, ...
    if (
      tokens[0]?.t === 'ident' &&
      tokens[1]?.t === 'op' && tokens[1].v === '.' &&
      tokens[2]?.t === 'ident' &&
      tokens[3]?.t === 'op' && tokens[3].v === '='
    ) {
      const objName = tokens[0].v;
      const propName = tokens[2].v;
      const rhsTokens = tokens.slice(4);
      const val = propName.toUpperCase() === 'COLOR' || propName.toUpperCase() === 'BACKCOLOR'
        ? colorValue(rhsTokens, line, frame)
        : evaluate(rhsTokens, line, frame);
      if (currentUI?.setProp) currentUI.setProp(objName, propName, val);
      return {};
    }

    if (tokens[0]?.t === 'ident' && tokens[1]?.v === '=') {
      setVar(frame, tokens[0].v, evaluate(tokens.slice(2), line, frame), line);
      return {};
    }

    if (word === 'EXIT' && (tokens[1]?.v === 'DO' || tokens[1]?.v === 'FOR' || tokens[1]?.v === 'WHILE')) {
      return { exitLoop: tokens[1].v };
    }

    throw new BasicError('Diese Zeile verstehe ich nicht.', line);
  }

  function* runRangeGen(startPc, endPc, frame) {
    const loops = [];
    const whiles = [];
    const dos = [];
    const selects = [];
    let pc = startPc;

    while (pc < endPc) {
      if (++state.steps > maxSteps) {
        const lineNum = entries[pc]?.number ?? null;
        if (typeof onWarning === 'function') {
          if (!state.warnedLongLoop) {
            state.warnedLongLoop = true;
            onWarning({
              line: lineNum,
              steps: state.steps,
              message: 'Das Programm läuft schon sehr lange – vielleicht eine Endlosschleife? (Läuft weiter, abbrechen mit ⏹ Stop.)',
            });
          }
        } else {
          throw new BasicError(
            'Das Programm läuft zu lange. Vielleicht eine Endlosschleife?',
            lineNum
          );
        }
      }

      const entry = entries[pc];
      const tokens = entry.tokens;
      const line = entry.number;
      const word = firstWord(tokens);

      yield { pc, line, sourceLine: entry.sourceLine ?? null, frame };

      if (defStart.has(pc)) {
        pc = defStart.get(pc) + 1;
        continue;
      }

      const info = ifInfo[pc];
      if (info) {
        if (info.kind === 'if') {
          let cur = pc;
          while (cur !== undefined && cur < info.end) {
            const ci = ifInfo[cur];
            if (!ci) break;
            if (ci.kind === 'else') {
              pc = cur + 1;
              break;
            }
            if (evalCondition(entries[cur].tokens, entries[cur].number, frame)) {
              pc = cur + 1;
              break;
            }
            cur = ci.next;
            pc = cur + 1;
          }
          if (cur >= info.end) pc = info.end + 1;
        } else if (info.kind === 'elseif' || info.kind === 'else') {
          // Arriving here by fall-through from a taken branch: skip to END IF.
          pc = info.end + 1;
        } else {
          pc++;
        }
        continue;
      }

      if (word === 'WHILE') {
        const condition = truth(evaluateAll(tokens.slice(1), line, frame, 'Nach WHILE fehlt eine Bedingung.'));
        if (condition) {
          if (whiles[whiles.length - 1]?.start !== pc) {
            whiles.push({ start: pc, end: whileEnd.get(pc) ?? pc });
          }
          pc++;
        } else {
          if (whiles[whiles.length - 1]?.start === pc) whiles.pop();
          pc = (whileEnd.get(pc) ?? pc) + 1;
        }
        continue;
      }

      if (word === 'WEND') {
        pc = whileStart.get(pc) ?? pc + 1;
        continue;
      }

      if (word === 'DO') {
        const kw = tokens[1]?.v;
        if (kw === 'WHILE' || kw === 'UNTIL') {
          const cond = truth(evaluateAll(tokens.slice(2), line, frame, `Nach DO ${kw} fehlt eine Bedingung.`));
          const pass = kw === 'WHILE' ? cond : !cond;
          if (!pass) {
            if (dos[dos.length - 1]?.start === pc) dos.pop();
            pc = (doEnd.get(pc) ?? pc) + 1;
            continue;
          }
        }
        if (dos[dos.length - 1]?.start !== pc) {
          dos.push({ start: pc, end: doEnd.get(pc) ?? pc });
        }
        pc++;
        continue;
      }

      if (word === 'LOOP') {
        const start = doStart.get(pc);
        const kw = tokens[1]?.v;
        if (kw === 'WHILE' || kw === 'UNTIL') {
          const cond = truth(evaluateAll(tokens.slice(2), line, frame, `Nach LOOP ${kw} fehlt eine Bedingung.`));
          const keepGoing = kw === 'WHILE' ? cond : !cond;
          if (keepGoing) {
            pc = start ?? pc + 1;
          } else {
            if (dos[dos.length - 1]?.start === start) dos.pop();
            pc++;
          }
        } else {
          pc = start ?? pc + 1;
        }
        continue;
      }

      if (word === 'SELECT' && tokens[1]?.v === 'CASE') {
        const val = evaluateAll(tokens.slice(2), line, frame, 'Nach SELECT CASE fehlt ein Ausdruck.');
        const info = selectInfo.get(pc);
        if (!info) {
          pc++;
          continue;
        }
        let target = info.elseIndex ?? info.endIndex;
        for (const caseIdx of info.cases) {
          const caseTokens = entries[caseIdx].tokens.slice(1);
          const p = new Parser(caseTokens, entries[caseIdx].number);
          p.getVar = (name) => getVar(frame, name);
          p.callUser = (name, args) => callUser(name, args, frame, entries[caseIdx].number);
          let matched = false;
          while (!p.atEnd()) {
            const cVal = p.expression();
            if (cVal === val || String(cVal) === String(val)) {
              matched = true;
              break;
            }
            if (p.isOp(',')) p.next();
            else break;
          }
          if (matched) {
            target = caseIdx;
            break;
          }
        }
        if (target === info.endIndex) {
          pc = info.endIndex + 1;
        } else {
          selects.push({ end: info.endIndex });
          pc = target + 1;
        }
        continue;
      }

      if (word === 'CASE') {
        const sel = selects.pop();
        pc = (sel ? sel.end : pc) + 1;
        continue;
      }

      if (word === 'END' && tokens[1]?.v === 'SELECT') {
        if (selects.length) selects.pop();
        pc++;
        continue;
      }

      if (word === 'EXIT' && tokens[1]?.v === 'DO') {
        const loop = dos.pop();
        if (!loop) throw new BasicError('EXIT DO ohne DO.', line);
        pc = loop.end + 1;
        continue;
      }

      if (word === 'FOR') {
        const p = new Parser(tokens.slice(1), line);
        p.getVar = (name) => getVar(frame, name);
        p.callUser = (name, args) => callUser(name, args, frame, line);
        p.hasArray = (name) => Boolean(findArray(frame, name));
        p.getArrayItem = (name, index, atLine) => getArrayItem(frame, name, index, atLine ?? line);
        p.arrayBounds = (name) => {
          const arr = findArray(frame, name);
          return arr ? { lower: arr.lower, upper: arr.upper } : null;
        }
        const nameToken = p.next();
        if (!nameToken || nameToken.t !== 'ident') throw new BasicError('Nach FOR fehlt ein Name.', line);
        p.eatOp('=');
        const startValue = asNum(p.expression(), line);
        p.eatWord('TO');
        const endValue = asNum(p.expression(), line);
        let step = 1;
        if (p.isWord('STEP')) {
          p.i++;
          step = asNum(p.expression(), line);
        }
        if (step === 0) throw new BasicError('STEP darf nicht 0 sein.', line);
        if (!p.atEnd()) p.fail('Nach FOR passt das nicht mehr.');

        setVar(frame, nameToken.v, startValue);
        const nextIndex = forEnd.get(pc);
        if (nextIndex === undefined) throw new BasicError('Zu diesem FOR fehlt ein NEXT.', line);

        if ((step > 0 && startValue > endValue) || (step < 0 && startValue < endValue)) {
          pc = nextIndex + 1;
          continue;
        }
        loops.push({
          variable: nameToken.v,
          end: endValue,
          step,
          bodyPc: pc + 1,
          nextIndex,
        });
        pc++;
        continue;
      }

      if (word === 'NEXT') {
        const loop = loops[loops.length - 1];
        if (!loop) throw new BasicError('NEXT ohne FOR.', line);
        const nextValue = asNum(getVar(frame, loop.variable), line) + loop.step;
        setVar(frame, loop.variable, nextValue);
        if (loop.step > 0 ? nextValue <= loop.end : nextValue >= loop.end) {
          pc = loop.bodyPc;
        } else {
          loops.pop();
          pc++;
        }
        continue;
      }

      if (word === 'EXIT' && tokens[1]?.v === 'WHILE') {
        const loop = whiles.pop();
        if (!loop) throw new BasicError('EXIT WHILE ohne WHILE.', line);
        pc = loop.end + 1;
        continue;
      }

      if (word === 'EXIT' && tokens[1]?.v === 'FOR') {
        const loop = loops.pop();
        if (!loop) throw new BasicError('EXIT FOR ohne FOR.', line);
        pc = loop.nextIndex + 1;
        continue;
      }

      if (word === 'EXIT' && (tokens[1]?.v === 'SUB' || tokens[1]?.v === 'FUNCTION')) {
        return { exit: true };
      }

      if (word === 'RETURN') {
        let value = tokens.length > 1 ? evaluate(tokens.slice(1), line, frame) : frame.returnValue ?? 0;
        if (frame.returnType) value = coerce(value, frame.returnType, line);
        return { exit: true, value };
      }

      if ((word === 'END' || word === 'STOP') && !tokens[1]) return { halt: true };
      if (word === 'END' && (tokens[1]?.v === 'SUB' || tokens[1]?.v === 'FUNCTION')) return { exit: true };

      const signal = execSimple(tokens, line, frame);
      if (signal.halt) return signal;
      if (signal.exit) return signal;
      if (signal.exitLoop === 'DO') {
        const loop = dos.pop();
        if (!loop) throw new BasicError('EXIT DO ohne DO.', line);
        pc = loop.end + 1;
        continue;
      }
      if (signal.exitLoop === 'WHILE') {
        const loop = whiles.pop();
        if (!loop) throw new BasicError('EXIT WHILE ohne WHILE.', line);
        pc = loop.end + 1;
        continue;
      }
      if (signal.exitLoop === 'FOR') {
        const loop = loops.pop();
        if (!loop) throw new BasicError('EXIT FOR ohne FOR.', line);
        pc = loop.nextIndex + 1;
        continue;
      }
      if (signal.jumpTo !== undefined) {
        pc = signal.jumpTo;
        continue;
      }
      pc++;
    }
    return {};
  }

  const mainFrame = {
    locals: new Map(),
    types: new Map(),
    arrays: new Map(),
    globalArrays: null,
    consts: new Set(),
    globals: null,
    funcName: null,
    returnValue: undefined,
  };
  mainFrame.globals = mainFrame.locals;
  mainFrame.globalArrays = mainFrame.arrays;

  function runRange(startPc, endPc, frame) {
    const iterator = runRangeGen(startPc, endPc, frame);
    let result = iterator.next();
    while (!result.done) result = iterator.next();
    return result.value;
  }

  function formatValue(value) {
    if (typeof value === 'string') return JSON.stringify(value);
    if (typeof value === 'boolean') return value ? 'Wahr' : 'Falsch';
    if (typeof value === 'number') return Number.isInteger(value) ? String(value) : String(Math.round(value * 1e6) / 1e6);
    return String(value ?? '');
  }

  function describeVariables(frame) {
    const list = [];
    const seen = new Set();
    const add = (name, value, kind) => {
      if (seen.has(name)) return;
      seen.add(name);
      list.push({ name, kind, value: formatValue(value) });
    };

    for (const [name, value] of frame.locals) add(name, value, frame.consts?.has(name) ? 'const' : 'var');
    if (frame.globals && frame.globals !== frame.locals) {
      for (const [name, value] of frame.globals) add(name, value, 'global');
    }
    for (const [name, arr] of frame.arrays) {
      if (seen.has(name)) continue;
      seen.add(name);
      list.push({
        name,
        kind: 'array',
        value: `Feld 0…${arr.upper}`,
        items: arr.values.slice(0, 6).map((v, i) => `${name}(${i}) = ${formatValue(v)}`),
      });
    }
    return list;
  }

  function createDebugSession(frame) {
    const iterator = runRangeGen(0, entries.length, frame);
    let next = iterator.next();
    let done = next.done;
    let failure = null;

    const snapshot = () => {
      const value = done ? null : next.value;
      const current = value ? value.frame : frame;
      const pauseMs = state.pendingPauseMs || 0;
      const waitingKey = Boolean(state.pendingWaitKey);
      const waitingFile = Boolean(state.pendingLoadFile);
      return {
        done,
        error: failure,
        line: value ? value.sourceLine : null,
        pc: value ? value.pc : null,
        steps: state.steps,
        pauseMs,
        waitingKey,
        waitingFile,
        variables: describeVariables(current),
      };
    };

    return {
      snapshot,
      hasSub(name) {
        const target = String(name || '').toUpperCase();
        for (const k of subs.keys()) {
          if (k.toUpperCase() === target) return true;
        }
        return false;
      },
      callEvent(name) {
        const target = String(name || '').toUpperCase();
        let matched = null;
        for (const k of subs.keys()) {
          if (k.toUpperCase() === target) { matched = k; break; }
        }
        if (!matched) return false;
        const def = subs.get(matched);
        if (!def) return false;
        try {
          invoke(def, [], frame, null);
        } finally {
          state.pendingPauseMs = 0;
          state.pendingWaitKey = false;
          state.waitKeyTarget = null;
        }
        return true;
      },
      supplyKey(keyName) {
        state.pendingWaitKey = false;
        if (state.waitKeyTarget) {
          setVar(state.waitKeyTarget.frame, state.waitKeyTarget.name, String(keyName ?? ''));
          state.waitKeyTarget = null;
        }
      },
      supplyFile(content) {
        state.pendingLoadFile = false;
        if (state.loadFileTarget) {
          setVar(state.loadFileTarget.frame, state.loadFileTarget.name, String(content ?? ''));
          state.loadFileTarget = null;
        }
      },
      step() {
        if (done) return snapshot();
        state.pendingPauseMs = 0;
        state.pendingWaitKey = false;
        state.pendingLoadFile = false;
        try {
          next = iterator.next();
        } catch (error) {
          failure = error;
          done = true;
        }
        if (next.done) done = true;
        return snapshot();
      },
      stop() {
        try {
          iterator.return();
        } catch {}
        done = true;
        return snapshot();
      },
      lookup(name) {
        const current = done ? frame : next.value.frame;
        if (current.arrays.has(name)) {
          const arr = current.arrays.get(name);
          const items = arr.values.slice(0, 8).map(formatValue).join(', ');
          return `${name} = Feld 0…${arr.upper} [${items}${arr.upper > 7 ? ', …' : ''}]`;
        }
        if (current.locals.has(name)) return `${name} = ${formatValue(current.locals.get(name))}`;
        if (current.globals?.has(name)) return `${name} = ${formatValue(current.globals.get(name))}`;
        return null;
      },
    };
  }

  if (options.debug) {
    return { ok: true, debug: createDebugSession(mainFrame) };
  }

  runRange(0, entries.length, mainFrame);
  return { ok: true, steps: state.steps };
}
