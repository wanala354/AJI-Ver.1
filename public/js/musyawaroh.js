/**
 * ====================================================================
 * AJI - Aplikasi Jatiwarna Info (v3.3)
 * Modul Musyawaroh (1 Tab Terpadu: Daftar Jadwal Bulan Berjalan -> Detail & Notulen)
 * ====================================================================
 */

let musyawarohSelectedId = null;
let musyawarohSelectedPesertaStatus = "hadir"; // Default fokus menampilkan peserta hadir
let musyawarohFiltersInitialized = false;
let musyawarohCurrentPesertaData = [];
let musyawarohCurrentSession = null;

function isMusyawarohJenis(jenisName) {
  return /musyawar[ao]h/i.test(String(jenisName || "").trim());
}

function getAllMusyawarohSchedules() {
  const allSchedules = typeof getJadwalPengajianList === "function" ? (getJadwalPengajianList() || []) : [];
  return allSchedules
    .filter(s => isMusyawarohJenis(s.jenis_pengajian))
    .sort((a, b) => {
      const da = (a.tanggal || "") + " " + (a.waktu_mulai || "");
      const db = (b.tanggal || "") + " " + (b.waktu_mulai || "");
      return db.localeCompare(da);
    });
}

function getNotulenForSchedule(jadwalId) {
  const list = typeof getMusyawarohNotulenList === "function" ? (getMusyawarohNotulenList() || []) : [];
  return list.find(n => String(n.id_pengajian) === String(jadwalId)) || null;
}

function getSessionParticipantsAndAttendance(session) {
  if (!session) return { rows: [], stats: { total: 0, hadir: 0, fisik: 0, online: 0, izin: 0, alpha: 0, pct: 0 } };

  const allJamaah = (typeof getJamaahList === "function" ? getJamaahList() : []).filter(
    j => !j.statusKeaktifan || j.statusKeaktifan === "Aktif"
  );
  const pengurusList = typeof getPengurusList === "function" ? (getPengurusList() || []) : [];
  const presensiList = typeof getPresensiKehadiranList === "function" ? (getPresensiKehadiranList() || []) : [];
  const sessionPresensi = presensiList.filter(p => String(p.id_pengajian) === String(session.id));

  const currentUser = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  const curRoleClean = currentUser ? (currentUser.role || "").trim().toLowerCase() : "";
  const isKelompokRestricted = (curRoleClean === "operator kelompok" || curRoleClean === "pengurus kelompok") && currentUser?.kelompok;

  // Evaluasi sasaran peserta
  let targetJamaah = [];
  const specificIds = (session.peserta_spesifik || "")
    .split(",")
    .map(x => x.trim())
    .filter(Boolean);

  if (specificIds.length > 0) {
    targetJamaah = allJamaah.filter(j => specificIds.includes(j.id));
  } else if (typeof window.isJamaahEligibleForSchedule === "function") {
    targetJamaah = allJamaah.filter(j => window.isJamaahEligibleForSchedule(j, session));
  } else {
    targetJamaah = allJamaah;
  }

  // Pastikan jamaah yang sudah memiliki catatan presensi tetap muncul meskipun tidak masuk filter otomatis
  const targetSet = new Set(targetJamaah.map(j => j.id));
  sessionPresensi.forEach(p => {
    if (!targetSet.has(p.id_jamaah)) {
      const extraJ = allJamaah.find(j => j.id === p.id_jamaah);
      if (extraJ) {
        targetJamaah.push(extraJ);
        targetSet.add(extraJ.id);
      }
    }
  });

  // Jika login Operator/Pengurus Kelompok, batasi tampilan peserta ke kelompoknya agar sinkron dengan akses data lokal
  if (isKelompokRestricted) {
    targetJamaah = targetJamaah.filter(
      j => String(j.kelompokPengajian || "").trim().toLowerCase() === String(currentUser.kelompok || "").trim().toLowerCase()
    );
  }

  let fisik = 0;
  let online = 0;
  let izin = 0;
  let alpha = 0;

  const rows = targetJamaah
    .map(j => {
      const pr = sessionPresensi.find(p => p.id_jamaah === j.id);
      const status = pr && pr.status ? pr.status : "Alpha";

      if (status === "Hadir Fisik") fisik++;
      else if (status === "Online") online++;
      else if (status === "Izin") izin++;
      else alpha++;

      const rolesPengurus = pengurusList
        .filter(p => p.jamaah_id === j.id)
        .map(p => `${p.dapuan || ""}${p.tingkat_pengurus ? " (" + p.tingkat_pengurus + ")" : ""}`)
        .filter(Boolean);

      const dapuanGabungan = rolesPengurus.length > 0
        ? rolesPengurus.join(", ")
        : (j.dapuan || "-");

      return {
        id_jamaah: j.id,
        nama: j.namaLengkap || j.id,
        kelompok: j.kelompokPengajian || "-",
        dapuan: dapuanGabungan,
        status: status,
        keterangan: pr ? (pr.keterangan || "") : ""
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama));

  const total = rows.length;
  const hadir = fisik + online;
  const pct = total > 0 ? Math.round((hadir / total) * 100) : 0;

  return {
    rows,
    stats: { total, hadir, fisik, online, izin, alpha, pct }
  };
}

function getSessionTimeStatus(session) {
  if (!session || !session.tanggal) return { label: "Terjadwal", badge: "badge-gray" };
  const todayStr = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  if (session.tanggal > todayStr) return { label: "Akan Datang", badge: "badge-yellow" };
  if (session.tanggal < todayStr) return { label: "Telah Selesai", badge: "badge-green" };

  const now = new Date();
  const hhmm = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  const start = String(session.waktu_mulai || "00:00").substring(0, 5);
  const end = String(session.waktu_selesai || "23:59").substring(0, 5);
  if (hhmm < start) return { label: "Hari Ini (Belum Mulai)", badge: "badge-blue" };
  if (hhmm > end) return { label: "Hari Ini (Selesai)", badge: "badge-green" };
  return { label: "Sedang Berlangsung", badge: "badge-green" };
}

function formatTanggalIndoFull(dateStr) {
  if (!dateStr) return "-";
  try {
    const d = new Date(dateStr + "T00:00:00");
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  } catch (e) {
    return dateStr;
  }
}

function escapeHtmlSafe(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function initMusyawarohFilters(schedules) {
  const bulanEl = document.getElementById("musyawaroh-filter-bulan");
  const tahunEl = document.getElementById("musyawaroh-filter-tahun");
  const tingkatEl = document.getElementById("musyawaroh-filter-tingkat");
  const kelompokEl = document.getElementById("musyawaroh-filter-kelompok");
  const jenisEl = document.getElementById("musyawaroh-filter-jenis");
  const searchEl = document.getElementById("musyawaroh-filter-search");
  const resetBtn = document.getElementById("btn-musyawaroh-reset");

  if (!bulanEl || !tahunEl || !tingkatEl || !kelompokEl || !jenisEl) return;

  const now = new Date();
  const currentMonth = String(now.getMonth() + 1);
  const currentYear = String(now.getFullYear());

  // Populate Tahun dinamis
  const savedYear = tahunEl.value;
  const yearsSet = new Set([parseInt(currentYear, 10)]);
  schedules.forEach(s => {
    if (s.tanggal && s.tanggal.length >= 4) {
      const y = parseInt(s.tanggal.substring(0, 4), 10);
      if (!isNaN(y)) yearsSet.add(y);
    }
  });
  const sortedYears = Array.from(yearsSet).sort((a, b) => b - a);
  tahunEl.innerHTML = '<option value="">Semua Tahun</option>';
  sortedYears.forEach(y => {
    const opt = document.createElement("option");
    opt.value = String(y);
    opt.textContent = String(y);
    tahunEl.appendChild(opt);
  });

  if (!musyawarohFiltersInitialized) {
    bulanEl.value = currentMonth;
    tahunEl.value = currentYear;
  } else if (savedYear) {
    tahunEl.value = savedYear;
  }

  // Populate Kelompok
  const savedKel = kelompokEl.value;
  kelompokEl.innerHTML = '<option value="">Semua Kelompok</option>';
  const kelList = typeof getKelompokList === "function" ? getKelompokList() : [];
  kelList.forEach(k => {
    const clean = String(k || "").trim();
    if (clean) {
      const opt = document.createElement("option");
      opt.value = clean;
      opt.textContent = clean;
      kelompokEl.appendChild(opt);
    }
  });
  if (savedKel) kelompokEl.value = savedKel;

  // Populate Jenis Musyawaroh
  const savedJenis = jenisEl.value;
  const jenisSet = new Set();
  const masterJenis = typeof getMasterJenisPengajianList === "function" ? (getMasterJenisPengajianList() || []) : [];
  masterJenis.forEach(item => {
    const n = typeof item === "object" ? item.nama : item;
    if (isMusyawarohJenis(n)) jenisSet.add(String(n).trim());
  });
  schedules.forEach(s => {
    if (s.jenis_pengajian) jenisSet.add(String(s.jenis_pengajian).trim());
  });
  jenisEl.innerHTML = '<option value="">Semua Jenis Musyawaroh</option>';
  Array.from(jenisSet).sort().forEach(jName => {
    const opt = document.createElement("option");
    opt.value = jName;
    opt.textContent = jName;
    jenisEl.appendChild(opt);
  });
  if (savedJenis) jenisEl.value = savedJenis;

  // Role visibility untuk tombol Tambah Jadwal
  const currentUser = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  const curRoleClean = currentUser ? (currentUser.role || "").trim().toLowerCase() : "";
  const canCreateJadwal = curRoleClean === "admin" || curRoleClean === "operator desa" || curRoleClean === "operator kelompok";
  const addJadwalBtn = document.getElementById("btn-musyawaroh-add-jadwal");
  if (addJadwalBtn) {
    addJadwalBtn.style.display = canCreateJadwal ? "inline-flex" : "none";
  }

  if (!musyawarohFiltersInitialized) {
    musyawarohFiltersInitialized = true;

    bulanEl.addEventListener("change", () => renderMusyawarohModule());
    tahunEl.addEventListener("change", () => renderMusyawarohModule());
    tingkatEl.addEventListener("change", () => {
      const tVal = tingkatEl.value;
      if (tVal === "Tingkat Daerah" || tVal === "Tingkat Desa") {
        kelompokEl.value = "";
        kelompokEl.disabled = true;
      } else {
        kelompokEl.disabled = false;
      }
      renderMusyawarohModule();
    });
    kelompokEl.addEventListener("change", () => renderMusyawarohModule());
    jenisEl.addEventListener("change", () => renderMusyawarohModule());
    if (searchEl) searchEl.addEventListener("input", () => renderMusyawarohModule());

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        const curNow = new Date();
        bulanEl.value = String(curNow.getMonth() + 1);
        tahunEl.value = String(curNow.getFullYear());
        tingkatEl.value = "";
        kelompokEl.value = "";
        kelompokEl.disabled = false;
        jenisEl.value = "";
        if (searchEl) searchEl.value = "";
        renderMusyawarohModule();
      });
    }

    // Event listeners detail peserta
    const pillsContainer = document.getElementById("musy-peserta-status-pills");
    if (pillsContainer) {
      pillsContainer.querySelectorAll(".musy-pill").forEach(btn => {
        btn.addEventListener("click", () => {
          pillsContainer.querySelectorAll(".musy-pill").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          musyawarohSelectedPesertaStatus = btn.getAttribute("data-status") || "hadir";
          renderMusyawarohPesertaTable();
        });
      });
    }

    const pesertaKelEl = document.getElementById("musy-peserta-filter-kelompok");
    if (pesertaKelEl) pesertaKelEl.addEventListener("change", () => renderMusyawarohPesertaTable());
    const pesertaSearchEl = document.getElementById("musy-peserta-search");
    if (pesertaSearchEl) pesertaSearchEl.addEventListener("input", () => renderMusyawarohPesertaTable());
  }
}

