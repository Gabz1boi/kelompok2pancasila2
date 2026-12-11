# 🇮🇩 Puzzle Budaya Nusantara (5×5 Gen-Z Edition)

Website game edukasi bertema **Pancasila (Sila ke-3: Persatuan Indonesia & Bhinneka Tunggal Ika)** bergaya **Gen-Z Neo-Brutalism** untuk mahasiswa. **100% lokal** (HTML + CSS + JavaScript murni), tanpa backend, tanpa database online, dan tanpa build tool.

## Cara Menjalankan
1. Buka folder `puzzle-budaya-nusantara`.
2. Klik dua kali file **`index.html`** — game langsung berjalan di browser (Chrome, Edge, Firefox, Safari) melalui `file://` tanpa perlu server.
3. Semua data peringkat & statistik dashboard tersimpan otomatis di `localStorage` browser perangkat ini.

## Struktur Folder
```
puzzle-budaya-nusantara/
├── index.html          # 4 layar utama (Beranda, Pilih/Gacha, Puzzle 5x5, Dashboard)
├── style.css           # Tema Gen-Z Neo-Brutalism + motif Batik Kawung
├── script.js           # Engine puzzle 5x5, timer, audio SFX, konfeti, dashboard lokal, CSV, PIN
├── data.js             # Data 6 kategori budaya, daftar Prodi & Angkatan
├── credits.js          # Kredit & lisensi 6 gambar lokal
├── README.md           # Panduan singkat
└── assets/
    └── images/
        ├── permainan-tradisional/bakiak.jpg
        ├── pakaian-adat/ulos.jpg
        ├── rumah-adat/rumah-gadang.jpg
        ├── tarian-daerah/pendet.jpg
        ├── alat-musik-tradisional/gamelan.jpg
        └── makanan-khas-daerah/rendang.jpg
```

## Konfigurasi Cepat
Buka **`script.js`** di bagian paling atas:
- `MAX_TIME_SECONDS = 300` — Batas waktu permainan dalam detik (default 5 menit).
- `ADMIN_PIN = '1234'` — PIN admin untuk mereset papan peringkat lokal.
