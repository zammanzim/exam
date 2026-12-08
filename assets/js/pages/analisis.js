// ==========================================================================
// VIEW: ANALISIS NILAI SELURUH SISWA — Khusus Super Admin (#/analisis)
// Multi-Kelas (XI-RPL 1–4) • Lintas 5 Periode (PSAS → PSTS → PSAT → ASTS → ASAS)
// Terproteksi 2 lapis: guard sesi Super Admin + validasi token server Postgres
// ==========================================================================

import { closeModal, notify, openModal } from "../components/dialog.js?cb=88";
import { renderAppShell } from "../components/navbar.js?cb=88";
import { getAdminScoreAnalytics } from "../core/api.js?cb=88";
import { h, ic, mount, renderSkeletons } from "../core/dom.js?cb=88";
import { ENV, pageUrl } from "../core/env.js?cb=88";
import { navigate, syncRouteParams } from "../core/router.js?cb=88";
import { StudentSession } from "../core/storage.js?cb=88";

const PERIOD_CHRONO = ENV.EXAM_PERIOD_ORDER || ["psasi", "psts", "psat", "asts", "asas"];
const PERIOD_NEWEST_FIRST = [...PERIOD_CHRONO].reverse();
const VALID_TABS = new Set(["ringkasan", "peringkat", "mapel", "tren", "bandingkan"]);

const SHORT_SUBJECT = Object.freeze({
  pabp: "PABP",
  pp: "PP",
  bindo: "BIN",
  bing: "ING",
  mtk: "MTK",
  sindo: "SEJ",
  sejarah: "SEJ",
  bjepang: "JPG",
  bsunda: "SND",
  pjok: "PJOK",
  kik: "KIK",
  kk1: "KK1",
  kk2: "KK2",
  kk3: "KK3",
  senibudaya: "SB",
  informatika: "INF",
  proipas: "IPAS",
  dasprog1: "DP1",
  dasprog2: "DP2",
  dasprog3: "DP3",
});

const CLASS_COLORS = Object.freeze({
  all: "#182644",
  1: "#2563eb",
  2: "#c58d10",
  3: "#136c43",
  4: "#9f1239",
});

const SCORE_BANDS = Object.freeze([
  { id: "lt65", label: "< 65", min: -Infinity, max: 65, tone: "err" },
  { id: "65_75", label: "65–74.9", min: 65, max: 75, tone: "warn" },
  { id: "75_80", label: "75–79.9", min: 75, max: 80, tone: "mid" },
  { id: "80_85", label: "80–84.9", min: 80, max: 85, tone: "pass" },
  { id: "85_90", label: "85–89.9", min: 85, max: 90, tone: "good" },
  { id: "90_100", label: "90–100", min: 90, max: Infinity, tone: "great" },
]);

function subjectDictFor(periodId) {
  return periodId === "asts" || periodId === "asas" ? ENV.SUBJECTS_2026 : ENV.SUBJECTS_LEGACY;
}

function subjectLabel(periodId, key) {
  return subjectDictFor(periodId)[key] || String(key || "").toUpperCase();
}

function subjectShort(key) {
  return SHORT_SUBJECT[key] || String(key || "").toUpperCase().slice(0, 4);
}

function examMeta(periodId) {
  return ENV.EXAMS[periodId] || { code: String(periodId || "").toUpperCase(), title: "Ujian", term: "" };
}

function shortClassName(name, classId) {
  if (!name) return classId ? `RPL ${classId}` : "—";
  const m = String(name).match(/RPL\s*\d+/i);
  return m ? m[0].replace(/\s+/, " ").toUpperCase() : String(name);
}

function classColor(classId) {
  return CLASS_COLORS[classId] || "#475569";
}

function fmtNum(val, digits = 2) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  return Number(val).toFixed(digits);
}

function fmtScore(val) {
  if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) return "—";
  const n = Number(val);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function fmtDelta(val, digits = 2) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  const n = Number(val);
  if (Math.abs(n) < 0.005) return "0.00";
  return `${n > 0 ? "+" : ""}${n.toFixed(digits)}`;
}

function mean(arr) {
  if (!arr.length) return null;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  return sum / arr.length;
}

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  let acc = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - m;
    acc += d * d;
  }
  return Math.sqrt(acc / arr.length);
}

function scoreTone(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "empty";
  const n = Number(val);
  if (n >= 90) return "great";
  if (n >= ENV.KKM) return "pass";
  return "err";
}

function svgEl(tag, attrs = {}, text = null) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v !== null && v !== undefined) el.setAttribute(k, String(v));
  }
  if (text !== null && text !== undefined) el.textContent = String(text);
  return el;
}

function csvCell(v) {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// ==========================================================================
// ANALYTICS COMPUTATION ENGINE (100% Client-Side Instant Recalculation)
// ==========================================================================
function buildAnalyticsIndex(raw, includeHidden = true) {
  const classes = Array.isArray(raw && raw.classes) ? raw.classes : [];
  const classMap = new Map(classes.map((c) => [Number(c.id), c]));
  const studentsDir = (raw && raw.students) || {};
  const keysByPeriod = (raw && raw.subject_keys_by_period) || {};
  const hiddenByPeriod = (raw && raw.hidden_by_period) || {};
  const recordsByPeriod = (raw && raw.records) || {};

  const periodData = {};
  const studentTimeline = new Map(); // uid -> { user_id, name, nickname, currentClassId, periods: { pid: enrichedRow } }

  for (const pid of PERIOD_CHRONO) {
    const keys = Array.isArray(keysByPeriod[pid]) && keysByPeriod[pid].length
      ? keysByPeriod[pid]
      : Object.keys(subjectDictFor(pid));
    const hiddenMap = hiddenByPeriod[pid] || {};
    const rawRows = Array.isArray(recordsByPeriod[pid]) ? recordsByPeriod[pid] : [];

    const rows = [];
    for (const r of rawRows) {
      const uid = String(r.user_id || "");
      if (!uid) continue;
      const cid = r.class_id != null ? Number(r.class_id) : null;
      const dir = studentsDir[uid] || null;
      const fullName = (dir && dir.full_name) || r.nama_siswa || `Siswa #${uid}`;
      const nick = (dir && dir.display_name) || r.nama_siswa || fullName;
      const clsObj = cid ? classMap.get(cid) : null;

      const hiddenForClass = new Set(
        !includeHidden && cid && Array.isArray(hiddenMap[String(cid)]) ? hiddenMap[String(cid)] : []
      );
      const rawScores = r.scores || {};
      const visibleScores = {};
      const vals = [];
      let passCount = 0;
      let greatCount = 0;
      let remCount = 0;
      let best = null;
      let low = null;
      const remedialList = [];

      for (const k of keys) {
        if (hiddenForClass.has(k)) continue;
        const v = rawScores[k];
        if (v === null || v === undefined || v === "" || Number.isNaN(Number(v))) continue;
        const num = Number(v);
        visibleScores[k] = num;
        vals.push(num);
        if (num >= ENV.KKM) {
          passCount++;
          if (num >= 90) greatCount++;
        } else {
          remCount++;
          remedialList.push({ key: k, label: subjectLabel(pid, k), short: subjectShort(k), score: num });
        }
        if (!best || num > best.score) best = { key: k, label: subjectLabel(pid, k), score: num };
        if (!low || num < low.score) low = { key: k, label: subjectLabel(pid, k), score: num };
      }

      remedialList.sort((a, b) => a.score - b.score);
      const avg = vals.length ? Number(mean(vals).toFixed(2)) : null;

      const row = {
        periodId: pid,
        user_id: uid,
        class_id: cid,
        class_name: (clsObj && clsObj.name) || (cid ? `Kelas ${cid}` : "—"),
        class_short: shortClassName(clsObj && clsObj.name, cid),
        class_slug: (clsObj && clsObj.slug) || "",
        full_name: fullName,
        nickname: nick,
        nama_siswa: r.nama_siswa || nick,
        search_text: `${fullName} ${nick} ${r.nama_siswa || ""} ${(clsObj && clsObj.name) || ""}`.toLowerCase(),
        scores: visibleScores,
        avg,
        filled: vals.length,
        passCount,
        greatCount,
        remCount,
        remedialList,
        allPassed: vals.length > 0 && remCount === 0,
        best,
        low,
        rankOverall: null,
        totalOverall: 0,
        rankClass: null,
        totalClass: 0,
        percentile: null,
        prevPeriodId: null,
        prevAvg: null,
        deltaAvg: null,
        prevRankOverall: null,
        deltaRankOverall: null,
        prevRankClass: null,
        deltaRankClass: null,
      };
      rows.push(row);

      if (!studentTimeline.has(uid)) {
        studentTimeline.set(uid, {
          user_id: uid,
          full_name: fullName,
          nickname: nick,
          currentClassId: (dir && dir.class_id) || cid,
          periods: {},
        });
      }
      const entry = studentTimeline.get(uid);
      entry.periods[pid] = row;
      if (cid) entry.latestClassId = cid;
    }

    // Competition ranking: Overall
    const rankedOverall = rows
      .filter((r) => r.avg !== null)
      .sort((a, b) => b.avg - a.avg || a.remCount - b.remCount || a.full_name.localeCompare(b.full_name));
    let prevScore = null;
    let curRank = 0;
    rankedOverall.forEach((r, idx) => {
      if (prevScore === null || r.avg < prevScore) {
        curRank = idx + 1;
        prevScore = r.avg;
      }
      r.rankOverall = curRank;
      r.totalOverall = rankedOverall.length;
      r.percentile = rankedOverall.length > 1
        ? Math.max(1, Math.round((curRank / rankedOverall.length) * 100))
        : 1;
    });

    // Competition ranking: Per Class
    const byClass = new Map();
    for (const r of rows) {
      const k = r.class_id || 0;
      if (!byClass.has(k)) byClass.set(k, []);
      byClass.get(k).push(r);
    }
    for (const [, clsRows] of byClass) {
      const rankedCls = clsRows
        .filter((r) => r.avg !== null)
        .sort((a, b) => b.avg - a.avg || a.remCount - b.remCount || a.full_name.localeCompare(b.full_name));
      let ps = null;
      let cr = 0;
      rankedCls.forEach((r, idx) => {
        if (ps === null || r.avg < ps) {
          cr = idx + 1;
          ps = r.avg;
        }
        r.rankClass = cr;
        r.totalClass = rankedCls.length;
      });
    }

    const rowByUid = new Map(rows.map((r) => [r.user_id, r]));
    const hiddenTotal = Object.values(hiddenMap).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0
    );

    periodData[pid] = {
      id: pid,
      keys,
      hiddenMap,
      hiddenTotal,
      rows,
      rowByUid,
      byClass,
    };
  }

  // Cross-period deltas (compare each row with the nearest earlier period that student participated in)
  for (let pIdx = 1; pIdx < PERIOD_CHRONO.length; pIdx++) {
    const pid = PERIOD_CHRONO[pIdx];
    const pObj = periodData[pid];
    for (const r of pObj.rows) {
      if (r.avg === null) continue;
      for (let prevIdx = pIdx - 1; prevIdx >= 0; prevIdx--) {
        const prevPid = PERIOD_CHRONO[prevIdx];
        const prevRow = periodData[prevPid].rowByUid.get(r.user_id);
        if (prevRow && prevRow.avg !== null) {
          r.prevPeriodId = prevPid;
          r.prevAvg = prevRow.avg;
          r.deltaAvg = Number((r.avg - prevRow.avg).toFixed(2));
          if (r.rankOverall && prevRow.rankOverall) {
            r.prevRankOverall = prevRow.rankOverall;
            r.deltaRankOverall = prevRow.rankOverall - r.rankOverall; // positive = rank improved!
          }
          if (r.rankClass && prevRow.rankClass && r.class_id === prevRow.class_id) {
            r.prevRankClass = prevRow.rankClass;
            r.deltaRankClass = prevRow.rankClass - r.rankClass;
          }
          break;
        }
      }
    }
  }

  return {
    generatedAt: raw && raw.generated_at ? raw.generated_at : null,
    classes,
    classMap,
    periodData,
    studentTimeline,
  };
}

