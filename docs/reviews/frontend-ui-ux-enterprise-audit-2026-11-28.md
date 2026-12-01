# Audit & Peningkatan UI/UX Frontend RESORA (Enterprise Console Polish)

Tanggal: 28 November 2026  
Branch: `fix/uidesign`  
Rujukan normatif: [`docs/design-system.md`](../design-system.md) (v1.1), [`docs/design/interaction-spec.md`](../design/interaction-spec.md), [`docs/design/component-catalog.md`](../design/component-catalog.md), [`docs/design/verification.md`](../design/verification.md)

## Ringkasan Temuan Audit Awal

1. **Over-sized controls pada desktop (`min-height: 44px`/`48px` di semua viewport):**  
   `apps/web/src/index.css`, `apps/web/src/styles/workspace-foundation.css`, serta feature stylesheet (`workspace-events.css`, `workspace-committee.css`, `workspace-administration.css`, `workspace-personal.css`) dan kelas inline `min-h-11` / `min-h-10` memaksa tombol, input, dan select tetap setinggi 44–48px pada desktop pointer-halus (`min-width: 1024px` + `pointer: fine`), sehingga kepadatan layar admin terasa seperti UI mobile yang diperbesar.
2. **Aksi baris & toolbar berbentuk tombol teks berkotak berlebihan:**  
   Daftar kepanitiaan, pengumuman, kegiatan, akun SR/DT, periode, rekap kehadiran, evaluasi/penilaian, dan pelanggaran menampilkan banyak `<Button variant="outline">` berkotak untuk aksi berulang (detail, edit, hapus/arsip, refresh, reset filter, pagination `"Sebelumnya"`/`"Berikutnya"`, setujui/tolak). Hal ini menciptakan visual clutter dibanding standar enterprise console (`IconAction` 32px/36px dengan `Tooltip` dan `DropdownMenu`).
3. **Kontainer desktop terlalu sempit (`max-width: 64rem` pada committee) & pembungkus halaman tidak seragam:**  
   Beberapa workspace (seperti modul penilaian dan pelanggaran) tidak konsisten mengikuti `.resora-page` (`1440px` max-width) dan gaya pagination/filter bar.
4. **Hardcoded hex & warna statis non-semantik di dark mode:**  
   `workspace-dashboard.css`, `workspace-shell.css` (ikon tile Apps), `empty-state.tsx` (ilustrasi SVG), `own-history.tsx`, dan `violations/workspace.tsx` menggunakan warna hex/Tailwind tetap (`#3730a3`, `#ebe9fe`, `amber-600`, `emerald-600`, dst.) alih-alih token semantik `--surface`, `--border`, `--success-tint`/`text-success`, `--warning-tint`/`text-warning`, `--danger-tint`/`text-danger`, `--info-tint`.
5. **Primitif `@resora/ui` bernuansa kotak (`rounded-none`) dan tab aktif mencolok:**  
   `Button`, `DropdownMenu`, `Tooltip`, dan `TabsTrigger` sebelumnya menggunakan `rounded-none` atau isian coral penuh untuk tab aktif alih-alih radius modern (`rounded-lg`/`rounded-xl`) dan active pill netral (`bg-surface ring-1 ring-border`).
6. **Aturan CSS global yang rapuh:**  
   `overflow-wrap: anywhere` pada semua elemen memicu pemotongan kata di tengah huruf, dan `.flex:not(.flex-col) { flex-wrap: wrap }` berisiko merusak toolbar horizontal.

## Perubahan yang Diimplementasikan

- **Primitives & Foundation UI:**
  - [`packages/ui/src/components/button.tsx`](../../packages/ui/src/components/button.tsx), [`tooltip.tsx`](../../packages/ui/src/components/tooltip.tsx), [`dropdown-menu.tsx`](../../packages/ui/src/components/dropdown-menu.tsx), [`input.tsx`](../../packages/ui/src/components/input.tsx), [`select.tsx`](../../packages/ui/src/components/select.tsx), [`tabs.tsx`](../../packages/ui/src/components/tabs.tsx): radius enterprise (`rounded-lg`/`rounded-xl`), kontrol desktop `36px` (`lg:h-9 lg:min-h-9`) dengan fallback mobile `44px`, dan tab pill netral.
  - [`apps/web/src/components/ui/button.tsx`](../../apps/web/src/components/ui/button.tsx): ukuran `sm` (`h-8`), `md` (`h-9`), `lg` (`h-11`), `icon` (`size-9`), dan `icon-sm` (`size-8`).
  - [`apps/web/src/components/ui/icon-action.tsx`](../../apps/web/src/components/ui/icon-action.tsx): primitif baru `IconAction` dengan `Tooltip` wajib, `aria-label`, dukungan `disabledReason` via `aria-disabled="true"`, tone semantik (`default`, `danger`, `success`, `primary`), serta dukungan `href` dan komponen ikon Lucide.
