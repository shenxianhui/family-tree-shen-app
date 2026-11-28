import { isUnlocked, lockAccess, openPrivatePage, restoreAccess } from '../../utils/privacy';

Page({
  data: {
    unlocked: false,
    navigationStyle: 'padding-top: 24px; height: 68px;',
    motionPaused: false,
    birds: [
      {
        id: 'near-leading',
        className: 'flight-west bird-near',
        style: 'top: 16%; animation-duration: 24s; animation-delay: -6s;',
        wingStyle: 'animation-duration: 1.35s; animation-delay: -0.3s;',
      },
      {
        id: 'near-following',
        className: 'flight-west bird-middle',
        style: 'top: 22%; animation-duration: 26s; animation-delay: -4s;',
        wingStyle: 'animation-duration: 1.65s; animation-delay: -0.9s;',
      },
      {
        id: 'near-trailing',
        className: 'flight-west bird-distant',
        style: 'top: 13%; animation-duration: 29s; animation-delay: -2s;',
        wingStyle: 'animation-duration: 1.9s; animation-delay: -1.2s;',
      },
      {
        id: 'far-leading',
        className: 'flight-east bird-middle',
        style: 'top: 32%; animation-duration: 30s; animation-delay: -18s;',
        wingStyle: 'animation-duration: 1.5s; animation-delay: -0.6s;',
      },
      {
        id: 'far-following',
        className: 'flight-east bird-distant',
        style: 'top: 27%; animation-duration: 33s; animation-delay: -16s;',
        wingStyle: 'animation-duration: 1.8s; animation-delay: -0.1s;',
      },
      {
        id: 'far-trailing',
        className: 'flight-east bird-small',
        style: 'top: 35%; animation-duration: 35s; animation-delay: -13s;',
        wingStyle: 'animation-duration: 2.1s; animation-delay: -1.4s;',
      },
    ],
  },

  onShow() {
    restoreAccess();
    this.setData({ unlocked: isUnlocked() });
    if (this.data.motionPaused) this.setData({ motionPaused: false });
  },

  onHide() {
    this.setData({ motionPaused: true });
  },

  onLoad() {
    const systemInfo = wx.getSystemInfoSync();
    const statusBarHeight = systemInfo.statusBarHeight || 20;
    const menuButton = wx.getMenuButtonBoundingClientRect();
    const navigationHeight = Math.max(
      44,
      (menuButton.top - statusBarHeight) * 2 + menuButton.height,
    );

    this.setData({
      navigationStyle: `padding-top: ${statusBarHeight}px; height: ${statusBarHeight + navigationHeight}px;`,
    });
  },

  onShareAppMessage() {
    return {
      title: '申氏族谱',
      path: '/pages/index/index',
    };
  },

  onShareTimeline() {
    return {
      title: '申氏族谱',
      query: '/pages/index/index',
    };
  },

  handleCover(event) {
    const { menuIdx } = event.currentTarget.dataset;
    const routes = {
      1: '/pages/index/menu-main/menu-main',
      2: '/pages/index/menu-left/menu-left',
      3: '/pages/index/menu-right/menu-right',
    };
    const url = routes[menuIdx];
    if (url) openPrivatePage(url);
  },

  lockFamilyData() {
    const cleared = lockAccess();
    wx.reLaunch({
      url: '/pages/index/index',
      success: () => {
        if (!cleared)
          wx.showToast({ title: '已锁定，缓存清理失败，请清理小程序缓存', icon: 'none' });
      },
    });
  },
});