function getFilteredMusyawarohSchedules() {
  const allMusy = getAllMusyawarohSchedules();
  const bulanVal = document.getElementById("musyawaroh-filter-bulan")?.value || "";
  const tahunVal = document.getElementById("musyawaroh-filter-tahun")?.value || "";
  const tingkatVal = document.getElementById("musyawaroh-filter-tingkat")?.value || "";
  const kelompokVal = document.getElementById("musyawaroh-filter-kelompok")?.value || "";
  const jenisVal = document.getElementById("musyawaroh-filter-jenis")?.value || "";
  const searchVal = (document.getElementById("musyawaroh-filter-search")?.value || "").trim().toLowerCase();

  return allMusy.filter(s => {
    if (s.tanggal && s.tanggal.length >= 7) {
      const y = String(parseInt(s.tanggal.substring(0, 4), 10));
      const m = String(parseInt(s.tanggal.substring(5, 7), 10));
      if (tahunVal && y !== tahunVal) return false;
      if (bulanVal && m !== bulanVal) return false;
    } else if (tahunVal || bulanVal) {
      return false;
    }

    if (tingkatVal) {
      const st = String(s.tingkat_pengajian || "").trim().toLowerCase();
      if (st !== tingkatVal.toLowerCase()) return false;
    }

    if (kelompokVal) {
      const sk = String(s.kelompok_pengajian || "").trim().toLowerCase();
      if (sk !== kelompokVal.toLowerCase()) return false;
    }

    if (jenisVal) {
      const sj = String(s.jenis_pengajian || "").trim().toLowerCase();
      if (sj !== jenisVal.toLowerCase()) return false;
    }

    if (searchVal) {
      const notulen = getNotulenForSchedule(s.id);
      const materiText = Array.isArray(s.materi_pengajar)
        ? s.materi_pengajar.map(m => `${m.materi || ""} ${m.pengajar_nama || ""}`).join(" ")
        : String(s.materi_pengajar || "");
      const notulenText = notulen
        ? [
            notulen.pimpinan_rapat,
            notulen.notulis,
            notulen.lokasi_detail,
            notulen.catatan_tambahan,
            JSON.stringify(notulen.agenda_list || []),
            JSON.stringify(notulen.poin_pembahasan || []),
            JSON.stringify(notulen.hasil_musyawaroh || [])
          ].join(" ")
        : "";
      const haystack = `${s.jenis_pengajian} ${s.tingkat_pengajian} ${s.kelompok_pengajian} ${s.lokasi || ""} ${materiText} ${notulenText}`.toLowerCase();
      if (!haystack.includes(searchVal)) return false;
    }

    return true;
  });
}

function initMusyawarohModule() {
  const warnEl = document.getElementById("musyawaroh-db-warning");
  if (warnEl) {
    const ready = typeof isMusyawarohTableReady === "function" ? isMusyawarohTableReady() : true;
    warnEl.style.display = ready ? "none" : "block";
  }

  const allMusy = getAllMusyawarohSchedules();
  setupMusyawarohSubtabs();
  initMusyawarohFilters(allMusy);
  initMonitoringHasilFilters(allMusy);
  renderMusyawarohModule();
  renderMonitoringHasilMusyawaroh();
}

function setupMusyawarohSubtabs() {
  const btns = document.querySelectorAll("#section-musyawaroh .card-panel-tabs .tab-btn");
  if (!btns || btns.length === 0 || btns[0].dataset.bound === "true") return;

  btns.forEach(btn => {
    btn.dataset.bound = "true";
    btn.addEventListener("click", e => {
      e.preventDefault();
      const targetSubtab = btn.getAttribute("data-subtab");
      switchMusyawarohSubtab(targetSubtab);
    });
  });
}

function switchMusyawarohSubtab(targetSubtab) {
  const btns = document.querySelectorAll("#section-musyawaroh .card-panel-tabs .tab-btn");
  btns.forEach(b => {
    const isMatch = b.getAttribute("data-subtab") === targetSubtab;
    b.classList.toggle("active", isMatch);
    b.style.borderBottomColor = isMatch ? "var(--primary)" : "transparent";
    b.style.color = isMatch ? "var(--primary)" : "var(--text-secondary)";
    b.style.fontWeight = isMatch ? "600" : "500";
  });

  document.querySelectorAll("#section-musyawaroh .subtab-content").forEach(panel => {
    const isMatch = panel.id === `subtab-${targetSubtab}`;
    panel.style.display = isMatch ? "block" : "none";
    panel.classList.toggle("active-tab", isMatch);
  });

  if (targetSubtab === "musyawaroh-monitoring") {
    renderMonitoringHasilMusyawaroh();
  }
}

