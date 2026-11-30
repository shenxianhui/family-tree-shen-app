import { identityPassword, normalizeIdentity } from './identity';
import {
  accessLocator,
  cancelIdentityDerivation,
  decodePayload,
  decryptEnvelope,
  deriveIdentityKey,
  encodeKey,
  parseKey,
} from './vault-crypto';

const vault = require('../assets/secure/family-vault');
const CACHE_KEY = 'family-vault-access-v1';
const HOME = '/pages/index/index';
const UNLOCK = '/pages/unlock/unlock';
const PRIVATE_ROUTES = [
  '/pages/index/menu-main/menu-main',
  '/pages/index/menu-left/menu-left',
  '/pages/index/menu-left/classify/classify',
  '/pages/index/menu-left/statistics/statistics',
  '/pages/index/menu-left/roots/roots',
  '/pages/index/menu-left/kinship/kinship',
  '/pages/index/menu-left/branches/branches',
  '/pages/index/menu-left/generation-poems/generation-poems',
  '/pages/index/menu-right/menu-right',
  '/pages/index/menu-right/content-det/content-det',
  '/pages/index/user-details/user-details',
];

let payload = null;
let restoreAttempted = false;
let sessionRevision = 0;
let unlockAttempt = 0;
const lockListeners = [];

function removeCachedAccess() {
  try {
    wx.removeStorageSync(CACHE_KEY);
    return true;
  } catch (error) {
    try {
      wx.setStorageSync(CACHE_KEY, { locked: true });
      return true;
    } catch (storageError) {
      return false;
    }
  }
}

function installSession(key) {
  const decrypted = decodePayload(vault.payload, key);
  if (
    !decrypted.ancestors ||
    !Array.isArray(decrypted.course) ||
    !Array.isArray(decrypted.images)
  ) {
    throw new Error('资料包格式无效。');
  }
  payload = decrypted;
  sessionRevision++;
}

export function isUnlocked() {
  return !!payload;
}

export function getSessionRevision() {
  return sessionRevision;
}

export function restoreAccess() {
  if (payload) return true;
  if (restoreAttempted) return false;
  restoreAttempted = true;
  try {
    const cached = wx.getStorageSync(CACHE_KEY);
    if (!cached) return false;
    if (cached.version !== vault.version || cached.keyId !== vault.keyId) {
      removeCachedAccess();
      return false;
    }
    installSession(parseKey(cached.key));
    return true;
  } catch (error) {
    removeCachedAccess();
    return false;
  }
}

export function unlockWithIdentity(name, year) {
  const identity = normalizeIdentity(name, year);
  if (!identity.name || !/^\d{4}$/.test(identity.year)) {
    return Promise.reject(new Error('请填写完整姓名和四位出生年份。'));
  }
  const attempt = ++unlockAttempt;
  return new Promise((resolve, reject) => {
    setTimeout(async () => {
      try {
        if (attempt !== unlockAttempt) throw new Error('解锁已取消。');
        const revision = sessionRevision;
        const identityKey = await deriveIdentityKey(
          identityPassword(identity.name, identity.year),
          vault.derivation,
        );
        if (attempt !== unlockAttempt || revision !== sessionRevision)
          throw new Error('解锁已取消。');
        const envelope = vault.access[accessLocator(identityKey)];
        if (!envelope) {
          reject(new Error('姓名或出生年份与族谱记载不符，请核对后重试。'));
          return;
        }
        let key;
        try {
          key = decryptEnvelope(envelope, identityKey, 'credential');
          installSession(key);
        } catch (error) {
          throw new Error('资料读取失败，请更新小程序后重试。');
        }
        restoreAttempted = true;
        let remembered = true;
        try {
          wx.setStorageSync(CACHE_KEY, {
            version: vault.version,
            keyId: vault.keyId,
            key: encodeKey(key),
          });
        } catch (error) {
          remembered = false;
        }
        resolve({ remembered });
      } catch (error) {
        reject(error);
      }
    }, 60);
  });
}

export function cancelUnlock() {
  unlockAttempt++;
  cancelIdentityDerivation();
}

export function onAccessLocked(callback) {
  lockListeners.push(callback);
}

export function lockAccess() {
  payload = null;
  restoreAttempted = true;
  sessionRevision++;
  cancelUnlock();
  const cacheCleared = removeCachedAccess();
  lockListeners.forEach(callback => callback());
  return cacheCleared;
}

export function getAncestorData() {
  if (!payload) throw new Error('请先验证身份。');
  return payload.ancestors;
}

export function getCourseData() {
  if (!payload) throw new Error('请先验证身份。');
  return payload.course;
}

export function prepareArticleImages(article) {
  if (!payload) throw new Error('请先验证身份。');
  function visit(value) {
    if (Array.isArray(value)) return value.map(visit);
    if (!value || typeof value !== 'object') return value;
    const result = {};
    Object.keys(value).forEach(key => {
      if (key === 'image' && /^private-image:\d+$/.test(value[key])) {
        const id = Number(value[key].split(':')[1]);
        const image = payload.images[id];
        if (!image || !/^\.(jpg|jpeg|png|webp)$/.test(image.extension)) return;
        const type = image.extension === '.jpg' ? 'jpeg' : image.extension.slice(1);
        result[key] = 'data:image/' + type + ';base64,' + image.content;
      } else {
        result[key] = visit(value[key]);
      }
    });
    return result;
  }
  return visit(article);
}

export function privateDestination(route) {
  let pathname;
  try {
    pathname = decodeURIComponent(String(route || '')).split('?')[0];
  } catch (error) {
    pathname = '';
  }
  if (pathname === '/pages/index/user-details/user-details')
    return '/pages/index/menu-left/menu-left';
  if (pathname === '/pages/index/menu-right/content-det/content-det')
    return '/pages/index/menu-right/menu-right';
  return PRIVATE_ROUTES.includes(pathname) ? pathname : '/pages/index/menu-main/menu-main';
}

export function openPrivatePage(url) {
  if (restoreAccess()) {
    wx.navigateTo({ url });
  } else {
    wx.navigateTo({ url: UNLOCK + '?redirect=' + encodeURIComponent(privateDestination(url)) });
  }
}

export function privatePage(definition) {
  const guarded = { ...definition };
  // 固定公开分享封面，避免将当前已解锁页面截成分享卡片。
  if (definition.onShareAppMessage) {
    guarded.onShareAppMessage = function (...args) {
      return { ...definition.onShareAppMessage.apply(this, args), imageUrl: '/assets/img/bg.jpg' };
    };
  }
  if (definition.onShareTimeline) {
    guarded.onShareTimeline = function (...args) {
      return { ...definition.onShareTimeline.apply(this, args), imageUrl: '/assets/img/bg.jpg' };
    };
  }
  ['onLoad', 'onShow', 'onReady'].forEach(lifecycle => {
    const original = definition[lifecycle];
    guarded[lifecycle] = function (...args) {
      if (!restoreAccess()) {
        if (!this._privacyRedirected) {
          this._privacyRedirected = true;
          wx.redirectTo({
            url: UNLOCK + '?redirect=' + encodeURIComponent(privateDestination('/' + this.route)),
            fail: () => wx.reLaunch({ url: HOME }),
          });
        }
        return;
      }
      if (original) return original.apply(this, args);
    };
  });
  Page(guarded);
}
