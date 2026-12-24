# ADR 0001: Stack TypeScript dalam satu monorepo

10 Oktober 2026, berlaku.

**Keputusan.** Next.js untuk web, Express di Bun untuk API, tRPC, Drizzle, PostgreSQL (Supabase), Better Auth, Turborepo, pnpm, Biome, dan Varlock.

**Alasan.** Timnya kecil. Tipe yang dibagi dari database sampai layar mencegah banyak salah paham, dan satu repo membuat perubahan lintas lapisan masuk dalam satu PR.

**Akibat.**

- Database hanya disentuh server. Supabase dipakai sebagai PostgreSQL biasa, tanpa Supabase Auth atau akses dari browser.
- Web dan API tetap dua proses, jadi asal, cookie, dan CORS harus cocok.
- Mengganti ORM atau framework butuh ADR baru.
