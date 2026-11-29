// tools/asas1_data/questions_jepang.mjs
// 30 Soal Latihan ASAS I Bahasa Jepang (bahasajepang) — Kelas XI
// Berdasarkan Kisi-Kisi Bu Nira Ramadhini, S.Li (Tema 9: Gakkou no Seikatsu & Katakana)

export const QUESTIONS_JEPANG = [
  {
    question: "Kata bahasa Jepang untuk hari 'Senin' adalah ....",
    options: [
      "Nichiyoubi (にちようび)",
      "Getsuyoubi (げつようび)",
      "Kayoubi (かようび)",
      "Suiyoubi (すいようび)",
      "Kinyoubi (きんようび)",
    ],
    answer: 1,
    explanation:
      "Getsuyoubi = Senin. Adapun Nichiyoubi = Minggu, Kayoubi = Selasa, Suiyoubi = Rabu, dan Kinyoubi = Jumat.",
  },
  {
    question: "Arti dari kata 'Mokuyoubi' (もくようび) dalam bahasa Indonesia adalah hari ....",
    options: ["Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"],
    answer: 2,
    explanation:
      "Mokuyoubi berarti hari Kamis (Getsuyoubi=Senin, Kayoubi=Selasa, Suiyoubi=Rabu, Mokuyoubi=Kamis, Kinyoubi=Jumat, Doyoubi=Sabtu).",
  },
  {
    question:
      "Jika hari ini adalah 'Kayoubi' (Selasa), maka besok adalah hari ....",
    options: [
      "Getsuyoubi",
      "Suiyoubi",
      "Mokuyoubi",
      "Doyoubi",
      "Nichiyoubi",
    ],
    answer: 1,
    explanation:
      "Setelah Kayoubi (Selasa) adalah Suiyoubi (Rabu).",
  },
  {
    question:
      "Pasangan nama hari dalam bahasa Jepang dan artinya yang tepat di bawah ini adalah ....",
    options: [
      "Nichiyoubi — Sabtu",
      "Doyoubi — Minggu",
      "Kinyoubi — Jumat",
      "Suiyoubi — Kamis",
      "Kayoubi — Senin",
    ],
    answer: 2,
    explanation:
      "Kinyoubi berarti hari Jumat. Nichiyoubi = Minggu, Doyoubi = Sabtu, Suiyoubi = Rabu, Kayoubi = Selasa.",
  },
  {
    question:
      "Dalam Tema 9 (Gakkou no Seikatsu), mata pelajaran 'Matematika' dalam bahasa Jepang disebut ....",
    options: [
      "Nihongo",
      "Eigo",
      "Suugaku",
      "Rekishi",
      "Taiiku",
    ],
    answer: 2,
    explanation:
      "Suugaku (すうがく) artinya Matematika. Nihongo = Bahasa Jepang, Eigo = Bahasa Inggris, Rekishi = Sejarah, Taiiku = PJOK/Olahraga.",
  },
  {
    question:
      "Rina sedang mengikuti pelajaran olahraga di lapangan sekolah. Nama mata pelajaran 'Olahraga / PJOK' dalam bahasa Jepang adalah ....",
    options: [
      "Taiiku",
      "Shuukyou",
      "Geijutsu",
      "Suugaku",
      "Indonesiago",
    ],
    answer: 0,
    explanation:
      "Taiiku (たいいく) artinya Pendidikan Jasmani/Olahraga (PJOK). Shuukyou = Agama, Geijutsu = Seni Budaya.",
  },
  {
    question:
      "Arti dari mata pelajaran 'Rekishi' (れきし) dan 'Shuukyou' (しゅうきょう) secara berurutan adalah ....",
    options: [
      "Bahasa Inggris dan Matematika",
      "Sejarah dan Pendidikan Agama",
      "Seni Budaya dan Bahasa Jepang",
      "Olahraga dan Bahasa Indonesia",
      "Informatika dan Kewirausahaan",
    ],
    answer: 1,
    explanation:
      "Rekishi berarti Sejarah, sedangkan Shuukyou berarti Pendidikan Agama.",
  },
  {
    question:
      "Budi berkata: 'Nihongo wa omoshiroi desu.' Kata sifat 'omoshiroi' menyatakan kesan bahwa pelajaran Bahasa Jepang itu ....",
    options: [
      "Membosankan",
      "Sangat sulit",
      "Menarik / seru",
      "Melelahkan",
      "Menakutkan",
    ],
    answer: 2,
    explanation:
      "Omoshiroi (おもしろい) berarti menarik atau seru.",
  },
  {
    question:
      "A: 'Suugaku wa dou desu ka?' (Bagaimana pelajaran Matematika?)\nB: 'Totemo ... desu. Demo, omoshiroi desu.'\nJika B ingin mengatakan 'Sangat sulit, tetapi menarik', kata yang tepat untuk mengisi titik-titik adalah ....",
    options: [
      "kantan",
      "tanoshii",
      "muzukashii",
      "hima",
      "shizuka",
    ],
    answer: 2,
    explanation:
      "Kata 'demo' (tetapi) menghubungkan dua kesan berlawanan: 'muzukashii' (sulit) tetapi 'omoshiroi' (menarik). Kantan = mudah, tanoshii = menyenangkan.",
  },
  {
    question:
      "Lawan makna yang tepat antara kesan mata pelajaran 'muzukashii' (sulit) dan 'tanoshii' (menyenangkan) adalah: kata 'kantan' dalam bahasa Indonesia berarti ....",
    options: [
      "Mudah",
      "Sulit",
      "Ramai",
      "Bersih",
      "Sibuk",
    ],
    answer: 0,
    explanation:
      "Kantan (かんたん) berarti mudah, kebalikan dari muzukashii (sulit).",
  },
  {
    question:
      "Perhatikan cuplikan jadwal pelajaran berikut!\n[Selasa: Bahasa Inggris & Matematika]\nKalimat yang tepat untuk melengkapi 'Eigo wa ... desu' (Bahasa Inggris ada di hari ...) adalah ....",
    options: [
      "Getsuyoubi",
      "Kayoubi",
      "Suiyoubi",
      "Mokuyoubi",
      "Kinyoubi",
    ],
    answer: 1,
    explanation:
      "Eigo = Bahasa Inggris. Karena jadwalnya hari Selasa, maka jawabannya adalah Kayoubi ('Eigo wa Kayoubi desu').",
  },
  {
    question:
      "Perhatikan percakapan tentang jadwal pelajaran!\nAki: 'Nihongo wa ... youbi desu ka?' (Bahasa Jepang hari apa?)\nRaka: 'Suiyoubi desu.' (Hari Rabu.)\nKata tanya yang tepat untuk melengkapi kalimat Aki adalah ....",
    options: [
      "doko",
      "dare",
      "nan",
      "itsu",
      "ikura",
    ],
    answer: 2,
    explanation:
      "Untuk menanyakan hari digunakan pola 'Nan-youbi desu ka?' (Hari apa?). Doko = di mana, Dare = siapa.",
  },
  {
    question:
      "Lengkapilah percakapan berikut!\nSensei: 'Kinyoubi ni ... o benkyoushimasu ka?' (Pada hari Jumat belajar apa?)\nito: 'Indonesiago to Rekishi o benkyoushimasu.'\nKata tanya yang tepat untuk mengisi titik-titik adalah ....",
    options: [
      "nani",
      "dare",
      "doko",
      "nanji",
      "dono",
    ],
    answer: 0,
    explanation:
      "'Nani o benkyoushimasu ka?' berarti 'Belajar apa?'. Jawabannya menyebutkan nama mata pelajaran (Bahasa Indonesia dan Sejarah).",
  },
  {
    question:
      "Perhatikan jadwal kelas XI RPL berikut: [Rabu: 1. Bahasa Jepang, 2. Bahasa Sunda].\nPernyataan bahasa Jepang yang sesuai dengan jadwal tersebut adalah ....",
    options: [
      "Suiyoubi ni Nihongo to Sundago o benkyoushimasu.",
      "Kayoubi ni Eigo to Suugaku o benkyoushimasu.",
      "Getsuyoubi ni Nihongo to Rekishi o benkyoushimasu.",
      "Mokuyoubi ni Taiiku to Nihongo o benkyoushimasu.",
      "Kinyoubi ni Sundago to Suugaku o benkyoushimasu.",
    ],
    answer: 0,
    explanation:
      "Suiyoubi = Rabu, Nihongo = Bahasa Jepang, to = dan, Sundago = Bahasa Sunda, benkyoushimasu = belajar.",
  },
  {
    question:
      "Perhatikan kalimat berikut!\n'Sakura-san wa toshoshitsu de hon o yomimasu.'\nArti kata ruangan 'toshoshitsu' dan aktivitas 'hon o yomimasu' adalah ....",
    options: [
      "Ruang kelas — menulis surat",
      "Kantin — makan siang",
      "Perpustakaan — membaca buku",
      "UKS — beristirahat",
      "Lapangan — bermain bola",
    ],
    answer: 2,
    explanation:
      "Toshoshitsu (としょしつ) adalah perpustakaan, sedangkan 'hon o yomimasu' berarti membaca buku.",
  },
  {
    question:
      "Ketika jam istirahat, Doni makan roti dan minum teh bersama temannya di kantin sekolah. Kalimat bahasa Jepang yang tepat untuk menggambarkan kegiatan tersebut adalah ....",
    options: [
      "Doni-san wa hokenshitsu de pan o tabemasu.",
      "Doni-san wa kantin (shokudou) de pan o tabemasu.",
      "Doni-san wa shokuinshitsu de hon o karimasu.",
      "Doni-san wa toshoshitsu de supoutsu o shimasu.",
      "Doni-san wa jimushitsu de souji o shimasu.",
    ],
    answer: 1,
    explanation:
      "Kantin / Shokudou adalah ruang makan/kantin sekolah, dan 'pan o tabemasu' artinya makan roti.",
  },
  {
    question:
      "Siti merasa kurang enak badan saat pelajaran berlangsung sehingga ia pergi beristirahat di ruang UKS. Nama ruangan 'UKS' dan aktivitas 'beristirahat' dalam bahasa Jepang adalah ....",
    options: [
      "Kyoushitsu — benkyoushimasu",
      "Koutei — supoutsu o shimasu",
      "Hokenshitsu — yasumimasu",
      "Shokuinshitsu — sensei ni aimasu",
      "Toshoshitsu — hon o kaeshimasu",
    ],
    answer: 2,
    explanation:
      "Hokenshitsu (ほけんしつ) = ruang kesehatan/UKS, dan yasumimasu (やすみます) = beristirahat.",
  },
  {
    question:
      "Lengkapilah kalimat berikut dengan ruangan yang tepat!\n'Seito wa ... de supoutsu o shimasu.' (Para siswa berolahraga di ....)",
    options: [
      "koutei",
      "jimushitsu",
      "toshoshitsu",
      "shokuinshitsu",
      "toire",
    ],
    answer: 0,
    explanation:
      "Koutei (こうてい) berarti halaman/lapangan sekolah, tempat siswa berolahraga (supoutsu o shimasu).",
  },
  {
    question:
      "Jika seorang siswa ingin menemui guru wali kelas untuk mengumpulkan tugas ('sensei ni aimasu'), ruangan yang ia tuju adalah ....",
    options: [
      "Hokenshitsu (UKS)",
      "Shokuinshitsu (Ruang Guru)",
      "Kantin (Kantin)",
      "Toire (Toilet)",
      "Toshoshitsu (Perpustakaan)",
    ],
    answer: 1,
    explanation:
      "Shokuinshitsu (しょくいんしつ) adalah ruang guru, sedangkan jimushitsu adalah ruang tata usaha (TU).",
  },
  {
    question:
      "Dalam kalimat 'Rizky-san wa kyoushitsu ... Nihongo o benkyoushimasu', partikel yang tepat untuk menyatakan tempat berlangsungnya suatu aktivitas adalah ....",
    options: ["ni", "e", "de", "wo", "ka"],
    answer: 2,
    explanation:
      "Partikel 'de' (で) diletakkan setelah nama tempat untuk menunjukkan lokasi dilakukannya suatu aktivitas (belajar di ruang kelas).",
  },
  {
    question:
      "Dalam bahasa Jepang, kegiatan ekstrakurikuler di sekolah biasa diakhiri dengan akhiran '-bu' (部). Arti dari 'Dansu-bu' dan 'Ongaku-bu' secara berurutan adalah ....",
    options: [
      "Ekskul Lukis dan Ekskul Teater",
      "Ekskul Tari (Dance) dan Ekskul Musik",
      "Ekskul Pramuka dan Ekskul Basket",
      "Ekskul Karate dan Ekskul Sepak Bola",
      "Ekskul Fotografi dan Ekskul Sastra",
    ],
    answer: 1,
    explanation:
      "Dansu-bu (ダンス部) = klub/ekskul tari (dance), dan Ongaku-bu (おんがく部) = klub/ekskul musik.",
  },
  {
    question:
      "Andi mengikuti kegiatan kepanduan 'Pramuka' setiap hari Jumat sore di sekolah. Istilah bahasa Jepang untuk ekstrakurikuler Pramuka adalah ....",
    options: [
      "Basukettobooru-bu",
      "Sakkaa-bu",
      "Booisukauto-bu",
      "Suiei-bu",
      "Engeki-bu",
    ],
    answer: 2,
    explanation:
      "Booisukauto-bu (ボーイスカウト部, dari kata Boy Scout) adalah ekstrakurikuler Pramuka.",
  },
  {
    question:
      "A: 'Bukatsu wa nan desu ka?' (Ekstrakurikulermu apa?)\nB: 'Watashi wa ... desu.' (Saya ikut ekskul sepak bola.)\nKata yang tepat untuk melengkapi jawaban B adalah ....",
    options: [
      "Karate-bu",
      "Dansu-bu",
      "Sakkaa-bu",
      "Ongaku-bu",
      "shodou-bu",
    ],
    answer: 2,
    explanation:
      "Sakkaa-bu (サッカー部, dari kata soccer) berarti klub/ekskul sepak bola.",
  },
  {
    question:
      "Urutan bacaan kelima huruf vokal dasar Katakana 'ア - イ - ウ - エ - オ' yang benar adalah ....",
    options: [
      "a - i - u - e - o",
      "ka - ki - ku - ke - ko",
      "sa - shi - su - se - so",
      "ta - chi - tsu - te - to",
      "o - e - u - i - a",
    ],
    answer: 0,
    explanation:
      "Huruf vokal Katakana berurutan adalah ア (a), イ (i), ウ (u), エ (e), dan オ (o).",
  },
  {
    question:
      "Deretan huruf Katakana dari baris TA (ta - chi - tsu - te - to) yang tepat di bawah ini adalah ....",
    options: [
      "カ - キ - ク - ケ - コ",
      "サ - シ - ス - セ - ソ",
      "タ - チ - ツ - テ - ト",
      "ア - イ - ウ - エ - オ",
      "タ - シ - ソ - テ - コ",
    ],
    answer: 2,
    explanation:
      "Baris TA dalam Katakana terdiri atas タ (ta), チ (chi), ツ (tsu), テ (te), dan ト (to).",
  },
  {
    question:
      "Perhatikan kata dalam huruf Katakana berikut: 「テスト」\nSemua hurufnya berasal dari baris SA dan TA. Cara baca (romaji) dan arti kata tersebut adalah ....",
    options: [
      "tekisuto — buku paket",
      "tesuto — tes / ujian",
      "takushii — taksi",
      "sutoobu — penghangat",
      "suketchi — sketsa",
    ],
    answer: 1,
    explanation:
      "テ (te) + ス (su) + ト (to) dibaca 'tesuto' (dari kata test) yang berarti tes atau ujian.",
  },
  {
    question:
      "Kata 「テキスト」 sering digunakan di kelas saat guru meminta siswa membuka buku pelajaran. Cara baca kata Katakana 「テキスト」 adalah ....",
    options: [
      "tesuto",
      "tiketto",
      "tekisuto",
      "takosu",
      "sukauto",
    ],
    answer: 2,
    explanation:
      "テ (te) + キ (ki) + ス (su) + ト (to) dibaca 'tekisuto' (dari kata text/textbook = buku teks/paket).",
  },
  {
    question:
      "Huruf Katakana 「シ」 dan 「ツ」 memiliki bentuk yang mirip sehingga harus diperhatikan arah goresannya. Pasangan cara baca yang tepat untuk 「シ」 dan 「ツ」 secara berurutan adalah ....",
    options: [
      "tsu dan shi",
      "shi dan tsu",
      "so dan n",
      "chi dan te",
      "su dan to",
    ],
    answer: 1,
    explanation:
      "「シ」 (goresan mendatar dari kiri ke atas kanan) dibaca 'shi', sedangkan 「ツ」 (goresan menurun dari atas) dibaca 'tsu'.",
  },
  {
    question:
      "Bagaimana penulisan kata serapan 'aisu' (es / ice) yang tepat menggunakan huruf Katakana?",
    options: [
      "エオス",
      "アイス",
      "イアス",
      "ウエソ",
      "アカサ",
    ],
    answer: 1,
    explanation:
      "Aisu ditulis dengan ア (a) + イ (i) + ス (su) = アイス.",
  },
  {
    question:
      "Kosakata Katakana 「サッカー」 dan 「コート」 yang disusun dari baris KA, SA, dan TA memiliki cara baca ....",
    options: [
      "sukkaa dan kauto",
      "sakkaa dan kooto",
      "shikkaa dan kito",
      "takkaa dan sooko",
      "sakkaa dan tekito",
    ],
    answer: 1,
    explanation:
      "サッカー dibaca 'sakkaa' (sepak bola; ツ kecil menggandakan konsonan berikutnya dan ー memanjangkan vokal), sedangkan コート dibaca 'kooto' (lapangan/mantel).",
  },
];
