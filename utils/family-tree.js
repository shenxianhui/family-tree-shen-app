import { formatTreeData } from './util';

export const NODE_WIDTH = 72;
export const NODE_HEIGHT = 156;
export const COLUMN_GAP = 28;
export const ROW_GAP = 52;

// 只建立轻量索引，不递归复制每个人的整棵子树。
export function createFamilyTree(root) {
  const nodes = [];

  function visit(raw, parentId, level) {
    const id = nodes.length;
    const info = raw.info || '';
    const name = raw.name === '名讳' ? raw.name : '申' + raw.name;
    const female = (info.includes('女') && info.includes('适')) || info.slice(0, 2).includes('女');
    const node = {
      id,
      raw,
      parentId,
      level,
      sex: female ? 2 : 1,
      name,
      nameCharacters: Array.from(name),
      color: female ? (raw.star ? '#914f43' : '#ad746a') : raw.star ? '#315847' : '#537c6b',
      tint: female ? '#f5e7e2' : '#e8efe7',
      children: [],
      descendantCount: 0,
    };

    nodes.push(node);
    node.children = (raw.children || []).map(child => visit(child, id, level + 1));
    // 子节点已完成统计，累加全部后代，不包含节点本人。
    node.descendantCount = node.children.reduce(
      (count, childId) => count + 1 + nodes[childId].descendantCount,
      0,
    );
    return id;
  }

  visit(root, null, 1);
  return nodes;
}

// 从上到下按世代排列；叶节点占固定列宽，父节点位于子女中间。
export function layoutFamilyTree(nodes) {
  const rows = [];
  const byId = {};
  const bounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  let column = 0;

  function visit(id) {
    const person = nodes[id];
    const depth = person.level - 1;
    const children = person.children.map(visit);
    const x = children.length
      ? (children[0].x + children[children.length - 1].x) / 2
      : column++ * (NODE_WIDTH + COLUMN_GAP);
    const node = { id, x, y: depth * (NODE_HEIGHT + ROW_GAP), children };
    bounds.left = Math.min(bounds.left, node.x);
    bounds.right = Math.max(bounds.right, node.x + NODE_WIDTH);
    bounds.top = Math.min(bounds.top, node.y - NODE_HEIGHT / 2);
    bounds.bottom = Math.max(bounds.bottom, node.y + NODE_HEIGHT / 2);

    if (!rows[depth]) rows[depth] = { nodes: [], groups: [] };
    rows[depth].nodes.push(node);
    if (children.length) {
      rows[depth].groups.push({
        node,
        left: children[0].x + NODE_WIDTH / 2,
        right: children[children.length - 1].x + NODE_WIDTH / 2,
      });
    }
    byId[id] = node;
    return node;
  }

  visit(0);
  bounds.width = bounds.right - bounds.left;
  bounds.height = bounds.bottom - bounds.top;
  return { rows, byId, bounds };
}

export function getPersonDetails(nodes, id) {
  const person = nodes[id];
  const parent = person.parentId === null ? null : nodes[person.parentId].name;
  const [details] = formatTreeData([{ ...person.raw, children: [] }], person.level, parent);

  // 详情页仅使用子女姓名，避免通过 eventChannel / setData 传递整棵后代树。
  details.children = person.children.map(childId => ({ name: nodes[childId].name }));
  return details;
}

export function lowerBound(list, value, key) {
  let left = 0;
  let right = list.length;
  while (left < right) {
    const middle = (left + right) >>> 1;
    if (list[middle][key] < value) left = middle + 1;
    else right = middle;
  }
  return left;
}
