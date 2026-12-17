# EISD Practicum — Spesifikasi Gerak & Animasi (`motion.md`)

Sumber: `rencana-redesain-resora/02-Reference-Design-Analysis.md §11–12, §14.2–14.3` dan `05-Visual-Design-Specification.md §9–10`.
Penanda wajib tiap nilai: **`[terukur]`** = diamati/dibaca dari CSS komputasi (`[O]`), **`[dari kode]`** = dibaca dari stylesheet/bundle REA (`[C]`), **`[dugaan]`** = inferensi / belum direkam langsung (`[I]`).

---

## 1. Kurva Easing & Skala Durasi Dasar

| Token / Nama | Nilai | Fungsi | Tanda |
|---|---|---|---|
| `--ease` (utama) | `cubic-bezier(.16, 1, .3, 1)` | Cepat keluar, mendarat lembut (page, segmented, nav, exit) | `[terukur]` |
| Easing standar | `cubic-bezier(.2, .8, .2, 1)` | Kontrol umum, sheet masuk | `[terukur]` |
| Easing pegas (spring) | `cubic-bezier(.34, 1.4, .64, 1)` dan `cubic-bezier(.2, .9, .3, 1.14)` | Item Menu cepat muncul bertahap | `[terukur]` |
| Easing keluar cepat | `cubic-bezier(.4, 0, 1, 1)` | Sheet menutup | `[dari kode]` |
| Durasi mikro | `120–200 ms` | Active/pressed, hover, input fokus | `[terukur]` |
| Durasi kontrol | `180–240 ms` | Segmented, toast | `[terukur]` |
| Durasi sheet / halaman | `260–380 ms` | `page-in`, sheet samping/bawah, nav pill | `[terukur]` |
| Durasi masuk kartu | `450–500 ms` | `rise-in` kartu Beranda | `[terukur]` |

---

## 2. Inventaris Tiap Animasi (Pemicu → Properti, Durasi, Easing, Delay)

