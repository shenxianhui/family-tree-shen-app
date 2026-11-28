import { getCourseData, privatePage } from '../../../utils/privacy';

const chapterLabels = {
  申姓始祖: { title: '始祖源流', summary: '追溯申姓始祖与家族根脉' },
  申氏图腾: { title: '姓氏图腾', summary: '申字的本义与图腾释义' },
  申氏家族烈士: { title: '英烈纪念', summary: '铭记为国捐躯的家族先辈' },
  在抗日战争和解放战争中申氏家族走出的英雄: {
    title: '烽火群英',
    summary: '抗日战争与解放战争中的申氏人物',
  },
  申氏家族第一位将军: { title: '申氏首将', summary: '家族第一位将军的生平事迹' },
  申氏家族新中国成立后早期的大学生: {
    title: '早期学子',
    summary: '新中国成立后早期大学生的求学足迹',
  },
  申氏家族名士: { title: '乡贤名录', summary: '记述家族名士与乡贤事迹' },
  申氏家族解放后任职的村党支部书记: {
    title: '历任村支书',
    summary: '解放后任职的村党支部书记',
  },
  申氏家族功名榜: { title: '功名录', summary: '留存家族历代功名记载' },
  申氏家族族规: { title: '族规家训', summary: '传承处世之道与治家之训' },
  申氏家族传承武术: { title: '武术传承', summary: '申氏拳术、兵器与习武传统' },
  老族谱史料转载: { title: '旧谱拾遗', summary: '重读旧谱中的家族史料' },
  申小屯申氏辈份韵歌: { title: '申小屯辈分歌', summary: '申小屯一支的世代字辈' },
  郭胡疃申氏辈份韵歌: { title: '郭胡疃辈分歌', summary: '郭胡疃一支的世代字辈' },
  申小屯村概况: { title: '故里概况', summary: '申小屯村的乡土记载' },
};

privatePage({
  data: {
    courseData: [],
  },

  onLoad() {
    this.setData({
      courseData: getCourseData().map((article, index) => {
        const label = chapterLabels[article.title];
        return {
          ...article,
          displayTitle: label ? label.title : article.title,
          summary: label ? label.summary : '家族人物与文献记载',
          number: ('0' + (index + 1)).slice(-2),
        };
      }),
    });
  },

  onShareAppMessage() {
    return { title: '申脉承源', path: '/pages/index/index' };
  },

  onShareTimeline() {
    return { title: '申脉承源', query: '/pages/index/index' };
  },

  handleCard(evt) {
    const { data } = evt.currentTarget.dataset;
    wx.navigateTo({
      url: '/pages/index/menu-right/content-det/content-det',
      success: res => {
        res.eventChannel.emit('data', data);
      },
    });
  },
});
