import { getFamilyMembers } from '../../../../utils/kinship';
import { privatePage } from '../../../../utils/privacy';

privatePage({
  data: {
    totalCount: 0,
    maleCount: 0,
    femaleCount: 0,
    generationCount: 0,
    generations: [],
  },

  onLoad() {
    const members = getFamilyMembers();
    const byGeneration = {};
    let maleCount = 0;
    let femaleCount = 0;

    members.forEach(member => {
      if (!byGeneration[member.level]) {
        byGeneration[member.level] = { level: member.level, male: 0, female: 0, total: 0 };
      }
      const generation = byGeneration[member.level];
      if (member.sex === 2) {
        generation.female++;
        femaleCount++;
      } else {
        generation.male++;
        maleCount++;
      }
      generation.total++;
    });

    const generations = Object.keys(byGeneration)
      .map(Number)
      .sort((left, right) => left - right)
      .map(level => byGeneration[level]);
    const maximum = Math.max(1, ...generations.map(generation => generation.total));

    this.setData({
      totalCount: members.length,
      maleCount,
      femaleCount,
      generationCount: generations.length,
      generations: generations.map(generation => ({
        ...generation,
        maleWidth: ((generation.male / maximum) * 100).toFixed(3),
        femaleWidth: ((generation.female / maximum) * 100).toFixed(3),
      })),
    });
  },

  onShareAppMessage() {
    return { title: '申氏族谱', path: '/pages/index/index' };
  },

  onShareTimeline() {
    return { title: '申氏族谱', query: '/pages/index/index' };
  },
});
