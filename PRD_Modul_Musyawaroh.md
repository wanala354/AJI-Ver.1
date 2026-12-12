# Product Requirement Document (PRD)
## Modul Musyawaroh (Manajemen Jadwal, Kehadiran & Notulensi Musyawaroh)
### Aplikasi Jatiwarna Info (AJI) - Versi Web (v3.3)

---

| Parameter | Keterangan |
| :--- | :--- |
| **Nama Modul** | Modul Musyawaroh (`#section-musyawaroh`) |
| **Platform Target** | Aplikasi AJI Versi Web (`index.html`, `js/musyawaroh.js`, `style.css`) |
| **Pola Tampilan** | **2 Tab Utama**: Tab 1 *Jadwal & Notulensi Musyawaroh* (Master-Detail Vertikal) & Tab 2 *Monitoring Hasil Musyawaroh* |
| **Status Dokumen** | Final — Disesuaikan Berdasarkan Masukan Pengguna |
| **Target Pengguna** | Admin, Operator Desa, Pengurus Desa, Operator Kelompok, Pengurus Kelompok |
| **Sumber Data Utama** | `pengajian_jadwal`, `pengajian_presensi`, `master_jenis_pengajian`, `jamaah`, `pengurus`, dan tabel baru `musyawaroh_notulen` |

---

## 1. Pendahuluan & Latar Belakang

Dalam tata kelola organisasi di lingkungan Desa Jatiwarna / Pondok Melati, kegiatan **Musyawaroh** (seperti *Musyawaroh Pengurus*, *Musyawaroh KBM*, *Musyawaroh PJP*, *Musyawarah 4S*, hingga *Musyawarah Pengoreksian Keuangan*) dilaksanakan secara berkala di tiga tingkatan: **Tingkat Daerah**, **Tingkat Desa**, dan **Tingkat Kelompok**.

Saat ini di Aplikasi AJI versi Web:
1. Jadwal musyawaroh sudah tercatat di modul **Manajemen Kegiatan** (`pengajian_jadwal`), dan kehadiran pesertanya sudah dicatat pada `pengajian_presensi`.
2. Namun, kegiatan musyawaroh masih tercampur dengan jadwal pengajian reguler sehingga sulit dipantau per bulan, ditinjau pesertanya secara ringkas, maupun didokumentasikan notulen serta hasilnya.

Oleh karena itu, dibutuhkan **Modul Musyawaroh** khusus dengan desain **1 halaman terpadu (tanpa berpindah banyak tab)**: pengguna langsung melihat daftar jadwal musyawaroh pada **bulan berjalan**, memilih salah satu jadwal, dan melihat seluruh detailnya muncul tepat di bawahnya — mulai dari informasi waktu & lokasi, daftar peserta yang hadir, hingga pengisian **notulensi musyawaroh** (Agenda, Poin-poin Musyawaroh, dan Hasil Musyawaroh).

---

## 2. Tujuan & Indikator Keberhasilan (OKR)

### 2.1. Tujuan Utama
1. **Sentralisasi Jadwal Musyawaroh Lintas Tingkat**: Menarik otomatis seluruh jadwal kegiatan bertipe Musyawaroh tingkat **Daerah**, **Desa**, dan **Kelompok** pada bulan berjalan (serta dapat difilter ke bulan lain).
2. **Alur Kerja Cepat dalam 1 Layar (1 Tab)**: Tanpa navigasi berlapis; memilih kartu jadwal musyawaroh di atas langsung menampilkan detail waktu, lokasi, peserta yang hadir, dan notulensi musyawaroh di bagian bawah.
3. **Transparansi Kehadiran Peserta**: Menampilkan statistik dan daftar peserta yang hadir (*Hadir Fisik, Online*), *Izin*, serta *Belum/Alpha* lengkap dengan dapuan/jabatan dan asal kelompok.
4. **Digitalisasi Notulensi Musyawaroh**: Menyediakan formulir input notulensi terstruktur meliputi **Agenda**, **Poin-poin Pembahasan Musyawaroh**, **Hasil Musyawaroh**, serta tindak lanjut/catatan tambahan.
5. **Arsip Resmi Siap Cetak & Ekspor**: Mendukung cetak **Berita Acara & Notulen Musyawaroh (PDF)** serta unduh **Excel (`.xls`)**.

