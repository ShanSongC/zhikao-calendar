# 数据格式说明

本站结构化数据按三大模块分文件维护（避免多人 PR 合并冲突），再由 `npm run merge` 自动汇总到 `data/exams.json`：

- `data/civil.json`：考公考编（体制内）
- `data/company.json`：企业招聘（央国企 / 银行 / 私企 / 外企）
- `data/academic.json`：高校科研（研究助理 RA / 博士招生 / 博士后 / 高校教职）

修改任意模块文件后请运行 `npm run build`（自动合并、校验并重建 RSS 与 `.ics`）。

## 企业招聘条目示例（`data/company.json` 的 `items[]`）

对应前端企业模块 14 列类 Excel 表格：

```json
{
  "id": "2027-bytedance-campus",
  "title": "字节跳动 2027届校园招聘（全年滚动/含春招补录）",
  "short": "字节跳动",
  "track": "私企外企",
  "category": "私企/民企",
  "cohorts": ["27届"],
  "recruit_type": "校招/补录",
  "province": "全国",
  "locations": ["北京", "上海", "深圳", "杭州"],
  "organization": "字节跳动",
  "company": {
    "nature": "民企 / 互联网",
    "industry": "互联网 / AI",
    "size": "10万人以上"
  },
  "degree": "本科及以上",
  "positions": "研发、算法、客户端、产品、运营、设计",
  "eligibility": "27届（2026.09-2027.08毕业）；✅海外留学生可投；❌往届生需走社招",
  "overseas_ok": true,
  "previous_grad_ok": false,
  "rolling": false,
  "schedule": [
    { "name": "2027届校招网申", "start": "2026-08-03", "end": "2027-05-31" }
  ],
  "links": {
    "announcement": "https://jobs.bytedance.com/campus",
    "announcement_home": true,
    "registration": "https://jobs.bytedance.com/campus"
  },
  "verified": false,
  "updated": "2026-12-10"
}
```

### 字段与 14 列对应关系

| 列号 | 表头 | 对应 JSON 字段 |
| --- | --- | --- |
| 1 | 更新日期 | `updated`（YYYY-MM-DD，用于每日更新优先排序） |
| 2 | 网申开始日期 | `schedule` 报名阶段 `start`（或 `rolling: true` 显示常年滚动） |
| 3 | 企业名称 | `organization`（下附 `cohorts` 届别徽章与 `recruit_type`） |
| 4 | 官方公告 | `links.announcement`（`announcement_home: true` 时显示官网按钮） |
| 5 | 企业性质 | `company.nature`（回退 `category`） |
| 6 | 行业 | `company.industry` |
| 7 | 学历要求 | `degree` |
| 8 | 招聘岗位 | `positions` |
| 9 | 岗位地点 | `locations[]`（回退 `province`） |
| 10 | 加入投递列表 | 纯前端本地 `localStorage` 进度管理 |
| 11 | 投递入口 | `links.registration`（回退 `links.announcement`） |
| 12 | 网申截止日期 | `schedule` 报名阶段 `end`（含倒计时或 `招满即止`） |
| 13 | 企业规模 | `company.size` |
| 14 | 投递范围说明（海外/往届） | `eligibility`（配合布尔项 `overseas_ok`、`previous_grad_ok` 供勾选筛选） |

## 爬虫配置（`data/sources.json`）

`crawl` 支持 HTML 列表页与 RSS/Atom（设置 `"type": "rss"` 即可自动解析 `<item>` / `<entry>`）。
