#!/usr/bin/env node
/**
 * 职考日历 · 每日公告爬虫（Node.js）
 *
 * 功能：
 *  1. 读取 data/sources.json 中 crawl.enabled=true 的官方信息源列表页（含考公考编、高校科研等）
 *  2. 抓取与招考、招聘、校招实习、高校教职科研相关的公告链接，自动处理 UTF-8 / GBK / GB18030
 *  3. 自动识别赛道、类别以及面向届别（25届 / 26届 / 27届 / 28届(实习)）
 *  4. 对新发现的公告抓取正文，尝试用正则提取报名、笔试、面试、成绩时间
 *  5. 合并写入 data/announcements.json，并生成 data/crawl_report.json
 *
 * 用法：node scripts/crawl.mjs [--max-detail 40] [--only id1,id2] [--timeout 12000]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import iconv from "iconv-lite";
import { Agent, fetch as undiciFetch } from "undici";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA = path.join(ROOT, "data");
const SOURCES_FILE = path.join(DATA, "sources.json");
const NEWS_FILE = path.join(DATA, "announcements.json");
const REPORT_FILE = path.join(DATA, "crawl_report.json");

const USER_AGENT =
  "Mozilla/5.0 (compatible; GongkaoCalendarBot/1.0; +https://github.com/ShanSongC/zhikao-calendar)";
const HOST_DELAY_MS = 2500;
const KEEP_DAYS = 400;
const MAX_ITEMS = 8000;
const CONCURRENCY = 6;

const INCLUDE =
  /招考|招录|招聘|选调|遴选|公务员|事业单位|事业编|教师|特岗|三支一扶|文职|辅警|笔试|面试|成绩|资格审查|体检|考察|拟录用|拟聘用|准考证|报名|公示|公告|简章|博士后|博士|研究助理|科研助理|助理教授|副教授|研究员|教职|诚聘|英才|校招|春招|秋招|实习生|暑期实习/;
const EXCLUDE =
  /^(更多|首页|登录|注册|下一页|上一页|尾页|English|联系我们|网站地图|最新公告Notice|公共科目笔试成绩查询)$|政策解读|领导|党建|会议|调研|讲话|学习贯彻|政府信息公开指南|办事指南|报名系统$|报名平台$|录用入口$|专栏$|规定$|迁址|盲审|抽检|人事考试网$|人事考试院$|人事考试中心$|人社厅$|人社局$|公务员局$|职业资格|执业资格|专业技术资格|执业药师|注册消防|消防工程师|建造师|造价工程师|监理工程师|安全工程师|勘察设计|注册工程师|注册会计师|注册测绘|软件专业技术|计算机技术与软件|新闻记者职业|职称外语|经济专业技术|社会工作者职业|审计专业技术|统计专业技术|翻译专业资格|出版专业技术|导游资格|（纸质）证书|证书发放|发放.*证书/;
const NOTICE_HINT =
  /20\d{2}|公告|简章|通知|公示|须知|提醒|成绩|面试|笔试|报名|招录|招聘|诚聘|选调|遴选|体检|考察|拟录用|拟聘用|准考证|博士后|研究助理|科研助理|助理教授|教职|校招|实习/;
const DETAIL_WORTHY = /招考|招录|招聘|诚聘|选调|遴选|公告|简章|通知|博士|研究助理|助理教授/;

const CATEGORY_RULES = [
  ["研究助理/RA", /研究助理|科研助理|实验(?:室)?助理|Research Assistant|\bRA\b/i],
  ["博士后", /博士后|博后|博新计划|Postdoc/i],
  ["博士招生", /博士(?:研究生)?招生|申请-?考核|博士生招收|PhD/i],
  ["高校教职", /助理教授|准聘|预聘|长聘|特聘研究员|教职|讲师招聘|教授招聘|师资招聘|海内外英才|高层次人才|人才引进/],
  ["选调生", /选调生|定向选调|毕业生选调|选调.*机关/],
  ["军队文职", /军队文职|文职人员/],
  ["三支一扶", /三支一扶/],
  ["教师招聘", /教师|特岗|教育系统|中小学|幼儿园|(?:中学|小学|学校).{0,12}招聘/],
  ["医疗卫生", /卫生|医疗|医院|卫健|疾控|医学院/],
  ["公安政法", /公安|警察|辅警|法院|检察院|监狱|戒毒|政法/],
  ["国考", /中央机关|国家公务员|国考/],
  ["省考", /公务员|参照公务员法|选调|遴选/],
  ["事业单位", /事业单位|事业编|公开招聘|聘用|直属单位/],
  ["银行", /银行|农商行|信用社/],
  ["央企", /电网|移动|电信|联通|烟草|中石油|中石化|中国石油|中国石化|中铁|中建|央企/],
  ["外企", /外企|Microsoft|Google|Apple|Amazon|NVIDIA|Tesla|Siemens|Bosch|Goldman|PwC|Deloitte|微软|谷歌|苹果|亚马逊|英伟达|宝洁|欧莱雅/i],
  ["私企/民企", /校招|秋招|春招|暑期实习|日常实习|互联网|科技公司|字节|腾讯|阿里|华为|美团|比亚迪/],
];

const CAT_TO_TRACK = {
  "国考": "体制内", "省考": "体制内", "选调生": "体制内", "事业单位": "体制内",
  "教师招聘": "体制内", "医疗卫生": "体制内", "军队文职": "体制内", "三支一扶": "体制内", "公安政法": "体制内",
  "央企": "央国企", "国企": "央国企", "银行": "央国企",
  "私企/民企": "私企外企", "外企": "私企外企",
  "研究助理/RA": "高校科研", "博士招生": "高校科研", "博士后": "高校科研", "高校教职": "高校科研",
};

const COHORT_RULES = [
  ["25届", /(?:20)?25\s*届/],
  ["26届", /(?:20)?26\s*届/],
  ["27届", /(?:20)?27\s*届/],
  ["28届(实习)", /(?:20)?28\s*届|暑期实习|日常实习|实习生招聘/],
];

const DATE_RE = /(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/;
const URL_DATE_SLASH_RE = /\/(20\d{2})\/(\d{1,2})\/(\d{1,2})\//;
const URL_DATE_RE = /(20\d{2})[-/_]?(0[1-9]|1[0-2])[-/_]?(0[1-9]|[12]\d|3[01])/;
const URL_YM_RE = /\/(20\d{2})(0[1-9]|1[0-2])\//;
const CN_DATE_RE = /(?:(20\d{2})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日/g;

const PHASE_PATTERNS = [
  ["报名", "(?:网上)?(?:报名|申请|网申|简历投递)(?:时间|日期|起止时间|截止时间)?"],
  ["缴费", "(?:网上)?(?:缴费|报名确认)(?:时间)?"],
  ["准考证", "(?:打印|下载)?准考证(?:打印|下载)?(?:时间)?"],
  ["笔试", "(?:笔试|综合考核)(?:时间|日期)?|公共科目笔试"],
  ["面试", "(?:面试|复试)(?:时间|日期)?"],
  ["成绩", "(?:笔试)?(?:成绩|拟录取|录用结果)(?:查询|公布|发布|公示)(?:时间)?"],
];

const strictAgent = new Agent({ connect: { timeout: 12000 } });
const insecureAgent = new Agent({
  connect: { timeout: 12000, rejectUnauthorized: false },
});

const lastHit = new Map();
const robotsCache = new Map();

function cstNow() {
  const now = new Date();
  const cst = new Date(now.getTime() + 8 * 3600 * 1000);
  const iso = cst.toISOString().slice(0, 19) + "+08:00";
  return { iso, date: iso.slice(0, 10), year: Number(iso.slice(0, 4)), ms: now.getTime() };
}

function fmtYmd(y, m, d) {
  const yi = Number(y), mi = Number(m), di = Number(d);
  if (yi < 2015 || yi > 2035 || mi < 1 || mi > 12 || di < 1 || di > 31) return null;
  const dt = new Date(Date.UTC(yi, mi - 1, di));
  if (dt.getUTCMonth() + 1 !== mi || dt.getUTCDate() !== di) return null;
  return `${yi}-${String(mi).padStart(2, "0")}-${String(di).padStart(2, "0")}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function rootDomain(hostname) {
  const parts = hostname.toLowerCase().split(".").filter(Boolean);
  if (parts.length <= 2) return hostname.toLowerCase();
  const last2 = parts.slice(-2).join(".");
  if (/^(gov|com|org|edu|net|mil)\.cn$/.test(last2) && parts.length >= 3) {
    return parts.slice(-3).join(".");
  }
  return last2;
}

function normalizeCharset(cs) {
  const s = cs.toLowerCase().trim();
  if (s === "gb2312" || s === "gbk" || s === "gb_2312" || s === "gb18030") return "gb18030";
  return iconv.encodingExists(s) ? s : "utf-8";
}

function detectCharset(contentType, buf) {
  const ct = (contentType || "").toLowerCase();
  const m1 = /charset\s*=\s*["']?([\w-]+)/i.exec(ct);
  if (m1) return normalizeCharset(m1[1]);
  const head = buf.subarray(0, 4096).toString("latin1");
  const m2 = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head);
  if (m2) return normalizeCharset(m2[1]);
  return "utf-8";
}

async function rateLimit(host) {
  const prev = lastHit.get(host) || 0;
  const wait = HOST_DELAY_MS - (Date.now() - prev);
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}

async function fetchText(url, { timeoutMs = 12000, insecure = false, encoding = null } = {}) {
  const u = new URL(url);
  await rateLimit(u.host);
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const res = await undiciFetch(url, {
        headers: {
          "user-agent": USER_AGENT,
          "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "accept-language": "zh-CN,zh;q=0.9",
        },
        redirect: "follow",
        signal: ac.signal,
        dispatcher: insecure ? insecureAgent : strictAgent,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const cs = encoding ? normalizeCharset(encoding) : detectCharset(res.headers.get("content-type"), buf);
      return iconv.decode(buf, cs);
    } catch (err) {
      lastErr = err;
      if (attempt === 0) await sleep(1200);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

function parseRobotsDisallow(text) {
  const rules = [];
  let inStar = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const [kRaw, ...rest] = line.split(":");
    if (!rest.length) continue;
    const k = kRaw.trim().toLowerCase();
    const v = rest.join(":").trim();
    if (k === "user-agent") {
      inStar = v === "*" || /gongkaocalendarbot/i.test(v);
    } else if (inStar && k === "disallow" && v) {
      rules.push(v);
    }
  }
  return rules;
}

async function allowedByRobots(url, opts) {
  const u = new URL(url);
  const origin = u.origin;
  if (!robotsCache.has(origin)) {
    try {
      const text = await fetchText(`${origin}/robots.txt`, { ...opts, timeoutMs: Math.min(opts.timeoutMs, 6000) });
      robotsCache.set(origin, /<html/i.test(text) ? [] : parseRobotsDisallow(text));
    } catch {
      robotsCache.set(origin, []);
    }
  }
  const disallows = robotsCache.get(origin) || [];
  const p = u.pathname + u.search;
  return !disallows.some((d) => d === "/" || p.startsWith(d));
}

function classify(title, src) {
  if (src?.track === "私企外企" || src?.track === "央国企") {
    if (/外企|Microsoft|Google|Apple|Amazon|NVIDIA|Tesla|Siemens|Bosch|Goldman|PwC|Deloitte|微软|谷歌|苹果|亚马逊|英伟达|宝洁|欧莱雅/i.test(title)) return "外企";
    if (/电网|移动|电信|联通|烟草|石油|石化|中铁|中建|央企|国企|国有|银行|航天|航空|兵器|中船|华润|中粮|中核|保利/.test(title)) return "央企";
    return src.category || "私企/民企";
  }
  for (const [cat, re] of CATEGORY_RULES) {
    if (re.test(title)) return cat;
  }
  if (src?.group === "高校科研") return src.category || "高校教职";
  return src?.category || "其他";
}

function detectCohorts(text) {
  const out = [];
  for (const [label, re] of COHORT_RULES) {
    if (re.test(text)) out.push(label);
  }
  return out;
}

function cleanTitle(raw) {
  let s = String(raw || "").replace(/\s+/g, " ").trim();
  let embeddedDate = null;
  const dm = /发表时间[：:]\s*(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/.exec(s)
    || /^(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\s+/.exec(s)
    || /\s+(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (dm) embeddedDate = fmtYmd(dm[1], dm[2], dm[3]);
  s = s
    .replace(/^标题[：:]\s*/, "")
    .replace(/^\d{1,2}\s+20\d{2}[./-]\d{1,2}\s+/, "")
    .replace(/^20\d{2}[./-]\d{1,2}[./-]\d{1,2}\s+/, "")
    .replace(/\s+20\d{2}[./-]\d{1,2}[./-]\d{1,2}$/, "")
    .replace(/\s*发表时间[：:].*$/, "")
    .replace(/\s*发布时间[：:].*$/, "")
    .trim();
  return { title: s, embeddedDate };
}