### 2.2. Indikator Keberhasilan (*Key Results*)
* **100% Otomatisasi Jadwal**: Setiap jadwal berjenis musyawaroh yang dibuat di Manajemen Kegiatan langsung muncul di Modul Musyawaroh secara otomatis.
* **Kemudahan Akses Informasi**: Seluruh informasi jadwal, daftar hadir, dan notulen dapat ditinjau atau diisi dalam 1 klik tanpa berpindah tab.
* **Keterisian Notulen**: Minimal 90% kegiatan musyawaroh tingkat Kelompok dan Desa memiliki arsip Agenda, Poin Pembahasan, dan Hasil Musyawaroh dalam $\le 24$ jam setelah acara selesai.

---

## 3. Aturan Penarikan Data Otomatis (*Auto-Sync*)

### 3.1. Kriteria Jadwal yang Masuk ke Modul Musyawaroh
Modul Musyawaroh **tidak membuat tabel jadwal terpisah**, melainkan membaca langsung `pengajian_jadwal` dengan kriteria:
* Kolom `jenis_pengajian` mengandung kata **`musyawaroh`** atau **`musyawarah`** (*case-insensitive*, regex `/musyawar[ao]h/i`), mencakup:
  * `Musyawaroh Pengurus`
  * `Musyawaroh KBM`
  * `Musyawaroh PJP`
  * `MUSYAWARAH 4S`
  * `MUSYAWARAH PENGOREKSIAN KEUANGAN`
  * Jenis musyawarah baru lainnya di `master_jenis_pengajian`.
* Mencakup semua tingkatan (`tingkat_pengajian`):
  * **Tingkat Daerah** (`kelompok_pengajian = "Daerah"`)
  * **Tingkat Desa** (`kelompok_pengajian = "Desa"`)
  * **Tingkat Kelompok** (`kelompok_pengajian = "Chandra" | "Pondok Melati" | "Pondok Melati Selatan" | "Jatiranggon" | ...`)

### 3.2. Filter Bulan, Tahun & Tingkatan Musyawaroh (Default: Bulan & Tahun Berjalan)
* Saat halaman Modul Musyawaroh dibuka pertama kali, filter periode otomatis terpilih ke **Bulan Berjalan** (misal: *Desember*) dan **Tahun Berjalan** (misal: *2026*), serta **Tingkatan Musyawaroh** pada posisi *Semua Tingkatan*.
* Pengguna dapat mengganti:
  * **Filter Bulan** (`Januari` s/d `Desember`, atau `Semua Bulan` untuk melihat satu tahun penuh).
  * **Filter Tahun** (terisi dinamis dari tahun jadwal yang tersedia di database + tahun berjalan, atau `Semua Tahun`).
  * **Filter Tingkatan Musyawaroh** (`Semua Tingkatan`, `Tingkat Daerah`, `Tingkat Desa`, `Tingkat Kelompok`).
* Secara default, jika terdapat jadwal musyawaroh terdekat atau hari ini pada bulan/tahun/tingkatan terpilih, jadwal tersebut dapat langsung terpilih atau dipilih manual oleh pengguna.

### 3.3. Penentuan Peserta & Data Kehadiran
1. Jika `peserta_spesifik` terisi pada jadwal, daftar peserta adalah jamaah dengan ID tersebut.
2. Jika `peserta_spesifik` kosong, daftar peserta dihitung melalui `isJamaahEligibleForSchedule(jamaah, jadwal)`.
3. Status kehadiran diambil dari `pengajian_presensi` berdasarkan `id_pengajian` (`Hadir Fisik`, `Online`, `Izin`, atau `Alpha` / belum absen).

---

## 4. Arsitektur Navigasi & Tata Letak Halaman (2 Sub-Tab)

