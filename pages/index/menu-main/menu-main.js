import { getAncestorData, privatePage } from '../../../utils/privacy';
import {
  createFamilyTree,
  getPersonDetails,
  layoutFamilyTree,
  NODE_HEIGHT,
  NODE_WIDTH,
} from '../../../utils/family-tree';
import FamilyTreeCanvas from '../../../utils/family-tree-canvas';

const SEARCH_PAGE_SIZE = 20;

privatePage({
  data: {
    loading: true,
    errorText: '',
    navigationStyle: '',
    searchPanelStyle: '',
    statsStyle: '',
    actionsStyle: '',
    totalCount: 0,
    generationCount: 0,
    searchOpen: false,
    searchFocused: false,
    searchVal: '',
    searching: false,
    searchResults: [],
    searchCount: 0,
  },

  onLoad() {
    this.updateNavigationLayout();
    this._nodes = createFamilyTree(getAncestorData());
    this._matches = [];
    this.setData({
      totalCount: this._nodes.length,
      generationCount: this._nodes.reduce((level, node) => Math.max(level, node.level), 0),
    });
  },

  onReady() {
    this.initCanvas();
  },

  onShow() {
    this._hidden = false;
    if (this._renderer) this._renderer.resume();
  },

  onHide() {
    this._hidden = true;
    this._gesture = null;
    if (this._renderer) this._renderer.pause();
  },

  onResize() {
    this.updateNavigationLayout();
    if (!this._renderer) return;
    this.measureCanvas(result => {
      this._canvasRect = result;
      this._gesture = null;
      this._renderer.resize(result.width, result.height);
    });
  },

  onUnload() {
    this._disposed = true;
    clearTimeout(this._searchTimer);
    if (this._renderer) this._renderer.destroy();
    this._renderer = null;
    this._nodes = null;
    this._matches = null;
    this._gesture = null;
    this._canvasRect = null;
  },

  onShareAppMessage() {
    return { title: '申氏族谱', path: '/pages/index/index' };
  },

  onShareTimeline() {
    return { title: '申氏族谱', query: '/pages/index/index' };
  },

  updateNavigationLayout() {
    const systemInfo = wx.getSystemInfoSync();
    const statusBarHeight = systemInfo.statusBarHeight || 20;
    const menuButton = wx.getMenuButtonBoundingClientRect();
    const menuTop = menuButton.top || statusBarHeight + 6;
    const menuHeight = menuButton.height || 32;
    const navigationHeight = Math.max(36, menuHeight);
    const navigationTop = Math.max(statusBarHeight, menuTop + (menuHeight - navigationHeight) / 2);
    const safeArea = systemInfo.safeArea;
    const left = Math.max(12, (safeArea ? safeArea.left : 0) + 12);
    const right = Math.max(12, (safeArea ? systemInfo.windowWidth - safeArea.right : 0) + 12);
    const rightEdge = menuButton.left || systemInfo.windowWidth - 100;
    const searchTop = Math.max(menuTop + menuHeight, navigationTop + navigationHeight) + 12;
    this._canvasTopInset = searchTop;
    this.setData({
      navigationStyle: `top: ${navigationTop}px; left: ${left}px; height: ${navigationHeight}px; max-width: ${Math.max(0, rightEdge - left - 12)}px;`,
      searchPanelStyle: `top: ${searchTop}px; left: ${left}px; right: ${right}px; max-height: calc(100% - ${searchTop + 24}px);`,
      statsStyle: `top: ${searchTop}px; right: ${right}px;`,
      actionsStyle: `right: ${right}px;`,
    });
  },

  goBack() {
    wx.navigateBack({
      fail: () => wx.reLaunch({ url: '/pages/index/index' }),
    });
  },

  toggleSearch() {
    if (this.data.searchOpen) {
      this.closeSearch();
      return;
    }
    this._gesture = null;
    this.setData({ searchOpen: true, searchFocused: true });
  },

  closeSearch() {
    this.clearSearch();
    this.setData({ searchOpen: false, searchFocused: false });
    wx.hideKeyboard();
  },

  measureCanvas(callback) {
    wx.createSelectorQuery()
      .in(this)
      .select('#family-tree')
      .fields({ node: true, size: true, rect: true })
      .exec(results => {
        if (this._disposed) return;
        const result = results && results[0];
        if (!result || !result.node || !result.width || !result.height) {
          this.setData({ loading: false, errorText: '画布加载失败，请重试或升级微信。' });
          return;
        }
        callback(result);
      });
  },

  initCanvas() {
    if (this._renderer || this._disposed) return;
    this.setData({ loading: true, errorText: '' });
    this.measureCanvas(result => {
      this._canvasRect = result;
      this._renderer = new FamilyTreeCanvas(
        result.node,
        this._nodes,
        result.width,
        result.height,
        wx.getSystemInfoSync().pixelRatio,
      );
      this._renderer.setLayout(layoutFamilyTree(this._nodes));
      this.resetView();
      if (this._hidden) this._renderer.pause();
      this.setData({ loading: false });
    });
  },

  resetView() {
    if (!this._renderer) return;
    this._gesture = null;
    const renderer = this._renderer;
    const root = renderer.layout.byId[0];
    renderer.fitted = false;
    renderer.scale = Math.min(1, (renderer.width - 48) / NODE_WIDTH);
    renderer.x = (renderer.width - NODE_WIDTH * renderer.scale) / 2 - root.x * renderer.scale;
    renderer.y = (this._canvasTopInset || 0) + 16 + (NODE_HEIGHT / 2 - root.y) * renderer.scale;
    this._renderer.requestDraw();
  },

  showFullTree() {
    if (!this._renderer) return;
    this._gesture = null;
    this._renderer.fitToView();
  },

  changeSearch(event) {
    const searchVal = event.detail.value;
    clearTimeout(this._searchTimer);
    this._matches = [];
    this.setData({ searchVal, searching: !!searchVal.trim(), searchResults: [], searchCount: 0 });
    if (searchVal.trim()) this._searchTimer = setTimeout(() => this.searchPeople(), 180);
  },

  searchPeople() {
    clearTimeout(this._searchTimer);
    const keyword = this.data.searchVal.trim();
    if (!keyword || this._disposed) return;
    this._matches = this._nodes.filter(node => node.name.includes(keyword));
    this.setData({
      searching: false,
      searchCount: this._matches.length,
      searchResults: this.getSearchResults(SEARCH_PAGE_SIZE),
    });
  },

  getSearchResults(limit) {
    return this._matches.slice(0, limit).map(node => ({
      id: node.id,
      name: node.name,
      level: node.level,
      parent: node.parentId === null ? '始祖' : this._nodes[node.parentId].name,
    }));
  },

  loadMoreResults() {
    if (this.data.searchResults.length >= this._matches.length) return;
    this.setData({
      searchResults: this.getSearchResults(this.data.searchResults.length + SEARCH_PAGE_SIZE),
    });
  },

  clearSearch() {
    clearTimeout(this._searchTimer);
    this._matches = [];
    this.setData({ searchVal: '', searching: false, searchResults: [], searchCount: 0 });
  },

  locatePerson(event) {
    if (!this._renderer) return;
    const id = Number(event.currentTarget.dataset.id);
    this._renderer.selectedId = id;
    this._renderer.focus(id, true);
    this.closeSearch();
  },

  touchPoint(touch) {
    return {
      x: typeof touch.x === 'number' ? touch.x : touch.clientX - this._canvasRect.left,
      y: typeof touch.y === 'number' ? touch.y : touch.clientY - this._canvasRect.top,
    };
  },

  startGesture(touches, moved = false) {
    const points = touches.map(touch => this.touchPoint(touch));
    this._gesture = {
      points,
      moved: moved || points.length > 1,
      pinched: points.length > 1,
      startedAt: Date.now(),
    };
  },

  onTouchStart(event) {
    if (!this._renderer) return;
    if (this.data.searchOpen) {
      this.closeSearch();
      this.startGesture(event.touches, true);
      return;
    }
    this.startGesture(event.touches, !!this._gesture);
  },

  onTouchMove(event) {
    const renderer = this._renderer;
    const gesture = this._gesture;
    if (!renderer || !gesture || !event.touches.length) return;
    const points = event.touches.map(touch => this.touchPoint(touch));
    if (points.length !== gesture.points.length) {
      this.startGesture(event.touches, true);
      return;
    }
    const first = points[0];
    const previous = gesture.points[0];
    if (points.length > 1) {
      const center = { x: (first.x + points[1].x) / 2, y: (first.y + points[1].y) / 2 };
      const oldCenter = {
        x: (previous.x + gesture.points[1].x) / 2,
        y: (previous.y + gesture.points[1].y) / 2,
      };
      const distance = Math.hypot(first.x - points[1].x, first.y - points[1].y);
      const oldDistance = Math.hypot(
        previous.x - gesture.points[1].x,
        previous.y - gesture.points[1].y,
      );
      renderer.fitted = false;
      renderer.x += center.x - oldCenter.x;
      renderer.y += center.y - oldCenter.y;
      if (oldDistance > 0) renderer.zoom((renderer.scale * distance) / oldDistance, center);
      gesture.moved = true;
      gesture.pinched = true;
    } else {
      const dx = first.x - previous.x;
      const dy = first.y - previous.y;
      if (!gesture.moved && Math.hypot(dx, dy) < 5) return;
      renderer.x += dx;
      renderer.y += dy;
      renderer.fitted = false;
      gesture.moved = true;
    }
    gesture.points = points;
    renderer.requestDraw();
  },

  onTouchEnd(event) {
    const gesture = this._gesture;
    if (!gesture || !this._renderer) return;
    if (event.touches.length) {
      this.startGesture(event.touches, true);
      return;
    }
    this._gesture = null;
    if (gesture.moved || gesture.pinched || Date.now() - gesture.startedAt > 600) return;
    const touch = event.changedTouches && event.changedTouches[0];
    if (!touch) return;
    const hit = this._renderer.hitTest(this.touchPoint(touch));
    if (!hit) return;
    this._renderer.selectedId = hit.id;
    this._renderer.requestDraw();
    const details = getPersonDetails(this._nodes, hit.id);
    wx.navigateTo({
      url: '/pages/index/user-details/user-details',
      success: result => result.eventChannel.emit('data', details),
    });
  },

  onTouchCancel() {
    this._gesture = null;
  },
});
