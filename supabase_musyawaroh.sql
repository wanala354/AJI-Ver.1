-- ====================================================================
-- SKRIP MIGRASI DATABASE SUPABASE (POSTGRESQL)
-- MODUL: MUSYAWAROH (NOTULENSI, AGENDA, POIN & HASIL MUSYAWAROH)
-- Aplikasi Jatiwarna Info (AJI v3.3)
-- ====================================================================
-- Petunjuk:
-- 1. Buka Dashboard Supabase Anda (https://supabase.com/dashboard)
-- 2. Pilih Proyek AJI -> Buka menu "SQL Editor"
-- 3. Paste seluruh skrip di bawah ini lalu tekan tombol "Run"
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.musyawaroh_notulen (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_pengajian BIGINT NOT NULL UNIQUE REFERENCES public.pengajian_jadwal(id) ON DELETE CASCADE,

    -- Identitas Pelaksanaan Rapat
    pimpinan_rapat TEXT DEFAULT '',
    notulis TEXT DEFAULT '',
    lokasi_detail TEXT DEFAULT '',

    -- 1. Agenda Musyawaroh (JSON Array of strings)
    -- Format: ["Pembukaan & Al-Quran", "Evaluasi Kehadiran KBM", "..."]
    agenda_list JSONB NOT NULL DEFAULT '[]'::jsonb,

    -- 2. Poin-Poin Pembahasan Musyawaroh (JSON Array + Catatan Tambahan)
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

-- Index untuk performa query berdasarkan id_pengajian dan status
CREATE INDEX IF NOT EXISTS idx_musyawaroh_notulen_pengajian ON public.musyawaroh_notulen(id_pengajian);
CREATE INDEX IF NOT EXISTS idx_musyawaroh_notulen_status ON public.musyawaroh_notulen(status_notulen);

-- Trigger otomatis updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_musyawaroh_notulen_timestamp ON public.musyawaroh_notulen;
CREATE TRIGGER set_musyawaroh_notulen_timestamp
BEFORE UPDATE ON public.musyawaroh_notulen
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Konfigurasi Row Level Security (RLS)
ALTER TABLE public.musyawaroh_notulen ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Musyawaroh Notulen dapat dibaca" ON public.musyawaroh_notulen;
CREATE POLICY "Musyawaroh Notulen dapat dibaca"
ON public.musyawaroh_notulen FOR SELECT
TO authenticated, anon
USING (true);

DROP POLICY IF EXISTS "Musyawaroh Notulen dapat dikelola" ON public.musyawaroh_notulen;
CREATE POLICY "Musyawaroh Notulen dapat dikelola"
ON public.musyawaroh_notulen FOR ALL
TO authenticated, anon
USING (true)
WITH CHECK (true);