| Animasi | Pemicu | Properti | Durasi | Easing | Delay | Tanda |
|---|---|---|---|---|---|---|
| **Halaman masuk (`page-in`)** | Pindah rute / buka view | `opacity`, `transform` | `380 ms` | `cubic-bezier(.16, 1, .3, 1)` | `0 ms` | `[terukur]` durasi · `[dugaan]` easing/properti |
| **Kartu Beranda masuk (`rise-in`)** | Muat Beranda (`#home`) | `translateY` + `opacity` | `500 ms` (`450–500 ms`) | `cubic-bezier(.16, 1, .3, 1)` | `--i × 40 ms` (bertahap) | `[terukur]` durasi/stagger · `[dugaan]` jarak `translateY` |
| **Tekan tombol / kartu (`active`)** | Pointer down / tap | `transform: scale(.97–.98)` | `120–180 ms` | standar | `0 ms` | `[terukur]` |
| **Hover kontrol / kartu** | Pointer fine (`hover: hover`) | `background`, `border-color`, `transform` (`-1` s.d. `-2px`) | `160–200 ms` | standar | `0 ms` | `[terukur]` properti · `[dugaan]` durasi eksak |
| **Fokus input** | Focus pada field | `border-color`, `box-shadow`, `background` | `200 ms` | standar | `0 ms` | `[terukur]` |
| **Indikator segmented control** | Ketuk opsi segmen | `transform` (slide indikator) | `240 ms` | `cubic-bezier(.16, 1, .3, 1)` | `0 ms` | `[terukur]` |
| **Indikator bottom nav (`.glass-pill`)** | Ketuk tab bottom nav | `transform` (`data-glass-moving` / `traveling`) | `240–340 ms` | `cubic-bezier(.16, 1, .3, 1)` | `0 ms` | `[terukur]` durasi/easing · `[dugaan]` lintasan tepat pill |
| **Tombol Menu cepat — ikon putar** | Ketuk tombol bulat Menu cepat | grid: `rotate(-90deg)`, `scale(.5)`, `opacity: 1→0`; ikon `✕` kebalikannya | `400 ms` | `ease-out` (`cubic-bezier(.16,1,.3,1)`) | `0 ms` | `[terukur]` |
| **Menu cepat — tirai** | Buka Menu cepat | `opacity` (`--page` 74% + `blur(6px)`) | `250 ms` | `ease-out` | `0 ms` | `[terukur]` |
| **Menu cepat — item masuk** | Buka Menu cepat (`liquid-glass-popup`) | `transform` (dari pusat tombol, `scale(.4)→1`), `opacity` | `450 ms` (transform) · `200 ms` (opacity) | `cubic-bezier(.34, 1.4, .64, 1)` | `indeks × 40 ms` (`--glass-i`) | `[terukur]` |
| **Menu cepat — item keluar** | Tutup Menu cepat / ketuk tirai | `transform`, `opacity` | `260 ms` | `ease-out` | `0 ms` | `[terukur]` |
| **Sheet masuk (`sheet-left` / bottom)** | Buka panel nilai / Notifikasi / Akun / Atur menu | `translateX` / `translateY` + `opacity` | `280–340 ms` | `cubic-bezier(.16, 1, .3, 1)` | `0 ms` | `[dari kode]` |
| **Sheet keluar** | Tutup sheet | `translateX` / `translateY` + `opacity` | `260 ms` | `cubic-bezier(.4, 0, 1, 1)` | `0 ms` | `[dari kode]` |
| **Toast (`toast-in`)** | Aksi selesai / error | `translateY` (dari bawah) + `opacity` | `200–240 ms` (auto-dismiss `2500–4500 ms`) | `ease-out` | `0 ms` | `[dari kode]` |
| **Centang selesai (`glass-draw`)** | Status selesai | `stroke-dashoffset` | `420 ms` | `ease-out` | `0 ms` | `[terukur]` |
| **Ganti label tombol (`glass-letter` / `glass-in`)** | Perubahan teks tombol | huruf muncul dari `blur(3px)` | `250–380 ms` (estimasi) | `ease-out` | `10 ms` per huruf (`--glass-letter-time`) | `[terukur]` blur/10ms · `[dugaan]` total durasi *(tidak dipakai di RESORA per 11 F-4)* |
| **Lensa kaca 2D (`glass-lens`)** | `pointermove` di atas elemen kaca | pembiasan/sorotan kanvas 2D | `140 ms` | `ease-out` | `0 ms` | `[dari kode]` |
| **Ganti tema (`theme-reveal`)** | Pilih Terang / Gelap / Sistem | View Transitions API lingkaran dari tombol (`--theme-x`, `--theme-y`) | `~500 ms` | `ease-out` | `0 ms` | `[dari kode]` mekanisme · `[dugaan]` durasi `500 ms` |
| **Skeleton (`skeleton-sweep`)** | State memuat data | shimmer gradient sweep | `1400 ms` (loop) | `linear` | `0 ms` | `[dari kode]` nama · `[dugaan]` `1400 ms` dari 05 §9 |

---

## 3. Degradasi Aksesibilitas & Performa

- **`prefers-reduced-motion: reduce`**: semua gerak diganti fade `150 ms`; spinner berubah "bernapas" (pulse) alih-alih berputar; marquee berhenti; `glass-lens` mati; `theme-reveal` dilewati `[terukur]` / `[dari kode]`.
- **Mode ringan (`html.lite`, `localStorage eisd-lite`)**: pilihan `Otomatis / Nyala / Mati`; mematikan seluruh blur dan animasi sepenuhnya `[terukur]` / `[dari kode]`.

---

## 4. Gerak yang Tidak Bisa / Belum Diukur

- **Gerak persis pill bottom nav meluncur** (`data-glass-moving` / `data-glass-traveling`): tidak direkam frame-by-frame (apakah ada *stretch* horizontal atau murni `translateX`, dan kurva pegas tepatnya) (`05 §10.2, §10.8`).
- **Goyangan halus popup kaca** (`--glass-sway-*` dan `data-glass-morphing` / `data-glass-arriving` pada `liquid-glass-popup`): nama properti terbaca di bundle REA, tetapi amplitudo dan kurva waktunya belum diukur langsung di DOM.
- **Gestur seret (drag) lintas tab** dan **drag tutup bottom sheet** (ambang kecepatan & *rubber-band*): belum diuji di perangkat sentuh sungguhan (`05 §10.8`).
- **Durasi tepat `theme-reveal` & `skeleton-sweep`** di CSS komputasi EISD (belum dicek langsung di DevTools Animations panel).
