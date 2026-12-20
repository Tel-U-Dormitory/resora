# EISD Practicum — Spesifikasi Gerak & Animasi (`motion.md`)

> **Untuk UI, yang berlaku [design system kanonik](../../docs/design-system.md).** Rujukan "05 §…" di dokumen ini menunjuk versi arsip `arsip/2026-12-17/05-Visual-Design-Specification.md`.

Sumber: Observasi langsung `https://eisdpracticum.pages.dev` (`index-B2GsbYmC.css` & pengujian interaksi langsung, Light/Dark, 375×812 & 1280×800), `rencana-redesain-resora/02-Reference-Design-Analysis.md §11–12`, dan `05-Visual-Design-Specification.md §9–10`.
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
| **Halaman / seksi masuk (`section-settle`)** | Pindah rute / buka view | `opacity`, `transform: translateY(8px)→0` | `360 ms` | `cubic-bezier(.16, 1, .3, 1)` | `35 ms` stagger (maks. 5 anak) | `[terukur]` |
| **Baris / kartu masuk (`motion-rise`)** | Muat Beranda / daftar | `translateY(10px)→0` + `opacity` | `340 ms` | `cubic-bezier(.2, .8, .2, 1)` | `30 ms` stagger | `[terukur]` |
| **Flyout rail (`sun-drop-in`)** | Klik item rail beranak | `opacity`, `transform: translateX(-8px) scale(.97)→none` | `200 ms` | `cubic-bezier(.16, 1, .3, 1)` | `0 ms` | `[terukur]` |
| **Tekan tombol / tab (`active`)** | Pointer down / tap | `transform: scale(.96)` | `90 ms` | standar | `0 ms` | `[terukur]` |
| **Hover kontrol / kartu** | Pointer fine (`hover: hover`) | `background`, `border-color`, `transform` (`-1` s.d. `-2px`) | `160–200 ms` | standar | `0 ms` | `[terukur]` properti · `[dugaan]` durasi eksak |
| **Fokus input** | Focus pada field | `border-color`, `box-shadow`, `background` | `200 ms` | standar | `0 ms` | `[terukur]` |
| **Indikator segmented control** | Ketuk opsi segmen | `transform` (slide indikator) | `240 ms` | `cubic-bezier(.16, 1, .3, 1)` | `0 ms` | `[terukur]` |
| **Indikator bottom nav (`.glass-pill`)** | Ketuk tab bottom nav | `transform` (`data-glass-moving` / `traveling`) | `240–340 ms` | `cubic-bezier(.16, 1, .3, 1)` | `0 ms` | `[terukur]` durasi/easing · `[dugaan]` lintasan tepat pill |
| **Tombol Menu cepat — ikon putar** | Ketuk tombol bulat Menu cepat | grid: `rotate(-90deg)`, `scale(.5)`, `opacity: 1→0`; ikon `✕` kebalikannya | `400 ms` | `ease-out` (`cubic-bezier(.16,1,.3,1)`) | `0 ms` | `[terukur]` |
| **Menu cepat — tirai** | Buka Menu cepat | `opacity` (`--page` 74% + `blur(6px)`) | `250 ms` | `ease-out` | `0 ms` | `[terukur]` |
| **Menu cepat — item masuk** | Buka Menu cepat (`liquid-glass-popup`) | `transform` (dari pusat tombol, `scale(.4)→1`), `opacity` | `450 ms` (transform) · `200 ms` (opacity) | `cubic-bezier(.34, 1.4, .64, 1)` | `indeks × 40 ms` (`--glass-i`) | `[terukur]` |
| **Menu cepat — item keluar** | Tutup Menu cepat / ketuk tirai | `transform`, `opacity` | `260 ms` | `ease-out` | `0 ms` | `[terukur]` |
| **Sheet masuk (`sheet-left` / bottom)** | Buka panel nilai / Notifikasi / Akun / Atur menu | `translateX` / `translateY` + `opacity` | `340 ms` | `cubic-bezier(.2, .8, .2, 1)` | `0 ms` | `[terukur]` |
| **Sheet keluar (`sheet-right` / bottom)** | Tutup sheet | `translateX` / `translateY` + `opacity` | `260 ms` | `cubic-bezier(.4, 0, 1, 1)` | `0 ms` | `[terukur]` |
| **Toast (`toast-in`)** | Aksi selesai / error | `translateY` (dari bawah) + `opacity` | `200–240 ms` (auto-dismiss `2500–4500 ms`) | `ease-out` | `0 ms` | `[dari kode]` |
| **Centang selesai (`glass-draw`)** | Status selesai | `stroke-dashoffset` | `420 ms` | `ease-out` | `0 ms` | `[terukur]` |
| **Ganti label tombol (`glass-letter` / `glass-in`)** | Perubahan teks tombol | huruf muncul dari `blur(3px)` | `250–380 ms` (estimasi) | `ease-out` | `10 ms` per huruf (`--glass-letter-time`) | `[terukur]` blur/10ms · `[dugaan]` total durasi *(tidak dipakai di RESORA per 11 F-4)* |
| **Lensa kaca 2D (`glass-lens`)** | `pointermove` di atas elemen kaca | pembiasan/sorotan kanvas 2D | `140 ms` | `ease-out` | `0 ms` | `[dari kode]` |
| **Ganti tema (`theme-reveal`)** | Pilih Terang / Gelap / Sistem | View Transitions API `clip-path: circle(0 → 150vmax)` dari tombol (`--theme-x`, `--theme-y`) | `620 ms` | `cubic-bezier(.5, 0, .25, 1)` | `0 ms` | `[terukur]` |
| **Skeleton (`skeleton-sweep`)** | State memuat data | shimmer gradient sweep | `1400 ms` (loop) | `linear` | `0 ms` | `[dari kode]` nama · `[dugaan]` `1400 ms` dari 05 §9 |

---

## 3. Degradasi Aksesibilitas & Performa

- **`prefers-reduced-motion: reduce`**: semua gerak diganti fade `150 ms`; spinner berubah "bernapas" (pulse) alih-alih berputar; marquee berhenti; `glass-lens` mati; `theme-reveal` dilewati `[terukur]` / `[dari kode]`.
- **Mode ringan (`html.lite`, `localStorage eisd-lite`)**: pilihan `Otomatis / Nyala / Mati`; mematikan seluruh blur dan animasi sepenuhnya `[terukur]` / `[dari kode]`.

---

## 4. Gerak yang Tidak Bisa / Belum Diukur

- **Gestur seret (drag) lintas tab** dan **drag tutup bottom sheet** (ambang kecepatan & *rubber-band*): belum diuji di perangkat sentuh fisik.
- **Amplitudo sub-piksel `glass-lens` kanvas 2D**: sengaja tidak diport ke RESORA (CSS 3-tingkat kaca memberi fidelitas visual tanpa beban kanvas 2D; `11 F-4`).
