import { NODE_HEIGHT, NODE_WIDTH, ROW_GAP, lowerBound } from './family-tree';

const MAX_SCALE = 2;
const VIEW_PADDING = 24;
const OVERVIEW_SCALE = 0.25;

function roundRect(ctx, x, y, width, height, radius = 8) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export default class FamilyTreeCanvas {
  constructor(canvas, nodes, width, height, pixelRatio) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.nodes = nodes;
    this.pixelRatio = Math.min(pixelRatio || 1, 2);
    this.scale = 1;
    this.x = 24;
    this.y = height / 2;
    this.selectedId = null;
    this.fitted = false;
    this.frame = null;
    this.resize(width, height);
  }

  resize(width, height) {
    if (this.width) {
      this.x += (width - this.width) / 2;
      this.y += (height - this.height) / 2;
    }
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * this.pixelRatio);
    this.canvas.height = Math.round(height * this.pixelRatio);
    if (this.layout && (this.fitted || this.scale < this.getMinimumScale())) {
      this.fitToView();
      return;
    }
    this.requestDraw();
  }

  setLayout(layout) {
    this.layout = layout;
    if (this.fitted || this.scale < this.getMinimumScale()) {
      this.fitToView();
      return;
    }
    this.requestDraw();
  }

  getFitScale() {
    if (!this.layout) return 1;
    const { bounds } = this.layout;
    return Math.min(
      1,
      Math.max(1, this.width - VIEW_PADDING * 2) / bounds.width,
      Math.max(1, this.height - VIEW_PADDING * 2) / bounds.height,
    );
  }

  getMinimumScale() {
    return Math.min(0.4, this.getFitScale());
  }

  fitToView(scale = this.getFitScale()) {
    if (!this.layout) return;
    const { bounds } = this.layout;
    this.scale = scale;
    this.x = (this.width - bounds.width * scale) / 2 - bounds.left * scale;
    this.y = (this.height - bounds.height * scale) / 2 - bounds.top * scale;
    this.fitted = true;
    this.requestDraw();
  }

  focus(id, resetScale = false) {
    const node = this.layout && this.layout.byId[id];
    if (!node) return;
    this.fitted = false;
    if (resetScale) this.scale = 1;
    this.x = (this.width - NODE_WIDTH * this.scale) / 2 - node.x * this.scale;
    this.y = this.height / 2 - node.y * this.scale;
    this.requestDraw();
  }

  zoom(scale, point) {
    const minimumScale = this.getMinimumScale();
    const next = Math.min(MAX_SCALE, Math.max(minimumScale, scale));
    // 缩到下限时自动居中，保证边缘的节点也完整显示。
    if (next === minimumScale) {
      this.fitToView(next);
      return;
    }
    this.fitted = false;
    const ratio = next / this.scale;
    this.x = point.x - (point.x - this.x) * ratio;
    this.y = point.y - (point.y - this.y) * ratio;
    this.scale = next;
    this.requestDraw();
  }

  requestDraw() {
    if (this.destroyed || this.paused || this.frame !== null) return;
    // 一帧内的连续手势事件只绘制一次，不通过 setData 传递坐标。
    this.frame = this.canvas.requestAnimationFrame(() => {
      this.frame = null;
      if (!this.destroyed && !this.paused && this.layout) this.draw();
    });
  }

  draw() {
    const { ctx, pixelRatio, scale, width, height, layout } = this;
    const left = -this.x / scale;
    const right = (width - this.x) / scale;
    const top = -this.y / scale;
    const bottom = (height - this.y) / scale;

    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.translate(this.x, this.y);
    ctx.scale(scale, scale);
    ctx.lineWidth = (scale < OVERVIEW_SCALE ? 0.5 : 1.2) / scale;
    ctx.strokeStyle = '#b8af9b';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();

    layout.rows.forEach((row, depth) => {
      const startY = depth * (NODE_HEIGHT + ROW_GAP) + NODE_HEIGHT / 2;
      const endY = startY + ROW_GAP;
      if (startY > bottom || endY < top) return;
      const middleY = startY + ROW_GAP / 2;
      // 按子女的横向范围索引，父节点在屏外时仍保留穿过屏幕的连线。
      for (let i = lowerBound(row.groups, left, 'right'); i < row.groups.length; i++) {
        const group = row.groups[i];
        if (group.left > right) break;
        const { node } = group;
        const centerX = node.x + NODE_WIDTH / 2;
        ctx.moveTo(centerX, startY);
        ctx.lineTo(centerX, middleY);
        ctx.moveTo(group.left, middleY);
        ctx.lineTo(group.right, middleY);
        for (
          let j = lowerBound(node.children, left - NODE_WIDTH / 2, 'x');
          j < node.children.length;
          j++
        ) {
          const child = node.children[j];
          const childX = child.x + NODE_WIDTH / 2;
          if (childX > right) break;
          ctx.moveTo(childX, middleY);
          ctx.lineTo(childX, endY);
        }
      }
    });
    ctx.stroke();

    layout.rows.forEach((row, depth) => {
      const y = depth * (NODE_HEIGHT + ROW_GAP);
      if (y - NODE_HEIGHT / 2 > bottom || y + NODE_HEIGHT / 2 < top) return;
      for (let i = lowerBound(row.nodes, left - NODE_WIDTH, 'x'); i < row.nodes.length; i++) {
        const node = row.nodes[i];
        if (node.x > right) break;
        this.drawNode(node);
      }
    });
  }

  drawNode(node) {
    const { ctx, scale } = this;
    const person = this.nodes[node.id];
    const y = node.y - NODE_HEIGHT / 2;
    const centerX = node.x + NODE_WIDTH / 2;
    const selected = node.id === this.selectedId;

    ctx.fillStyle = person.color;
    // 全谱概览只绘制色块，放大后再绘制圆角和姓名。
    if (scale < OVERVIEW_SCALE) {
      ctx.fillRect(node.x, y, NODE_WIDTH, NODE_HEIGHT);
      if (selected) {
        ctx.lineWidth = 2 / scale;
        ctx.strokeStyle = '#9b4f3e';
        ctx.strokeRect(node.x, y, NODE_WIDTH, NODE_HEIGHT);
      }
      return;
    }
    // 使用实色和细线呈现谱签，避免每帧为节点绘制阴影和渐变。
    roundRect(ctx, node.x, y, NODE_WIDTH, NODE_HEIGHT);
    ctx.fillStyle = selected ? '#fff6e8' : '#fffdf7';
    ctx.fill();
    ctx.lineWidth = (selected ? 2 : 1) / scale;
    ctx.strokeStyle = selected ? '#9b4f3e' : node.id === 0 ? '#ae9060' : '#d8d0bf';
    ctx.stroke();
    if (selected) {
      roundRect(ctx, node.x - 3, y - 3, NODE_WIDTH + 6, NODE_HEIGHT + 6, 10);
      ctx.lineWidth = 1 / scale;
      ctx.strokeStyle = '#d9b99a';
      ctx.stroke();
    }

    ctx.fillStyle = node.id === 0 ? '#9b4f3e' : person.color;
    ctx.fillRect(centerX - 10, y + 5, 20, 2);
    roundRect(ctx, node.x + 13, y + 13, NODE_WIDTH - 26, 18, 4);
    ctx.fillStyle = person.tint;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = person.color;
    ctx.font = '10px sans-serif';
    ctx.fillText(`第${person.level}世`, centerX, y + 22, NODE_WIDTH - 30);
    const characters = person.nameCharacters;
    const nameHeight = NODE_HEIGHT - 72;
    const lineHeight = Math.min(24, nameHeight / characters.length);
    const firstY = y + 40 + (nameHeight - (characters.length - 1) * lineHeight) / 2;
    ctx.fillStyle = person.sex === 2 ? '#794c42' : '#2b473a';
    ctx.font = `${Math.min(20, lineHeight - 2)}px serif`;
    characters.forEach((character, index) => {
      ctx.fillText(character, centerX, firstY + index * lineHeight);
    });

    ctx.beginPath();
    ctx.moveTo(node.x + 12, y + NODE_HEIGHT - 29);
    ctx.lineTo(node.x + NODE_WIDTH - 12, y + NODE_HEIGHT - 29);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#e9e1d2';
    ctx.stroke();
    ctx.fillStyle = '#7b6f58';
    ctx.font = '11px sans-serif';
    ctx.fillText(`后代${person.descendantCount}人`, centerX, y + NODE_HEIGHT - 14, NODE_WIDTH - 12);
  }

  hitTest(point) {
    if (!this.layout) return null;
    const x = (point.x - this.x) / this.scale;
    const y = (point.y - this.y) / this.scale;
    const depth = Math.floor((y + NODE_HEIGHT / 2) / (NODE_HEIGHT + ROW_GAP));
    const row = this.layout.rows[depth];
    if (!row) return null;
    const index = lowerBound(row.nodes, x - NODE_WIDTH, 'x');
    const node = row.nodes[index];
    if (!node || Math.abs(node.y - y) > NODE_HEIGHT / 2 || x < node.x || x > node.x + NODE_WIDTH) {
      return null;
    }
    return { id: node.id };
  }

  pause() {
    this.paused = true;
    if (this.frame !== null) this.canvas.cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  resume() {
    this.paused = false;
    this.requestDraw();
  }

  destroy() {
    this.pause();
    this.destroyed = true;
    this.layout = null;
    this.nodes = null;
    this.ctx = null;
    this.canvas = null;
  }
}
