/* Pure tree-model & operations for the Word-style Equation Editor */

export function boxNode(value = '') {
  return { type: 'box', value: String(value) };
}

export function opNode(latex, label = latex) {
  return { type: 'op', latex, label };
}

export function createTemplateNode(tpl) {
  if (tpl === 'box') {
    const b = boxNode();
    return { node: b, focus: b };
  }
  if (tpl === 'frac') {
    const a = boxNode();
    const b = boxNode();
    return { node: { type: 'frac', num: [a], den: [b] }, focus: a };
  }
  if (tpl === 'pow') {
    const a = boxNode();
    const b = boxNode();
    return { node: { type: 'pow', base: [a], exp: [b] }, focus: a };
  }
  if (tpl === 'sqrt') {
    const a = boxNode();
    return { node: { type: 'sqrt', body: [a] }, focus: a };
  }
  if (tpl === 'nroot') {
    const d = boxNode();
    const a = boxNode();
    return { node: { type: 'nroot', deg: [d], body: [a] }, focus: d };
  }
  if (tpl === 'sum' || tpl === 'prod' || tpl === 'int') {
    const lo = boxNode();
    const hi = boxNode();
    const body = boxNode();
    return { node: { type: tpl, lo: [lo], hi: [hi], body: [body] }, focus: body };
  }
  if (tpl === 'lim') {
    const to = boxNode('x→∞');
    const body = boxNode();
    return { node: { type: 'lim', to: [to], body: [body] }, focus: body };
  }
  if (tpl === 'log') {
    const base = boxNode('10');
    const body = boxNode();
    return { node: { type: 'log', base: [base], body: [body] }, focus: body };
  }
  if (tpl === 'ln' || tpl === 'abs' || tpl === 'sin' || tpl === 'cos' || tpl === 'tan') {
    const body = boxNode();
    return { node: { type: tpl, body: [body] }, focus: body };
  }
  return null;
}

const CHILD_KEYS = ['num', 'den', 'base', 'exp', 'deg', 'body', 'lo', 'hi', 'to'];

export function findParentOfList(root, targetList, currentList = root) {
  for (let i = 0; i < currentList.length; i++) {
    const n = currentList[i];
    for (const key of CHILD_KEYS) {
      if (Array.isArray(n[key])) {
        if (n[key] === targetList) return { list: currentList, index: i + 1, parentNode: n, parentIndex: i };
        const deeper = findParentOfList(root, targetList, n[key]);
        if (deeper) return deeper;
      }
    }
  }
  return null;
}

export function insertNodeAtCursor(cursor, node) {
  const { list, index } = cursor;
  // Replace an immediately preceding empty box when inserting a structure/operator
  if (
    node.type !== 'box' &&
    index > 0 &&
    list[index - 1]?.type === 'box' &&
    list[index - 1].value === ''
  ) {
    list.splice(index - 1, 1, node);
    return { list, index };
  }
  list.splice(index, 0, node);
  return { list, index: index + 1 };
}

export function deleteNodeAt(root, selected, cursor) {
  if (selected) {
    const targetList = selected.list;
    targetList.splice(selected.index, 1);
    if (!targetList.length) {
      const b = boxNode();
      targetList.push(b);
      return { cursor: { list: targetList, index: 1 }, selected: null, focus: b };
    }
    return { cursor: { list: targetList, index: Math.max(0, selected.index) }, selected: null, focus: null };
  }

  if (cursor.index > 0) {
    const targetList = cursor.list;
    targetList.splice(cursor.index - 1, 1);
    if (!targetList.length) {
      const b = boxNode();
      targetList.push(b);
      return { cursor: { list: targetList, index: 1 }, selected: null, focus: b };
    }
    return { cursor: { list: targetList, index: cursor.index - 1 }, selected: null, focus: null };
  }

  return { cursor, selected: null, focus: null };
}