- **Tokens & Workspace Stylesheets (hanya ter-scope pada `.resora-workspace`):**
  - [`apps/web/src/index.css`](../../apps/web/src/index.css), [`workspace-foundation.css`](../../apps/web/src/styles/workspace-foundation.css), [`workspace-shell.css`](../../apps/web/src/styles/workspace-shell.css), [`workspace-dashboard.css`](../../apps/web/src/styles/workspace-dashboard.css), [`workspace-events.css`](../../apps/web/src/styles/workspace-events.css), [`workspace-committee.css`](../../apps/web/src/styles/workspace-committee.css), [`workspace-administration.css`](../../apps/web/src/styles/workspace-administration.css), [`workspace-personal.css`](../../apps/web/src/styles/workspace-personal.css), [`workspace-inbox.css`](../../apps/web/src/styles/workspace-inbox.css): memindahkan aturan touch-target `44px`/`48px` ke `@media (max-width: 1023px), (pointer: coarse)`, menerapkan tinggi `36px` pada desktop `pointer: fine`, menghapus hardcoded hex di tile/dashboard/SVG [`empty-state.tsx`](../../apps/web/src/components/empty-state.tsx), memulihkan `.resora-page` (`1440px`), dan mengganti `overflow-wrap: anywhere` menjadi `break-word`.
- **Shell & Modul Fitur:**
  - **Shell & Dashboard:** [`app-shell.tsx`](../../apps/web/src/components/app-shell.tsx), [`app-sidebar.tsx`](../../apps/web/src/components/app-sidebar.tsx), [`app-navigation.tsx`](../../apps/web/src/components/app-navigation.tsx), [`mode-toggle.tsx`](../../apps/web/src/components/mode-toggle.tsx), [`dashboard-header.tsx`](../../apps/web/src/components/dashboard-header.tsx), [`dashboard-metrics.tsx`](../../apps/web/src/features/dashboard/dashboard-metrics.tsx).
  - **DT & Identity (Accounts / Periods / Profile):** [`dt-manager-workspace.tsx`](../../apps/web/src/features/dt/dt-manager-workspace.tsx), [`dt-portal-workspace.tsx`](../../apps/web/src/features/dt/dt-portal-workspace.tsx), [`account-list.tsx`](../../apps/web/src/features/identity/accounts/account-list.tsx), [`account-dt-panel.tsx`](../../apps/web/src/features/identity/accounts/account-dt-panel.tsx), [`account-actions.tsx`](../../apps/web/src/features/identity/accounts/account-actions.tsx), [`account-password-reset.tsx`](../../apps/web/src/features/identity/accounts/account-password-reset.tsx), [`account-modal.tsx`](../../apps/web/src/features/identity/accounts/account-modal.tsx), [`database-backup.tsx`](../../apps/web/src/features/identity/accounts/database-backup.tsx), [`period-workspace.tsx`](../../apps/web/src/features/identity/periods/period-workspace.tsx), [`account-period-manager.tsx`](../../apps/web/src/features/identity/periods/account-period-manager.tsx), [`sr-profile.tsx`](../../apps/web/src/features/identity/profile/sr-profile.tsx).
  - **Events, Attendance, Committees, Broadcast, Penilaian, Violations:** [`event-list.tsx`](../../apps/web/src/features/events/event-list.tsx), [`invitations-panel.tsx`](../../apps/web/src/features/events/detail/invitations-panel.tsx), [`event-recap.tsx`](../../apps/web/src/features/attendance/event-recap.tsx), [`points-recap.tsx`](../../apps/web/src/features/attendance/points-recap.tsx), [`own-history.tsx`](../../apps/web/src/features/attendance/own-history.tsx), [`committee-list.tsx`](../../apps/web/src/features/committee/committee-list.tsx), [`committee-detail.tsx`](../../apps/web/src/features/committee/committee-detail.tsx), [`broadcast-feed.tsx`](../../apps/web/src/features/broadcast/broadcast-feed.tsx), [`workspace.tsx`](../../apps/web/src/features/penilaian/workspace.tsx), [`penilaian-analytics-panel.tsx`](../../apps/web/src/features/penilaian/penilaian-analytics-panel.tsx), [`penilaian-points-panel.tsx`](../../apps/web/src/features/penilaian/penilaian-points-panel.tsx), [`penilaian-recap-panel.tsx`](../../apps/web/src/features/penilaian/penilaian-recap-panel.tsx), [`penilaian-target-list.tsx`](../../apps/web/src/features/penilaian/penilaian-target-list.tsx), [`penilaian-admin-panel.tsx`](../../apps/web/src/features/penilaian/penilaian-admin-panel.tsx), [`violations/workspace.tsx`](../../apps/web/src/features/violations/workspace.tsx).
