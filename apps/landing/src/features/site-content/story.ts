// Foto asli kawasan asrama. Taruh file di public/asrama/. Ubah teks di sini kapan saja.
export type Photo = { src: string; alt: string; focus: string; title: string; text: string };

// Urutan = urutan cerita saat di-scroll. Foto pertama juga dipakai di hero.
export const aerial: Photo[] = [
  {
    src: "/asrama/udara-1.jpg",
    alt: "Foto udara deretan gedung hunian merah putih Telkom University Dormitory di antara pepohonan dan lapangan",
    focus: "58% 45%",
    title: "Asrama dari udara",
    text: "Dari atas, kamu bisa melihat deretan gedung merah putih, lapangan, dan pepohonan di sekelilingnya.",
  },
  {
    src: "/asrama/udara-4.jpg",
    alt: "Foto udara gedung hunian dan jalan yang dinaungi pohon rindang",
    focus: "40% 50%",
    title: "Jalan di bawah pepohonan",
    text: "Di sela gedung, jalan dan area parkir berada di bawah naungan pohon-pohon besar.",
  },
  {
    src: "/asrama/udara-2.jpg",
    alt: "Foto udara deretan gedung hunian dengan menara kaca di kejauhan",
    focus: "62% 50%",
    title: "Dari satu blok ke blok lain",
    text: "Ikuti jalur di antara gedung-gedung hunian. Dari sudut ini, kelihatan bagaimana blok-bloknya terhubung.",
  },
  {
    src: "/asrama/udara-3.jpg",
    alt: "Foto udara kawasan asrama dengan menara kaca di tengah kabut tipis",
    focus: "52% 50%",
    title: "Menara di balik kabut",
    text: "Di balik atap-atap asrama, menara kaca masih terlihat meski kabut tipis menutupi kawasan.",
  },
];

export const closeUps: Photo[] = [
  { src: "/asrama/dekat-1.jpg", alt: "Jalur pejalan kaki berpaving di antara gedung hunian saat senja", focus: "50% 60%", title: "Jalur pejalan kaki", text: "" },
  { src: "/asrama/dekat-2.jpg", alt: "Pohon berbunga ungu di depan gedung hunian dengan tangga merah", focus: "50% 40%", title: "Pohon berbunga di depan hunian", text: "" },
  { src: "/asrama/dekat-3.jpg", alt: "Jalan sepanjang gedung hunian dengan langit biru dan menara di kejauhan", focus: "50% 58%", title: "Jalan di sepanjang gedung", text: "" },
  { src: "/asrama/dekat-4.jpg", alt: "Pemandangan senja dari lantai atas ke arah gedung hunian dan pepohonan", focus: "50% 40%", title: "Senja dari lantai atas", text: "" },
];
