// tools/asas1_data/schedules_and_kisi.mjs
// Data Jadwal ASAS I Ganjil 2026/2027 (10 Kelas), Guru Mapel, & Kisi-Kisi 4 Mapel

export const CLASSES = [
  { id: 5, slug: "xiak", name: "XI - AK", kkPrefix: "KKAK" },
  { id: 6, slug: "xibr1", name: "XI - BR 1", kkPrefix: "KKBR" },
  { id: 7, slug: "xibr2", name: "XI - BR 2", kkPrefix: "KKBR" },
  { id: 8, slug: "xrpl1", name: "XI - RPL 1", kkPrefix: "KKRPL" },
  { id: 9, slug: "xrpl2", name: "XI - RPL 2", kkPrefix: "KKRPL" },
  { id: 10, slug: "xrpl3", name: "XI - RPL 3", kkPrefix: "KKRPL" },
  { id: 11, slug: "xrpl4", name: "XI - RPL 4", kkPrefix: "KKRPL" },
  { id: 12, slug: "xitsm1", name: "XI - TSM 1", kkPrefix: "KKTSM" },
  { id: 13, slug: "xitsm2", name: "XI - TSM 2", kkPrefix: "KKTSM" },
  { id: 14, slug: "xitkr", name: "XI - TKR", kkPrefix: "KKTKR" },
];

export const RPL_CLASS_IDS = [8, 9, 10, 11];
export const ALL_CLASS_IDS = CLASSES.map((c) => c.id);

export const EXAM_DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];

// Jadwal ASAS I sesuai PDF resmi:
// Senin, 30 November 2026 s.d. Jumat, 04 Desember 2026
export function buildSchedulesForAllClasses() {
  const rows = [];
  for (const cls of CLASSES) {
    const kk1 = `${cls.kkPrefix}.01`;
    const kk2 = `${cls.kkPrefix}.02`;
    const kk3 = `${cls.kkPrefix}.03`;

    rows.push(
      {
        class_id: cls.id,
        day_name: "Senin",
        items: [
          { jam: "07.30 - 08.30", mapel: "PABP" },
          { jam: "08.30 - 09.30", mapel: "PP" },
          { jam: "09.30 - 10.00", mapel: "Istirahat" },
          { jam: "10.00 - 11.00", mapel: "Bahasa Indonesia" },
          { jam: "11.00 - 13.00", mapel: "ABM" },
        ],
      },
      {
        class_id: cls.id,
        day_name: "Selasa",
        items: [
          { jam: "07.30 - 08.30", mapel: "Bahasa Inggris" },
          { jam: "08.30 - 09.30", mapel: "Matematika" },
          { jam: "09.30 - 10.00", mapel: "Istirahat" },
          { jam: "10.00 - 11.00", mapel: "Sejarah" },
        ],
      },
      {
        class_id: cls.id,
        day_name: "Rabu",
        items: [
          { jam: "07.30 - 08.30", mapel: "Bahasa Jepang" },
          { jam: "08.30 - 09.30", mapel: "Bahasa Sunda" },
          { jam: "09.30 - 10.00", mapel: "Istirahat" },
          { jam: "10.00 - 11.00", mapel: "KIK" },
        ],
      },
      {
        class_id: cls.id,
        day_name: "Kamis",
        items: [
          { jam: "07.30 - 08.30", mapel: "PJOK" },
          { jam: "08.30 - 09.30", mapel: kk1 },
          { jam: "09.30 - 10.00", mapel: "Istirahat" },
          { jam: "10.00 - 11.00", mapel: kk2 },
        ],
      },
      {
        class_id: cls.id,
        day_name: "Jumat",
        items: [
          { jam: "07.30 - 08.30", mapel: kk3 },
          { jam: "08.30 - 09.30", mapel: "Pengarahan & Pembinaan Setelah ASAS" },
        ],
      }
    );
  }
  return rows;
}

