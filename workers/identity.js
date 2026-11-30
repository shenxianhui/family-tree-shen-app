const CryptoJS = require('./crypto-js.js');

worker.onMessage(message => {
  try {
    const key = CryptoJS.PBKDF2(message.password, CryptoJS.enc.Base64.parse(message.salt), {
      keySize: 8,
      iterations: message.iterations,
      hasher: CryptoJS.algo.SHA256,
    });
    worker.postMessage({ key: key.toString(CryptoJS.enc.Base64) });
  } catch (error) {
    worker.postMessage({ error: true });
  }
});

worker.postMessage({ ready: true });
