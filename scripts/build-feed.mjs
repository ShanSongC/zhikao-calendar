#!/usr/bin/env node
/**
 * 根据 data/exams.json 与 data/announcements.json 生成：
 *  - feed.xml       （RSS 2.0 订阅源）
 *  - calendar.ics   （可订阅的完整招考与招聘日历）
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data");
const SITE_URL = (process.env.SITE_URL || "https://shansongc.github.io/zhikao-calendar/").replace(/\/?$/, "/");

const escXml = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const escIcs = (s) =>
  String(s ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/([,;])/g, "\\$1")
    .replace(/\r?\n/g, "\\n");

function readJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA, name), "utf8"));
  } catch {
    return fallback;
  }
}

function toRfc822(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr || "");
  if (!m) return new Date().toUTCString();
  return new Date(`${m[1]}-${m[2]}-${m[3]}T08:00:00+08:00`).toUTCString();
}

function addOneDay(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return `${dt.getUTCFullYear()}${String(dt.getUTCMonth() + 1).padStart(2, "0")}${String(dt.getUTCDate()).padStart(2, "0")}`;
}

const exams = readJson("exams.json", { exams: [] }).exams || [];
const news = readJson("announcements.json", { items: [] }).items || [];

// ---------- 1. 生成 feed.xml ----------
const feedItems = [];
for (const e of exams) {
  const sched = (e.schedule || [])
    .map((p) => `${p.name}：${p.start ? (p.end ? `${p.start} 至 ${p.end}` : p.start) : p.tbd || "待公布"}`)
    .join("；");
  const cTag = e.cohorts?.length ? `·${e.cohorts.join("/")}` : "";
  const link = e.links?.announcement || `${SITE_URL}#exam=${encodeURIComponent(e.id)}`;
  feedItems.push({
    title: `[${e.province}·${e.category}${cTag}] ${e.title}`,
    link,
    guid: `exam:${e.id}`,
    date: e.updated || e.published || "2026-01-01",
    desc: `${sched}${e.note ? `。备注：${e.note}` : ""}（一切以官方原始公告为准）`,
  });
}
for (const n of news.slice(0, 80)) {
  const ex = n.extracted
    ? " 自动识别：" + Object.entries(n.extracted).map(([k, v]) => `${k} ${v}`).join("；")
    : "";
  const cTag = n.cohorts?.length ? `·${n.cohorts.join("/")}` : "";
  feedItems.push({
    title: `[公告·${n.province || "全国"}${cTag}] ${n.title}`,
    link: n.url,
    guid: `news:${n.url}`,
    date: n.date || n.first_seen || "2026-01-01",
    desc: `来源：${n.source || "官方网站"}。${ex} 请点击链接查看原始公告。`,
  });
}
feedItems.sort((a, b) => (b.date || "").localeCompare(a.date || ""));

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>职考日历 · 考公考编 / 央国企 / 私企外企 / 高校科研招聘时间</title>
  <link>${escXml(SITE_URL)}</link>
  <description>开源、免费、无广告：汇总全国考公考编、央国企、私企外企（分25/26/27/28届实习）及高校研究助理/博士/博士后/助理教授招聘时间。</description>
  <language>zh-CN</language>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${feedItems
  .slice(0, 100)
  .map(
    (it) => `  <item>
    <title>${escXml(it.title)}</title>
    <link>${escXml(it.link)}</link>
    <guid isPermaLink="false">${escXml(it.guid)}</guid>
    <pubDate>${toRfc822(it.date)}</pubDate>
    <description>${escXml(it.desc)}</description>
  </item>`
  )
  .join("\n")}
</channel>
</rss>
`;
fs.writeFileSync(path.join(ROOT, "feed.xml"), xml, "utf8");

// ---------- 2. 生成全量 calendar.ics ----------
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
const ics = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//gongkao-calendar//CN",
  "CALSCALE:GREGORIAN",
  "X-WR-CALNAME:职考日历（全赛道）",
  "X-WR-TIMEZONE:Asia/Shanghai",
];

let evCount = 0;
for (const e of exams) {
  const cTag = e.cohorts?.length ? `[${e.cohorts.join("/")}]` : "";
  (e.schedule || []).forEach((p, idx) => {
    const hasStart = p.start && /^\d{4}-\d{2}-\d{2}/.test(p.start);
    const hasEnd = p.end && /^\d{4}-\d{2}-\d{2}/.test(p.end);
    if (!hasStart && !hasEnd) return;
    const s = (hasStart ? p.start : p.end).slice(0, 10);
    const en = (hasEnd ? p.end : p.start).slice(0, 10);
    const url = e.links?.announcement || `${SITE_URL}#exam=${encodeURIComponent(e.id)}`;
    ics.push(
      "BEGIN:VEVENT",
      `UID:${e.id}-${idx}@gongkao-calendar`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${s.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${addOneDay(en)}`,
      `SUMMARY:${escIcs(`【${p.name}】${cTag}${e.title}`)}`,
      `DESCRIPTION:${escIcs(`${e.title}\n${p.name}：${hasStart ? (hasEnd ? `${p.start} 至 ${p.end}` : p.start) : `截止至 ${p.end}`}\n官方链接：${url}\n（信息仅供参考，一切以官方原始公告为准）`)}`,
      `URL:${url}`,
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escIcs(`明天：${p.name} - ${e.title}`)}`,
      "END:VALARM",
      "END:VEVENT"
    );
    evCount++;
  });
}
ics.push("END:VCALENDAR");
fs.writeFileSync(path.join(ROOT, "calendar.ics"), ics.join("\r\n") + "\r\n", "utf8");

console.log(`✅ 已生成 feed.xml (${Math.min(feedItems.length, 100)} 条) 与 calendar.ics (${evCount} 个日程节点)`);
