# ReWear — naskah video demo (1–3 menit, target ~2:00)

Aturan lomba: publik YouTube/Vimeo, jelaskan pemakaian Clothsy API, tunjukkan
proyek jalan, tanpa merek dagang/musik berhak cipta. Narasi teks di layar
(tanpa suara fadli) atau voiceover Inggris sederhana. Rekam layar dari URL
live setelah deploy; demo mode dulu supaya tidak bakar kredit, 1 render live
di tengah sebagai bukti API (1–2 kredit, atas kata fadli).

| Waktu | Layar | Teks narasi (EN) |
|---|---|---|
| 0:00–0:10 | Hero "Stop buying. Start wearing." scroll ke demo looks | "Your closet is full, but you have nothing to wear. ReWear styles outfits from clothes you already own — and shows them on you." |
| 0:10–0:25 | Demo look Weekend Uniform (render asli), zoom label AI-generated | "This look was rendered live with the ClothsyAI try-on API. Every result is labelled AI-generated." |
| 0:25–0:45 | Onboarding: upload foto, centang consent, tambah 3 baju ke closet | "One photo of you — consenting adults only — plus pieces from your closet. No account, no database." |
| 0:45–1:05 | Occasion picker "Date", planner tampilkan 3 looks | "Pick an occasion. The planner styles three outfits from your wardrobe." |
| 1:05–1:35 | Klik "Try this look on me", progress per garment, hasil tampil | "Here is the core: chained try-on. Garment one renders on your photo, then that result becomes the base for garment two — a full outfit on your body, via the ClothsyAI API, key safely on the server." |
| 1:35–1:50 | Slider before/after, simpan ke lookbook | "Compare before and after, save favourites to your lookbook." |
| 1:50–2:05 | Missing piece + sustainability counter | "Missing one piece? ReWear suggests it and tries it on. And it estimates what wearing your own closet saves you." |
| 2:05–2:15 | Balik hero + URL | "ReWear. Stop buying. Start wearing." |

Catatan produksi:
- Resolusi 1280×720, kursor terlihat, jeda 1 detik tiap klik penting.
- Jangan tampilkan .env / key / dashboard kredit.
- Foto orang: hanya stok berlisensi / consent — pakai test-assets/person.jpg.
- Upload ke YouTube fadli (langkah HP/akun Google fadli), set publik.
