# 📅 职考日历（日历总表 + 三大类 Excel 招聘/招考模块）

> 开源、免费、无广告、不收集用户数据：以 **「日历总表」** 统览全年节点，同时按人群拆分为 **考公考编 / 企业招聘 / 高校科研** 三大独立模块，采用 **每日更新优先的类 Excel 表格** 展示，并内置 **纯本地投递进度追踪** 与一键导出 CSV / `.ics` 日历。

⚠️ **免责声明**：本项目为非官方开源公益项目，与任何政府机关、企事业单位或高校无关。数据由自动爬虫与社区志愿者整理，**可能存在延迟或误差，一切请以官方原始公告为准**。

---

## ✨ 核心结构与功能

1. **🗓️ 日历总表（全赛道一图总览）**
   - 汇总全部模块的报名、网申截止、笔试、面试、成绩公布与博士申请节点；支持按模块开关过滤，并附跨模块「🔥 每日最新更新速览」。
2. **三大独立模块（类 Excel 表格，每日更新优先）**
   - **🏛️ 考公考编**（[data/civil.json](data/civil.json)）：国考、省考、选调生、事业单位、教师、医疗、军队文职、三支一扶、公安政法。
   - **🏢 企业招聘**（[data/company.json](data/company.json)）：央国企、银行、私企与外企，按 **`25届` / `26届` / `27届` / `28届(实习)` / `社招/不限`** 细分，严格采用 **14 列类 Excel 表格**：
     `1.更新日期` · `2.网申开始日期` · `3.企业名称` · `4.官方公告` · `5.企业性质` · `6.行业` · `7.学历要求` · `8.招聘岗位` · `9.岗位地点` · `10.加入投递列表` · `11.投递入口` · `12.网申截止日期` · `13.企业规模` · `14.投递范围说明（海外/往届）`
     支持一键筛选「海外可投」「往届可投」「近3日更新」，并支持切换卡片视图或导出 Excel（UTF-8 BOM `.csv`）。
   - **🎓 高校科研**（[data/academic.json](data/academic.json)）：细分为 `研究助理/RA`、`博士招生`、`博士后`、`高校教职`（助理教授/准聘副教授），展示学科方向、学历、待遇提示与「常年/招满即止」状态。
3. **📌 我的投递（纯本地进度追踪 + 跨浏览器同步链接）**
   - 在任意表格第 10 列一键「＋ 加入投递」，可随时在本机浏览器修改进度（`待投递 → 已投递/报名 → 笔试/测评 → 面试/考核 → Offer/录用 → 结束/放弃`）并记录个人备注，支持 **一键生成跨浏览器同步链接**（纯前端 Hash 压缩编码，不经过任何服务器）、导出投递进度 Excel（`.csv`）与个人日程（`.ics`），**零上传、零 Cookie**。
4. **📰 每日公告 & 🌐 122+ 官方入口**
   - Node.js 爬虫（[scripts/crawl.mjs](scripts/crawl.mjs)）支持 HTML 列表页与 RSS/Atom 订阅源，自动过滤噪音并提取日期与届别，每日自动巡检省市人事考试网与高校研招/博后网。

---

## 🚀 本地运行与命令

环境要求：**Node.js 20+**

```bash
npm install
npm run serve   # 本地预览：http://127.0.0.1:8080/
```

数据构建与自动更新命令：

```bash
npm run merge     # 将 data/civil.json + company.json + academic.json 合并为 data/exams.json
npm run crawl     # 抓取各省考试网与高校研招/博后最新公告
npm run validate  # 校验三大模块数据、链接安全并做隐私扫描
npm run feed      # 生成 feed.xml 与 calendar.ics
npm run build     # 依次执行 merge + validate + feed
npm run update    # 依次执行 merge + crawl + validate + feed
```

---

## 🔒 匿名开源与公网部署

无需购买服务器、无需国内实名 ICP 备案，基于「纯静态页面 + GitHub Actions 云端更新 + GitHub Pages / Cloudflare Pages 双入口」即可安全开源运行。完整操作清单见 **[匿名开源与公网部署指南](docs/PRIVACY_DEPLOY.md)**。

## 🤝 参与共建 & 协议

数据按 `data/civil.json`、`data/company.json`、`data/academic.json` 分文件维护，减少多人 PR 冲突；不会写代码也可直接通过 GitHub Issues 表单投稿。详见 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [DATA_FORMAT.md](docs/DATA_FORMAT.md)。基于 [MIT License](LICENSE) 开源。