- **Test Doubles:** Menyelaraskan mock dan helper pada [`account-list.test.ts`](../../apps/web/src/features/identity/accounts/account-list.test.ts), [`broadcast-ui.test.ts`](../../apps/web/src/features/broadcast/broadcast-ui.test.ts), [`committee-ui.test.ts`](../../apps/web/src/features/committee/committee-ui.test.ts), dan [`points-ui.test.ts`](../../apps/web/src/features/attendance/points-ui.test.ts) terhadap penggunaan `IconAction` dan `EmptyState`.

## Bukti Verifikasi (`docs/design/verification.md`)

```text
Design system version: Design System 1.1 (docs/design-system.md)
Layar/komponen dan state:
  - Route publik (/ dan /login): dijaga tidak berubah (verified zero diff).
  - Workspace terautentikasi (.resora-workspace): shell, navigation, dashboard metrics, accounts SR/DT, periods, profile, events, attendance recap/points/history, committees, broadcasts, penilaian, violations.
Keputusan PM/pengecualian:
  - Standing PM authorization (2026-11-26) untuk uji browser lokal UI.
  - Uji unit frontend mengecualikan 2 file dashboard-preview-* (3 kegagalan baseline pre-existing dari feat/modul-manajemen-dt yang berada di luar cakupan perubahan ini).
CLI (command + hasil):
  - `bun run check:architecture` -> PASS (Architecture checks passed, 0 exceptions)
  - `(cd apps/web && bun run check-types) && (cd packages/ui && bunx tsc --noEmit)` -> PASS (exit 0, 0 errors)
  - `bunx biome check <54 modified/added files>` -> PASS (Checked 54 files, 0 errors)
  - `bun --no-env-file test <26 web/ui test files excl. dashboard-preview-*>` -> PASS (214 pass, 0 fail, 3427 expect() calls)
  - `(cd apps/web && bun run build)` -> PASS (Next.js 16.4.6 Turbopack compiled & generated 24/24 pages)
Browser lokal (versi/viewport/fixture/alur + hasil):
  - Route `/` dan `/login` di `http://localhost:3001` pada 1440x900 (desktop), 768x1024 (tablet), 390x844 (mobile) dalam mode Light & Dark via subagent browser -> PASS (HTTP 200, 0 console/hydration errors, zero horizontal scroll/overflow; tidak ada regresi dari perubahan `.resora-workspace`).
  - Layar pasca-login belum diinspeksi langsung di browser karena kredensial lokal terautentikasi tidak disediakan dan agent dilarang melewati gerbang otentikasi atau menyuntikkan seed DB secara sepihak.
Aksesibilitas (otomatis/manual + temuan):
  - Inspeksi kode & test workflow: setiap `IconAction` memiliki `aria-label` deskriptif dan `Tooltip`; aksi nonaktif yang memerlukan alasan tetap dapat diperiksa via `aria-disabled="true"`; target sentuh >= 44px dijaga untuk mobile/coarse-pointer; fokus ring dan kontras berbasis token semantik light/dark diterapkan. Belum diaudit dengan screen reader atau axe/browser pasca-login.
Perangkat nyata (atau belum diverifikasi):
  - Belum diverifikasi di perangkat mobile/desktop fisik maupun layar pasca-login di browser.
Dependency/library/arsitektur berubah:
  - Tidak ada perubahan package.json, dependency, skema DB, migrasi, atau kontrak API.
TBD/blocker dan dampaknya:
  - Inspeksi visual browser pada route pasca-login terblokir tidak adanya sesi/kredensial uji lokal; perlu dilakukan saat UAT lokal dengan akun uji yang disiapkan PM.
