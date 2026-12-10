# 匿名开源与公网部署指南（保护个人网络隐私）

如果你希望把这个项目**开源并长期公开给所有人免费使用**，同时**最大程度保护自己的真实身份与网络隐私**，下面是一份按步骤整理的实操方案与现实风险说明。

---

## 一、为什么当前架构天然适合保护隐私？

本项目特意设计为**「纯静态网页 + GitHub Actions 定时更新」**，而不是传统的“买一台云服务器 + 写后端 + 建数据库”：

| 维度 | 传统自建服务器方案 | 本项目静态开源方案 |
| --- | --- | --- |
| 是否需要购买服务器 | 需要（国内云商强实名认证） | **不需要（0 成本）** |
| 是否需要 ICP 备案 | 使用国内服务器/域名必须实名备案 | **使用海外免费 Pages 无需备案** |
| 是否暴露个人/家庭 IP | 容易在日志或自跑爬虫时泄露 | **网页由平台托管，爬虫跑在 GitHub 云端** |
| 是否收集用户数据 | 后端日志、数据库易产生合规风险 | **零后端、零 Cookie、零统计脚本，收藏仅存用户本机** |

---

## 二、开源前必做：账号与 Git 身份隔离（最容易翻车的环节）

很多人自以为匿名了，结果因为**复用旧账号**或 **Git 全局邮箱**瞬间暴露真实身份。请逐项核对：

### 1. 注册完全独立的开源专用账号
- **不要使用**带有你真实姓名、常用网名、微信号、QQ 号或历史项目的 GitHub 主账号。
- 为此项目单独起一个全新的化名（例如 `gongkao-open` 这类中性组织名或无关联昵称）。
- 使用一个**专门为该账号新注册的邮箱**（不要用实名邮箱、公司/学校邮箱、QQ 邮箱）。

### 2. 开启 GitHub 邮箱隐私保护
登录新 GitHub 账号 → **Settings → Emails**：
- 勾选 **Keep my email addresses private**（隐藏真实邮箱）。
- 勾选 **Block command line pushes that expose my email**（阻止泄露真实邮箱的 push）。
- 记下 GitHub 给你的 noreply 邮箱，格式类似：`12345678+你的化名@users.noreply.github.com`。

### 3. 为本仓库单独设置 Git 作者信息（千万不要跳过！）
进入项目文件夹后，执行本地局部配置（不要覆盖全局，也不要沿用全局）：
```bash
git init
git config user.name "你的化名"
git config user.email "12345678+你的化名@users.noreply.github.com"
```
每次提交前可确认：
```bash
git config user.name
git config user.email
```
**注意**：定时爬虫的 GitHub Action（`.github/workflows/daily-update.yml`）已固定使用 `github-actions[bot]` 身份提交，不会写入你的任何个人信息。

### 4. 修改占位符并检查敏感痕迹
1. 将 `assets/config.js` 和 `scripts/crawl.mjs` 中的 `YOUR_ANON_NAME` 替换为你新建的匿名账号名。
2. 不要把包含本机用户名（如 `C:\Users\你的名字`）的日志、截图或配置文件提交到仓库。
3. 推送前运行 `npm run validate`，它会做基础的数据校验与邮箱扫描。
4. 如需使用代理访问 GitHub，注意不要把代理地址、Token 写进任何仓库文件。

---

## 三、部署上线：如何让所有人都能访问？

### 方案 A：GitHub Pages + Cloudflare Pages 双入口（推荐，0 成本、0 实名）

1. **开启 GitHub Pages**：
   - 把代码推到 GitHub 仓库的 `main` 分支。
   - 打开仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
   - 推送后 `.github/workflows/deploy-pages.yml` 会自动发布，访问地址为：
     `https://<你的化名>.github.io/gongkao-calendar/`
   - 到仓库 **Settings → Secrets and variables → Actions → Variables**，新建一个变量 `SITE_URL` 填上面的网址，这样每天生成的 `feed.xml` 链接就会自动指向你的站点。