### 4.1. Menu Sidebar
Pada sidebar admin (`#sidebar-menu-admin` di `index.html`):
* **Label Menu**: `Modul Musyawaroh`
* **Target Section**: `#section-musyawaroh`
* **Ikon**: `<i class="fa-solid fa-comments"></i>`
* **Judul Top Navbar**: `Modul Musyawaroh`

Di dalam `#section-musyawaroh`, terdapat **2 Sub-Tab Switcher**:
* **Tab 1: Jadwal & Notulensi Musyawaroh** (`#subtab-musyawaroh-jadwal`) — Tampilan Master-Detail vertikal dalam 1 halaman.
* **Tab 2: Monitoring Hasil Musyawaroh** (`#subtab-musyawaroh-monitoring`) — Pelacakan & pembaruan status pelaksanaan seluruh hasil/keputusan musyawaroh.

### 4.2. Tata Letak Tab 1 — Jadwal & Notulensi (*Master-Detail Vertikal*)
Seluruh fitur berada dalam **1 tab/halaman** yang terbagi secara vertikal menjadi **Bagian Atas (Daftar Jadwal)** dan **Bagian Bawah (Detail Lengkap Musyawaroh Terpilih)**:

```
===================================================================================
[ MODUL MUSYAWAROH ] — 1 TAB TERPADU
===================================================================================
+---------------------------------------------------------------------------------+
| HEADER & FILTER TOOLBAR                                                         |
| [ Bulan: Desember v ] [ Tahun: 2026 v ] [ Tingkatan Musyawaroh: Semua v ]         |
| [ Kelompok: Semua v ] [ Jenis Musyawaroh: Semua v ] [ Cari Agenda/Hasil... ]      |
| Ringkasan KPI: Total: X Jadwal | Daerah: X | Desa: X | Kelompok: X | Notulen: X |
+---------------------------------------------------------------------------------+
| BAGIAN ATAS: DAFTAR JADWAL MUSYAWAROH (BULAN BERJALAN)                          |
| +-------------------------+ +-------------------------+ +---------------------+ |
| | [Desa] Musyawaroh Pengurus| [Kelompok] Musyawarah 4S| [Daerah] Musy. KBM  | |
| | 12 Des 2026 | 20:00 WIB   | 15 Des 2026 | 20:00 WIB | 20 Des 2026 | 08:30 | |
| | Lokasi: Masjid Jamiul Huda| Lokasi: Aula Chandra    | Lokasi: Masjid Daerah| |
| | Hadir: 22/25 (88%)        | Hadir: - (Belum Mulai)  | Hadir: 15/18 (83%)  | |
| | [Notulen: Sudah Diisi]    | [Notulen: Belum Diisi]  | [Notulen: Draft]    | |
| | << SEDANG DIPILIH >>      | [ Pilih Jadwal ]        | [ Pilih Jadwal ]    | |
| +-------------------------+ +-------------------------+ +---------------------+ |
+---------------------------------------------------------------------------------+
                                      |
              (Saat jadwal dipilih, otomatis muncul & scroll halus ke bawah)
                                      v
+---------------------------------------------------------------------------------+
| BAGIAN BAWAH: DETAIL MUSYAWAROH TERPILIH (MUNCUL BERURUTAN DI 1 HALAMAN)        |
| Header Sesi: MUSYAWAROH PENGURUS — TINGKAT DESA   [Cetak PDF] [Unduh Excel]     |
|---------------------------------------------------------------------------------|
| SECTION 1: INFORMASI WAKTU, LOKASI & DETAIL MUSYAWAROH                          |
| - Hari / Tanggal : Sabtu, 12 Desember 2026                                      |
| - Waktu          : 20:00 - 21:30 WIB (Status: Selesai / Berlangsung)            |
| - Lokasi / Tempat: Masjid Jamiul Huda (atau Link Meeting jika online)           |
| - Tingkat/Kelompok: Tingkat Desa — Desa                                         |
| - Pemimpin / Pemateri Awal: H. Yulianto (Materi: Al-Quran & Pembinaan)          |
|---------------------------------------------------------------------------------|
| SECTION 2: DATA PESERTA MUSYAWAROH YANG HADIR                                   |
| - Statistik: Total Sasaran: 25 | Hadir Fisik: 18 | Online: 4 | Izin: 2 | Alpha:1|
| - Filter Cepat: [ Semua (25) ] [ Hadir (22) ] [ Fisik (18) ] [ Online (4) ]     |
|                 [ Izin (2) ] [ Belum/Alpha (1) ]   + Filter Kelompok + Search   |
| - Tabel Peserta:                                                                |
|   No | Nama Lengkap | Kelompok | Dapuan/Jabatan | Status Hadir | Keterangan     |
|---------------------------------------------------------------------------------|
| SECTION 3: NOTULENSI MUSYAWAROH                                                 |
| - Pimpinan Musyawaroh : [ Input / Pilih Nama ]   Notulis: [ Auto-fill User ]    |
| - 3.1. Agenda Musyawaroh       : (Daftar / teks agenda pokok bahasan)           |
| - 3.2. Poin-Poin Musyawaroh    : (Catatan pembahasan & dinamika poin per poin)  |
| - 3.3. Hasil Musyawaroh        : (Keputusan resmi & tindak lanjut/PIC/deadline) |
| - Status Notulen: [ Draft / Final ]   Lampiran Link (Opsional): [ URL ]         |
| - [ Simpan Notulensi Musyawaroh ]                                               |
+---------------------------------------------------------------------------------+
```

