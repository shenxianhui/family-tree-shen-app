import { getFamilyMembers, getMemberSummary } from '../../utils/kinship';

const RESULT_PAGE_SIZE = 15;

Component({
  properties: {
    label: { type: String, value: '查找族人' },
    placeholder: { type: String, value: '输入姓名，查找族人' },
    selectedId: {
      type: Number,
      value: -1,
      observer() {
        this.updateSelection();
      },
    },
  },

  data: {
    query: '',
    results: [],
    resultCount: 0,
    selectedPerson: null,
  },

  lifetimes: {
    attached() {
      this.updateSelection();
    },
  },

  methods: {
    updateSelection() {
      this.setData({ selectedPerson: getMemberSummary(this.data.selectedId) });
    },

    changeSearch(event) {
      const query = event.detail.value;
      const keyword = query.trim();
      this._matches = keyword
        ? getFamilyMembers().filter(member => member.name.includes(keyword))
        : [];
      this.setData({
        query,
        resultCount: this._matches.length,
        results: this._matches
          .slice(0, RESULT_PAGE_SIZE)
          .map(member => getMemberSummary(member.id)),
      });
    },

    loadMore() {
      const matches = this._matches || [];
      const limit = this.data.results.length + RESULT_PAGE_SIZE;
      if (this.data.results.length >= matches.length) return;
      this.setData({ results: matches.slice(0, limit).map(member => getMemberSummary(member.id)) });
    },

    selectPerson(event) {
      const id = Number(event.currentTarget.dataset.id);
      this.setData({ query: '', results: [], resultCount: 0 });
      this._matches = [];
      this.triggerEvent('select', { id });
      wx.hideKeyboard();
    },

    clearSelection() {
      this.setData({ query: '', results: [], resultCount: 0 });
      this._matches = [];
      this.triggerEvent('select', { id: -1 });
    },

    finishSearch() {
      wx.hideKeyboard();
    },
  },
});
