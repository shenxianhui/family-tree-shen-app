const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const source = path.join(projectRoot, 'node_modules', '@vant', 'weapp', 'dist');
const destination = path.join(projectRoot, 'miniprogram_npm', '@vant', 'weapp');

if (!fs.existsSync(path.join(source, 'loading', 'index.json'))) {
  throw new Error('缺少 @vant/weapp 依赖，请先在项目根目录执行 npm install。');
}

// Vant 已提供可直接使用的小程序组件，只同步发布文件，不执行项目编译。
function copyDirectory(from, to) {
  fs.mkdirSync(to, { recursive: true });
  fs.readdirSync(from, { withFileTypes: true }).forEach(entry => {
    const sourcePath = path.join(from, entry.name);
    const destinationPath = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copyDirectory(sourcePath, destinationPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(sourcePath, destinationPath);
    }
  });
}

copyDirectory(source, destination);
console.log('Vant 组件已同步到 miniprogram_npm/@vant/weapp。');
