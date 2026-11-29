// tools/build-pabp-sql.mjs
// Memvalidasi Kisi-Kisi & 30 Soal Latihan PABP (Bab 4 & Bab 11),
// menyeimbangkan kunci jawaban A-E, dan menghasilkan skrip SQL inkremental:
// c:\nimi\exam\asas1_pabp_seed.sql (aman dijalankan tanpa mereset mapel lain!)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ALL_CLASS_IDS } from "./asas1_data/schedules_and_kisi.mjs";
import { KISI_PABP_HTML, QUESTIONS_PABP } from "./asas1_data/pabp_bab4_bab11.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function balanceOptions(questions) {
  const targetPattern = [
    1, 3, 0, 4, 2,
    2, 0, 3, 1, 4,
    0, 2, 4, 1, 3,
    3, 1, 4, 0, 2,
    1, 4, 0, 2, 3,
    4, 0, 2, 3, 1,
  ];

  const hukumOrder = new Set(["Wajib", "Sunah", "Mubah", "Jaiz (Mubah)", "Makruh", "Haram", "Fardu kifayah"]);

  return questions.map((q, idx) => {
    const opts = [...q.options];
    const correctText = opts[q.answer];

    // Pertahankan urutan alami jika opsi berupa angka urut, golongan 1-3, atau tingkatan hukum fikih
    const isOrdered =
      opts.every((o) => /^\(\d+\)|^\d+\s+tahun|^Narkotika Golongan/i.test(String(o).trim())) ||
      opts.filter((o) => hukumOrder.has(String(o).trim())).length >= 4;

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

const balancedPabp = balanceOptions(QUESTIONS_PABP);

if (balancedPabp.length !== 30) {
  throw new Error(`Harus tepat 30 soal PABP, ditemukan ${balancedPabp.length}`);
}

const dist = [0, 0, 0, 0, 0];
balancedPabp.forEach((q, idx) => {
  if (!q.question || !q.question.trim()) throw new Error(`Soal #${idx + 1} kosong`);
  if (!Array.isArray(q.options) || q.options.length !== 5) throw new Error(`Soal #${idx + 1} opsi != 5`);
  if (new Set(q.options.map((x) => x.trim())).size !== 5) throw new Error(`Soal #${idx + 1} opsi duplikat`);
  if (typeof q.answer !== "number" || q.answer < 0 || q.answer >= 5) throw new Error(`Soal #${idx + 1} answer invalid`);
  if (!q.explanation || !q.explanation.trim()) throw new Error(`Soal #${idx + 1} pembahasan kosong`);
  dist[q.answer]++;
});

console.log(`[VALID] PABP (pabp): 30 soal OK | Sebaran kunci [A,B,C,D,E] = ${JSON.stringify(dist)}`);

function sqlLit(val) {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "true" : "false";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (typeof val === "object") return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  return `'${String(val).replace(/'/g, "''")}'`;
}

// Guru PABP sesuai Jadwal Pelajaran Kelas XI 2026/2027:
// AK, BR 1-2, RPL 1-4 (5..11) = Bu Imas Suryati, S.Pd.I., Gr.
// TSM 1-2 & TKR (12..14) = Pak Tri Nanda Riadi, S.Th.I
const teacherRows = ALL_CLASS_IDS.map((cid) => ({
  class_id: cid,
  slug: "pabp",
  name: "PABP",
  teacher: cid >= 12 ? "Pak Tri Nanda Riadi, S.Th.I" : "Bu Imas Suryati, S.Pd.I., Gr.",
}));

const sqlLines = [
  "-- ==========================================================================",
  "-- TAMBAHAN ASAS I: KISI-KISI & 30 SOAL LATIHAN PABP (BAB 4 & BAB 11)",
  "-- Aman dijalankan langsung: HANYA mengisi/memperbarui mapel PABP tanpa menyentuh mapel lain!",
  "-- Target Project Supabase: vttmwtlqzbbiaromohrp (e-learniz.my.id)",
  "-- URL SQL Editor: https://supabase.com/dashboard/project/vttmwtlqzbbiaromohrp/sql/new",
  "-- ==========================================================================",
  "",
  "BEGIN;",
  "",
  "-- 0. PENGAMAN ANTI-SALAH-PROJECT",
  "DO $$",
  "BEGIN",
  "  IF to_regclass('public.exam_classes') IS NULL",
  "     OR NOT EXISTS (SELECT 1 FROM public.exam_classes WHERE slug = 'xrpl2') THEN",
  "    RAISE EXCEPTION 'STOP! Salah project Supabase! Jalankan skrip ini HANYA di project e-learniz (vttmwtlqzbbiaromohrp).';",
  "  END IF;",
  "END $$;",
  "",
  "-- 1. Pastikan subjek & guru PABP terdaftar rapi",
  "INSERT INTO public.exam_subjects (slug, name, icon)",
  "VALUES ('pabp', 'PABP', 'fa-mosque')",
  "ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon;",
  "",
  "INSERT INTO public.exam_teachers (class_id, slug, name, teacher)",
  "VALUES",
  teacherRows
    .map((t) => `  (${t.class_id}, ${sqlLit(t.slug)}, ${sqlLit(t.name)}, ${sqlLit(t.teacher)})`)
    .join(",\n") +
    "\nON CONFLICT (class_id, slug) DO UPDATE SET name = EXCLUDED.name, teacher = EXCLUDED.teacher;",
  "",
  "-- 2. Bersihkan khusus PABP jika pernah diisi sebelumnya (mapel lain tetap aman)",
  "DELETE FROM public.exam_kisi WHERE lower(trim(subject)) = 'pabp';",
  "DELETE FROM public.exam_questions WHERE subject = 'pabp';",
  "",
  "-- 3. Masukkan Kisi-Kisi PABP (Senin, urutan pertama sebelum PP) untuk seluruh 10 Kelas XI",
  "INSERT INTO public.exam_kisi (class_id, day_name, subject, content, display_order, is_active)",
  "VALUES",
  ALL_CLASS_IDS.map(
    (cid) => `  (${cid}, 'Senin', 'PABP', ${sqlLit(KISI_PABP_HTML)}, 0, true)`
  ).join(",\n") + ";",
  "",
  "-- 4. Masukkan 30 Soal Latihan PABP (15 Soal Bab 4 + 15 Soal Bab 11)",
  "INSERT INTO public.exam_questions (subject, class_id, question, options, answer, explanation, display_order, is_active)",
  "VALUES",
  balancedPabp
    .map(
      (q, i) =>
        `  ('pabp', NULL, ${sqlLit(q.question)}, ${sqlLit(q.options)}, ${q.answer}, ${sqlLit(q.explanation)}, ${i + 1}, true)`
    )
    .join(",\n") + ";",
  "",
  "COMMIT;",
  "",
];

const outPath = path.join(ROOT, "asas1_pabp_seed.sql");
fs.writeFileSync(outPath, sqlLines.join("\n"), "utf8");
console.log("=== SQL PABP BERHASIL DIRAKIT ===");
console.log("File:", outPath);
