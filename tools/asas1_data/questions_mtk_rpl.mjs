// tools/asas1_data/questions_mtk_rpl.mjs
// 30 Soal Latihan Matematika (mtk) — Khusus Kelas XI RPL 1, 2, 3, dan 4
// Berdasarkan Kisi-Kisi Bu Mitha Restiyani, S.Pd (No. 1 s.d. 30 presisi per indikator)

export const QUESTIONS_MTK_RPL = [
  {
    // No. 1: Fungsi dari A ke B berdasarkan diagram panah
    question:
      "Diketahui himpunan \\(A = \\{1, 2, 3\\}\\) dan \\(B = \\{p, q, r\\}\\). Pada sebuah diagram panah, syarat agar relasi dari \\(A\\) ke \\(B\\) merupakan suatu <b>fungsi (pemetaan)</b> ditunjukkan oleh panah ....",
    options: [
      "\\(1 \\to p,\\; 1 \\to q,\\; 2 \\to r,\\; 3 \\to r\\)",
      "\\(1 \\to p,\\; 2 \\to q\\) (sedangkan anggota \\(3 \\in A\\) tidak memiliki panah)",
      "\\(1 \\to q,\\; 2 \\to p,\\; 3 \\to q\\)",
      "\\(1 \\to p,\\; 2 \\to p,\\; 2 \\to r,\\; 3 \\to q\\)",
      "\\(1 \\to r,\\; 3 \\to p,\\; 3 \\to q\\)",
    ],
    answer: 2,
    explanation:
      "Syarat fungsi dari \\(A\\) ke \\(B\\) adalah setiap anggota domain \\(A\\) harus memiliki tepat satu pasangan di \\(B\\) (tidak boleh kosong dan tidak boleh bercabang di \\(A\\)). Pada pilihan \\(1 \\to q,\\; 2 \\to p,\\; 3 \\to q\\), semua anggota \\(A\\) tepat dipasangkan satu kali.",
  },
  {
    // No. 2: Fungsi dari A ke B berdasarkan himpunan pasangan berurutan
    question:
      "Diketahui \\(A = \\{a, b, c, d\\}\\) dan \\(B = \\{1, 2, 3, 4\\}\\). Di antara himpunan pasangan berurutan berikut, manakah yang merupakan <b>fungsi</b> dari \\(A\\) ke \\(B\\)?",
    options: [
      "\\(\\{(a, 1), (b, 2), (a, 3), (d, 4)\\}\\)",
      "\\(\\{(a, 2), (b, 2), (c, 4), (d, 1)\\}\\)",
      "\\(\\{(a, 1), (b, 3), (c, 3), (c, 4)\\}\\)",
      "\\(\\{(a, 4), (b, 1), (b, 2), (d, 3)\\}\\)",
      "\\(\\{(a, 1), (c, 2), (d, 3)\\}\\)",
    ],
    answer: 1,
    explanation:
      "Pada \\(\\{(a, 2), (b, 2), (c, 4), (d, 1)\\}\\), seluruh anggota domain \\(A = \\{a, b, c, d\\}\\) muncul tepat satu kali sebagai komponen pertama (absis).",
  },
  {
    // No. 3: Fungsi injektif (satu-satu) dari himpunan pasangan berurutan
    question:
      "Diketahui \\(A = \\{1, 2, 3\\}\\) dan \\(B = \\{k, l, m, n\\}\\). Manakah himpunan pasangan berurutan di bawah ini yang merupakan <b>fungsi injektif (satu-satu)</b> dari \\(A\\) ke \\(B\\)?",
    options: [
      "\\(\\{(1, k), (2, k), (3, m)\\}\\)",
      "\\(\\{(1, l), (2, m), (3, l)\\}\\)",
      "\\(\\{(1, k), (2, m), (3, n)\\}\\)",
      "\\(\\{(1, n), (2, n), (3, n)\\}\\)",
      "\\(\\{(1, k), (1, l), (2, m)\\}\\)",
    ],
    answer: 2,
    explanation:
      "Fungsi injektif memetakan setiap anggota domain yang berbeda ke anggota kodomain yang berbeda pula (komponen kedua tidak ada yang kembar). Pada \\(\\{(1, k), (2, m), (3, n)\\}\\), pasangan di \\(B\\) semuanya berbeda.",
  },
  {
    // No. 4: Fungsi korespondensi satu-satu
    question:
      "Diketahui \\(A = \\{1, 2, 3, 4\\}\\) dan \\(B = \\{p, q, r, s\\}\\). Himpunan pasangan berurutan yang merupakan <b>korespondensi satu-satu</b> dari \\(A\\) ke \\(B\\) adalah ....",
    options: [
      "\\(\\{(1, p), (2, q), (3, p), (4, s)\\}\\)",
      "\\(\\{(1, r), (2, p), (3, s), (4, q)\\}\\)",
      "\\(\\{(1, p), (2, q), (3, r), (4, r)\\}\\)",
      "\\(\\{(1, q), (2, q), (3, s), (4, p)\\}\\)",
      "\\(\\{(1, p), (1, q), (3, r), (4, s)\\}\\)",
    ],
    answer: 1,
    explanation:
      "Korespondensi satu-satu (bijektif) mensyaratkan setiap anggota \\(A\\) dan setiap anggota \\(B\\) masing-masing muncul tepat satu kali. Pilihan \\(\\{(1, r), (2, p), (3, s), (4, q)\\}\\) memenuhi syarat tersebut.",
  },
  {
    // No. 5: Nilai dari sebuah fungsi jika diketahui persamaan fungsinya
    question:
      "Diketahui suatu fungsi \\(f(x) = 3x^2 - 4x + 5\\). Nilai dari \\(f(-2)\\) adalah ....",
    options: [
      "\\(9\\)",
      "\\(15\\)",
      "\\(21\\)",
      "\\(25\\)",
      "\\(29\\)",
    ],
    answer: 3,
    explanation:
      "Substitusikan \\(x = -2\\) ke persamaan fungsi: \\(f(-2) = 3(-2)^2 - 4(-2) + 5 = 3(4) + 8 + 5 = 12 + 8 + 5 = 25\\).",
  },
  {
    // No. 6: Penjumlahan dua buah fungsi
    question:
      "Diketahui \\(f(x) = 2x^2 - 3x + 4\\) dan \\(g(x) = x^2 + 5x - 7\\). Hasil dari \\((f + g)(x)\\) adalah ....",
    options: [
      "\\(3x^2 + 2x - 3\\)",
      "\\(3x^2 - 2x - 3\\)",
      "\\(3x^2 + 8x - 11\\)",
      "\\(x^2 + 2x + 3\\)",
      "\\(2x^2 + 2x - 3\\)",
    ],
    answer: 0,
    explanation:
      "\\((f + g)(x) = f(x) + g(x) = (2x^2 + x^2) + (-3x + 5x) + (4 - 7) = 3x^2 + 2x - 3\\).",
  },
  {
    // No. 7: Pengurangan dua buah fungsi
    question:
      "Diketahui \\(f(x) = 4x^2 + 2x - 6\\) dan \\(g(x) = x^2 - 5x + 3\\). Hasil dari \\((f - g)(x)\\) adalah ....",
    options: [
      "\\(3x^2 - 3x - 3\\)",
      "\\(3x^2 - 3x - 9\\)",
      "\\(3x^2 + 7x - 3\\)",
      "\\(3x^2 + 7x - 9\\)",
      "\\(5x^2 - 3x - 9\\)",
    ],
    answer: 3,
    explanation:
      "\\((f - g)(x) = (4x^2 + 2x - 6) - (x^2 - 5x + 3) = (4 - 1)x^2 + (2 - (-5))x + (-6 - 3) = 3x^2 + 7x - 9\\).",
  },
  {
    // No. 8: Fungsi komposisi dari dua buah fungsi
    question:
      "Diketahui fungsi \\(f(x) = 2x - 3\\) dan \\(g(x) = x^2 + 4x + 1\\). Rumus fungsi komposisi \\((f \\circ g)(x)\\) adalah ....",
    options: [
      "\\(2x^2 + 4x - 1\\)",
      "\\(2x^2 + 8x - 1\\)",
      "\\(2x^2 + 8x + 2\\)",
      "\\(4x^2 - 4x + 6\\)",
      "\\(x^2 + 6x - 2\\)",
    ],
    answer: 1,
    explanation:
      "\\((f \\circ g)(x) = f(g(x)) = 2(x^2 + 4x + 1) - 3 = 2x^2 + 8x + 2 - 3 = 2x^2 + 8x - 1\\).",
  },
  {
    // No. 9: Invers fungsi linear bentuk y = ax + b
    question:
      "Invers dari fungsi linear \\(f(x) = 4x - 12\\) adalah \\(f^{-1}(x) = \\dots\\)",
    options: [
      "\\(\\frac{x - 12}{4}\\)",
      "\\(\\frac{x + 12}{4}\\)",
      "\\(4x + 12\\)",
      "\\(\\frac{x + 4}{12}\\)",
      "\\(\\frac{12 - x}{4}\\)",
    ],
    answer: 1,
    explanation:
      "Misalkan \\(y = 4x - 12 \\Rightarrow 4x = y + 12 \\Rightarrow x = \\frac{y + 12}{4}\\). Jadi \\(f^{-1}(x) = \\frac{x + 12}{4}\\).",
  },
  {
    // No. 10: Invers fungsi rasional
    question:
      "Diketahui fungsi rasional \\(f(x) = \\frac{3x + 4}{2x - 5}\\) dengan \\(x \\neq \\frac{5}{2}\\). Invers dari fungsi \\(f(x)\\) adalah ....",
    options: [
      "\\(f^{-1}(x) = \\frac{5x + 4}{2x - 3},\\; x \\neq \\frac{3}{2}\\)",
      "\\(f^{-1}(x) = \\frac{5x - 4}{2x + 3},\\; x \\neq -\\frac{3}{2}\\)",
      "\\(f^{-1}(x) = \\frac{-5x + 4}{2x - 3},\\; x \\neq \\frac{3}{2}\\)",
      "\\(f^{-1}(x) = \\frac{3x - 5}{2x + 4},\\; x \\neq -2\\)",
      "\\(f^{-1}(x) = \\frac{2x - 5}{3x + 4},\\; x \\neq -\\frac{4}{3}\\)",
    ],
    answer: 0,
    explanation:
      "Untuk \\(f(x) = \\frac{ax + b}{cx + d}\\), berlaku \\(f^{-1}(x) = \\frac{-dx + b}{cx - a}\\). Substitusikan \\(a = 3, b = 4, c = 2, d = -5\\) diperoleh \\(f^{-1}(x) = \\frac{5x + 4}{2x - 3}\\) dengan \\(x \\neq \\frac{3}{2}\\).",
  },
  {
    // No. 11: Invers fungsi komposisi dari dua buah fungsi
    question:
      "Diketahui \\(f(x) = 2x + 5\\) dan \\(g(x) = 3x - 4\\). Rumus dari \\((f \\circ g)^{-1}(x)\\) adalah ....",
    options: [
      "\\(\\frac{x - 3}{6}\\)",
      "\\(\\frac{x + 3}{6}\\)",
      "\\(\\frac{x + 1}{6}\\)",
      "\\(\\frac{x - 13}{6}\\)",
      "\\(6x + 3\\)",
    ],
    answer: 1,
    explanation:
      "Cari komposisinya lebih dulu: \\((f \\circ g)(x) = f(3x - 4) = 2(3x - 4) + 5 = 6x - 3\\). Misalkan \\(y = 6x - 3 \\Rightarrow x = \\frac{y + 3}{6}\\), sehingga \\((f \\circ g)^{-1}(x) = \\frac{x + 3}{6}\\).",
  },
  {
    // No. 12: Definisi titik pusat lingkaran
    question:
      "Titik tetap yang berada tepat di tengah lingkaran dan memiliki jarak yang selalu sama ke seluruh titik pada keliling lingkaran disebut ....",
    options: [
      "Apotema",
      "Tali busur",
      "Titik pusat lingkaran",
      "Tembereng",
      "Juring lingkaran",
    ],
    answer: 2,
    explanation:
      "Titik pusat lingkaran adalah titik tetap di tengah lingkaran yang berjarak sama terhadap semua titik pada lingkaran.",
  },
  {
    // No. 13: Definisi jari-jari / diameter lingkaran
    question:
      "Ruas garis lurus yang menghubungkan dua titik pada keliling lingkaran dan <b>melalui titik pusat lingkaran</b> (panjangnya dua kali jari-jari) disebut ....",
    options: [
      "Jari-jari",
      "Diameter",
      "Apotema",
      "Busur",
      "Juring",
    ],
    answer: 1,
    explanation:
      "Diameter (garis tengah) adalah tali busur terpanjang yang melewati titik pusat lingkaran dengan hubungan \\(d = 2r\\).",
  },
  {
    // No. 14: Definisi busur lingkaran
    question:
      "Garis lengkung yang terletak pada keliling lingkaran dan menghubungkan dua titik sembarang pada lingkaran tersebut dinamakan ....",
    options: [
      "Tali busur",
      "Apotema",
      "Busur lingkaran",
      "Diameter",
      "Tembereng",
    ],
    answer: 2,
    explanation:
      "Busur lingkaran berupa garis lengkung bagian dari keliling lingkaran, sedangkan ruas garis lurus yang menghubungkan kedua ujungnya disebut tali busur.",
  },
  {
    // No. 15: Definisi tali busur lingkaran
    question:
      "Ruas garis lurus yang menghubungkan dua titik pada keliling lingkaran (baik melalui titik pusat maupun tidak melalui titik pusat) disebut ....",
    options: [
      "Jari-jari lingkaran",
      "Apotema lingkaran",
      "Busur lingkaran",
      "Tali busur lingkaran",
      "Juring lingkaran",
    ],
    answer: 3,
    explanation:
      "Tali busur adalah ruas garis lurus yang kedua titik ujungnya terletak pada keliling lingkaran.",
  },
  {
    // No. 16: Definisi juring / tembereng / apotema
    question:
      "Daerah di dalam lingkaran yang dibatasi oleh <b>dua buah jari-jari dan sebuah busur</b> yang diapit oleh kedua jari-jari tersebut dinamakan ....",
    options: [
      "Tembereng",
      "Juring lingkaran",
      "Apotema",
      "Tali busur",
      "Keliling lingkaran",
    ],
    answer: 1,
    explanation:
      "Juring dibatasi oleh 2 jari-jari dan 1 busur (seperti potongan pizza). Adapun daerah yang dibatasi 1 tali busur dan 1 busur disebut tembereng.",
  },
  {
    // No. 17: Sudut pusat jika diketahui sudut keliling
    question:
      "Pada sebuah lingkaran yang berpusat di titik \\(O\\), sudut keliling \\(\\angle ACB\\) dan sudut pusat \\(\\angle AOB\\) menghadap busur \\(AB\\) yang sama. Jika besar \\(\\angle ACB = 38^\\circ\\), maka besar sudut pusat \\(\\angle AOB\\) adalah ....",
    options: [
      "\\(19^\\circ\\)",
      "\\(38^\\circ\\)",
      "\\(52^\\circ\\)",
      "\\(76^\\circ\\)",
      "\\(142^\\circ\\)",
    ],
    answer: 3,
    explanation:
      "Sudut pusat besarnya dua kali sudut keliling yang menghadap busur sama: \\(\\angle AOB = 2 \\times \\angle ACB = 2 \\times 38^\\circ = 76^\\circ\\).",
  },
  {
    // No. 18: Sudut keliling jika diketahui sudut pusat
    question:
      "Titik \\(P, Q,\\) dan \\(R\\) terletak pada keliling lingkaran berpusat di \\(O\\). Jika besar sudut pusat \\(\\angle POQ = 128^\\circ\\), maka besar sudut keliling \\(\\angle PRQ\\) yang menghadap busur \\(PQ\\) adalah ....",
    options: [
      "\\(52^\\circ\\)",
      "\\(64^\\circ\\)",
      "\\(90^\\circ\\)",
      "\\(128^\\circ\\)",
      "\\(256^\\circ\\)",
    ],
    answer: 1,
    explanation:
      "\\(\\angle PRQ = \\frac{1}{2} \\times \\angle POQ = \\frac{1}{2} \\times 128^\\circ = 64^\\circ\\).",
  },
  {
    // No. 19: Sudut keliling jika diketahui sudut keliling lain menghadap busur sama
    question:
      "Pada sebuah lingkaran, sudut keliling \\(\\angle ABD\\) dan \\(\\angle ACD\\) sama-sama menghadap busur \\(AD\\). Jika diketahui besar \\(\\angle ABD = 47^\\circ\\), maka besar \\(\\angle ACD\\) adalah ....",
    options: [
      "\\(23,5^\\circ\\)",
      "\\(43^\\circ\\)",
      "\\(47^\\circ\\)",
      "\\(94^\\circ\\)",
      "\\(133^\\circ\\)",
    ],
    answer: 2,
    explanation:
      "Semua sudut keliling yang menghadap busur yang sama memiliki besar yang sama, sehingga \\(\\angle ACD = \\angle ABD = 47^\\circ\\).",
  },
  {
    // No. 20: Sudut keliling jika diketahui sudut keliling lain yang saling berhadapan
    question:
      "Segi empat \\(ABCD\\) merupakan segi empat tali busur di dalam sebuah lingkaran. Jika besar \\(\\angle ABC = 112^\\circ\\), maka besar sudut keliling di hadapannya yaitu \\(\\angle ADC\\) adalah ....",
    options: [
      "\\(56^\\circ\\)",
      "\\(68^\\circ\\)",
      "\\(78^\\circ\\)",
      "\\(90^\\circ\\)",
      "\\(112^\\circ\\)",
    ],
    answer: 1,
    explanation:
      "Dua sudut keliling yang saling berhadapan pada segi empat tali busur berjumlah \\(180^\\circ\\). Maka \\(\\angle ADC = 180^\\circ - 112^\\circ = 68^\\circ\\).",
  },
  {
    // No. 21: Sudut keliling yang menghadap diameter
    question:
      "Ruas garis \\(PQ\\) merupakan diameter lingkaran yang berpusat di \\(O\\), dan titik \\(R\\) terletak pada keliling lingkaran tersebut. Besar sudut keliling \\(\\angle PRQ\\) yang menghadap diameter \\(PQ\\) adalah ....",
    options: [
      "\\(30^\\circ\\)",
      "\\(45^\\circ\\)",
      "\\(60^\\circ\\)",
      "\\(90^\\circ\\)",
      "\\(180^\\circ\\)",
    ],
    answer: 3,
    explanation:
      "Diameter membentuk sudut pusat lurus \\(180^\\circ\\), sehingga setiap sudut keliling yang menghadap diameter besarnya \\(\\frac{1}{2} \\times 180^\\circ = 90^\\circ\\) (siku-siku).",
  },
  {
    // No. 22: Panjang busur melalui perbandingan sudut pusat
    question:
      "Pada sebuah lingkaran berpusat di \\(O\\), diketahui besar \\(\\angle AOB = 45^\\circ\\) dan \\(\\angle COD = 75^\\circ\\). Jika panjang busur \\(AB = 18\\text{ cm}\\), maka panjang busur \\(CD\\) adalah ....",
    options: [
      "\\(30\\text{ cm}\\)",
      "\\(32\\text{ cm}\\)",
      "\\(35\\text{ cm}\\)",
      "\\(40\\text{ cm}\\)",
      "\\(45\\text{ cm}\\)",
    ],
    answer: 0,
    explanation:
      "Gunakan perbandingan sudut pusat: \\(\\frac{\\text{Busur } CD}{\\text{Busur } AB} = \\frac{75^\\circ}{45^\\circ} = \\frac{5}{3}\\). Maka \\(\\text{Busur } CD = \\frac{5}{3} \\times 18 = 30\\text{ cm}\\).",
  },
  {
    // No. 23: Luas juring diketahui jari-jari dan sudut pusat
    question:
      "Sebuah lingkaran memiliki jari-jari \\(r = 14\\text{ cm}\\). Luas juring lingkaran tersebut jika sudut pusatnya \\(90^\\circ\\) (gunakan \\(\\pi = \\frac{22}{7}\\)) adalah ....",
    options: [
      "\\(77\\text{ cm}^2\\)",
      "\\(154\\text{ cm}^2\\)",
      "\\(231\\text{ cm}^2\\)",
      "\\(308\\text{ cm}^2\\)",
      "\\(616\\text{ cm}^2\\)",
    ],
    answer: 1,
    explanation:
      "\\(L_{\\text{juring}} = \\frac{90^\\circ}{360^\\circ} \\times \\frac{22}{7} \\times 14 \\times 14 = \\frac{1}{4} \\times 616 = 154\\text{ cm}^2\\).",
  },
  {
    // No. 24: Panjang busur diketahui jari-jari dan sudut pusat
    question:
      "Diketahui sebuah lingkaran berjari-jari \\(r = 21\\text{ cm}\\). Panjang busur di hadapan sudut pusat \\(120^\\circ\\) (gunakan \\(\\pi = \\frac{22}{7}\\)) adalah ....",
    options: [
      "\\(22\\text{ cm}\\)",
      "\\(33\\text{ cm}\\)",
      "\\(44\\text{ cm}\\)",
      "\\(66\\text{ cm}\\)",
      "\\(88\\text{ cm}\\)",
    ],
    answer: 2,
    explanation:
      "\\(P_{\\text{busur}} = \\frac{120^\\circ}{360^\\circ} \\times 2 \\times \\frac{22}{7} \\times 21 = \\frac{1}{3} \\times 132 = 44\\text{ cm}\\).",
  },
  {
    // No. 25: Luas juring melalui perbandingan sudut pusat
    question:
      "Pada sebuah lingkaran, diketahui sudut pusat \\(\\angle AOB = 60^\\circ\\) dan \\(\\angle COD = 100^\\circ\\). Jika luas juring \\(AOB = 48\\text{ cm}^2\\), maka luas juring \\(COD\\) adalah ....",
    options: [
      "\\(60\\text{ cm}^2\\)",
      "\\(64\\text{ cm}^2\\)",
      "\\(72\\text{ cm}^2\\)",
      "\\(75\\text{ cm}^2\\)",
      "\\(80\\text{ cm}^2\\)",
    ],
    answer: 4,
    explanation:
      "Perbandingan luas juring sebanding dengan sudut pusatnya: \\(L_{COD} = \\frac{100^\\circ}{60^\\circ} \\times 48 = \\frac{5}{3} \\times 48 = 80\\text{ cm}^2\\).",
  },
  {
    // No. 26: Menentukan unsur-unsur dari sebuah lingkaran
    question:
      "Diketahui lingkaran berpusat di titik \\(O\\). Titik \\(A, B,\\) dan \\(C\\) berada pada keliling lingkaran dengan ruas garis \\(AB\\) melalui titik \\(O\\), sedangkan titik \\(D\\) berada pada tali busur \\(AC\\) sedemikian hingga \\(OD \\perp AC\\). Pernyataan unsur lingkaran yang <b>tepat</b> adalah ....",
    options: [
      "\\(OA\\) adalah jari-jari, \\(AB\\) adalah diameter, dan \\(OD\\) adalah apotema",
      "\\(OD\\) adalah diameter dan \\(AC\\) adalah jari-jari",
      "\\(AB\\) adalah apotema dan \\(OA\\) adalah tembereng",
      "\\(AC\\) adalah apotema dan \\(OD\\) adalah tali busur",
      "\\(OB\\) adalah tali busur yang tidak melalui pusat",
    ],
    answer: 0,
    explanation:
      "\\(OA\\) menghubungkan pusat ke keliling (jari-jari), \\(AB\\) tali busur melalui pusat (diameter), dan \\(OD\\) garis tegak lurus dari pusat ke tali busur \\(AC\\) (apotema).",
  },
  {
    // No. 27: Sudut pusat jika diketahui tiga sudut keliling menghadap busur yang sama
    question:
      "Titik \\(C, D,\\) dan \\(E\\) terletak pada keliling lingkaran berpusat di \\(O\\) sedemikian rupa sehingga sudut keliling \\(\\angle ACB\\), \\(\\angle ADB\\), dan \\(\\angle AEB\\) ketiganya menghadap busur kecil \\(AB\\). Jika \\(\\angle ACB + \\angle ADB + \\angle AEB = 126^\\circ\\), maka besar sudut pusat \\(\\angle AOB\\) adalah ....",
    options: [
      "\\(42^\\circ\\)",
      "\\(84^\\circ\\)",
      "\\(108^\\circ\\)",
      "\\(126^\\circ\\)",
      "\\(252^\\circ\\)",
    ],
    answer: 1,
    explanation:
      "Karena ketiga sudut keliling menghadap busur \\(AB\\) yang sama, ketiganya sama besar: \\(3 \\times \\angle ACB = 126^\\circ \\Rightarrow \\angle ACB = 42^\\circ\\). Maka sudut pusat \\(\\angle AOB = 2 \\times 42^\\circ = 84^\\circ\\).",
  },
  {
    // No. 28: Permasalahan sehari-hari panjang busur & luas juring lingkaran
    question:
      "Sebuah taman kota dirancang berbentuk juring lingkaran dengan panjang jari-jari \\(14\\text{ m}\\) dan sudut pusat \\(90^\\circ\\). Di sekeliling seluruh tepi taman (dua sisi lurus jari-jari dan satu sisi lengkung busur) akan dipasang pagar pembatas. Panjang pagar pembatas seluruhnya dan luas taman tersebut berturut-turut adalah .... (\\(\\pi = \\frac{22}{7}\\))",
    options: [
      "\\(22\\text{ m}\\) dan \\(154\\text{ m}^2\\)",
      "\\(36\\text{ m}\\) dan \\(77\\text{ m}^2\\)",
      "\\(44\\text{ m}\\) dan \\(154\\text{ m}^2\\)",
      "\\(50\\text{ m}\\) dan \\(154\\text{ m}^2\\)",
      "\\(50\\text{ m}\\) dan \\(308\\text{ m}^2\\)",
    ],
    answer: 3,
    explanation:
      "Panjang lengkung busur \\(= \\frac{90^\\circ}{360^\\circ} \\times 2 \\times \\frac{22}{7} \\times 14 = 22\\text{ m}\\). Total keliling pagar \\(= 22 + 14 + 14 = 50\\text{ m}\\). Luas taman \\(= \\frac{90^\\circ}{360^\\circ} \\times \\frac{22}{7} \\times 14^2 = 154\\text{ m}^2\\).",
  },
  {
    // No. 29: Permasalahan sehari-hari terkait fungsi komposisi
    question:
      "Sebuah pabrik kertas mengolah bahan baku kayu sebanyak \\(x\\) ton melalui dua tahap mesin. Tahap pertama menghasilkan bahan setengah jadi (pulp) sebanyak \\(g(x) = 2x - 1\\) ton, lalu tahap kedua mengolah pulp menjadi kertas siap pakai sebanyak \\(f(y) = 5y + 3\\) ton. Jika tersedia \\(6\\) ton kayu, banyak kertas siap pakai yang dihasilkan adalah ....",
    options: [
      "\\(58\\text{ ton}\\)",
      "\\(60\\text{ ton}\\)",
      "\\(62\\text{ ton}\\)",
      "\\(63\\text{ ton}\\)",
      "\\(65\\text{ ton}\\)",
    ],
    answer: 0,
    explanation:
      "Tahap 1: \\(y = g(6) = 2(6) - 1 = 11\\) ton pulp. Tahap 2: \\(f(11) = 5(11) + 3 = 58\\) ton kertas (atau \\((f \\circ g)(x) = 10x - 2 \\Rightarrow 10(6) - 2 = 58\\)).",
  },
  {
    // No. 30: Permasalahan sehari-hari terkait fungsi invers
    question:
      "Tarif pengiriman paket menggunakan kurir instan untuk jarak \\(x\\) kilometer dirumuskan dengan fungsi \\(f(x) = 4.000x + 8.000\\) (dalam rupiah). Jika seorang pelanggan membayar biaya pengiriman sebesar Rp\\(60.000\\), maka jarak tempuh pengantaran paket tersebut adalah ....",
    options: [
      "\\(9\\text{ km}\\)",
      "\\(10\\text{ km}\\)",
      "\\(11\\text{ km}\\)",
      "\\(12\\text{ km}\\)",
      "\\(13\\text{ km}\\)",
    ],
    answer: 4,
    explanation:
      "Gunakan invers dari \\(y = 4.000x + 8.000 \\Rightarrow f^{-1}(y) = \\frac{y - 8.000}{4.000}\\). Untuk \\(y = 60.000\\), diperoleh \\(x = \\frac{60.000 - 8.000}{4.000} = \\frac{52.000}{4.000} = 13\\text{ km}\\).",
  },
];
