    // GLOBAL STATE VARIABLES (VERSION 2.1)
    // ----------------------------------------------------
    let localJamaahList = [];
    let localPengurusList = [];
    let localKepalaKeluargaList = [];
    let localKartuKeluargaMappings = [];
    let localAuditLogs = [];
    let localUsersList = [];
    let localDataHaji = [];

    // Portal Jamaah State
    let localCurrentJamaahId = null;   // ID jamaah dari user yang sedang login (role=jamaah)
    let localPendingUsers = [];        // Daftar akun yang menunggu persetujuan admin
    
    // Constants for static master lists (v2.1)
    const MASTER_PERNIKAHAN = ["Belum Menikah", "Menikah", "Janda", "Duda"];
    const MASTER_EKONOMI = ["Aghnia", "Dhuafa", "Menengah"];
    const MASTER_KELANCARAN = ["Lancar", "Kurang Lancar", "Tidak Lancar", "Perlu Perhatian"];
    const MASTER_STATUS_KEAKTIFAN = ["Aktif", "Meninggal", "Pindah Sambung", "Sekolah/Kuliah Luar Daerah", "Non-Aktif Lainnya"];
    
    // Loaded dynamically from database / Google Sheets
    let localMasterKelompok = ["Pondok Melati", "Pondok Melati Selatan", "Jatiranggon", "Chandra"];
    let localMasterPendidikan = [];
    let localMasterDapuan = [];
    let localMasterPekerjaan = [];
    let localMasterHubungan = [];
    let localMasterMateri = [];
    let localMasterPengajar = [];
    let localMasterJenisPengajian = [];
    let localMasterPesertaPengajian = [];
    let localMasterGrupKustom = [];
    let localMasterTempatKegiatan = [];
    let localJadwalPengajian = [];
    let localPresensiKehadiran = [];
    let localMusyawarohNotulen = [];
    let localMusyawarohTableMissing = false;

    // Pagination & View state
    let currentPage = 1;
    const pageSize = 15;
    let filteredJamaahList = [];
    let activeMasterTab = "Kelompok";
    let editingUserUsername = null;
    let editingMasterName = null;
    let charts = {};
    let editingJamaahId = null;

    // ----------------------------------------------------