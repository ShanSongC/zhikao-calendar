#!/usr/bin/env node
/**
 * 将按模块拆分的 data/civil.json、data/company.json、data/academic.json
 * 合并生成统一的 data/exams.json，减少多人协作 PR 合并冲突，同时兼容旧消费者。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data");

const FILES = [
  { name: "civil.json", defaultTrack: "体制内" },
  { name: "company.json", defaultTrack: "私企外企" },
  { name: "academic.json", defaultTrack: "高校科研" },
];

const merged = [];
const timestamps = [];

for (const { name, defaultTrack } of FILES) {
  const file = path.join(DATA, name);
  if (!fs.existsSync(file)) continue;
  const obj = JSON.parse(fs.readFileSync(file, "utf8"));
  if (obj.updated_at) timestamps.push(obj.updated_at);
  for (const it of obj.items || []) {
    merged.push({ track: defaultTrack, ...it });
  }
}

// 按更新日期倒序，保证数据文件本身也体现每日最新更新优先
merged.sort((a, b) => (b.updated || "").localeCompare(a.updated || "") || a.id.localeCompare(b.id));

const updatedAt = timestamps.sort().pop() || new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 19) + "+08:00";

const out = {
  updated_at: updatedAt,
  _generated_from: FILES.map((f) => `data/${f.name}`),
  exams: merged,
};

fs.writeFileSync(path.join(DATA, "exams.json"), JSON.stringify(out, null, 1) + "\n", "utf8");
console.log(`✅ 已合并生成 data/exams.json（共 ${merged.length} 条，来自 ${FILES.map((f) => f.name).join(" + ")}）`);