---

## 5. Spesifikasi Fungsional Setiap Bagian

### 5.1. Bagian Atas — Daftar Jadwal Musyawaroh (Bulan Berjalan)
1. **Filter Toolbar**:
   * **Filter Bulan (`#musyawaroh-filter-bulan`)**: Pilihan `Januari` s/d `Desember` serta opsi `Semua Bulan` (Default: **Bulan Berjalan**).
   * **Filter Tahun (`#musyawaroh-filter-tahun`)**: Daftar tahun dinamis sesuai data jadwal + tahun berjalan serta opsi `Semua Tahun` (Default: **Tahun Berjalan**).
   * **Filter Tingkatan Musyawaroh (`#musyawaroh-filter-tingkat`)**: Pilihan `Semua Tingkatan`, `Tingkat Daerah`, `Tingkat Desa`, dan `Tingkat Kelompok`. *(Apabila memilih `Tingkat Daerah` atau `Tingkat Desa`, Filter Kelompok otomatis nonaktif/reset ke Semua)*.
   * **Filter Kelompok (`#musyawaroh-filter-kelompok`)**: Dinamis dari `master_kelompok` *(otomatis terkunci untuk Operator/Pengurus Kelompok saat melihat tingkat Kelompok)*.
   * **Filter Jenis Musyawaroh (`#musyawaroh-filter-jenis`)**: Dinamis dari jenis musyawaroh yang tersedia (`Musyawaroh Pengurus`, `Musyawaroh KBM`, `MUSYAWARAH 4S`, dll.).
   * **Pencarian Cepat**: Mencari berdasarkan nama kegiatan, lokasi, isi agenda, poin pembahasan, atau hasil musyawaroh.
2. **Kartu Jadwal Musyawaroh**:
   * Menampilkan daftar kartu jadwal musyawaroh (diurutkan tanggal terbaru / terdekat).
   * Tiap kartu menampilkan: **Badge Tingkat** (`Daerah`/`Desa`/`Kelompok`), **Jenis Musyawaroh**, **Tanggal & Jam**, **Lokasi**, **Rasio Kehadiran**, serta **Badge Status Notulen** (`Belum Diisi`, `Draft`, `Final`).
   * Kartu yang sedang aktif dipilih diberi highlight border hijau emerald.
   * Klik kartu mana saja langsung memperbarui **Panel Detail di Bawah** tanpa reload halaman dan tanpa pindah tab.