export const SUBJECTS = [
  { slug: "pabp", name: "PABP", icon: "fa-mosque" },
  { slug: "pp", name: "PP", icon: "fa-scale-balanced" },
  { slug: "bahasaindonesia", name: "B. Indonesia", icon: "fa-book-open" },
  { slug: "abm", name: "ABM", icon: "fa-compass-drafting" },
  { slug: "bahasainggris", name: "B. Inggris", icon: "fa-language" },
  { slug: "mtk", name: "Matematika", icon: "fa-calculator" },
  { slug: "sejarah", name: "Sejarah", icon: "fa-landmark" },
  { slug: "bahasajepang", name: "B. Jepang", icon: "fa-torii-gate" },
  { slug: "bahasasunda", name: "B. Sunda", icon: "fa-book" },
  { slug: "kik", name: "KIK", icon: "fa-lightbulb" },
  { slug: "pjok", name: "PJOK", icon: "fa-person-running" },
  { slug: "kkak01", name: "KKAK.01", icon: "fa-calculator" },
  { slug: "kkak02", name: "KKAK.02", icon: "fa-calculator" },
  { slug: "kkak03", name: "KKAK.03", icon: "fa-calculator" },
  { slug: "kkbr01", name: "KKBR.01", icon: "fa-store" },
  { slug: "kkbr02", name: "KKBR.02", icon: "fa-store" },
  { slug: "kkbr03", name: "KKBR.03", icon: "fa-store" },
  { slug: "kkrpl01", name: "KKRPL.01", icon: "fa-database" },
  { slug: "kkrpl02", name: "KKRPL.02", icon: "fa-code" },
  { slug: "kkrpl03", name: "KKRPL.03", icon: "fa-code" },
  { slug: "kktsm01", name: "KKTSM.01", icon: "fa-gears" },
  { slug: "kktsm02", name: "KKTSM.02", icon: "fa-gears" },
  { slug: "kktsm03", name: "KKTSM.03", icon: "fa-gears" },
  { slug: "kktkr01", name: "KKTKR.01", icon: "fa-gears" },
  { slug: "kktkr02", name: "KKTKR.02", icon: "fa-gears" },
  { slug: "kktkr03", name: "KKTKR.03", icon: "fa-gears" },
];

export function buildTeachersForAllClasses() {
  const rows = [];
  const rplGeneralTeachers = [
    { slug: "pabp", name: "PABP", teacher: "Bu Imas Suryati, S.Pd.I., Gr." },
    { slug: "pp", name: "PP", teacher: "Bu Eka Aprianti Mulyasari, S.Pd.I" },
    { slug: "bahasaindonesia", name: "B. Indonesia", teacher: "Bu Winda Ruliani, S.Pd" },
    { slug: "bahasainggris", name: "B. Inggris", teacher: "Pak Deni Herawan, S.Pd., Gr" },
    { slug: "matematika", name: "Matematika", teacher: "Bu Mitha Restiyani, S.Pd" },
    { slug: "sejarah", name: "Sejarah", teacher: "Bu Ismi Sini Nurjanah, S.A.P" },
    { slug: "bahasajepang", name: "B. Jepang", teacher: "Bu Nira Ramadhini, S.Li" },
    { slug: "bahasasunda", name: "B. Sunda", teacher: "Bu Dina Nuraini, S.Pd" },
    { slug: "kik", name: "KIK", teacher: "Pak Muhammad Rifqi, S.A.B" },
    { slug: "pjok", name: "PJOK", teacher: "Pak M. Tajul Arif Denashofar, S.Pd" },
    { slug: "bk", name: "BK", teacher: "Bu Windy Intan Wulandari, S.Pd" },
  ];

  for (const cls of CLASSES) {
    for (const g of rplGeneralTeachers) {
      rows.push({ class_id: cls.id, ...g });
    }

    if (RPL_CLASS_IDS.includes(cls.id)) {
      rows.push(
        { class_id: cls.id, slug: "kkrpl01", name: "KKRPL.01", teacher: "Pak Rizky Reza Pangestu, S.Kom" },
        { class_id: cls.id, slug: "kkrpl02", name: "KKRPL.02", teacher: "Pak Regi Warlinardi" },
        { class_id: cls.id, slug: "kkrpl03", name: "KKRPL.03", teacher: "Pak Andre Ramadan" }
      );
    } else {
      const p = cls.kkPrefix.toLowerCase();
      rows.push(
        { class_id: cls.id, slug: `${p}01`, name: `${cls.kkPrefix}.01`, teacher: "" },
        { class_id: cls.id, slug: `${p}02`, name: `${cls.kkPrefix}.02`, teacher: "" },
        { class_id: cls.id, slug: `${p}03`, name: `${cls.kkPrefix}.03`, teacher: "" }
      );
    }
  }

  return rows.sort((a, b) => a.class_id - b.class_id || a.slug.localeCompare(b.slug));
}

