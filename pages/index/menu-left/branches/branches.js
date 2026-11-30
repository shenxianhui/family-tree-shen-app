import {
  getAncestorPath,
  getBranchStats,
  getFamilyMembers,
  getMemberSummary,
  openPersonDetails,
} from '../../../../utils/kinship';

import { privatePage } from '../../../../utils/privacy';

privatePage({
  data: {
    activeId: 0,
    activePerson: {},
    summary: {},
    breadcrumbs: [],
    branches: [],
    scrollTop: 0,
  },

  onLoad() {
    this._scrollTop = 0;
    this.showBranch(0);
  },

  showBranch(id) {
    const members = getFamilyMembers();
    const member = members[id];
    if (!member) return;
    const summary = getBranchStats(id);
    const branches = member.children.map(childId => {
      const stats = getBranchStats(childId);
      return {
        ...getMemberSummary(childId),
        ...stats,
        percentage: Number(((stats.total / summary.total) * 100).toFixed(1)),
      };
    });
    this.setData(
      {
        activeId: id,
        activePerson: getMemberSummary(id),
        summary,
        branches,
        breadcrumbs: getAncestorPath(id),
        scrollTop: this._scrollTop,
      },
      () => {
        this._scrollTop = 0;
        this.setData({ scrollTop: 0 });
      },
    );
  },

  selectBranch(event) {
    this.showBranch(Number(event.currentTarget.dataset.id));
  },

  goUp() {
    const member = getFamilyMembers()[this.data.activeId];
    if (member && member.parentId !== null) this.showBranch(member.parentId);
  },

  handleScroll(event) {
    this._scrollTop = event.detail.scrollTop;
  },

  viewPerson(event) {
    openPersonDetails(Number(event.currentTarget.dataset.id));
  },

  onShareAppMessage() {
    return { title: '申氏族谱', path: '/pages/index/index' };
  },

  onShareTimeline() {
    return { title: '申氏族谱', query: '/pages/index/index' };
  },
});