### 5.2. Bagian Bawah (Section 1) — Informasi Waktu, Lokasi & Detail Musyawaroh
* **Jenis & Judul Kegiatan**: Nama jenis musyawaroh, tingkatan, dan kelompok penyelenggara.
* **Informasi Waktu**: Hari, Tanggal format Indonesia (misal: *Sabtu, 12 Desember 2026*), Waktu Mulai s/d Selesai (`WIB`), serta badge status waktu (*Akan Datang*, *Sedang Berlangsung*, *Telah Selesai*).
* **Informasi Lokasi**: Tempat pelaksanaan (`pengajian_jadwal.lokasi` atau override tempat detail di notulen jika diperjelas, misal *Masjid Baitul Makmur* / *Zoom Meeting*).
* **Pemateri / Pimpinan Jadwal**: Informasi pemateri & materi pengantar dari `materi_pengajar`.

### 5.3. Bagian Bawah (Section 2) — Data Peserta Musyawaroh yang Hadir
Menampilkan kondisi kehadiran peserta pada musyawaroh yang dipilih:
1. **Ringkasan Angka Kehadiran**:
   * Persentase Kehadiran Total: $\frac{\text{Hadir Fisik} + \text{Online}}{\text{Total Target Peserta}} \times 100\%$
   * Chip ringkasan jumlah: **Hadir Fisik**, **Online**, **Izin**, **Belum/Alpha**.
2. **Filter Daftar Peserta** *(fokus utama pada peserta yang hadir, namun tetap menyediakan tab pil cepat untuk tinjau semua/izin/alpha)*:
   * Tombol pil status cepat: `Hadir (Fisik & Online)` *(bisa dijadikan filter cepat utama)*, `Semua Peserta`, `Hadir Fisik`, `Online`, `Izin`, `Belum/Alpha`.
   * Filter **Kelompok** (berguna untuk Musyawaroh Daerah/Desa) dan **Cari Nama Peserta**.
3. **Tabel Peserta Musyawaroh**:
   * Kolom: **No**, **ID**, **Nama Lengkap**, **Kelompok**, **Dapuan / Jabatan** (dari `jamaah.dapuan` & tabel `pengurus`), **Status Kehadiran** (Badge warna hijau/biru/kuning/abu), dan **Keterangan** (alasan izin atau catatan).
   * Bagi Admin / Operator yang berwenang, tersedia aksi cepat ubah status kehadiran langsung yang tersinkron ke `pengajian_presensi`.

### 5.4. Bagian Bawah (Section 3) — Notulensi Musyawaroh
Formulir terpadu langsung di bawah daftar peserta untuk mencatat risalah lengkap musyawaroh:
1. **Identitas Rapat**:
   * **Pimpinan Musyawaroh**: Input teks / saran pilihan nama pengurus.
   * **Notulis**: Otomatis terisi nama pengguna yang login (dapat disunting).
2. **Agenda Musyawaroh**:
   * Daftar pokok acara / agenda yang dibahas (bisa input poin berpenomoran atau daftar item dinamis `+ Tambah Agenda`). Secara awal terisi otomatis dari `materi_pengajar` pada jadwal jika notulen masih baru.
3. **Poin-Poin Pembahasan Musyawaroh**:
   * Input poin-poin jalannya pembahasan/diskusi (daftar item dinamis **`+ Tambah Poin Pembahasan`** + catatan bebas tambahan bila diperlukan) sehingga mudah dibaca per topik bahasan.
4. **Hasil Musyawaroh (Keputusan & Tindak Lanjut)**:
   * Daftar poin **Hasil / Keputusan Musyawaroh** dinamis (**`+ Tambah Hasil Musyawaroh`**), masing-masing memuat:
     * **Kategori / Bidang** (misal: *KBM*, *Keuangan*, *Sarpras*, *Kegiatan*, *Umum*).
     * **Isi Keputusan / Hasil Musyawaroh**.
     * **Penanggung Jawab (PIC) & Target Waktu** *(opsional per poin hasil untuk tindak lanjut)*.
     * **Status Pelaksanaan** (*Belum Terlaksana*, *Dalam Proses*, *Sudah Dilaksanakan*, *Perlu Dievaluasi*, *Ditunda*, *Disepakati*).
