// tools/backup-exam-db.mjs
// Mengambil backup penuh seluruh tabel exam_* dari Supabase (termasuk paginasi >1000 baris)
// dan menghasilkan JSON lengkap + skrip SQL restore 1-klik.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const SUPABASE_URL = "https://vttmwtlqzbbiaromohrp.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ0dG13dGxxemJiaWFyb21vaHJwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNjg4NTMsImV4cCI6MjA4MDg0NDg1M30.16SwOEqD5ZNAgk1oWhLrL41Eqw4kkeAKTyHxkSqmpiY";

const TABLES = [
  { name: "exam_classes", order: "id.asc" },
  { name: "exam_config", order: "class_id.asc" },
  { name: "exam_subjects", order: "slug.asc" },
  { name: "exam_schedules", order: "id.asc" },
  { name: "exam_teachers", order: "class_id.asc,slug.asc" },
  { name: "exam_kisi", order: "id.asc" },
  { name: "exam_media", order: "id.asc" },
  { name: "exam_questions", order: "id.asc" },
  { name: "exam_scores", order: "id.asc" },
  { name: "exam_presence", order: "device_key.asc" },
  { name: "exam_events", order: "id.asc" },
  { name: "exam_guests", order: "id.asc" },
  { name: "exam_claims", order: "user_id.asc" },
];

async function fetchAllRows(table, order) {
  const pageSize = 1000;
  let offset = 0;
  const all = [];

  while (true) {
    const url = `${SUPABASE_URL}/rest/v1/${table}?select=*&order=${encodeURIComponent(order)}&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Gagal baca ${table} (${res.status}): ${txt}`);
    }
    const rows = await res.json();
    all.push(...rows);
    if (rows.length < pageSize) break;
    offset += pageSize;
  }
  return all;
}

function sqlLiteral(val) {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "true" : "false";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (typeof val === "object") {
    return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  }
  return `'${String(val).replace(/'/g, "''")}'`;
}

function buildInsertSQL(table, rows, identityTable = false) {
  if (!rows.length) return `-- ${table}: 0 baris\n`;
  const cols = Object.keys(rows[0]);
  const colList = cols.map((c) => `"${c}"`).join(", ");
  const over = identityTable ? " OVERRIDING SYSTEM VALUE" : "";
  const lines = [`-- ${table}: ${rows.length} baris`];

  const chunkSize = 100;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    const values = slice
      .map((r) => `  (${cols.map((c) => sqlLiteral(r[c])).join(", ")})`)
      .join(",\n");
    lines.push(`INSERT INTO public.${table} (${colList})${over}\nVALUES\n${values};`);
  }

  if (identityTable && cols.includes("id")) {
    lines.push(
      `SELECT setval(pg_get_serial_sequence('public.${table}', 'id'), COALESCE((SELECT max(id) FROM public.${table}), 1), true);`
    );
  }
  return lines.join("\n") + "\n";
}

const outDir = path.join(ROOT, "backups", "2026-11-28_pre_asas1");
fs.mkdirSync(outDir, { recursive: true });

const snapshot = {
  backed_up_at: new Date().toISOString(),
  project_ref: "vttmwtlqzbbiaromohrp",
  counts: {},
  tables: {},
};

for (const t of TABLES) {
  const rows = await fetchAllRows(t.name, t.order);
  snapshot.counts[t.name] = rows.length;
  snapshot.tables[t.name] = rows;
  fs.writeFileSync(path.join(outDir, `${t.name}.json`), JSON.stringify(rows, null, 2), "utf8");
}

fs.writeFileSync(path.join(outDir, "exam_backup_full.json"), JSON.stringify(snapshot, null, 2), "utf8");

const restoreSql = [
  "-- ==========================================================================",
  `-- RESTORE SNAPSHOT PRE-ASAS 1 (${snapshot.backed_up_at})`,
  "-- Project Supabase: vttmwtlqzbbiaromohrp (e-learniz)",
  "-- ==========================================================================",
  "BEGIN;",
  "DO $$ BEGIN",
  "  IF NOT EXISTS (SELECT 1 FROM public.exam_classes WHERE slug = 'xrpl2') THEN",
  "    RAISE EXCEPTION 'STOP! Salah project Supabase. Jalankan hanya di project e-learniz (vttmwtlqzbbiaromohrp)!';",
  "  END IF;",
  "END $$;",
  "",
  "DELETE FROM public.exam_media;",
  "DELETE FROM public.exam_kisi;",
  "DELETE FROM public.exam_schedules;",
  "DELETE FROM public.exam_questions;",
  "DELETE FROM public.exam_teachers;",
  "DELETE FROM public.exam_config;",
  "DELETE FROM public.exam_scores;",
  "",
  buildInsertSQL("exam_subjects", snapshot.tables.exam_subjects, false).replace(/;\n$/, " ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon;\n"),
  buildInsertSQL("exam_config", snapshot.tables.exam_config, false),
  buildInsertSQL("exam_schedules", snapshot.tables.exam_schedules, true),
  buildInsertSQL("exam_teachers", snapshot.tables.exam_teachers, false),
  buildInsertSQL("exam_kisi", snapshot.tables.exam_kisi, true),
  buildInsertSQL("exam_media", snapshot.tables.exam_media, true),
  buildInsertSQL("exam_questions", snapshot.tables.exam_questions, true),
  buildInsertSQL("exam_scores", snapshot.tables.exam_scores, true),
  "COMMIT;",
  "",
].join("\n");

fs.writeFileSync(path.join(outDir, "restore_pre_asas1.sql"), restoreSql, "utf8");

console.log("=== BACKUP BERHASIL ===");
console.log("Folder:", outDir);
console.log("Jumlah baris per tabel:", JSON.stringify(snapshot.counts, null, 2));
console.log("exam_classes:", JSON.stringify(snapshot.tables.exam_classes, null, 2));
console.log("exam_subjects:", JSON.stringify(snapshot.tables.exam_subjects, null, 2));
console.log("Sample exam_schedules[0..1]:", JSON.stringify(snapshot.tables.exam_schedules.slice(0, 2), null, 2));
console.log("Sample exam_teachers (xrpl2 / id=9):", JSON.stringify(snapshot.tables.exam_teachers.filter((x) => x.class_id === 9), null, 2));
console.log("Sample exam_kisi (id=9, first 2):", JSON.stringify(snapshot.tables.exam_kisi.filter((x) => x.class_id === 9).slice(0, 2), null, 2));
