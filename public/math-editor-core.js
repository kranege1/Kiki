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
