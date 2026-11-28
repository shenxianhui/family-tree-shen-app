import { getCourseData, privatePage } from '../../../../utils/privacy';

const sources = [
  {
    title: '申小屯申氏辈份韵歌',
    displayTitle: '申小屯辈分歌',
    place: '申小屯一支',
    description: '前二十辈 · 续二十辈',
  },
  {
    title: '郭胡疃申氏辈份韵歌',
    displayTitle: '郭胡疃辈分歌',
    place: '郭胡疃一支',
    description: '世代题名 · 家训寄意',
  },
];

privatePage({
  data: {
    poems: [],
  },

  onLoad() {
    const courseData = getCourseData();
    this.poems = sources
      .map(source => {
        const article = courseData.find(item => item.title === source.title);
        if (!article) return null;
        return {
          ...source,
          article,
          verses: (article.list || []).filter(
            item => item.content && item.content.length < 100 && item.content.includes('\n'),
          ),
        };
      })
      .filter(Boolean);
    this.setData({ poems: this.poems.map(({ article, ...poem }) => poem) });
  },

  readOriginal(event) {
    const poem = this.poems[Number(event.currentTarget.dataset.index)];
    if (!poem) return;
    wx.navigateTo({
      url: '/pages/index/menu-right/content-det/content-det',
      success: result =>
        result.eventChannel.emit('data', {
          ...poem.article,
          displayTitle: poem.displayTitle,
          summary: poem.description,
        }),
    });
  },

  onShareAppMessage() {
    return { title: '申脉承源', path: '/pages/index/index' };
  },

  onShareTimeline() {
    return { title: '申脉承源', query: '/pages/index/index' };
  },
});