// ==================== KISI-KISI 1: PENDIDIKAN PANCASILA (PP) ====================
// Dirangkum padat & jelas per poin dari 35 indikator resmi Bu Eka Aprianti Mulyasari, S.Pd.I
export const KISI_PP_HTML = [
  "<p><b>Kisi-Kisi ASAS I Pendidikan Pancasila Kelas XI</b> — Penyusun: <b>Bu Eka Aprianti Mulyasari, S.Pd.I</b> (35 Soal Pilihan Ganda, dirangkum padat per indikator):</p>",
  "<h3>A. Elemen UUD NRI Tahun 1945 (Amandemen &amp; Demokrasi)</h3>",
  "<ol>",
  "<li><b>Executive Heavy pra-amandemen:</b> Kekuasaan Presiden sangat dominan sebelum amandemen karena rumusan UUD 1945 masih bersifat sangat singkat, luwes, dan memberi porsi kekuasaan besar kepada eksekutif.</li>",
  "<li><b>Pasal multitafsir &amp; minim HAM:</b> Rumusan UUD 1945 sebelum perubahan belum memuat jaminan HAM secara rinci dan banyak pasal bermakna ganda sehingga rawan ditafsirkan sesuai kepentingan penguasa.</li>",
  "<li><b>Kesepakatan dasar MPR (1999–2002):</b> Lima kesepakatan dasar: (1) tidak mengubah Pembukaan UUD 1945, (2) tetap mempertahankan NKRI, (3) mempertegas sistem presidensial, (4) penjelasan normatif dimasukkan ke batang tubuh, dan (5) perubahan dilakukan dengan cara <i>adendum</i>.</li>",
  "<li><b>Rentang 4 tahap amandemen:</b> Dilaksanakan dalam 4 kali Sidang Umum/Tahunan MPR berturut-turut pada tahun <b>1999, 2000, 2001, dan 2002</b>.</li>",
  "<li><b>Metode Adendum:</b> Naskah asli UUD 1945 tetap dipertahankan utuh, sedangkan naskah perubahan dilekatkan di bagian belakang/bawah naskah asli.</li>",
  "<li><b>Mahkamah Konstitusi (MK):</b> Lembaga baru pasca-amandemen yang berwenang menguji UU terhadap UUD (<i>judicial review</i>), memutus sengketa kewenangan lembaga negara, pembubaran parpol, dan perselisihan hasil pemilu.</li>",
  "<li><b>Pembatasan masa jabatan Presiden (Pasal 7):</b> Presiden &amp; Wapres menjabat 5 tahun dan sesudahnya hanya dapat dipilih kembali untuk <b>1 kali masa jabatan</b> (maksimal 2 periode) guna mencegah otoritarianisme/penyalahgunaan kekuasaan.</li>",
  "<li><b>Pengaturan HAM pasca-amandemen:</b> Diatur khusus pada <b>Bab XA Pasal 28A sampai Pasal 28J</b> UUD NRI Tahun 1945.</li>",
  "<li><b>Dewan Perwakilan Daerah (DPD):</b> Lembaga perwakilan daerah yang anggotanya dipilih dari setiap provinsi melalui pemilu untuk menyuarakan aspirasi &amp; otonomi daerah.</li>",
  "<li><b>Pilpres langsung oleh rakyat:</b> Memperkuat legitimasi demokratis Presiden &amp; Wapres serta menegaskan kedaulatan berada di tangan rakyat (Pasal 1 ayat 2 &amp; Pasal 6A).</li>",
  "<li><b>Pengusulan perubahan UUD — Pasal 37 ayat (1):</b> Usul perubahan pasal-pasal UUD dapat diagendakan dalam sidang MPR apabila diajukan oleh sekurang-kurangnya <b>1/3 dari jumlah anggota MPR</b>.</li>",
  "<li><b>Syarat administratif usul — Pasal 37 ayat (2):</b> Setiap usul perubahan diajukan secara <b>tertulis</b> dan ditunjukkan dengan jelas bagian yang diusulkan untuk diubah beserta <b>alasannya</b>.</li>",
  "<li><b>Kuorum sidang MPR — Pasal 37 ayat (3):</b> Sidang MPR untuk mengubah pasal UUD wajib dihadiri sekurang-kurangnya <b>2/3 dari jumlah anggota MPR</b>.</li>",
  "<li><b>Syarat sah putusan — Pasal 37 ayat (4):</b> Putusan mengubah pasal UUD dilakukan dengan persetujuan sekurang-kurangnya <b>lima puluh persen ditambah satu (50% + 1) dari seluruh anggota MPR</b>.</li>",
  "<li><b>Batasan mutlak perubahan — Pasal 37 ayat (5):</b> Khusus mengenai bentuk <b>Negara Kesatuan Republik Indonesia (NKRI)</b> tidak dapat dilakukan perubahan.</li>",
  "<li><b>Makna &amp; hakikat demokrasi:</b> Pemerintahan dari rakyat, oleh rakyat, dan untuk rakyat; terwujud saat kebijakan publik melibatkan partisipasi rakyat dan melindungi hak warga negara.</li>",
  "<li><b>Fungsi keterbukaan informasi:</b> Memudahkan pengawasan publik (<i>social control</i>), mencegah korupsi, serta mendorong pemerintahan yang transparan dan akuntabel.</li>",
  "<li><b>Kebebasan berpendapat digital:</b> Menyampaikan opini di media sosial harus seimbang dengan tanggung jawab konstitusional (menghormati hak orang lain, beretika, bebas fitnah/ujaran kebencian sesuai Pasal 28J).</li>",
  "<li><b>Perilaku demokratis era digital:</b> Menghargai perbedaan pendapat, memverifikasi informasi (<i>tabayyun</i>/cek fakta), berdiskusi santun, dan menolak provokasi/hoaks.</li>",
  "<li><b>Fenomena <i>Echo Chamber</i> (Ruang Gema):</b> Kondisi pengguna medsos hanya terpapar opini seragam yang memperkuat bias sendiri, sehingga memicu polarisasi, fanatisme sempit, dan turunnya toleransi berdemokrasi.</li>",
  "<li><b>UU KIP (UU No. 14 Tahun 2008):</b> Menjamin hak warga memperoleh informasi badan publik guna mewujudkan penyelenggaraan negara yang terbuka, transparan, dan partisipatif.</li>",
  "<li><b>Demokrasi di sekolah (OSIS):</b> Merespons kritik/masukan siswa di medsos secara terbuka, membuka ruang dialog/evaluasi bersama, dan tidak anti-kritik.</li>",
  "<li><b>Urgensi literasi digital:</b> Minimnya literasi digital membuat masyarakat mudah termakan hoaks, disinformasi, dan politik adu domba yang menurunkan kualitas demokrasi.</li>",
  "<li><b>Musyawarah mufakat Pancasila:</b> Mengutamakan dialog menghargai semua pandangan untuk mencari kesepakatan bersama demi kepentingan umum, bukan memaksakan kehendak mayoritas/pribadi.</li>",
  "<li><b>Partisipasi warga negara aktif:</b> Terlibat memberi masukan kebijakan secara santun, ikut pemilu secara cerdas, menaati hukum, dan mengawasi jalannya layanan publik.</li>",
  "</ol>",
  "<h3>B. Elemen Pancasila (Pancasila dalam Tindakan)</h3>",
  "<ol start=\"26\">",
  "<li><b>Pancasila dalam tindakan:</b> Nilai Pancasila tidak berhenti sebagai hafalan teoretis, melainkan diwujudkan nyata dalam sikap hidup sehari-hari di masyarakat.</li>",
  "<li><b>Gotong royong lintas suku/agama saat bencana:</b> Mengamalkan nilai kemanusiaan (<b>Sila ke-2</b>) sekaligus memperkukuh persatuan bangsa (<b>Sila ke-3</b>).</li>",
  "<li><b>Permusyawaratan kegiatan sosial (Karang Taruna):</b> Mengambil keputusan baksos lewat musyawarah mufakat yang mempertimbangkan manfaat paling dibutuhkan warga (<b>Sila ke-4</b>).</li>",
  "<li><b>Identifikasi tindakan Pancasilais:</b> Sikap sehari-hari seperti toleransi ibadah, jujur, tidak pilih kasih dalam berteman, musyawarah kelas, dan peduli sesama.</li>",
  "<li><b>Pembiasaan Pancasila di sekolah:</b> Disiplin waktu, berdoa sebelum belajar, menjaga kebersihan kelas bersama (piket), dan menghormati guru serta teman tanpa perundungan.</li>",
  "<li><b>Nilai Ketuhanan &amp; keadaban sosial (Sila ke-1):</b> Ketaatan beribadah melahirkan akhlak mulia, sikap saling menghormati kebebasan beribadah pemeluk agama lain, dan hidup rukun.</li>",
  "<li><b>Keadilan sosial (Sila ke-5):</b> Menjaga keseimbangan antara hak dan kewajiban, menghargai hasil karya orang lain, hidup hemat/tidak boros, dan tidak merugikan kepentingan umum.</li>",
  "<li><b>Pancasila di ruang digital:</b> Menjaga adab berkomentar, menyebarkan konten positif/edukatif, menghormati privasi, serta menolak <i>cyberbullying</i> dan ujaran SARA.</li>",
  "<li><b>Pengamalan di bidang ekonomi (UMKM):</b> Menjaga mutu produk secara jujur kepada konsumen dan memberikan upah/hak layak secara adil kepada pekerja sesuai nilai kemanusiaan &amp; keadilan sosial.</li>",
  "<li><b>Urgensi Pancasila bagi keutuhan NKRI:</b> Di tengah kemajemukan suku, agama, ras, dan budaya, pengamalan nyata Pancasila menjadi perekat utama persatuan agar bangsa tidak terpecah belah.</li>",
  "</ol>",
].join("");

