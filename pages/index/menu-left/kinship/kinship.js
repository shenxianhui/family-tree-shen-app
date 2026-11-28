import { findCommonAncestor, getMemberSummary, openPersonDetails } from '../../../../utils/kinship';
import { privatePage } from '../../../../utils/privacy';

privatePage({
  data: {
    firstId: -1,
    secondId: -1,
    result: null,
  },

  selectFirst(event) {
    this.setData({ firstId: event.detail.id });
    this.updateRelationship();
  },

  selectSecond(event) {
    this.setData({ secondId: event.detail.id });
    this.updateRelationship();
  },

  updateRelationship() {
    const { firstId, secondId } = this.data;
    if (firstId < 0 || secondId < 0) {
      this.setData({ result: null });
      return;
    }
    const relation = findCommonAncestor(firstId, secondId);
    if (!relation) {
      this.setData({ result: null });
      return;
    }
    const first = getMemberSummary(firstId);
    const second = getMemberSummary(secondId);
    let label;
    let description;
    if (firstId === secondId) {
      label = '同一位族人';
      description = '两处选择为同一条族谱记录，可更换一位族人继续比较。';
    } else if (relation.firstDistance === 0 || relation.secondDistance === 0) {
      label = '直系相承';
      const ancestor = relation.firstDistance === 0 ? first : second;
      const descendant = relation.firstDistance === 0 ? second : first;
      description =
        ancestor.name +
        '至' +
        descendant.name +
        '相隔' +
        Math.max(relation.firstDistance, relation.secondDistance) +
        '代。';
    } else {
      label = first.level === second.level ? '同源同辈' : '同源异辈';
      description = '两人的最近共同祖先为' + relation.ancestor.name + '，下方为各自的世系路径。';
    }
    this.setData({
      result: { ...relation, firstName: first.name, secondName: second.name, label, description },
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