5. **Lampiran & Pengesahan**:
   * Input opsional tautan dokumentasi (foto absensi/papan tulis/dokumen Google Drive).
   * Pilihan status notulen: **`Draft`** atau **`Final`**.
   * Tombol **`Simpan Notulensi Musyawaroh`** dan catatan metadata *Terakhir disimpan oleh [User] pada [Tanggal & Jam]*.

### 5.5. Tab 2 — Monitoring Hasil Musyawaroh
Sub-tab terdedikasi untuk memantau progres pelaksanaan seluruh keputusan musyawaroh lintas jadwal:
1. **KPI Monitoring Hasil**:
   * **Total Keputusan**, **Sudah Dilaksanakan** (+ `% Terealisasi`), **Belum Terlaksana** (*Belum & Dalam Proses*), dan **Perlu Dievaluasi** (*Perlu Dievaluasi & Ditunda*).
2. **Filter Toolbar**:
   * Pencarian kata kunci keputusan / PIC / catatan evaluasi, **Filter Bulan** (default *Semua Bulan* agar keputusan lintas bulan terpantau), **Filter Tahun** (default *Tahun Berjalan*), **Filter Tingkatan**, **Filter Kelompok**, dan **Filter Status Pelaksanaan**.
3. **Tabel & Aksi Update Status**:
   * Menampilkan sumber musyawaroh (dapat diklik untuk langsung membuka detail jadwal pada Tab 1), kategori, isi hasil/keputusan, PIC & target tanggal (*beserta penanda jika melewati tenggat waktu*), badge status pelaksanaan, catatan evaluasi/progres, dan tombol **`Update`**.
   * Modal **Update Status Hasil Musyawaroh** (`#modal-update-hasil-musyawaroh`) memungkinkan operator memperbarui status (*Sudah Dilaksanakan*, *Belum Terlaksana*, *Dalam Proses*, *Perlu Dievaluasi*, *Ditunda*, *Disepakati*), PIC, target tanggal, dan catatan hasil evaluasi — langsung tersinkron ke `musyawaroh_notulen.hasil_musyawaroh`.
   * Mendukung **Unduh Excel** dan **Cetak Laporan Monitoring (PDF)**.

### 5.6. Cetak PDF (Berita Acara & Notulen) & Unduh Excel
Tersedia tepat pada header Panel Detail Musyawaroh Terpilih:
1. **Cetak Berita Acara & Notulen (PDF)**:
   * Menggunakan `window.print()` dengan stylesheet `@media print` (`body.printing-musyawaroh`).
   * Isi dokumen cetak A4 meliputi: Kop Yayasan/Desa/Kelompok, Informasi Waktu & Lokasi, Pimpinan & Notulis, Rekap & Daftar Peserta Hadir, Agenda, Poin-Poin Pembahasan, Hasil Musyawaroh, serta Kolom Tanda Tangan Pimpinan Musyawaroh & Notulis.
2. **Unduh Excel (`.xls`)**:
   * Mengekspor detail musyawaroh, daftar hadir peserta, agenda, poin-poin pembahasan, dan hasil musyawaroh ke spreadsheet Excel.

---

## 6. Matriks Hak Akses Pengguna (RBAC)

| Peran (*Role*) | Melihat Daftar Jadwal & Detail | Melihat Daftar Peserta Hadir | Input / Edit Notulensi Musyawaroh | Ubah Status Kehadiran | Cetak PDF & Unduh Excel |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin** | Semua Tingkat (Daerah, Desa, Kelompok) | Ya | Ya (Semua Tingkat) | Ya | Ya |
| **Operator Desa** | Semua Tingkat (Daerah, Desa, Kelompok) | Ya | Ya (Semua Tingkat) | Ya | Ya |
| **Pengurus Desa** | Semua Tingkat (Daerah, Desa, Kelompok) | Ya | Read-only (Viewer) | Tidak | Ya |
| **Operator Kelompok** | Daerah, Desa, & Kelompok Sendiri | Ya (sesuai kelompok) | Ya (**hanya tingkat Kelompok miliknya**); Read-only pada Desa & Daerah | Ya (Kelompok Sendiri) | Ya |
| **Pengurus Kelompok** | Daerah, Desa, & Kelompok Sendiri | Ya | Read-only (Viewer) | Tidak | Ya |
| **Jamaah** | Tidak muncul di menu admin | — | — | — | — |