// ==================== KISI-KISI 2: BAHASA JEPANG ====================
// Karena dari Bu Nira Ramadhini sudah singkat & poin-per-poin (a–g), dimasukkan utuh sesuai aslinya!
export const KISI_JEPANG_HTML = [
  "<p><b>Kisi-Kisi PSAS / ASAS I Bahasa Jepang Semester Ganjil Kelas XI</b> — Penyusun: <b>Bu Nira Ramadhini, S.Li</b></p>",
  "<h3>Tema 9: Kehidupan di Sekolah (<i>Gakkou no Seikatsu</i>)</h3>",
  "<p>Materi yang diujikan mencakup:</p>",
  "<ol>",
  "<li><b>a. Nama-nama hari dalam Bahasa Jepang beserta artinya</b> (<i>Nichiyoubi</i> = Minggu, <i>Getsuyoubi</i> = Senin, <i>Kayoubi</i> = Selasa, <i>Suiyoubi</i> = Rabu, <i>Mokuyoubi</i> = Kamis, <i>Kinyoubi</i> = Jumat, <i>Doyoubi</i> = Sabtu).</li>",
  "<li><b>b. Nama-nama mata pelajaran dalam Bahasa Jepang</b> (<i>Suugaku</i> = Matematika, <i>Nihongo</i> = Bahasa Jepang, <i>Eigo</i> = Bahasa Inggris, <i>Indonesiago</i> = Bahasa Indonesia, <i>Rekishi</i> = Sejarah, <i>Taiiku</i> = PJOK/Olahraga, <i>Shuukyou</i> = Agama, dll).</li>",
  "<li><b>c. Kesan tentang mata pelajaran dalam Bahasa Jepang</b> (<i>omoshiroi</i> = menarik/seru, <i>tanoshii</i> = menyenangkan, <i>muzukashii</i> = sulit, <i>kantan</i> = mudah, <i>taihen</i> = berat/melelahkan, dll).</li>",
  "<li><b>d. Mengisi bagian kosong dalam percakapan atau gambar jadwal pelajaran</b> (contoh soal: <i>Eigo wa ... desu</i> / Bahasa Inggris ada di hari ...).</li>",
  "<li><b>e. Nama-nama ruangan di sekolah beserta aktivitas yang biasa dilakukan di ruang tersebut</b> (misalnya: <i>Sakura-san wa <u>toshoshitsu</u> de <u>hon o yomimasu</u></i> — <i>Toshoshitsu</i>: perpustakaan [nama ruangan], <i>hon o yomimasu</i>: membaca buku [aktivitas]; pelajari juga <i>kyoushitsu</i>, <i>koutei</i>, <i>kantin/shokudou</i>, <i>hokenshitsu</i>, <i>shokuinshitsu</i>, <i>jimushitsu</i>).</li>",
  "<li><b>f. Berbagai kegiatan ekstrakurikuler dalam Bahasa Jepang</b> (<i>Dansu-bu</i> = ekskul tari, <i>Ongaku-bu</i> = ekskul musik, <i>Booisukauto-bu</i> = Pramuka, <i>Sakkaa-bu</i> = sepak bola, <i>Basukettobooru-bu</i> = basket, <i>Karate-bu</i> = karate, dll).</li>",
  "<li><b>g. Huruf dan kosakata Katakana</b> — pelajari minimal dari baris huruf <b>A, I, U, E, O</b> (ア イ ウ エ オ), <b>KA–KO</b> (カ キ ク ケ コ), <b>SA–SO</b> (サ シ ス セ ソ), sampai <b>TA, CHI, TSU, TE, TO</b> (タ チ ツ テ ト).</li>",
  "</ol>",
].join("");