function renderMusyawarohModule() {
  const listContainer = document.getElementById("musyawaroh-schedule-list");
  if (!listContainer) return;

  const filtered = getFilteredMusyawarohSchedules();

  // Update KPI labels
  const bulanSel = document.getElementById("musyawaroh-filter-bulan");
  const tahunSel = document.getElementById("musyawaroh-filter-tahun");
  const bulanText = bulanSel && bulanSel.value ? bulanSel.options[bulanSel.selectedIndex].text : "Semua Bulan";
  const tahunText = tahunSel && tahunSel.value ? tahunSel.value : "Semua Tahun";
  const periodeLabelEl = document.getElementById("musy-kpi-periode-label");
  if (periodeLabelEl) periodeLabelEl.textContent = `${bulanText} • ${tahunText}`;

  let cntDaerah = 0, cntDesa = 0, cntKel = 0, cntNotulen = 0, sumPct = 0, countWithTarget = 0;

  filtered.forEach(s => {
    const tk = String(s.tingkat_pengajian || "").toLowerCase();
    if (tk.includes("daerah")) cntDaerah++;
    else if (tk.includes("desa")) cntDesa++;
    else cntKel++;

    if (getNotulenForSchedule(s.id)) cntNotulen++;

    const { stats } = getSessionParticipantsAndAttendance(s);
    if (stats.total > 0) {
      sumPct += stats.pct;
      countWithTarget++;
    }
  });

  document.getElementById("musy-kpi-total").textContent = filtered.length;
  document.getElementById("musy-kpi-tingkat").textContent = `D: ${cntDaerah} | Ds: ${cntDesa} | K: ${cntKel}`;
  document.getElementById("musy-kpi-notulen").textContent = `${cntNotulen} / ${filtered.length}`;
  document.getElementById("musy-kpi-kehadiran").textContent = `${countWithTarget > 0 ? Math.round(sumPct / countWithTarget) : 0}%`;

  if (filtered.length === 0) {
    listContainer.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 30px 15px; color: var(--text-secondary);">
        <i class="fa-solid fa-calendar-xmark" style="font-size: 2rem; margin-bottom: 8px; display: block;"></i>
        Tidak ada jadwal musyawaroh pada periode &amp; filter yang dipilih. Coba ubah filter Bulan, Tahun, atau Tingkatan Musyawaroh.
      </div>
    `;
    musyawarohSelectedId = null;
    document.getElementById("musyawaroh-detail-panel").style.display = "none";
    document.getElementById("musyawaroh-detail-empty").style.display = "block";
    return;
  }

  // Jika belum ada yang dipilih atau item terpilih tidak ada di hasil filter, pilih item pertama otomatis
  if (!musyawarohSelectedId || !filtered.some(s => String(s.id) === String(musyawarohSelectedId))) {
    musyawarohSelectedId = filtered[0].id;
  }

  listContainer.innerHTML = "";
  filtered.forEach(s => {
    const isActive = String(s.id) === String(musyawarohSelectedId);
    const { stats } = getSessionParticipantsAndAttendance(s);
    const notulen = getNotulenForSchedule(s.id);
    const tkLower = String(s.tingkat_pengajian || "").toLowerCase();
    let tingkatBadgeClass = "badge-green";
    if (tkLower.includes("daerah")) tingkatBadgeClass = "badge-purple";
    else if (tkLower.includes("desa")) tingkatBadgeClass = "badge-blue";

    let notulenBadge = `<span class="badge badge-gray" style="font-size:0.7rem;"><i class="fa-regular fa-file"></i> Belum Ada Notulen</span>`;
    if (notulen) {
      if (notulen.status_notulen === "Final") {
        notulenBadge = `<span class="badge badge-green" style="font-size:0.7rem;"><i class="fa-solid fa-check-double"></i> Notulen Final</span>`;
      } else {
        notulenBadge = `<span class="badge badge-yellow" style="font-size:0.7rem;"><i class="fa-solid fa-pen"></i> Draft Notulen</span>`;
      }
    }

    const jamStr = `${String(s.waktu_mulai || "20:00").substring(0, 5)} - ${String(s.waktu_selesai || "21:30").substring(0, 5)} WIB`;
    const lokasiStr = (notulen && notulen.lokasi_detail) || s.lokasi || "Lokasi belum ditentukan";

    const card = document.createElement("div");
    card.className = `musyawaroh-card${isActive ? " active" : ""}`;
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
        <span class="badge ${tingkatBadgeClass}" style="font-size:0.7rem;">${escapeHtmlSafe(s.tingkat_pengajian || "Kelompok")} (${escapeHtmlSafe(s.kelompok_pengajian || "-")})</span>
        ${notulenBadge}
      </div>
      <div style="font-weight: 700; font-size: 0.98rem; color: var(--text-primary);">${escapeHtmlSafe(s.jenis_pengajian || "Musyawaroh")}</div>
      <div style="font-size: 0.8rem; color: var(--text-secondary); display:flex; flex-direction:column; gap:3px;">
        <span><i class="fa-regular fa-calendar" style="width:16px;"></i> ${escapeHtmlSafe(formatTanggalIndoFull(s.tanggal))}</span>
        <span><i class="fa-regular fa-clock" style="width:16px;"></i> ${escapeHtmlSafe(jamStr)}</span>
        <span><i class="fa-solid fa-location-dot" style="width:16px;"></i> ${escapeHtmlSafe(lokasiStr)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px; padding-top:8px; border-top:1px solid var(--border-color); font-size:0.78rem;">
        <span style="color:var(--text-secondary);">Hadir: <strong style="color:var(--primary);">${stats.hadir}/${stats.total}</strong> (${stats.pct}%)</span>
        <span style="color:var(--primary); font-weight:600;">${isActive ? '<i class="fa-solid fa-circle-check"></i> Terpilih' : 'Lihat Detail &rarr;'}</span>
      </div>
    `;
    card.addEventListener("click", () => {
      musyawarohSelectedId = s.id;
      renderMusyawarohModule();
      const detailEl = document.getElementById("musyawaroh-detail-panel");
      if (detailEl) detailEl.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    listContainer.appendChild(card);
  });

  const activeSession = filtered.find(s => String(s.id) === String(musyawarohSelectedId));
  if (activeSession) {
    openMusyawarohDetail(activeSession);
  }
}

function canEditMusyawarohSession(session) {
  const currentUser = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  if (!currentUser) return false;
  const role = (currentUser.role || "").trim().toLowerCase();
  if (role === "admin" || role === "operator desa") return true;
  if (role === "operator kelompok") {
    const tk = String(session.tingkat_pengajian || "").toLowerCase();
    if (tk.includes("daerah") || tk.includes("desa")) return false;
    return String(session.kelompok_pengajian || "").trim().toLowerCase() === String(currentUser.kelompok || "").trim().toLowerCase();
  }
  return false;
}

function openMusyawarohDetail(session) {
  musyawarohCurrentSession = session;
  document.getElementById("musyawaroh-detail-empty").style.display = "none";
  document.getElementById("musyawaroh-detail-panel").style.display = "block";

  const notulen = getNotulenForSchedule(session.id);
  const timeStatus = getSessionTimeStatus(session);

  // Header & Badges
  const tkLower = String(session.tingkat_pengajian || "").toLowerCase();
  const tingkatBadgeEl = document.getElementById("musy-det-tingkat-badge");
  tingkatBadgeEl.textContent = `${session.tingkat_pengajian || "Kelompok"} (${session.kelompok_pengajian || "-"})`;
  tingkatBadgeEl.className = `badge ${tkLower.includes("daerah") ? "badge-purple" : tkLower.includes("desa") ? "badge-blue" : "badge-green"}`;

  const waktuBadgeEl = document.getElementById("musy-det-waktu-badge");
  waktuBadgeEl.textContent = timeStatus.label;
  waktuBadgeEl.className = `badge ${timeStatus.badge}`;

  const notulenBadgeEl = document.getElementById("musy-det-notulen-badge");
  if (!notulen) {
    notulenBadgeEl.textContent = "Notulen Belum Diisi";
    notulenBadgeEl.className = "badge badge-gray";
  } else if (notulen.status_notulen === "Final") {
    notulenBadgeEl.textContent = "Notulen Final";
    notulenBadgeEl.className = "badge badge-green";
  } else {
    notulenBadgeEl.textContent = "Draft Notulen";
    notulenBadgeEl.className = "badge badge-yellow";
  }

  document.getElementById("musy-det-title").textContent = session.jenis_pengajian || "Musyawaroh";
  document.getElementById("musy-det-subtitle").textContent = `${session.tingkat_pengajian || ""} • ${session.kelompok_pengajian || ""} • ${formatTanggalIndoFull(session.tanggal)}`;

  // 1. Info Detail
  document.getElementById("musy-info-tanggal").textContent = formatTanggalIndoFull(session.tanggal);
  const jamMulai = String(session.waktu_mulai || "20:00").substring(0, 5);
  const jamSelesai = String(session.waktu_selesai || "21:30").substring(0, 5);
  document.getElementById("musy-info-jam").textContent = `${jamMulai} - ${jamSelesai} WIB`;
  document.getElementById("musy-info-lokasi").textContent = (notulen && notulen.lokasi_detail) || session.lokasi || "Belum ditentukan";
  document.getElementById("musy-info-penyelenggara").textContent = `${session.tingkat_pengajian || "-"} (${session.kelompok_pengajian || "-"})`;

  const materiList = Array.isArray(session.materi_pengajar) ? session.materi_pengajar : [];
  if (materiList.length > 0) {
    document.getElementById("musy-info-materi").innerHTML = materiList
      .map(m => `• <strong>${escapeHtmlSafe(m.materi || "Agenda")}</strong> (Pemateri/Pimpinan: ${escapeHtmlSafe(m.pengajar_nama || m.pengajar_id || "-")})`)
      .join("<br>");
  } else {
    document.getElementById("musy-info-materi").textContent = "Tidak ada rincian pemateri awal pada jadwal.";
  }

  // 2. Peserta Hadir
  const { rows, stats } = getSessionParticipantsAndAttendance(session);
  musyawarohCurrentPesertaData = rows;

  document.getElementById("musy-cnt-hadir").textContent = stats.hadir;
  document.getElementById("musy-cnt-semua").textContent = stats.total;
  document.getElementById("musy-cnt-fisik").textContent = stats.fisik;
  document.getElementById("musy-cnt-online").textContent = stats.online;
  document.getElementById("musy-cnt-izin").textContent = stats.izin;
  document.getElementById("musy-cnt-alpha").textContent = stats.alpha;

  const statsSummaryEl = document.getElementById("musy-peserta-stats-summary");
  if (statsSummaryEl) {
    statsSummaryEl.innerHTML = `
      <span class="badge badge-green">Hadir: ${stats.hadir}/${stats.total} (${stats.pct}%)</span>
      <span class="badge badge-blue">Online: ${stats.online}</span>
      <span class="badge badge-yellow">Izin: ${stats.izin}</span>
      <span class="badge badge-gray">Belum/Alpha: ${stats.alpha}</span>
    `;
  }

  // Populate Kelompok filter for peserta table
  const pesertaKelEl = document.getElementById("musy-peserta-filter-kelompok");
  if (pesertaKelEl) {
    const prevVal = pesertaKelEl.value;
    const uniqueKel = Array.from(new Set(rows.map(r => r.kelompok).filter(Boolean))).sort();
    pesertaKelEl.innerHTML = '<option value="">Semua Kelompok</option>';
    uniqueKel.forEach(k => {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = k;
      pesertaKelEl.appendChild(opt);
    });
    if (prevVal && uniqueKel.includes(prevVal)) pesertaKelEl.value = prevVal;
  }

  renderMusyawarohPesertaTable();

  // 3. Notulensi Musyawaroh
  populateMusyawarohNotulenForm(session, notulen);
}

function renderMusyawarohPesertaTable() {
  const tbody = document.getElementById("musy-peserta-tbody");
  if (!tbody) return;

  const kelFilter = (document.getElementById("musy-peserta-filter-kelompok")?.value || "").trim().toLowerCase();
  const searchVal = (document.getElementById("musy-peserta-search")?.value || "").trim().toLowerCase();
  const canEdit = musyawarohCurrentSession ? canEditMusyawarohSession(musyawarohCurrentSession) : false;

  const colAksi = document.getElementById("musy-peserta-col-aksi");
  if (colAksi) colAksi.style.display = canEdit ? "" : "none";

  const filteredRows = musyawarohCurrentPesertaData.filter(r => {
    if (musyawarohSelectedPesertaStatus === "hadir") {
      if (r.status !== "Hadir Fisik" && r.status !== "Online") return false;
    } else if (musyawarohSelectedPesertaStatus !== "semua") {
      if (r.status !== musyawarohSelectedPesertaStatus) return false;
    }

    if (kelFilter && r.kelompok.trim().toLowerCase() !== kelFilter) return false;
    if (searchVal) {
      const h = `${r.id_jamaah} ${r.nama} ${r.dapuan} ${r.kelompok}`.toLowerCase();
      if (!h.includes(searchVal)) return false;
    }
    return true;
  });

  if (filteredRows.length === 0) {
    const msg = musyawarohSelectedPesertaStatus === "hadir"
      ? "Belum ada peserta yang tercatat hadir (Fisik/Online) pada musyawaroh ini. Klik tab 'Semua Sasaran' untuk melihat seluruh daftar peserta."
      : "Tidak ada data peserta yang sesuai dengan filter.";
    tbody.innerHTML = `<tr><td colspan="${canEdit ? 8 : 7}" style="text-align:center; padding: 20px; color: var(--text-secondary);">${msg}</td></tr>`;
    return;
  }

  tbody.innerHTML = "";
  filteredRows.forEach((r, idx) => {
    let badgeClass = "badge-gray";
    if (r.status === "Hadir Fisik") badgeClass = "badge-green";
    else if (r.status === "Online") badgeClass = "badge-blue";
    else if (r.status === "Izin") badgeClass = "badge-yellow";

    const quickAksiHtml = canEdit
      ? `<td>
          <select class="select-filter" style="padding: 4px 6px; font-size: 0.75rem;" onchange="quickUpdateMusyawarohPresensi('${escapeHtmlSafe(r.id_jamaah)}', this.value)">
            <option value="Hadir Fisik" ${r.status === "Hadir Fisik" ? "selected" : ""}>Hadir Fisik</option>
            <option value="Online" ${r.status === "Online" ? "selected" : ""}>Online</option>
            <option value="Izin" ${r.status === "Izin" ? "selected" : ""}>Izin</option>
            <option value="Alpha" ${r.status === "Alpha" ? "selected" : ""}>Alpha / Hapus</option>
          </select>
        </td>`
      : "";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td><strong>${escapeHtmlSafe(r.id_jamaah)}</strong></td>
      <td><strong>${escapeHtmlSafe(r.nama)}</strong></td>
      <td>${escapeHtmlSafe(r.kelompok)}</td>
      <td style="font-size: 0.8rem;">${escapeHtmlSafe(r.dapuan)}</td>
      <td><span class="badge ${badgeClass}">${escapeHtmlSafe(r.status)}</span></td>
      <td style="font-size: 0.8rem; color: var(--text-secondary);">${escapeHtmlSafe(r.keterangan || "-")}</td>
      ${quickAksiHtml}
    `;
    tbody.appendChild(tr);
  });
}

function quickUpdateMusyawarohPresensi(jamaahId, newStatus) {
  if (!musyawarohCurrentSession) return;
  let keterangan = "";
  const existing = musyawarohCurrentPesertaData.find(r => r.id_jamaah === jamaahId);
  if (newStatus === "Izin" || newStatus === "Online") {
    const inputKet = prompt(`Masukkan keterangan untuk status ${newStatus}:`, existing?.keterangan || "");
    if (inputKet === null) {
      renderMusyawarohPesertaTable();
      return;
    }
    keterangan = inputKet;
  }

  const currentUser = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  const operatorUsername = currentUser ? currentUser.username : "system";
  if (typeof savePresensiKehadiran === "function") {
    savePresensiKehadiran(
      musyawarohCurrentSession.id,
      [{ id_jamaah: jamaahId, status: newStatus, keterangan }],
      operatorUsername,
      () => {
        if (typeof showToast === "function") showToast(`Kehadiran berhasil diubah menjadi ${newStatus}.`, "success");
        renderMusyawarohModule();
      },
      err => {
        if (typeof showToast === "function") showToast("Gagal memperbarui kehadiran: " + (err?.message || err), "error");
        renderMusyawarohPesertaTable();
      }
    );
  }
}

function populateMusyawarohNotulenForm(session, notulen) {
  const canEdit = canEditMusyawarohSession(session);
  const currentUser = typeof getCurrentUser === "function" ? getCurrentUser() : null;

  // Isi datalist pimpinan rapat dari daftar pengurus/jamaah aktif
  const datalistEl = document.getElementById("musy-pimpinan-datalist");
  if (datalistEl) {
    const allJamaah = typeof getJamaahList === "function" ? (getJamaahList() || []) : [];
    const pengurusIds = new Set((typeof getPengurusList === "function" ? (getPengurusList() || []) : []).map(p => p.jamaah_id));
    const candidates = allJamaah.filter(j => pengurusIds.has(j.id));
    datalistEl.innerHTML = candidates
      .map(j => `<option value="${escapeHtmlSafe(j.namaLengkap)}">${escapeHtmlSafe(j.kelompokPengajian || "")}</option>`)
      .join("");
  }

  const materiList = Array.isArray(session.materi_pengajar) ? session.materi_pengajar : [];
  const defaultPimpinan = materiList.length > 0 ? (materiList[0].pengajar_nama || materiList[0].pengajar_id || "") : "";
  const defaultAgenda = materiList.map(m => m.materi).filter(Boolean);

  document.getElementById("musy-notulen-pimpinan").value = notulen ? (notulen.pimpinan_rapat || "") : defaultPimpinan;
  document.getElementById("musy-notulen-notulis").value = notulen ? (notulen.notulis || "") : (currentUser?.username || "");
  document.getElementById("musy-notulen-lokasi").value = notulen ? (notulen.lokasi_detail || session.lokasi || "") : (session.lokasi || "");
  document.getElementById("musy-notulen-status").value = notulen ? (notulen.status_notulen || "Draft") : "Draft";
  document.getElementById("musy-notulen-catatan").value = notulen ? (notulen.catatan_tambahan || "") : "";
  document.getElementById("musy-notulen-lampiran").value = notulen ? (notulen.lampiran_url || "") : "";

  const metaEl = document.getElementById("musy-notulen-meta");
  if (metaEl) {
    if (notulen && notulen.updated_at) {
      const tglUbah = new Date(notulen.updated_at).toLocaleString("id-ID");
      metaEl.textContent = `Terakhir disimpan oleh ${notulen.updated_by || "-"} pada ${tglUbah}${notulen._localOnly ? " (Cache Lokal)" : ""}`;
    } else {
      metaEl.textContent = "Notulensi belum dibuat untuk musyawaroh ini";
    }
  }

  // Render Agenda rows
  const agendaContainer = document.getElementById("musy-agenda-container");
  agendaContainer.innerHTML = "";
  const agendas = notulen && Array.isArray(notulen.agenda_list) && notulen.agenda_list.length > 0
    ? notulen.agenda_list
    : (defaultAgenda.length > 0 ? defaultAgenda : [""]);
  agendas.forEach(item => addMusyawarohAgendaRow(typeof item === "string" ? item : (item?.judul || "")));

  // Render Poin Pembahasan rows
  const poinContainer = document.getElementById("musy-poin-container");
  poinContainer.innerHTML = "";
  const poins = notulen && Array.isArray(notulen.poin_pembahasan) && notulen.poin_pembahasan.length > 0
    ? notulen.poin_pembahasan
    : [{ topik: "", uraian: "" }];
  poins.forEach(p => addMusyawarohPoinRow(p?.topik || "", p?.uraian || ""));

  // Render Hasil Musyawaroh rows
  const hasilContainer = document.getElementById("musy-hasil-container");
  hasilContainer.innerHTML = "";
  const hasils = notulen && Array.isArray(notulen.hasil_musyawaroh) && notulen.hasil_musyawaroh.length > 0
    ? notulen.hasil_musyawaroh
    : [{ kategori: "Umum", hasil: "", pic: "", deadline: "", status: "Disepakati" }];
  hasils.forEach(h => addMusyawarohHasilRow(h));

  // Apply RBAC read-only mode
  const formEl = document.getElementById("musyawaroh-notulen-form");
  if (formEl) {
    formEl.querySelectorAll("input, textarea, select").forEach(el => {
      el.disabled = !canEdit;
    });
    formEl.querySelectorAll(".musy-edit-only").forEach(btn => {
      btn.style.display = canEdit ? "" : "none";
    });
  }

  const accessInfoEl = document.getElementById("musy-notulen-access-info");
  if (accessInfoEl) {
    accessInfoEl.innerHTML = canEdit
      ? '<span style="color:#10b981;"><i class="fa-solid fa-pen-to-square"></i> Mode Edit Aktif — Anda memiliki izin mengisi &amp; mengesahkan notulensi ini.</span>'
      : '<span style="color:#f59e0b;"><i class="fa-solid fa-lock"></i> Mode Read-only — Anda hanya dapat melihat notulensi untuk tingkat/kelompok ini.</span>';
  }
}

function addMusyawarohAgendaRow(val = "") {
  const container = document.getElementById("musy-agenda-container");
  if (!container) return;
  const row = document.createElement("div");
  row.className = "musy-dynamic-row";
  row.innerHTML = `
    <input type="text" class="musy-agenda-input" placeholder="Tulis pokok agenda musyawaroh..." value="${escapeHtmlSafe(val)}" style="flex: 1;">
    <button type="button" class="btn-icon delete musy-edit-only" title="Hapus Agenda" onclick="this.parentElement.remove()"><i class="fa-solid fa-trash"></i></button>
  `;
  container.appendChild(row);
}

function addMusyawarohPoinRow(topik = "", uraian = "") {
  const container = document.getElementById("musy-poin-container");
  if (!container) return;
  const row = document.createElement("div");
  row.className = "musy-dynamic-row";
  row.style.flexWrap = "wrap";
  row.innerHTML = `
    <input type="text" class="musy-poin-topik" placeholder="Topik / Bidang Pembahasan" value="${escapeHtmlSafe(topik)}" style="flex: 1; min-width: 180px;">
    <textarea class="musy-poin-uraian" rows="2" placeholder="Uraian poin pembahasan musyawaroh..." style="flex: 2; min-width: 240px;">${escapeHtmlSafe(uraian)}</textarea>
    <button type="button" class="btn-icon delete musy-edit-only" title="Hapus Poin" onclick="this.parentElement.remove()"><i class="fa-solid fa-trash"></i></button>
  `;
  container.appendChild(row);
}

function addMusyawarohHasilRow(data = {}) {
  const container = document.getElementById("musy-hasil-container");
  if (!container) return;
  const statusVal = data.status || "Belum Terlaksana";
  const row = document.createElement("div");
  row.className = "musy-dynamic-row";
  row.style.flexWrap = "wrap";
  row.dataset.catatanEvaluasi = data.catatan_evaluasi || "";
  row.dataset.updatedAt = data.updated_at || "";
  row.dataset.updatedBy = data.updated_by || "";
  row.innerHTML = `
    <input type="text" class="musy-hasil-kategori" placeholder="Kategori (KBM/Keuangan/Umum)" value="${escapeHtmlSafe(data.kategori || "Umum")}" style="width: 150px;">
    <textarea class="musy-hasil-isi" rows="2" placeholder="Hasil keputusan musyawaroh..." style="flex: 2; min-width: 230px;">${escapeHtmlSafe(data.hasil || "")}</textarea>
    <input type="text" class="musy-hasil-pic" placeholder="PIC / Penanggung Jawab" value="${escapeHtmlSafe(data.pic || "")}" style="width: 150px;">
    <input type="date" class="musy-hasil-deadline" title="Target Selesai" value="${escapeHtmlSafe(data.deadline || "")}" style="width: 135px;">
    <select class="musy-hasil-status" style="width: 165px;">
      <option value="Belum Terlaksana" ${statusVal === "Belum Terlaksana" ? "selected" : ""}>Belum Terlaksana</option>
      <option value="Dalam Proses" ${statusVal === "Dalam Proses" ? "selected" : ""}>Dalam Proses</option>
      <option value="Sudah Dilaksanakan" ${statusVal === "Sudah Dilaksanakan" || statusVal === "Selesai" ? "selected" : ""}>Sudah Dilaksanakan</option>
      <option value="Perlu Dievaluasi" ${statusVal === "Perlu Dievaluasi" ? "selected" : ""}>Perlu Dievaluasi</option>
      <option value="Ditunda" ${statusVal === "Ditunda" ? "selected" : ""}>Ditunda</option>
      <option value="Disepakati" ${statusVal === "Disepakati" ? "selected" : ""}>Disepakati</option>
    </select>
    <button type="button" class="btn-icon delete musy-edit-only" title="Hapus Hasil" onclick="this.parentElement.remove()"><i class="fa-solid fa-trash"></i></button>
  `;
  container.appendChild(row);
}

function collectNotulenFormData() {
  const agendaList = [];
  document.querySelectorAll("#musy-agenda-container .musy-agenda-input").forEach(el => {
    const v = el.value.trim();
    if (v) agendaList.push(v);
  });

  const poinPembahasan = [];
  document.querySelectorAll("#musy-poin-container .musy-dynamic-row").forEach(row => {
    const topik = row.querySelector(".musy-poin-topik")?.value.trim() || "";
    const uraian = row.querySelector(".musy-poin-uraian")?.value.trim() || "";
    if (topik || uraian) poinPembahasan.push({ topik, uraian });
  });

  const hasilMusyawaroh = [];
  document.querySelectorAll("#musy-hasil-container .musy-dynamic-row").forEach(row => {
    const kategori = row.querySelector(".musy-hasil-kategori")?.value.trim() || "Umum";
    const hasil = row.querySelector(".musy-hasil-isi")?.value.trim() || "";
    const pic = row.querySelector(".musy-hasil-pic")?.value.trim() || "";
    const deadline = row.querySelector(".musy-hasil-deadline")?.value || "";
    const status = row.querySelector(".musy-hasil-status")?.value || "Belum Terlaksana";
    if (hasil) {
      hasilMusyawaroh.push({
        kategori,
        hasil,
        pic,
        deadline,
        status,
        catatan_evaluasi: row.dataset.catatanEvaluasi || "",
        updated_at: row.dataset.updatedAt || "",
        updated_by: row.dataset.updatedBy || ""
      });
    }
  });

  const existing = musyawarohCurrentSession ? getNotulenForSchedule(musyawarohCurrentSession.id) : null;
  return {
    id: existing?.id || null,
    id_pengajian: musyawarohCurrentSession?.id,
    pimpinan_rapat: document.getElementById("musy-notulen-pimpinan")?.value.trim() || "",
    notulis: document.getElementById("musy-notulen-notulis")?.value.trim() || "",
    lokasi_detail: document.getElementById("musy-notulen-lokasi")?.value.trim() || "",
    agenda_list: agendaList,
    poin_pembahasan: poinPembahasan,
    catatan_tambahan: document.getElementById("musy-notulen-catatan")?.value.trim() || "",
    hasil_musyawaroh: hasilMusyawaroh,
    lampiran_url: document.getElementById("musy-notulen-lampiran")?.value.trim() || "",
    status_notulen: document.getElementById("musy-notulen-status")?.value || "Draft"
  };
}

function saveCurrentMusyawarohNotulen() {
  if (!musyawarohCurrentSession) return;
  if (!canEditMusyawarohSession(musyawarohCurrentSession)) {
    if (typeof showToast === "function") showToast("Anda tidak memiliki akses untuk mengubah notulensi ini.", "error");
    return;
  }

  const payload = collectNotulenFormData();
  const btn = document.getElementById("btn-save-musyawaroh-notulen");
  const oldHtml = btn ? btn.innerHTML : "";
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';
  }

  const currentUser = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  const operatorUsername = currentUser ? currentUser.username : "system";

  saveMusyawarohNotulen(
    payload,
    operatorUsername,
    saved => {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = oldHtml;
      }
      if (typeof showToast === "function") {
        showToast(
          saved?._localOnly
            ? "Notulensi disimpan ke cache lokal (tabel Supabase belum dibuat)."
            : "Notulensi musyawaroh berhasil disimpan!",
          saved?._localOnly ? "info" : "success"
        );
      }
      initMusyawarohModule();
    },
    err => {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = oldHtml;
      }
      if (typeof showToast === "function") showToast("Gagal menyimpan notulensi: " + (err?.message || err), "error");
    }
  );
}

function printMusyawarohPDF() {
  if (!musyawarohCurrentSession) return;
  const s = musyawarohCurrentSession;
  const formData = collectNotulenFormData();
  const { rows, stats } = getSessionParticipantsAndAttendance(s);
  const hadirRows = rows.filter(r => r.status === "Hadir Fisik" || r.status === "Online");

  const container = document.getElementById("musyawaroh-print-container");
  if (!container) return;

  const jamStr = `${String(s.waktu_mulai || "20:00").substring(0, 5)} - ${String(s.waktu_selesai || "21:30").substring(0, 5)} WIB`;
  const agendaHtml = formData.agenda_list.length > 0
    ? `<ol style="margin:4px 0 0 18px; padding:0;">${formData.agenda_list.map(a => `<li>${escapeHtmlSafe(a)}</li>`).join("")}</ol>`
    : "<p style='margin:4px 0; color:#6b7280;'>-</p>";

  const poinHtml = formData.poin_pembahasan.length > 0
    ? `<table><thead><tr><th style="width:30px;">No</th><th style="width:200px;">Topik / Bidang</th><th>Poin Pembahasan</th></tr></thead><tbody>${formData.poin_pembahasan
        .map((p, i) => `<tr><td style="text-align:center;">${i + 1}</td><td><strong>${escapeHtmlSafe(p.topik || "-")}</strong></td><td>${escapeHtmlSafe(p.uraian || "-").replace(/\n/g, "<br>")}</td></tr>`)
        .join("")}</tbody></table>`
    : "<p style='margin:4px 0; color:#6b7280;'>Belum ada poin pembahasan.</p>";

  const hasilHtml = formData.hasil_musyawaroh.length > 0
    ? `<table><thead><tr><th style="width:30px;">No</th><th style="width:110px;">Kategori</th><th>Hasil / Keputusan Musyawaroh</th><th style="width:120px;">PIC</th><th style="width:90px;">Target</th><th style="width:85px;">Status</th></tr></thead><tbody>${formData.hasil_musyawaroh
        .map((h, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${escapeHtmlSafe(h.kategori)}</td><td>${escapeHtmlSafe(h.hasil).replace(/\n/g, "<br>")}</td><td>${escapeHtmlSafe(h.pic || "-")}</td><td style="text-align:center;">${escapeHtmlSafe(h.deadline || "-")}</td><td style="text-align:center;"><strong>${escapeHtmlSafe(h.status)}</strong></td></tr>`)
        .join("")}</tbody></table>`
    : "<p style='margin:4px 0; color:#6b7280;'>Belum ada hasil keputusan tercatat.</p>";

  const pesertaHtml = hadirRows.length > 0
    ? `<table><thead><tr><th style="width:30px;">No</th><th style="width:70px;">ID</th><th>Nama Lengkap</th><th style="width:130px;">Kelompok</th><th>Dapuan / Jabatan</th><th style="width:90px;">Kehadiran</th></tr></thead><tbody>${hadirRows
        .map((r, i) => `<tr><td style="text-align:center;">${i + 1}</td><td style="text-align:center;">${escapeHtmlSafe(r.id_jamaah)}</td><td><strong>${escapeHtmlSafe(r.nama)}</strong></td><td>${escapeHtmlSafe(r.kelompok)}</td><td>${escapeHtmlSafe(r.dapuan)}</td><td style="text-align:center;">${escapeHtmlSafe(r.status)}</td></tr>`)
        .join("")}</tbody></table>`
    : "<p style='margin:4px 0; color:#6b7280;'>Belum ada peserta tercatat hadir.</p>";

  container.innerHTML = `
    <div style="font-family: Arial, sans-serif; color: #111827;">
      <div style="border-bottom: 2px solid #047857; padding-bottom: 8px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end;">
        <div>
          <h2 style="margin: 0; color: #047857; font-size: 14pt;">BERITA ACARA &amp; NOTULENSI MUSYAWAROH</h2>
          <div style="font-size: 9pt; color: #4b5563; font-weight: 600;">AJI - Yayasan Assalam Barokah Jamiul Huda</div>
        </div>
        <div style="text-align: right; font-size: 8.5pt; color: #4b5563;">
          Status Notulen: <strong>${escapeHtmlSafe(formData.status_notulen)}</strong>
        </div>
      </div>

      <table style="margin-bottom: 12px;">
        <tbody>
          <tr><td style="width:150px; background:#f8fafc;"><strong>Jenis Musyawaroh</strong></td><td>${escapeHtmlSafe(s.jenis_pengajian || "-")}</td><td style="width:130px; background:#f8fafc;"><strong>Tingkat / Kelompok</strong></td><td>${escapeHtmlSafe(s.tingkat_pengajian || "-")} (${escapeHtmlSafe(s.kelompok_pengajian || "-")})</td></tr>
          <tr><td style="background:#f8fafc;"><strong>Hari / Tanggal</strong></td><td>${escapeHtmlSafe(formatTanggalIndoFull(s.tanggal))}</td><td style="background:#f8fafc;"><strong>Waktu</strong></td><td>${escapeHtmlSafe(jamStr)}</td></tr>
          <tr><td style="background:#f8fafc;"><strong>Lokasi / Tempat</strong></td><td>${escapeHtmlSafe(formData.lokasi_detail || s.lokasi || "-")}</td><td style="background:#f8fafc;"><strong>Kehadiran Peserta</strong></td><td>${stats.hadir}/${stats.total} Hadir (${stats.pct}%) — Fisik: ${stats.fisik}, Online: ${stats.online}, Izin: ${stats.izin}</td></tr>
          <tr><td style="background:#f8fafc;"><strong>Pimpinan Rapat</strong></td><td>${escapeHtmlSafe(formData.pimpinan_rapat || "-")}</td><td style="background:#f8fafc;"><strong>Notulis</strong></td><td>${escapeHtmlSafe(formData.notulis || "-")}</td></tr>
        </tbody>
      </table>

      <h4 style="margin: 10px 0 4px 0; color: #047857;">A. Agenda Musyawaroh</h4>
      ${agendaHtml}

      <h4 style="margin: 12px 0 4px 0; color: #047857;">B. Poin-Poin Pembahasan Musyawaroh</h4>
      ${poinHtml}
      ${formData.catatan_tambahan ? `<p style="margin-top:6px; font-size:8.5pt;"><strong>Catatan Tambahan:</strong> ${escapeHtmlSafe(formData.catatan_tambahan).replace(/\n/g, "<br>")}</p>` : ""}

      <h4 style="margin: 12px 0 4px 0; color: #047857;">C. Hasil &amp; Keputusan Musyawaroh</h4>
      ${hasilHtml}

      <h4 style="margin: 12px 0 4px 0; color: #047857;">D. Daftar Peserta Hadir (${hadirRows.length} Orang)</h4>
      ${pesertaHtml}

      <div style="margin-top: 24px; display: flex; justify-content: space-between; font-size: 9pt; page-break-inside: avoid;">
        <div style="text-align: center; width: 220px;">
          <div>Pimpinan Musyawaroh,</div>
          <div style="height: 55px;"></div>
          <div style="border-bottom: 1px solid #111827; width: 180px; margin: 0 auto;"></div>
          <div style="margin-top: 4px; font-weight: 700;">${escapeHtmlSafe(formData.pimpinan_rapat || "( .......................... )")}</div>
        </div>
        <div style="text-align: center; width: 220px;">
          <div>Notulis,</div>
          <div style="height: 55px;"></div>
          <div style="border-bottom: 1px solid #111827; width: 180px; margin: 0 auto;"></div>
          <div style="margin-top: 4px; font-weight: 700;">${escapeHtmlSafe(formData.notulis || "( .......................... )")}</div>
        </div>
      </div>
    </div>
  `;

  document.body.classList.remove("printing-laporan-bulanan", "printing-rapor-santri", "printing-jamaah");
  document.body.classList.add("printing-musyawaroh");

  const cleanup = () => {
    document.body.classList.remove("printing-musyawaroh");
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}

function exportMusyawarohExcel() {
  if (!musyawarohCurrentSession) return;
  const s = musyawarohCurrentSession;
  const formData = collectNotulenFormData();
  const { rows, stats } = getSessionParticipantsAndAttendance(s);

  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="UTF-8">
      <style>
        table { border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; margin-bottom: 16px; }
        th { background-color: #059669; color: white; border: 1px solid #94a3b8; padding: 6px; font-weight: bold; }
        td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: top; }
        h2, h3 { color: #047857; }
      </style>
    </head>
    <body>
      <h2>NOTULENSI &amp; KEHADIRAN MUSYAWAROH</h2>
      <p><b>Jenis:</b> ${escapeHtmlSafe(s.jenis_pengajian)} | <b>Tingkat:</b> ${escapeHtmlSafe(s.tingkat_pengajian)} (${escapeHtmlSafe(s.kelompok_pengajian)}) | <b>Tanggal:</b> ${escapeHtmlSafe(formatTanggalIndoFull(s.tanggal))}</p>
      <p><b>Lokasi:</b> ${escapeHtmlSafe(formData.lokasi_detail || s.lokasi || "-")} | <b>Pimpinan:</b> ${escapeHtmlSafe(formData.pimpinan_rapat || "-")} | <b>Notulis:</b> ${escapeHtmlSafe(formData.notulis || "-")}</p>
      <p><b>Kehadiran:</b> ${stats.hadir}/${stats.total} Hadir (${stats.pct}%) — Fisik: ${stats.fisik}, Online: ${stats.online}, Izin: ${stats.izin}, Belum: ${stats.alpha}</p>

      <h3>1. Agenda Musyawaroh</h3>
      <table><thead><tr><th>No</th><th>Agenda</th></tr></thead><tbody>
        ${formData.agenda_list.map((a, i) => `<tr><td>${i + 1}</td><td>${escapeHtmlSafe(a)}</td></tr>`).join("")}
      </tbody></table>

      <h3>2. Poin-Poin Pembahasan</h3>
      <table><thead><tr><th>No</th><th>Topik</th><th>Uraian</th></tr></thead><tbody>
        ${formData.poin_pembahasan.map((p, i) => `<tr><td>${i + 1}</td><td>${escapeHtmlSafe(p.topik)}</td><td>${escapeHtmlSafe(p.uraian)}</td></tr>`).join("")}
      </tbody></table>
      ${formData.catatan_tambahan ? `<p><b>Catatan Tambahan:</b> ${escapeHtmlSafe(formData.catatan_tambahan)}</p>` : ""}

      <h3>3. Hasil &amp; Keputusan Musyawaroh</h3>
      <table><thead><tr><th>No</th><th>Kategori</th><th>Hasil Keputusan</th><th>PIC</th><th>Target</th><th>Status</th></tr></thead><tbody>
        ${formData.hasil_musyawaroh.map((h, i) => `<tr><td>${i + 1}</td><td>${escapeHtmlSafe(h.kategori)}</td><td>${escapeHtmlSafe(h.hasil)}</td><td>${escapeHtmlSafe(h.pic)}</td><td>${escapeHtmlSafe(h.deadline)}</td><td>${escapeHtmlSafe(h.status)}</td></tr>`).join("")}
      </tbody></table>

      <h3>4. Daftar Peserta Musyawaroh</h3>
      <table><thead><tr><th>No</th><th>ID</th><th>Nama Lengkap</th><th>Kelompok</th><th>Dapuan / Jabatan</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>
        ${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${escapeHtmlSafe(r.id_jamaah)}</td><td>${escapeHtmlSafe(r.nama)}</td><td>${escapeHtmlSafe(r.kelompok)}</td><td>${escapeHtmlSafe(r.dapuan)}</td><td>${escapeHtmlSafe(r.status)}</td><td>${escapeHtmlSafe(r.keterangan)}</td></tr>`).join("")}
      </tbody></table>
    </body>
    </html>
  `;

  const blob = new Blob(["\ufeff", html], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Musyawaroh_${(s.jenis_pengajian || "Notulen").replace(/[^a-zA-Z0-9]/g, "_")}_${s.tanggal || "export"}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportRekapMusyawarohExcel() {
  const filtered = getFilteredMusyawarohSchedules();
  if (filtered.length === 0) {
    if (typeof showToast === "function") showToast("Tidak ada jadwal musyawaroh untuk diekspor.", "warning");
    return;
  }

  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="UTF-8"><style>
      table { border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; }
      th { background-color: #059669; color: white; border: 1px solid #94a3b8; padding: 6px; }
      td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: top; }
    </style></head>
    <body>
      <h2>REKAPITULASI KEGIATAN MUSYAWAROH - AJI</h2>
      <table>
        <thead>
          <tr><th>No</th><th>Tanggal</th><th>Waktu</th><th>Jenis Musyawaroh</th><th>Tingkat</th><th>Kelompok</th><th>Lokasi</th><th>Hadir</th><th>Target</th><th>% Hadir</th><th>Status Notulen</th><th>Ringkasan Hasil</th></tr>
        </thead>
        <tbody>
  `;

  filtered.forEach((s, i) => {
    const { stats } = getSessionParticipantsAndAttendance(s);
    const notulen = getNotulenForSchedule(s.id);
    const hasilTxt = notulen && Array.isArray(notulen.hasil_musyawaroh)
      ? notulen.hasil_musyawaroh.map((h, idx) => `${idx + 1}. ${h.hasil}`).join(" | ")
      : "-";
    html += `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtmlSafe(s.tanggal)}</td>
        <td>${escapeHtmlSafe(String(s.waktu_mulai || "").substring(0, 5))} - ${escapeHtmlSafe(String(s.waktu_selesai || "").substring(0, 5))}</td>
        <td>${escapeHtmlSafe(s.jenis_pengajian)}</td>
        <td>${escapeHtmlSafe(s.tingkat_pengajian)}</td>
        <td>${escapeHtmlSafe(s.kelompok_pengajian)}</td>
        <td>${escapeHtmlSafe((notulen && notulen.lokasi_detail) || s.lokasi || "-")}</td>
        <td>${stats.hadir}</td>
        <td>${stats.total}</td>
        <td>${stats.pct}%</td>
        <td>${notulen ? escapeHtmlSafe(notulen.status_notulen) : "Belum Diisi"}</td>
        <td>${escapeHtmlSafe(hasilTxt)}</td>
      </tr>
    `;
  });

  html += "</tbody></table></body></html>";
  const blob = new Blob(["\ufeff", html], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Rekap_Musyawaroh_AJI_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function openShortcutJadwalMusyawaroh() {
  if (typeof openAddJadwalModal === "function") {
    openAddJadwalModal();
    setTimeout(() => {
      const jenisSel = document.getElementById("jadwal-form-jenis");
      if (jenisSel) {
        const musyOption = Array.from(jenisSel.options).find(opt => isMusyawarohJenis(opt.value));
        if (musyOption) {
          jenisSel.value = musyOption.value;
          jenisSel.dispatchEvent(new Event("change"));
        }
      }
    }, 100);
  } else {
    if (typeof showToast === "function") showToast("Silakan buat jadwal melalui menu Manajemen Kegiatan.", "info");
  }
}

// ====================================================================
// TAB 2: MONITORING HASIL MUSYAWAROH
// ====================================================================
let monitoringFiltersBound = false;

function normalizeHasilStatusLabel(rawStatus) {
  if (rawStatus === "Selesai") return "Sudah Dilaksanakan";
  return rawStatus || "Belum Terlaksana";
}

function getHasilStatusBadgeHtml(statusRaw) {
  const s = normalizeHasilStatusLabel(statusRaw);
  if (s === "Sudah Dilaksanakan") {
    return `<span class="badge badge-green"><i class="fa-solid fa-check"></i> Sudah Dilaksanakan</span>`;
  }
  if (s === "Dalam Proses") {
    return `<span class="badge badge-blue"><i class="fa-solid fa-spinner"></i> Dalam Proses</span>`;
  }
  if (s === "Perlu Dievaluasi") {
    return `<span class="badge badge-red"><i class="fa-solid fa-triangle-exclamation"></i> Perlu Dievaluasi</span>`;
  }
  if (s === "Ditunda") {
    return `<span class="badge badge-gray"><i class="fa-solid fa-pause"></i> Ditunda</span>`;
  }
  if (s === "Disepakati") {
    return `<span class="badge badge-yellow"><i class="fa-solid fa-handshake"></i> Disepakati</span>`;
  }
  return `<span class="badge badge-yellow"><i class="fa-regular fa-clock"></i> Belum Terlaksana</span>`;
}

function initMonitoringHasilFilters(schedules) {
  const bulanEl = document.getElementById("musy-mon-filter-bulan");
  const tahunEl = document.getElementById("musy-mon-filter-tahun");
  const tingkatEl = document.getElementById("musy-mon-filter-tingkat");
  const kelEl = document.getElementById("musy-mon-filter-kelompok");
  const statusEl = document.getElementById("musy-mon-filter-status");
  const searchEl = document.getElementById("musy-mon-filter-search");
  const resetBtn = document.getElementById("btn-musy-mon-reset");

  if (!bulanEl || !tahunEl || !tingkatEl || !kelEl || !statusEl) return;

  const currentYear = String(new Date().getFullYear());
  const savedYear = tahunEl.value;
  const yearsSet = new Set([parseInt(currentYear, 10)]);
  schedules.forEach(s => {
    if (s.tanggal && s.tanggal.length >= 4) {
      const y = parseInt(s.tanggal.substring(0, 4), 10);
      if (!isNaN(y)) yearsSet.add(y);
    }
  });
  tahunEl.innerHTML = '<option value="">Semua Tahun</option>';
  Array.from(yearsSet).sort((a, b) => b - a).forEach(y => {
    const opt = document.createElement("option");
    opt.value = String(y);
    opt.textContent = String(y);
    tahunEl.appendChild(opt);
  });
  if (!monitoringFiltersBound) {
    bulanEl.value = ""; // Default Semua Bulan agar keputusan bulan lalu tetap terpantau
    tahunEl.value = currentYear;
  } else if (savedYear) {
    tahunEl.value = savedYear;
  }

  const savedKel = kelEl.value;
  kelEl.innerHTML = '<option value="">Semua Kelompok</option>';
  const kelList = typeof getKelompokList === "function" ? getKelompokList() : [];
  kelList.forEach(k => {
    const clean = String(k || "").trim();
    if (clean) {
      const opt = document.createElement("option");
      opt.value = clean;
      opt.textContent = clean;
      kelEl.appendChild(opt);
    }
  });
  if (savedKel) kelEl.value = savedKel;

  if (!monitoringFiltersBound) {
    monitoringFiltersBound = true;
    bulanEl.addEventListener("change", () => renderMonitoringHasilMusyawaroh());
    tahunEl.addEventListener("change", () => renderMonitoringHasilMusyawaroh());
    tingkatEl.addEventListener("change", () => {
      if (tingkatEl.value === "Tingkat Daerah" || tingkatEl.value === "Tingkat Desa") {
        kelEl.value = "";
        kelEl.disabled = true;
      } else {
        kelEl.disabled = false;
      }
      renderMonitoringHasilMusyawaroh();
    });
    kelEl.addEventListener("change", () => renderMonitoringHasilMusyawaroh());
    statusEl.addEventListener("change", () => renderMonitoringHasilMusyawaroh());
    if (searchEl) searchEl.addEventListener("input", () => renderMonitoringHasilMusyawaroh());
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        bulanEl.value = "";
        tahunEl.value = currentYear;
        tingkatEl.value = "";
        kelEl.value = "";
        kelEl.disabled = false;
        statusEl.value = "";
        if (searchEl) searchEl.value = "";
        renderMonitoringHasilMusyawaroh();
      });
    }
  }
}

function getAllMonitoringHasilItems() {
  const schedules = getAllMusyawarohSchedules();
  const bulanVal = document.getElementById("musy-mon-filter-bulan")?.value || "";
  const tahunVal = document.getElementById("musy-mon-filter-tahun")?.value || "";
  const tingkatVal = document.getElementById("musy-mon-filter-tingkat")?.value || "";
  const kelVal = document.getElementById("musy-mon-filter-kelompok")?.value || "";
  const statusVal = document.getElementById("musy-mon-filter-status")?.value || "";
  const searchVal = (document.getElementById("musy-mon-filter-search")?.value || "").trim().toLowerCase();

  const items = [];
  schedules.forEach(s => {
    if (s.tanggal && s.tanggal.length >= 7) {
      const y = String(parseInt(s.tanggal.substring(0, 4), 10));
      const m = String(parseInt(s.tanggal.substring(5, 7), 10));
      if (tahunVal && y !== tahunVal) return;
      if (bulanVal && m !== bulanVal) return;
    } else if (tahunVal || bulanVal) {
      return;
    }

    if (tingkatVal && String(s.tingkat_pengajian || "").trim().toLowerCase() !== tingkatVal.toLowerCase()) return;
    if (kelVal && String(s.kelompok_pengajian || "").trim().toLowerCase() !== kelVal.toLowerCase()) return;

    const notulen = getNotulenForSchedule(s.id);
    if (!notulen || !Array.isArray(notulen.hasil_musyawaroh) || notulen.hasil_musyawaroh.length === 0) return;

    notulen.hasil_musyawaroh.forEach((h, idx) => {
      if (!h || !h.hasil) return;
      const normStatus = normalizeHasilStatusLabel(h.status);
      if (statusVal && normStatus !== statusVal) return;

      if (searchVal) {
        const hay = `${s.jenis_pengajian} ${s.kelompok_pengajian} ${h.kategori || ""} ${h.hasil} ${h.pic || ""} ${h.catatan_evaluasi || ""}`.toLowerCase();
        if (!hay.includes(searchVal)) return;
      }

      items.push({
        session: s,
        notulen,
        index: idx,
        kategori: h.kategori || "Umum",
        hasil: h.hasil,
        pic: h.pic || "",
        deadline: h.deadline || "",
        status: normStatus,
        catatan_evaluasi: h.catatan_evaluasi || "",
        updated_at: h.updated_at || notulen.updated_at || "",
        updated_by: h.updated_by || notulen.updated_by || ""
      });
    });
  });

  return items;
}

function renderMonitoringHasilMusyawaroh() {
  const tbody = document.getElementById("musy-mon-tbody");
  if (!tbody) return;

  const items = getAllMonitoringHasilItems();
  const todayStr = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

  let cntSudah = 0, cntBelum = 0, cntEvaluasi = 0;
  items.forEach(it => {
    if (it.status === "Sudah Dilaksanakan") cntSudah++;
    else if (it.status === "Perlu Dievaluasi" || it.status === "Ditunda") cntEvaluasi++;
    else cntBelum++;
  });

  const pct = items.length > 0 ? Math.round((cntSudah / items.length) * 100) : 0;
  document.getElementById("musy-mon-kpi-total").textContent = items.length;
  document.getElementById("musy-mon-kpi-sudah").textContent = cntSudah;
  document.getElementById("musy-mon-kpi-belum").textContent = cntBelum;
  document.getElementById("musy-mon-kpi-evaluasi").textContent = cntEvaluasi;
  const pctEl = document.getElementById("musy-mon-kpi-pct");
  if (pctEl) pctEl.textContent = `${pct}% Terealisasi`;

  if (items.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; padding: 28px; color: var(--text-secondary);">
          <i class="fa-solid fa-clipboard-list" style="font-size: 1.8rem; margin-bottom: 8px; display: block;"></i>
          Belum ada data hasil / keputusan musyawaroh yang sesuai filter. Isi poin <strong>Hasil &amp; Keputusan Musyawaroh</strong> pada Tab 1 terlebih dahulu.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = "";
  items.forEach((it, idx) => {
    const s = it.session;
    const canEdit = canEditMusyawarohSession(s);
    const tkLower = String(s.tingkat_pengajian || "").toLowerCase();
    const tkBadge = tkLower.includes("daerah") ? "badge-purple" : tkLower.includes("desa") ? "badge-blue" : "badge-green";

    const isOverdue = it.deadline && it.deadline < todayStr && it.status !== "Sudah Dilaksanakan";
    const deadlineHtml = it.deadline
      ? `<div style="font-size:0.75rem; margin-top:3px; color:${isOverdue ? "#ef4444" : "var(--text-secondary)"};">
           <i class="fa-regular fa-calendar"></i> ${escapeHtmlSafe(it.deadline)} ${isOverdue ? '<strong>(Lewat Batas)</strong>' : ''}
         </div>`
      : "";

    const aksiHtml = canEdit
      ? `<div style="display:flex; gap:6px;">
           <button type="button" class="btn-primary" style="padding:5px 10px; font-size:0.75rem;" onclick="openUpdateHasilModal('${escapeHtmlSafe(s.id)}', ${it.index})">
             <i class="fa-solid fa-pen"></i> Update
           </button>
         </div>`
      : `<button type="button" class="btn-secondary" style="padding:5px 10px; font-size:0.75rem;" onclick="jumpToMusyawarohFromMonitoring('${escapeHtmlSafe(s.id)}')" title="Lihat di Notulen">
           <i class="fa-solid fa-eye"></i> Detail
         </button>`;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>
        <div style="font-weight:700; color:var(--primary); cursor:pointer;" onclick="jumpToMusyawarohFromMonitoring('${escapeHtmlSafe(s.id)}')" title="Klik untuk membuka detail musyawaroh">
          ${escapeHtmlSafe(s.jenis_pengajian || "Musyawaroh")}
        </div>
        <div style="font-size:0.75rem; color:var(--text-secondary); margin-top:2px;">${escapeHtmlSafe(formatTanggalIndoFull(s.tanggal))}</div>
        <span class="badge ${tkBadge}" style="font-size:0.68rem; margin-top:4px; display:inline-block;">${escapeHtmlSafe(s.tingkat_pengajian || "")} (${escapeHtmlSafe(s.kelompok_pengajian || "-")})</span>
      </td>
      <td><span class="badge badge-gray">${escapeHtmlSafe(it.kategori)}</span></td>
      <td style="line-height:1.45;">${escapeHtmlSafe(it.hasil).replace(/\n/g, "<br>")}</td>
      <td>
        <div style="font-weight:600; font-size:0.82rem;">${escapeHtmlSafe(it.pic || "-")}</div>
        ${deadlineHtml}
      </td>
      <td>${getHasilStatusBadgeHtml(it.status)}</td>
      <td style="font-size:0.8rem; color:var(--text-secondary); line-height:1.4;">
        ${it.catatan_evaluasi ? escapeHtmlSafe(it.catatan_evaluasi).replace(/\n/g, "<br>") : "<em>Belum ada catatan evaluasi</em>"}
        ${it.updated_by ? `<div style="font-size:0.68rem; margin-top:4px; opacity:0.8;">Update: ${escapeHtmlSafe(it.updated_by)}</div>` : ""}
      </td>
      <td>${aksiHtml}</td>
    `;
    tbody.appendChild(tr);
  });
}

function jumpToMusyawarohFromMonitoring(jadwalId) {
  const s = getAllMusyawarohSchedules().find(x => String(x.id) === String(jadwalId));
  if (s && s.tanggal && s.tanggal.length >= 7) {
    const bulanEl = document.getElementById("musyawaroh-filter-bulan");
    const tahunEl = document.getElementById("musyawaroh-filter-tahun");
    const tingkatEl = document.getElementById("musyawaroh-filter-tingkat");
    const kelEl = document.getElementById("musyawaroh-filter-kelompok");
    if (bulanEl) bulanEl.value = String(parseInt(s.tanggal.substring(5, 7), 10));
    if (tahunEl) tahunEl.value = String(parseInt(s.tanggal.substring(0, 4), 10));
    if (tingkatEl) tingkatEl.value = "";
    if (kelEl) { kelEl.value = ""; kelEl.disabled = false; }
  }
  musyawarohSelectedId = jadwalId;
  switchMusyawarohSubtab("musyawaroh-jadwal");
  renderMusyawarohModule();
  setTimeout(() => {
    const detailEl = document.getElementById("musyawaroh-detail-panel");
    if (detailEl) detailEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 80);
}

function openUpdateHasilModal(jadwalId, itemIndex) {
  const schedule = getAllMusyawarohSchedules().find(s => String(s.id) === String(jadwalId));
  const notulen = getNotulenForSchedule(jadwalId);
  if (!schedule || !notulen || !Array.isArray(notulen.hasil_musyawaroh)) return;
  const item = notulen.hasil_musyawaroh[itemIndex];
  if (!item) return;

  if (!canEditMusyawarohSession(schedule)) {
    if (typeof showToast === "function") showToast("Anda tidak memiliki akses untuk memperbarui hasil musyawaroh ini.", "error");
    return;
  }

  document.getElementById("upd-hasil-jadwal-id").value = jadwalId;
  document.getElementById("upd-hasil-index").value = itemIndex;
  document.getElementById("upd-hasil-source-label").textContent = `${schedule.jenis_pengajian} • ${schedule.tingkat_pengajian} (${schedule.kelompok_pengajian}) • ${formatTanggalIndoFull(schedule.tanggal)}`;
  document.getElementById("upd-hasil-text-preview").textContent = item.hasil || "-";

  document.getElementById("upd-hasil-status").value = normalizeHasilStatusLabel(item.status);
  document.getElementById("upd-hasil-kategori").value = item.kategori || "Umum";
  document.getElementById("upd-hasil-pic").value = item.pic || "";
  document.getElementById("upd-hasil-deadline").value = item.deadline || "";
  document.getElementById("upd-hasil-evaluasi").value = item.catatan_evaluasi || "";

  const modal = document.getElementById("modal-update-hasil-musyawaroh");
  if (modal) modal.classList.add("active");
}

function closeUpdateHasilModal() {
  const modal = document.getElementById("modal-update-hasil-musyawaroh");
  if (modal) modal.classList.remove("active");
}

function saveUpdateHasilModal() {
  const jadwalId = document.getElementById("upd-hasil-jadwal-id").value;
  const itemIndex = parseInt(document.getElementById("upd-hasil-index").value, 10);
  const notulen = getNotulenForSchedule(jadwalId);
  if (!notulen || !Array.isArray(notulen.hasil_musyawaroh) || !notulen.hasil_musyawaroh[itemIndex]) return;

  const currentUser = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  const operatorUsername = currentUser ? currentUser.username : "system";

  const updatedHasilList = notulen.hasil_musyawaroh.map((item, idx) => {
    if (idx !== itemIndex) return item;
    return {
      ...item,
      status: document.getElementById("upd-hasil-status").value || "Belum Terlaksana",
      kategori: document.getElementById("upd-hasil-kategori").value.trim() || "Umum",
      pic: document.getElementById("upd-hasil-pic").value.trim(),
      deadline: document.getElementById("upd-hasil-deadline").value || "",
      catatan_evaluasi: document.getElementById("upd-hasil-evaluasi").value.trim(),
      updated_at: new Date().toISOString(),
      updated_by: operatorUsername
    };
  });

  const btn = document.getElementById("btn-save-update-hasil");
  const oldHtml = btn ? btn.innerHTML : "";
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';
  }

  saveMusyawarohNotulen(
    { ...notulen, hasil_musyawaroh: updatedHasilList },
    operatorUsername,
    () => {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = oldHtml;
      }
      closeUpdateHasilModal();
      if (typeof showToast === "function") showToast("Status pelaksanaan hasil musyawaroh berhasil diperbarui!", "success");
      renderMonitoringHasilMusyawaroh();
      if (String(musyawarohSelectedId) === String(jadwalId)) {
        renderMusyawarohModule();
      }
    },
    err => {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = oldHtml;
      }
      if (typeof showToast === "function") showToast("Gagal memperbarui status: " + (err?.message || err), "error");
    }
  );
}

function exportMonitoringHasilExcel() {
  const items = getAllMonitoringHasilItems();
  if (items.length === 0) {
    if (typeof showToast === "function") showToast("Tidak ada data hasil musyawaroh untuk diekspor.", "warning");
    return;
  }

  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="UTF-8"><style>
      table { border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; }
      th { background-color: #059669; color: white; border: 1px solid #94a3b8; padding: 6px; font-weight: bold; }
      td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: top; }
    </style></head>
    <body>
      <h2>MONITORING HASIL &amp; KEPUTUSAN MUSYAWAROH - AJI</h2>
      <p><b>Waktu Unduh:</b> ${new Date().toLocaleString("id-ID")} | <b>Total Keputusan:</b> ${items.length}</p>
      <table>
        <thead>
          <tr><th>No</th><th>Tanggal</th><th>Jenis Musyawaroh</th><th>Tingkat</th><th>Kelompok</th><th>Kategori</th><th>Hasil / Keputusan</th><th>PIC</th><th>Target</th><th>Status Pelaksanaan</th><th>Catatan Evaluasi</th></tr>
        </thead>
        <tbody>
          ${items.map((it, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>${escapeHtmlSafe(it.session.tanggal)}</td>
              <td>${escapeHtmlSafe(it.session.jenis_pengajian)}</td>
              <td>${escapeHtmlSafe(it.session.tingkat_pengajian)}</td>
              <td>${escapeHtmlSafe(it.session.kelompok_pengajian)}</td>
              <td>${escapeHtmlSafe(it.kategori)}</td>
              <td>${escapeHtmlSafe(it.hasil)}</td>
              <td>${escapeHtmlSafe(it.pic || "-")}</td>
              <td>${escapeHtmlSafe(it.deadline || "-")}</td>
              <td><b>${escapeHtmlSafe(it.status)}</b></td>
              <td>${escapeHtmlSafe(it.catatan_evaluasi || "-")}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </body>
    </html>
  `;

  const blob = new Blob(["\ufeff", html], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Monitoring_Hasil_Musyawaroh_${new Date().toISOString().slice(0, 10)}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function printMonitoringHasilPDF() {
  const items = getAllMonitoringHasilItems();
  if (items.length === 0) {
    if (typeof showToast === "function") showToast("Tidak ada data hasil musyawaroh untuk dicetak.", "warning");
    return;
  }

  const container = document.getElementById("musyawaroh-print-container");
  if (!container) return;

  container.innerHTML = `
    <div style="font-family: Arial, sans-serif; color: #111827;">
      <div style="border-bottom: 2px solid #047857; padding-bottom: 8px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end;">
        <div>
          <h2 style="margin: 0; color: #047857; font-size: 14pt;">LAPORAN MONITORING HASIL &amp; KEPUTUSAN MUSYAWAROH</h2>
          <div style="font-size: 9pt; color: #4b5563; font-weight: 600;">AJI - Yayasan Assalam Barokah Jamiul Huda</div>
        </div>
        <div style="text-align: right; font-size: 8.5pt; color: #4b5563;">
          Dicetak: ${new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}<br>
          Total Keputusan: <strong>${items.length}</strong>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width:28px;">No</th>
            <th style="width:140px;">Musyawaroh &amp; Tanggal</th>
            <th style="width:80px;">Kategori</th>
            <th>Hasil / Keputusan Musyawaroh</th>
            <th style="width:110px;">PIC &amp; Target</th>
            <th style="width:105px;">Status</th>
            <th style="width:150px;">Catatan Evaluasi</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((it, i) => `
            <tr>
              <td style="text-align:center;">${i + 1}</td>
              <td><strong>${escapeHtmlSafe(it.session.jenis_pengajian)}</strong><br>${escapeHtmlSafe(it.session.tanggal)}<br>${escapeHtmlSafe(it.session.tingkat_pengajian)} (${escapeHtmlSafe(it.session.kelompok_pengajian)})</td>
              <td style="text-align:center;">${escapeHtmlSafe(it.kategori)}</td>
              <td>${escapeHtmlSafe(it.hasil).replace(/\n/g, "<br>")}</td>
              <td>${escapeHtmlSafe(it.pic || "-")}<br>${escapeHtmlSafe(it.deadline || "-")}</td>
              <td style="text-align:center;"><strong>${escapeHtmlSafe(it.status)}</strong></td>
              <td>${escapeHtmlSafe(it.catatan_evaluasi || "-").replace(/\n/g, "<br>")}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;

  document.body.classList.remove("printing-laporan-bulanan", "printing-rapor-santri", "printing-jamaah");
  document.body.classList.add("printing-musyawaroh");

  const cleanup = () => {
    document.body.classList.remove("printing-musyawaroh");
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}

window.initMusyawarohModule = initMusyawarohModule;
window.switchMusyawarohSubtab = switchMusyawarohSubtab;
window.renderMusyawarohModule = renderMusyawarohModule;
window.addMusyawarohAgendaRow = addMusyawarohAgendaRow;
window.addMusyawarohPoinRow = addMusyawarohPoinRow;
window.addMusyawarohHasilRow = addMusyawarohHasilRow;
window.saveCurrentMusyawarohNotulen = saveCurrentMusyawarohNotulen;
window.quickUpdateMusyawarohPresensi = quickUpdateMusyawarohPresensi;
window.printMusyawarohPDF = printMusyawarohPDF;
window.exportMusyawarohExcel = exportMusyawarohExcel;
window.exportRekapMusyawarohExcel = exportRekapMusyawarohExcel;
window.openShortcutJadwalMusyawaroh = openShortcutJadwalMusyawaroh;
window.renderMonitoringHasilMusyawaroh = renderMonitoringHasilMusyawaroh;
window.jumpToMusyawarohFromMonitoring = jumpToMusyawarohFromMonitoring;
window.openUpdateHasilModal = openUpdateHasilModal;
window.closeUpdateHasilModal = closeUpdateHasilModal;
window.saveUpdateHasilModal = saveUpdateHasilModal;
window.exportMonitoringHasilExcel = exportMonitoringHasilExcel;
window.printMonitoringHasilPDF = printMonitoringHasilPDF;