---

## 7. Spesifikasi Database (Supabase PostgreSQL)

Menambahkan **1 tabel baru `musyawaroh_notulen`** yang berelasi 1-to-1 (`UNIQUE`) dengan `pengajian_jadwal(id)`:

```sql
CREATE TABLE IF NOT EXISTS musyawaroh_notulen (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_pengajian BIGINT NOT NULL UNIQUE REFERENCES pengajian_jadwal(id) ON DELETE CASCADE,
    
    -- Identitas Pelaksanaan Rapat
    pimpinan_rapat TEXT DEFAULT '',
    notulis TEXT DEFAULT '',
    lokasi_detail TEXT DEFAULT '',
    
    -- 1. Agenda Musyawaroh (JSON Array of strings / objects)
    -- Format: ["Pembukaan & Al-Quran", "Evaluasi Kehadiran KBM", "..."]
    agenda_list JSONB NOT NULL DEFAULT '[]'::jsonb,
    
    -- 2. Poin-Poin Pembahasan Musyawaroh (JSON Array + Catatan Umum)
    -- Format: [{"topik": "...", "uraian": "..."}]
    poin_pembahasan JSONB NOT NULL DEFAULT '[]'::jsonb,
    catatan_tambahan TEXT DEFAULT '',
    
    -- 3. Hasil Musyawaroh / Keputusan & Tindak Lanjut
    -- Format: [{"kategori": "Umum", "hasil": "...", "pic": "...", "deadline": "2026-12-25", "status": "Disepakati"}]
    hasil_musyawaroh JSONB NOT NULL DEFAULT '[]'::jsonb,
    
    -- Lampiran & Status Pengesahan
    lampiran_url TEXT DEFAULT '',
    status_notulen TEXT NOT NULL DEFAULT 'Draft' CHECK (status_notulen IN ('Draft', 'Final')),
    
    -- Metadata Audit
    created_by TEXT DEFAULT '',
    updated_by TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_musyawaroh_notulen_pengajian ON musyawaroh_notulen(id_pengajian);
CREATE INDEX IF NOT EXISTS idx_musyawaroh_notulen_status ON musyawaroh_notulen(status_notulen);

ALTER TABLE musyawaroh_notulen ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable read access for all users" ON musyawaroh_notulen
    FOR SELECT USING (true);

CREATE POLICY "Enable insert/update for authenticated app" ON musyawaroh_notulen
    FOR ALL USING (true) WITH CHECK (true);
```

### Diagram Relasi Data

```mermaid
erDiagram
    pengajian_jadwal ||--o| musyawaroh_notulen : "memiliki_notulensi"
    pengajian_jadwal ||--o{ pengajian_presensi : "mencatat_peserta_hadir"
    jamaah ||--o{ pengajian_presensi : "peserta"
    jamaah ||--o{ pengurus : "dapuan_pengurus"

    pengajian_jadwal {
        bigint id PK
        text tingkat_pengajian
        text jenis_pengajian
        date tanggal
        time waktu_mulai
        time waktu_selesai
        text kelompok_pengajian
        text lokasi
        text materi_pengajar
        text peserta_spesifik
    }

    musyawaroh_notulen {
        uuid id PK
        bigint id_pengajian FK
        text pimpinan_rapat
        text notulis
        text lokasi_detail
        jsonb agenda_list
        jsonb poin_pembahasan
        text catatan_tambahan
        jsonb hasil_musyawaroh
        text lampiran_url
        text status_notulen
    }
```

---

## 8. Rencana Implementasi Teknis

1. **Migrasi Database (`supabase_musyawaroh.sql`)**:
   - Membuat skrip SQL untuk tabel `musyawaroh_notulen` dan menjalankannya di Supabase.
