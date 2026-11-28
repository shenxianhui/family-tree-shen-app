const CryptoJS = require('./vendor/crypto-js');
let activeDerivation = null;

function hmac(secret, value) {
  return CryptoJS.HmacSHA256(value, secret);
}

function equalMac(left, right) {
  if (typeof right !== 'string' || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

export function deriveIdentityKey(password, derivation) {
  cancelIdentityDerivation();
  return new Promise((resolve, reject) => {
    let worker;
    let timeout;
    try {
      worker = wx.createWorker('workers/identity.js');
      const finish = (error, value) => {
        if (!activeDerivation || activeDerivation.worker !== worker) return;
        activeDerivation = null;
        clearTimeout(timeout);
        worker.terminate();
        if (error) reject(error);
        else {
          try {
            resolve(parseKey(value));
          } catch (parseError) {
            reject(parseError);
          }
        }
      };
      activeDerivation = { worker, reject, clear: () => clearTimeout(timeout) };
      worker.onMessage(message => {
        if (message.error) finish(new Error('身份核对失败。'));
        else finish(null, message.key);
      });
      if (typeof worker.onError === 'function') {
        worker.onError(() => finish(new Error('身份核对失败，请重新打开后再试。')));
      }
      if (typeof worker.onProcessKilled === 'function') {
        worker.onProcessKilled(() => finish(new Error('身份核对已中断，请重试。')));
      }
      timeout = setTimeout(() => finish(new Error('身份核对超时，请重试。')), 60000);
      worker.postMessage({ password, salt: derivation.salt, iterations: derivation.iterations });
    } catch (error) {
      if (worker) worker.terminate();
      clearTimeout(timeout);
      activeDerivation = null;
      reject(new Error('无法启动身份核对，请升级微信后重试。'));
    }
  });
}

export function cancelIdentityDerivation() {
  if (!activeDerivation) return;
  const pending = activeDerivation;
  activeDerivation = null;
  pending.clear();
  pending.worker.terminate();
  pending.reject(new Error('身份核对已取消。'));
}

export function accessLocator(key) {
  return hmac(key, 'family-vault/access/v1').toString();
}

export function parseKey(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/]{43}=$/.test(value)) {
    throw new Error('无效的解锁凭证。');
  }
  return CryptoJS.enc.Base64.parse(value);
}

export function encodeKey(key) {
  return key.toString(CryptoJS.enc.Base64);
}

export function decryptEnvelope(envelope, secret, purpose) {
  const encryptionKey = hmac(secret, 'family-vault/encryption/v1');
  const authenticationKey = hmac(secret, 'family-vault/authentication/v1');
  const expectedMac = hmac(
    authenticationKey,
    JSON.stringify(['family-vault', 1, purpose, envelope.iv, envelope.ciphertext]),
  ).toString();
  if (!equalMac(expectedMac, envelope.mac)) throw new Error('解锁凭证无效或资料已损坏。');
  return CryptoJS.AES.decrypt(
    { ciphertext: CryptoJS.enc.Base64.parse(envelope.ciphertext) },
    encryptionKey,
    {
      iv: CryptoJS.enc.Base64.parse(envelope.iv),
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    },
  );
}

export function decodePayload(envelope, secret) {
  return JSON.parse(decryptEnvelope(envelope, secret, 'payload').toString(CryptoJS.enc.Utf8));
}