UAT PM: pending, 2026-11-28 (branch fix/uidesign)
```

## Putaran 2 — Perbaikan Mobile & Visual Enterprise dari Screenshot UAT (28 November 2026)

Perubahan lanjutan berdasarkan audit 10 tangkapan layar mobile/UAT:

1. **Dashboard `Pengumuman SR` ([`broadcast-feed.tsx`](../../apps/web/src/features/broadcast/broadcast-feed.tsx), [`workspace-dashboard.css`](../../apps/web/src/styles/workspace-dashboard.css)):**
   - Menghapus `min-height: 44px; overflow-wrap: anywhere` paksa dari `.resora-dashboard-broadcasts button` yang membuat tombol `"Baca Selengkapnya"` melar tidak rapi.
   - Menyelaraskan header `Pengumuman SR` dengan tombol aksi kompak tinggi seragam (`h-8`), menaruh ikon kategori di kiri-atas sejajar judul & metadata pengirim/waktu terbit, serta merapikan footer kartu dengan info berlaku hingga di kiri dan `"Baca Selengkapnya"` + aksi ikon di kanan.
2. **Dashboard `Statistik Penilaian Pribadi`, KPI & Detail View ([`live-dashboard-metrics.tsx`](../../apps/web/src/features/dashboard/live-dashboard-metrics.tsx), [`dashboard-metric-card.tsx`](../../apps/web/src/features/dashboard/dashboard-metric-card.tsx), [`dashboard-metrics.tsx`](../../apps/web/src/features/dashboard/dashboard-metrics.tsx)):**
   - Mengganti tombol lebar `"Unduh Rekap (CSV)"` dengan `<IconAction icon={Download} />` agar judul `"Statistik Penilaian Pribadi"` tetap ringkas satu baris di mobile 390px.
   - Mengganti 8 progress bar merah homogen yang skalanya tidak sebanding menjadi grid metrik kompak 2×4 (desktop 4 kolom) bernilai tabular.
   - Memadatkan kartu status `"Segera hadir"` (`Pelanggaran` & `Kebersihan Kamar`) dengan pill di baris atas.
   - Menghapus sisa hex warna pada grafik/legenda detail metrik, menjaga `whitespace-nowrap` label persentase, dan mengubah kartu legenda menjadi pill 1 baris di mobile (`grid-cols-1 sm:grid-cols-2`).
3. **Profil `/profile` & Clearance Dock Mobile ([`sr-profile.tsx`](../../apps/web/src/features/identity/profile/sr-profile.tsx), [`workspace-shell.css`](../../apps/web/src/styles/workspace-shell.css)):**
   - Memperluas `--dock-clearance` ke `calc(9.5rem + env(safe-area-inset-bottom, 0px))` agar elemen paling bawah (status `Aktif`, tombol `Keluar dari akun`) tidak tertutup pill navigasi bawah di mobile.
   - Memperbaiki grid `<dl>` informasi pribadi 2 kolom kompak (`Nama lengkap` dan `Email` full-width di mobile), menyatukan card `Kehadiran pribadi`, mengubah `Pengaturan tampilan` (`Terang`/`Gelap`) menjadi segmented control 2 kolom netral, merapikan disclosure `Ganti password` dengan ikon `KeyRound` + chevron berputar, serta melembutkan tombol `Keluar dari akun` menjadi outline danger.
4. **Pelanggaran `/pelanggaran` ([`violations/workspace.tsx`](../../apps/web/src/features/violations/workspace.tsx)):**
   - Mengubah `CardContent` kartu laporan menjadi baris flex `items-center justify-between` agar `IconAction` chevron (`>`) menempel rapi di sisi kanan kartu pada mobile maupun desktop (bukan di baris baru kiri bawah).
   - Memperbaiki `Modal` agar memiliki header sticky + tombol tutup `X` di kanan-atas, area isi scrollable `flex-1 overflow-y-auto`, `<dl>` detail 2 kolom yang tidak terpotong, serta footer sticky khusus aksi `Edit laporan` / `Hapus laporan`.
5. **QR Scanner `/scan` ([`check-in-scanner.tsx`](../../apps/web/src/features/attendance/check-in-scanner.tsx)):**
   - Mengganti dua tombol coral besar bertumpuk (`Perbarui Lokasi` & `Mulai ulang pemindaian`) menjadi pill glassmorphic translucent bersebelahan di bagian bawah viewfinder kamera sambil menjaga kontrak test `check-in-ui.test.ts`.

### Verifikasi Putaran 2
- `bun run check:architecture` -> PASS (0 exceptions)
- `(cd apps/web && bun run check-types)` -> PASS (0 errors)
- `bunx biome check <9 touched files>` -> PASS (0 errors)
- `bun --no-env-file test <26 web/ui test files excl. dashboard-preview-*>` -> PASS (214 pass, 0 fail, 3427 expect() calls)
- `(cd apps/web && bun run build)` -> PASS (Next.js 16.4.6 Turbopack, 24/24 pages)
