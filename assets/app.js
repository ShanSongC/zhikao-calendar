/* 职考日历 v2 - 日历总表 + 三大独立类Excel模块 + 本地投递进度追踪（零后端、无 Cookie） */
(() => {
  "use strict";

  const CFG = window.SITE_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ---------- 常量 ----------
  const MODULES = {
    civil:    { label: "考公考编", icon: "🏛️", catLabel: "类别" },
    company:  { label: "企业招聘", icon: "🏢", catLabel: "性质" },
    academic: { label: "高校科研", icon: "🎓", catLabel: "类型" },
  };

  const TRACK_TO_MOD = {
    "体制内": "civil",
    "央国企": "company",
    "私企外企": "company",
    "高校科研": "academic",
  };

  const CAT_TO_MOD = {
    "国考": "civil", "省考": "civil", "选调生": "civil", "事业单位": "civil",
    "教师招聘": "civil", "医疗卫生": "civil", "军队文职": "civil", "三支一扶": "civil", "公安政法": "civil",
    "央企": "company", "国企": "company", "银行": "company", "私企/民企": "company", "外企": "company",
    "研究助理/RA": "academic", "博士招生": "academic", "博士后": "academic", "高校教职": "academic",
  };

  const CAT_ORDER = [
    "国考", "省考", "选调生", "事业单位", "教师招聘", "医疗卫生", "军队文职", "三支一扶", "公安政法",
    "央企", "国企", "银行", "私企/民企", "外企",
    "研究助理/RA", "博士招生", "博士后", "高校教职",
    "其他",
  ];

  const COHORT_ORDER = ["25届", "26届", "27届", "28届(实习)", "社招/不限"];

  const STATUS = {
    open:    { label: "报名/网申中",   cls: "st-open",    order: 0 },
    rolling: { label: "常年/招满即止", cls: "st-rolling", order: 1 },
    soon:    { label: "即将报名",      cls: "st-soon",    order: 2 },
    exam:    { label: "待考试/面试",   cls: "st-exam",    order: 3 },
    score:   { label: "待出成绩",      cls: "st-score",   order: 4 },
    tbd:     { label: "时间待公布",    cls: "st-done",    order: 5 },
    done:    { label: "已结束",        cls: "st-done",    order: 6 },
  };

  const TRACK_STAGES = [
    { id: "todo",      label: "📝 待投递",      cls: "st-todo" },
    { id: "applied",   label: "📤 已投递/报名", cls: "st-applied" },
    { id: "test",      label: "✍️ 笔试/测评",   cls: "st-test" },
    { id: "interview", label: "💬 面试/考核",   cls: "st-interview" },
    { id: "offer",     label: "🎉 Offer/录用",  cls: "st-offer" },
    { id: "closed",    label: "📦 结束/放弃",   cls: "st-closed" },
  ];

  const SYNONYMS = {
    "国考": ["国考", "国家公务员", "中央机关"],
    "省考": ["省考", "公务员", "联考"],
    "事业编": ["事业编", "事业单位"],
    "事业单位": ["事业单位", "事业编"],
    "教招": ["教招", "教师"],
    "教师编": ["教师编", "教师"],
    "文职": ["文职", "军队文职"],
    "选调": ["选调", "选调生"],
    "央企": ["央企", "中央企业", "国企"],
    "国企": ["国企", "央企", "国有企业"],
    "银行": ["银行", "金融"],
    "三支一扶": ["三支一扶", "基层服务"],
    "医疗": ["医疗", "卫生", "医院"],
    "公安": ["公安", "警察", "政法"],
    "私企": ["私企", "私企/民企", "民企", "互联网"],
    "民企": ["民企", "私企", "私企/民企"],
    "外企": ["外企", "外资", "跨国"],
    "大厂": ["大厂", "字节", "腾讯", "阿里", "华为", "美团", "拼多多", "京东", "百度", "网易", "小米", "小红书", "米哈游"],
    "四大": ["四大", "普华永道", "德勤", "安永", "毕马威", "pwc", "deloitte", "ey", "kpmg"],
    "25届": ["25届", "2025届"],
    "26届": ["26届", "2026届"],
    "27届": ["27届", "2027届"],
    "28届": ["28届", "2028届", "28届(实习)"],
    "实习": ["实习", "28届(实习)", "暑期实习", "日常实习", "intern"],
    "高校": ["高校", "高校科研", "高校教职", "大学", "学院", "研究院"],
    "ra": ["ra", "研究助理", "科研助理", "研究助理/ra"],
    "研究助理": ["研究助理", "科研助理", "ra", "研究助理/ra"],
    "科研助理": ["科研助理", "研究助理", "ra", "研究助理/ra"],
    "博士": ["博士", "phd", "博士招生", "申请-考核", "直博"],
    "phd": ["phd", "博士", "博士招生"],
    "博后": ["博后", "博士后", "postdoc"],
    "博士后": ["博士后", "博后", "postdoc"],
    "postdoc": ["postdoc", "博士后", "博后"],
    "ap": ["ap", "助理教授", "高校教职", "tenure-track", "预聘", "准聘"],
    "助理教授": ["助理教授", "ap", "高校教职", "预聘", "准聘", "副教授", "讲师"],
    "教职": ["教职", "高校教职", "助理教授", "讲师", "研究员", "教授"],
    "ai": ["ai", "人工智能", "大模型", "机器学习", "计算机"],
  };

  const INDUSTRY_OPTS = [
    { id: "internet", label: "互联网 / 软件 / AI", re: /互联网|软件|AI|人工智能|云计算|游戏|大模型/i },
    { id: "chip",     label: "芯片 / 半导体 / 硬件", re: /芯片|半导体|GPU|通信|硬件|电子|终端/i },
    { id: "auto",     label: "汽车 / 新能源 / 制造", re: /汽车|新能源|制造|电池|无人机/i },
    { id: "energy",   label: "能源 / 电力 / 基建", re: /电力|能源|石油|石化|基建/i },
    { id: "finance",  label: "金融 / 投行 / 银行", re: /金融|投行|银行|投资/i },
    { id: "big4",     label: "四大 / 审计 / 咨询", re: /四大|审计|税务|咨询/i },
    { id: "consumer", label: "快消 / 零售 / 医药", re: /快消|零售|美妆|医药|生物|本地生活/i },
  ];

  const DEGREE_OPTS = [
    { id: "college",  label: "大专可投",     test: (s) => /大专|专科|学历不限|^不限$/.test(s) },
    { id: "bachelor", label: "本科可投",     test: (s) => /本科|本硕|大专|专科|学历不限|^不限$/.test(s) },
    { id: "master",   label: "硕士可投",     test: (s) => /硕士|硕博|本硕|本科及以上|大专及以上|学历不限|^不限$/.test(s) && !/^博士学位/.test(s) },
    { id: "phd",      label: "博士 / 博后",  test: (s) => /博士|博后|硕博|本科及以上|硕士及以上|学历不限|^不限$/.test(s) },
    { id: "gradOnly", label: "仅看硕博门槛", test: (s) => (/硕士|硕博|博士/.test(s)) && !/大专|专科|本科及以上|在读本科|本科\s*\/\s*硕士/.test(s) },
  ];

  const WEEK = ["日", "一", "二", "三", "四", "五", "六"];
  const TRACKER_KEY = "gk_applications_v1";
  const LEGACY_FAV_KEY = "gk_favs";
  const THEME_KEY = "gk_theme";

  // ---------- 本地投递清单读写（兼容迁移旧收藏） ----------
  function loadTracker() {
    let map = {};
    try { map = JSON.parse(localStorage.getItem(TRACKER_KEY) || "{}"); } catch { map = {}; }
    try {
      const oldFavs = JSON.parse(localStorage.getItem(LEGACY_FAV_KEY) || "[]");
      if (Array.isArray(oldFavs) && oldFavs.length) {
        let changed = false;
        oldFavs.forEach((id) => {
          if (!map[id]) { map[id] = { stage: "todo", note: "", addedAt: todayKey }; changed = true; }
        });
        if (changed) localStorage.setItem(TRACKER_KEY, JSON.stringify(map));
        localStorage.removeItem(LEGACY_FAV_KEY);
      }
    } catch { /* ignore */ }
    return map;
  }

  // ---------- 全局状态 ----------
  const today = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); })();
  const pad = (n) => String(n).padStart(2, "0");
  const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayKey = toKey(today);

  const state = {
    items: [],
    news: [],
    sources: [],
    crawlReport: null,
    updatedAt: "",
    mod: "calendar",     // calendar | deadlines | civil | company | academic | tracker | news | sources
    layout: "table",     // table | cards
    q: "",
    calMod: "",          // "" | civil | company | academic
    newsMod: "",         // "" | civil | company | academic
    trackerStage: "",    // "" | todo | applied | test | interview | offer | closed
    dlWindow: "week",    // "week" | "nextWeek" | "30" | "all"
    dlMod: "",           // "" | civil | company | academic
    dlUnappliedOnly: true,
    cohort: "",
    cat: "",
    status: "",
    prov: "",
    industry: "",
    degree: "",
    overseasOnly: false,
    prevOnly: false,
    freshOnly: false,
    sort: "updated",     // updated | smart | regEnd | exam
    srcGroup: "",
    tracker: loadTracker(),
    calMonth: null,
    calSelected: null,
    newsPage: 1,
  };

  // ---------- 工具函数 ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "");
  const parseDate = (s) => {
    if (!s || typeof s !== "string") return null;
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  const dayDiff = (a, b) => Math.round((a - b) / 86400000);
  const fmtDate = (s, withWeek = true) => {
    const d = parseDate(s);
    if (!d) return s || "";
    const y = d.getFullYear() !== today.getFullYear() ? `${d.getFullYear()}年` : "";
    const time = /\d{2}:\d{2}/.exec(s);
    return `${y}${d.getMonth() + 1}月${d.getDate()}日${withWeek ? `(周${WEEK[d.getDay()]})` : ""}${time ? " " + time[0] : ""}`;
  };
  const fmtRange = (p) => {
    if (!p.start && p.end) return `截止至 ${esc(fmtDate(p.end))}${p.tbd ? ` <span class="muted">(${esc(p.tbd)})</span>` : ""}`;
    if (!p.start && p.tbd) return `<span class="muted">${esc(p.tbd)}</span>`;
    if (!p.start) return "待公布";
    if (!p.end || (p.end.slice(0, 10) === p.start.slice(0, 10) && !/\d{2}:\d{2}/.test(p.end))) return esc(fmtDate(p.start));
    return `${esc(fmtDate(p.start))} 至 ${esc(fmtDate(p.end))}`;
  };
  const toast = (msg) => {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 1800);
  };
  const saveTracker = () => {
    localStorage.setItem(TRACKER_KEY, JSON.stringify(state.tracker));
    $("#cnt-tracker").textContent = Object.keys(state.tracker).length;
  };

  const phaseType = (p) => {
    if (p.type) return p.type;
    const n = p.name || "";
    if (/报名|网报|缴费|确认|网上申请|投递|网申|申请|简历/.test(n)) return "register";
    if (/成绩|结果|合格线|分数|offer|录用|拟录取/.test(n)) return "score";
    if (/笔试|面试|考试|测评|体测|体能|技能测试|考核|复试|终面/.test(n)) return "exam";
    if (/准考证/.test(n)) return "admit";
    if (/公告|发布/.test(n)) return "announce";
    return "other";
  };
  const calClass = (type) => ({ register: "t-register", pay: "t-register", exam: "t-exam", interview: "t-exam", score: "t-score" }[type] || "t-other");

  // ---------- 数据标准化 ----------
  function normalizeItem(e) {
    const mod = e.module || TRACK_TO_MOD[e.track] || CAT_TO_MOD[e.category] || "civil";
    const cohorts = Array.isArray(e.cohorts) ? e.cohorts : [];
    const locations = Array.isArray(e.locations) ? e.locations : (e.city ? [e.city] : []);
    const schedule = (e.schedule || []).map((p) => {
      const type = phaseType(p);
      const s = parseDate(p.start);
      const en = parseDate(p.end) || s;
      return { ...p, type, _s: s, _e: en };
    });
    const regs = schedule.filter((p) => p.type === "register" && (p._s || p._e));
    const allRegs = schedule.filter((p) => p.type === "register");
    const exams = schedule.filter((p) => (p.type === "exam" || p.type === "interview") && (p._s || p._e));
    const scores = schedule.filter((p) => p.type === "score" && (p._s || p._e));
    const dated = schedule.filter((p) => p._s || p._e);
    const hasPendingScore = schedule.some((p) => p.type === "score" && !p._s && !p._e && p.tbd);
    const isRolling = Boolean(e.rolling || e.academic?.rolling || e.company?.rolling);

    let status = "done";
    if (regs.some((p) => (!p._s || p._s <= today) && p._e >= today)) status = "open";
    else if (isRolling && !dated.some((p) => p._s && p._s > today)) status = "rolling";
    else if (!dated.length) status = isRolling ? "rolling" : "tbd";
    else if (regs.some((p) => p._s && p._s > today)) status = "soon";
    else if (exams.some((p) => p._e >= today)) status = "exam";
    else if (scores.some((p) => p._e >= today) || (!scores.length && exams.length && dayDiff(today, exams[exams.length - 1]._e) < (hasPendingScore ? 90 : 45))) status = "score";
    else if (dated.some((p) => p._e >= today)) status = "exam";

    let next = null;
    for (const p of dated.slice().sort((a, b) => (a._s || a._e) - (b._s || b._e))) {
      if ((!p._s || p._s <= today) && p._e >= today) { next = { p, ongoing: true, days: dayDiff(p._e, today) }; break; }
      if (p._s && p._s > today) { next = { p, ongoing: false, days: dayDiff(p._s, today) }; break; }
    }

    // 提取表格专用的“网申/报名开始”、“网申/报名截止”、“笔试/考核”、“成绩公布”文本
    const activeReg = regs.find((p) => (!p._s || p._s <= today) && p._e >= today)
      || regs.find((p) => p._s && p._s > today)
      || regs[regs.length - 1]
      || allRegs[0];
    const regStartText = activeReg?.start ? activeReg.start.slice(0, 10)
      : (isRolling ? "常年滚动" : (activeReg?.tbd ? shortTbd(activeReg.tbd) : "—"));
    const regEndDate = activeReg?._e || null;
    const regEndText = activeReg?.end ? activeReg.end.slice(0, 10)
      : (activeReg?.start && !activeReg.tbd ? activeReg.start.slice(0, 10)
        : (isRolling ? "招满即止" : (activeReg?.tbd ? shortTbd(activeReg.tbd) : "—")));

    const firstExam = exams[0] || schedule.find((p) => p.type === "exam");
    const examText = firstExam?.start ? firstExam.start.slice(0, 10) : (firstExam?.tbd ? shortTbd(firstExam.tbd) : "—");
    const firstScore = scores[0] || schedule.find((p) => p.type === "score");
    const scoreText = firstScore?.start ? firstScore.start.slice(0, 10) : (firstScore?.tbd ? shortTbd(firstScore.tbd) : "—");

    const updatedStr = e.updated || e.published || "2026-01-01";
    const updatedDate = parseDate(updatedStr) || new Date(0);
    const updatedAge = dayDiff(today, updatedDate);

    const regEnd = regs.length ? regs[regs.length - 1]._e : null;
    const examDate = exams.length ? exams[0]._s : null;
    const lastDate = dated.reduce((m, p) => (p._e > m ? p._e : m), new Date(0));
    const _published = parseDate(e.published) || updatedDate;

    // 最近一个尚未截止的报名/网申截止节点（用于「本周截止」催投提醒）
    const upcomingRegs = regs
      .filter((p) => p._e && p._e >= today && (p.end || (p.start && !p.tbd)))
      .sort((a, b) => a._e - b._e);
    const nextDeadline = upcomingRegs[0] || null;
    const deadlineDays = nextDeadline ? dayDiff(nextDeadline._e, today) : null;
    const deadlineDateStr = nextDeadline ? toKey(nextDeadline._e) : "";
    const deadlinePhase = nextDeadline ? nextDeadline.name : "";

    const hay = [
      e.title, e.track, MODULES[mod]?.label, e.category, e.province, e.city, locations.join(" "),
      e.organization, e.recruit_type, cohorts.join(" "),
      e.company?.industry, e.company?.nature, e.company?.size,
      e.degree, e.positions, e.eligibility,
      e.academic?.degree, (e.academic?.disciplines || []).join(" "), e.academic?.package,
      (e.tags || []).join(" "), e.note, e.year,
    ].filter(Boolean).join(" ").toLowerCase();

    return {
      ...e, mod, cohorts, locations, schedule, status, isRolling, next,
      regStartText, regEndText, regEndDate, examText, scoreText,
      deadlineDays, deadlineDateStr, deadlinePhase,
      updatedStr, updatedDate, updatedAge,
      regEnd, examDate, lastDate, _published, _hay: hay,
    };
  }

  function shortTbd(t) {
    return String(t || "").replace(/^参考(往年|报道|20\d{2}[^，,]*)[，,]?\s*/, "").slice(0, 26);
  }

  function normalizeNews(n) {
    const mod = TRACK_TO_MOD[n.track] || CAT_TO_MOD[n.category] || "civil";
    const cohorts = Array.isArray(n.cohorts) ? n.cohorts : [];
    const hay = [n.title, n.track, MODULES[mod]?.label, n.source, n.province, n.category, cohorts.join(" ")].filter(Boolean).join(" ").toLowerCase();
    return { ...n, mod, cohorts, _hay: hay };
  }

  // ---------- 搜索 & 筛选 ----------
  function matchQuery(hay, q) {
    if (!q) return true;
    const tokens = q.toLowerCase().split(/[\s,，]+/).filter(Boolean);
    return tokens.every((t) => (SYNONYMS[t] || [t]).some((alt) => hay.includes(alt.toLowerCase())));
  }
  function matchProv(item) {
    if (!state.prov) return true;
    if (state.prov === "全国") return item.province === "全国";
    if (state.prov === "海外/港澳台") {
      const s = [item.province, ...(item.locations || [])].join(" ");
      return /香港|澳门|台湾|海外|国际|新加坡/.test(s);
    }
    return item.province === state.prov ||
      (item.province || "").includes(state.prov) ||
      (item.locations || []).some((loc) => loc.includes(state.prov));
  }

  function matchIndustry(item) {
    if (!state.industry) return true;
    const opt = INDUSTRY_OPTS.find((o) => o.id === state.industry);
    if (!opt) return true;
    const text = [item.company?.industry, item.company?.nature, (item.tags || []).join(" ")].filter(Boolean).join(" ");
    return opt.re.test(text);
  }
  function matchDegree(item) {
    if (!state.degree) return true;
    const opt = DEGREE_OPTS.find((o) => o.id === state.degree);
    if (!opt) return true;
    const text = (item.degree || item.academic?.degree || "").trim();
    return text ? opt.test(text) : false;
  }

  function filteredModuleItems({ mod = state.mod, ignoreCohort = false, ignoreCat = false, ignoreStatus = false } = {}) {
    return state.items.filter((e) =>
      (!mod || e.mod === mod) &&
      matchQuery(e._hay, state.q) &&
      (ignoreCohort || !state.cohort || e.cohorts.includes(state.cohort)) &&
      (ignoreCat || !state.cat || e.category === state.cat) &&
      (ignoreStatus || !state.status || e.status === state.status) &&
      matchProv(e) &&
      matchIndustry(e) &&
      matchDegree(e) &&
      (!state.overseasOnly || e.overseas_ok === true) &&
      (!state.prevOnly || e.previous_grad_ok === true) &&
      (!state.freshOnly || e.updatedAge <= 3)
    );
  }

  function sortItems(list, mode = state.sort) {
    const far = 8.64e15;
    const by = {
      // 每日更新优先：按更新日期倒序，同日再把报名中/常年招聘排前面
      updated: (a, b) =>
        b.updatedStr.localeCompare(a.updatedStr) ||
        STATUS[a.status].order - STATUS[b.status].order ||
        ((a.next?.p._s || a.next?.p._e || far) - (b.next?.p._s || b.next?.p._e || far)),
      smart: (a, b) =>
        STATUS[a.status].order - STATUS[b.status].order ||
        b.updatedStr.localeCompare(a.updatedStr) ||
        (a.status === "done" ? b.lastDate - a.lastDate : ((a.next?.p._s || a.next?.p._e || far) - (b.next?.p._s || b.next?.p._e || far))),
      regEnd: (a, b) => {
        const av = a.regEnd && a.regEnd >= today ? a.regEnd : far;
        const bv = b.regEnd && b.regEnd >= today ? b.regEnd : far;
        return av - bv || b.updatedStr.localeCompare(a.updatedStr);
      },
      exam: (a, b) => {
        const av = a.examDate && a.examDate >= today ? a.examDate : far;
        const bv = b.examDate && b.examDate >= today ? b.examDate : far;
        return av - bv || b.updatedStr.localeCompare(a.updatedStr);
      },
    };
    return list.slice().sort(by[mode] || by.updated);
  }

  // ---------- 公共单元格组件 ----------
  function updatedCellHtml(e) {
    let badge = "";
    if (e.updatedAge <= 0) badge = `<span class="new-pill">今日</span>`;
    else if (e.updatedAge <= 3) badge = `<span class="new-pill recent">近3日</span>`;
    return `${esc(e.updatedStr)}${badge}`;
  }

  function deadlineCellHtml(e) {
    if (e.regEndDate && e.regEndDate >= today && e.status === "open") {
      const d = dayDiff(e.regEndDate, today);
      const left = d === 0 ? "今天截止!" : `剩${d}天`;
      return `<span class="deadline-hot">${esc(e.regEndText)}</span><div class="muted" style="font-size:11px">${left}</div>`;
    }
    if (e.isRolling && e.regEndText === "招满即止") {
      return `<span class="deadline-roll">招满即止</span>`;
    }
    return esc(e.regEndText);
  }

  function trackControlHtml(e) {
    const rec = state.tracker[e.id];
    if (!rec) {
      return `<button class="tbl-btn add" data-act="track-add" data-id="${esc(e.id)}">＋ 加入投递</button>`;
    }
    const cur = TRACK_STAGES.find((s) => s.id === rec.stage) || TRACK_STAGES[0];
    return `<select class="status-sel ${cur.cls}" data-act="track-stage" data-id="${esc(e.id)}" aria-label="修改投递进度">` +
      TRACK_STAGES.map((s) => `<option value="${s.id}" ${s.id === rec.stage ? "selected" : ""}>${s.label}</option>`).join("") +
      `</select>`;
  }

  function annBtnHtml(e) {
    const url = safeUrl(e.links?.announcement);
    if (!url) return `<span class="muted">—</span>`;
    return `<a class="tbl-btn ann" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${e.links?.announcement_home ? "🏛️ 官网" : "📄 公告"}</a>`;
  }

  function applyBtnHtml(e, label = "🚀 投递") {
    const url = safeUrl(e.links?.registration) || safeUrl(e.links?.announcement);
    if (!url) return `<span class="muted">—</span>`;
    return `<a class="tbl-btn apply" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  }

  // ---------- 渲染：企业招聘 14 列类 Excel 表格（严格按用户指定顺序） ----------
  function renderCompanyTable(list) {
    if (!list.length) return emptyHtml();
    const head = `<thead><tr>
      <th class="sortable" data-sort="updated">1.更新日期 ↕</th>
      <th>2.网申开始日期</th>
      <th>3.企业名称</th>
      <th>4.官方公告</th>
      <th>5.企业性质</th>
      <th>6.行业</th>
      <th>7.学历要求</th>
      <th>8.招聘岗位</th>
      <th>9.岗位地点</th>
      <th>10.加入投递列表</th>
      <th>11.投递入口</th>
      <th class="sortable" data-sort="regEnd">12.网申截止日期 ↕</th>
      <th>13.企业规模</th>
      <th>14.投递范围说明（海外/往届）</th>
    </tr></thead>`;

    const rows = list.map((e) => {
      const loc = e.locations.length ? e.locations.slice(0, 4).join("、") + (e.locations.length > 4 ? `等${e.locations.length}城` : "") : (e.province || "—");
      const cohortPills = e.cohorts.map((c) => `<span class="tag ${/实习/.test(c) ? "intern" : "cohort"}">${esc(c)}</span>`).join("");
      return `<tr class="${e.updatedAge <= 0 ? "is-today" : ""}">
        <td class="col-date">${updatedCellHtml(e)}</td>
        <td class="col-date">${esc(e.regStartText)}</td>
        <td class="col-name">
          <span class="cell-title" data-act="detail" data-id="${esc(e.id)}">${esc(e.organization || e.short || e.title)}</span>
          <div class="cell-sub">${cohortPills}${e.recruit_type ? `<span class="tag">${esc(e.recruit_type)}</span>` : ""}</div>
        </td>
        <td class="col-btn">${annBtnHtml(e)}</td>
        <td class="col-short"><span class="tag cat">${esc(e.company?.nature || e.category)}</span></td>
        <td class="col-mid">${esc(e.company?.industry || "—")}</td>
        <td class="col-mid">${esc(e.degree || "本科及以上")}</td>
        <td class="col-pos">${esc(e.positions || e.title)}</td>
        <td class="col-mid">${esc(loc)}</td>
        <td class="col-btn">${trackControlHtml(e)}</td>
        <td class="col-btn">${applyBtnHtml(e, "🚀 投递")}</td>
        <td class="col-date">${deadlineCellHtml(e)}</td>
        <td class="col-short">${esc(e.company?.size || "—")}</td>
        <td class="col-elig">${esc(e.eligibility || e.note || "以官方公告为准")}</td>
      </tr>`;
    }).join("");
    return `<table class="excel-table">${head}<tbody>${rows}</tbody></table>`;
  }

  // ---------- 渲染：高校科研 类 Excel 表格 ----------
  function renderAcademicTable(list) {
    if (!list.length) return emptyHtml();
    const head = `<thead><tr>
      <th class="sortable" data-sort="updated">1.更新日期 ↕</th>
      <th>2.申请开始</th>
      <th>3.院校 / 院所</th>
      <th>4.官方公告</th>
      <th>5.岗位 / 类型</th>
      <th>6.学科方向</th>
      <th>7.学历要求</th>
      <th>8.招聘岗位 / 项目</th>
      <th>9.岗位地点</th>
      <th>10.加入投递列表</th>
      <th>11.申请入口</th>
      <th class="sortable" data-sort="regEnd">12.申请截止 ↕</th>
      <th>13.资助 / 待遇提示</th>
      <th>14.申请范围说明（海外/往届）</th>
    </tr></thead>`;

    const rows = list.map((e) => {
      const loc = e.locations.length ? e.locations.join("、") : (e.province || "—");
      const disc = (e.academic?.disciplines || []).join(" / ") || "—";
      const cohortPills = e.cohorts.map((c) => `<span class="tag ${/实习/.test(c) ? "intern" : "cohort"}">${esc(c)}</span>`).join("");
      return `<tr class="${e.updatedAge <= 0 ? "is-today" : ""}">
        <td class="col-date">${updatedCellHtml(e)}</td>
        <td class="col-date">${esc(e.regStartText)}</td>
        <td class="col-name">
          <span class="cell-title" data-act="detail" data-id="${esc(e.id)}">${esc(e.organization || e.short)}</span>
          <div class="cell-sub">${cohortPills}${e.recruit_type ? `<span class="tag">${esc(e.recruit_type)}</span>` : ""}</div>
        </td>
        <td class="col-btn">${annBtnHtml(e)}</td>
        <td class="col-short"><span class="tag acad">${esc(e.category)}</span></td>
        <td class="col-mid">${esc(disc)}</td>
        <td class="col-mid">${esc(e.degree || e.academic?.degree || "—")}</td>
        <td class="col-pos">${esc(e.positions || e.title)}</td>
        <td class="col-mid">${esc(loc)}</td>
        <td class="col-btn">${trackControlHtml(e)}</td>
        <td class="col-btn">${applyBtnHtml(e, "📬 申请")}</td>
        <td class="col-date">${deadlineCellHtml(e)}</td>
        <td class="col-mid">${esc(e.academic?.package || "以官方简章为准")}</td>
        <td class="col-elig">${esc(e.eligibility || e.note || "以官方公告为准")}</td>
      </tr>`;
    }).join("");
    return `<table class="excel-table">${head}<tbody>${rows}</tbody></table>`;
  }

  // ---------- 渲染：考公考编 类 Excel 表格 ----------
  function renderCivilTable(list) {
    if (!list.length) return emptyHtml();
    const head = `<thead><tr>
      <th class="sortable" data-sort="updated">1.更新日期 ↕</th>
      <th>2.报名开始</th>
      <th>3.考试 / 招录名称</th>
      <th>4.官方公告</th>
      <th>5.类别</th>
      <th>6.地区</th>
      <th>7.学历要求</th>
      <th>8.招录岗位 / 单位</th>
      <th class="sortable" data-sort="exam">9.笔试时间 ↕</th>
      <th>10.加入投递列表</th>
      <th>11.报名入口</th>
      <th class="sortable" data-sort="regEnd">12.报名截止 ↕</th>
      <th>13.成绩公布</th>
      <th>14.报考范围说明</th>
    </tr></thead>`;

    const rows = list.map((e) => {
      const st = STATUS[e.status];
      return `<tr class="${e.updatedAge <= 0 ? "is-today" : ""}">
        <td class="col-date">${updatedCellHtml(e)}</td>
        <td class="col-date">${esc(e.regStartText)}</td>
        <td class="col-name">
          <span class="cell-title" data-act="detail" data-id="${esc(e.id)}">${esc(e.title)}</span>
          <div class="cell-sub"><span class="status ${st.cls}">${st.label}</span></div>
        </td>
        <td class="col-btn">${annBtnHtml(e)}</td>
        <td class="col-short"><span class="tag cat">${esc(e.category)}</span></td>
        <td class="col-short">📍${esc(e.province)}</td>
        <td class="col-mid">${esc(e.degree || "—")}</td>
        <td class="col-pos">${esc(e.positions || e.organization || "—")}</td>
        <td class="col-date">${esc(e.examText)}</td>
        <td class="col-btn">${trackControlHtml(e)}</td>
        <td class="col-btn">${applyBtnHtml(e, "✍️ 报名")}</td>
        <td class="col-date">${deadlineCellHtml(e)}</td>
        <td class="col-date">${esc(e.scoreText)}</td>
        <td class="col-elig">${esc(e.eligibility || e.note || "以官方招考公告为准")}</td>
      </tr>`;
    }).join("");
    return `<table class="excel-table">${head}<tbody>${rows}</tbody></table>`;
  }

  function emptyHtml() {
    return `<div class="empty">😶 当前筛选条件下暂无匹配记录。试试重置筛选、切换模块，或<a href="${esc(CFG.repoUrl)}/issues/new/choose" target="_blank" rel="noopener">提交补充</a>。</div>`;
  }

  // ---------- 渲染：卡片视图（可选切换） ----------
  function cardHtml(e) {
    const st = STATUS[e.status];
    const loc = e.locations.length ? e.locations.slice(0, 3).join("·") + (e.locations.length > 3 ? ` 等${e.locations.length}城` : "") : e.province;
    const tags = [
      `<span class="tag cat">${esc(e.company?.nature || e.category)}</span>`,
      ...e.cohorts.map((c) => `<span class="tag ${/实习/.test(c) ? "intern" : "cohort"}">${/实习/.test(c) ? "🌱" : "🎓"} ${esc(c)}</span>`),
      loc ? `<span class="tag">📍${esc(loc)}</span>` : "",
      e.company?.industry ? `<span class="tag">${esc(e.company.industry)}</span>` : "",
      e.company?.size ? `<span class="tag">${esc(e.company.size)}</span>` : "",
      e.updatedAge <= 0 ? `<span class="new-pill">今日更新</span>` : "",
    ].filter(Boolean).join("");

    const tl = e.schedule.slice(0, 4).map((p) => {
      let cls = "";
      if (p._s || p._e) cls = p._e < today ? "past" : (!p._s || p._s <= today ? "now" : "");
      return `<li class="${cls}"><span class="tl-name">${esc(p.name)}</span><span>${fmtRange(p)}</span></li>`;
    }).join("");

    return `<article class="card">
      <div class="card-head">
        <h3 class="card-title" data-act="detail" data-id="${esc(e.id)}">${esc(e.title)}</h3>
        <span class="status ${st.cls}">${st.label}</span>
      </div>
      <div class="tags">${tags}</div>
      <div class="sub-meta">
        <span>🕒 更新：${esc(e.updatedStr)}</span>
        ${e.degree ? `<span>🎓 ${esc(e.degree)}</span>` : ""}
      </div>
      ${e.positions ? `<div class="sub-meta">💼 ${esc(e.positions)}</div>` : ""}
      ${e.eligibility ? `<div class="sub-meta">📋 ${esc(e.eligibility)}</div>` : ""}
      <ul class="timeline">${tl}</ul>
      <div class="card-actions">
        ${annBtnHtml(e)}
        ${applyBtnHtml(e, e.mod === "civil" ? "✍️ 报名入口" : e.mod === "academic" ? "📬 申请入口" : "🚀 去投递")}
        ${trackControlHtml(e)}
        <button class="tbl-btn" data-act="ics" data-id="${esc(e.id)}">🗓️ 日历</button>
      </div>
    </article>`;
  }

  // ---------- 渲染：统计条 ----------
  function statsHtml(list, includeTracker = false) {
    const fresh = list.filter((e) => e.updatedAge <= 3).length;
    const open = list.filter((e) => e.status === "open").length;
    const roll = list.filter((e) => e.status === "rolling").length;
    const exam = list.filter((e) => e.status === "exam").length;
    const score = list.filter((e) => e.status === "score").length;
    const boxes = [
      { k: "fresh", cls: "s-fresh", n: fresh, l: "近3日更新" },
      { k: "open", cls: "s-open", n: open, l: "正在报名/网申" },
      { k: "rolling", cls: "s-rolling", n: roll, l: "常年/招满即止" },
      { k: "exam", cls: "s-exam", n: exam, l: "待考试/面试" },
      { k: "score", cls: "s-score", n: score, l: "待出成绩" },
      includeTracker
        ? { k: "tracker", cls: "s-track", n: Object.keys(state.tracker).length, l: "我的投递清单" }
        : { k: "soon", cls: "s-soon", n: list.filter((e) => e.status === "soon").length, l: "即将开始" },
    ];
    return boxes.map((b) => `<div class="stat ${b.cls} ${(b.k === "fresh" && state.freshOnly) || state.status === b.k ? "active" : ""}" data-stat="${b.k}"><b>${b.n}</b><span>${b.l}</span></div>`).join("");
  }

  // ---------- 渲染：日历总表 ----------
  function calendarEvents(list) {
    const map = {};
    const add = (key, ev) => (map[key] = map[key] || []).push(ev);
    list.forEach((e) => e.schedule.forEach((p) => {
      if (!p._s && !p._e) return;
      const cls = calClass(p.type);
      if (!p._s && p._e) { add(toKey(p._e), { e, label: `${p.name}截止`, cls }); return; }
      const sKey = toKey(p._s), eKey = toKey(p._e);
      if (sKey === eKey) add(sKey, { e, label: p.name, cls });
      else {
        add(sKey, { e, label: `${p.name}开始`, cls });
        add(eKey, { e, label: `${p.name}截止`, cls });
      }
    }));
    return map;
  }

  function renderCalendarView() {
    const allMatched = state.items.filter((e) => matchQuery(e._hay, state.q));
    $("#globalStats").innerHTML = statsHtml(allMatched, true);

    const modButtons = [
      { id: "", label: `全部模块 (${allMatched.length})` },
      { id: "civil", label: `🏛️ 考公考编 (${allMatched.filter((e) => e.mod === "civil").length})` },
      { id: "company", label: `🏢 企业招聘 (${allMatched.filter((e) => e.mod === "company").length})` },
      { id: "academic", label: `🎓 高校科研 (${allMatched.filter((e) => e.mod === "academic").length})` },
    ];
    $("#calModuleChips").innerHTML = modButtons.map((m) =>
      `<button class="chip ${state.calMod === m.id ? "active" : ""}" data-cal-mod="${m.id}">${m.label}</button>`
    ).join("");

    const scoped = state.calMod ? allMatched.filter((e) => e.mod === state.calMod) : allMatched;
    if (!state.calMonth) state.calMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const m = state.calMonth;
    $("#calTitle").textContent = `${m.getFullYear()}年${m.getMonth() + 1}月`;
    const evMap = calendarEvents(scoped);
    const startOffset = (m.getDay() + 6) % 7;
    const start = new Date(m.getFullYear(), m.getMonth(), 1 - startOffset);
    const cells = ["一", "二", "三", "四", "五", "六", "日"].map((w) => `<div class="cal-head">${w}</div>`);
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      if (i >= 35 && d.getMonth() !== m.getMonth()) break;
      const key = toKey(d);
      const evs = evMap[key] || [];
      const cls = ["cal-cell", d.getMonth() !== m.getMonth() ? "other" : "", key === todayKey ? "today" : "", key === state.calSelected ? "selected" : ""].join(" ");
      const shown = evs.slice(0, 3).map((v) => {
        const st = v.e.short || v.e.organization || v.e.category;
        const pref = v.e.mod === "civil" && v.e.province && !/全国|多省/.test(v.e.province) && !st.startsWith(v.e.province) ? v.e.province : "";
        return `<div class="cal-ev ${v.cls}" title="${esc(v.e.title + " · " + v.label)}">${esc(v.label)}·${esc(pref)}${esc(st)}</div>`;
      }).join("");
      const more = evs.length > 3 ? `<div class="cal-more">+${evs.length - 3} 项</div>` : "";
      cells.push(`<div class="${cls}" data-day="${key}"><span class="cal-num">${d.getDate()}</span>${shown}${more}</div>`);
    }
    $("#calendar").innerHTML = cells.join("");

    // 点击日期详情
    const key = state.calSelected;
    if (!key) {
      $("#calDayDetail").innerHTML = `<p class="hint">点击上方任意日期，查看当天的报名、网申截止、笔试或博士申请节点。</p>`;
    } else {
      const evs = evMap[key] || [];
      $("#calDayDetail").innerHTML = `<h3>${esc(fmtDate(key))} · 共 ${evs.length} 项</h3>` +
        (evs.length ? evs.map((v) => `<div class="cal-detail-item">
          <div class="cal-detail-main" data-act="detail" data-id="${esc(v.e.id)}">
            <i class="dot ${v.cls}"></i>
            <span class="tag">${MODULES[v.e.mod].icon}${MODULES[v.e.mod].label}</span>
            <b>${esc(v.label)}</b>
            <span>${esc(v.e.title)}</span>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0">${annBtnHtml(v.e)}${trackControlHtml(v.e)}</div>
        </div>`).join("") : `<p class="hint">当天没有记录节点。</p>`);
    }

    // 每日最新更新速览表（跨模块前 12 条）
    const recent = sortItems(scoped, "updated").slice(0, 12);
    $("#recentTableWrap").innerHTML = `<table class="excel-table">
      <thead><tr>
        <th>更新日期</th><th>所属模块</th><th>名称 / 企业 / 院校</th><th>届别 / 类别</th><th>开始日期</th><th>截止 / 笔试</th><th>官方公告</th><th>加入投递列表</th><th>投递/报名入口</th>
      </tr></thead>
      <tbody>${recent.map((e) => `<tr class="${e.updatedAge <= 0 ? "is-today" : ""}">
        <td class="col-date">${updatedCellHtml(e)}</td>
        <td class="col-short"><button class="tbl-btn" data-jump="${e.mod}">${MODULES[e.mod].icon} ${MODULES[e.mod].label}</button></td>
        <td class="col-name"><span class="cell-title" data-act="detail" data-id="${esc(e.id)}">${esc(e.title)}</span></td>
        <td class="col-mid"><div class="tags"><span class="tag cat">${esc(e.category)}</span>${e.cohorts.slice(0, 2).map((c) => `<span class="tag ${/实习/.test(c) ? "intern" : "cohort"}">${esc(c)}</span>`).join("")}</div></td>
        <td class="col-date">${esc(e.regStartText)}</td>
        <td class="col-date">${deadlineCellHtml(e)}</td>
        <td class="col-btn">${annBtnHtml(e)}</td>
        <td class="col-btn">${trackControlHtml(e)}</td>
        <td class="col-btn">${applyBtnHtml(e, e.mod === "civil" ? "✍️ 报名" : e.mod === "academic" ? "📬 申请" : "🚀 投递")}</td>
      </tr>`).join("")}</tbody></table>`;
  }

  // ---------- 渲染：顶部更新时间与采集报告弹窗 ----------
  function renderUpdateBar() {
    $("#topUpdatedAt").textContent = state.updatedAt ? state.updatedAt.replace("T", " ").slice(0, 16) + " (北京时间)" : "—";
    const rep = state.crawlReport;
    if (rep && Array.isArray(rep.sources)) {
      const ok = rep.sources.filter((s) => s.ok && s.found > 0).length;
      const total = rep.sources.length;
      $("#crawlSummary").textContent = `${ok}/${total} 源有产出 · 共 ${state.news.length} 条实时公告`;
    } else {
      $("#crawlSummary").textContent = `共 ${state.news.length} 条实时公告`;
    }
  }

  function openCrawlReport() {
    const rep = state.crawlReport;
    const rows = rep?.sources?.length
      ? rep.sources.slice().sort((a, b) => (b.found || 0) - (a.found || 0) || Number(b.ok) - Number(a.ok))
          .map((s) => {
            const st = s.ok
              ? (s.found > 0 ? `<span class="tag verified">✔ 正常（${s.found}条）</span>` : `<span class="tag unverified">已连通（0条，可能为动态页）</span>`)
              : `<span class="tag" style="background:var(--primary-soft);color:var(--primary)">✗ 失败：${esc((s.error || "").slice(0, 48))}</span>`;
            return `<tr><td>${esc(s.name)}</td><td>${st}</td><td>+${s.new || 0}</td></tr>`;
          }).join("")
      : `<tr><td colspan="3" class="muted">暂无采集报告记录</td></tr>`;

    $("#crawlReportContent").innerHTML = `
      <h2>📊 每日自动采集状态</h2>
      <p class="hint" style="margin:4px 0 8px">
        定时刷新时间：<b>每天北京时间 07:30、19:30</b>（GitHub Actions 云端自动运行，遇高峰期可能延迟 5～20 分钟，刷新完约 1 分钟自动上线）。<br>
        最近一次爬虫运行：<b>${esc((rep?.run_at || state.updatedAt || "—").replace("T", " ").slice(0, 16))}</b> · 累计收录实时公告 <b>${state.news.length}</b> 条。
      </p>
      <div class="excel-wrap" style="max-height:46vh">
        <table class="excel-table">
          <thead><tr><th>官方来源</th><th>最近一次采集结果</th><th>本轮新增</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <p class="hint" style="margin-top:10px">💡 部分政府或企业官网因反爬/动态接口无法自动抓取，可直接到「🌐 官方入口」点击直达，也欢迎通过 GitHub Issue 补充新源。</p>`;
    const dlg = $("#crawlReportDialog");
    if (!dlg.open) dlg.showModal();
  }

  // ---------- 自然周计算（周一 00:00 至 本周日 23:59，下周一自动切到新一周） ----------
  const monOffset = (today.getDay() + 6) % 7;
  const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - monOffset);
  const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6);
  const nextWeekStart = new Date(weekEnd.getFullYear(), weekEnd.getMonth(), weekEnd.getDate() + 1);
  const nextWeekEnd = new Date(nextWeekStart.getFullYear(), nextWeekStart.getMonth(), nextWeekStart.getDate() + 6);
  const daysToWeekEnd = dayDiff(weekEnd, today);
  const daysToNextWeekStart = dayDiff(nextWeekStart, today);
  const daysToNextWeekEnd = dayDiff(nextWeekEnd, today);
  const fmtMD = (d) => `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
  const thisWeekRange = `${fmtMD(weekStart)}–${fmtMD(weekEnd)}`;
  const nextWeekRange = `${fmtMD(nextWeekStart)}–${fmtMD(nextWeekEnd)}`;

  // ---------- 「本周截止」模块（按自然周周一~周日 23:59，含表格/卡片双视图与届别筛选） ----------
  const DL_WINDOWS = [
    { id: "week",     label: `🔥 本周截止 (${thisWeekRange})`,     match: (d) => d >= 0 && d <= daysToWeekEnd },
    { id: "nextWeek", label: `📆 下周截止 (${nextWeekRange})`,     match: (d) => d >= daysToNextWeekStart && d <= daysToNextWeekEnd },
    { id: "30",       label: "📅 近30天内",                         match: (d) => d >= 0 && d <= 30 },
    { id: "all",      label: "📌 全部待截止",                       match: (d) => d >= 0 },
  ];
  const isSubmitted = (id) => Boolean(state.tracker[id] && state.tracker[id].stage !== "todo");
  const dlUrgencyCls = (d) => (d <= 1 ? "dl-crit" : d <= daysToWeekEnd ? "dl-week" : d <= daysToNextWeekEnd ? "dl-soon" : "dl-ok");
  const dlUrgencyText = (d) => (d === 0 ? "今天截止!" : d === 1 ? "明天截止!" : `剩 ${d} 天`);

  function deadlineCandidates({ ignoreWindow = false, ignoreMod = false, ignoreCohort = false, ignoreCat = false, ignoreUnapplied = false } = {}) {
    const win = DL_WINDOWS.find((w) => w.id === state.dlWindow) || DL_WINDOWS[0];
    return state.items.filter((e) =>
      e.deadlineDays !== null && e.deadlineDays >= 0 &&
      (ignoreWindow || win.match(e.deadlineDays)) &&
      (ignoreMod || !state.dlMod || e.mod === state.dlMod) &&
      (ignoreUnapplied || !state.dlUnappliedOnly || !isSubmitted(e.id)) &&
      matchQuery(e._hay, state.q) &&
      (ignoreCohort || !state.cohort || e.cohorts.includes(state.cohort)) &&
      (ignoreCat || !state.cat || e.category === state.cat) &&
      matchProv(e) &&
      matchIndustry(e) &&
      matchDegree(e) &&
      (!state.overseasOnly || e.overseas_ok === true) &&
      (!state.prevOnly || e.previous_grad_ok === true)
    ).sort((a, b) => a.deadlineDays - b.deadlineDays || b.updatedStr.localeCompare(a.updatedStr));
  }

  function renderDeadlineTable(list) {
    if (!list.length) {
      const base = deadlineCandidates({ ignoreWindow: true });
      const nwCnt = base.filter((e) => DL_WINDOWS[1].match(e.deadlineDays)).length;
      const d30Cnt = base.filter((e) => e.deadlineDays <= 30).length;
      const btns = [];
      if (state.dlWindow === "week" && nwCnt > 0) {
        btns.push(`<button class="btn primary" data-dl-win="nextWeek">查看下周 (${nextWeekRange}) 截止的 ${nwCnt} 条 →</button>`);
      }
      if (state.dlWindow !== "30" && state.dlWindow !== "all" && d30Cnt > 0) {
        btns.push(`<button class="btn" data-dl-win="30">查看近 30 天内 ${d30Cnt} 条 →</button>`);
      }
      const winDesc = state.dlWindow === "week" ? `本周（${thisWeekRange} 23:59 前）` : "当前筛选范围内";
      return `<div class="empty">🎉 ${winDesc}暂时没有未投递的截止项！${state.dlUnappliedOnly ? "（已自动隐藏标记为已投递的条目，下周一自动更新为下周区间）" : ""}${btns.length ? `<div style="margin-top:10px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap">${btns.join("")}</div>` : ""}</div>`;
    }
    const head = `<thead><tr>
      <th>🔥 剩余时间</th>
      <th>截止日期 / 阶段</th>
      <th>所属模块</th>
      <th>名称 / 企业 / 院校（含届别）</th>
      <th>性质 / 类别</th>
      <th>行业 / 学科</th>
      <th>学历要求</th>
      <th>招聘岗位</th>
      <th>地点</th>
      <th>投递状态（标记已投即消）</th>
      <th>官方公告</th>
      <th>抓紧投递</th>
      <th>投递范围说明（海外/往届）</th>
    </tr></thead>`;

    const rows = list.map((e) => {
      const submitted = isSubmitted(e.id);
      const uCls = dlUrgencyCls(e.deadlineDays);
      const loc = e.locations.length ? e.locations.slice(0, 3).join("、") + (e.locations.length > 3 ? `等${e.locations.length}城` : "") : (e.province || "—");
      const indOrDisc = e.company?.industry || (e.academic?.disciplines || []).join(" / ") || "—";
      const cohortPills = e.cohorts.map((c) => `<span class="tag ${/实习/.test(c) ? "intern" : "cohort"}">${esc(c)}</span>`).join("");
      return `<tr class="${submitted ? "row-applied" : (e.deadlineDays <= daysToWeekEnd ? "is-today" : "")}">
        <td class="col-short"><span class="dl-pill ${uCls}">${dlUrgencyText(e.deadlineDays)}</span></td>
        <td class="col-date"><b>${esc(e.deadlineDateStr)}</b><div class="muted" style="font-size:11px">${esc(e.deadlinePhase)}</div></td>
        <td class="col-short"><span class="tag">${MODULES[e.mod].icon} ${MODULES[e.mod].label}</span></td>
        <td class="col-name">
          <span class="cell-title" data-act="detail" data-id="${esc(e.id)}">${esc(e.organization && e.mod === "company" ? e.organization : e.title)}</span>
          <div class="cell-sub">${cohortPills}${e.recruit_type ? `<span class="tag">${esc(e.recruit_type)}</span>` : ""}</div>
        </td>
        <td class="col-short"><span class="tag cat">${esc(e.company?.nature || e.category)}</span></td>
        <td class="col-mid">${esc(indOrDisc)}</td>
        <td class="col-mid">${esc(e.degree || e.academic?.degree || "—")}</td>
        <td class="col-pos">${esc(e.positions || e.title)}</td>
        <td class="col-mid">${esc(loc)}</td>
        <td class="col-btn">${trackControlHtml(e)}</td>
        <td class="col-btn">${annBtnHtml(e)}</td>
        <td class="col-btn">${applyBtnHtml(e, e.mod === "civil" ? "✍️ 去报名" : e.mod === "academic" ? "📬 去申请" : "🚀 去投递")}</td>
        <td class="col-elig">${esc(e.eligibility || e.note || "以官方公告为准")}</td>
      </tr>`;
    }).join("");
    return `<table class="excel-table">${head}<tbody>${rows}</tbody></table>`;
  }

  function deadlineCardHtml(e) {
    const uCls = dlUrgencyCls(e.deadlineDays);
    const submitted = isSubmitted(e.id);
    const loc = e.locations.length ? e.locations.slice(0, 3).join("·") + (e.locations.length > 3 ? ` 等${e.locations.length}城` : "") : e.province;
    const indOrDisc = e.company?.industry || (e.academic?.disciplines || []).join(" / ");
    const tags = [
      `<span class="tag">${MODULES[e.mod].icon} ${MODULES[e.mod].label}</span>`,
      `<span class="tag cat">${esc(e.company?.nature || e.category)}</span>`,
      ...e.cohorts.map((c) => `<span class="tag ${/实习/.test(c) ? "intern" : "cohort"}">${/实习/.test(c) ? "🌱" : "🎓"} ${esc(c)}</span>`),
      loc ? `<span class="tag">📍${esc(loc)}</span>` : "",
      indOrDisc ? `<span class="tag">${esc(indOrDisc)}</span>` : "",
    ].filter(Boolean).join("");
    return `<article class="card" style="${submitted ? "opacity:.65" : ""}">
      <div class="dl-banner ${uCls}">
        <span>⏰ ${dlUrgencyText(e.deadlineDays)} · ${esc(e.deadlinePhase)}</span>
        <span>截止 ${esc(e.deadlineDateStr)}</span>
      </div>
      <div class="card-head">
        <h3 class="card-title" data-act="detail" data-id="${esc(e.id)}">${esc(e.title)}</h3>
      </div>
      <div class="tags">${tags}</div>
      ${e.degree ? `<div class="sub-meta">🎓 ${esc(e.degree)}</div>` : ""}
      ${e.positions ? `<div class="sub-meta">💼 ${esc(e.positions)}</div>` : ""}
      ${e.eligibility ? `<div class="sub-meta">📋 ${esc(e.eligibility)}</div>` : ""}
      <div class="card-actions">
        ${annBtnHtml(e)}
        ${applyBtnHtml(e, e.mod === "civil" ? "✍️ 抓紧报名" : e.mod === "academic" ? "📬 抓紧申请" : "🚀 抓紧投递")}
        ${trackControlHtml(e)}
        <button class="tbl-btn" data-act="ics" data-id="${esc(e.id)}">🗓️ 日历</button>
      </div>
    </article>`;
  }

  function renderDeadlinesView() {
    const allOpen = deadlineCandidates({ ignoreWindow: true, ignoreMod: true, ignoreCohort: true, ignoreCat: true, ignoreUnapplied: true });
    const unapplied = allOpen.filter((e) => !isSubmitted(e.id));
    const boxes = [
      { w: "week",     cls: "s-fresh",   n: unapplied.filter((e) => e.deadlineDays <= 1).length,                    l: "今/明截止（未投）" },
      { w: "week",     cls: "s-exam",    n: unapplied.filter((e) => DL_WINDOWS[0].match(e.deadlineDays)).length,    l: `本周 ${thisWeekRange}（未投）` },
      { w: "nextWeek", cls: "s-soon",    n: unapplied.filter((e) => DL_WINDOWS[1].match(e.deadlineDays)).length,    l: `下周 ${nextWeekRange}（未投）` },
      { w: "30",       cls: "s-score",   n: unapplied.filter((e) => e.deadlineDays <= 30).length,                   l: "近30天内（未投）" },
      { w: "all",      cls: "s-open",    n: unapplied.length,                                                       l: "全部待截止（未投）" },
      { w: "applied",  cls: "s-rolling", n: allOpen.length - unapplied.length,                                      l: "其中我已投递" },
    ];
    $("#dlStats").innerHTML = boxes.map((b) =>
      `<div class="stat ${b.cls} ${state.dlWindow === b.w ? "active" : ""}" data-dl-win="${b.w}"><b>${b.n}</b><span>${b.l}</span></div>`
    ).join("");

    // 范围 chips
    const winBase = deadlineCandidates({ ignoreWindow: true });
    $("#dlWindowChips").innerHTML = DL_WINDOWS.map((w) => {
      const cnt = winBase.filter((e) => w.match(e.deadlineDays)).length;
      return `<button class="chip ${state.dlWindow === w.id ? "active" : ""}" data-dl-win="${w.id}">${w.label}<small>${cnt}</small></button>`;
    }).join("");

    // 模块 chips
    const modBase = deadlineCandidates({ ignoreMod: true });
    $("#dlModChips").innerHTML = [
      { id: "", l: "全部模块" },
      { id: "civil", l: "🏛️ 考公考编" },
      { id: "company", l: "🏢 企业招聘" },
      { id: "academic", l: "🎓 高校科研" },
    ].map((m) => {
      const cnt = m.id ? modBase.filter((e) => e.mod === m.id).length : modBase.length;
      return `<button class="chip ${state.dlMod === m.id ? "active" : ""}" data-dl-mod="${m.id}">${m.l}<small>${cnt}</small></button>`;
    }).join("");

    // 届别 chips
    const cohBase = deadlineCandidates({ ignoreCohort: true });
    const cCounts = {};
    COHORT_ORDER.forEach((c) => (cCounts[c] = 0));
    cohBase.forEach((e) => e.cohorts.forEach((c) => (cCounts[c] = (cCounts[c] || 0) + 1)));
    $("#dlCohortChips").innerHTML = [`<button class="chip cohort-chip ${!state.cohort ? "active" : ""}" data-cohort="">全部届别</button>`]
      .concat(COHORT_ORDER.map((k) => `<button class="chip cohort-chip ${state.cohort === k ? "active" : ""}" data-cohort="${esc(k)}">${esc(k)}<small>${cCounts[k]}</small></button>`)).join("");

    // 类别 chips
    const catBase = deadlineCandidates({ ignoreCat: true });
    const cats = {};
    catBase.forEach((e) => (cats[e.category] = (cats[e.category] || 0) + 1));
    const catKeys = Object.keys(cats).sort((a, b) => (CAT_ORDER.indexOf(a) + 1 || 99) - (CAT_ORDER.indexOf(b) + 1 || 99));
    $("#dlCatChips").innerHTML = [`<button class="chip ${!state.cat ? "active" : ""}" data-cat="">全部</button>`]
      .concat(catKeys.map((k) => `<button class="chip ${state.cat === k ? "active" : ""}" data-cat="${esc(k)}">${esc(k)}<small>${cats[k]}</small></button>`)).join("");

    $("#dlProvinceSelect").value = state.prov;
    $("#dlIndustrySelect").value = state.industry;
    $("#dlDegreeSelect").value = state.degree;
    $("#dlUnappliedOnly").checked = state.dlUnappliedOnly;
    $("#dlOverseas").checked = state.overseasOnly;
    $("#dlPrev").checked = state.prevOnly;

    const list = deadlineCandidates();
    const winLabel = (DL_WINDOWS.find((w) => w.id === state.dlWindow) || DL_WINDOWS[0]).label;
    $("#dlResultInfo").textContent = `${winLabel} · 共 ${list.length} 条${state.dlUnappliedOnly ? "待投递" : ""} · 按剩余天数从紧到缓排序`;

    $$(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.layout === state.layout));
    if (state.layout === "table") {
      $("#dlTableContainer").hidden = false;
      $("#dlCardContainer").hidden = true;
      $("#dlCardContainer").innerHTML = "";
      $("#dlTableContainer").innerHTML = renderDeadlineTable(list);
    } else {
      $("#dlTableContainer").hidden = true;
      $("#dlTableContainer").innerHTML = "";
      $("#dlCardContainer").hidden = false;
      $("#dlCardContainer").innerHTML = list.length ? list.map(deadlineCardHtml).join("") : renderDeadlineTable([]);
    }
  }

  function exportDeadlinesCsv() {
    const list = deadlineCandidates();
    if (!list.length) return toast("当前没有可导出的截止记录");
    const headers = ["剩余天数", "截止日期", "截止阶段", "所属模块", "名称/企业/院校", "面向届别", "性质/类别", "行业/学科", "学历要求", "招聘岗位", "地点", "投递状态", "官方公告", "投递入口", "投递范围说明"];
    const rows = list.map((e) => [
      dlUrgencyText(e.deadlineDays), e.deadlineDateStr, e.deadlinePhase, MODULES[e.mod].label,
      e.title, e.cohorts.join("/"), e.company?.nature || e.category,
      e.company?.industry || (e.academic?.disciplines || []).join("/"),
      e.degree || e.academic?.degree || "", e.positions || "", e.locations.join("、") || e.province,
      stageLabel(e.id), e.links?.announcement || "", e.links?.registration || e.links?.announcement || "", e.eligibility || "",
    ]);
    const csv = "\uFEFF" + [headers, ...rows].map((r) => r.map(csvEsc).join(",")).join("\r\n");
    download(`职考日历-即将截止-${todayKey}.csv`, csv, "text/csv");
    toast(`已导出 ${list.length} 条即将截止记录`);
  }

  // ---------- 渲染：三大独立模块（考公考编 / 企业招聘 / 高校科研） ----------
  function renderModuleView() {
    const mod = state.mod;
    const modAll = state.items.filter((e) => e.mod === mod && matchQuery(e._hay, state.q));
    $("#modStats").innerHTML = statsHtml(modAll, false);
    $("#catLabel").textContent = MODULES[mod]?.catLabel || "类别";

    // 本模块最新自动抓取公告提醒条
    const modNews = state.news.filter((n) => n.mod === mod);
    const strip = $("#modNewsStrip");
    if (modNews.length) {
      strip.hidden = false;
      strip.innerHTML = `<div class="mod-news-head">
        <span>📡 <b>自动爬虫最新抓到的${MODULES[mod].label}公告</b>（共 ${modNews.length} 条，每日 07:30 / 19:30 自动刷新）</span>
        <button class="link-btn" data-open-news-mod="${mod}">查看全部 ${modNews.length} 条 →</button>
      </div>
      <div class="mod-news-list">${modNews.slice(0, 3).map((n) =>
        `<div class="mod-news-row"><span>${esc(n.date || "")}</span><a href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a><span>· ${esc(n.source || "")}</span></div>`
      ).join("")}</div>`;
    } else {
      strip.hidden = true;
      strip.innerHTML = "";
    }

    // 届别行（企业招聘、高校科研常显；考公考编隐藏）
    const showCohort = mod !== "civil";
    $("#cohortRow").classList.toggle("hidden", !showCohort);
    if (showCohort) {
      const cBase = filteredModuleItems({ ignoreCohort: true, ignoreStatus: true });
      const cCounts = {};
      COHORT_ORDER.forEach((c) => (cCounts[c] = 0));
      cBase.forEach((e) => e.cohorts.forEach((c) => (cCounts[c] = (cCounts[c] || 0) + 1)));
      $("#cohortChips").innerHTML = [`<button class="chip cohort-chip ${!state.cohort ? "active" : ""}" data-cohort="">全部届别</button>`]
        .concat(COHORT_ORDER.map((k) => `<button class="chip cohort-chip ${state.cohort === k ? "active" : ""}" data-cohort="${esc(k)}">${esc(k)}<small>${cCounts[k]}</small></button>`)).join("");
    }

    // 类别 / 性质行
    const catBase = filteredModuleItems({ ignoreCat: true, ignoreStatus: true });
    const cats = {};
    state.items.filter((e) => e.mod === mod).forEach((e) => (cats[e.category] = 0));
    catBase.forEach((e) => (cats[e.category] = (cats[e.category] || 0) + 1));
    const catKeys = Object.keys(cats).sort((a, b) => (CAT_ORDER.indexOf(a) + 1 || 99) - (CAT_ORDER.indexOf(b) + 1 || 99));
    $("#categoryChips").innerHTML = [`<button class="chip ${!state.cat ? "active" : ""}" data-cat="">全部</button>`]
      .concat(catKeys.map((k) => `<button class="chip ${state.cat === k ? "active" : ""}" data-cat="${esc(k)}">${esc(k)}<small>${cats[k]}</small></button>`)).join("");

    // 状态行
    const sBase = filteredModuleItems({ ignoreStatus: true });
    $("#statusChips").innerHTML = [`<button class="chip ${!state.status ? "active" : ""}" data-status="">全部</button>`]
      .concat(Object.entries(STATUS).map(([k, v]) => `<button class="chip ${state.status === k ? "active" : ""}" data-status="${k}">${v.label}<small>${sBase.filter((e) => e.status === k).length}</small></button>`)).join("");

    // 行业下拉仅在「企业招聘」模块显示，避免考公/高校页出现空筛选
    const showIndustry = mod === "company";
    $("#industryLabel").hidden = !showIndustry;
    $("#industrySelect").hidden = !showIndustry;
    $("#industrySelect").value = state.industry;
    $("#degreeSelect").value = state.degree;
    $("#chkOverseas").checked = state.overseasOnly;
    $("#chkPrev").checked = state.prevOnly;
    $("#chkFresh").checked = state.freshOnly;
    $("#sortSelect").value = state.sort;

    const list = sortItems(filteredModuleItems(), state.sort);
    const infoParts = [`${MODULES[mod].icon} ${MODULES[mod].label} · 共 ${list.length} 条`];
    if (state.cohort) infoParts.push(`届别：${state.cohort}`);
    if (state.cat) infoParts.push(`${MODULES[mod].catLabel}：${state.cat}`);
    if (showIndustry && state.industry) infoParts.push(`行业：${INDUSTRY_OPTS.find((o) => o.id === state.industry)?.label || state.industry}`);
    if (state.degree) infoParts.push(`学历：${DEGREE_OPTS.find((o) => o.id === state.degree)?.label || state.degree}`);
    if (state.q) infoParts.push(`关键词「${state.q}」`);
    infoParts.push("默认按每日更新倒序显示，支持横向滚动查看全部列");
    $("#resultInfo").textContent = infoParts.join(" · ");

    $$(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.layout === state.layout));
    if (state.layout === "table") {
      $("#tableContainer").hidden = false;
      $("#cardContainer").hidden = true;
      $("#cardContainer").innerHTML = "";
      $("#tableContainer").innerHTML =
        mod === "company" ? renderCompanyTable(list) :
        mod === "academic" ? renderAcademicTable(list) :
        renderCivilTable(list);
    } else {
      $("#tableContainer").hidden = true;
      $("#tableContainer").innerHTML = "";
      $("#cardContainer").hidden = false;
      $("#cardContainer").innerHTML = list.length ? list.map(cardHtml).join("") : emptyHtml();
    }
  }

  // ---------- 渲染：我的投递列表（本地进度追踪） ----------
  function renderTrackerView() {
    const trackedIds = Object.keys(state.tracker);
    const tracked = trackedIds
      .map((id) => {
        const e = state.items.find((x) => x.id === id);
        return e ? { e, rec: state.tracker[id] } : null;
      })
      .filter(Boolean)
      .filter(({ e }) => matchQuery(e._hay, state.q));

    const countStage = (sid) => tracked.filter((x) => x.rec.stage === sid).length;
    $("#trackerStats").innerHTML = [
      { id: "", cls: "s-track", l: "全部投递", n: tracked.length },
      { id: "todo", cls: "s-soon", l: "待投递", n: countStage("todo") },
      { id: "applied", cls: "s-open", l: "已投递/报名", n: countStage("applied") },
      { id: "test", cls: "s-exam", l: "笔试/测评", n: countStage("test") },
      { id: "interview", cls: "s-score", l: "面试/考核", n: countStage("interview") },
      { id: "offer", cls: "s-rolling", l: "Offer/录用", n: countStage("offer") },
    ].map((s) => `<div class="stat ${s.cls} ${state.trackerStage === s.id ? "active" : ""}" data-tstage="${s.id}"><b>${s.n}</b><span>${s.l}</span></div>`).join("");

    $("#trackerFilterChips").innerHTML = [`<button class="chip ${!state.trackerStage ? "active" : ""}" data-tstage="">全部<small>${tracked.length}</small></button>`]
      .concat(TRACK_STAGES.map((s) => `<button class="chip ${state.trackerStage === s.id ? "active" : ""}" data-tstage="${s.id}">${s.label}<small>${countStage(s.id)}</small></button>`)).join("");

    const shown = state.trackerStage ? tracked.filter((x) => x.rec.stage === state.trackerStage) : tracked;
    if (!shown.length) {
      $("#trackerTableWrap").innerHTML = `<div class="empty">📌 投递清单还是空的。<br>在「考公考编」「企业招聘」「高校科研」表格第 10 列点 <b>＋ 加入投递</b>，即可在本机追踪网申、笔试、面试与 Offer 进度。</div>`;
      return;
    }

    $("#trackerTableWrap").innerHTML = `<table class="excel-table">
      <thead><tr>
        <th>所属模块</th><th>名称 / 企业 / 院校</th><th>届别 / 类别</th><th>截止日期</th><th>投递进度（可随时改）</th><th>个人备注（自动存本机）</th><th>官方公告</th><th>投递入口</th><th>操作</th>
      </tr></thead>
      <tbody>${shown.map(({ e, rec }) => `<tr>
        <td class="col-short"><span class="tag">${MODULES[e.mod].icon} ${MODULES[e.mod].label}</span></td>
        <td class="col-name"><span class="cell-title" data-act="detail" data-id="${esc(e.id)}">${esc(e.title)}</span></td>
        <td class="col-mid"><div class="tags"><span class="tag cat">${esc(e.category)}</span>${e.cohorts.map((c) => `<span class="tag ${/实习/.test(c) ? "intern" : "cohort"}">${esc(c)}</span>`).join("")}</div></td>
        <td class="col-date">${deadlineCellHtml(e)}</td>
        <td class="col-btn">${trackControlHtml(e)}</td>
        <td class="col-note"><input type="text" value="${esc(rec.note || "")}" placeholder="记一下岗位/内推/笔试时间..." data-act="track-note" data-id="${esc(e.id)}" /></td>
        <td class="col-btn">${annBtnHtml(e)}</td>
        <td class="col-btn">${applyBtnHtml(e, "🚀 前往")}</td>
        <td class="col-btn"><button class="tbl-btn del" data-act="track-del" data-id="${esc(e.id)}">移除</button></td>
      </tr>`).join("")}</tbody></table>`;
  }

  // ---------- 渲染：每日公告 ----------
  const NEWS_PAGE = 40;
  function renderNewsView() {
    const matched = state.news.filter((n) => matchQuery(n._hay, state.q));
    $("#newsModChips").innerHTML = [
      { id: "", l: `全部 (${matched.length})` },
      { id: "civil", l: `🏛️ 考公考编 (${matched.filter((n) => n.mod === "civil").length})` },
      { id: "company", l: `🏢 企业招聘 (${matched.filter((n) => n.mod === "company").length})` },
      { id: "academic", l: `🎓 高校科研 (${matched.filter((n) => n.mod === "academic").length})` },
    ].map((m) => `<button class="chip ${state.newsMod === m.id ? "active" : ""}" data-news-mod="${m.id}">${m.l}</button>`).join("");

    const list = state.newsMod ? matched.filter((n) => n.mod === state.newsMod) : matched;
    const page = list.slice(0, state.newsPage * NEWS_PAGE);
    $("#newsList").innerHTML = page.length ? page.map((n) => {
      const ex = n.extracted && Object.keys(n.extracted).length
        ? `<div class="news-extract">🤖 自动识别：${Object.entries(n.extracted).map(([k, v]) => `${esc(k)} ${esc(v)}`).join("；")}</div>` : "";
      const cTags = (n.cohorts || []).map((c) => `<span class="tag ${/实习/.test(c) ? "intern" : "cohort"}">${esc(c)}</span>`).join("");
      return `<div class="news-item">
        <span class="news-date">${esc(n.date || "")}</span>
        <div class="news-body">
          <a href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a>
          <div class="tags" style="margin-top:4px">${n.category ? `<span class="tag cat">${esc(n.category)}</span>` : ""}${cTags}${n.province ? `<span class="tag">📍${esc(n.province)}</span>` : ""}<span class="tag">来源：${esc(n.source || "")}</span></div>
          ${ex}
        </div></div>`;
    }).join("") : `<div class="empty">当前条件下暂无匹配公告。</div>`;
    $("#newsMore").hidden = list.length <= page.length;
  }

  // ---------- 渲染：官方入口 ----------
  const SRC_GROUP_ORDER = ["国家级", "省级", "央企国企", "银行金融", "私企校招", "外企校招", "高校科研", "其他"];
  function renderSourcesView() {
    const matched = state.sources.filter((s) =>
      matchQuery([s.name, s.province, s.category, s.group, s.industry].join(" ").toLowerCase(), state.q));
    const counts = {};
    matched.forEach((s) => { const g = s.group || "其他"; counts[g] = (counts[g] || 0) + 1; });
    const availGroups = Object.keys(counts).sort((a, b) => (SRC_GROUP_ORDER.indexOf(a) + 1 || 99) - (SRC_GROUP_ORDER.indexOf(b) + 1 || 99));

    $("#sourceGroupChips").innerHTML = [`<button class="chip ${!state.srcGroup ? "active" : ""}" data-src-group="">全部<small>${matched.length}</small></button>`]
      .concat(availGroups.map((g) => `<button class="chip ${state.srcGroup === g ? "active" : ""}" data-src-group="${esc(g)}">${esc(g)}<small>${counts[g]}</small></button>`)).join("");

    const shownGroups = state.srcGroup && counts[state.srcGroup] ? [state.srcGroup] : availGroups;
    const byGroup = {};
    matched.forEach((s) => { const g = s.group || "其他"; (byGroup[g] = byGroup[g] || []).push(s); });

    $("#sourceList").innerHTML = shownGroups.map((g) => `<div class="source-group"><h3>${esc(g)}（${byGroup[g].length}）</h3><div class="source-grid">` +
      byGroup[g].map((s) => `<a class="source-item" href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">
        <span>${s.province && g === "省级" ? `【${esc(s.province)}】` : ""}${esc(s.name)}${s.industry ? ` <span class="tag">${esc(s.industry)}</span>` : ""}${s.crawl?.enabled ? ` <span class="tag verified">自动采集</span>` : ""}</span>
        <small>${esc(s.url)}</small>
      </a>`).join("") +
      `</div></div>`).join("") || `<div class="empty">没有匹配的官方入口。</div>`;
  }

  // ---------- 详情弹窗 ----------
  function openDetail(id) {
    const e = state.items.find((x) => x.id === id);
    if (!e) return;
    const st = STATUS[e.status];
    const rows = [
      ["状态", `<span class="status ${st.cls}">${st.label}</span>`],
      ["更新日期", updatedCellHtml(e)],
      ["所属模块", `${MODULES[e.mod].icon} ${MODULES[e.mod].label} · ${esc(e.company?.nature || e.category)}`],
      e.cohorts.length && ["面向届别", e.cohorts.map((c) => `<span class="tag ${/实习/.test(c) ? "intern" : "cohort"}">${esc(c)}</span>`).join(" ")],
      e.organization && ["单位 / 企业 / 院校", esc(e.organization)],
      e.company?.industry && ["所属行业", esc(e.company.industry)],
      e.company?.size && ["企业规模", esc(e.company.size)],
      e.degree && ["学历要求", esc(e.degree)],
      e.positions && ["招聘岗位", esc(e.positions)],
      ["岗位地点", esc(e.locations.length ? e.locations.join("、") : e.province)],
      e.academic?.disciplines?.length && ["学科方向", esc(e.academic.disciplines.join("、"))],
      e.academic?.package && ["资助 / 待遇", esc(e.academic.package)],
      e.eligibility && ["投递范围（海外/往届）", esc(e.eligibility)],
      e.published && ["公告发布", esc(fmtDate(e.published))],
      ["数据状态", e.verified ? "✔ 已对照官方原文核实" : "⚠ 待核实（请以官方公告为准）"],
    ].filter(Boolean);

    const tl = e.schedule.map((p) => {
      let cls = "";
      if (p._s || p._e) cls = p._e < today ? "past" : (!p._s || p._s <= today ? "now" : "");
      return `<li class="${cls}"><span class="tl-name">${esc(p.name)}</span><span>${fmtRange(p)}</span></li>`;
    }).join("");

    $("#detailContent").innerHTML = `
      <h2>${esc(e.title)}</h2>
      <table class="detail-table">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("")}</table>
      <h3 style="font-size:14.5px;margin:14px 0 6px">📅 完整时间节点</h3>
      <ul class="timeline">${tl}</ul>
      ${e.note ? `<p class="detail-note">📝 ${esc(e.note)}</p>` : ""}
      <div class="card-actions" style="margin-top:14px">
        ${annBtnHtml(e)}
        ${applyBtnHtml(e, e.mod === "civil" ? "✍️ 报名入口" : e.mod === "academic" ? "📬 申请入口" : "🚀 投递入口")}
        ${trackControlHtml(e)}
        <button class="tbl-btn" data-act="ics" data-id="${esc(e.id)}">🗓️ 加入日历</button>
        <button class="tbl-btn" data-act="share" data-id="${esc(e.id)}">🔗 复制链接</button>
        <a class="tbl-btn" href="${esc(issueUrl(e))}" target="_blank" rel="noopener">✏️ 纠错</a>
      </div>`;
    const dlg = $("#detailDialog");
    if (!dlg.open) dlg.showModal();
    setHash({ exam: id });
  }

  // ---------- 跨浏览器同步链接（方式 A：纯前端 Hash 压缩编码，不经过服务器） ----------
  const STAGE_IDS = TRACK_STAGES.map((s) => s.id);
  const b64uEncode = (bytes) => {
    let bin = "";
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  const b64uDecode = (str) => {
    const padStr = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
    const bin = atob(padStr);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  async function encodeSyncPayload(obj) {
    const raw = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream !== "undefined") {
      const cs = new CompressionStream("deflate-raw");
      const writer = cs.writable.getWriter();
      writer.write(raw);
      writer.close();
      const buf = new Uint8Array(await new Response(cs.readable).arrayBuffer());
      return "z." + b64uEncode(buf);
    }
    return "p." + b64uEncode(raw);
  }
  async function decodeSyncPayload(token) {
    if (!token || typeof token !== "string") return null;
    const isZip = token.startsWith("z.");
    const body = isZip || token.startsWith("p.") ? token.slice(2) : token;
    const bytes = b64uDecode(body);
    let text;
    if (isZip) {
      if (typeof DecompressionStream === "undefined") throw new Error("当前浏览器不支持解压");
      const ds = new DecompressionStream("deflate-raw");
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      text = await new Response(ds.readable).text();
    } else {
      text = new TextDecoder().decode(bytes);
    }
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== "object" || !Array.isArray(obj.t)) return null;
    const entries = {};
    for (const row of obj.t) {
      if (!Array.isArray(row) || typeof row[0] !== "string" || !row[0] || row[0].length > 100) continue;
      const stage = STAGE_IDS[Number(row[1])] || (STAGE_IDS.includes(row[1]) ? row[1] : "todo");
      entries[row[0]] = {
        stage,
        note: typeof row[2] === "string" ? row[2].slice(0, 500) : "",
        addedAt: typeof row[3] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row[3]) ? row[3] : todayKey,
      };
    }
    const theme = obj.th === "dark" || obj.th === "light" ? obj.th : null;
    return { entries, theme };
  }

  async function copySyncLink() {
    const keys = Object.keys(state.tracker);
    if (!keys.length) return toast("投递清单为空，先加入几条记录再生成同步链接");
    const payload = {
      v: 1,
      th: document.documentElement.dataset.theme || "light",
      t: keys.map((id) => {
        const rec = state.tracker[id];
        return [id, Math.max(0, STAGE_IDS.indexOf(rec.stage)), rec.note || "", rec.addedAt || todayKey];
      }),
    };
    try {
      const token = await encodeSyncPayload(payload);
      const url = `${location.origin}${location.pathname}#sync=${token}`;
      const ok = await navigator.clipboard?.writeText(url).then(() => true, () => false);
      if (ok) {
        toast(url.length > 4000
          ? "同步链接已复制（记录较多链接偏长，建议发到电脑浏览器打开）"
          : "同步链接已复制！发给自己并在其他浏览器打开即可恢复（勿公开分享）");
      } else {
        prompt("请复制下面这条同步链接（仅限本人跨浏览器使用，勿公开分享）：", url);
      }
    } catch (err) {
      console.error(err);
      toast("生成同步链接失败");
    }
  }

  let pendingSync = null;
  async function checkIncomingSync(token) {
    if (!token) return;
    // 立刻清理地址栏中的 #sync=...，防止刷新重复弹窗或误分享
    setHash();
    try {
      const data = await decodeSyncPayload(token);
      if (!data || !Object.keys(data.entries).length) return toast("同步链接中没有有效记录");
      pendingSync = data;
      const ids = Object.keys(data.entries);
      const curCount = Object.keys(state.tracker).length;
      const preview = ids.slice(0, 6).map((id) => {
        const item = state.items.find((x) => x.id === id);
        const st = TRACK_STAGES.find((s) => s.id === data.entries[id].stage) || TRACK_STAGES[0];
        return `<li><span>${esc(item ? item.title : id)}</span><span class="tag">${st.label}</span></li>`;
      }).join("") + (ids.length > 6 ? `<li class="muted">…… 还有 ${ids.length - 6} 条记录</li>` : "");

      $("#syncContent").innerHTML = `
        <h2>🔗 检测到跨浏览器同步数据</h2>
        <p class="hint" style="margin:4px 0">此同步链接包含 <b>${ids.length} 条</b>投递记录${curCount ? `（当前浏览器已有 ${curCount} 条）` : ""}：</p>
        <ul class="sync-preview">${preview}</ul>
        <p class="hint" style="margin:6px 0">🔒 所有数据仅在你的浏览器本地解码，未经过任何服务器。</p>
        <div class="sync-actions">
          <button class="btn primary" data-sync-apply="merge">✅ 合并到现有记录（推荐）</button>
          <button class="btn" data-sync-apply="replace">🔄 完全覆盖现有记录</button>
          <button class="btn" data-sync-apply="cancel">取消</button>
        </div>`;
      const dlg = $("#syncDialog");
      if (!dlg.open) dlg.showModal();
    } catch (err) {
      console.warn("同步链接解析失败", err);
      toast("同步链接格式无效或已损坏");
    }
  }

  function applySync(mode) {
    const dlg = $("#syncDialog");
    if (mode === "cancel" || !pendingSync) {
      pendingSync = null;
      if (dlg.open) dlg.close();
      return;
    }
    if (mode === "replace") {
      state.tracker = { ...pendingSync.entries };
    } else {
      state.tracker = { ...state.tracker, ...pendingSync.entries };
    }
    if (pendingSync.theme) {
      document.documentElement.dataset.theme = pendingSync.theme;
      localStorage.setItem(THEME_KEY, pendingSync.theme);
    }
    const n = Object.keys(pendingSync.entries).length;
    pendingSync = null;
    saveTracker();
    state.mod = "tracker";
    setHash();
    render();
    if (dlg.open) dlg.close();
    toast(mode === "replace" ? `已覆盖恢复 ${n} 条投递记录` : `已成功合并 ${n} 条投递记录`);
  }

  // ---------- 导出 CSV（UTF-8 BOM，Windows Excel 直接打开不乱码）与 ICS ----------
  const csvEsc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  function exportCurrentCsv() {
    const list = sortItems(filteredModuleItems(), state.sort);
    if (!list.length) return toast("当前没有可导出的数据");
    let headers, rows;
    if (state.mod === "company") {
      headers = ["更新日期", "网申开始日期", "企业名称", "面向届别", "官方公告链接", "企业性质", "行业", "学历要求", "招聘岗位", "岗位地点", "投递进度", "投递入口链接", "网申截止日期", "企业规模", "投递范围说明（海外/往届）"];
      rows = list.map((e) => [
        e.updatedStr, e.regStartText, e.organization || e.title, e.cohorts.join("/"),
        e.links?.announcement || "", e.company?.nature || e.category, e.company?.industry || "",
        e.degree || "", e.positions || "", e.locations.join("、") || e.province,
        stageLabel(e.id), e.links?.registration || e.links?.announcement || "",
        e.regEndText, e.company?.size || "", e.eligibility || "",
      ]);
    } else if (state.mod === "academic") {
      headers = ["更新日期", "申请开始", "院校/院所", "岗位类型", "学科方向", "学历要求", "招聘岗位/项目", "地点", "投递进度", "官方公告", "申请入口", "申请截止", "资助/待遇", "申请范围说明"];
      rows = list.map((e) => [
        e.updatedStr, e.regStartText, e.organization || e.title, e.category,
        (e.academic?.disciplines || []).join("/"), e.degree || "", e.positions || "",
        e.locations.join("、") || e.province, stageLabel(e.id),
        e.links?.announcement || "", e.links?.registration || "", e.regEndText,
        e.academic?.package || "", e.eligibility || "",
      ]);
    } else {
      headers = ["更新日期", "报名开始", "考试名称", "类别", "地区", "招录单位", "学历要求", "笔试时间", "投递进度", "官方公告", "报名入口", "报名截止", "成绩公布", "报考范围说明"];
      rows = list.map((e) => [
        e.updatedStr, e.regStartText, e.title, e.category, e.province, e.organization || "",
        e.degree || "", e.examText, stageLabel(e.id),
        e.links?.announcement || "", e.links?.registration || "", e.regEndText,
        e.scoreText, e.eligibility || "",
      ]);
    }
    const csv = "\uFEFF" + [headers, ...rows].map((r) => r.map(csvEsc).join(",")).join("\r\n");
    download(`职考日历-${MODULES[state.mod].label}-${todayKey}.csv`, csv, "text/csv");
    toast(`已导出 ${list.length} 条记录到 CSV（Excel 可直接打开）`);
  }

  function exportTrackerCsv() {
    const tracked = Object.keys(state.tracker).map((id) => ({ e: state.items.find((x) => x.id === id), rec: state.tracker[id] })).filter((x) => x.e);
    if (!tracked.length) return toast("投递清单为空");
    const headers = ["所属模块", "名称/企业/院校", "届别", "类别", "投递进度", "个人备注", "截止日期", "官方公告", "投递入口"];
    const rows = tracked.map(({ e, rec }) => [
      MODULES[e.mod].label, e.title, e.cohorts.join("/"), e.category,
      (TRACK_STAGES.find((s) => s.id === rec.stage) || TRACK_STAGES[0]).label,
      rec.note || "", e.regEndText, e.links?.announcement || "", e.links?.registration || "",
    ]);
    const csv = "\uFEFF" + [headers, ...rows].map((r) => r.map(csvEsc).join(",")).join("\r\n");
    download(`我的投递进度表-${todayKey}.csv`, csv, "text/csv");
    toast(`已导出 ${tracked.length} 条投递进度`);
  }

  function stageLabel(id) {
    const rec = state.tracker[id];
    if (!rec) return "未加入";
    return (TRACK_STAGES.find((s) => s.id === rec.stage) || TRACK_STAGES[0]).label;
  }

  function icsFor(exams) {
    const fmt = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const escI = (s) => String(s || "").replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//gongkao-calendar//CN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:职考日历"];
    let count = 0;
    exams.forEach((e) => e.schedule.forEach((p, i) => {
      if (!p._s && !p._e) return;
      const startD = p._s || p._e;
      const end = new Date(p._e.getFullYear(), p._e.getMonth(), p._e.getDate() + 1);
      const url = safeUrl(e.links?.announcement) || "";
      const cTag = e.cohorts.length ? `[${e.cohorts.join("/")}]` : "";
      lines.push("BEGIN:VEVENT",
        `UID:${e.id}-${i}@gongkao-calendar`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${fmt(startD)}`, `DTEND;VALUE=DATE:${fmt(end)}`,
        `SUMMARY:${escI(`【${p.name}】${cTag}${e.title}`)}`,
        `DESCRIPTION:${escI(`${e.title}\n${p.name}：${p.start ? (p.end ? `${p.start} 至 ${p.end}` : p.start) : `截止至 ${p.end}`}\n官方链接：${url}`)}`,
        url ? `URL:${url}` : "",
        "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${escI("明天：" + p.name + " - " + e.title)}`, "END:VALARM",
        "END:VEVENT");
      count++;
    }));
    lines.push("END:VCALENDAR");
    return { text: lines.filter(Boolean).join("\r\n"), count };
  }

  function download(name, text, type = "text/calendar") {
    const blob = new Blob([text], { type: `${type};charset=utf-8` });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function issueUrl(e) {
    const body = `名称：${e.title}\nID：${e.id}\n模块：${e.mod}\n\n问题描述：\n\n正确信息及官方来源链接：\n`;
    return `${CFG.repoUrl}/issues/new?title=${encodeURIComponent("[纠错] " + e.title)}&body=${encodeURIComponent(body)}`;
  }

  // ---------- 地区下拉 & URL Hash ----------
  function renderFilterSelects() {
    const PROVS = ["全国", "多省", "海外/港澳台", "北京", "天津", "河北", "山西", "内蒙古", "辽宁", "吉林", "黑龙江", "上海", "江苏", "浙江", "安徽", "福建", "江西", "山东", "河南", "湖北", "湖南", "广东", "广西", "海南", "重庆", "四川", "贵州", "云南", "西藏", "陕西", "甘肃", "青海", "宁夏", "新疆"];
    const provHtml = `<option value="">全部地区</option>` + PROVS.map((p) => `<option ${state.prov === p ? "selected" : ""}>${p}</option>`).join("");
    const indHtml = `<option value="">全部行业</option>` + INDUSTRY_OPTS.map((o) => `<option value="${o.id}" ${state.industry === o.id ? "selected" : ""}>${o.label}</option>`).join("");
    const degHtml = `<option value="">全部学历</option>` + DEGREE_OPTS.map((o) => `<option value="${o.id}" ${state.degree === o.id ? "selected" : ""}>${o.label}</option>`).join("");
    $("#provinceSelect").innerHTML = provHtml;
    $("#industrySelect").innerHTML = indHtml;
    $("#degreeSelect").innerHTML = degHtml;
    $("#dlProvinceSelect").innerHTML = provHtml;
    $("#dlIndustrySelect").innerHTML = indHtml;
    $("#dlDegreeSelect").innerHTML = degHtml;
  }

  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    state.mod = p.get("mod") || "calendar";
    state.q = p.get("q") || "";
    state.cohort = p.get("cohort") || "";
    state.cat = p.get("cat") || "";
    state.status = p.get("status") || "";
    state.prov = p.get("prov") || "";
    state.industry = p.get("ind") || "";
    state.degree = p.get("deg") || "";
    if (p.get("layout")) state.layout = p.get("layout");
    return p;
  }

  function setHash(extra = {}) {
    const p = new URLSearchParams();
    if (state.mod !== "calendar") p.set("mod", state.mod);
    if (state.q) p.set("q", state.q);
    if (state.cohort) p.set("cohort", state.cohort);
    if (state.cat) p.set("cat", state.cat);
    if (state.status) p.set("status", state.status);
    if (state.prov) p.set("prov", state.prov);
    if (state.industry) p.set("ind", state.industry);
    if (state.degree) p.set("deg", state.degree);
    if (state.layout !== "table") p.set("layout", state.layout);
    Object.entries(extra).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    history.replaceState(null, "", s ? `#${s}` : location.pathname + location.search);
  }

  // ---------- 总渲染 ----------
  function updateNavBadges() {
    const weekUnapplied = state.items.filter((e) => e.deadlineDays !== null && e.deadlineDays >= 0 && e.deadlineDays <= daysToWeekEnd && !isSubmitted(e.id)).length;
    $("#cnt-calendar").textContent = `${state.items.length} 条`;
    $("#cnt-deadlines").textContent = `${weekUnapplied} 待投`;
    $("#cnt-civil").textContent = state.items.filter((e) => e.mod === "civil").length;
    $("#cnt-company").textContent = state.items.filter((e) => e.mod === "company").length;
    $("#cnt-academic").textContent = state.items.filter((e) => e.mod === "academic").length;
    $("#cnt-tracker").textContent = Object.keys(state.tracker).length;
    $("#cnt-news").textContent = state.news.length;
    $("#cnt-sources").textContent = state.sources.length;
  }

  function render() {
    updateNavBadges();
    $$(".mod-btn").forEach((b) => b.classList.toggle("active", b.dataset.mod === state.mod));

    const isDataMod = ["civil", "company", "academic"].includes(state.mod);
    $("#view-calendar").classList.toggle("active", state.mod === "calendar");
    $("#view-deadlines").classList.toggle("active", state.mod === "deadlines");
    $("#view-module").classList.toggle("active", isDataMod);
    $("#view-tracker").classList.toggle("active", state.mod === "tracker");
    $("#view-news").classList.toggle("active", state.mod === "news");
    $("#view-sources").classList.toggle("active", state.mod === "sources");

    if (state.mod === "calendar") renderCalendarView();
    if (state.mod === "deadlines") renderDeadlinesView();
    if (isDataMod) renderModuleView();
    if (state.mod === "tracker") renderTrackerView();
    if (state.mod === "news") renderNewsView();
    if (state.mod === "sources") renderSourcesView();
  }

  function switchMod(mod) {
    state.mod = mod;
    state.cat = "";
    state.status = "";
    state.cohort = "";
    state.industry = "";
    state.degree = "";
    state.overseasOnly = false;
    state.prevOnly = false;
    state.freshOnly = false;
    setHash();
    render();
  }

  // ---------- 事件绑定 ----------
  function bind() {
    let timer;
    $("#searchInput").addEventListener("input", (ev) => {
      clearTimeout(timer);
      timer = setTimeout(() => { state.q = ev.target.value.trim(); state.newsPage = 1; setHash(); render(); }, 150);
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
        ev.preventDefault(); $("#searchInput").focus();
      }
    });

    $("#moduleNav").addEventListener("click", (ev) => {
      const b = ev.target.closest(".mod-btn"); if (!b) return;
      switchMod(b.dataset.mod);
    });

    // 日历总表事件
    $("#calPrev").addEventListener("click", () => { state.calMonth = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() - 1, 1); renderCalendarView(); });
    $("#calNext").addEventListener("click", () => { state.calMonth = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() + 1, 1); renderCalendarView(); });
    $("#calToday").addEventListener("click", () => { state.calMonth = null; state.calSelected = todayKey; renderCalendarView(); });
    $("#calendar").addEventListener("click", (ev) => {
      const c = ev.target.closest(".cal-cell"); if (!c) return;
      state.calSelected = c.dataset.day; renderCalendarView();
    });
    $("#calModuleChips").addEventListener("click", (ev) => {
      const c = ev.target.closest(".chip"); if (!c) return;
      state.calMod = c.dataset.calMod; renderCalendarView();
    });
    $("#globalStats").addEventListener("click", (ev) => {
      const s = ev.target.closest(".stat"); if (!s) return;
      if (s.dataset.stat === "tracker") switchMod("tracker");
    });

    // 本周截止模块筛选事件
    $("#dlModChips").addEventListener("click", (ev) => {
      const c = ev.target.closest(".chip"); if (!c) return;
      state.dlMod = c.dataset.dlMod; state.cat = ""; renderDeadlinesView();
    });
    $("#dlCohortChips").addEventListener("click", (ev) => {
      const c = ev.target.closest(".chip"); if (!c) return;
      state.cohort = c.dataset.cohort; setHash(); renderDeadlinesView();
    });
    $("#dlCatChips").addEventListener("click", (ev) => {
      const c = ev.target.closest(".chip"); if (!c) return;
      state.cat = c.dataset.cat; setHash(); renderDeadlinesView();
    });
    $("#dlProvinceSelect").addEventListener("change", (ev) => { state.prov = ev.target.value; setHash(); renderDeadlinesView(); });
    $("#dlIndustrySelect").addEventListener("change", (ev) => { state.industry = ev.target.value; setHash(); renderDeadlinesView(); });
    $("#dlDegreeSelect").addEventListener("change", (ev) => { state.degree = ev.target.value; setHash(); renderDeadlinesView(); });
    $("#dlUnappliedOnly").addEventListener("change", (ev) => { state.dlUnappliedOnly = ev.target.checked; renderDeadlinesView(); });
    $("#dlOverseas").addEventListener("change", (ev) => { state.overseasOnly = ev.target.checked; renderDeadlinesView(); });
    $("#dlPrev").addEventListener("change", (ev) => { state.prevOnly = ev.target.checked; renderDeadlinesView(); });
    $("#dlResetFilters").addEventListener("click", () => {
      Object.assign(state, { q: "", dlWindow: "week", dlMod: "", dlUnappliedOnly: true, cohort: "", cat: "", prov: "", industry: "", degree: "", overseasOnly: false, prevOnly: false });
      $("#searchInput").value = ""; renderFilterSelects(); setHash(); renderDeadlinesView();
    });
    $("#exportDlCsvBtn").addEventListener("click", exportDeadlinesCsv);

    // 模块筛选器事件
    $("#cohortChips").addEventListener("click", (ev) => {
      const c = ev.target.closest(".chip"); if (!c) return;
      state.cohort = c.dataset.cohort; setHash(); render();
    });
    $("#categoryChips").addEventListener("click", (ev) => {
      const c = ev.target.closest(".chip"); if (!c) return;
      state.cat = c.dataset.cat; setHash(); render();
    });
    $("#statusChips").addEventListener("click", (ev) => {
      const c = ev.target.closest(".chip"); if (!c) return;
      state.status = c.dataset.status; setHash(); render();
    });
    $("#modStats").addEventListener("click", (ev) => {
      const s = ev.target.closest(".stat"); if (!s) return;
      const k = s.dataset.stat;
      if (k === "fresh") state.freshOnly = !state.freshOnly;
      else state.status = state.status === k ? "" : k;
      setHash(); render();
    });
    $("#provinceSelect").addEventListener("change", (ev) => { state.prov = ev.target.value; setHash(); render(); });
    $("#industrySelect").addEventListener("change", (ev) => { state.industry = ev.target.value; setHash(); render(); });
    $("#degreeSelect").addEventListener("change", (ev) => { state.degree = ev.target.value; setHash(); render(); });
    $("#sortSelect").addEventListener("change", (ev) => { state.sort = ev.target.value; render(); });
    $("#chkOverseas").addEventListener("change", (ev) => { state.overseasOnly = ev.target.checked; render(); });
    $("#chkPrev").addEventListener("change", (ev) => { state.prevOnly = ev.target.checked; render(); });
    $("#chkFresh").addEventListener("change", (ev) => { state.freshOnly = ev.target.checked; render(); });
    $("#resetFilters").addEventListener("click", () => {
      Object.assign(state, { q: "", cohort: "", cat: "", status: "", prov: "", industry: "", degree: "", overseasOnly: false, prevOnly: false, freshOnly: false, sort: "updated" });
      $("#searchInput").value = ""; renderFilterSelects(); setHash(); render();
    });
    $$(".seg-btn").forEach((b) => b.addEventListener("click", () => { state.layout = b.dataset.layout; setHash(); render(); }));
    $("#exportCsvBtn").addEventListener("click", exportCurrentCsv);

    // 表格列头排序
    $("#tableContainer").addEventListener("click", (ev) => {
      const th = ev.target.closest("th[data-sort]"); if (!th) return;
      state.sort = th.dataset.sort;
      $("#sortSelect").value = state.sort;
      renderModuleView();
    });

    // 我的投递筛选与导出
    const onTrackerFilter = (ev) => {
      const el = ev.target.closest("[data-tstage]"); if (!el) return;
      state.trackerStage = state.trackerStage === el.dataset.tstage ? "" : el.dataset.tstage;
      renderTrackerView();
    };
    $("#trackerStats").addEventListener("click", onTrackerFilter);
    $("#trackerFilterChips").addEventListener("click", (ev) => {
      const el = ev.target.closest("[data-tstage]"); if (!el) return;
      state.trackerStage = el.dataset.tstage; renderTrackerView();
    });
    $("#copySyncLink").addEventListener("click", copySyncLink);
    $("#exportTrackerCsv").addEventListener("click", exportTrackerCsv);
    $("#exportTrackerIcs").addEventListener("click", () => {
      const list = Object.keys(state.tracker).map((id) => state.items.find((x) => x.id === id)).filter(Boolean);
      if (!list.length) return toast("投递清单为空");
      const { text, count } = icsFor(list);
      if (!count) return toast("当前投递项均为常年滚动/暂无具体日期，无法生成日历节点");
      download("我的投递日程.ics", text);
      toast(`已导出 ${count} 个日程节点（打开 .ics 即可导入系统日历）`);
    });
    $("#syncDialog").addEventListener("click", (ev) => {
      if (ev.target.id === "syncDialog") { applySync("cancel"); return; }
      const b = ev.target.closest("[data-sync-apply]");
      if (b) applySync(b.dataset.syncApply);
    });
    window.addEventListener("hashchange", () => {
      const sp = new URLSearchParams(location.hash.slice(1)).get("sync");
      if (sp) checkIncomingSync(sp);
    });

    // 公告 & 入口分组
    $("#newsModChips").addEventListener("click", (ev) => {
      const c = ev.target.closest(".chip"); if (!c) return;
      state.newsMod = c.dataset.newsMod; state.newsPage = 1; renderNewsView();
    });
    $("#newsMore").addEventListener("click", () => { state.newsPage++; renderNewsView(); });
    $("#sourceGroupChips").addEventListener("click", (ev) => {
      const c = ev.target.closest(".chip"); if (!c) return;
      state.srcGroup = c.dataset.srcGroup; renderSourcesView();
    });

    // 全局事件委托：详情、加入投递、修改进度、移除、日历导出、跨模块跳转
    document.addEventListener("click", (ev) => {
      const dlWin = ev.target.closest("[data-dl-win]");
      if (dlWin) {
        const w = dlWin.dataset.dlWin;
        if (w === "applied") { state.dlUnappliedOnly = false; state.dlWindow = "all"; }
        else state.dlWindow = w;
        renderDeadlinesView();
        return;
      }
      const openNewsMod = ev.target.closest("[data-open-news-mod]");
      if (openNewsMod) {
        state.newsMod = openNewsMod.dataset.openNewsMod;
        state.newsPage = 1;
        switchMod("news");
        return;
      }
      const jump = ev.target.closest("[data-jump]");
      if (jump) { switchMod(jump.dataset.jump); return; }

      const el = ev.target.closest("[data-act]");
      if (!el) return;
      const id = el.dataset.id;
      const e = state.items.find((x) => x.id === id);
      switch (el.dataset.act) {
        case "detail": ev.preventDefault(); openDetail(id); break;
        case "track-add":
          state.tracker[id] = { stage: "todo", note: "", addedAt: todayKey };
          saveTracker(); toast("已加入「我的投递」（保存在本机）"); render();
          if ($("#detailDialog").open) openDetail(id);
          break;
        case "track-del":
          delete state.tracker[id];
          saveTracker(); toast("已从投递列表移除"); render();
          break;
        case "ics":
          if (e) {
            const { text, count } = icsFor([e]);
            if (!count) return toast("该条为常年滚动/暂无具体日期，有明确日期时可导入日历");
            download(`${e.short || e.title}.ics`, text);
            toast(`已下载日历文件（含 ${count} 个提醒节点），双击即可导入日历`);
          }
          break;
        case "share": {
          const url = `${location.origin}${location.pathname}#exam=${encodeURIComponent(id)}`;
          (navigator.clipboard?.writeText(url) || Promise.reject()).then(() => toast("链接已复制"), () => prompt("复制链接：", url));
          break;
        }
      }
    });

    document.addEventListener("change", (ev) => {
      const sel = ev.target.closest("select[data-act='track-stage']");
      if (!sel) return;
      const id = sel.dataset.id;
      if (!state.tracker[id]) state.tracker[id] = { stage: sel.value, note: "", addedAt: todayKey };
      else state.tracker[id].stage = sel.value;
      saveTracker();
      const stObj = TRACK_STAGES.find((s) => s.id === sel.value);
      toast(`进度已更新为：${stObj ? stObj.label : sel.value}`);
      render();
      if ($("#detailDialog").open) openDetail(id);
    });

    document.addEventListener("input", (ev) => {
      const inp = ev.target.closest("input[data-act='track-note']");
      if (!inp) return;
      const id = inp.dataset.id;
      if (state.tracker[id]) {
        state.tracker[id].note = inp.value;
        saveTracker();
      }
    });

    $("#openCrawlReport").addEventListener("click", openCrawlReport);
    $("#crawlReportDialog").addEventListener("click", (ev) => { if (ev.target.id === "crawlReportDialog") ev.target.close(); });
    $("#detailDialog").addEventListener("close", () => setHash());
    $("#detailDialog").addEventListener("click", (ev) => { if (ev.target.id === "detailDialog") ev.target.close(); });

    $("#themeToggle").addEventListener("click", () => {
      const cur = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = cur;
      localStorage.setItem(THEME_KEY, cur);
    });
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }

  // ---------- 加载按模块拆分的数据（自动回退到 exams.json） ----------
  async function loadJson(url, fallback) {
    try {
      const r = await fetch(`${url}?t=${Math.floor(Date.now() / 600000)}`, { cache: "no-cache" });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch (err) {
      console.warn("加载失败", url, err);
      return fallback;
    }
  }

  async function init() {
    initTheme();
    $("#repoLink").href = CFG.repoUrl;
    $("#submitLink").href = `${CFG.repoUrl}/issues/new/choose`;
    $("#sourceIssueLink").href = `${CFG.repoUrl}/issues/new?title=${encodeURIComponent("[入口失效/新增] ")}`;
    const p = readHash();
    $("#searchInput").value = state.q;
    renderFilterSelects();
    bind();

    const [civil, company, academic, news, src, report] = await Promise.all([
      loadJson("data/civil.json", null),
      loadJson("data/company.json", null),
      loadJson("data/academic.json", null),
      loadJson(CFG.newsUrl, { items: [] }),
      loadJson(CFG.sourcesUrl, { sources: [] }),
      loadJson("data/crawl_report.json", null),
    ]);

    let rawItems = [];
    const timestamps = [news.updated_at, report?.run_at];
    if (civil || company || academic) {
      [
        { d: civil, m: "civil" },
        { d: company, m: "company" },
        { d: academic, m: "academic" },
      ].forEach(({ d, m }) => {
        if (!d) return;
        if (d.updated_at) timestamps.push(d.updated_at);
        (d.items || []).forEach((it) => rawItems.push({ ...it, module: m }));
      });
    } else {
      const fallback = await loadJson(CFG.examsUrl, { exams: [] });
      if (fallback.updated_at) timestamps.push(fallback.updated_at);
      rawItems = fallback.exams || [];
    }

    state.items = rawItems.map(normalizeItem);
    state.news = (news.items || []).map(normalizeNews).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    state.sources = src.sources || [];
    state.crawlReport = report;
    const upd = timestamps.filter(Boolean).sort().pop();
    state.updatedAt = upd || "";
    $("#updatedAt").textContent = upd ? upd.replace("T", " ").slice(0, 16) : "—";
    renderUpdateBar();
    render();
    if (location.protocol === "file:") toast("请用本地服务器打开（npm run serve）");
    if (p.get("sync")) checkIncomingSync(p.get("sync"));
    else if (p.get("exam")) openDetail(p.get("exam"));
  }

  init();
})();