export function nodeToLatex(node) {
  if (!node) return '';
  if (node.type === 'box') return node.value;
  if (node.type === 'op') return node.latex;
  if (node.type === 'frac') return `\\frac{${listToLatex(node.num)}}{${listToLatex(node.den)}}`;
  if (node.type === 'pow') {
    const b = listToLatex(node.base) || 'x';
    const baseExpr = node.base.length > 1 || b.includes(' ') ? `{${b}}` : b;
    return `${baseExpr}^{${listToLatex(node.exp)}}`;
  }
  if (node.type === 'sqrt') return `\\sqrt{${listToLatex(node.body)}}`;
  if (node.type === 'nroot') return `\\sqrt[${listToLatex(node.deg) || '3'}]{${listToLatex(node.body)}}`;
  if (node.type === 'sum') return `\\sum_{${listToLatex(node.lo)}}^{${listToLatex(node.hi)}} ${listToLatex(node.body)}`;
  if (node.type === 'prod') return `\\prod_{${listToLatex(node.lo)}}^{${listToLatex(node.hi)}} ${listToLatex(node.body)}`;
  if (node.type === 'int') {
    const lo = listToLatex(node.lo);
    const hi = listToLatex(node.hi);
    return lo || hi
      ? `\\int_{${lo}}^{${hi}} ${listToLatex(node.body)}\\,dx`
      : `\\int ${listToLatex(node.body)}\\,dx`;
  }
  if (node.type === 'lim') return `\\lim_{${listToLatex(node.to) || 'x\\to\\infty'}} ${listToLatex(node.body)}`;
  if (node.type === 'log') return `\\log_{${listToLatex(node.base) || '10'}}(${listToLatex(node.body)})`;
  if (node.type === 'ln') return `\\ln(${listToLatex(node.body)})`;
  if (node.type === 'sin' || node.type === 'cos' || node.type === 'tan') {
    return `\\${node.type}(${listToLatex(node.body)})`;
  }
  if (node.type === 'abs') return `|${listToLatex(node.body)}|`;
  return '';
}

