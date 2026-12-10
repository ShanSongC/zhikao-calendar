#!/usr/bin/env node
/**
 * 校验拆分后的 data/civil.json、data/company.json、data/academic.json、
 * 合并后的 data/exams.json、data/sources.json 和 data/announcements.json，
 * 并进行基础个人隐私扫描。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data");

const errors = [];
const warnings = [];
const err = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

const DATE_RE = /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/;
const URL_RE = /^https?:\/\/[^\s]+$/i;

const ALLOWED_TRACKS = new Set(["体制内", "央国企", "私企外企", "高校科研"]);
const ALLOWED_CATS = new Set([
  "国考", "省考", "选调生", "事业单位", "教师招聘", "医疗卫生",
  "军队文职", "三支一扶", "公安政法",
  "央企", "国企", "银行",
  "私企/民企", "外企",
  "研究助理/RA", "博士招生", "博士后", "高校教职",
  "其他",
]);
const ALLOWED_COHORTS = new Set(["25届", "26届", "27届", "28届(实习)", "29届及以后(实习)", "社招/不限"]);

function readJson(name, required = true) {
  const file = path.join(DATA, name);
  if (!fs.existsSync(file)) {
    if (required) err(`缺少文件: data/${name}`);
    return null;
  }
  const raw = fs.readFileSync(file, "utf8");
  const emails = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  for (const em of emails) {
    if (!/noreply|example\.com/i.test(em)) warn(`data/${name} 疑似包含邮箱地址: ${em}`);
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    err(`data/${name} JSON 解析失败: ${e.message}`);
    return null;
  }
}

function checkDate(val, ctx) {
  if (!DATE_RE.test(val)) {
    err(`${ctx}: 日期格式须为 YYYY-MM-DD 或 YYYY-MM-DD HH:MM，当前为 "${val}"`);
    return null;
  }
  const [y, m, d] = val.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) {
    err(`${ctx}: 无效日期 "${val}"`);
    return null;
  }
  return val.slice(0, 10);
}

// 1. 校验三个模块化数据文件
const MODULE_FILES = ["civil.json", "company.json", "academic.json"];
const globalIds = new Set();
let totalModuleItems = 0;

for (const fname of MODULE_FILES) {
  const data = readJson(fname, true);
  if (!data) continue;
  if (!Array.isArray(data.items)) {
    err(`data/${fname}: items 须为数组`);
    continue;
  }
  data.items.forEach((e, i) => {
    totalModuleItems++;
    const ctx = `${fname}[${i}] (${e.id || "无id"})`;
    if (!e.id || typeof e.id !== "string") err(`${ctx}: 缺少 id`);
    else if (globalIds.has(e.id)) err(`${ctx}: id 在跨模块数据中重复`);
    else globalIds.add(e.id);

    if (!e.title) err(`${ctx}: 缺少 title`);
    if (e.track && !ALLOWED_TRACKS.has(e.track)) err(`${ctx}: track 无效 ("${e.track}")`);
    if (!e.category || !ALLOWED_CATS.has(e.category)) err(`${ctx}: category 无效 ("${e.category}")`);
    if (!e.province) err(`${ctx}: 缺少 province`);
    if (e.published) checkDate(e.published, `${ctx}.published`);
    if (e.updated) checkDate(e.updated, `${ctx}.updated`);

    if (e.cohorts !== undefined) {
      if (!Array.isArray(e.cohorts)) err(`${ctx}.cohorts: 须为数组`);
      else e.cohorts.forEach((c) => {
        if (!ALLOWED_COHORTS.has(c)) err(`${ctx}.cohorts: 未知届别 "${c}"`);
      });
    }

    if (!Array.isArray(e.schedule) || !e.schedule.length) {
      err(`${ctx}: schedule 须为非空数组`);
    } else {
      e.schedule.forEach((p, j) => {
        const pctx = `${ctx}.schedule[${j}]`;
        if (!p.name) err(`${pctx}: 缺少 name`);
        if (!p.start && !p.end && !p.tbd) err(`${pctx}: 至少填写 start、end 或 tbd`);
        const s = p.start ? checkDate(p.start, `${pctx}.start`) : null;
        const en = p.end ? checkDate(p.end, `${pctx}.end`) : null;
        if (s && en && en < s) err(`${pctx}: end (${en}) 早于 start (${s})`);
      });
    }

    if (e.links) {
      for (const [k, v] of Object.entries(e.links)) {
        if (k === "announcement_home") continue;
        if (v && !URL_RE.test(v)) err(`${ctx}.links.${k}: 非法 URL "${v}"`);
      }
    }
  });
}

// 检查 exams.json 是否与模块文件同步
const mergedData = readJson("exams.json", true);
if (mergedData && Array.isArray(mergedData.exams) && mergedData.exams.length !== totalModuleItems) {
  err(`data/exams.json 条目数 (${mergedData.exams.length}) 与三个模块文件总数 (${totalModuleItems}) 不一致，请先运行 npm run merge`);
}

// 2. 校验 sources.json
const sourcesData = readJson("sources.json", true);
if (sourcesData) {
  if (!Array.isArray(sourcesData.sources)) {
    err("data/sources.json: sources 须为数组");
  } else {
    const ids = new Set();
    sourcesData.sources.forEach((s, i) => {
      const ctx = `sources[${i}] (${s.id || "无id"})`;
      if (!s.id) err(`${ctx}: 缺少 id`);
      else if (ids.has(s.id)) err(`${ctx}: id 重复`);
      else ids.add(s.id);
      if (!s.name) err(`${ctx}: 缺少 name`);
      if (!s.url || !URL_RE.test(s.url)) err(`${ctx}: url 非法 ("${s.url}")`);
      if (s.crawl?.list_urls) {
        for (const u of s.crawl.list_urls) {
          if (!URL_RE.test(u)) err(`${ctx}.crawl.list_urls: 非法 URL "${u}"`);
        }
      }
    });
  }
}

// 3. 校验 announcements.json（可选）
const newsData = readJson("announcements.json", false);
if (newsData) {
  if (!Array.isArray(newsData.items)) err("data/announcements.json: items 须为数组");
  else {
    newsData.items.forEach((it, i) => {
      if (!it.title || !it.url || !URL_RE.test(it.url)) {
        err(`announcements[${i}]: 缺少 title 或非法 url`);
      }
    });
  }
}

if (warnings.length) {
  console.log("⚠️ 警告：");
  warnings.forEach((w) => console.log("  -", w));
}
if (errors.length) {
  console.error("❌ 校验未通过：");
  errors.forEach((e) => console.error("  -", e));
  process.exit(1);
}
console.log(
  `✅ 校验通过：${totalModuleItems} 条招考/招聘（civil+company+academic），${sourcesData?.sources?.length || 0} 个官方来源，${newsData?.items?.length || 0} 条公告`
);