function findDate($, $a, url, embeddedDate) {
  if (embeddedDate) return embeddedDate;
  let node = $a;
  for (let i = 0; i < 3; i++) {
    if (!node || !node.length) break;
    const m = DATE_RE.exec(node.text());
    if (m) {
      const f = fmtYmd(m[1], m[2], m[3]);
      if (f) return f;
    }
    node = node.parent();
  }
  const sm = URL_DATE_SLASH_RE.exec(url);
  if (sm) return fmtYmd(sm[1], sm[2], sm[3]);
  const um = URL_DATE_RE.exec(url);
  if (um) return fmtYmd(um[1], um[2], um[3]);
  const ym = URL_YM_RE.exec(url);
  if (ym) return fmtYmd(ym[1], ym[2], 1);
  return null;
}

function parseRss(xml, baseUrl, src) {
  const $ = cheerio.load(xml, { xmlMode: true });
  const out = [];
  const seenUrl = new Set();
  const entries = $("item").length ? $("item").toArray() : $("entry").toArray();

  for (const el of entries) {
    const $e = $(el);
    const title = ($e.find("title").first().text() || "").replace(/\s+/g, " ").trim();
    const rawLink =
      $e.find("link").first().attr("href") ||
      $e.find("link").first().text().trim() ||
      $e.find("guid").first().text().trim();
    if (!title || title.length < 6 || !rawLink) continue;

    let absUrl;
    try {
      absUrl = new URL(rawLink, baseUrl).href;
    } catch {
      continue;
    }
    if (!/^https?:\/\//i.test(absUrl) || seenUrl.has(absUrl)) continue;
    seenUrl.add(absUrl);

    const pubRaw = $e.find("pubDate, updated, published, dc\\:date").first().text().trim();
    let date = null;
    if (pubRaw) {
      const dt = new Date(pubRaw);
      if (!Number.isNaN(dt.getTime())) {
        date = new Date(dt.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10);
      }
    }

    const cat = classify(title, src);
    const cohorts = detectCohorts(title);
    const item = {
      title: title.slice(0, 200),
      url: absUrl,
      date,
      source: src.name,
      source_id: src.id,
      province: src.province || "全国",
      category: cat,
      track: src.track || (src.group === "高校科研" ? "高校科研" : (CAT_TO_TRACK[cat] || "体制内")),
    };
    if (cohorts.length) item.cohorts = cohorts;
    out.push(item);
  }
  return out;
}

function parseList(html, baseUrl, src) {
  if (src.crawl?.type === "rss" || /^\s*<\?xml|^\s*<(?:rss|feed)\b/i.test(html.slice(0, 500))) {
    return parseRss(html, baseUrl, src);
  }
  const $ = cheerio.load(html);
  const baseRoot = rootDomain(new URL(baseUrl).hostname);
  const sel = src.crawl?.item_selector;
  const nodes = sel ? $(sel).toArray() : $("a").toArray();
  const out = [];
  const seenUrl = new Set();
  const seenTitle = new Set();

  for (const el of nodes) {
    let $a = $(el);
    if (el.tagName?.toLowerCase() !== "a") {
      $a = $a.find("a").first();
      if (!$a.length) continue;
    }
    const href = ($a.attr("href") || "").trim();
    if (!href || /^(javascript:|#|mailto:|tel:)/i.test(href)) continue;

    const { title, embeddedDate } = cleanTitle($a.attr("title") || $a.text());
    if (title.length < 10 || !INCLUDE.test(title) || EXCLUDE.test(title) || !NOTICE_HINT.test(title)) continue;

    let absUrl, parsed;
    try {
      parsed = new URL(href, baseUrl);
      absUrl = parsed.href;
    } catch {
      continue;
    }
    if (!/^https?:\/\//i.test(absUrl)) continue;
    if (!src.crawl?.allow_external && rootDomain(parsed.hostname) !== baseRoot) continue;
    if (parsed.pathname === "/" || /\/(channels?|more\.asp|index\.(html?|shtml|jsp|aspx?|ks))\/?$/i.test(parsed.pathname)) continue;
    if (seenUrl.has(absUrl) || seenTitle.has(title)) continue;
    seenUrl.add(absUrl);
    seenTitle.add(title);

    const cat = classify(title, src);
    const cohorts = detectCohorts(title);
    const item = {
      title: title.slice(0, 200),
      url: absUrl,
      date: findDate($, $a, absUrl, embeddedDate),
      source: src.name,
      source_id: src.id,
      province: src.province || "全国",
      category: cat,
      track: src.track || (src.group === "高校科研" ? "高校科研" : (CAT_TO_TRACK[cat] || "体制内")),
    };
    if (cohorts.length) item.cohorts = cohorts;
    out.push(item);
  }
  return out;
}

function datesInSnippet(snippet, yearHint) {
  const res = [];
  let year = yearHint;
  CN_DATE_RE.lastIndex = 0;
  let m;
  while ((m = CN_DATE_RE.exec(snippet)) !== null) {
    if (m[1]) year = Number(m[1]);
    const f = fmtYmd(year, m[2], m[3]);
    if (f) res.push(f);
  }
  return res;
}

export function extractSchedule(text, yearHint) {
  const clean = text.replace(/\s+/g, " ");
  const found = {};
  for (const [name, pat] of PHASE_PATTERNS) {
    const re = new RegExp(`(?:${pat})\\s*[：:为是在于]?\\s*(.{4,80}?)(?:[。；;]|$)`, "g");
    let m;
    while ((m = re.exec(clean)) !== null) {
      const dates = datesInSnippet(m[1], yearHint);
      if (dates.length) {
        found[name] =
          dates.length === 1 || dates[0] === dates[dates.length - 1]
            ? dates[0]
            : `${dates[0]} 至 ${dates[dates.length - 1]}`;
        break;
      }
    }
  }
  return found;
}

function loadJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function parseArgs(argv) {
  const opts = { maxDetail: 40, only: null, timeoutMs: 12000, limitSources: Infinity };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--max-detail") opts.maxDetail = Number(argv[++i]) || 0;
    else if (a === "--only") opts.only = new Set(String(argv[++i] || "").split(",").filter(Boolean));
    else if (a === "--timeout") opts.timeoutMs = Number(argv[++i]) || 12000;
    else if (a === "--limit-sources") opts.limitSources = Number(argv[++i]) || Infinity;
  }
  return opts;
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      await fn(cur);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const now = cstNow();
  const sources = loadJson(SOURCES_FILE, { sources: [] }).sources || [];
  const old = loadJson(NEWS_FILE, { items: [] });
  const byUrl = new Map((old.items || []).map((it) => [it.url, it]));
  const bySrcTitle = new Set((old.items || []).map((it) => `${it.source_id}::${it.title}`));

  let targets = sources.filter((s) => s.crawl?.enabled && s.crawl.list_urls?.length);
  if (opts.only) targets = targets.filter((s) => opts.only.has(s.id));
  if (Number.isFinite(opts.limitSources)) targets = targets.slice(0, opts.limitSources);

  console.log(`[${now.iso}] 开始抓取，共 ${targets.length} 个启用来源`);

  const report = [];
  const newItems = [];

  await runPool(targets, CONCURRENCY, async (src) => {
    const crawl = src.crawl;
    const entry = { id: src.id, name: src.name, ok: true, found: 0, new: 0, error: null };
    const fetchOpts = {
      timeoutMs: opts.timeoutMs,
      insecure: Boolean(crawl.insecure),
      encoding: crawl.encoding || null,
    };

    for (const listUrl of crawl.list_urls) {
      try {
        if (!(await allowedByRobots(listUrl, fetchOpts))) {
          throw new Error("robots.txt 不允许抓取");
        }
        const html = await fetchText(listUrl, fetchOpts);
        const items = parseList(html, listUrl, src);
        entry.found += items.length;
        for (const it of items) {
          const key = `${it.source_id}::${it.title}`;
          if (!byUrl.has(it.url) && !bySrcTitle.has(key)) {
            it.first_seen = now.date;
            it.date = it.date || now.date;
            byUrl.set(it.url, it);
            bySrcTitle.add(key);
            newItems.push({ it, fetchOpts });
            entry.new++;
          }
        }
      } catch (err) {
        entry.ok = false;
        entry.error = `${err?.name || "Error"}: ${err?.message || err}`.slice(0, 300);
        console.log(`  ✗ ${src.name} (${listUrl}): ${entry.error}`);
      }
    }
    console.log(`  ${entry.ok ? "✓" : "✗"} ${src.name}: 发现 ${entry.found} 条，新增 ${entry.new} 条`);
    report.push(entry);
  });

  let detailCount = 0;
  for (const { it, fetchOpts } of newItems) {
    if (detailCount >= opts.maxDetail) break;
    if (!DETAIL_WORTHY.test(it.title)) continue;
    if (/\.(pdf|docx?|xlsx?|zip|rar|png|jpe?g)$/i.test(it.url)) continue;
    try {
      if (!(await allowedByRobots(it.url, fetchOpts))) continue;
      const html = await fetchText(it.url, fetchOpts);
      const text = cheerio.load(html)("body").text();
      const year = Number((it.date || String(now.year)).slice(0, 4)) || now.year;
      const ex = extractSchedule(text, year);
      if (Object.keys(ex).length) it.extracted = ex;
      const bodyCohorts = detectCohorts(text.slice(0, 2000));
      if (bodyCohorts.length) {
        it.cohorts = [...new Set([...(it.cohorts || []), ...bodyCohorts])];
      }
      detailCount++;
    } catch (err) {
      console.log(`  正文抓取失败 ${it.url}: ${err?.message || err}`);
    }
  }

  const cutoffMs = now.ms - KEEP_DAYS * 86400 * 1000;
  const cutoff = new Date(cutoffMs + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const items = [...byUrl.values()]
    .filter((it) => (it.date || "9999-99-99") >= cutoff)
    .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.first_seen || "").localeCompare(a.first_seen || ""))
    .slice(0, MAX_ITEMS);

  fs.writeFileSync(
    NEWS_FILE,
    JSON.stringify({ updated_at: now.iso, items }, null, 1) + "\n",
    "utf8"
  );
  fs.writeFileSync(
    REPORT_FILE,
    JSON.stringify({ run_at: now.iso, new_total: newItems.length, detail_parsed: detailCount, sources: report }, null, 1) + "\n",
    "utf8"
  );

  const ok = report.filter((r) => r.ok).length;
  console.log(`完成：${ok}/${report.length} 个来源成功，新增 ${newItems.length} 条，正文解析 ${detailCount} 篇，累计 ${items.length} 条`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
