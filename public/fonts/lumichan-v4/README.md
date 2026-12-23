# Lumichan 4.0 字体交付

这一版替换了此前交接包中**损坏的 `Newsreader.ttf`**。请程序员不要再使用旧文件；旧文件的 `post` 表截断，浏览器可能回退到 Georgia，造成标题字形与行宽变化。

## 安装

1. 将本目录中的 `fonts/` 和 `lumichan-fonts.css` 一起复制到现有 React 项目的 `public/fonts/lumichan-v4/`。
2. 在全站入口加载 `/fonts/lumichan-v4/lumichan-fonts.css`，并移除旧字体的重复 `@font-face`，避免同名字体互相覆盖。
3. 拉丁文字标题使用 **Lumichan Newsreader**，普通、斜体分别有有效 WOFF2；导航、按钮、正文使用 **Lumichan DM Sans**。简体中文、繁体中文、日文、韩文使用各自地区的 Noto Sans／Serif。CSS 已按页面 `lang` 属性切换。
4. 字体文件只决定字形。**字号、行高、字距、区块宽度仍应按 4.0 样稿 CSS 和 1440 px 长图复现**，不能只替换字体文件。首页首屏 `h1` 的样稿值为 `86px / 0.95`、字重 400、字距 `-0.045em`；About 首屏 `h1` 为 `105px / 0.9`。手机端按设计比例单独适配。

## 覆盖范围与验证

字体来自 Google Fonts 官方开源仓库。拉丁字体保留原文件全部可编码字符；中日韩字体保留网站当前九种语言文案实际使用的字符，同时保留基本汉字区、平假名／片假名、韩文音节和常用标点。额外的符号字体覆盖页面中的箭头、勾号和星形标记。`coverage.json` 列出每个 WOFF2 的字符数和大小。所有文件均重新解析验证过；九种语言现有文案中的字符由对应字体与回退字体完整覆盖。未来 CMS 若加入基本汉字区以外的罕见字，应在发布前检查或补充字体。

原字体及许可来源：

- Newsreader：`https://github.com/google/fonts/tree/main/ofl/newsreader`
- DM Sans：`https://github.com/google/fonts/tree/main/ofl/dmsans`
- Noto Sans SC／TC／JP／KR：`https://github.com/google/fonts/tree/main/ofl/notosanssc` 等对应目录
- Noto Serif SC／TC／JP／KR：`https://github.com/google/fonts/tree/main/ofl/notoserifsc` 等对应目录
- Noto Sans Symbols 2：`https://github.com/google/fonts/tree/main/ofl/notosanssymbols2`

各字体的 SIL Open Font License 文本放在 `licenses/`。本包只用于字体交接，不改动现有网站源码或服务器。

## 本项目接入记录（2026-11-26）

- `index.html` 加载本目录 CSS；`--font-serif` / `--font-sans` 统一引用交付包的 display / body 字体栈。旧的页面级字体声明已移除，字体二进制与交付包一致。
- `src/editorial-typography.css` 记录样稿实际生效的桌面字号、行高、字距，以及手机端和中日韩文字的适配。首页旧的通配字距清零规则已移除，使标题内的普通文字与斜体继承一致的字距。
- Newsreader 分别加载正体、斜体；Noto Serif 的 CSS 字重范围按文件实际的 200–900 声明。
- 符号字体优先于跨语言的中文回退。新增的 SC Fallback 字体别名仅用于 CJK 字符，并复用同一 WOFF2 文件，避免仅因勾号、箭头探测并下载大型中文字库。主语言字体仍保留完整字符范围。
- 语言包加载中就设置正确的 HTML `lang`。英语、法语、德语、意大利语、西班牙语页面使用拉丁字体和符号字体；中、繁、日、韩页面加载各自地区字体。
- 发布必须包含整个 `public/fonts/lumichan-v4/` 对应的构建目录；仅更新 JS/CSS 会缺少字体资源。
