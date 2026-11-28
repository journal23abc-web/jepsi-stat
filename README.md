# JEPSI – Author Contributions by Country & Institution

Halaman ini menampilkan sebaran negara dan institusi penulis
*Journal of Education Psychology and Social Development* (JEPSI).

Data diambil otomatis setiap hari oleh GitHub Actions dari
https://journal.globresco.com/index.php/JEPSI (OAI-PMH, dengan cadangan membaca halaman artikel).

| File | Fungsi |
|---|---|
| `index.html` | Halaman interaktif (peta, bendera, daftar institusi) |
| `contributions.svg` | Versi gambar (untuk ditempel sebagai `<img>`) |
| `data.json` | Data hasil olahan, diperbarui otomatis |
| `config.json` | Pengaturan: koreksi negara & penyatuan nama institusi |
| `scripts/update.mjs` | Script pengambil data |
| `.github/workflows/update.yml` | Jadwal update harian |

## Mengoreksi data

Edit `config.json` langsung di GitHub (ikon pensil), lalu *Commit*. Data akan dihitung ulang otomatis.

- `countryOverrides`: jika afiliasi memuat teks ini, negaranya dipaksa.
  Contoh: `"STKIP Andi Matappa": "Indonesia"`
- `institutionAliases`: menyatukan variasi nama institusi.
  Contoh: `"Makassar State University": "Universitas Negeri Makassar"`

- `authorAffiliations`: mengisi afiliasi penulis yang kosong di OJS.
  Contoh: `"Nama Penulis": "Universitas Negeri Makassar, Indonesia"`

Daftar afiliasi yang negaranya belum terdeteksi ada di `data.json` bagian `"unresolved"`.

## Update manual

Tab **Actions** → **Update author contributions** → **Run workflow**.
