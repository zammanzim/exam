// tools/asas1_data/questions_inggris.mjs
// 30 Soal Latihan ASAS I Bahasa Inggris (bahasainggris) — Kelas XI
// Berdasarkan Kisi-Kisi Pak Deni Herawan, S.Pd., Gr

const TEXT_SOCIAL_MEDIA =
  "Read the text carefully!\n" +
  "Social media plays an important role for vocational high school (SMK) students when used wisely. Today, digital platforms are more than entertainment tools; they help prepare students for professional careers.\n" +
  "First, social media allows SMK students to build digital portfolios and connect with industry practitioners. When students share coding projects, accounting reports, or automotive repairs online, recruiters can evaluate them directly. By following official company accounts and industry forums, students also gain insights into current job market trends.\n" +
  "Furthermore, social media provides a vast collection of free tutorials and learning communities that sharpen technical skills. Therefore, SMK students should utilize social media productively and ethically.";

const TEXT_FINANCE =
  "Read the text carefully!\n" +
  "Financial literacy is an essential life skill for SMK students before they enter the workforce. Many teenagers fall into impulsive spending because advertisements tempt them to buy trendy items they do not actually need.\n" +
  "First, understanding financial management teaches students how to separate needs from wants and allocate pocket money or internship stipends wisely. Recording daily expenses prevents unnecessary debt.\n" +
  "Moreover, early saving habits build an emergency fund and long-term financial security. Students who set aside at least twenty percent of their allowance are better prepared for unexpected school or career costs. Clearly, mastering financial literacy empowers SMK students to become independent adults.";

const TEXT_CAREER_BMW =
  "Read the text carefully!\n" +
  "Graduating from a vocational high school (SMK) offers three strategic career pathways known as the BMW concept: Working (Bekerja), Continuing Education (Melanjutkan), and Entrepreneurship (Wirausaha). Choosing the right path requires careful self-analysis.\n" +
  "Before making a final decision, students must evaluate their technical competencies, personal interests, and family financial conditions. Some graduates prefer entering industry immediately, while others choose university or starting small businesses; all of those require strong discipline and adaptability.\n" +
  "In addition, rapid developments in artificial intelligence (AI) and industrial automation mean that routine manual jobs are declining, whereas demand for creative and tech-literate workers continues to grow. Thus, SMK graduates must keep upgrading their skills regardless of the BMW path they choose.";

const TEXT_ISLAMIC_HEALTH =
  "Read the text carefully!\n" +
  "Islam views maintaining physical and mental health as a trust (amanah) from Allah that supports both worship and daily productivity. Living a healthy lifestyle is not merely a modern trend, but part of religious mindfulness.\n" +
  "First, Islam emphasizes consuming halal and thayyib food. While halal means lawful according to Islamic law, thayyib refers to food that is clean, nutritious, wholesome, and safe for the body. The Prophet also taught moderation at the dining table and discouraged overeating.\n" +
  "Second, daily worship practices naturally support personal hygiene and fitness. Performing wudhu five times a day keeps exposed body parts clean and refreshed, making cleanliness an integral part of a Muslim's daily routine.";