2. **同时接入 Cloudflare Pages（改善国内访问速度 + 备用镜像）**：
   - 用独立邮箱注册 Cloudflare（免费套餐无需绑定信用卡，也无需国内实名）。
   - 在 **Workers & Pages → Create → Pages → Connect to Git** 中关联你的 GitHub 仓库。
   - 构建命令留空（纯静态），输出目录填 `.`（或根目录）。
   - 部署完成后会获得一个免费的 `https://<项目名>.pages.dev/` 地址，以后只要 GitHub 自动更新了数据，Cloudflare Pages 会在几十秒内自动同步！

> 💡 **为什么建议双入口？**  
> 在中国大陆不同地区的宽带/移动网络下，`*.github.io` 和 `*.pages.dev` 偶尔会有其中之一加载偏慢，同时提供两个免费静态入口，用户打不开 A 就换 B，不需要花一分钱。

### 方案 B：想绑自己的域名怎么办？
- **不要在国内买服务器或做个人 ICP 备案**：个人备案需要提交身份证、手机号和人脸核验，既对平台和监管完全实名，也会增加维护成本。
- 如果确实想用自定义域名：选择**默认免费提供 WHOIS 隐私保护**的海外域名注册商（如 Cloudflare Registrar、Porkbun 等），将域名解析直接指向 Cloudflare Pages。注意：海外未备案域名无法使用中国大陆境内的 CDN 节点，但可通过 Cloudflare 全球节点稳定访问。

### 方案 C：允许任何人一键自部署（去中心化）
由于是纯开源静态项目，任何人都可以 Fork 本仓库并在 1 分钟内开启自己的 Pages，或者在手机/电脑本地下载后打开使用。即便单个入口受阻，项目依然能活下去。

---

## 四、每日自动更新的现实情况与应对

### 1. 开启定时爬虫权限
在 GitHub 仓库中打开 **Settings → Actions → General → Workflow permissions**，勾选 **Read and write permissions**，这样每日定时任务才能自动把抓取结果 commit 回仓库。

### 2. 关于国内部分 `.gov.cn` 网站屏蔽海外 IP
GitHub Actions 的服务器位于海外，而中国部分省市人事考试网加了防火墙（WAF）或仅允许国内 IP 访问，因此在 `data/crawl_report.json` 中看到部分站点返回超时或 403/405 是正常现象。

**推荐的务实做法（自动化 + 众包双轨）：**
- **能稳定抓取的官网**：留在 `data/sources.json` 里每天由 GitHub Actions 自动同步到「最新公告」。
- **重要大型考试（国考、省考、联考、央国企校招）**：通过社区提交 Issue / PR 维护到 `data/exams.json`，人工核对后标记 `verified: true`，精准度远高于任何爬虫。
- **不建议用自己的家庭电脑长期挂爬虫**：一来容易暴露你的家庭 IP，二来高频访问政府网站存在不必要的风险。

---

## 五、合规与自我保护底线（非常重要）

技术匿名之外，**把事情本身做得合法、克制、坦荡**才是最根本的保护：

1. **绝不冒充官方**：页面顶部与详情页始终保留“非官方开源公益项目，一切以官方原始公告为准”的提示。
2. **只做信息索引，不全文转载**：只保存标题、关键时间节点和原始官方链接，点击直达官网，不搬运公告正文、不二次中转报名表单。
3. **绝不触碰金钱与隐私**：不代报名、不收任何费用、不放引流二维码或培训广告、不收集考生任何个人信息。
4. **礼貌爬虫**：严格遵守 `robots.txt`，单站点请求间隔 ≥ 2.5 秒，每天仅抓 1～2 次，绝不绕过验证码或攻击目标站点。
5. **提供畅通的纠错/下架渠道**：任何官网方或用户对某条信息有异议，都可以通过 GitHub Issue 反馈，及时修正或删除。
