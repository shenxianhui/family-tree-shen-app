import { getAncestorPath, openPersonDetails } from '../../../../utils/kinship';
import { privatePage } from '../../../../utils/privacy';

privatePage({
  data: {
    selectedId: -1,
    lineage: [],
  },

  selectPerson(event) {
    const selectedId = event.detail.id;
    this.setData({
      selectedId,
      lineage:
        selectedId < 0
          ? []
          : getAncestorPath(selectedId).map((member, index) => ({
              ...member,
              lineageLabel: index === 0 ? ' · 始祖' : member.id === selectedId ? ' · 所选族人' : '',
            })),
    });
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