export const QUESTIONS_INGGRIS = [
  {
    question: `${TEXT_SOCIAL_MEDIA}\n\nWhat is the main social function (purpose) of the text above?`,
    options: [
      "To entertain readers with funny stories about SMK students on social media",
      "To persuade readers that wise use of social media brings career and learning benefits for SMK students",
      "To describe the technical history of smartphone applications in Indonesia",
      "To explain step-by-step instructions on creating a new social media account",
      "To warn schools to ban all digital devices during classroom activities",
    ],
    answer: 1,
    explanation:
      "Teks analytical exposition bertujuan meyakinkan pembaca (persuade) bahwa penggunaan media sosial secara bijak bermanfaat bagi karier dan pembelajaran siswa SMK.",
  },
  {
    question: `${TEXT_SOCIAL_MEDIA}\n\nWhat is the main idea of the second paragraph?`,
    options: [
      "Social media distracts SMK students from completing school assignments",
      "Recruiters no longer read formal resumes from vocational graduates",
      "Social media helps SMK students showcase digital portfolios and connect with industry trends",
      "Automotive and coding skills can only be learned inside school laboratories",
      "Entertainment content is the primary reason teenagers open social media",
    ],
    answer: 2,
    explanation:
      "Kalimat utama paragraf kedua menegaskan bahwa media sosial memungkinkan siswa SMK membangun portofolio digital, terhubung dengan praktisi industri, dan memantau tren kerja.",
  },
  {
    question: `${TEXT_SOCIAL_MEDIA}\n\nAccording to the text, how can SMK students gain insights into current job market trends?`,
    options: [
      "By playing competitive online games every weekend",
      "By following official company accounts and industry forums",
      "By deleting all professional networking applications",
      "By posting daily personal vlogs for classmates",
      "By paying expensive career consultants abroad",
    ],
    answer: 1,
    explanation:
      "Teks menyatakan secara tersurat: 'By following official company accounts and industry forums, students also gain insights into current job market trends.'",
  },
  {
    question: `${TEXT_SOCIAL_MEDIA}\n\n'... recruiters can evaluate them directly.' (Paragraph 2)\nThe underlined pronoun 'them' refers to ....`,
    options: [
      "industry forums and tutorials",
      "digital platforms and entertainment tools",
      "coding projects, accounting reports, or automotive repairs shared by students",
      "school teachers and principals",
      "free learning communities",
    ],
    answer: 2,
    explanation:
      "Kata ganti 'them' merujuk pada karya yang dibagikan siswa secara daring ('coding projects, accounting reports, or automotive repairs').",
  },
  {
    question: `${TEXT_SOCIAL_MEDIA}\n\n'Furthermore, social media provides a vast collection of free tutorials...' (Paragraph 3)\nThe word 'vast' in the sentence is closest in meaning to ....`,
    options: [
      "narrow",
      "extensive",
      "tiny",
      "rare",
      "temporary",
    ],
    answer: 1,
    explanation:
      "Kata 'vast' berarti sangat luas/besar/beragam, sehingga bersinonim dengan 'extensive' (atau huge/broad).",
  },
  {
    question: `${TEXT_FINANCE}\n\nWhat is the main topic of the text?`,
    options: [
      "How companies design online advertisements for teenagers",
      "The importance of financial literacy for SMK students",
      "Regulations for student internship programs in factories",
      "Modern banking technology in vocational schools",
      "Strategies to increase pocket money from parents",
    ],
    answer: 1,
    explanation:
      "Keseluruhan teks membahas pentingnya kecakapan literasi keuangan (the importance of financial literacy) bagi siswa SMK.",
  },
  {
    question: `${TEXT_FINANCE}\n\nWhich of the following statements is TRUE based on the text?`,
    options: [
      "Students are advised to spend their entire internship stipend on trendy items",
      "Recording daily expenses helps students avoid unnecessary debt",
      "Financial literacy is only needed after someone retires from work",
      "Advertisements help teenagers separate needs from wants objectively",
      "Emergency funds are useless for vocational school students",
    ],
    answer: 1,
    explanation:
      "Paragraf kedua menyebutkan secara eksplisit: 'Recording daily expenses prevents unnecessary debt.'",
  },
  {
    question: `${TEXT_FINANCE}\n\nWhat is the main idea of the third paragraph?`,
    options: [
      "Teenagers should borrow money whenever unexpected school costs arise",
      "Twenty percent of students dislike saving money in banks",
      "Early saving habits create emergency funds and long-term financial security",
      "School fees are the biggest financial burden for industry workers",
      "Independent adults never need to plan a monthly budget",
    ],
    answer: 2,
    explanation:
      "Ide pokok paragraf ketiga terdapat pada kalimat pembukanya: kebiasaan menabung sejak dini membentuk dana darurat dan keamanan finansial jangka panjang.",
  },
  {
    question: `${TEXT_FINANCE}\n\nWhat can we infer will likely happen if SMK students lack financial literacy?`,
    options: [
      "They will easily build large emergency funds before graduation",
      "They will be vulnerable to overspending, financial stress, and consumptive debt",
      "They will automatically receive higher salaries during internships",
      "They will ignore all social media advertisements effortlessly",
      "They will never need to pay for career preparation costs",
    ],
    answer: 1,
    explanation:
      "Dari uraian tentang belanja impulsif, utang tak perlu, dan ketiadaan dana darurat, dapat disimpulkan siswa yang minim literasi keuangan rentan boros dan terlilit utang konsumtif.",
  },
  {
    question: `${TEXT_FINANCE}\n\n'Many teenagers fall into impulsive spending...' (Paragraph 1)\nWhat is the antonym (opposite meaning) of the word 'impulsive'?`,
    options: [
      "reckless",
      "sudden",
      "deliberate",
      "careless",
      "emotional",
    ],
    answer: 2,
    explanation:
      "'Impulsive' berarti tanpa pikir panjang/spontan, sehingga lawan katanya (antonym) adalah 'deliberate' (terencana/penuh pertimbangan/careful).",
  },
  {
    question: `${TEXT_CAREER_BMW}\n\nWhat is the social function of the text above?`,
    options: [
      "To retell a personal experience of working in an automotive company",
      "To convince SMK students to analyze their career options carefully and keep upgrading skills",
      "To criticize graduates who choose entrepreneurship over university",
      "To promote a specific artificial intelligence software to schools",
      "To announce job vacancies for vocational school alumni",
    ],
    answer: 1,
    explanation:
      "Fungsi sosial teks eksposisi analitis ini adalah meyakinkan siswa SMK pentingnya menganalisis jalur karier BMW secara matang serta terus meningkatkan kompetensi.",
  },
  {
    question: `${TEXT_CAREER_BMW}\n\nBased on paragraph 2, what should students evaluate before choosing their post-graduation career path?`,
    options: [
      "Their technical competencies, personal interests, and family financial conditions",
      "Only the choices made by their closest classmates",
      "The popularity of university mascots on social media",
      "How to avoid discipline and workplace rules",
      "Ways to rely solely on routine manual tasks",
    ],
    answer: 0,
    explanation:
      "Paragraf kedua menyebutkan secara rinci: 'students must evaluate their technical competencies, personal interests, and family financial conditions.'",
  },
  {
    question: `${TEXT_CAREER_BMW}\n\nWhy does the author mention artificial intelligence (AI) and industrial automation in paragraph 3?`,
    options: [
      "To prove that vocational schools are no longer needed in the future",
      "To show why SMK graduates must adapt and continuously upgrade creative and technical skills",
      "To encourage students to stop learning computer skills",
      "To explain how robots are assembled in mechanical workshops",
      "To suggest that entrepreneurship requires zero technological knowledge",
    ],
    answer: 1,
    explanation:
      "Penulis menyebut AI dan otomatisasi untuk menekankan bahwa pekerjaan manual rutin berkurang sehingga lulusan SMK wajib terus meningkatkan skill teknologi dan kreativitas.",
  },
  {
    question: `${TEXT_CAREER_BMW}\n\n'... all of those require strong discipline and adaptability.' (Paragraph 2)\nThe word 'those' refers to ....`,
    options: [
      "family financial problems",
      "routine manual jobs",
      "the career choices of entering industry, attending university, or starting small businesses",
      "artificial intelligence programs",
      "vocational school teachers",
    ],
    answer: 2,
    explanation:
      "Kata tunjuk 'those' mengacu pada tiga pilihan karier yang disebutkan tepat sebelumnya: bekerja di industri, kuliah di universitas, atau membuka usaha kecil.",
  },
  {
    question: `${TEXT_CAREER_BMW}\n\n'... routine manual jobs are declining...' (Paragraph 3)\nWhat is the antonym of the word 'declining'?`,
    options: [
      "decreasing",
      "falling",
      "shrinking",
      "increasing",
      "fading",
    ],
    answer: 3,
    explanation:
      "'Declining' berarti menurun/berkurang, sehingga lawan katanya adalah 'increasing' (meningkat/bertambah).",
  },
  {
    question: `${TEXT_ISLAMIC_HEALTH}\n\nWhat is the main idea of the first paragraph?`,
    options: [
      "Healthy living is merely a temporary modern lifestyle trend",
      "Islam regards maintaining physical and mental health as a religious trust that supports worship and productivity",
      "Productivity at work is more important than spiritual mindfulness",
      "Mental health has no connection with daily physical habits",
      "Sports competitions are obligatory in every school",
    ],
    answer: 1,
    explanation:
      "Paragraf pertama menekankan pandangan Islam bahwa menjaga kesehatan fisik dan mental adalah amanah dari Allah yang menunjang ibadah dan produktivitas.",
  },
  {
    question: `${TEXT_ISLAMIC_HEALTH}\n\nAccording to the text, what does the concept of 'thayyib' food mean?`,
    options: [
      "Food that is imported and expensive",
      "Food that is cooked very quickly with artificial flavors",
      "Food that is clean, nutritious, wholesome, and safe for the body",
      "Food that is served only during religious festivals",
      "Food consumed in large quantities at night",
    ],
    answer: 2,
    explanation:
      "Dalam paragraf kedua dijelaskan: 'thayyib refers to food that is clean, nutritious, wholesome, and safe for the body.'",
  },
  {
    question: `${TEXT_ISLAMIC_HEALTH}\n\nHow does performing wudhu contribute to a healthy lifestyle based on paragraph 3?`,
    options: [
      "It replaces the need for nutritious food and sleep",
      "It keeps exposed body parts clean and refreshed five times a day",
      "It serves as heavy cardiovascular exercise",
      "It cures all chronic illnesses instantly without medicine",
      "It reduces daily water consumption",
    ],
    answer: 1,
    explanation:
      "Paragraf ketiga menyatakan: 'Performing wudhu five times a day keeps exposed body parts clean and refreshed.'",
  },
  {
    question: `${TEXT_ISLAMIC_HEALTH}\n\nWhat can we infer about the text's view on overeating?`,
    options: [
      "Overeating is recommended to gain extra energy for studying",
      "Overeating is discouraged because Islam teaches moderation to protect bodily health",
      "Overeating is acceptable as long as the food is halal",
      "Overeating only affects mental health, not physical health",
      "Overeating is necessary after performing daily prayers",
    ],
    answer: 1,
    explanation:
      "Teks menyebutkan Nabi mengajarkan kesederhanaan/moderasi saat makan dan melarang makan berlebihan (discouraged overeating) demi menjaga kesehatan tubuh.",
  },
  {
    question: `${TEXT_ISLAMIC_HEALTH}\n\n'... making cleanliness an integral part of a Muslim's daily routine.' (Paragraph 3)\nThe word 'integral' has a similar meaning to ....`,
    options: [
      "optional",
      "essential",
      "separate",
      "minor",
      "unnecessary",
    ],
    answer: 1,
    explanation:
      "'Integral' berarti tak terpisahkan / sangat penting, bersinonim dengan 'essential' (vital/fundamental).",
  },
  {
    question:
      "Vocabulary Matching:\n'A curated online collection of a student's best projects, certificates, and skills used to demonstrate competence to employers or clients.'\nWhich term best matches the definition above?",
    options: [
      "Delayed Gratification",
      "Digital Portfolio",
      "Impulsive Buying",
      "Echo Chamber",
      "Halal Certification",
    ],
    answer: 1,
    explanation:
      "Digital Portfolio adalah kumpulan karya dan bukti kompetensi digital yang ditunjukkan kepada perekrut atau klien.",
  },
  {
    question:
      "Vocabulary Matching:\n'The ability to resist an immediate temptation or short-term purchase in order to achieve a more valuable financial goal in the future.'\nThis definition refers to ....",
    options: [
      "Personal Branding",
      "BMW Concept",
      "Delayed Gratification",
      "Digital Footprint",
      "Automation System",
    ],
    answer: 2,
    explanation:
      "Delayed Gratification adalah kemampuan menunda kesenangan/keinginan belanja sesaat demi tujuan jangka panjang yang lebih bernilai.",
  },
  {
    question:
      "Which pair of cross-theme terms and definitions below is CORRECT?",
    options: [
      "Personal Branding — A machine system that replaces human factory workers",
      "BMW Concept — Three post-SMK pathways: Working (Bekerja), Continuing Study (Melanjutkan), and Entrepreneurship (Wirausaha)",
      "Halal and Thayyib — Spending monthly allowance without recording expenses",
      "Digital Portfolio — Borrowing money from informal online lenders",
      "Delayed Gratification — Buying discounted items immediately without thinking",
    ],
    answer: 1,
    explanation:
      "BMW Concept merupakan singkatan dari Bekerja, Melanjutkan pendidikan, dan Wirausaha sebagai tiga jalur lulusan SMK.",
  },
  {
    question:
      "Arrange the following jumbled words into a meaningful grammatical sentence using modal 'should'!\n[ sharing / verify / students / information / before / should / online / it / carefully ]",
    options: [
      "Students should verify information carefully before sharing it online.",
      "Students verify should carefully before it sharing information online.",
      "Before online sharing should students verify it carefully information.",
      "Information should students carefully verify sharing before it online.",
      "Carefully students before sharing online should it verify information.",
    ],
    answer: 0,
    explanation:
      "Susunan gramatikal yang tepat (S + should + V1 + O + Adverb + Prepositional Phrase): 'Students should verify information carefully before sharing it online.'",
  },
  {
    question:
      "Arrange these jumbled words into a correct sentence starting with a Gerund subject!\n[ future / helps / regularly / money / prepare / students / for / saving / needs ]",
    options: [
      "Regularly money saving helps prepare for students future needs.",
      "Saving money regularly helps students prepare for future needs.",
      "Students saving regularly helps money prepare for future needs.",
      "Prepare for future needs helps students saving money regularly.",
      "Helps students saving money regularly prepare future for needs.",
    ],
    answer: 1,
    explanation:
      "Frasa gerund 'Saving money regularly' berfungsi sebagai subjek tunggal diikuti kata kerja 'helps': 'Saving money regularly helps students prepare for future needs.'",
  },
  {
    question:
      "Arrange the following 7 words/phrases into a correct sentence with S–V–O–Modifier structure!\n[ applicants / carefully / companies / skilled / through / select / interviews ]",
    options: [
      "Skilled applicants companies select through interviews carefully.",
      "Through interviews carefully select companies skilled applicants.",
      "Companies select skilled applicants carefully through interviews.",
      "Companies through interviews skilled applicants select carefully.",
      "Select skilled applicants companies carefully through interviews.",
    ],
    answer: 2,
    explanation:
      "Pola S (Companies) + V (select) + O (skilled applicants) + Modifier (carefully through interviews).",
  },
  {
    question:
      "Arrange the following jumbled sentences into a coherent paragraph about managing an internship stipend!\n(1) Managing your monthly internship stipend wisely is simple if you follow clear steps.\n(2) After that, set aside at least twenty percent for savings and emergency needs.\n(3) First, list all essential expenses such as transport and school supplies.\n(4) Finally, use the remaining balance responsibly and track every transaction.\n(5) By following this routine, you will stay financially secure every month.",
    options: [
      "(1) – (2) – (3) – (4) – (5)",
      "(1) – (3) – (2) – (4) – (5)",
      "(3) – (1) – (4) – (2) – (5)",
      "(1) – (4) – (3) – (2) – (5)",
      "(2) – (3) – (1) – (5) – (4)",
    ],
    answer: 1,
    explanation:
      "Urutan koheren dimulai dari kalimat topik (1), diikuti penanda urutan First (3), After that (2), Finally (4), dan kalimat penutup (5).",
  },
  {
    question:
      "Arrange these sentences into logical steps for preparing a job interview!\n(1) Preparing thoroughly before a job interview increases a graduate's chance of success.\n(2) Begin by researching the company's profile, values, and job requirements.\n(3) Next, prepare neat professional attire and print copies of your portfolio.\n(4) Then, practice answering common interview questions clearly and politely.\n(5) Lastly, arrive fifteen minutes early to stay calm and show professionalism.",
    options: [
      "(2) – (1) – (3) – (5) – (4)",
      "(1) – (2) – (3) – (4) – (5)",
      "(1) – (3) – (2) – (5) – (4)",
      "(4) – (2) – (3) – (1) – (5)",
      "(1) – (5) – (4) – (3) – (2)",
    ],
    answer: 1,
    explanation:
      "Kalimat (1) adalah kalimat utama, dilanjutkan urutan kronologis persiapan: riset perusahaan (2), siapkan pakaian & portofolio (3), latihan menjawab (4), dan datang lebih awal saat hari-H (5).",
  },
  {
    question:
      "Arrange the jumbled sentences below into a systematic paragraph about the 24-hour rule to avoid impulsive buying!\n(1) Next, wait for a full 24 hours before clicking the checkout button.\n(2) The 24-hour rule is an effective method to prevent impulsive online shopping.\n(3) During that waiting period, ask yourself whether you truly need the item or just want it.\n(4) When you see an attractive discount online, place the item in your cart without paying immediately.\n(5) In most cases, the urge fades the next day and your savings remain safe.",
    options: [
      "(2) – (4) – (1) – (3) – (5)",
      "(2) – (1) – (4) – (3) – (5)",
      "(4) – (2) – (3) – (1) – (5)",
      "(2) – (3) – (4) – (5) – (1)",
      "(1) – (2) – (4) – (3) – (5)",
    ],
    answer: 0,
    explanation:
      "Urutan logis: perkenalan aturan 24 jam (2) → masukkan keranjang dulu tanpa bayar (4) → tunggu 24 jam (1) → evaluasi butuh atau sekadar ingin (3) → simpulan manfaat (5).",
  },
  {
    question:
      "Read the short integrated passage!\n'Successful SMK students maintain a balanced lifestyle across three areas. Digitally, they verify online information and build positive personal branding. Financially, they practice delayed gratification by prioritizing savings over impulsive trends. Physically and spiritually, they consume halal-thayyib meals in moderation and maintain daily cleanliness.'\n\nEvaluate the following statements based on the passage — which statement is TRUE?",
    options: [
      "Balanced SMK students prioritize viral trends over saving money.",
      "Consuming halal-thayyib food in moderation supports physical and spiritual well-being.",
      "Personal branding requires sharing unverified rumors to gain followers.",
      "Delayed gratification means spending all pocket money immediately.",
      "Digital literacy has no relationship with career readiness.",
    ],
    answer: 1,
    explanation:
      "Berdasarkan teks terpadu, pernyataan yang benar (True) adalah mengonsumsi makanan halal-thayyib secara tidak berlebihan menunjang kesehatan fisik dan spiritual.",
  },
];