// ==================== KISI-KISI 3: BAHASA INGGRIS ====================
// Dirangkum padat per kelompok nomor dari 40 butir indikator Pak Deni Herawan, S.Pd., Gr
export const KISI_INGGRIS_HTML = [
  "<p><b>Kisi-Kisi ASAS I Bahasa Inggris Kelas XI</b> — Penyusun: <b>Pak Deni Herawan, S.Pd., Gr</b> (Dirangkum padat per bagian &amp; nomor indikator):</p>",
  "<h3>A. Analytical Exposition Texts (No. 1–20)</h3>",
  "<ul>",
  "<li><b>Teks 1 — Penggunaan Media Sosial bagi Siswa SMK (No. 1–5):</b><br>• (1) Menentukan fungsi sosial/tujuan utama teks (meyakinkan pembaca tentang manfaat bijak media sosial bagi siswa SMK).<br>• (2) Menentukan gagasan utama (<i>main idea</i>) paragraf ke-2.<br>• (3) Menemukan informasi rinci cara siswa SMK memperoleh wawasan tren pasar kerja (<i>job market trends</i>).<br>• (4) Menentukan rujukan kata ganti (<i>word reference</i>) <b>\"them\"</b> pada paragraf ke-2.<br>• (5) Menentukan sinonim kata <b>\"vast\"</b> (= <i>wide / extensive / huge / broad</i>) pada paragraf ke-3.</li>",
  "<li><b>Teks 2 — Pentingnya Literasi Keuangan bagi Siswa SMK (No. 6–10):</b><br>• (6) Menentukan topik utama bacaan (<i>financial literacy for vocational students</i>).<br>• (7) Memilih pernyataan yang benar sesuai rincian isi teks.<br>• (8) Menentukan ide pokok paragraf ke-3.<br>• (9) Menyimpulkan (<i>inference</i>) dampak negatif jika siswa kurang memiliki literasi keuangan.<br>• (10) Menentukan lawan kata (<i>antonym</i>) dari <b>\"impulsive\"</b> (= <i>careful / planned / thoughtful / deliberate / cautious</i>).</li>",
  "<li><b>Teks 3 — Analisis Jalur Karier Lulusan SMK / Konsep BMW (No. 11–15):</b><br>• (11) Menentukan fungsi sosial teks tentang pilihan karier BMW (<i>Bekerja, Melanjutkan studi, Wirausaha</i>).<br>• (12) Mengidentifikasi hal-hal yang perlu dipertimbangkan siswa sebelum memilih jalur karier pasca-lulus.<br>• (13) Menganalisis alasan penulis menyebutkan kecerdasan buatan (<b>AI</b>) dan <b>otomatisasi</b> pada paragraf ke-3 (tuntutan adaptasi &amp; peningkatan <i>skill</i> masa depan).<br>• (14) Menentukan rujukan kata ganti <b>\"those\"</b> pada paragraf ke-2.<br>• (15) Menentukan lawan kata (<i>antonym</i>) dari <b>\"declining\"</b> (= <i>increasing / rising / growing / improving</i>).</li>",
  "<li><b>Teks 4 — Gaya Hidup Sehat Perspektif Islam (No. 16–20):</b><br>• (16) Menentukan gagasan utama paragraf pertama.<br>• (17) Menjelaskan makna konsep makanan <b>thayyib</b> (baik, bersih, bergizi, sehat, dan tidak membahayakan tubuh).<br>• (18) Mengidentifikasi kontribusi ibadah <b>wudhu</b> terhadap kebersihan &amp; pola hidup sehat sesuai paragraf ke-3.<br>• (19) Menyimpulkan pandangan teks mengenai perilaku makan berlebihan (<i>overeating</i> — dilarang/merugikan kesehatan).<br>• (20) Menentukan sinonim kata <b>\"integral\"</b> (= <i>essential / vital / fundamental / inseparable</i>).</li>",
  "</ul>",
  "<h3>B. Kosakata Lintas Tema / Matching (No. 21–25)</h3>",
  "<ul>",
  "<li><b>Digital Portfolio:</b> Kumpulan karya/proyek digital untuk menunjukkan kompetensi profesional kepada perekrut atau klien.</li>",
  "<li><b>Delayed Gratification:</b> Kemampuan menahan keinginan sesaat demi manfaat/tujuan finansial yang lebih besar di masa depan.</li>",
  "<li><b>BMW Concept:</b> Tiga jalur utama lulusan SMK: <i>Bekerja</i> (Working), <i>Melanjutkan</i> (Continuing study), dan <i>Wirausaha</i> (Entrepreneurship).</li>",
  "<li><b>Halal and Thayyib:</b> Prinsip konsumsi makanan yang sah menurut syariat Islam sekaligus bersih, sehat, dan bergizi.</li>",
  "<li><b>Personal Branding:</b> Citra diri dan reputasi keahlian unik yang dibangun seseorang di dunia profesional maupun ruang digital.</li>",
  "</ul>",
  "<h3>C. Tata Bahasa — Menyusun Kata Acak / Jumbled Words (No. 26–30)</h3>",
  "<ol start=\"26\">",
  "<li><b>Etika Media Sosial (Modal <i>should</i>):</b> Pola <i>Subject + should (+ not) + V1 + Object</i> tentang etika bermedia sosial.</li>",
  "<li><b>Literasi Keuangan (Subjek <i>Gerund</i>):</b> Kalimat diawali <i>V-ing</i> sebagai subjek (misal: <i>Saving money regularly helps students...</i>).</li>",
  "<li><b>Analisis Karier (<i>Simple Present Tense</i>):</b> Kalimat fakta tentang pemanfaatan teknologi industri (<i>S + V1/Vs + O</i>).</li>",
  "<li><b>Hidup Sehat Islami:</b> Menyusun 10 kata/frasa acak bertema pola makan sehat Islami menjadi kalimat utuh.</li>",
  "<li><b>Rekrutmen Kerja (Pola <i>S–V–O–Modifier</i>):</b> Menyusun 7 kata/frasa acak tentang proses rekrutmen perusahaan secara gramatikal.</li>",
  "</ol>",
  "<h3>D. Koherensi Paragraf &amp; Evaluasi Teks Terpadu (No. 31–40)</h3>",
  "<ul>",
  "<li><b>Jumbled Sentences / Urutan Paragraf Padu (No. 31–35):</b><br>• (31) Paragraf eksposisi etika bermedia sosial bagi siswa SMK.<br>• (32) Langkah mengelola uang saku/gaji magang dengan penanda urutan (<i>First, After that, Finally</i>).<br>• (33) Urutan logis persiapan menghadapi wawancara kerja (<i>job interview</i>).<br>• (34) Paragraf koheren kebiasaan Islami untuk menjaga kebugaran fisik.<br>• (35) Langkah sistematis menerapkan <b>aturan 24 jam</b> (<i>24-hour rule</i>) guna mencegah belanja impulsif.</li>",
  "<li><b>Benar / Salah — Teks Terpadu (No. 36–40):</b> Mengevaluasi nilai kebenaran (<i>True/False</i>) dari 5 pernyataan berdasarkan teks singkat tentang keseimbangan literasi digital, kecakapan finansial, dan prinsip hidup sehat Islami.</li>",
  "</ul>",
].join("");