function summarizeRows(rows, keys) {
  const withAvg = rows.filter((r) => r.avg !== null);
  const avgs = withAvg.map((r) => r.avg);
  const avgVal = mean(avgs);
  const medVal = median(avgs);
  const sdVal = stdDev(avgs);
  const passAvgCount = withAvg.filter((r) => r.avg >= ENV.KKM).length;
  const allCleanCount = withAvg.filter((r) => r.allPassed).length;
  const hasRemStudents = withAvg.filter((r) => r.remCount > 0).length;
  let totalEntries = 0;
  let passEntries = 0;
  let remEntries = 0;

  for (const r of rows) {
    totalEntries += r.filled;
    passEntries += r.passCount;
    remEntries += r.remCount;
  }

  const sorted = [...withAvg].sort((a, b) => b.avg - a.avg || a.remCount - b.remCount);
  const topStudent = sorted[0] || null;
  const lowStudent = sorted.length ? sorted[sorted.length - 1] : null;

  const bands = SCORE_BANDS.map((b) => {
    const count = avgs.filter((v) => v >= b.min && v < b.max).length;
    return {
      ...b,
      count,
      pct: avgs.length ? (count / avgs.length) * 100 : 0,
    };
  });

  // Subject stats
  const subjects = keys.map((k, idx) => {
    const entries = [];
    for (const r of rows) {
      if (r.scores[k] !== undefined) {
        entries.push({ row: r, score: r.scores[k] });
      }
    }
    const vals = entries.map((e) => e.score);
    const sAvg = mean(vals);
    const sMed = median(vals);
    const sSd = stdDev(vals);
    const sPass = vals.filter((v) => v >= ENV.KKM).length;
    const sGreat = vals.filter((v) => v >= 90).length;
    const sRem = vals.filter((v) => v < ENV.KKM).length;
    const maxVal = vals.length ? Math.max(...vals) : null;
    const minVal = vals.length ? Math.min(...vals) : null;
    const topHolders = maxVal !== null ? entries.filter((e) => e.score === maxVal).map((e) => e.row) : [];
    const remStudents = entries
      .filter((e) => e.score < ENV.KKM)
      .sort((a, b) => a.score - b.score);

    return {
      key: k,
      order: idx,
      label: subjectLabel(rows[0] ? rows[0].periodId : "asas", k),
      short: subjectShort(k),
      count: vals.length,
      avg: sAvg !== null ? Number(sAvg.toFixed(2)) : null,
      median: sMed !== null ? Number(sMed.toFixed(2)) : null,
      stdDev: vals.length > 1 ? Number(sSd.toFixed(2)) : 0,
      min: minVal,
      max: maxVal,
      passCount: sPass,
      greatCount: sGreat,
      remCount: sRem,
      passRate: vals.length ? (sPass / vals.length) * 100 : 0,
      topHolders,
      remStudents,
      entries,
    };
  });

  return {
    studentCount: withAvg.length,
    totalRows: rows.length,
    avg: avgVal !== null ? Number(avgVal.toFixed(2)) : null,
    median: medVal !== null ? Number(medVal.toFixed(2)) : null,
    stdDev: avgs.length > 1 ? Number(sdVal.toFixed(2)) : 0,
    min: avgs.length ? Math.min(...avgs) : null,
    max: avgs.length ? Math.max(...avgs) : null,
    passAvgCount,
    passAvgRate: withAvg.length ? (passAvgCount / withAvg.length) * 100 : 0,
    allCleanCount,
    allCleanRate: withAvg.length ? (allCleanCount / withAvg.length) * 100 : 0,
    hasRemStudents,
    totalEntries,
    passEntries,
    remEntries,
    entryPassRate: totalEntries ? (passEntries / totalEntries) * 100 : 0,
    topStudent,
    lowStudent,
    bands,
    subjects,
  };
}

