import { getAncestorData, privatePage } from '../../../../utils/privacy';
import { formatTreeData } from '../../../../utils/util';

privatePage({
  data: {
    searchVal: '',
    currentSideItem: 0,
    currentGenerationLabel: '全部族人',
    sidebarItemList: [],
    sideContentList: [],
    totalCount: 0,
    resultCount: 0,
    listScrollTop: 0,
  },

  onLoad() {
    this.peopleByGeneration = {};
    this.peopleById = {};
    this.generationLevels = [];
    this.filteredPeople = [];
    this.pageSize = 40;
    this.listScrollTop = 0;
    this.setTreeData(formatTreeData([getAncestorData()]));
    this.generationLevels = Object.keys(this.peopleByGeneration)
      .map(Number)
      .sort((left, right) => left - right);
    this.allPeople = this.generationLevels.reduce(
      (people, level) => people.concat(this.peopleByGeneration[level]),
      [],
    );
    this.setData({ totalCount: this.allPeople.length });
    this.refreshDirectory();
  },

  onShareAppMessage() {
    return { title: '申氏族谱', path: '/pages/index/index' };
  },

  onShareTimeline() {
    return { title: '申氏族谱', query: '/pages/index/index' };
  },

  setTreeData(list, parentPath = '') {
    list.forEach((person, index) => {
      const directoryId = parentPath ? parentPath + '-' + index : String(index);
      const entry = { ...person, directoryId };
      if (!this.peopleByGeneration[person.level]) {
        this.peopleByGeneration[person.level] = [];
      }
      this.peopleByGeneration[person.level].push(entry);
      this.peopleById[directoryId] = entry;
      this.setTreeData(person.children || [], directoryId);
    });
  },

  changeSearch(event) {
    this.setData({ searchVal: event.detail.value });
    this.refreshDirectory();
  },

  clearSearch() {
    this.setData({ searchVal: '' });
    this.refreshDirectory();
  },

  resetFilters() {
    this.setData({ searchVal: '', currentSideItem: 0 });
    this.refreshDirectory();
  },

  changeSidebar(event) {
    const level = Number(event.currentTarget.dataset.level);
    if (level === this.data.currentSideItem) return;
    this.setData({ currentSideItem: level });
    this.refreshDirectory();
  },

  refreshDirectory() {
    const { currentSideItem, searchVal } = this.data;
    this.keyword = searchVal.trim();
    const matchedPeople = this.allPeople.filter(person => person.name.includes(this.keyword));
    this.generationCounts = {};
    matchedPeople.forEach(person => {
      this.generationCounts[person.level] = (this.generationCounts[person.level] || 0) + 1;
    });
    this.filteredPeople = currentSideItem
      ? matchedPeople.filter(person => person.level === currentSideItem)
      : matchedPeople;

    const sidebarItemList = [
      { level: 0, label: '全部', count: matchedPeople.length },
      ...this.generationLevels.map(level => ({
        level,
        label: level + '世',
        count: this.generationCounts[level] || 0,
      })),
    ];

    this.setData(
      {
        sidebarItemList,
        currentGenerationLabel: currentSideItem ? '第' + currentSideItem + '世' : '全部族人',
        resultCount: this.filteredPeople.length,
        sideContentList: this.createRows(0, this.pageSize),
        listScrollTop: this.listScrollTop,
      },
      () => {
        this.listScrollTop = 0;
        this.setData({ listScrollTop: 0 });
      },
    );
  },

  createRows(start, end) {
    return this.filteredPeople.slice(start, end).map((person, index) => {
      const previous = this.filteredPeople[start + index - 1];
      const matchIndex = this.keyword ? person.name.indexOf(this.keyword) : -1;
      return {
        directoryId: person.directoryId,
        name: person.name,
        level: person.level,
        sex: person.sex,
        parent: person.parent,
        childCount: (person.children || []).length,
        startsGeneration: !previous || previous.level !== person.level,
        generationCount: this.generationCounts[person.level] || 0,
        nameBefore: matchIndex >= 0 ? person.name.slice(0, matchIndex) : person.name,
        nameMatch: matchIndex >= 0 ? this.keyword : '',
        nameAfter: matchIndex >= 0 ? person.name.slice(matchIndex + this.keyword.length) : '',
      };
    });
  },

  handleListScroll(event) {
    this.listScrollTop = event.detail.scrollTop;
  },

  loadMore() {
    const start = this.data.sideContentList.length;
    if (start >= this.filteredPeople.length) return;
    const rows = this.createRows(start, start + this.pageSize);
    this.setData({ sideContentList: this.data.sideContentList.concat(rows) });
  },

  handleCard(event) {
    const person = this.peopleById[event.currentTarget.dataset.id];
    if (!person) return;
    wx.navigateTo({
      url: '/pages/index/user-details/user-details',
      success: result => {
        result.eventChannel.emit('data', person);
      },
    });
  },
});