// ==================== KISI-KISI 4: MATEMATIKA (XI RPL 1–4) ====================
// Dirangkum padat per nomor soal (1–30) lengkap dengan rumus inti KaTeX dari kisi-kisi Bu Mitha Restiyani, S.Pd
export const KISI_MTK_RPL_HTML = [
  "<p><b>Kisi-Kisi Matematika Kelas XI RPL 1, 2, 3, &amp; 4</b> — Penyusun: <b>Bu Mitha Restiyani, S.Pd</b> (30 Soal Pilihan Ganda, dirangkum per nomor soal):</p>",
  "<h3>A. Aljabar dan Fungsi (No. 1–11 &amp; No. 29–30)</h3>",
  "<ol>",
  "<li><b>Fungsi pada diagram panah:</b> Relasi dari \\(A\\) ke \\(B\\) disebut <b>fungsi</b> jika setiap anggota domain \\(A\\) tepat memiliki <b>satu</b> pasangan di kodomain \\(B\\) (tidak bercabang dan tidak kosong di \\(A\\)).</li>",
  "<li><b>Fungsi pada pasangan berurutan:</b> Himpunan \\(\\{(x, y)\\}\\) merupakan fungsi jika tidak ada absis \\(x\\) (komponen pertama) yang berulang.</li>",
  "<li><b>Fungsi Injektif (Satu-satu):</b> Fungsi yang setiap anggota domain berbeda dipetakan ke anggota kodomain yang <b>berbeda pula</b> (nilai \\(y\\) tidak ada yang kembar).</li>",
  "<li><b>Korespondensi Satu-satu (Bijektif):</b> Fungsi yang sekaligus injektif &amp; surjektif: jumlah anggota \\(n(A) = n(B)\\), baik komponen \\(x\\) maupun \\(y\\) masing-masing muncul tepat satu kali.</li>",
  "<li><b>Nilai fungsi:</b> Substitusikan nilai \\(x = k\\) langsung ke persamaan \\(f(x)\\) untuk memperoleh \\(f(k)\\).</li>",
  "<li><b>Penjumlahan dua fungsi:</b> \\((f + g)(x) = f(x) + g(x)\\), jumlahkan suku-suku sejenisnya.</li>",
  "<li><b>Pengurangan dua fungsi:</b> \\((f - g)(x) = f(x) - g(x)\\), perhatikan tanda kurung pada pengurang \\(g(x)\\).</li>",
  "<li><b>Fungsi Komposisi:</b> \\((f \\circ g)(x) = f(g(x))\\) (masukkan rumus \\(g(x)\\) menggantikan \\(x\\) pada \\(f\\)), dan \\((g \\circ f)(x) = g(f(x))\\).</li>",
  "<li><b>Invers fungsi linear:</b> Jika \\(f(x) = ax + b\\) dengan \\(a \\neq 0\\), maka \\(f^{-1}(x) = \\frac{x - b}{a}\\).</li>",
  "<li><b>Invers fungsi rasional (pecahan):</b> Jika \\(f(x) = \\frac{ax + b}{cx + d}\\), maka rumus cepatnya \\(f^{-1}(x) = \\frac{-dx + b}{cx - a}\\) dengan \\(x \\neq \\frac{a}{c}\\).</li>",
  "<li><b>Invers fungsi komposisi:</b> Cari \\(h(x) = (f \\circ g)(x)\\) terlebih dahulu lalu inverskan, atau gunakan sifat \\((f \\circ g)^{-1}(x) = (g^{-1} \\circ f^{-1})(x)\\).</li>",
  "</ol>",
  "<p><i>Lanjutan penerapan fungsi:</i></p>",
  "<ol start=\"29\">",
  "<li><b>Masalah kontekstual fungsi komposisi:</b> Pemodelan proses dua tahap berurutan (misal bahan baku \\(x \\to g(x) \\to f(g(x))\\) atau diskon diikuti potongan harga).</li>",
  "<li><b>Masalah kontekstual fungsi invers:</b> Mencari nilai input awal (misal jarak tempuh, berat bahan, atau unit barang) jika diketahui hasil akhir/biaya total \\(y = f(x)\\).</li>",
  "</ol>",
  "<h3>B. Geometri — Unsur, Sudut, Busur &amp; Juring Lingkaran (No. 12–28)</h3>",
  "<ol start=\"12\">",
  "<li><b>Titik pusat lingkaran:</b> Titik tetap tepat di tengah lingkaran yang berjarak sama terhadap seluruh titik pada keliling lingkaran.</li>",
  "<li><b>Jari-jari (\\(r\\)) &amp; Diameter (\\(d\\)):</b> Jari-jari adalah ruas garis dari titik pusat ke keliling lingkaran; diameter adalah tali busur yang melewati titik pusat (\\(d = 2r\\)).</li>",
  "<li><b>Busur lingkaran:</b> Garis lengkung yang merupakan bagian dari keliling lingkaran dan menghubungkan dua titik pada lingkaran.</li>",
  "<li><b>Tali busur:</b> Ruas garis lurus yang menghubungkan dua titik pada keliling lingkaran.</li>",
  "<li><b>Juring, Tembereng, &amp; Apotema:</b> <b>Juring</b> dibatasi 2 jari-jari &amp; 1 busur; <b>Tembereng</b> dibatasi 1 tali busur &amp; 1 busur; <b>Apotema</b> adalah jarak tegak lurus dari titik pusat ke tali busur.</li>",
  "<li><b>Mencari sudut pusat dari sudut keliling:</b> Menghadap busur yang sama berlaku \\(\\angle \\text{Pusat} = 2 \\times \\angle \\text{Keliling}\\).</li>",
  "<li><b>Mencari sudut keliling dari sudut pusat:</b> Menghadap busur yang sama berlaku \\(\\angle \\text{Keliling} = \\frac{1}{2} \\times \\angle \\text{Pusat}\\).</li>",
  "<li><b>Sudut keliling menghadap busur yang sama:</b> Semua sudut keliling yang menghadap busur yang sama memiliki besar sudut yang <b>sama besar</b>.</li>",
  "<li><b>Sudut keliling saling berhadapan (Segi empat tali busur):</b> Jumlah dua sudut keliling yang saling berhadapan selalu \\(180^\\circ\\) (\\(\\angle A + \\angle C = 180^\\circ\\)).</li>",
  "<li><b>Sudut keliling menghadap diameter:</b> Besar sudut keliling yang menghadap diameter lingkaran selalu siku-siku atau \\(90^\\circ\\).</li>",
  "<li><b>Panjang busur dari perbandingan sudut pusat:</b> \\(\\frac{\\text{Busur } 1}{\\text{Busur } 2} = \\frac{\\alpha_1}{\\alpha_2}\\).</li>",
  "<li><b>Luas juring diketahui \\(r\\) dan sudut pusat \\(\\alpha\\):</b> \\(L_{\\text{juring}} = \\frac{\\alpha}{360^\\circ} \\times \\pi r^2\\).</li>",
  "<li><b>Panjang busur diketahui \\(r\\) dan sudut pusat \\(\\alpha\\):</b> \\(P_{\\text{busur}} = \\frac{\\alpha}{360^\\circ} \\times 2\\pi r\\).</li>",
  "<li><b>Luas juring dari perbandingan sudut pusat / busur:</b> \\(\\frac{L_{\\text{juring } 1}}{L_{\\text{juring } 2}} = \\frac{\\alpha_1}{\\alpha_2} = \\frac{\\text{Busur } 1}{\\text{Busur } 2}\\), serta \\(L_{\\text{juring}} = \\frac{1}{2} \\times P_{\\text{busur}} \\times r\\).</li>",
  "<li><b>Identifikasi unsur-unsur lingkaran:</b> Memasangkan nama unsur (jari-jari, diameter, tali busur, apotema, juring, tembereng) secara tepat.</li>",
  "<li><b> Kombinasi 3 sudut keliling menghadap busur sama:</b> Jika \\(\\angle K_1 + \\angle K_2 + \\angle K_3 = S\\), maka satu sudut keliling \\(= \\frac{S}{3}\\) sehingga \\(\\angle \\text{Pusat} = 2 \\times \\frac{S}{3}\\).</li>",
  "<li><b>Soal cerita panjang busur &amp; luas juring:</b> Aplikasi nyata menghitung keliling tepi/pagar taman berbentuk juring atau luas potongan lingkaran.</li>",
  "</ol>",
].join("");

