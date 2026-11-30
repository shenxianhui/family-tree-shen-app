const CryptoJS = require('./vendor/crypto-js');
const WORKER_START_TIMEOUT = 3000;
const WORKER_COMPUTE_TIMEOUT = 60000;
const DERIVATION_TIMEOUT = 120000;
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
    const pending = { worker: null, timer: null, timeout: null, fallback: false, cancel: null };
    activeDerivation = pending;
    const stopWorker = () => {
      const worker = pending.worker;
      pending.worker = null;
      if (worker) {
        try {
          worker.terminate();
        } catch (error) {
          // Worker 已退出时，仍需完成清理并允许再次核对。
        }
      }
    };
    const finish = (error, key) => {
      if (activeDerivation !== pending) return;
      activeDerivation = null;
      clearTimeout(pending.timer);
      clearTimeout(pending.timeout);
      stopWorker();
      if (error) reject(error);
      else resolve(key);
    };
    pending.cancel = () => finish(new Error('身份核对已取消。'));

    let salt;
    try {
      salt = parseKey(derivation.salt);
      if (!Number.isInteger(derivation.iterations) || derivation.iterations < 1) {
        throw new Error('Invalid iterations');
      }
    } catch (error) {
      finish(new Error('资料包的身份验证配置无效，请更新小程序后重试。'));
      return;
    }

    const startFallback = () => {
      if (activeDerivation !== pending || pending.fallback) return;
      pending.fallback = true;
      clearTimeout(pending.timer);
      stopWorker();
      try {
        // 32 字节密钥只需一个 SHA-256 块，按时间片执行同样的 PBKDF2 迭代。
        const hasher = CryptoJS.algo.HMAC.create(CryptoJS.algo.SHA256, password);
        let intermediate = hasher.update(salt).finalize(CryptoJS.lib.WordArray.create([1]));
        hasher.reset();
        const key = intermediate.clone();
        let iteration = 1;
        const computeSlice = () => {
          if (activeDerivation !== pending) return;
          try {
            const started = Date.now();
            while (iteration < derivation.iterations) {
              intermediate = hasher.finalize(intermediate);
              hasher.reset();
              for (let index = 0; index < key.words.length; index++) {
                key.words[index] ^= intermediate.words[index];
              }
              iteration++;
              if (iteration % 16 === 0 && Date.now() - started >= 12) break;
            }
            if (iteration === derivation.iterations) finish(null, key);
            else pending.timer = setTimeout(computeSlice, 0);
          } catch (error) {
            finish(new Error('身份核对失败，请稍后重试。'));
          }
        };
        pending.timer = setTimeout(computeSlice, 0);
      } catch (error) {
        finish(new Error('身份核对失败，请稍后重试。'));
      }
    };

    pending.timeout = setTimeout(
      () => finish(new Error('身份核对超时，请重试。')),
      DERIVATION_TIMEOUT,
    );
    try {
      const worker = wx.createWorker('workers/identity.js');
      pending.worker = worker;
      pending.timer = setTimeout(startFallback, WORKER_START_TIMEOUT);
      worker.onMessage(message => {
        if (activeDerivation !== pending || pending.worker !== worker) return;
        if (message && message.ready) {
          clearTimeout(pending.timer);
          pending.timer = setTimeout(startFallback, WORKER_COMPUTE_TIMEOUT);
          try {
            worker.postMessage({
              password,
              salt: derivation.salt,
              iterations: derivation.iterations,
            });
          } catch (error) {
            startFallback();
          }
          return;
        }
        try {
          if (!message || message.error) throw new Error('Worker failed');
          finish(null, parseKey(message.key));
        } catch (error) {
          startFallback();
        }
      });
      if (typeof worker.onError === 'function') {
        worker.onError(startFallback);
      }
      if (typeof worker.onProcessKilled === 'function') {
        worker.onProcessKilled(startFallback);
      }
    } catch (error) {
      startFallback();
    }
  });
}

export function cancelIdentityDerivation() {
  if (!activeDerivation) return;
  activeDerivation.cancel();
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
