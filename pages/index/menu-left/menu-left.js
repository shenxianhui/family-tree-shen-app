import { privatePage } from '../../../utils/privacy';

privatePage({
  data: {
    sections: [
      {
        title: '查阅族人',
        entries: [
          {
            name: '族人名录',
            number: '壹',
            description: '按姓名、世代查阅族人',
            page: '/pages/index/menu-left/classify/classify',
          },
          {
            name: '世代概览',
            number: '贰',
            description: '一览各世人数与男女分布',
            page: '/pages/index/menu-left/statistics/statistics',
          },
        ],
      },
      {
        title: '寻根问亲',
        entries: [
          {
            name: '寻根溯源',
            number: '叁',
            description: '展开从始祖至本人的完整世系',
            page: '/pages/index/menu-left/roots/roots',
          },
          {
            name: '亲缘查询',
            number: '肆',
            description: '查找两位族人的共同祖先',
            page: '/pages/index/menu-left/kinship/kinship',
          },
        ],
      },
      {
        title: '支系传承',
        entries: [
          {
            name: '支系分布',
            number: '伍',
            description: '循支查阅后人，了解各支人数',
            page: '/pages/index/menu-left/branches/branches',
          },
          {
            name: '字辈韵歌',
            number: '陆',
            description: '查阅两支字辈，重读题名韵歌',
            page: '/pages/index/menu-left/generation-poems/generation-poems',
          },
        ],
      },
    ],
  },

  handleBtn(event) {
    wx.navigateTo({ url: event.currentTarget.dataset.page });
  },

  onShareAppMessage() {
    return { title: '申氏族谱', path: '/pages/index/index' };
  },

  onShareTimeline() {
    return { title: '申氏族谱', query: '/pages/index/index' };
  },
});