export function listToLatex(list) {
  return (list || [])
    .map(nodeToLatex)
    .filter((s) => s !== '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function nodeToExpr(node) {
  if (!node) return '';
  if (node.type === 'box') return node.value.trim();
  if (node.type === 'op') {
    const raw = node.latex.trim();
    if (raw === '\\cdot' || raw === '\\times') return '*';
    if (raw === '\\div') return '/';
    if (raw === '\\pi') return 'pi';
    if (raw === '^\\circ') return '';
    return raw;
  }
  if (node.type === 'frac') return `((${listToExpr(node.num) || '0'})/(${listToExpr(node.den) || '1'}))`;
  if (node.type === 'pow') return `(${listToExpr(node.base) || 'x'})^(${listToExpr(node.exp) || '1'})`;
  if (node.type === 'sqrt') return `sqrt(${listToExpr(node.body) || '0'})`;
  if (node.type === 'nroot') {
    const deg = listToExpr(node.deg) || '2';
    return `(${listToExpr(node.body) || '0'})^(1/(${deg}))`;
  }
  if (node.type === 'log') {
    const base = listToExpr(node.base) || '10';
    const body = listToExpr(node.body) || 'x';
    return `(log(${body})/log(${base}))`;
  }
  if (node.type === 'ln') return `log(${listToExpr(node.body) || 'x'})`;
  if (node.type === 'sin' || node.type === 'cos' || node.type === 'tan') {
    return `${node.type}(${listToExpr(node.body) || 'x'})`;
  }
  if (node.type === 'abs') return `abs(${listToExpr(node.body) || '0'})`;
  return '';
}

export function listToExpr(list) {
  return (list || [])
    .map(nodeToExpr)
    .filter((s) => s !== '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function readBracedGroup(str, start) {
  if (str[start] !== '{') return null;
  let depth = 0;
  for (let i = start; i < str.length; i += 1) {
    if (str[i] === '{') depth += 1;
    else if (str[i] === '}') {
      depth -= 1;
      if (depth === 0) return { content: str.slice(start + 1, i), end: i + 1 };
    }
  }
  return null;
}

function readBracketGroup(str, start, open = '[', close = ']') {
  if (str[start] !== open) return null;
  let depth = 0;
  for (let i = start; i < str.length; i += 1) {
    if (str[i] === open) depth += 1;
    else if (str[i] === close) {
      depth -= 1;
      if (depth === 0) return { content: str.slice(start + 1, i), end: i + 1 };
    }
  }
  return null;
}

/**
 * Parse a LaTeX formula string back into the editable equation-editor node tree.
 */
export function latexToList(raw) {
  const s = String(raw || '').trim();
  if (!s) return [boxNode()];

  const nodes = [];
  let i = 0;

  const skipSpaces = () => {
    while (i < s.length && (s[i] === ' ' || s[i] === '\t' || s[i] === '\n')) i += 1;
  };

  while (i < s.length) {
    skipSpaces();
    if (i >= s.length) break;
    const ch = s[i];

    // Commands starting with backslash
    if (ch === '\\') {
      let j = i + 1;
      while (j < s.length && /[a-zA-Z]/.test(s[j])) j += 1;
      const cmd = s.slice(i + 1, j);
      i = j;

      if (cmd === 'left' || cmd === 'right' || cmd === ',' || cmd === ';' || cmd === '!') {
        continue;
      }
      if (cmd === 'frac') {
        skipSpaces();
        const num = readBracedGroup(s, i);
        if (num) {
          i = num.end;
          skipSpaces();
          const den = readBracedGroup(s, i);
          if (den) {
            i = den.end;
            nodes.push({ type: 'frac', num: latexToList(num.content), den: latexToList(den.content) });
            continue;
          }
        }
        nodes.push(opNode('\\frac', '/'));
        continue;
      }
      if (cmd === 'sqrt') {
        skipSpaces();
        let deg = null;
        if (s[i] === '[') {
          const degGrp = readBracketGroup(s, i, '[', ']');
          if (degGrp) {
            deg = degGrp.content;
            i = degGrp.end;
            skipSpaces();
          }
        }
        const body = readBracedGroup(s, i);
        if (body) {
          i = body.end;
          if (deg !== null) nodes.push({ type: 'nroot', deg: latexToList(deg), body: latexToList(body.content) });
          else nodes.push({ type: 'sqrt', body: latexToList(body.content) });
          continue;
        }
      }
      if (cmd === 'sin' || cmd === 'cos' || cmd === 'tan' || cmd === 'ln') {
        skipSpaces();
        const paren = readBracketGroup(s, i, '(', ')');
        if (paren) {
          i = paren.end;
          nodes.push({ type: cmd, body: latexToList(paren.content) });
          continue;
        }
        nodes.push(opNode(`\\${cmd}`, cmd));
        continue;
      }
      if (cmd === 'log') {
        skipSpaces();
        let baseRaw = '10';
        if (s[i] === '_') {
          i += 1;
          skipSpaces();
          if (s[i] === '{') {
            const b = readBracedGroup(s, i);
            if (b) {
              baseRaw = b.content;
              i = b.end;
            }
          } else if (i < s.length) {
            baseRaw = s[i];
            i += 1;
          }
          skipSpaces();
        }
        const paren = readBracketGroup(s, i, '(', ')');
        if (paren) {
          i = paren.end;
          nodes.push({ type: 'log', base: latexToList(baseRaw), body: latexToList(paren.content) });
          continue;
        }
        nodes.push(opNode('\\log', 'log'));
        continue;
      }
      if (cmd === 'sum' || cmd === 'prod' || cmd === 'int') {
        skipSpaces();
        let loRaw = '';
        let hiRaw = '';
        if (s[i] === '_') {
          i += 1;
          skipSpaces();
          if (s[i] === '{') {
            const lo = readBracedGroup(s, i);
            if (lo) {
              loRaw = lo.content;
              i = lo.end;
            }
          } else if (i < s.length) {
            loRaw = s[i];
            i += 1;
          }
          skipSpaces();
        }
        if (s[i] === '^') {
          i += 1;
          skipSpaces();
          if (s[i] === '{') {
            const hi = readBracedGroup(s, i);
            if (hi) {
              hiRaw = hi.content;
              i = hi.end;
            }
          } else if (i < s.length) {
            hiRaw = s[i];
            i += 1;
          }
          skipSpaces();
        }
        // Read remaining expression until next top-level separator or end
        let rest = s.slice(i);
        if (cmd === 'int') rest = rest.replace(/\\,?\s*d[a-zA-Z]\s*$/, '').trim();
        i = s.length;
        nodes.push({ type: cmd, lo: latexToList(loRaw), hi: latexToList(hiRaw), body: latexToList(rest) });
        continue;
      }
      if (cmd === 'lim') {
        skipSpaces();
        let toRaw = 'x\\to\\infty';
        if (s[i] === '_') {
          i += 1;
          skipSpaces();
          if (s[i] === '{') {
            const t = readBracedGroup(s, i);
            if (t) {
              toRaw = t.content;
              i = t.end;
            }
          }
          skipSpaces();
        }
        const rest = s.slice(i);
        i = s.length;
        nodes.push({ type: 'lim', to: latexToList(toRaw), body: latexToList(rest) });
        continue;
      }
      const OP_LABELS = {
        cdot: '·',
        times: '×',
        div: '÷',
        leq: '≤',
        geq: '≥',
        neq: '≠',
        pm: '±',
        approx: '≈',
        pi: 'π',
        infty: '∞',
        alpha: 'α',
        beta: 'β',
        gamma: 'γ',
        Delta: 'Δ',
        rightarrow: '→',
      };
      nodes.push(opNode(`\\${cmd}`, OP_LABELS[cmd] || cmd));
      continue;
    }

    // Power: ^ followed by {group} or single char
    if (ch === '^') {
      i += 1;
      skipSpaces();
      let expRaw = '';
      if (s[i] === '{') {
        const grp = readBracedGroup(s, i);
        if (grp) {
          expRaw = grp.content;
          i = grp.end;
        }
      } else if (i < s.length) {
        expRaw = s[i];
        i += 1;
      }
      const prev = nodes.pop();
      let baseList;
      if (!prev) {
        baseList = [boxNode('x')];
      } else if (prev.type === 'box' && prev.value.length > 1) {
        // Split trailing single char as base: e.g. "2x" -> "2" + pow("x", exp)
        nodes.push(boxNode(prev.value.slice(0, -1)));
        baseList = [boxNode(prev.value.slice(-1))];
      } else {
        baseList = [prev];
      }
      nodes.push({ type: 'pow', base: baseList, exp: latexToList(expRaw) });
      continue;
    }

    // Grouped braces { ... }
    if (ch === '{') {
      const grp = readBracedGroup(s, i);
      if (grp) {
        nodes.push(...latexToList(grp.content));
        i = grp.end;
        continue;
      }
    }

    // Single-character operators
    if ('+-=<>()[]!'.includes(ch)) {
      nodes.push(opNode(ch, ch === '-' ? '−' : ch));
      i += 1;
      continue;
    }

    // Run of letters/digits/dots
    let j = i;
    while (j < s.length && !'\\^{}+-=<>()[]! \t\n'.includes(s[j])) j += 1;
    if (j > i) {
      nodes.push(boxNode(s.slice(i, j)));
      i = j;
    } else {
      nodes.push(opNode(ch, ch));
      i += 1;
    }
  }

  return nodes.length ? nodes : [boxNode()];
}
