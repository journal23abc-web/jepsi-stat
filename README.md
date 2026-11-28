# Author Contributions by Country & Institution

Peta dan statistik negara & institusi penulis untuk beberapa jurnal OJS sekaligus.
Data diambil otomatis **setiap hari** oleh GitHub Actions (OAI-PMH, dengan cadangan membaca halaman artikel).

## Jurnal & alamat

Base: `https://journal23abc-web.github.io/jepsi-stat/`

| Jurnal | Gambar (untuk OJS) | Halaman interaktif |
|---|---|---|
| JEPSI | `output/jepsi.svg` | `?j=jepsi` |
| IJAGA | `output/ijaga.svg` | `?j=ijaga` |
| STDS  | `output/stds.svg`  | `?j=stds`  |

Tanpa `?j=` halaman menampilkan pilihan jurnal. `contributions.svg` dan `data.json` tetap dibuat untuk jurnal pertama (JEPSI) agar kode lama tetap jalan.

## Kode untuk halaman OJS

Ganti `ijaga` dengan id jurnalnya (`jepsi`, `ijaga`, `stds`):

```html
<div style="border-top: 2px solid #333; padding-top: 12px;">
<h3 style="margin: 0 0 4px; font-size: 18px; color: #222;">Author Contributions by Country &amp; Institution</h3>
<p style="margin: 0 0 14px; font-size: 13px; color: #777;">Distribution of authors who have published in this journal, updated automatically.</p>
<a href="https://journal23abc-web.github.io/jepsi-stat/?j=ijaga" target="_blank" rel="noopener"><img style="width: 100%; height: auto; display: block;" src="https://journal23abc-web.github.io/jepsi-stat/output/ijaga.svg" alt="Author contributions by country and institution" /></a>
<p style="margin: 8px 0 0; font-size: 12.5px; text-align: right;"><a href="https://journal23abc-web.github.io/jepsi-stat/?j=ijaga" target="_blank" rel="noopener">View interactive map &amp; full list &rarr;</a></p>
</div>
```

## Warna & font per jurnal

Diatur di `config.json` → `theme` tiap jurnal (diambil dari tampilan situs jurnal):

| Jurnal | Warna | Font |
|---|---|---|
| JEPSI | ungu `#65669e`, peta lavender `#8c8cb8` | Montserrat |
| IJAGA | oranye `#e68834`, peta toska `#68cccc` | Montserrat |
| STDS | navy `#0f2d5c`, grafik emas `#b8944e` | Montserrat (judul Poppins) |

Peran warna: `primary` (garis, bingkai), `heading` (judul & angka), `bar` (grafik & lingkaran peta),
`map` (warna negara di peta), `tint` (latar kotak angka), `link`, `text`.
`googleFonts` disematkan ke dalam gambar SVG agar font tampil di OJS.
Kode siap tempel untuk OJS ada di folder `kode-ojs/`.

## Menambah jurnal

Tambahkan satu blok di `config.json` → `journals`:

```json
{ "id": "abc", "name": "ABC", "fullName": "Nama Lengkap Jurnal", "url": "https://domain/index.php/ABC", "theme": { "primary": "#1e6292" } }
```

`id` huruf kecil tanpa spasi. Setelah commit, data dibuat otomatis.

## Pengisian otomatis

Script mencoba melengkapi data sendiri sebelum menandai "Not specified":

1. Afiliasi kosong di OAI → dibaca dari halaman artikel.
2. Penulis yang sama punya afiliasi di artikel/jurnal lain → dipakai.
3. Semua rekan penulis di artikel yang sama dari satu institusi → dipakai.
4. Negara tidak tertulis di afiliasi → dicari di ROR (Research Organization Registry), hasilnya disimpan di `output/ror-cache.json`.

Hasil pengisian otomatis tercatat di `output/<id>.json` bagian `"filled"` agar bisa dicek.

## Mengoreksi data (`config.json`)

Berlaku untuk semua jurnal. Bisa juga ditaruh di dalam blok satu jurnal agar hanya berlaku untuk jurnal itu.

- `countryOverrides`: jika afiliasi memuat teks ini, negaranya dipaksa. Contoh: `"STKIP Andi Matappa": "Indonesia"`
- `institutionAliases`: menyatukan variasi nama institusi. Contoh: `"Makassar State University": "Universitas Negeri Makassar"`
- `authorAffiliations`: mengisi afiliasi penulis yang kosong di OJS. Contoh: `"Nama Penulis": "Universitas Negeri Makassar, Indonesia"`

Afiliasi yang negaranya belum terdeteksi tercatat di `output/<id>.json` bagian `"unresolved"`.

## Update manual

Tab **Actions** → **Update author contributions** → **Run workflow**.
