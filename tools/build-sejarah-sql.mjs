// tools/build-sejarah-sql.mjs
// Memvalidasi Kisi-Kisi & 30 Soal Sejarah, menyeimbangkan sebaran kunci jawaban [A..E],
// dan menyusun SQL non-destruktif siap eksekusi ke Supabase (vttmwtlqzbbiaromohrp).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ALL_CLASS_IDS } from "./asas1_data/schedules_and_kisi.mjs";
import { KISI_SEJARAH_HTML, QUESTIONS_SEJARAH } from "./asas1_data/sejarah_asas1.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function balanceOptions(questions) {
  const targetPattern = [
    1, 3, 2, 0, 4,
    3, 0, 4, 1, 2,
    4, 2, 0, 3, 1,
    0, 4, 1, 2, 3,
    2, 1, 3, 4, 0,
    4, 0, 2, 3, 1,
  ];

  return questions.map((q, idx) => {
    const opts = [...q.options];
    const correctText = opts[q.answer];

    const isOrdered = opts.every((o) => /^\(\d+\)|^\d+\s+tahun/i.test(String(o).trim()));
    if (isOrdered) return { ...q, options: opts };

    const desiredIdx = targetPattern[idx % targetPattern.length] % opts.length;
    if (desiredIdx === q.answer) return { ...q, options: opts };

    const rest = opts.filter((_, i) => i !== q.answer);
    const rebuilt = [];
    let ptr = 0;
    for (let i = 0; i < opts.length; i++) {
      if (i === desiredIdx) rebuilt.push(correctText);
      else rebuilt.push(rest[ptr++]);
    }
    return { ...q, options: rebuilt, answer: desiredIdx };
  });
}

const balanced = balanceOptions(QUESTIONS_SEJARAH);
if (balanced.length !== 30) throw new Error(`Harus 30 soal, ditemukan ${balanced.length}`);

const dist = [0, 0, 0, 0, 0];
balanced.forEach((q, i) => {
  if (!q.question || !q.question.trim()) throw new Error(`Soal #${i + 1} kosong`);
  if (!Array.isArray(q.options) || q.options.length !== 5) throw new Error(`Soal #${i + 1} opsi != 5`);
  if (new Set(q.options.map((x) => x.trim())).size !== 5) throw new Error(`Soal #${i + 1} opsi duplikat`);
  if (typeof q.answer !== "number" || q.answer < 0 || q.answer >= 5) throw new Error(`Soal #${i + 1} answer invalid`);
  if (!q.explanation || !q.explanation.trim()) throw new Error(`Soal #${i + 1} pembahasan kosong`);
  dist[q.answer]++;
});

console.log(`[VALID] Sejarah (sejarah): 30 soal OK | Sebaran kunci [A,B,C,D,E] = ${JSON.stringify(dist)}`);

function sqlLit(val) {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "true" : "false";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (typeof val === "object") return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  return `'${String(val).replace(/'/g, "''")}'`;
}

const sql = [
  "BEGIN;",
  "",
  "DO $$",
  "BEGIN",
  "  IF NOT EXISTS (SELECT 1 FROM public.exam_classes WHERE slug = 'xrpl2') THEN",
  "    RAISE EXCEPTION 'Salah project Supabase! Pastikan dijalankan di project Exam (vttmwtlqzbbiaromohrp).';",
  "  END IF;",
  "END $$;",
  "",
  "INSERT INTO public.exam_subjects (slug, name, icon)",
  "VALUES ('sejarah', 'Sejarah', 'fa-landmark')",
  "ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon;",
  "",
  "INSERT INTO public.exam_teachers (class_id, slug, name, teacher)",
  "VALUES",
  ALL_CLASS_IDS.map((cid) => `  (${cid}, 'sejarah', 'Sejarah', 'Bu Ismi Sini Nurjanah, S.A.P')`).join(",\n") +
    "\nON CONFLICT (class_id, slug) DO UPDATE SET name = EXCLUDED.name, teacher = EXCLUDED.teacher;",
  "",
  "INSERT INTO public.exam_kisi (class_id, day_name, subject, content, display_order, is_active)",
  "SELECT",
  "  cid,",
  "  'Selasa',",
  "  'Sejarah',",
  `  ${sqlLit(KISI_SEJARAH_HTML)},`,
  "  3,",
  "  true",
  `FROM unnest(ARRAY[${ALL_CLASS_IDS.join(",")}]::bigint[]) AS cid`,
  "WHERE NOT EXISTS (",
  "  SELECT 1 FROM public.exam_kisi ek WHERE ek.class_id = cid AND lower(trim(ek.subject)) = 'sejarah'",
  ");",
  "",
  "INSERT INTO public.exam_questions (subject, class_id, question, options, answer, explanation, display_order, is_active)",
  "SELECT v.subject, v.class_id, v.question, v.options, v.answer, v.explanation, v.display_order, v.is_active",
  "FROM (VALUES",
  balanced
    .map(
      (q, i) =>
        `  ('sejarah'::text, NULL::bigint, ${sqlLit(q.question)}, ${sqlLit(q.options)}, ${q.answer}, ${sqlLit(q.explanation)}, ${i + 1}, true)`
    )
    .join(",\n"),
  ") AS v(subject, class_id, question, options, answer, explanation, display_order, is_active)",
  "WHERE NOT EXISTS (SELECT 1 FROM public.exam_questions eq WHERE eq.subject = 'sejarah');",
  "",
  "COMMIT;",
  "",
  "SELECT json_build_object(",
  "  'kisi_sejarah_classes', (SELECT count(*)::int FROM public.exam_kisi WHERE subject = 'Sejarah'),",
  "  'questions_sejarah', (SELECT count(*)::int FROM public.exam_questions WHERE subject = 'sejarah'),",
  "  'all_kisi', (SELECT json_agg(row_to_json(x)) FROM (SELECT subject, day_name, count(*)::int AS classes FROM public.exam_kisi GROUP BY subject, day_name ORDER BY day_name, subject) x)",
  ") AS verification;",
  "",
].join("\n");

const outPath = path.join(ROOT, "asas1_sejarah_seed.sql");
fs.writeFileSync(outPath, sql, "utf8");
console.log("Saved:", outPath, "Bytes:", Buffer.byteLength(sql, "utf8"));
