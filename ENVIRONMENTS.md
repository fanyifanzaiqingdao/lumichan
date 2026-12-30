# 正式与测试环境

## 分支基线

- `main`：正式版，用户确认基线为 2026-08-16 的 `26ac3dc`。本次不修改该分支。
- `dev`：当前首页升级、CMS、咨询表单及移动端改动，先在测试环境验收。
- 分支隔离不等于服务器已经部署了两套网站。本次未更新宝塔站点，也未推送远程分支。

## 本地开发与构建

当前工作目录保留在 `dev`，`npm run dev` 为本地开发。

```sh
npm run build:dev
npm run preview:dev
```

测试构建使用 Vite `staging` 模式，输出 `dist-dev/`，不会覆盖 `dist/`。
测试包的 HTML 和 React 页面均设置 `noindex,nofollow`；robots.txt 允许爬虫读取页面上的 noindex，并移除 sitemap.xml。正式构建若部署在 test 等非正式域名，HTML 和 React 也会设置 noindex。
`preview:dev` 只预览静态前端，不执行 PHP；完整接口测试使用单独的 PHP 服务或宝塔测试站点。

`npm run build` 始终打包当前分支，不会自动打包 `main`。
正式发版必须从已批准的 `main` 干净检出目录执行，不得把 `dev` 的 `dist/` 当作旧正式版上传。
构建时不打包服务器密钥、上传内容或首页实时配置。

## 宝塔部署隔离

| 项目 | 正式环境 | 测试环境 |
| --- | --- | --- |
| 分支 | main | dev |
| 域名 | 现有正式域名，保持不变 | 单独测试域名，由负责人确认 |
| 网站目录 | 现有正式目录，保持不变 | 新建独立目录，不覆盖正式目录 |
| 数据库 | 现有正式数据库 | 新建 lumichan_test，独立用户，仅授权此库 |
| API | 正式网站同源 /api | 测试网站同源 /api |
| 配置及上传 | 正式 api/config.php、uploads、homepage.live.json | 各自独立，不能软链接到正式文件 |
| 邮件及支付 | 现有正式设置 | 默认关闭，联调仅用测试收件人及沙箱支付 |

1. 新建测试站点和 PHP 运行环境，配置与正式站点相同的 SPA 路由回退规则。
2. 上传 `dist-dev/` 内的文件到测试站点根目录。
3. 创建测试数据库及独立用户，导入测试包中的 `api/schema.sql`，不导入真实咨询个人信息。
4. 将测试站点的 `api/config.test.example.php` 复制为 `api/config.php`，保留同目录的 `config.example.php`；填写测试数据库密码、独立管理员密码及随机 rate_limit_secret。
5. 邮件默认关闭。需要测通知时填写测试邮箱配置并启用 send_mail；关闭邮件时不代表邮件验收通过。
6. 不复用正式支付链接、支付密钥、AI 密钥或通知重试任务；测试任务只能指向测试站点。
7. 在 Nginx 对测试站点添加访问限制（如 Basic Auth）和 `X-Robots-Tag: noindex, nofollow` 响应头。noindex 不是访问控制。
8. 用明确标记的测试数据验收。通过后审查合并 `dev` 到 `main`，备份正式站点及数据库，再发布并执行烟测。

## 切换注意事项

当前本机的 `public/api/config.php` 是被忽略的运行配置，不随 Git 分支切换。
切分支不会自动切换数据库；不在这个目录同时运行两套连接不同数据库的 PHP 服务。
需要同时运行两个版本时使用独立检出目录，并分别配置端口、数据库与密钥。

## 品牌 SEO 与测试站收录

首页原始 HTML 包含 Lumichan 的 WebSite / Organization JSON-LD，默认正式包的官网统一指向 https://www.lumichantravel.com/。首页标题及分享信息统一品牌名称。
默认正式包只允许 www.lumichantravel.com 的公开页面索引；其他域名（含 test）、本地和 staging 构建均设置 noindex,nofollow。后台和客服管理路由始终 noindex。

测试站宝塔 Nginx 的 server 块建议增加以下响应头，使未运行 JavaScript 的爬虫也能读取：

```nginx
add_header X-Robots-Tag "noindex, nofollow" always;
```

只添加到测试站，不能添加到正式站。若测试站当前 robots.txt 为 Disallow: /，请上传最新测试包的 robots.txt，允许爬虫读取 noindex；noindex 不会即时删除已有索引。生产模式误传测试站时的域名判断是 JavaScript 兜底，不能替代此服务端响应头。

## 双语发布补充

中英文网址、双语文案后台与 SEO 入口见 `docs/I18N.md`。构建包含 `zh/` 与各页面静态 HTML 入口，部署时需要一并上传。保留服务器 `api/data/translations.live.json`，它不会进入构建包。无需导入新的 SQL。

## 切换至 www.lumichantravel.com

默认运行 `npm run build` 生成新域名的 `dist/`，`npm run build:travel` 使用相同目标输出到 `dist-travel/`。旧域名回退包用 `npm run build:legacy` 生成到 `dist-legacy/`。跳转配置放在站点根目录和 Nginx 自动加载目录之外，只有显式执行 `enable` 才会生效。

1. 确认根域名和 www 都已从公网解析到正式服务器。在宝塔同一正式站点绑定两个新域名，保留两个旧域名，安装覆盖全部四个名称的有效证书并检查续期。
2. 备份正式站配置和当前发布版本。在服务器先用 `sh deployment/domain-redirect.sh hosts` 确认四个域名 HTTPS 都能返回官网。未通过时继续使用旧域名发布包。从审核过的正式版本运行 `npm run build:travel`，核对 `dist-travel/` 的 HTML、静态资源、robots.txt 和 sitemap.xml。按现有正式流程发布，保留运行配置、上传和旧静态资源。测试站不切换。
3. 旧站客服邮件的 `/traveler?chat=1` 仍访问原来源的浏览器会话。切换时检查新会话的邮件回访地址。修改 `support_public_url` 会改变客服队列的 site_key，先处理旧提醒并验证队列隔离，保留原联系邮箱。
4. 将 `deployment/` 中的跳转配置和脚本放到正式服务器上的同一个持久私有目录。可在项目根目录运行以下独立测试，使用临时 Unix 套接字。

   ```sh
   NGINX_BIN=/www/server/nginx/sbin/nginx LUA_PATH='/www/server/nginx/lib/lua/?.lua;;' sh tests/nginx-domain-redirect.sh
   ```

5. 执行 `sh deployment/domain-redirect.sh check` 核对公网 DNS、HTTPS 和规范地址。核验通过后执行 `sh deployment/domain-redirect.sh enable`。执行 `sh deployment/domain-redirect.sh verify`，检查新旧域名的首页、多语言内页、带参数的旧链接和后台，确认旧站公开页面返回 301，新站 HTTPS 页面无循环。保持脚本及规则所在目录不变。
6. 需要回退时从同一目录执行 `sh deployment/domain-redirect.sh disable`，恢复原版页面和 SEO。浏览器可能已缓存 301，回退后仍要保持新域名的 HTTPS 访问。

验证通过后，在 Google Search Console 的新站资源中提交 `https://www.lumichantravel.com/sitemap.xml`，对首页执行网址检查并请求编入索引。核对搜索结果出现的旧域名，`lumichan.com` 和 `lumichan.com.cn` 分别托管，当前的跳转不涉及 `lumichan.com`。
