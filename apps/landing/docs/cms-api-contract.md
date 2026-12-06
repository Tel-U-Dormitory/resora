# Kontrak CMS — sumber kanonik

Aplikasi ini disalin dari landing-page-asrama commit c0dd82a ke apps/landing
dengan izin pengguna pada 6 Desember 2026. Repository asal tidak diubah.

Gunakan [kontrak kanonik penyedia dan konsumen](../../../docs/modules/cms/landing-page-api-contract.md).
Untuk perluasan Fase 6, gunakan [kontrak berdasarkan kebutuhan frontend](../../../docs/modules/cms/landing-page-phase6-api-contract.md)
dan [spesifikasi OpenAPI](phase6-public-api.openapi.json). Kontrak Fase 6 sudah disiapkan;
endpoint backend dan wiring runtime domain tersebut belum diimplementasikan.
Endpoint aktual adalah /api/public/cms/contents dan /contents/:slug; respons list
memakai items/page/pageSize/total dan detail objek langsung, bukan wrapper data.

Berita memakai categories=BERITA,DOKUMENTASI; pengumuman category=PENGUMUMAN;
prestasi section=PRESTASI. Semua fetch CMS melalui source.server.ts. Dokumen
integration-raihan.md dan website-publik-khairul.md mencatat konteks sebelum
integrasi; status implementasi terbaru mengikuti [laporan Fase 3](../../../docs/modules/cms/integration-phase3.md).
