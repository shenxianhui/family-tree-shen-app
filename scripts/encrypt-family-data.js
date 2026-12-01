const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');

const projectRoot = path.resolve(__dirname, '..');
const keyFile = path.join(projectRoot, '.local-secrets', 'family-vault.json');
const outputFile = path.join(projectRoot, 'assets', 'secure', 'family-vault.js');
const ITERATIONS = 120000;
const REVIEW_IDENTITY = JSON.stringify(['测试人员', '8888']);

function readSource(filename) {
  const source = fs.readFileSync(path.join(projectRoot, filename), 'utf8');
  const context = { module: { exports: {} } };
  vm.runInNewContext(source.replace(/^export default\s*/, 'module.exports = '), context);
  return context.module.exports;
}

function hmac(key, value) {
  return crypto.createHmac('sha256', key).update(value).digest();
}

function encrypt(plaintext, secret, purpose) {
  const encryptionKey = hmac(secret, 'family-vault/encryption/v1');
  const authenticationKey = hmac(secret, 'family-vault/authentication/v1');
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', encryptionKey, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const envelope = { iv: iv.toString('base64'), ciphertext: ciphertext.toString('base64') };
  envelope.mac = hmac(
    authenticationKey,
    JSON.stringify(['family-vault', 1, purpose, envelope.iv, envelope.ciphertext]),
  ).toString('hex');
  return envelope;
}

function readOrCreateSecret() {
  if (fs.existsSync(keyFile)) {
    const secret = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
    if (
      secret.version !== 1 ||
      Buffer.from(secret.key || '', 'base64').length !== 32 ||
      Buffer.from(secret.salt || '', 'base64').length !== 32
    ) {
      throw new Error('本地加密密钥文件无效，请恢复备份。');
    }
    return secret;
  }
  const secret = {
    version: 1,
    key: crypto.randomBytes(32).toString('base64'),
    salt: crypto.randomBytes(32).toString('base64'),
  };
  fs.mkdirSync(path.dirname(keyFile), { recursive: true });
  fs.writeFileSync(keyFile, JSON.stringify(secret, null, 2) + '\n', { mode: 0o600 });
  return secret;
}

function collectIdentities(root) {
  const identities = new Set();
  const currentYear = new Date().getFullYear();
  function visit(person) {
    // 仅使用本人姓名之后、配偶及死亡记述之前的年份，避免把配偶生日作为验证依据。
    const ownInfo = String(person.info || '').split(/配|适|卒|殁|逝|牺牲/)[0];
    const nameIndex = ownInfo.indexOf(person.name);
    const birthInfo = nameIndex < 0 ? '' : ownInfo.slice(nameIndex + person.name.length);
    const match =
      birthInfo.match(/^[\s，,：:（(]*((?:1\d{3}|20\d{2}))(?:\d{4}|\d{2})?(?=$|[^\d])/) ||
      birthInfo.match(
        /(?:出生于?|生于|生年)[\s：:]*((?:1\d{3}|20\d{2}))(?:\d{4}|\d{2})?(?=$|[^\d])/,
      );
    if (person.name && person.name !== '名讳' && match && Number(match[1]) <= currentYear) {
      const name = ('申' + person.name).replace(/[\s\u3000]+/g, '');
      identities.add(JSON.stringify([name, match[1]]));
    }
    (person.children || []).forEach(visit);
  }
  visit(root);
  return [...identities];
}

function protectImages(course) {
  const images = [];
  const seen = new Map();
  const imageRoot = path.join(projectRoot, 'assets', 'img') + path.sep;
  function visit(value) {
    if (!value || typeof value !== 'object') return;
    if (typeof value.image === 'string') {
      const filename = path.resolve(projectRoot, 'pages/index/menu-right/content-det', value.image);
      if (!filename.startsWith(imageRoot)) throw new Error('文史图片路径超出资源目录。');
      if (!seen.has(filename)) {
        const id = images.length;
        images.push({
          id,
          extension: path.extname(filename).toLowerCase(),
          content: fs.readFileSync(filename).toString('base64'),
        });
        seen.set(filename, id);
      }
      value.image = 'private-image:' + seen.get(filename);
    }
    Object.values(value).forEach(child => {
      if (child && typeof child === 'object') visit(child);
    });
  }
  visit(course);
  return { images, filenames: [...seen.keys()] };
}

function excludeSourceFiles(imageFiles) {
  const filename = path.join(projectRoot, 'project.config.json');
  const config = JSON.parse(fs.readFileSync(filename, 'utf8'));
  if (!config.packOptions) config.packOptions = {};
  if (!config.packOptions.ignore) config.packOptions.ignore = [];
  const exclusions = [
    ...['assets/data', '.local-secrets', 'scripts'].map(value => ({ type: 'folder', value })),
    ...imageFiles.map(image => ({
      type: 'file',
      value: path.relative(projectRoot, image).split(path.sep).join('/'),
    })),
  ];
  exclusions.forEach(entry => {
    if (
      !config.packOptions.ignore.some(
        item => item.type === entry.type && item.value === entry.value,
      )
    ) {
      config.packOptions.ignore.push(entry);
    }
  });
  fs.writeFileSync(filename, JSON.stringify(config, null, 2) + '\n', 'utf8');
}

async function main() {
  const ancestors = readSource('assets/data/ancestors-tree.js');
  const course = readSource('assets/data/course.js');
  const { images, filenames } = protectImages(course);
  const identities = collectIdentities(ancestors);
  if (!identities.length) throw new Error('族谱中未找到可验证的姓名与出生年份。');
  // 审核账号使用同样的密钥封装解锁资料，不写入族谱成员数据。
  identities.push(REVIEW_IDENTITY);
  const secret = readOrCreateSecret();
  excludeSourceFiles(filenames);
  const key = Buffer.from(secret.key, 'base64');
  const salt = Buffer.from(secret.salt, 'base64');
  const access = {};

  // 使用 Node 原生 PBKDF2 生成族人及审核账号的密钥封装，发布包不保存姓名、年份或主密钥。
  for (let start = 0; start < identities.length; start += 8) {
    await Promise.all(
      identities.slice(start, start + 8).map(
        password =>
          new Promise((resolve, reject) => {
            crypto.pbkdf2(password, salt, ITERATIONS, 32, 'sha256', (error, derivedKey) => {
              if (error) return reject(error);
              const locator = hmac(derivedKey, 'family-vault/access/v1').toString('hex');
              access[locator] = encrypt(key, derivedKey, 'credential');
              resolve();
            });
          }),
      ),
    );
  }

  const vault = {
    version: 1,
    keyId: crypto.createHash('sha256').update(key).digest('hex'),
    derivation: { salt: secret.salt, iterations: ITERATIONS },
    access,
    payload: encrypt(Buffer.from(JSON.stringify({ ancestors, course, images })), key, 'payload'),
  };
  fs.mkdirSync(path.dirname(outputFile), { recursive: true });
  const temporary = outputFile + '.tmp';
  fs.writeFileSync(temporary, 'module.exports = ' + JSON.stringify(vault) + ';\n', 'utf8');
  fs.renameSync(temporary, outputFile);
  console.log(
    '已生成加密资料包，可验证身份组合：' +
      identities.length +
      '，文史图片：' +
      images.length +
      '。',
  );
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
