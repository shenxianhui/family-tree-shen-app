# 加密依赖

使用 CryptoJS 4.2.0（MIT）。许可证保存在 `LICENSE-crypto-js.txt`。

- 源文件：https://cdn.jsdelivr.net/npm/crypto-js@4.2.0/crypto-js.js
- 微信端副本：本目录的 `crypto-js.js` 以及 `../../workers/crypto-js.js`。
- 适配：移除 Node 原生 `require('crypto')` 探测，避免微信编译时尝试解析不存在的原生模块；算法实现未修改。随机主密钥和 IV 均在离线加密脚本中由 Node 原生 `crypto` 生成。
- 主线程用于 AES-CBC 解密、HMAC 验证；Worker 用于 PBKDF2，避免首次核对期间阻塞界面。
