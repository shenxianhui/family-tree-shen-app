import { normalizeIdentity } from '../../utils/identity';
import {
  cancelUnlock,
  privateDestination,
  restoreAccess,
  unlockWithIdentity,
} from '../../utils/privacy';

Page({
  data: { name: '', year: '', busy: false, errorText: '' },

  onLoad(options) {
    this.destination = privateDestination(options.redirect);
    if (restoreAccess()) this.enterDestination();
  },

  onUnload() {
    this._disposed = true;
    if (this.data.busy) cancelUnlock();
  },

  changeName(event) {
    this.setData({ name: event.detail.value, errorText: '' });
  },

  changeYear(event) {
    this.setData({ year: event.detail.value, errorText: '' });
  },

  async submitIdentity() {
    if (this.data.busy) return;
    const identity = normalizeIdentity(this.data.name, this.data.year);
    if (!identity.name || !/^\d{4}$/.test(identity.year)) {
      this.setData({ errorText: '请填写完整姓名和四位出生年份。' });
      return;
    }
    this.setData({ busy: true, errorText: '' });
    wx.hideKeyboard();
    try {
      const result = await unlockWithIdentity(identity.name, identity.year);
      if (this._disposed) return;
      this.setData({ name: '', year: '', busy: false });
      if (!result.remembered) wx.showToast({ title: '本机暂时无法保存解锁状态', icon: 'none' });
      this.enterDestination();
    } catch (error) {
      if (!this._disposed) this.setData({ busy: false, errorText: error.message });
    }
  },

  enterDestination() {
    wx.redirectTo({
      url: this.destination,
      fail: () => wx.reLaunch({ url: '/pages/index/index' }),
    });
  },
});
