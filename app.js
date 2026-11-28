import { restoreAccess } from './utils/privacy';

App({
  onLaunch() {
    restoreAccess();
  },
  globalData: {
    userInfo: null,
  },
});