export function buildKisiRows() {
  const rows = [];

  // 1. PP (Senin) — Semua kelas XI (5..14)
  for (const cid of ALL_CLASS_IDS) {
    rows.push({
      class_id: cid,
      day_name: "Senin",
      subject: "PP",
      content: KISI_PP_HTML,
      display_order: 1,
      is_active: true,
    });
  }

  // 2. Bahasa Inggris (Selasa) — Semua kelas XI (5..14)
  for (const cid of ALL_CLASS_IDS) {
    rows.push({
      class_id: cid,
      day_name: "Selasa",
      subject: "Bahasa Inggris",
      content: KISI_INGGRIS_HTML,
      display_order: 1,
      is_active: true,
    });
  }

  // 3. Matematika Bu Mitha (Selasa) — Khusus XI RPL 1–4 (8..11)
  for (const cid of RPL_CLASS_IDS) {
    rows.push({
      class_id: cid,
      day_name: "Selasa",
      subject: "Matematika",
      content: KISI_MTK_RPL_HTML,
      display_order: 2,
      is_active: true,
    });
  }

  // 4. Bahasa Jepang (Rabu) — Semua kelas XI (5..14)
  for (const cid of ALL_CLASS_IDS) {
    rows.push({
      class_id: cid,
      day_name: "Rabu",
      subject: "Bahasa Jepang",
      content: KISI_JEPANG_HTML,
      display_order: 1,
      is_active: true,
    });
  }

  return rows;
}