2. **Integrasi API (`js/api.js`)**:
   - Memuat data `musyawaroh_notulen` pada `fetchDatabaseFromServer()` ke memori lokal (`localMusyawarohNotulen` & `getMusyawarohNotulenList()`).
   - Menambahkan fungsi `supabaseUpsertMusyawarohNotulen(payload)` dan pencatatan ke `audit_logs`.
3. **Markup HTML (`index.html`)**:
   - Menambahkan menu sidebar `#menu-musyawaroh`.
   - Menambahkan `<section id="section-musyawaroh">` dengan tata letak **1 Tab Terpadu**: Filter & Daftar Jadwal Bulan Berjalan di bagian atas, serta kontainer Detail Informasi (Waktu, Lokasi, Peserta Hadir, Notulensi Musyawaroh) di bagian bawah.
   - Menambahkan `#musyawaroh-print-container` untuk cetak PDF.
4. **Logika & Interaktivitas (`js/musyawaroh.js`)**:
   - Filtering otomatis jadwal musyawaroh (`/musyawar[ao]h/i`) dengan default **Bulan Berjalan**.
   - Ketika item jadwal diklik, merender langsung di bawahnya: Detail Waktu & Lokasi, Statistik + Tabel Peserta Hadir, dan Form Notulensi (*Agenda*, *Poin-Poin Musyawaroh*, *Hasil Musyawaroh*) serta melakukan *smooth scroll* ke panel detail.
   - Fungsi simpan notulen, cetak PDF (`window.print()`), dan unduh Excel.
5. **Navigasi & Styling (`js/ui.js` & `style.css`)**:
   - Mendaftarkan route `"section-musyawaroh"` dan aturan visibilitas role di `js/ui.js`.
   - Menambahkan style kartu jadwal aktif, panel detail bertingkat, daftar dinamis agenda/poin/hasil, serta CSS `@media print` untuk Berita Acara PDF.
6. **Sinkronisasi & Build**:
   - Sinkronkan ke `public/` dan jalankan `npm run build` agar `dist/` terbarui.

---

## 9. Skenario Uji (*Acceptance Criteria*)

| Kode | Skenario | Hasil yang Diharapkan |
| :--- | :--- | :--- |
| **TC-01** | Pengguna membuka **Modul Musyawaroh** pertama kali. | Menampilkan daftar jadwal bertipe Musyawaroh/Musyawarah (tingkat Daerah, Desa, & Kelompok) khusus pada **bulan berjalan** tanpa harus berpindah tab. |
| **TC-02** | Pengguna mengklik salah satu jadwal musyawaroh dari daftar di atas. | Di bagian bawah langsung tampil berurutan dalam **1 halaman**: (1) Waktu & Lokasi, (2) Data Peserta yang Hadir beserta statistik & statusnya, dan (3) Form Notulensi Musyawaroh. |
| **TC-03** | Operator menambahkan item **Agenda**, **Poin-poin Musyawaroh**, dan **Hasil Musyawaroh**, lalu klik Simpan. | Data tersimpan ke tabel `musyawaroh_notulen` di Supabase dan badge status notulen pada kartu jadwal di atas otomatis berubah menjadi `Draft` atau `Final`. |
| **TC-04** | Pengguna mengubah **Filter Bulan** (misal November / Semua Bulan), **Filter Tahun**, dan **Filter Tingkatan Musyawaroh** (`Daerah` / `Desa` / `Kelompok`). | Daftar jadwal musyawaroh serta angka KPI di atas langsung diperbarui secara reaktif sesuai kombinasi bulan, tahun, dan tingkatan yang dipilih. |
| **TC-05** | Operator Kelompok membuka Musyawaroh Tingkat **Desa** / **Daerah**. | Dapat melihat informasi waktu, lokasi, peserta hadir, dan notulensi dalam mode *Read-only* (tidak dapat mengubah notulen). |
| **TC-06** | Pengguna menekan tombol **Cetak PDF** atau **Unduh Excel** pada musyawaroh yang dipilih. | Menghasilkan Berita Acara PDF A4 (lengkap daftar hadir, agenda, poin bahasan, hasil musyawaroh, tanda tangan) dan file Excel `.xls` yang rapi. |
