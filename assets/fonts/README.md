# 族谱标题字体

`home-entry.ttf` 是 Ma Shan Zheng（马善政毛笔楷书）的字体子集，包含首页「申脉承源」、主页入口、族人菜单、寻根工具、身份验证页面和文史篇目标题所需的字符。

字体通过 Google Fonts 的 `text` 参数取得，内嵌于 `../css/home-entry-font.wxss`，供主页的「族人」「族谱」「文史」入口及内部标题使用，无需在运行时联网加载。

- 字体项目：https://github.com/google/fonts/tree/main/ofl/mashanzheng
- 字体授权：SIL Open Font License 1.1，完整条款见 `OFL-MaShanZheng.txt`。
- 更新入口或内部标题用字时，需要同步更新字体子集及内嵌的 Base64 内容。