// ==========================================================================
// MAIN MOUNT VIEW
// ==========================================================================
export async function mountAnalisisView({ root, query, signal }) {
  const prof = StudentSession.get();
  const isSuper = StudentSession.isSuperAdmin();

  renderAppShell({
    activePage: "analisis",
    classSlug: (prof && prof.slug) || "",
  });

  const renderLockedCard = (reason = "") => {
    document.title = "Analisis Nilai Siswa • e-learniz";
    mount(
      root,
      h(
        "div",
        { class: "vault-card fade-up" },
        h("div", { class: "vault-icon" }, ic("fa-solid fa-crown")),
        h("h1", { style: { fontSize: "1.32rem", fontWeight: "800", marginBottom: "6px" } }, "Khusus Akun Super Admin"),
        h(
          "p",
          { style: { fontSize: "0.86rem", color: "var(--ink-500)", marginBottom: "18px" } },
          reason ||
            "Halaman Analisis Nilai Seluruh Siswa bersifat privat dan hanya dapat dibuka menggunakan akun Super Admin yang terverifikasi."
        ),
        h(
          "a",
          {
            class: "btn btn-gold",
            style: { width: "100%" },
            href: pageUrl("index", { next: pageUrl("analisis"), akun: "1" }),
          },
          ic("fa-solid fa-id-badge"),
          "Masuk Akun Super Admin di Beranda →"
        )
      )
    );
  };

  if (!isSuper) {
    renderLockedCard();
    return () => {};
  }

  // State
  const initPeriod = (query.get("period") || "").toLowerCase();
  const initClass = query.get("class") || "all";
  const initTab = (query.get("tab") || "").toLowerCase();
  const initView = query.get("view") === "matrix" ? "matrix" : "leaderboard";

  let rawPayload = null;
  let idx = null;
  let activePeriod = ENV.EXAMS[initPeriod] ? initPeriod : "";
  let activeClass = initClass === "all" || /^\d+$/.test(initClass) ? initClass : "all";
  let activeTab = VALID_TABS.has(initTab) ? initTab : "ringkasan";
  let includeHidden = true;

  // Tab 1 state
  let moverMode = "up"; // "up" | "down"

  // Tab 2 (Peringkat & Matriks) state
  let rankViewMode = initView; // "leaderboard" | "matrix"
  let rankSearch = "";
  let rankFilter = "all"; // "all" | "great" | "clean" | "rem" | "low" | band:<id>
  let rankSortBy = "avg"; // "avg" | "name" | "delta" | "rem" | "subj:<key>"
  let rankSortDir = "desc"; // "desc" | "asc"

  // Tab 3 (Mapel) state
  let subjectSortBy = "avg_asc"; // "avg_asc" | "avg_desc" | "rem_desc" | "sd_desc" | "default"

  // Tab 4 (Tren) state
  let trendCompareA = "asts";
  let trendCompareB = "asas";
  let trendSearch = "";
  let trendSortBy = "delta_desc"; // "delta_desc" | "delta_asc" | "rank_desc" | "avg_desc"
  const visibleTrendSeries = new Set(["all", "1", "2", "3", "4"]);

  // Tab 5 (Bandingkan & Radar) state
  let cmpUidA = "";
  let cmpUidB = "";
  let radarSearch = "";
  let radarMinRem = 1;

  const wrapEl = h("div", { class: "fade-up" });
  mount(root, wrapEl);

  const syncUrl = () => {
    syncRouteParams({
      period: activePeriod && activePeriod !== PERIOD_NEWEST_FIRST[0] ? activePeriod : null,
      class: activeClass && activeClass !== "all" ? activeClass : null,
      tab: activeTab && activeTab !== "ringkasan" ? activeTab : null,
      view: activeTab === "peringkat" && rankViewMode === "matrix" ? "matrix" : null,
    });
  };

  const pickDefaultPeriod = () => {
    if (activePeriod && idx && idx.periodData[activePeriod] && idx.periodData[activePeriod].rows.length) {
      return activePeriod;
    }
    for (const pid of PERIOD_NEWEST_FIRST) {
      if (idx && idx.periodData[pid] && idx.periodData[pid].rows.length) return pid;
    }
    return PERIOD_NEWEST_FIRST[0] || "asas";
  };

  const getScopedRows = (pid = activePeriod, clsFilter = activeClass) => {
    if (!idx || !idx.periodData[pid]) return [];
    const all = idx.periodData[pid].rows;
    if (clsFilter === "all") return all;
    const cid = Number(clsFilter);
    return all.filter((r) => r.class_id === cid);
  };

  const getPrevPeriodId = (pid) => {
    const pos = PERIOD_CHRONO.indexOf(pid);
    for (let i = pos - 1; i >= 0; i--) {
      const cand = PERIOD_CHRONO[i];
      if (getScopedRows(cand, activeClass).some((r) => r.avg !== null)) return cand;
    }
    return null;
  };

  const ensureCompareDefaults = () => {
    const rows = getScopedRows(activePeriod, activeClass)
      .filter((r) => r.avg !== null)
      .sort((a, b) => b.avg - a.avg);
    if (!rows.length) return;
    const uidSet = new Set(rows.map((r) => r.user_id));
    if (!cmpUidA || !uidSet.has(cmpUidA)) {
      const selfUid = prof && (prof.user_id || prof.userId) ? String(prof.user_id || prof.userId) : null;
      cmpUidA = selfUid && uidSet.has(selfUid) ? selfUid : rows[0].user_id;
    }
    if (!cmpUidB || !uidSet.has(cmpUidB) || cmpUidB === cmpUidA) {
      const alt = rows.find((r) => r.user_id !== cmpUidA);
      cmpUidB = alt ? alt.user_id : cmpUidA;
    }
  };

  async function loadData(force = false) {
    mount(wrapEl, renderSkeletons(3));
    try {
      const data = await getAdminScoreAnalytics({
        force,
        onFresh: (fresh) => {
          if (signal.aborted) return;
          rawPayload = fresh;
          idx = buildAnalyticsIndex(rawPayload, includeHidden);
          activePeriod = pickDefaultPeriod();
          ensureCompareDefaults();
          renderPage();
        },
      });
      if (signal.aborted) return;
      rawPayload = data;
      idx = buildAnalyticsIndex(rawPayload, includeHidden);
      activePeriod = pickDefaultPeriod();
      ensureCompareDefaults();
      renderPage();
    } catch (err) {
      if (signal.aborted) return;
      if (err && err.code === "42501") {
        renderAppShell({ activePage: "analisis", classSlug: "" });
        renderLockedCard(err.message);
        return;
      }
      mount(
        wrapEl,
        h(
          "div",
          { class: "empty-box" },
          h("strong", null, "Gagal memuat data analisis nilai."),
          h("br"),
          String((err && err.message) || err),
          h(
            "div",
            { style: { marginTop: "12px" } },
            h(
              "button",
              { type: "button", class: "btn btn-sm btn-outline", onClick: () => loadData(true) },
              ic("fa-solid fa-rotate-right"),
              "Coba Lagi"
            )
          )
        )
      );
    }
  }

  // ==========================================================================
  // CSV EXPORT
  // ==========================================================================
  function exportCurrentCsv() {
    if (!idx) return;
    const pObj = idx.periodData[activePeriod];
    const rows = getScopedRows(activePeriod, activeClass)
      .filter((r) => r.avg !== null)
      .sort((a, b) => b.avg - a.avg || a.full_name.localeCompare(b.full_name));
    if (!rows.length) {
      notify("Tidak ada data untuk diekspor pada filter ini.", true);
      return;
    }
    const keys = pObj.keys;
    const header = [
      "Rank Angkatan",
      "Rank Kelas",
      "Nama Lengkap",
      "Kelas",
      ...keys.map((k) => subjectLabel(activePeriod, k)),
      "Rata-Rata",
      "Delta vs Periode Lalu",
      "Mapel Terisi",
      "Tuntas (>=75)",
      "Remedial (<75)",
    ];
    const lines = [header.map(csvCell).join(",")];
    for (const r of rows) {
      const line = [
        r.rankOverall ?? "",
        r.rankClass ?? "",
        r.full_name,
        r.class_name,
        ...keys.map((k) => (r.scores[k] !== undefined ? r.scores[k] : "")),
        r.avg !== null ? r.avg.toFixed(2) : "",
        r.deltaAvg !== null ? r.deltaAvg.toFixed(2) : "",
        r.filled,
        r.passCount,
        r.remCount,
      ];
      lines.push(line.map(csvCell).join(","));
    }
    const clsTag =
      activeClass === "all"
        ? "semua-kelas"
        : (idx.classMap.get(Number(activeClass)) && idx.classMap.get(Number(activeClass)).slug) || `kelas-${activeClass}`;
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analisis-nilai-${activePeriod}-${clsTag}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(`Berhasil mengekspor ${rows.length} siswa (${examMeta(activePeriod).code}).`);
  }

  // ==========================================================================
  // MODAL 1: STUDENT DEEP-DIVE DOSSIER
  // ==========================================================================
  function openStudentModal(uid, periodId = activePeriod) {
    const timeline = idx.studentTimeline.get(String(uid));
    if (!timeline) return;
    const curRow = timeline.periods[periodId] || Object.values(timeline.periods).slice(-1)[0];
    if (!curRow) return;
    const pObj = idx.periodData[curRow.periodId];
    const clsRows = pObj.rows.filter((r) => r.class_id === curRow.class_id && r.avg !== null);

    // Subject averages for this student's class & subject ranks in class
    const subjComp = pObj.keys
      .filter((k) => curRow.scores[k] !== undefined)
      .map((k) => {
        const myVal = curRow.scores[k];
        const clsVals = clsRows.map((r) => r.scores[k]).filter((v) => v !== undefined);
        const clsAvg = clsVals.length ? mean(clsVals) : null;
        const higher = clsVals.filter((v) => v > myVal).length;
        return {
          key: k,
          label: subjectLabel(curRow.periodId, k),
          score: myVal,
          clsAvg: clsAvg !== null ? Number(clsAvg.toFixed(1)) : null,
          diff: clsAvg !== null ? Number((myVal - clsAvg).toFixed(1)) : null,
          rankInClass: clsVals.length ? higher + 1 : null,
          clsCount: clsVals.length,
        };
      });

    // Multi-period points (student vs class average)
    const chartPoints = PERIOD_CHRONO.map((pid) => {
      const row = timeline.periods[pid];
      if (!row || row.avg === null) return { pid, code: examMeta(pid).code, stuAvg: null, clsAvg: null };
      const peerAvgs = idx.periodData[pid].rows
        .filter((r) => r.class_id === row.class_id && r.avg !== null)
        .map((r) => r.avg);
      return {
        pid,
        code: examMeta(pid).code,
        stuAvg: row.avg,
        clsAvg: peerAvgs.length ? Number(mean(peerAvgs).toFixed(2)) : null,
        rankClass: row.rankClass,
        totalClass: row.totalClass,
      };
    });

    const chartNode = buildDualTrendSvg({
      points: chartPoints,
      labelA: curRow.nickname,
      labelB: `Rata-Rata ${curRow.class_short}`,
      colorA: "#182644",
      colorB: "#cf9615",
      dashedB: true,
    });

    openModal({
      wide: true,
      title: h(
        "span",
        { style: { display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
        ic("fa-solid fa-user-graduate"),
        curRow.full_name,
        h("span", { class: "badge badge-navy" }, curRow.class_name)
      ),
      content: h(
        "div",
        { class: "an-modal-body" },
        h(
          "div",
          { class: "an-modal-kpis" },
          h(
            "div",
            { class: "an-mini-kpi" },
            h("span", null, `Rata-Rata ${examMeta(curRow.periodId).code}`),
            h("strong", { class: "mono" }, fmtNum(curRow.avg)),
            curRow.deltaAvg !== null
              ? h(
                  "em",
                  { class: curRow.deltaAvg >= 0 ? "is-up" : "is-down" },
                  `${fmtDelta(curRow.deltaAvg)} vs ${examMeta(curRow.prevPeriodId).code}`
                )
              : h("em", null, `${curRow.filled} mapel terisi`)
          ),
          h(
            "div",
            { class: "an-mini-kpi" },
            h("span", null, "Peringkat Angkatan"),
            h("strong", { class: "mono" }, curRow.rankOverall ? `#${curRow.rankOverall}` : "—"),
            h("em", null, curRow.totalOverall ? `dari ${curRow.totalOverall} siswa • Top ${curRow.percentile}%` : "—")
          ),
          h(
            "div",
            { class: "an-mini-kpi" },
            h("span", null, `Peringkat ${curRow.class_short}`),
            h("strong", { class: "mono" }, curRow.rankClass ? `#${curRow.rankClass}` : "—"),
            h("em", null, curRow.totalClass ? `dari ${curRow.totalClass} siswa` : "—")
          ),
          h(
            "div",
            { class: "an-mini-kpi" },
            h("span", null, "Status KKM (75)"),
            h(
              "strong",
              { class: `mono ${curRow.remCount > 0 ? "is-down" : "is-up"}` },
              `${curRow.passCount}/${curRow.filled}`
            ),
            h("em", null, curRow.remCount > 0 ? `${curRow.remCount} mapel di bawah KKM` : "Tuntas seluruh mapel")
          )
        ),
        h(
          "div",
          { class: "an-modal-section" },
          h("h4", null, ic("fa-solid fa-chart-line"), "Jejak Nilai Lintas Periode vs Rata-Rata Kelas"),
          chartNode
        ),
        h(
          "div",
          { class: "an-modal-section" },
          h("h4", null, ic("fa-solid fa-table-list"), `Rincian Mapel ${examMeta(curRow.periodId).code}`),
          h(
            "div",
            { class: "table-scroll" },
            h(
              "table",
              { class: "an-compact-table" },
              h(
                "thead",
                null,
                h(
                  "tr",
                  null,
                  h("th", null, "Mata Pelajaran"),
                  h("th", { class: "num" }, "Nilai"),
                  h("th", { class: "num" }, `Rata ${curRow.class_short}`),
                  h("th", { class: "num" }, "Selisih"),
                  h("th", { class: "num" }, "Rank Kelas")
                )
              ),
              h(
                "tbody",
                null,
                subjComp.map((s) => {
                  const tone = scoreTone(s.score);
                  return h(
                    "tr",
                    { class: tone === "err" ? "is-rem-row" : "" },
                    h("td", { style: { fontWeight: "700" } }, s.label),
                    h("td", { class: `num mono an-score-txt is-${tone}` }, fmtScore(s.score)),
                    h("td", { class: "num mono", style: { color: "var(--ink-500)" } }, fmtScore(s.clsAvg)),
                    h(
                      "td",
                      { class: `num mono ${s.diff !== null ? (s.diff >= 0 ? "is-up" : "is-down") : ""}` },
                      s.diff !== null ? fmtDelta(s.diff, 1) : "—"
                    ),
                    h(
                      "td",
                      { class: "num mono" },
                      s.rankInClass ? `#${s.rankInClass}/${s.clsCount}` : "—"
                    )
                  );
                })
              )
            )
          )
        )
      ),
      actions: [
        {
          label: "Bandingkan Siswa Ini",
          icon: "fa-solid fa-scale-balanced",
          variant: "btn-outline",
          onClick: () => {
            cmpUidA = curRow.user_id;
            activeTab = "bandingkan";
            closeModal();
            syncUrl();
            renderPage();
          },
        },
        {
          label: "Preview Rapor di #/nilai",
          icon: "fa-solid fa-arrow-up-right-from-square",
          variant: "btn-gold",
          onClick: () => {
            closeModal();
            navigate("nilai", {
              id: curRow.periodId,
              preview_uid: curRow.user_id,
              preview_cid: curRow.class_id || "",
            });
          },
        },
      ],
    });
  }

  // ==========================================================================
  // MODAL 2: SUBJECT INSPECTOR
  // ==========================================================================
  function openSubjectModal(subjStat) {
    if (!subjStat || !subjStat.entries.length) return;
    const sortedDesc = [...subjStat.entries].sort((a, b) => b.score - a.score || a.row.full_name.localeCompare(b.row.full_name));
    const top5 = sortedDesc.slice(0, 6);
    const remList = subjStat.remStudents;
    const bands = SCORE_BANDS.map((b) => {
      const count = subjStat.entries.filter((e) => e.score >= b.min && e.score < b.max).length;
      return { ...b, count, pct: (count / subjStat.entries.length) * 100 };
    });

    openModal({
      wide: true,
      title: h(
        "span",
        { style: { display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
        ic("fa-solid fa-book-open"),
        subjStat.label,
        h("span", { class: "badge badge-gold" }, examMeta(activePeriod).code)
      ),
      content: h(
        "div",
        { class: "an-modal-body" },
        h(
          "div",
          { class: "an-modal-kpis" },
          h("div", { class: "an-mini-kpi" }, h("span", null, "Rata-Rata"), h("strong", { class: "mono" }, fmtNum(subjStat.avg)), h("em", null, `Median ${fmtNum(subjStat.median)}`)),
          h("div", { class: "an-mini-kpi" }, h("span", null, "Rentang Nilai"), h("strong", { class: "mono" }, `${fmtScore(subjStat.min)} – ${fmtScore(subjStat.max)}`), h("em", null, `Simpangan σ ${fmtNum(subjStat.stdDev)}`)),
          h("div", { class: "an-mini-kpi" }, h("span", null, "Ketuntasan KKM"), h("strong", { class: "mono is-up" }, `${subjStat.passRate.toFixed(1)}%`), h("em", null, `${subjStat.passCount}/${subjStat.count} siswa`)),
          h("div", { class: "an-mini-kpi" }, h("span", null, "Remedial (< 75)"), h("strong", { class: `mono ${subjStat.remCount > 0 ? "is-down" : "is-up"}` }, String(subjStat.remCount)), h("em", null, `${subjStat.greatCount} siswa ≥ 90`))
        ),
        h(
          "div",
          { class: "an-modal-section" },
          h("h4", null, ic("fa-solid fa-chart-column"), "Distribusi Nilai Mapel"),
          buildHistogramSvg(bands, null)
        ),
        h(
          "div",
          { class: "an-two-col" },
          h(
            "div",
            { class: "an-modal-section" },
            h("h4", null, ic("fa-solid fa-trophy"), "Peraih Nilai Tertinggi"),
            h(
              "div",
              { class: "an-rank-mini-list" },
              top5.map((e, i) =>
                h(
                  "button",
                  {
                    type: "button",
                    class: "an-rank-mini-row",
                    onClick: () => openStudentModal(e.row.user_id, activePeriod),
                  },
                  h("span", { class: `an-rank-dot${i < 3 ? ` is-top-${i + 1}` : ""}` }, String(i + 1)),
                  h("span", { class: "an-rank-mini-name" }, e.row.full_name),
                  h("span", { class: "an-cls-chip", style: { "--cls-c": classColor(e.row.class_id) } }, e.row.class_short),
                  h("strong", { class: "mono an-score-txt is-great" }, fmtScore(e.score))
                )
              )
            )
          ),
          h(
            "div",
            { class: "an-modal-section" },
            h("h4", null, ic("fa-solid fa-triangle-exclamation"), `Daftar Remedial (${remList.length})`),
            remList.length
              ? h(
                  "div",
                  { class: "an-rank-mini-list" },
                  remList.slice(0, 12).map((e) =>
                    h(
                      "button",
                      {
                        type: "button",
                        class: "an-rank-mini-row",
                        onClick: () => openStudentModal(e.row.user_id, activePeriod),
                      },
                      h("span", { class: "an-rank-mini-name" }, e.row.full_name),
                      h("span", { class: "an-cls-chip", style: { "--cls-c": classColor(e.row.class_id) } }, e.row.class_short),
                      h("strong", { class: "mono an-score-txt is-err" }, fmtScore(e.score))
                    )
                  ),
                  remList.length > 12
                    ? h("div", { class: "an-muted-note" }, `+ ${remList.length - 12} siswa lainnya di bawah KKM`)
                    : null
                )
              : h("div", { class: "an-ok-empty" }, ic("fa-solid fa-circle-check"), "Seluruh siswa tuntas KKM di mapel ini!")
          )
        )
      ),
      actions: [{ label: "Tutup", variant: "btn-primary" }],
    });
  }

  // ==========================================================================
  // CUSTOM SVG CHARTS (Zero external deps • Warm Archival Paper Palette)
  // ==========================================================================
  function buildHistogramSvg(bands, onSelectBand = null) {
    const W = 560;
    const H = 195;
    const padL = 32;
    const padR = 16;
    const padT = 26;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxCount = Math.max(1, ...bands.map((b) => b.count));

    const toneFill = {
      err: "#dc3545",
      warn: "#e07a3d",
      mid: "#9a8762",
      pass: "#304b80",
      good: "#cf9615",
      great: "#198754",
    };

    const svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      class: "an-svg-chart",
      role: "img",
      "aria-label": "Histogram sebaran nilai siswa",
    });

    // Horizontal gridlines
    for (let g = 0; g <= 3; g++) {
      const y = padT + (plotH * g) / 3;
      const val = Math.round(maxCount * (1 - g / 3));
      svg.appendChild(svgEl("line", { x1: padL, y1: y, x2: W - padR, y2: y, stroke: "#e6dfd0", "stroke-dasharray": g === 3 ? "" : "3 4" }));
      svg.appendChild(svgEl("text", { x: padL - 6, y: y + 3, "text-anchor": "end", fill: "#8c8678", "font-size": 10, "font-family": "var(--font-mono)" }, val));
    }

    const slotW = plotW / bands.length;
    const barW = Math.min(58, slotW * 0.64);

    // KKM 75 vertical divider between band index 1 (65-74.9) and index 2 (75-79.9)
    const kkmX = padL + slotW * 2;
    svg.appendChild(svgEl("line", { x1: kkmX, y1: padT - 10, x2: kkmX, y2: padT + plotH, stroke: "#a61e2b", "stroke-width": 1.4, "stroke-dasharray": "4 3" }));
    svg.appendChild(svgEl("text", { x: kkmX + 4, y: padT - 12, fill: "#a61e2b", "font-size": 9.5, "font-weight": 800 }, "KKM 75"));

    bands.forEach((b, i) => {
      const cx = padL + slotW * i + slotW / 2;
      const bh = b.count > 0 ? Math.max(4, (b.count / maxCount) * plotH) : 0;
      const y = padT + plotH - bh;
      const grp = svgEl("g", { class: onSelectBand ? "an-bar-click" : "" });
      if (onSelectBand) {
        grp.addEventListener("click", () => onSelectBand(b));
      }

      if (bh > 0) {
        grp.appendChild(
          svgEl("rect", {
            x: cx - barW / 2,
            y,
            width: barW,
            height: bh,
            rx: 6,
            fill: toneFill[b.tone] || "#182644",
            opacity: "0.92",
          })
        );
      }

      grp.appendChild(
        svgEl(
          "text",
          {
            x: cx,
            y: Math.max(padT - 2, y - 6),
            "text-anchor": "middle",
            fill: "#172033",
            "font-size": 11,
            "font-weight": 800,
            "font-family": "var(--font-mono)",
          },
          b.count > 0 ? `${b.count}` : "0"
        )
      );

      grp.appendChild(
        svgEl(
          "text",
          {
            x: cx,
            y: padT + plotH + 15,
            "text-anchor": "middle",
            fill: "#334059",
            "font-size": 10.5,
            "font-weight": 700,
          },
          b.label
        )
      );

      if (b.count > 0) {
        grp.appendChild(
          svgEl(
            "text",
            {
              x: cx,
              y: padT + plotH + 28,
              "text-anchor": "middle",
              fill: "#8c8678",
              "font-size": 9.5,
              "font-family": "var(--font-mono)",
            },
            `${b.pct.toFixed(0)}%`
          )
        );
      }

      svg.appendChild(grp);
    });

    return h("div", { class: "an-chart-frame" }, svg);
  }

  function buildDualTrendSvg({ points, labelA, labelB, colorA = "#182644", colorB = "#cf9615", dashedB = false }) {
    const W = 580;
    const H = 200;
    const padL = 38;
    const padR = 24;
    const padT = 22;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allVals = [];
    for (const p of points) {
      if (p.stuAvg !== null && p.stuAvg !== undefined) allVals.push(p.stuAvg);
      if (p.clsAvg !== null && p.clsAvg !== undefined) allVals.push(p.clsAvg);
    }
    if (!allVals.length) {
      return h("div", { class: "an-muted-note" }, "Belum cukup data lintas periode untuk grafik.");
    }

    const minV = Math.max(0, Math.floor((Math.min(...allVals, ENV.KKM) - 5) / 5) * 5);
    const maxV = Math.min(100, Math.ceil((Math.max(...allVals, ENV.KKM) + 4) / 5) * 5);
    const span = Math.max(10, maxV - minV);
    const yOf = (v) => padT + plotH - ((v - minV) / span) * plotH;
    const xOf = (i) => padL + (points.length === 1 ? plotW / 2 : (plotW * i) / (points.length - 1));

    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "an-svg-chart" });

    // Grid
    for (let s = 0; s <= 4; s++) {
      const val = minV + (span * s) / 4;
      const y = yOf(val);
      svg.appendChild(svgEl("line", { x1: padL, y1: y, x2: W - padR, y2: y, stroke: "#e6dfd0", "stroke-dasharray": s === 0 ? "" : "3 4" }));
      svg.appendChild(svgEl("text", { x: padL - 6, y: y + 3, "text-anchor": "end", fill: "#8c8678", "font-size": 10, "font-family": "var(--font-mono)" }, Math.round(val)));
    }

    // KKM reference
    if (ENV.KKM >= minV && ENV.KKM <= maxV) {
      const yK = yOf(ENV.KKM);
      svg.appendChild(svgEl("line", { x1: padL, y1: yK, x2: W - padR, y2: yK, stroke: "#dc3545", "stroke-width": 1.2, "stroke-dasharray": "4 3", opacity: 0.7 }));
      svg.appendChild(svgEl("text", { x: W - padR, y: yK - 4, "text-anchor": "end", fill: "#a61e2b", "font-size": 9, "font-weight": 800 }, "KKM 75"));
    }

    const drawLine = (key, color, dashed, labelOffset) => {
      const valid = points.map((p, i) => ({ x: xOf(i), y: p[key] != null ? yOf(p[key]) : null, val: p[key] })).filter((pt) => pt.y !== null);
      if (valid.length >= 2) {
        const d = valid.map((pt, j) => `${j === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ");
        svg.appendChild(
          svgEl("path", {
            d,
            fill: "none",
            stroke: color,
            "stroke-width": dashed ? 2.2 : 3,
            "stroke-dasharray": dashed ? "6 4" : "",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
          })
        );
      }
      for (const pt of valid) {
        svg.appendChild(svgEl("circle", { cx: pt.x, cy: pt.y, r: dashed ? 4 : 5, fill: "#fffdf9", stroke: color, "stroke-width": 2.4 }));
        svg.appendChild(
          svgEl(
            "text",
            {
              x: pt.x,
              y: pt.y + labelOffset,
              "text-anchor": "middle",
              fill: color,
              "font-size": 10,
              "font-weight": 800,
              "font-family": "var(--font-mono)",
            },
            Number(pt.val).toFixed(1)
          )
        );
      }
    };

    drawLine("clsAvg", colorB, dashedB, 16);
    drawLine("stuAvg", colorA, false, -9);

    points.forEach((p, i) => {
      svg.appendChild(
        svgEl("text", { x: xOf(i), y: H - 10, "text-anchor": "middle", fill: "#334059", "font-size": 11, "font-weight": 800 }, p.code)
      );
    });

    return h(
      "div",
      { class: "an-chart-frame" },
      svg,
      h(
        "div",
        { class: "an-chart-legend" },
        h("span", null, h("i", { class: "an-leg-dot", style: { background: colorA } }), labelA),
        h("span", null, h("i", { class: `an-leg-dot${dashedB ? " is-dashed" : ""}`, style: { background: colorB } }), labelB)
      )
    );
  }

  function buildMultiClassTrendSvg() {
    const W = 680;
    const H = 250;
    const padL = 42;
    const padR = 26;
    const padT = 24;
    const padB = 38;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const seriesDefs = [
      { id: "all", label: "Semua Kelas", color: CLASS_COLORS.all, width: 3.2, dashed: false },
      ...idx.classes.map((c) => ({
        id: String(c.id),
        label: shortClassName(c.name, c.id),
        color: classColor(c.id),
        width: 2.3,
        dashed: false,
      })),
    ];

    const seriesData = seriesDefs.map((s) => {
      const vals = PERIOD_CHRONO.map((pid) => {
        const rows = s.id === "all"
          ? idx.periodData[pid].rows
          : idx.periodData[pid].rows.filter((r) => r.class_id === Number(s.id));
        const avgs = rows.filter((r) => r.avg !== null).map((r) => r.avg);
        return avgs.length >= 3 ? Number(mean(avgs).toFixed(2)) : null;
      });
      return { ...s, vals };
    });

    const activeSeries = seriesData.filter((s) => visibleTrendSeries.has(s.id));
    const allNums = [];
    for (const s of activeSeries) {
      for (const v of s.vals) if (v !== null) allNums.push(v);
    }

    const minV = allNums.length ? Math.max(50, Math.floor((Math.min(...allNums, ENV.KKM) - 4) / 5) * 5) : 65;
    const maxV = allNums.length ? Math.min(100, Math.ceil((Math.max(...allNums, ENV.KKM) + 4) / 5) * 5) : 95;
    const span = Math.max(10, maxV - minV);
    const yOf = (v) => padT + plotH - ((v - minV) / span) * plotH;
    const xOf = (i) => padL + (plotW * i) / (PERIOD_CHRONO.length - 1);

    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "an-svg-chart" });

    for (let g = 0; g <= 4; g++) {
      const v = minV + (span * g) / 4;
      const y = yOf(v);
      svg.appendChild(svgEl("line", { x1: padL, y1: y, x2: W - padR, y2: y, stroke: "#e6dfd0", "stroke-dasharray": g === 0 ? "" : "3 4" }));
      svg.appendChild(svgEl("text", { x: padL - 7, y: y + 3, "text-anchor": "end", fill: "#8c8678", "font-size": 10.5, "font-family": "var(--font-mono)" }, Math.round(v)));
    }

    if (ENV.KKM >= minV && ENV.KKM <= maxV) {
      const yK = yOf(ENV.KKM);
      svg.appendChild(svgEl("line", { x1: padL, y1: yK, x2: W - padR, y2: yK, stroke: "#dc3545", "stroke-width": 1.2, "stroke-dasharray": "4 3", opacity: 0.72 }));
      svg.appendChild(svgEl("text", { x: W - padR, y: yK - 4, "text-anchor": "end", fill: "#a61e2b", "font-size": 9.5, "font-weight": 800 }, "KKM 75"));
    }

    // Draw individual classes first, then "all" on top
    const ordered = [...activeSeries].sort((a, b) => (a.id === "all" ? 1 : b.id === "all" ? -1 : 0));
    for (const s of ordered) {
      const pts = s.vals
        .map((v, i) => (v !== null ? { x: xOf(i), y: yOf(v), v, i } : null))
        .filter(Boolean);
      if (pts.length >= 2) {
        const d = pts.map((p, k) => `${k === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        svg.appendChild(
          svgEl("path", {
            d,
            fill: "none",
            stroke: s.color,
            "stroke-width": s.width,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            opacity: s.id === "all" ? 1 : 0.85,
          })
        );
      }
      for (const p of pts) {
        svg.appendChild(svgEl("circle", { cx: p.x, cy: p.y, r: s.id === "all" ? 5 : 3.8, fill: "#fffdf9", stroke: s.color, "stroke-width": 2.3 }));
        if (s.id === "all" || activeSeries.length <= 2) {
          svg.appendChild(
            svgEl(
              "text",
              {
                x: p.x,
                y: p.y - 9,
                "text-anchor": "middle",
                fill: s.color,
                "font-size": 10.5,
                "font-weight": 800,
                "font-family": "var(--font-mono)",
              },
              p.v.toFixed(1)
            )
          );
        }
      }
    }

    PERIOD_CHRONO.forEach((pid, i) => {
      const m = examMeta(pid);
      svg.appendChild(svgEl("text", { x: xOf(i), y: H - 16, "text-anchor": "middle", fill: "#172033", "font-size": 11.5, "font-weight": 800 }, m.code));
      svg.appendChild(svgEl("text", { x: xOf(i), y: H - 4, "text-anchor": "middle", fill: "#8c8678", "font-size": 9 }, m.term.replace("Kelas ", "Kls ")));
    });

    const toggleRow = h(
      "div",
      { class: "an-series-toggles" },
      seriesData.map((s) => {
        const on = visibleTrendSeries.has(s.id);
        return h(
          "button",
          {
            type: "button",
            class: `an-series-pill${on ? " active" : ""}`,
            style: { "--ser-c": s.color },
            onClick: () => {
              if (on && visibleTrendSeries.size === 1) return;
              if (on) visibleTrendSeries.delete(s.id);
              else visibleTrendSeries.add(s.id);
              renderPage();
            },
          },
          h("span", { class: "an-series-dot" }),
          s.label
        );
      })
    );

    return h("div", { class: "an-chart-frame" }, toggleRow, svg);
  }

  // ==========================================================================
  // HERO & SCOPE BAR
  // ==========================================================================
  function buildHero(scopedRows, summary) {
    const meta = examMeta(activePeriod);
    const clsName =
      activeClass === "all"
        ? `Semua Kelas (${idx.classes.length} RPL)`
        : (idx.classMap.get(Number(activeClass)) && idx.classMap.get(Number(activeClass)).name) || `Kelas ${activeClass}`;

    return h(
      "section",
      { class: "an-hero" },
      h(
        "div",
        { class: "an-hero-left" },
        h(
          "div",
          { class: "an-hero-eyebrow" },
          ic("fa-solid fa-crown"),
          "SUPER ADMIN ANALYTICS • PRIVAT"
        ),
        h("h1", null, "Analisis Nilai Seluruh Siswa"),
        h(
          "p",
          null,
          `${meta.code} — ${meta.title} (${meta.term}) • `,
          h("strong", { style: { color: "var(--gold-200)" } }, clsName),
          ` • ${summary.studentCount} siswa terdata`
        )
      ),
      h(
        "div",
        { class: "an-hero-actions" },
        h(
          "button",
          { type: "button", class: "btn btn-sm btn-gold", onClick: () => exportCurrentCsv() },
          ic("fa-solid fa-file-csv"),
          "Export CSV"
        ),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm an-btn-ghost",
            onClick: () => loadData(true),
          },
          ic("fa-solid fa-rotate-right"),
          "Segarkan"
        )
      )
    );
  }

  function buildScopeBar() {
    const pObj = idx.periodData[activePeriod];
    const hasHidden = pObj && pObj.hiddenTotal > 0;

    return h(
      "div",
      { class: "an-scope-card" },
      h(
        "div",
        { class: "an-scope-row" },
        h("span", { class: "an-scope-lbl" }, ic("fa-solid fa-calendar-check"), "Periode"),
        h(
          "div",
          { class: "an-pill-group" },
          PERIOD_NEWEST_FIRST.map((pid) => {
            const cnt = idx.periodData[pid] ? idx.periodData[pid].rows.length : 0;
            return h(
              "button",
              {
                type: "button",
                class: `an-pill${activePeriod === pid ? " active" : ""}${cnt === 0 ? " is-dim" : ""}`,
                onClick: () => {
                  if (activePeriod === pid) return;
                  activePeriod = pid;
                  if (rankSortBy.startsWith("subj:")) rankSortBy = "avg";
                  ensureCompareDefaults();
                  syncUrl();
                  renderPage();
                },
              },
              examMeta(pid).code,
              h("span", { class: "an-pill-cnt mono" }, String(cnt))
            );
          })
        )
      ),
      h(
        "div",
        { class: "an-scope-row" },
        h("span", { class: "an-scope-lbl" }, ic("fa-solid fa-users"), "Kelas"),
        h(
          "div",
          { class: "an-pill-group" },
          h(
            "button",
            {
              type: "button",
              class: `an-pill${activeClass === "all" ? " active" : ""}`,
              onClick: () => {
                if (activeClass === "all") return;
                activeClass = "all";
                ensureCompareDefaults();
                syncUrl();
                renderPage();
              },
            },
            "Semua Kelas"
          ),
          idx.classes.map((c) => {
            const cnt = idx.periodData[activePeriod]
              ? idx.periodData[activePeriod].rows.filter((r) => r.class_id === Number(c.id)).length
              : 0;
            return h(
              "button",
              {
                type: "button",
                class: `an-pill${activeClass === String(c.id) ? " active" : ""}${cnt === 0 ? " is-dim" : ""}`,
                onClick: () => {
                  if (activeClass === String(c.id)) return;
                  activeClass = String(c.id);
                  ensureCompareDefaults();
                  syncUrl();
                  renderPage();
                },
              },
              h("span", { class: "an-cls-dot", style: { background: classColor(c.id) } }),
              shortClassName(c.name, c.id),
              h("span", { class: "an-pill-cnt mono" }, String(cnt))
            );
          })
        ),
        hasHidden
          ? h(
              "button",
              {
                type: "button",
                class: `an-hidden-toggle${includeHidden ? " is-on" : ""}`,
                title: "Sertakan atau kecualikan mapel yang sedang disembunyikan di nilai_config",
                onClick: () => {
                  includeHidden = !includeHidden;
                  idx = buildAnalyticsIndex(rawPayload, includeHidden);
                  renderPage();
                },
              },
              ic(includeHidden ? "fa-solid fa-eye" : "fa-solid fa-eye-slash"),
              includeHidden ? "Mapel Terkunci: Ikut" : "Mapel Terkunci: Disembunyikan"
            )
          : null
      )
    );
  }

  function buildTabsBar() {
    const tabs = [
      { key: "ringkasan", label: "Ringkasan", icon: "fa-solid fa-gauge-high" },
      { key: "peringkat", label: "Peringkat & Matriks", icon: "fa-solid fa-table-cells" },
      { key: "mapel", label: "Analisis Mapel", icon: "fa-solid fa-book-open-reader" },
      { key: "tren", label: "Tren & Progres", icon: "fa-solid fa-chart-line" },
      { key: "bandingkan", label: "Bandingkan & Radar", icon: "fa-solid fa-scale-balanced" },
    ];
    return h(
      "div",
      { class: "an-tabs", role: "tablist" },
      tabs.map((t) =>
        h(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": activeTab === t.key ? "true" : "false",
            class: `an-tab-btn${activeTab === t.key ? " active" : ""}`,
            onClick: () => {
              if (activeTab === t.key) return;
              activeTab = t.key;
              syncUrl();
              renderPage();
            },
          },
          ic(t.icon),
          t.label
        )
      )
    );
  }

  // ==========================================================================
  // TAB 1: RINGKASAN & PERBANDINGAN KELAS
  // ==========================================================================
  function renderOverviewTab(scopedRows, summary) {
    if (!summary.studentCount) {
      return h("div", { class: "empty-box" }, ic("fa-solid fa-inbox"), h("div", null, "Belum ada data nilai untuk filter periode & kelas ini."));
    }

    const prevPid = getPrevPeriodId(activePeriod);
    const prevSummary = prevPid ? summarizeRows(getScopedRows(prevPid, activeClass), idx.periodData[prevPid].keys) : null;
    const avgDelta = prevSummary && prevSummary.avg !== null && summary.avg !== null
      ? Number((summary.avg - prevSummary.avg).toFixed(2))
      : null;

    const kpiRow = h(
      "div",
      { class: "an-kpi-grid" },
      h(
        "div",
        { class: "an-kpi-card is-accent" },
        h("div", { class: "an-kpi-lbl" }, `Rata-Rata ${examMeta(activePeriod).code}`),
        h("div", { class: "an-kpi-val mono" }, fmtNum(summary.avg)),
        h(
          "div",
          { class: `an-kpi-sub ${avgDelta !== null ? (avgDelta >= 0 ? "is-up" : "is-down") : ""}` },
          avgDelta !== null
            ? `${fmtDelta(avgDelta)} vs ${examMeta(prevPid).code} • Med ${fmtNum(summary.median)}`
            : `Median ${fmtNum(summary.median)} • σ ${fmtNum(summary.stdDev)}`
        )
      ),
      h(
        "div",
        { class: "an-kpi-card" },
        h("div", { class: "an-kpi-lbl" }, "Tuntas KKM (≥ 75)"),
        h("div", { class: "an-kpi-val mono is-up" }, `${summary.passAvgRate.toFixed(1)}%`),
        h("div", { class: "an-kpi-sub" }, `${summary.passAvgCount}/${summary.studentCount} siswa • ${summary.allCleanCount} tuntas total`)
      ),
      h(
        "div",
        { class: "an-kpi-card" },
        h("div", { class: "an-kpi-lbl" }, "Siswa Tertinggi"),
        h("div", { class: "an-kpi-val mono" }, summary.topStudent ? fmtNum(summary.topStudent.avg) : "—"),
        h(
          "div",
          {
            class: "an-kpi-sub is-link",
            title: summary.topStudent ? summary.topStudent.full_name : "",
            onClick: () => summary.topStudent && openStudentModal(summary.topStudent.user_id, activePeriod),
          },
          summary.topStudent ? `${summary.topStudent.full_name} (${summary.topStudent.class_short})` : "—"
        )
      ),
      h(
        "div",
        { class: "an-kpi-card" },
        h("div", { class: "an-kpi-lbl" }, "Ada Nilai Remedial"),
        h("div", { class: `an-kpi-val mono ${summary.hasRemStudents > 0 ? "is-down" : "is-up"}` }, String(summary.hasRemStudents)),
        h("div", { class: "an-kpi-sub" }, `${summary.remEntries} nilai < 75 dari ${summary.totalEntries} entri`)
      )
    );

    // Class Comparison Section (always shows all classes that have data in this period)
    const pObj = idx.periodData[activePeriod];
    const classCards = idx.classes.map((c) => {
      const cRows = pObj.rows.filter((r) => r.class_id === Number(c.id));
      const cSum = summarizeRows(cRows, pObj.keys);
      const prevRowsCls = prevPid ? idx.periodData[prevPid].rows.filter((r) => r.class_id === Number(c.id)) : [];
      const prevClsSum = prevRowsCls.length ? summarizeRows(prevRowsCls, idx.periodData[prevPid].keys) : null;
      const cDelta = prevClsSum && prevClsSum.avg !== null && cSum.avg !== null
        ? Number((cSum.avg - prevClsSum.avg).toFixed(2))
        : null;
      return { c, cSum, cDelta };
    });

    const bestClassAvg = Math.max(...classCards.map((x) => x.cSum.avg || 0));

    const classComparisonCard = h(
      "section",
      { class: "an-panel" },
      h(
        "div",
        { class: "an-panel-head" },
        h("h2", null, ic("fa-solid fa-layer-group"), `Perbandingan Antar Kelas (${examMeta(activePeriod).code})`),
        h("span", { class: "an-panel-sub" }, "Klik kartu kelas untuk memfilter seluruh analitik")
      ),
      h(
        "div",
        { class: "an-class-grid" },
        classCards.map(({ c, cSum, cDelta }) => {
          const isSelected = activeClass === String(c.id);
          const isLeader = cSum.avg !== null && cSum.avg === bestClassAvg && bestClassAvg > 0;
          return h(
            "button",
            {
              type: "button",
              class: `an-class-card${isSelected ? " is-selected" : ""}${!cSum.studentCount ? " is-empty" : ""}`,
              style: { "--cls-c": classColor(c.id) },
              onClick: () => {
                activeClass = isSelected ? "all" : String(c.id);
                ensureCompareDefaults();
                syncUrl();
                renderPage();
              },
            },
            h(
              "div",
              { class: "an-class-card-top" },
              h("strong", null, c.name),
              isLeader ? h("span", { class: "badge badge-gold" }, ic("fa-solid fa-crown"), "Tertinggi") : h("span", { class: "mono an-cls-n" }, `${cSum.studentCount} siswa`)
            ),
            h(
              "div",
              { class: "an-class-avg-row" },
              h("span", { class: "an-class-avg mono" }, fmtNum(cSum.avg)),
              cDelta !== null
                ? h("span", { class: `an-delta-pill ${cDelta >= 0 ? "is-up" : "is-down"} mono` }, fmtDelta(cDelta))
                : null
            ),
            h(
              "div",
              { class: "an-class-bar-track" },
              h("div", { class: "an-class-bar-fill", style: { width: `${Math.min(100, cSum.avg || 0)}%` } })
            ),
            h(
              "div",
              { class: "an-class-meta-grid" },
              h("span", null, "Med ", h("strong", { class: "mono" }, fmtNum(cSum.median, 1))),
              h("span", null, "Tuntas ", h("strong", { class: "mono" }, `${cSum.allCleanCount}/${cSum.studentCount}`)),
              h("span", null, "Rem ", h("strong", { class: `mono ${cSum.hasRemStudents ? "is-down" : "is-up"}` }, String(cSum.hasRemStudents)))
            )
          );
        })
      )
    );

    // Histogram + Subject Extreme Highlights
    const validSubjs = summary.subjects.filter((s) => s.avg !== null).sort((a, b) => a.avg - b.avg);
    const hardestSubjs = validSubjs.slice(0, 3);
    const easiestSubjs = [...validSubjs].reverse().slice(0, 3);

    const distPanel = h(
      "section",
      { class: "an-panel" },
      h(
        "div",
        { class: "an-panel-head" },
        h("h2", null, ic("fa-solid fa-chart-column"), "Distribusi Rata-Rata Siswa"),
        h("span", { class: "an-panel-sub" }, "Klik batang untuk lihat daftar siswanya")
      ),
      buildHistogramSvg(summary.bands, (band) => {
        rankFilter = `band:${band.id}`;
        activeTab = "peringkat";
        syncUrl();
        renderPage();
      }),
      h(
        "div",
        { class: "an-subj-spotlight" },
        h(
          "div",
          { class: "an-spot-box is-hard" },
          h("span", { class: "an-spot-lbl" }, ic("fa-solid fa-fire"), "3 Mapel Paling Menantang"),
          hardestSubjs.map((s) =>
            h(
              "button",
              { type: "button", class: "an-spot-item", onClick: () => openSubjectModal(s) },
              h("span", null, s.label),
              h("strong", { class: "mono" }, `${fmtNum(s.avg, 1)} (${s.remCount} rem)`)
            )
          )
        ),
        h(
          "div",
          { class: "an-spot-box is-easy" },
          h("span", { class: "an-spot-lbl" }, ic("fa-solid fa-star"), "3 Mapel Rata-Rata Tertinggi"),
          easiestSubjs.map((s) =>
            h(
              "button",
              { type: "button", class: "an-spot-item", onClick: () => openSubjectModal(s) },
              h("span", null, s.label),
              h("strong", { class: "mono" }, `${fmtNum(s.avg, 1)} (${s.passRate.toFixed(0)}% tuntas)`)
            )
          )
        )
      )
    );

    // Top 5 Leaderboard & Top 5 Movers
    const top5 = scopedRows
      .filter((r) => r.avg !== null)
      .sort((a, b) => b.avg - a.avg || a.remCount - b.remCount)
      .slice(0, 5);

    const moversPool = scopedRows.filter((r) => r.deltaAvg !== null);
    const movers = [...moversPool]
      .sort((a, b) => (moverMode === "up" ? b.deltaAvg - a.deltaAvg : a.deltaAvg - b.deltaAvg))
      .slice(0, 5);

    const twoColBottom = h(
      "div",
      { class: "an-two-col" },
      h(
        "section",
        { class: "an-panel" },
        h(
          "div",
          { class: "an-panel-head" },
          h("h2", null, ic("fa-solid fa-medal"), "Top 5 Peringkat"),
          h(
            "button",
            {
              type: "button",
              class: "btn btn-sm btn-subtle",
              onClick: () => {
                activeTab = "peringkat";
                rankFilter = "all";
                rankSortBy = "avg";
                rankSortDir = "desc";
                syncUrl();
                renderPage();
              },
            },
            "Lihat Semua →"
          )
        ),
        h(
          "div",
          { class: "an-rank-mini-list" },
          top5.map((r, i) =>
            h(
              "button",
              { type: "button", class: "an-rank-mini-row", onClick: () => openStudentModal(r.user_id, activePeriod) },
              h("span", { class: `an-rank-dot${i < 3 ? ` is-top-${i + 1}` : ""}` }, String(i + 1)),
              h(
                "div",
                { class: "an-rank-mini-info" },
                h("strong", null, r.full_name),
                h(
                  "span",
                  null,
                  r.class_short,
                  r.deltaAvg !== null ? ` • ${fmtDelta(r.deltaAvg)} vs ${examMeta(r.prevPeriodId).code}` : ""
                )
              ),
              h("strong", { class: "mono an-rank-mini-score" }, fmtNum(r.avg))
            )
          )
        )
      ),
      h(
        "section",
        { class: "an-panel" },
        h(
          "div",
          { class: "an-panel-head" },
          h("h2", null, ic("fa-solid fa-bolt"), "Pergerakan Terbesar"),
          h(
            "div",
            { class: "an-seg-mini" },
            h(
              "button",
              {
                type: "button",
                class: moverMode === "up" ? "active" : "",
                onClick: () => {
                  moverMode = "up";
                  renderPage();
                },
              },
              "Naik 📈"
            ),
            h(
              "button",
              {
                type: "button",
                class: moverMode === "down" ? "active" : "",
                onClick: () => {
                  moverMode = "down";
                  renderPage();
                },
              },
              "Turun 📉"
            )
          )
        ),
        movers.length
          ? h(
              "div",
              { class: "an-rank-mini-list" },
              movers.map((r) =>
                h(
                  "button",
                  { type: "button", class: "an-rank-mini-row", onClick: () => openStudentModal(r.user_id, activePeriod) },
                  h(
                    "div",
                    { class: "an-rank-mini-info" },
                    h("strong", null, r.full_name),
                    h("span", null, `${r.class_short} • ${examMeta(r.prevPeriodId).code} ${fmtNum(r.prevAvg, 1)} → ${fmtNum(r.avg, 1)}`)
                  ),
                  h(
                    "span",
                    { class: `an-delta-pill ${r.deltaAvg >= 0 ? "is-up" : "is-down"} mono` },
                    fmtDelta(r.deltaAvg)
                  )
                )
              )
            )
          : h("div", { class: "an-muted-note" }, "Belum ada periode pembanding sebelumnya untuk siswa pada filter ini.")
      )
    );

    return h("div", { class: "an-stack" }, kpiRow, classComparisonCard, distPanel, twoColBottom);
  }

  // ==========================================================================
  // TAB 2: PERINGKAT & MATRIKS NILAI SISWA
  // ==========================================================================
  function renderLeaderboardTab(scopedRows) {
    const pObj = idx.periodData[activePeriod];
    const keys = pObj.keys;
    const tableHost = h("div", { class: "an-table-host" });

    const toggleSort = (colKey) => {
      if (rankSortBy === colKey) {
        rankSortDir = rankSortDir === "desc" ? "asc" : "desc";
      } else {
        rankSortBy = colKey;
        rankSortDir = colKey === "name" ? "asc" : "desc";
      }
      paintTable();
    };

    const paintTable = () => {
      const q = rankSearch.trim().toLowerCase();
      let list = scopedRows.filter((r) => r.avg !== null);
      if (q) list = list.filter((r) => r.search_text.includes(q));

      if (rankFilter === "great") list = list.filter((r) => r.avg >= 90);
      else if (rankFilter === "clean") list = list.filter((r) => r.allPassed);
      else if (rankFilter === "rem") list = list.filter((r) => r.remCount > 0);
      else if (rankFilter === "low") list = list.filter((r) => r.avg < ENV.KKM);
      else if (rankFilter.startsWith("band:")) {
        const bid = rankFilter.slice(5);
        const band = SCORE_BANDS.find((b) => b.id === bid);
        if (band) list = list.filter((r) => r.avg >= band.min && r.avg < band.max);
      }

      const dir = rankSortDir === "asc" ? 1 : -1;
      list.sort((a, b) => {
        if (rankSortBy === "name") return dir * a.full_name.localeCompare(b.full_name);
        if (rankSortBy === "delta") {
          const av = a.deltaAvg ?? -9999;
          const bv = b.deltaAvg ?? -9999;
          return dir * (av - bv) || b.avg - a.avg;
        }
        if (rankSortBy === "rem") return dir * (a.remCount - b.remCount) || a.avg - b.avg;
        if (rankSortBy.startsWith("subj:")) {
          const sk = rankSortBy.slice(5);
          const av = a.scores[sk] ?? -1;
          const bv = b.scores[sk] ?? -1;
          return dir * (av - bv) || b.avg - a.avg;
        }
        return dir * (a.avg - b.avg) || a.remCount - b.remCount || a.full_name.localeCompare(b.full_name);
      });

      if (!list.length) {
        mount(
          tableHost,
          h("div", { class: "empty-box" }, ic("fa-solid fa-magnifying-glass"), h("div", null, "Tidak ada siswa yang cocok dengan filter pencarian ini."))
        );
        return;
      }

      const sortArrow = (col) => (rankSortBy === col ? (rankSortDir === "desc" ? " ↓" : " ↑") : "");

      if (rankViewMode === "matrix") {
        const matrixTable = h(
          "div",
          { class: "an-sheet" },
          h(
            "div",
            { class: "an-sheet-meta" },
            h("span", null, `Menampilkan `, h("strong", { class: "mono" }, String(list.length)), ` siswa • Klik header mapel untuk mengurutkan, klik nama untuk detail`),
            h(
              "div",
              { class: "an-heat-legend" },
              h("span", { class: "an-hl-chip is-great" }, "≥ 90"),
              h("span", { class: "an-hl-chip is-pass" }, "75–89"),
              h("span", { class: "an-hl-chip is-err" }, "< 75")
            )
          ),
          h(
            "div",
            { class: "table-scroll an-matrix-scroll" },
            h(
              "table",
              { class: "an-matrix-table" },
              h(
                "thead",
                null,
                h(
                  "tr",
                  null,
                  h("th", { class: "an-sticky-col an-col-student", onClick: () => toggleSort("name") }, `Siswa${sortArrow("name")}`),
                  keys.map((k) =>
                    h(
                      "th",
                      {
                        class: `num an-th-sort${rankSortBy === `subj:${k}` ? " is-sorted" : ""}`,
                        title: `${subjectLabel(activePeriod, k)} — klik untuk urutkan`,
                        onClick: () => toggleSort(`subj:${k}`),
                      },
                      `${subjectShort(k)}${sortArrow(`subj:${k}`)}`
                    )
                  ),
                  h(
                    "th",
                    {
                      class: `num an-th-sort an-col-avg-head${rankSortBy === "avg" ? " is-sorted" : ""}`,
                      onClick: () => toggleSort("avg"),
                    },
                    `Rata²${sortArrow("avg")}`
                  )
                )
              ),
              h(
                "tbody",
                null,
                list.map((r) =>
                  h(
                    "tr",
                    { class: "clickable", onClick: () => openStudentModal(r.user_id, activePeriod) },
                    h(
                      "td",
                      { class: "an-sticky-col an-col-student" },
                      h(
                        "div",
                        { class: "an-stu-cell" },
                        h("span", { class: "an-rank-tag mono" }, `#${activeClass === "all" ? r.rankOverall : r.rankClass}`),
                        h(
                          "div",
                          { class: "an-stu-cell-txt" },
                          h("strong", null, r.full_name),
                          activeClass === "all"
                            ? h("span", { class: "an-cls-chip", style: { "--cls-c": classColor(r.class_id) } }, r.class_short)
                            : null
                        )
                      )
                    ),
                    keys.map((k) => {
                      const val = r.scores[k];
                      const tone = scoreTone(val);
                      return h("td", { class: `num mono an-heat-cell is-${tone}` }, fmtScore(val));
                    }),
                    h("td", { class: `num mono an-matrix-avg is-${scoreTone(r.avg)}` }, fmtNum(r.avg))
                  )
                )
              )
            )
          )
        );
        mount(tableHost, matrixTable);
        return;
      }

      // Leaderboard view
      const leaderTable = h(
        "div",
        { class: "an-sheet" },
        h(
          "div",
          { class: "an-sheet-meta" },
          h("span", null, `Menampilkan `, h("strong", { class: "mono" }, String(list.length)), ` dari ${scopedRows.length} siswa • Klik baris siswa untuk lihat rapor lengkap`)
        ),
        h(
          "div",
          { class: "table-scroll" },
          h(
            "table",
            { class: "an-leader-table" },
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                h("th", { class: "num", style: { width: "54px" } }, "Rank"),
                h("th", { class: "an-th-sort", onClick: () => toggleSort("name") }, `Nama Siswa${sortArrow("name")}`),
                activeClass === "all" ? h("th", null, "Kelas") : null,
                h("th", { class: "num an-th-sort", onClick: () => toggleSort("avg") }, `Rata-Rata${sortArrow("avg")}`),
                h("th", { class: "num an-th-sort an-hide-sm", onClick: () => toggleSort("delta") }, `Delta${sortArrow("delta")}`),
                h("th", { class: "num an-th-sort", onClick: () => toggleSort("rem") }, `Tuntas${sortArrow("rem")}`),
                h("th", { class: "an-hide-md" }, "Terkuat / Terendah")
              )
            ),
            h(
              "tbody",
              null,
              list.map((r) => {
                const shownRank = activeClass === "all" ? r.rankOverall : r.rankClass;
                const avgTone = scoreTone(r.avg);
                return h(
                  "tr",
                  { class: "clickable", onClick: () => openStudentModal(r.user_id, activePeriod) },
                  h(
                    "td",
                    { class: "num" },
                    h("span", { class: `an-rank-dot${shownRank <= 3 ? ` is-top-${shownRank}` : ""}` }, String(shownRank))
                  ),
                  h(
                    "td",
                    null,
                    h("div", { class: "an-leader-name" }, r.full_name),
                    activeClass === "all" && r.rankClass
                      ? h("div", { class: "an-leader-sub" }, `Rank #${r.rankClass} di ${r.class_short}`)
                      : r.rankOverall
                        ? h("div", { class: "an-leader-sub" }, `Rank #${r.rankOverall} angkatan (Top ${r.percentile}%)`)
                        : null
                  ),
                  activeClass === "all"
                    ? h("td", null, h("span", { class: "an-cls-chip", style: { "--cls-c": classColor(r.class_id) } }, r.class_short))
                    : null,
                  h("td", { class: `num mono an-leader-avg is-${avgTone}` }, fmtNum(r.avg)),
                  h(
                    "td",
                    { class: "num mono an-hide-sm" },
                    r.deltaAvg !== null
                      ? h("span", { class: `an-delta-pill ${r.deltaAvg >= 0 ? "is-up" : "is-down"}` }, fmtDelta(r.deltaAvg))
                      : h("span", { style: { color: "var(--ink-400)" } }, "—")
                  ),
                  h(
                    "td",
                    { class: "num mono" },
                    h("span", { class: `badge ${r.remCount === 0 ? "badge-ok" : "badge-err"}` }, `${r.passCount}/${r.filled}`)
                  ),
                  h(
                    "td",
                    { class: "an-hide-md an-hl-pair" },
                    r.best ? h("span", { class: "an-mini-tag is-ok" }, `${subjectShort(r.best.key)} ${fmtScore(r.best.score)}`) : null,
                    r.low ? h("span", { class: `an-mini-tag ${r.low.score < ENV.KKM ? "is-err" : "is-muted"}` }, `${subjectShort(r.low.key)} ${fmtScore(r.low.score)}`) : null
                  )
                );
              })
            )
          )
        )
      );
      mount(tableHost, leaderTable);
    };

    const filterPills = [
      { id: "all", label: "Semua" },
      { id: "great", label: "≥ 90" },
      { id: "clean", label: "Tuntas Total" },
      { id: "rem", label: "Ada Remedial" },
      { id: "low", label: "Rata² < 75" },
    ];
    if (rankFilter.startsWith("band:")) {
      const b = SCORE_BANDS.find((x) => x.id === rankFilter.slice(5));
      if (b) filterPills.push({ id: rankFilter, label: `Rentang ${b.label} ✕` });
    }

    const searchInput = h("input", {
      type: "search",
      class: "input",
      placeholder: "Cari nama siswa atau kelas...",
      value: rankSearch,
      onInput: (e) => {
        rankSearch = e.target.value;
        paintTable();
      },
    });

    const sortSelect = h(
      "select",
      {
        class: "select an-inline-select",
        value: rankSortBy,
        onChange: (e) => {
          rankSortBy = e.target.value;
          rankSortDir = rankSortBy === "name" ? "asc" : "desc";
          paintTable();
        },
      },
      h("option", { value: "avg", selected: rankSortBy === "avg" }, "Urut: Peringkat / Rata²"),
      h("option", { value: "delta", selected: rankSortBy === "delta" }, "Urut: Lonjakan Tertinggi"),
      h("option", { value: "rem", selected: rankSortBy === "rem" }, "Urut: Jumlah Remedial"),
      h("option", { value: "name", selected: rankSortBy === "name" }, "Urut: Nama (A–Z)"),
      keys.map((k) =>
        h("option", { value: `subj:${k}`, selected: rankSortBy === `subj:${k}` }, `Mapel: ${subjectLabel(activePeriod, k)}`)
      )
    );

    const toolbar = h(
      "div",
      { class: "an-toolbar-card" },
      h(
        "div",
        { class: "an-toolbar-top" },
        h("div", { class: "search-box an-search-grow" }, ic("fa-solid fa-magnifying-glass"), searchInput),
        sortSelect,
        h(
          "div",
          { class: "an-view-switch" },
          h(
            "button",
            {
              type: "button",
              class: rankViewMode === "leaderboard" ? "active" : "",
              onClick: () => {
                rankViewMode = "leaderboard";
                syncUrl();
                renderPage();
              },
            },
            ic("fa-solid fa-list-ol"),
            "Peringkat"
          ),
          h(
            "button",
            {
              type: "button",
              class: rankViewMode === "matrix" ? "active" : "",
              onClick: () => {
                rankViewMode = "matrix";
                syncUrl();
                renderPage();
              },
            },
            ic("fa-solid fa-table-cells"),
            "Matriks Mapel"
          )
        )
      ),
      h(
        "div",
        { class: "an-filter-row" },
        filterPills.map((fp) =>
          h(
            "button",
            {
              type: "button",
              class: `an-filter-pill${rankFilter === fp.id ? " active" : ""}`,
              onClick: () => {
                rankFilter = rankFilter === fp.id && fp.id.startsWith("band:") ? "all" : fp.id;
                renderPage();
              },
            },
            fp.label
          )
        )
      )
    );

    paintTable();
    return h("div", { class: "an-stack" }, toolbar, tableHost);
  }

  // ==========================================================================
  // TAB 3: ANALISIS PER MAPEL + HEATMAP KELAS × MAPEL
  // ==========================================================================
  function renderSubjectsTab(scopedRows, summary) {
    const pObj = idx.periodData[activePeriod];
    const subjs = [...summary.subjects].filter((s) => s.count > 0);
    if (!subjs.length) {
      return h("div", { class: "empty-box" }, ic("fa-solid fa-book"), h("div", null, "Belum ada data nilai mapel pada filter ini."));
    }

    if (subjectSortBy === "avg_asc") subjs.sort((a, b) => a.avg - b.avg);
    else if (subjectSortBy === "avg_desc") subjs.sort((a, b) => b.avg - a.avg);
    else if (subjectSortBy === "rem_desc") subjs.sort((a, b) => b.remCount - a.remCount || a.avg - b.avg);
    else if (subjectSortBy === "sd_desc") subjs.sort((a, b) => b.stdDev - a.stdDev);
    else subjs.sort((a, b) => a.order - b.order);

    const sortBar = h(
      "div",
      { class: "an-panel-head" },
      h("h2", null, ic("fa-solid fa-book-open-reader"), `Statistik & Tingkat Kesulitan Mapel (${examMeta(activePeriod).code})`),
      h(
        "select",
        {
          class: "select an-inline-select",
          value: subjectSortBy,
          onChange: (e) => {
            subjectSortBy = e.target.value;
            renderPage();
          },
        },
        h("option", { value: "avg_asc", selected: subjectSortBy === "avg_asc" }, "Tersulit dulu (Rata² terendah)"),
        h("option", { value: "avg_desc", selected: subjectSortBy === "avg_desc" }, "Termudah dulu (Rata² tertinggi)"),
        h("option", { value: "rem_desc", selected: subjectSortBy === "rem_desc" }, "Remedial terbanyak"),
        h("option", { value: "sd_desc", selected: subjectSortBy === "sd_desc" }, "Sebaran terlebar (σ tertinggi)"),
        h("option", { value: "default", selected: subjectSortBy === "default" }, "Urutan standar rapor")
      )
    );

    const subjTable = h(
      "section",
      { class: "an-panel" },
      sortBar,
      h("p", { class: "an-panel-hint" }, "Klik baris mapel untuk membuka histogram distribusi, peraih nilai tertinggi, dan daftar siswa remedial."),
      h(
        "div",
        { class: "table-scroll" },
        h(
          "table",
          { class: "an-subj-table" },
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", null, "Mata Pelajaran"),
              h("th", { class: "num" }, "Rata²"),
              h("th", { class: "an-hide-sm", style: { minWidth: "130px" } }, "Visual & KKM 75"),
              h("th", { class: "num an-hide-md" }, "Med"),
              h("th", { class: "num an-hide-md" }, "Min–Max"),
              h("th", { class: "num an-hide-md", title: "Standar Deviasi (semakin besar = kesenjangan nilai makin lebar)" }, "σ"),
              h("th", { class: "num" }, "% Tuntas"),
              h("th", { class: "num" }, "Rem")
            )
          ),
          h(
            "tbody",
            null,
            subjs.map((s) => {
              const tone = scoreTone(s.avg);
              return h(
                "tr",
                { class: "clickable", onClick: () => openSubjectModal(s) },
                h(
                  "td",
                  null,
                  h("strong", null, s.label),
                  h("div", { class: "an-leader-sub" }, `${s.count} siswa • ${s.greatCount} nilai ≥ 90`)
                ),
                h("td", { class: `num mono an-score-txt is-${tone}` }, fmtNum(s.avg)),
                h(
                  "td",
                  { class: "an-hide-sm" },
                  h(
                    "div",
                    { class: "an-bar-kkm" },
                    h("div", { class: `an-bar-kkm-fill is-${tone}`, style: { width: `${Math.min(100, s.avg || 0)}%` } }),
                    h("span", { class: "an-bar-kkm-tick", style: { left: `${ENV.KKM}%` } })
                  )
                ),
                h("td", { class: "num mono an-hide-md" }, fmtNum(s.median, 1)),
                h("td", { class: "num mono an-hide-md" }, `${fmtScore(s.min)}–${fmtScore(s.max)}`),
                h("td", { class: "num mono an-hide-md", style: { color: "var(--ink-500)" } }, fmtNum(s.stdDev, 1)),
                h("td", { class: "num mono" }, `${s.passRate.toFixed(0)}%`),
                h(
                  "td",
                  { class: "num mono" },
                  h("span", { class: `badge ${s.remCount === 0 ? "badge-ok" : "badge-err"}` }, String(s.remCount))
                )
              );
            })
          )
        )
      )
    );

    // Heatmap Matrix: Class × Subject (across all 4 active classes in this period)
    const keys = pObj.keys;
    const classAvgs = idx.classes.map((c) => {
      const cRows = pObj.rows.filter((r) => r.class_id === Number(c.id));
      const map = {};
      for (const k of keys) {
        const vals = cRows.map((r) => r.scores[k]).filter((v) => v !== undefined);
        map[k] = vals.length ? Number(mean(vals).toFixed(1)) : null;
      }
      const overallVals = cRows.filter((r) => r.avg !== null).map((r) => r.avg);
      return { c, map, overall: overallVals.length ? Number(mean(overallVals).toFixed(2)) : null, count: cRows.length };
    });

    const maxBySubj = {};
    for (const k of keys) {
      const vals = classAvgs.map((x) => x.map[k]).filter((v) => v !== null);
      maxBySubj[k] = vals.length ? Math.max(...vals) : null;
    }

    const heatmapCard = h(
      "section",
      { class: "an-panel" },
      h(
        "div",
        { class: "an-panel-head" },
        h("h2", null, ic("fa-solid fa-table-cells-large"), `Heatmap Rata-Rata Kelas × Mapel (${examMeta(activePeriod).code})`),
        h("span", { class: "an-panel-sub" }, "Tanda ★ = kelas tertinggi di mapel tersebut")
      ),
      h(
        "div",
        { class: "table-scroll" },
        h(
          "table",
          { class: "an-matrix-table" },
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", { class: "an-sticky-col" }, "Kelas"),
              keys.map((k) => h("th", { class: "num", title: subjectLabel(activePeriod, k) }, subjectShort(k))),
              h("th", { class: "num an-col-avg-head" }, "Rata²")
            )
          ),
          h(
            "tbody",
            null,
            classAvgs.map(({ c, map, overall, count }) =>
              h(
                "tr",
                { class: activeClass === String(c.id) ? "is-hl-class" : "" },
                h(
                  "td",
                  { class: "an-sticky-col", style: { fontWeight: "800", whiteSpace: "nowrap" } },
                  h("span", { class: "an-cls-dot", style: { background: classColor(c.id), marginRight: "6px" } }),
                  shortClassName(c.name, c.id),
                  h("span", { class: "an-cls-n mono", style: { marginLeft: "5px" } }, `(${count})`)
                ),
                keys.map((k) => {
                  const v = map[k];
                  const isBest = v !== null && maxBySubj[k] !== null && v === maxBySubj[k];
                  return h(
                    "td",
                    { class: `num mono an-heat-cell is-${scoreTone(v)}${isBest ? " is-best-cls" : ""}` },
                    v !== null ? `${v.toFixed(1)}${isBest ? " ★" : ""}` : "—"
                  );
                }),
                h("td", { class: `num mono an-matrix-avg is-${scoreTone(overall)}` }, fmtNum(overall))
              )
            )
          )
        )
      )
    );

    return h("div", { class: "an-stack" }, subjTable, heatmapCard);
  }

  // ==========================================================================
  // TAB 4: TREN & PERKEMBANGAN LINTAS PERIODE
  // ==========================================================================
  function renderTrendTab() {
    const compareHost = h("div");

    const buildCompareBody = () => {
      const rowsA = getScopedRows(trendCompareA, activeClass);
      const rowsB = getScopedRows(trendCompareB, activeClass);
      const mapA = new Map(rowsA.filter((r) => r.avg !== null).map((r) => [r.user_id, r]));
      const pairs = [];

      for (const rB of rowsB) {
        if (rB.avg === null) continue;
        const rA = mapA.get(rB.user_id);
        if (!rA) continue;
        const dAvg = Number((rB.avg - rA.avg).toFixed(2));
        const dRank = rA.rankOverall && rB.rankOverall ? rA.rankOverall - rB.rankOverall : null;
        pairs.push({ rA, rB, dAvg, dRank });
      }

      const upCnt = pairs.filter((p) => p.dAvg > 0.5).length;
      const flatCnt = pairs.filter((p) => Math.abs(p.dAvg) <= 0.5).length;
      const downCnt = pairs.filter((p) => p.dAvg < -0.5).length;
      const avgShift = pairs.length ? mean(pairs.map((p) => p.dAvg)) : null;

      const q = trendSearch.trim().toLowerCase();
      let filtered = q ? pairs.filter((p) => p.rB.search_text.includes(q)) : [...pairs];
      if (trendSortBy === "delta_desc") filtered.sort((a, b) => b.dAvg - a.dAvg);
      else if (trendSortBy === "delta_asc") filtered.sort((a, b) => a.dAvg - b.dAvg);
      else if (trendSortBy === "rank_desc") filtered.sort((a, b) => (b.dRank ?? -999) - (a.dRank ?? -999));
      else filtered.sort((a, b) => b.rB.avg - a.rB.avg);

      mount(
        compareHost,
        h(
          "div",
          { class: "an-stack" },
          h(
            "div",
            { class: "an-kpi-grid" },
            h("div", { class: "an-kpi-card" }, h("div", { class: "an-kpi-lbl" }, "Siswa Naik (> +0.5)"), h("div", { class: "an-kpi-val mono is-up" }, String(upCnt)), h("div", { class: "an-kpi-sub" }, pairs.length ? `${((upCnt / pairs.length) * 100).toFixed(0)}% dari ${pairs.length} siswa` : "—")),
            h("div", { class: "an-kpi-card" }, h("div", { class: "an-kpi-lbl" }, "Stabil (±0.5)"), h("div", { class: "an-kpi-val mono" }, String(flatCnt)), h("div", { class: "an-kpi-sub" }, "Performa konsisten")),
            h("div", { class: "an-kpi-card" }, h("div", { class: "an-kpi-lbl" }, "Siswa Turun (< -0.5)"), h("div", { class: "an-kpi-val mono is-down" }, String(downCnt)), h("div", { class: "an-kpi-sub" }, pairs.length ? `${((downCnt / pairs.length) * 100).toFixed(0)}% dari ${pairs.length} siswa` : "—")),
            h("div", { class: "an-kpi-card" }, h("div", { class: "an-kpi-lbl" }, "Rata-Rata Perubahan"), h("div", { class: `an-kpi-val mono ${avgShift !== null ? (avgShift >= 0 ? "is-up" : "is-down") : ""}` }, fmtDelta(avgShift)), h("div", { class: "an-kpi-sub" }, `${examMeta(trendCompareA).code} → ${examMeta(trendCompareB).code}`))
          ),
          filtered.length
            ? h(
                "div",
                { class: "table-scroll" },
                h(
                  "table",
                  { class: "an-leader-table" },
                  h(
                    "thead",
                    null,
                    h(
                      "tr",
                      null,
                      h("th", null, "Nama Siswa"),
                      activeClass === "all" ? h("th", null, "Kelas") : null,
                      h("th", { class: "num" }, examMeta(trendCompareA).code),
                      h("th", { class: "num" }, examMeta(trendCompareB).code),
                      h("th", { class: "num" }, "Selisih"),
                      h("th", { class: "num an-hide-sm" }, "Peringkat")
                    )
                  ),
                  h(
                    "tbody",
                    null,
                    filtered.map(({ rA, rB, dAvg, dRank }) =>
                      h(
                        "tr",
                        { class: "clickable", onClick: () => openStudentModal(rB.user_id, trendCompareB) },
                        h("td", { style: { fontWeight: "700" } }, rB.full_name),
                        activeClass === "all"
                          ? h("td", null, h("span", { class: "an-cls-chip", style: { "--cls-c": classColor(rB.class_id) } }, rB.class_short))
                          : null,
                        h("td", { class: "num mono", style: { color: "var(--ink-500)" } }, fmtNum(rA.avg)),
                        h("td", { class: `num mono an-score-txt is-${scoreTone(rB.avg)}` }, fmtNum(rB.avg)),
                        h("td", { class: "num mono" }, h("span", { class: `an-delta-pill ${dAvg >= 0 ? "is-up" : "is-down"}` }, fmtDelta(dAvg))),
                        h(
                          "td",
                          { class: "num mono an-hide-sm" },
                          dRank !== null
                            ? h(
                                "span",
                                { class: dRank > 0 ? "is-up" : dRank < 0 ? "is-down" : "" },
                                `#${rA.rankOverall} → #${rB.rankOverall} (${dRank > 0 ? `+${dRank}` : dRank})`
                              )
                            : "—"
                        )
                      )
                    )
                  )
                )
              )
            : h("div", { class: "empty-box" }, "Tidak ada siswa yang memiliki nilai di kedua periode tersebut.")
        )
      );
    };

    const trendPanel = h(
      "section",
      { class: "an-panel" },
      h(
        "div",
        { class: "an-panel-head" },
        h("h2", null, ic("fa-solid fa-chart-line"), "Grafik Perkembangan Lintas 5 Periode"),
        h("span", { class: "an-panel-sub" }, "Klik label kelas untuk menyalakan/mematikan garis")
      ),
      buildMultiClassTrendSvg()
    );

    const compareControls = h(
      "div",
      { class: "an-toolbar-top", style: { marginBottom: "14px" } },
      h(
        "div",
        { class: "an-pair-pick" },
        h(
          "select",
          {
            class: "select an-inline-select",
            value: trendCompareA,
            onChange: (e) => {
              trendCompareA = e.target.value;
              buildCompareBody();
            },
          },
          PERIOD_CHRONO.map((pid) => h("option", { value: pid, selected: pid === trendCompareA }, `${examMeta(pid).code} (${examMeta(pid).term})`))
        ),
        h("span", { class: "an-arrow-sep" }, "→"),
        h(
          "select",
          {
            class: "select an-inline-select",
            value: trendCompareB,
            onChange: (e) => {
              trendCompareB = e.target.value;
              buildCompareBody();
            },
          },
          PERIOD_CHRONO.map((pid) => h("option", { value: pid, selected: pid === trendCompareB }, `${examMeta(pid).code} (${examMeta(pid).term})`))
        )
      ),
      h(
        "div",
        { class: "search-box an-search-grow" },
        ic("fa-solid fa-magnifying-glass"),
        h("input", {
          type: "search",
          class: "input",
          placeholder: "Cari siswa...",
          value: trendSearch,
          onInput: (e) => {
            trendSearch = e.target.value;
            buildCompareBody();
          },
        })
      ),
      h(
        "select",
        {
          class: "select an-inline-select",
          value: trendSortBy,
          onChange: (e) => {
            trendSortBy = e.target.value;
            buildCompareBody();
          },
        },
        h("option", { value: "delta_desc", selected: trendSortBy === "delta_desc" }, "Naik Tertinggi"),
        h("option", { value: "delta_asc", selected: trendSortBy === "delta_asc" }, "Turun Terdalam"),
        h("option", { value: "rank_desc", selected: trendSortBy === "rank_desc" }, "Lonjakan Rank"),
        h("option", { value: "avg_desc", selected: trendSortBy === "avg_desc" }, "Rata² Akhir Tertinggi")
      )
    );

    const comparePanel = h(
      "section",
      { class: "an-panel" },
      h("div", { class: "an-panel-head" }, h("h2", null, ic("fa-solid fa-code-compare"), "Pergerakan Siswa Antar Periode")),
      compareControls,
      compareHost
    );

    buildCompareBody();
    return h("div", { class: "an-stack" }, trendPanel, comparePanel);
  }

  // ==========================================================================
  // TAB 5: BANDINGKAN HEAD-TO-HEAD & RADAR REMEDIAL
  // ==========================================================================
  function renderCompareAndRadarTab(scopedRows) {
    ensureCompareDefaults();
    const pObj = idx.periodData[activePeriod];
    const validRows = scopedRows
      .filter((r) => r.avg !== null)
      .sort((a, b) => (a.class_id || 0) - (b.class_id || 0) || a.full_name.localeCompare(b.full_name));

    const rowA = validRows.find((r) => r.user_id === cmpUidA) || validRows[0] || null;
    const rowB = validRows.find((r) => r.user_id === cmpUidB) || validRows[1] || rowA;

    const makeStudentSelect = (selectedUid, onPick) =>
      h(
        "select",
        {
          class: "select",
          onChange: (e) => onPick(e.target.value),
        },
        validRows.map((r) =>
          h(
            "option",
            { value: r.user_id, selected: r.user_id === selectedUid },
            `${r.full_name} (${r.class_short} • ${fmtNum(r.avg)})`
          )
        )
      );

    let h2hBody = h("div", { class: "empty-box" }, "Minimal ada 1 siswa terdata untuk dibandingkan.");
    if (rowA && rowB) {
      const keys = pObj.keys;
      let winsA = 0;
      let winsB = 0;
      let ties = 0;
      const rowsCmp = [];

      for (const k of keys) {
        const vA = rowA.scores[k];
        const vB = rowB.scores[k];
        if (vA === undefined && vB === undefined) continue;
        const diff = vA !== undefined && vB !== undefined ? Number((vA - vB).toFixed(1)) : null;
        if (diff !== null) {
          if (diff > 0) winsA++;
          else if (diff < 0) winsB++;
          else ties++;
        }
        rowsCmp.push({ key: k, label: subjectLabel(activePeriod, k), vA, vB, diff });
      }

      const tlA = idx.studentTimeline.get(rowA.user_id);
      const tlB = idx.studentTimeline.get(rowB.user_id);
      const dualPoints = PERIOD_CHRONO.map((pid) => ({
        pid,
        code: examMeta(pid).code,
        stuAvg: tlA && tlA.periods[pid] ? tlA.periods[pid].avg : null,
        clsAvg: tlB && tlB.periods[pid] ? tlB.periods[pid].avg : null,
      }));

      const avgDiff = Number((rowA.avg - rowB.avg).toFixed(2));

      h2hBody = h(
        "div",
        { class: "an-stack" },
        h(
          "div",
          { class: "an-h2h-banner" },
          h(
            "div",
            { class: "an-h2h-side is-a" },
            h("span", { class: "an-cls-chip", style: { "--cls-c": classColor(rowA.class_id) } }, rowA.class_short),
            h("strong", { class: "an-h2h-name" }, rowA.full_name),
            h("div", { class: "an-h2h-score mono" }, fmtNum(rowA.avg)),
            h("span", { class: "an-h2h-sub" }, `Rank #${rowA.rankOverall} Angkatan • #${rowA.rankClass} Kelas`)
          ),
          h(
            "div",
            { class: "an-h2h-mid" },
            h("div", { class: `an-h2h-diff mono ${avgDiff >= 0 ? "is-up" : "is-down"}` }, fmtDelta(avgDiff)),
            h("div", { class: "an-h2h-wtl mono" }, `${winsA}W • ${ties}D • ${winsB}L`),
            h("span", null, `${examMeta(activePeriod).code}`)
          ),
          h(
            "div",
            { class: "an-h2h-side is-b" },
            h("span", { class: "an-cls-chip", style: { "--cls-c": classColor(rowB.class_id) } }, rowB.class_short),
            h("strong", { class: "an-h2h-name" }, rowB.full_name),
            h("div", { class: "an-h2h-score mono" }, fmtNum(rowB.avg)),
            h("span", { class: "an-h2h-sub" }, `Rank #${rowB.rankOverall} Angkatan • #${rowB.rankClass} Kelas`)
          )
        ),
        buildDualTrendSvg({
          points: dualPoints,
          labelA: rowA.full_name,
          labelB: rowB.full_name,
          colorA: "#182644",
          colorB: "#cf9615",
          dashedB: false,
        }),
        h(
          "div",
          { class: "table-scroll" },
          h(
            "table",
            { class: "an-compact-table" },
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                h("th", null, "Mata Pelajaran"),
                h("th", { class: "num" }, rowA.nickname),
                h("th", { class: "num" }, "Selisih"),
                h("th", { class: "num" }, rowB.nickname)
              )
            ),
            h(
              "tbody",
              null,
              rowsCmp.map((item) =>
                h(
                  "tr",
                  null,
                  h("td", { style: { fontWeight: "700" } }, item.label),
                  h("td", { class: `num mono an-score-txt is-${scoreTone(item.vA)}` }, fmtScore(item.vA)),
                  h(
                    "td",
                    { class: "num mono" },
                    item.diff !== null
                      ? h("span", { class: `an-delta-pill ${item.diff > 0 ? "is-up" : item.diff < 0 ? "is-down" : "is-flat"}` }, fmtDelta(item.diff, 1))
                      : "—"
                  ),
                  h("td", { class: `num mono an-score-txt is-${scoreTone(item.vB)}` }, fmtScore(item.vB))
                )
              )
            )
          )
        )
      );
    }

    const h2hPanel = h(
      "section",
      { class: "an-panel" },
      h("div", { class: "an-panel-head" }, h("h2", null, ic("fa-solid fa-scale-balanced"), "Komparator Head-to-Head Antar Siswa")),
      h(
        "div",
        { class: "an-h2h-pickers" },
        h("div", { class: "an-h2h-pick" }, h("label", { class: "field-label" }, "Siswa A (Biru Navy)"), makeStudentSelect(cmpUidA, (v) => { cmpUidA = v; renderPage(); })),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm btn-outline an-swap-btn",
            title: "Tukar posisi A & B",
            onClick: () => {
              const tmp = cmpUidA;
              cmpUidA = cmpUidB;
              cmpUidB = tmp;
              renderPage();
            },
          },
          ic("fa-solid fa-right-left")
        ),
        h("div", { class: "an-h2h-pick" }, h("label", { class: "field-label" }, "Siswa B (Emas)"), makeStudentSelect(cmpUidB, (v) => { cmpUidB = v; renderPage(); }))
      ),
      h2hBody
    );

    // Radar Remedial
    const radarHost = h("div");
    const paintRadar = () => {
      const q = radarSearch.trim().toLowerCase();
      const remRows = scopedRows
        .filter((r) => r.remCount >= radarMinRem && (!q || r.search_text.includes(q)))
        .sort((a, b) => b.remCount - a.remCount || a.avg - b.avg);

      if (!remRows.length) {
        mount(
          radarHost,
          h("div", { class: "an-ok-empty" }, ic("fa-solid fa-circle-check"), "Tidak ada siswa dengan kriteria remedial tersebut.")
        );
        return;
      }

      mount(
        radarHost,
        h(
          "div",
          { class: "an-radar-list" },
          remRows.map((r) =>
            h(
              "div",
              { class: "an-radar-row clickable", onClick: () => openStudentModal(r.user_id, activePeriod) },
              h(
                "div",
                { class: "an-radar-left" },
                h(
                  "div",
                  { class: "an-radar-title" },
                  h("strong", null, r.full_name),
                  h("span", { class: "an-cls-chip", style: { "--cls-c": classColor(r.class_id) } }, r.class_short),
                  h("span", { class: "badge badge-err mono" }, `${r.remCount} mapel < 75`),
                  h("span", { class: "an-radar-avg mono" }, `Rata² ${fmtNum(r.avg)}`)
                ),
                h(
                  "div",
                  { class: "an-radar-chips" },
                  r.remedialList.map((m) =>
                    h("span", { class: "an-rem-chip mono" }, `${m.short} ${fmtScore(m.score)}`)
                  )
                )
              ),
              ic("fa-solid fa-chevron-right an-radar-caret")
            )
          )
        )
      );
    };

    const radarPanel = h(
      "section",
      { class: "an-panel" },
      h(
        "div",
        { class: "an-panel-head" },
        h("h2", null, ic("fa-solid fa-bullseye"), `Radar Remedial & Prioritas (${examMeta(activePeriod).code})`),
        h(
          "select",
          {
            class: "select an-inline-select",
            value: String(radarMinRem),
            onChange: (e) => {
              radarMinRem = Number(e.target.value);
              paintRadar();
            },
          },
          h("option", { value: "1", selected: radarMinRem === 1 }, "Minimal 1 mapel < 75"),
          h("option", { value: "2", selected: radarMinRem === 2 }, "Minimal 2 mapel < 75"),
          h("option", { value: "3", selected: radarMinRem === 3 }, "Minimal 3 mapel < 75"),
          h("option", { value: "5", selected: radarMinRem === 5 }, "Minimal 5 mapel < 75")
        )
      ),
      h(
        "div",
        { class: "search-box", style: { marginBottom: "12px" } },
        ic("fa-solid fa-magnifying-glass"),
        h("input", {
          type: "search",
          class: "input",
          placeholder: "Filter nama siswa di radar remedial...",
          value: radarSearch,
          onInput: (e) => {
            radarSearch = e.target.value;
            paintRadar();
          },
        })
      ),
      radarHost
    );

    paintRadar();
    return h("div", { class: "an-stack" }, h2hPanel, radarPanel);
  }

  // ==========================================================================
  // MASTER RENDER
  // ==========================================================================
  function renderPage() {
    if (!idx) return;
    document.title = `Analisis ${examMeta(activePeriod).code} • e-learniz`;
    const pObj = idx.periodData[activePeriod];
    const scopedRows = getScopedRows(activePeriod, activeClass);
    const summary = summarizeRows(scopedRows, pObj ? pObj.keys : []);

    let bodyNode = null;
    if (activeTab === "ringkasan") bodyNode = renderOverviewTab(scopedRows, summary);
    else if (activeTab === "peringkat") bodyNode = renderLeaderboardTab(scopedRows);
    else if (activeTab === "mapel") bodyNode = renderSubjectsTab(scopedRows, summary);
    else if (activeTab === "tren") bodyNode = renderTrendTab();
    else if (activeTab === "bandingkan") bodyNode = renderCompareAndRadarTab(scopedRows);

    mount(
      wrapEl,
      h(
        "div",
        { class: "an-wrap" },
        buildHero(scopedRows, summary),
        buildScopeBar(),
        buildTabsBar(),
        bodyNode
      )
    );
  }

  loadData(false);
  return () => {};
}
