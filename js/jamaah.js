    // JAMAAH TABLE POPULATION & FILTERS (PAGINATED)
    // ----------------------------------------------------
    function populateFilterOptions() {
      // Kelompok Filter
      const filterK = document.getElementById("filter-kelompok");
      if (!filterK) return;
      const savedSelK = filterK.value;
      filterK.innerHTML = '<option value="">-- Semua Kelompok --</option>';
      
      const kelList = typeof getKelompokList === 'function' ? getKelompokList() : (localMasterKelompok || []);
      kelList.forEach(k => {
        const val = typeof k === 'object' && k !== null ? (k.nama || k.name || k.kelompok || String(k)) : String(k || '');
        const cleanVal = val.trim();
        if (cleanVal && cleanVal !== '[object Object]' && cleanVal !== 'undefined' && cleanVal !== 'null') {
          const opt = document.createElement("option");
          opt.value = cleanVal;
          opt.textContent = cleanVal;
          filterK.appendChild(opt);
        }
      });
      
      const currentUser = getCurrentUser();
      const curRoleClean = currentUser ? (currentUser.role || "").trim().toLowerCase() : "";
      if (currentUser && (curRoleClean === "operator kelompok" || curRoleClean === "pengurus kelompok") && currentUser.kelompok) {
        filterK.value = currentUser.kelompok;
        filterK.disabled = true; // Lock down groups selection
      } else {
        if (savedSelK) filterK.value = savedSelK;
        filterK.disabled = false;
      }
      
      // Dapuan Filter
      const filterD = document.getElementById("filter-dapuan");
      const savedSelD = filterD.value;
      filterD.innerHTML = `
        <option value="">Semua Jamaah</option>
        <option value="Semua Tingkat">Semua Tingkat (Pengurus)</option>
        <option value="Tingkat Daerah">Tingkat Daerah</option>
        <option value="Tingkat Desa">Tingkat Desa</option>
        <option value="Tingkat Kelompok">Tingkat Kelompok</option>
        <option value="Tingkat Organisasi">Tingkat Organisasi</option>
        <option value="Tingkat Yayasan">Tingkat Yayasan</option>
      `;
      filterD.value = savedSelD;

      // Status Pernikahan Filter
      const filterP = document.getElementById("filter-pernikahan");
      if (filterP && filterP.options.length <= 1) {
        const savedSelP = filterP.value;
        filterP.innerHTML = '<option value="">Semua Status Pernikahan</option>';
        const pList = typeof MASTER_PERNIKAHAN !== 'undefined' ? MASTER_PERNIKAHAN : ["Belum Menikah", "Menikah", "Janda", "Duda"];
        pList.forEach(p => {
          const opt = document.createElement("option");
          opt.value = p;
          opt.textContent = p;
          filterP.appendChild(opt);
        });
        if (savedSelP) filterP.value = savedSelP;
      }
    }

    function populateJamaahTable() {
      filterJamaahTable();
    }

    function filterJamaahTable() {
      const searchVal = document.getElementById("filter-search").value.toLowerCase();
      const kelompokVal = document.getElementById("filter-kelompok").value;
      const dapuanVal = document.getElementById("filter-dapuan").value;
      const pernikahanEl = document.getElementById("filter-pernikahan");
      const pernikahanVal = pernikahanEl ? pernikahanEl.value : "";
      const peramutanVal = document.getElementById("filter-peramutan").value;
      const ekonomiVal = document.getElementById("filter-ekonomi").value;
      const kelancaranVal = document.getElementById("filter-kelancaran").value;
      const statusKeaktifanEl = document.getElementById("filter-status-keaktifan");
      const statusKeaktifanVal = statusKeaktifanEl ? statusKeaktifanEl.value : "Aktif";
      
      const list = getJamaahList();
      filteredJamaahList = list.filter(j => {
        const matchSearch = j.namaLengkap.toLowerCase().includes(searchVal) || j.id.toLowerCase().includes(searchVal);
        const matchKelompok = kelompokVal === "" || String(j.kelompokPengajian || '').trim().toLowerCase() === String(kelompokVal || '').trim().toLowerCase();
        
        let matchPernikahan = true;
        if (pernikahanVal !== "") {
          const sp = (j.statusPernikahan || "").trim();
          matchPernikahan = sp.toLowerCase() === pernikahanVal.toLowerCase();
        }

        let matchPeramutan = true;
        if (peramutanVal !== "") {
          if (peramutanVal === "PAUD & Balita" || peramutanVal === "PAUD dan Balita" || peramutanVal === "PAUD" || peramutanVal === "Balita" || peramutanVal === "PAUD_BALITA") {
            matchPeramutan = j.kelompokPeramutan === "PAUD" || j.kelompokPeramutan === "Balita";
          } else {
            matchPeramutan = j.kelompokPeramutan === peramutanVal;
          }
        }
        const matchEkonomi = ekonomiVal === "" || j.statusEkonomi === ekonomiVal;
        let matchDapuan = true;
        if (dapuanVal) {
          const allPengurus = getPengurusList() || [];
          if (dapuanVal === "Semua Tingkat") {
            const pengurusIds = new Set(allPengurus.map(p => p.jamaah_id).filter(Boolean));
            matchDapuan = pengurusIds.has(j.id);
          } else {
            const tingkat = dapuanVal.replace("Tingkat ", "");
            const pengurusIds = new Set(
              allPengurus
                .filter(p => p.tingkat_pengurus === tingkat)
                .map(p => p.jamaah_id)
                .filter(Boolean)
            );
            matchDapuan = pengurusIds.has(j.id);
          }
        }
        
        let matchKelancaran = true;
        if (kelancaranVal !== "") {
          const ks = (j.kelancaranSambung || "").trim();
          if (kelancaranVal === "Kurang Lancar") {
            matchKelancaran = ks === "Kurang Lancar" || ks === "Kurang Tertib" || ks.toLowerCase().includes("kurang");
          } else if (kelancaranVal === "Perlu Perhatian") {
            matchKelancaran = ks === "Perlu Perhatian" || ks === "Tidak Pernah" || ks.toLowerCase().includes("perhatian") || ks.toLowerCase().includes("tidak");
          } else {
            matchKelancaran = ks.toLowerCase() === kelancaranVal.toLowerCase();
          }
        }

        let matchStatusKeaktifan = true;
        if (statusKeaktifanVal !== "") {
          const curStatus = (j.statusKeaktifan || "Aktif").trim();
          matchStatusKeaktifan = curStatus.toLowerCase() === statusKeaktifanVal.toLowerCase();
        }
        
        return matchSearch && matchKelompok && matchDapuan && matchPernikahan && matchPeramutan && matchEkonomi && matchKelancaran && matchStatusKeaktifan;
      });
      
      renderPagedJamaahTable();
    }

    function renderPagedJamaahTable() {
      const tbody = document.getElementById("table-jamaah-body");
      tbody.innerHTML = "";
      
      const currentUser = getCurrentUser();
      const curRoleClean = currentUser ? (currentUser.role || "").trim().toLowerCase() : "";
      const isAdmin = currentUser && curRoleClean === "admin";
      const isOperator = currentUser && curRoleClean === "operator kelompok";
      const isOperatorDesa = currentUser && curRoleClean === "operator desa";
      const hasWriteAccess = isAdmin || isOperator || isOperatorDesa;
      
      const totalRecords = filteredJamaahList.length;
      const totalPages = Math.ceil(totalRecords / pageSize) || 1;
      
      if (currentPage > totalPages) currentPage = totalPages;
      if (currentPage < 1) currentPage = 1;
      
      const startIdx = (currentPage - 1) * pageSize;
      const endIdx = Math.min(startIdx + pageSize, totalRecords);
      const pageData = filteredJamaahList.slice(startIdx, endIdx);
      
      // Update pagination bar
      document.getElementById("pag-start").textContent = totalRecords > 0 ? startIdx + 1 : 0;
      document.getElementById("pag-end").textContent = endIdx;
      document.getElementById("pag-total").textContent = totalRecords;
      document.getElementById("pag-page-num").textContent = `Halaman ${currentPage} dari ${totalPages}`;
      
      document.getElementById("btn-pag-first").disabled = currentPage === 1;
      document.getElementById("btn-pag-prev").disabled = currentPage === 1;
      document.getElementById("btn-pag-next").disabled = currentPage === totalPages;
      document.getElementById("btn-pag-last").disabled = currentPage === totalPages;
      
      if (totalRecords === 0) {
        tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; padding: 25px; color: var(--text-secondary);"><i class="fa-solid fa-triangle-exclamation"></i> Tidak ada data jamaah.</td></tr>`;
        document.getElementById("jamaah-shown-count").textContent = 0;
        document.getElementById("jamaah-total-count").textContent = getJamaahList().length;
        return;
      }
      
      pageData.forEach(j => {
        const tr = document.createElement("tr");
        let peramutanClass = "badge-gray";
        if (j.kelompokPeramutan === "Balita") peramutanClass = "badge-purple";
        else if (j.kelompokPeramutan === "PAUD") peramutanClass = "badge-blue";
        else if (j.kelompokPeramutan === "Caberawit") peramutanClass = "badge-green";
        else if (j.kelompokPeramutan === "GUS") peramutanClass = "badge-purple";
        else if (j.kelompokPeramutan === "GUM") peramutanClass = "badge-yellow";
        else if (j.kelompokPeramutan === "Dewasa") peramutanClass = "badge-green";
        else if (j.kelompokPeramutan === "Manula") peramutanClass = "badge-red";
        
        let ekonomiClass = "badge-green";
        if (j.statusEkonomi === "Dhuafa") ekonomiClass = "badge-yellow";
        else if (j.statusEkonomi === "Menengah") ekonomiClass = "badge-blue";
        
        let sambungClass = "badge-green";
        const ks = (j.kelancaranSambung || "").trim();
        if (ks === "Kurang Lancar" || ks === "Kurang Tertib" || ks.toLowerCase().includes("kurang")) {
          sambungClass = "badge-yellow";
        } else if (ks === "Perlu Perhatian" || ks === "Tidak Pernah" || ks.toLowerCase().includes("perhatian") || ks.toLowerCase().includes("tidak")) {
          sambungClass = "badge-red";
        }
        
        // RLS: Operator only can edit their own kelompok members
        const canWriteThisRow = isAdmin || isOperatorDesa || (isOperator && j.kelompokPengajian === currentUser.kelompok);
        
        let actionButtons = `<div class="action-btns">
          <button class="btn-icon view" data-id="${j.id}" title="Lihat Detail"><i class="fa-solid fa-eye"></i></button>`;
        if (canWriteThisRow) {
          actionButtons += `
          <button class="btn-icon edit" data-id="${j.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button class="btn-icon delete" data-id="${j.id}" title="Hapus"><i class="fa-solid fa-trash"></i></button>`;
        }
        actionButtons += `</div>`;
          
        const statusKeaktifan = j.statusKeaktifan || "Aktif";
        let statusBadgeHtml = "";
        if (statusKeaktifan !== "Aktif") {
          let bClass = "badge-gray";
          if (statusKeaktifan === "Meninggal") bClass = "badge-red";
          else if (statusKeaktifan === "Pindah Sambung") bClass = "badge-yellow";
          else if (statusKeaktifan === "Sekolah/Kuliah Luar Daerah") bClass = "badge-blue";
          
          const ketText = j.keteranganStatus ? ` (${j.keteranganStatus})` : "";
          statusBadgeHtml = `<br><span class="badge ${bClass}" style="font-size:0.68rem; margin-top:3px; display:inline-block;" title="${statusKeaktifan}${ketText}"><i class="fa-solid fa-user-slash"></i> ${statusKeaktifan}</span>`;
        }

        tr.innerHTML = `
          <td><strong>${j.id}</strong></td>
          <td>${j.namaLengkap}${statusBadgeHtml}</td>
          <td>${j.kelompokPengajian}</td>
          <td>${j.jenisKelamin}</td>
          <td>${j.umur} Tahun</td>
          <td><span class="badge ${peramutanClass}">${j.kelompokPeramutan}</span></td>
          <td>${j.tingkatPendidikan}</td>
          <td><span class="badge ${ekonomiClass}">${j.statusEkonomi}</span></td>
          <td><span class="badge ${sambungClass}">${j.kelancaranSambung}</span></td>
          <td>${actionButtons}</td>
        `;
        tbody.appendChild(tr);
      });
      
      // Attach view click listener (available to all roles)
      tbody.querySelectorAll(".btn-icon.view").forEach(btn => {
        btn.addEventListener("click", () => openJamaahViewModal(btn.getAttribute("data-id")));
      });
      
      if (hasWriteAccess) {
        tbody.querySelectorAll(".btn-icon.edit").forEach(btn => {
          btn.addEventListener("click", () => openJamaahModal(btn.getAttribute("data-id")));
        });
        tbody.querySelectorAll(".btn-icon.delete").forEach(btn => {
          btn.addEventListener("click", () => {
            const id = btn.getAttribute("data-id");
            deleteJamaah(id, currentUser.username);
          });
        });
      }
      
      document.getElementById("jamaah-shown-count").textContent = filteredJamaahList.length;
      document.getElementById("jamaah-total-count").textContent = getJamaahList().length;
    }

    // ----------------------------------------------------
    // JAMAAH FORM ENTRY MODAL
    // ----------------------------------------------------
    function openJamaahModal(jamaahId = null) {
      const modal = document.getElementById("jamaah-modal");
      const form = document.getElementById("jamaah-form");
      form.reset();
      editingJamaahId = jamaahId;
      
      populateFormDropdowns();
      const currentUser = getCurrentUser();
      
      if (jamaahId) {
        document.getElementById("modal-title").innerHTML = `<i class="fa-solid fa-user-pen"></i> Edit Data Jamaah (${jamaahId})`;
        const item = getJamaahList().find(j => j.id === jamaahId);
        if (item) {
          document.getElementById("form-id").value = item.id;
          document.getElementById("form-nama").value = item.namaLengkap;
          
          // Prefill Kelompok (Radio / Locked display)
          const curRoleClean = (currentUser.role || "").trim().toLowerCase();
          if (curRoleClean === "operator kelompok") {
            // Locked
            populateFormKKDropdown(currentUser.kelompok);
          } else {
            const radio = document.querySelector(`input[name="form-kelompok"][value="${item.kelompokPengajian}"]`);
            if (radio) radio.checked = true;
            populateFormKKDropdown(item.kelompokPengajian);
          }
          
          document.getElementById("form-gender").value = item.jenisKelamin;
          document.getElementById("form-tempat-lahir").value = item.tempatLahir;
          document.getElementById("form-tanggal-lahir").value = item.tanggalLahir;
          document.getElementById("form-umur").value = item.umur;
          document.getElementById("form-pernikahan").value = item.statusPernikahan;
          document.getElementById("form-peramutan").value = item.kelompokPeramutan;
          document.getElementById("form-hubungan").value = item.statusHubunganKeluarga;
          
          const kkId = item.kepalaKeluargaId;
          const kkItem = getJamaahList().find(j => j.id === kkId);
          document.getElementById("form-kepala-keluarga").value = kkItem ? `${kkItem.namaLengkap} (${kkItem.id})` : "";
          document.getElementById("form-hp").value = item.nomorHp || "";
          document.getElementById("form-pendidikan").value = item.tingkatPendidikan;
          document.getElementById("form-pekerjaan").value = item.pekerjaanUtama;
          document.getElementById("form-dapuan").value = item.dapuan;
          document.getElementById("form-ekonomi").value = item.statusEkonomi;
          document.getElementById("form-kelancaran").value = item.kelancaranSambung;

          // Status Keaktifan edit fields (Only visible on EDIT mode)
          const grpStatus = document.getElementById("form-group-status-keaktifan");
          const grpKet = document.getElementById("form-group-keterangan-status");
          if (grpStatus) grpStatus.style.display = "";
          if (grpKet) grpKet.style.display = "";
          const elStatus = document.getElementById("form-status-keaktifan");
          const elKet = document.getElementById("form-keterangan-status");
          if (elStatus) elStatus.value = item.statusKeaktifan || "Aktif";
          if (elKet) elKet.value = item.keteranganStatus || "";

          document.getElementById("form-foto-url").value = item.fotoUrl || "";
          const previewImg = document.getElementById("form-foto-preview");
          const placeholder = document.getElementById("form-foto-placeholder");
          document.getElementById("form-foto").value = "";
          if (item.fotoUrl) {
            previewImg.src = item.fotoUrl;
            previewImg.style.display = "block";
            placeholder.style.display = "none";
          } else {
            previewImg.style.display = "none";
            placeholder.style.display = "block";
          }

          updateFormKKState();
        }
      } else {
        document.getElementById("modal-title").innerHTML = `<i class="fa-solid fa-user-plus"></i> Tambah Data Jamaah Baru`;
        document.getElementById("form-id").value = "";
        document.getElementById("form-umur").value = "0";
        document.getElementById("form-peramutan").value = "-";
        
        // Hide Status Keaktifan on NEW creation mode (Default is 'Aktif')
        const grpStatus = document.getElementById("form-group-status-keaktifan");
        const grpKet = document.getElementById("form-group-keterangan-status");
        if (grpStatus) grpStatus.style.display = "none";
        if (grpKet) grpKet.style.display = "none";
        const elStatus = document.getElementById("form-status-keaktifan");
        const elKet = document.getElementById("form-keterangan-status");
        if (elStatus) elStatus.value = "Aktif";
        if (elKet) elKet.value = "";
        
        const curRoleClean = (currentUser.role || "").trim().toLowerCase();
        if (curRoleClean === "operator kelompok") {
          populateFormKKDropdown(currentUser.kelompok);
        } else {
          const firstRadio = document.querySelector('input[name="form-kelompok"]');
          if (firstRadio) {
            firstRadio.checked = true;
            populateFormKKDropdown(firstRadio.value);
          }
        }
        document.getElementById("form-foto-url").value = "";
        document.getElementById("form-foto").value = "";
        document.getElementById("form-foto-preview").style.display = "none";
        document.getElementById("form-foto-placeholder").style.display = "block";

        updateFormKKState();
      }

      const roleClean = (currentUser.role || "").trim().toLowerCase();
      const dapuanInput = document.getElementById("form-dapuan");
      const ekonomiInput = document.getElementById("form-ekonomi");
      const kelancaranInput = document.getElementById("form-kelancaran");
      if (roleClean === "user" || roleClean === "jamaah") {
        if (dapuanInput) { dapuanInput.closest(".form-group").style.display = "none"; dapuanInput.removeAttribute("required"); }
        if (ekonomiInput) { ekonomiInput.closest(".form-group").style.display = "none"; ekonomiInput.removeAttribute("required"); }
        if (kelancaranInput) { kelancaranInput.closest(".form-group").style.display = "none"; kelancaranInput.removeAttribute("required"); }
      } else {
        if (dapuanInput) { dapuanInput.closest(".form-group").style.display = ""; dapuanInput.setAttribute("required", "required"); }
        if (ekonomiInput) { ekonomiInput.closest(".form-group").style.display = ""; ekonomiInput.setAttribute("required", "required"); }
        if (kelancaranInput) { kelancaranInput.closest(".form-group").style.display = ""; kelancaranInput.setAttribute("required", "required"); }
      }

      modal.classList.add("active");
    }

    function closeJamaahModal() {
      document.getElementById("jamaah-modal").classList.remove("active");
      editingJamaahId = null;
    }

    function populateFormDropdowns() {
      const curUser = getCurrentUser();
      
      // Default choice option placeholder generator
      const fillSelectWithOptions = (element, arr, label) => {
        element.innerHTML = `<option value="" disabled selected>-- Pilih ${label} --</option>`;
        arr.forEach(val => {
          const opt = document.createElement("option");
          opt.value = val;
          opt.textContent = val;
          element.appendChild(opt);
        });
      };

      fillSelectWithOptions(document.getElementById("form-pernikahan"), MASTER_PERNIKAHAN, "Status Pernikahan");
      fillSelectWithOptions(document.getElementById("form-hubungan"), localMasterHubungan, "Hubungan Keluarga");
      fillSelectWithOptions(document.getElementById("form-pendidikan"), localMasterPendidikan, "Pendidikan");
      fillSelectWithOptions(document.getElementById("form-pekerjaan"), localMasterPekerjaan, "Pekerjaan");
      fillSelectWithOptions(document.getElementById("form-dapuan"), ["Pengurus", "MT", "MS", "Rokyah Biasa"], "Dapuan");
      fillSelectWithOptions(document.getElementById("form-ekonomi"), MASTER_EKONOMI, "Status Ekonomi");
      fillSelectWithOptions(document.getElementById("form-kelancaran"), MASTER_KELANCARAN, "Kelancaran Sambung");

      // Kelompok options (radios or pre-selected single value)
      const radioGroup = document.getElementById("form-kelompok-group");
      radioGroup.innerHTML = "";
      
      const curRoleClean = curUser ? (curUser.role || "").trim().toLowerCase() : "";
      if (curUser && curRoleClean === "operator kelompok") {
        const p = document.createElement("p");
        p.style.fontWeight = "bold";
        p.style.color = "var(--primary)";
        p.innerHTML = `<i class="fa-solid fa-lock"></i> Kelompok Otoritas Anda: ${curUser.kelompok}`;
        radioGroup.appendChild(p);
      } else if (curUser && curRoleClean === "jamaah") {
        const myJ = getJamaahList().find(j => j.id === localCurrentJamaahId);
        const myKelompok = myJ ? myJ.kelompokPengajian : "-";
        const p = document.createElement("p");
        p.style.fontWeight = "bold";
        p.style.color = "var(--primary)";
        p.innerHTML = `<i class="fa-solid fa-lock"></i> Kelompok Anda: ${myKelompok}`;
        radioGroup.appendChild(p);
      } else {
        const kelList = typeof getKelompokList === 'function' ? getKelompokList() : (localMasterKelompok || []);
        let idx = 0;
        kelList.forEach(k => {
          const val = typeof k === 'object' && k !== null ? (k.nama || k.name || k.kelompok || String(k)) : String(k || '');
          const cleanVal = val.trim();
          if (cleanVal && cleanVal !== '[object Object]' && cleanVal !== 'undefined' && cleanVal !== 'null') {
            const label = document.createElement("label");
            label.className = "radio-label";
            label.innerHTML = `<input type="radio" name="form-kelompok" value="${cleanVal}" ${idx === 0 ? "checked" : ""}> ${cleanVal}`;
            radioGroup.appendChild(label);
            label.querySelector("input").addEventListener("change", (e) => {
              populateFormKKDropdown(e.target.value);
            });
            idx++;
          }
        });
      }
    }

    function populateFormKKDropdown(kelompokPengajian) {
      const kkListEl = document.getElementById("form-kepala-keluarga-list");
      if (!kkListEl) return;
      kkListEl.innerHTML = "";
      
      const kkList = getKepalaKeluargaList();
      const filteredKK = kkList.filter(kk => kk.kelompokPengajian === kelompokPengajian && kk.id !== editingJamaahId);
      
      filteredKK.forEach(kk => {
        const opt = document.createElement("option");
        opt.value = `${kk.namaLengkap} (${kk.id})`;
        kkListEl.appendChild(opt);
      });
    }

    function updateFormKKState() {
      const relationship = document.getElementById("form-hubungan").value;
      const kkSelect = document.getElementById("form-kepala-keluarga");
      const kkHint = document.getElementById("form-kk-hint");
      
      const curUser = getCurrentUser();
      const curRoleClean = curUser ? (curUser.role || "").trim().toLowerCase() : "";

      if (relationship === "Kepala Keluarga") {
        kkSelect.value = "";
        kkSelect.disabled = true;
        kkHint.textContent = "Kepala Keluarga bertindak sebagai root, tidak memerlukan relasi.";
      } else {
        kkSelect.disabled = false;
        kkHint.textContent = "Disaring berdasarkan kelompok pengajian yang sama.";
      }

      if (curRoleClean === "jamaah") {
        const myJ = getJamaahList().find(j => j.id === localCurrentJamaahId);
        if (myJ && relationship !== "Kepala Keluarga") {
          const myKkId = myJ.statusHubunganKeluarga === "Kepala Keluarga" ? myJ.id : myJ.kepalaKeluargaId;
          const kkItem = getJamaahList().find(j => j.id === myKkId);
          if (kkItem) {
            kkSelect.value = `${kkItem.namaLengkap} (${kkItem.id})`;
          }
          kkSelect.disabled = true;
          kkHint.textContent = "Kepala keluarga terkunci pada data keluarga Anda.";
        }
      }
    }

    // ----------------------------------------------------
    // KARTU KELUARGA DISPATCHER
    // ----------------------------------------------------
    function populateKKFilterOptions() {
      const kkFilter = document.getElementById("kk-filter-kelompok");
      if (!kkFilter) return;
      const savedVal = kkFilter.value;
      kkFilter.innerHTML = `<option value="">-- Pilih Kelompok --</option>`;
      
      const kelList = typeof getKelompokList === 'function' ? getKelompokList() : (localMasterKelompok || []);
      kelList.forEach(k => {
        const val = typeof k === 'object' && k !== null ? (k.nama || k.name || k.kelompok || String(k)) : String(k || '');
        const cleanVal = val.trim();
        if (cleanVal && cleanVal !== '[object Object]' && cleanVal !== 'undefined' && cleanVal !== 'null') {
          const opt = document.createElement("option");
          opt.value = cleanVal;
          opt.textContent = cleanVal;
          kkFilter.appendChild(opt);
        }
      });
      
      const curUser = getCurrentUser();
      const curRoleClean = curUser ? (curUser.role || "").trim().toLowerCase() : "";
      if (curUser && (curRoleClean === "operator kelompok" || curRoleClean === "pengurus kelompok") && curUser.kelompok) {
        kkFilter.value = curUser.kelompok;
        kkFilter.disabled = true;
      } else {
        if (savedVal) kkFilter.value = savedVal;
        kkFilter.disabled = false;
      }
    }

    function populateKKList() {
      const selectedKelompok = document.getElementById("kk-filter-kelompok").value;
      const list = getKepalaKeluargaList();
      const filtered = selectedKelompok === "" ? list : list.filter(kk => String(kk.kelompokPengajian || '').trim().toLowerCase() === String(selectedKelompok).trim().toLowerCase());
      const listContainer = document.getElementById("kk-sidebar-list");
      listContainer.innerHTML = "";
      
      if (filtered.length === 0) {
        listContainer.innerHTML = `<div style="text-align:center; padding:20px; color:var(--text-secondary); font-size:0.85rem;">Tidak ada KK.</div>`;
        document.getElementById("kk-details-container").innerHTML = `<div style="text-align: center; padding: 40px 0; color: var(--text-secondary);"><i class="fa-solid fa-folder-open" style="font-size:3rem; margin-bottom:15px; display:block;"></i>Tidak ada data Kartu Keluarga.</div>`;
        return;
      }
      
      filtered.forEach((kk, idx) => {
        const item = document.createElement("div");
        item.className = "kk-item";
        item.innerHTML = `<h4>${kk.namaLengkap}</h4><p>ID: ${kk.id} | Kelompok: ${kk.kelompokPengajian}</p>`;
        item.addEventListener("click", () => {
          document.querySelectorAll(".kk-item").forEach(i => i.classList.remove("active"));
          item.classList.add("active");
          renderKKDetails(kk.id);
        });
        listContainer.appendChild(item);
        if (idx === 0) {
          item.classList.add("active");
          renderKKDetails(kk.id);
        }
      });
    }

    function renderKKDetails(kkId) {
      const jamaah = getJamaahList();
      const kkHead = jamaah.find(j => j.id === kkId);
      if (!kkHead) return;
      const familyMembers = jamaah.filter(j => j.kepalaKeluargaId === kkId && j.id !== kkId);
      const container = document.getElementById("kk-details-container");
      container.innerHTML = "";
      
      const kkNumberMock = `327508${kkId.replace("J-", "00")}${Math.floor(1000 + Math.random() * 9000)}`;
      let membersRows = `
        <tr>
          <td>1</td>
          <td><strong>${kkHead.namaLengkap}</strong></td>
          <td>Laki-laki</td>
          <td>${kkHead.tempatLahir}, ${formatDateIndo(kkHead.tanggalLahir)}</td>
          <td>${kkHead.umur}</td>
          <td>Kepala Keluarga</td>
          <td>${kkHead.pekerjaanUtama}</td>
          <td>${kkHead.tingkatPendidikan}</td>
        </tr>
      `;
      
      familyMembers.forEach((m, idx) => {
        membersRows += `
          <tr>
            <td>${idx + 2}</td>
            <td>${m.namaLengkap}</td>
            <td>${m.jenisKelamin}</td>
            <td>${m.tempatLahir}, ${formatDateIndo(m.tanggalLahir)}</td>
            <td>${m.umur}</td>
            <td>${m.statusHubunganKeluarga}</td>
            <td>${m.pekerjaanUtama}</td>
            <td>${m.tingkatPendidikan}</td>
          </tr>
        `;
      });
      
      container.innerHTML = `
        <div class="kk-cert-header">
          <h3>KARTU KELUARGA</h3>
          <p>No. ${kkNumberMock}</p>
        </div>
        <div class="kk-cert-meta">
          <div class="kk-meta-item"><span class="label">Nama Kepala Keluarga:</span><span class="val">${kkHead.namaLengkap}</span></div>
          <div class="kk-meta-item"><span class="label">Kelompok Pengajian:</span><span class="val">${kkHead.kelompokPengajian}</span></div>
          <div class="kk-meta-item"><span class="label">Status Ekonomi KK:</span><span class="val" style="color: ${kkHead.statusEkonomi === 'Aghnia' ? '#10b981' : kkHead.statusEkonomi === 'Dhuafa' ? '#f59e0b' : '#3b82f6' }">${kkHead.statusEkonomi}</span></div>
          <div class="kk-meta-item"><span class="label">Alamat / Wilayah:</span><span class="val">Pondok Melati, Bekasi</span></div>
        </div>
        <div class="kk-cert-title-table">DAFTAR ANGGOTA KELUARGA</div>
        <div class="table-responsive">
          <table class="table-custom" style="font-size: 0.85rem;">
            <thead>
              <tr>
                <th>No</th>
                <th>Nama Lengkap</th>
                <th>J. Kelamin</th>
                <th>Tempat, Tgl Lahir</th>
                <th>Umur</th>
                <th>Hubungan</th>
                <th>Pekerjaan</th>
                <th>Pendidikan</th>
              </tr>
            </thead>
            <tbody>
              ${membersRows}
            </tbody>
          </table>
        </div>
      `;
    }

    // ----------------------------------------------------
    // JAMAAH VIEW DETAILS MODAL
    // ----------------------------------------------------
    function openJamaahViewModal(id) {
      const modal = document.getElementById("jamaah-view-modal");
      if (!modal) return;
      
      const item = getJamaahList().find(j => j.id === id);
      if (!item) {
        showToast("Data jamaah tidak ditemukan!", "error");
        return;
      }
      
      // Look up Kepala Keluarga name if they are not KK themselves
      let kkName = "-";
      if (item.statusHubunganKeluarga === "Kepala Keluarga") {
        kkName = "(Dirinya Sendiri)";
      } else if (item.kepalaKeluargaId) {
        const kkItem = getJamaahList().find(j => j.id === item.kepalaKeluargaId);
        kkName = kkItem ? `${kkItem.namaLengkap} (${item.kepalaKeluargaId})` : `ID: ${item.kepalaKeluargaId}`;
      }
      
      // 0. Populate photo
      const avatarImg = document.getElementById("view-j-avatar-img");
      const avatarPlaceholder = document.getElementById("view-j-avatar-placeholder");
      if (item.fotoUrl) {
        avatarImg.src = item.fotoUrl;
        avatarImg.style.display = "block";
        avatarPlaceholder.style.display = "none";
      } else {
        avatarImg.style.display = "none";
        avatarPlaceholder.style.display = "block";
      }

      // 1. Populate text contents for Profile
      document.getElementById("view-j-id").textContent = item.id || "-";
      document.getElementById("view-j-nama").textContent = item.namaLengkap || "-";
      document.getElementById("view-j-kelompok").textContent = item.kelompokPengajian || "-";
      document.getElementById("view-j-gender").textContent = item.jenisKelamin || "-";
      document.getElementById("view-j-birth").textContent = `${item.tempatLahir || "-"}, ${item.tanggalLahir ? formatDateIndo(item.tanggalLahir) : "-"}`;
      document.getElementById("view-j-umur").textContent = item.umur ? `${item.umur} Tahun` : "-";
      document.getElementById("view-j-pernikahan").textContent = item.statusPernikahan || "-";
      document.getElementById("view-j-peramutan").textContent = item.kelompokPeramutan || "-";
      document.getElementById("view-j-hubungan").textContent = item.statusHubunganKeluarga || "-";
      document.getElementById("view-j-kk").textContent = kkName;
      document.getElementById("view-j-hp").textContent = item.nomorHp || "-";
      document.getElementById("view-j-pendidikan").textContent = item.tingkatPendidikan || "-";
      document.getElementById("view-j-pekerjaan").textContent = item.pekerjaanUtama || "-";
      document.getElementById("view-j-dapuan").textContent = item.dapuan || "-";
      document.getElementById("view-j-ekonomi").textContent = item.statusEkonomi || "-";
      document.getElementById("view-j-kelancaran").textContent = item.kelancaranSambung || "-";
      
      // 2. Populate Family Members
      const kkId = (item.statusHubunganKeluarga === "Kepala Keluarga") ? item.id : item.kepalaKeluargaId;
      let familyHtml = "";
      if (kkId) {
        const members = getJamaahList().filter(j => j.kepalaKeluargaId === kkId || j.id === kkId);
        
        // Sort family members: KK, Istri, Anak, then others
        const hubOrder = { "Kepala Keluarga": 1, "Istri": 2, "Anak": 3, "Ayah": 4, "Ibu": 5 };
        members.sort((a, b) => (hubOrder[a.statusHubunganKeluarga] || 99) - (hubOrder[b.statusHubunganKeluarga] || 99));
        
        members.forEach(m => {
          const isSelf = m.id === item.id;
          familyHtml += `
            <tr style="${isSelf ? 'background: rgba(16, 185, 129, 0.15); font-weight: bold;' : ''}">
              <td>${m.namaLengkap} ${isSelf ? '<span class="badge badge-green" style="font-size:0.65rem; padding: 2px 4px; margin-left: 4px;">Anda</span>' : ''}</td>
              <td>${m.statusHubunganKeluarga}</td>
              <td>${m.umur} Thn</td>
            </tr>
          `;
        });
      }
      
      if (familyHtml === "") {
        familyHtml = `<tr><td colspan="3" style="text-align:center; padding:15px; color:var(--text-secondary);">Tidak ada relasi anggota keluarga.</td></tr>`;
      }
      document.getElementById("view-family-members-body").innerHTML = familyHtml;

      // 3. Populate Attendance Recaps
      const schedules = getJadwalPengajianList();
      const presences = getPresensiKehadiranList();
      const masterJenis = getMasterJenisPengajianList();
      const pengurusList = getPengurusList();
      
      // Helper function to check relevance
      const isSessionRelevant = (session, jamaah) => {
        if (typeof isJamaahEligibleForSchedule === 'function') {
          return isJamaahEligibleForSchedule(jamaah, session);
        }
        
        // Fallback
        if (session.tingkat_pengajian === "Kelompok" && session.kelompok_pengajian !== jamaah.kelompokPengajian) {
          return false;
        }
        const jenisName = session.jenis_pengajian;
        const jenisNameClean = (jenisName || "").trim().toLowerCase();
        const genderClean = (jamaah.jenisKelamin || "").trim().toLowerCase();
        if (genderClean === "laki-laki" && (jenisNameClean === "ibu-ibu" || jenisNameClean === "ibu - ibu" || jenisNameClean === "kewanitaan")) {
          return false;
        }
        if (jenisName === "Pengurus") {
          const isPengurus = (pengurusList || []).some(p => p.jamaah_id === jamaah.id);
          if (!isPengurus) return false;
        }
        const jenisObj = (masterJenis || []).find(j => j.nama === jenisName);
        if (jenisObj && jenisObj.peserta_pengajian) {
          const allowed = jenisObj.peserta_pengajian.split(",").map(x => x.trim().toLowerCase());
          if (allowed.length > 0 && !allowed.includes((jamaah.kelompokPeramutan || "").toLowerCase())) {
            return false;
          }
        }
        return true;
      };

      // Group sessions by (tingkat, jenis)
      const groups = {};
      const todayStr = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
      schedules.forEach(session => {
        if (!isSessionRelevant(session, item)) return;
        
        // Only include sessions that are today or in the past
        if (session.tanggal > todayStr) return;
        
        // Only include sessions that have actually been marked/filled (have at least one record in database)
        const isFilled = presences.some(p => p.id_pengajian === session.id);
        if (!isFilled) return;
        
        const key = `${session.tingkat_pengajian} - ${session.jenis_pengajian}`;
        if (!groups[key]) {
          groups[key] = {
            tingkat: session.tingkat_pengajian,
            jenis: session.jenis_pengajian,
            sessions: []
          };
        }
        groups[key].sessions.push(session);
      });
      
      let presensiHtml = "";
      Object.values(groups).forEach(g => {
        let hadirFisik = 0;
        let online = 0;
        let izin = 0;
        let alpha = 0;
        const totalSesi = g.sessions.length;
        
        g.sessions.forEach(session => {
          const pRecord = presences.find(p => p.id_pengajian === session.id && p.id_jamaah === item.id);
          if (pRecord) {
            if (pRecord.status === "Hadir Fisik") hadirFisik++;
            else if (pRecord.status === "Online") online++;
            else if (pRecord.status === "Izin") izin++;
            else alpha++;
          } else {
            alpha++;
          }
        });
        
        const totalHadir = hadirFisik + online;
        const percentage = totalSesi > 0 ? Math.round((totalHadir / totalSesi) * 100) : 0;
        
        let badgeClass = "badge-red";
        let statusText = "Kurang";
        if (percentage >= 85) {
          badgeClass = "badge-green";
          statusText = "Sangat Baik";
        } else if (percentage >= 70) {
          badgeClass = "badge-blue";
          statusText = "Baik";
        }
        
        presensiHtml += `
          <tr>
            <td><span class="badge ${g.tingkat === 'Kelompok' ? 'badge-green' : g.tingkat === 'Desa' ? 'badge-blue' : 'badge-yellow'}">${g.tingkat}</span></td>
            <td><strong>${g.jenis}</strong></td>
            <td>${totalHadir} <span style="font-size:0.75rem; color:var(--text-muted);">(${hadirFisik} F / ${online} O)</span></td>
            <td>${izin}</td>
            <td>${alpha}</td>
            <td><strong>${totalSesi}</strong></td>
            <td>
              <div style="display:flex; align-items:center; gap:8px;">
                <strong style="width:35px; text-align:right;">${percentage}%</strong>
                <div style="flex-grow:1; height:6px; background:rgba(255,255,255,0.08); border-radius:3px; overflow:hidden; width:80px;">
                  <div style="height:100%; width:${percentage}%; background:${percentage >= 85 ? '#10b981' : percentage >= 70 ? '#3b82f6' : '#ef4444'}; border-radius:3px;"></div>
                </div>
              </div>
            </td>
            <td><span class="badge ${badgeClass}">${statusText}</span></td>
          </tr>
        `;
      });
      
      if (presensiHtml === "") {
        presensiHtml = `<tr><td colspan="8" style="text-align:center; padding:15px; color:var(--text-secondary);">Tidak ada sesi jadwal pengajian yang diikuti.</td></tr>`;
      }
      document.getElementById("view-presensi-recap-body").innerHTML = presensiHtml;
      
      modal.classList.add("active");
    }

    function closeJamaahViewModal() {
      const modal = document.getElementById("jamaah-view-modal");
      if (modal) modal.classList.remove("active");
    }

    // ----------------------------------------------------
    // EKSPOR EXCEL & CETAK PDF DATA MASTER JAMAAH
    // ----------------------------------------------------
    function exportJamaahExcel() {
      const list = filteredJamaahList && filteredJamaahList.length > 0 ? filteredJamaahList : getJamaahList();
      if (!list || list.length === 0) {
        if (typeof showToast === 'function') showToast("Tidak ada data jamaah untuk diekspor.", "warning");
        return;
      }

      const kelompokVal = document.getElementById("filter-kelompok")?.value || "Semua Kelompok";
      const pernikahanVal = document.getElementById("filter-pernikahan")?.value || "Semua";
      const peramutanVal = document.getElementById("filter-peramutan")?.value || "Semua";
      const ekonomiVal = document.getElementById("filter-ekonomi")?.value || "Semua";
      const kelancaranVal = document.getElementById("filter-kelancaran")?.value || "Semua";
      const statusKeaktifanVal = document.getElementById("filter-status-keaktifan")?.value || "Semua";

      const now = new Date();
      const dateStr = now.toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' });
      const timeStr = now.toLocaleTimeString("id-ID", { hour: '2-digit', minute: '2-digit' });

      let excelContent = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="UTF-8">
          <!--[if gte mso 9]>
          <xml>
            <x:ExcelWorkbook>
              <x:ExcelWorksheets>
                <x:ExcelWorksheet>
                  <x:Name>Data Jamaah</x:Name>
                  <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
                </x:ExcelWorksheet>
              </x:ExcelWorksheets>
            </x:ExcelWorkbook>
          </xml>
          <![endif]-->
          <style>
            body { font-family: Calibri, Arial, sans-serif; }
            table { border-collapse: collapse; width: 100%; margin-top: 10px; }
            th { background-color: #059669; color: #ffffff; border: 1px solid #94a3b8; padding: 8px 6px; text-align: center; font-weight: bold; font-size: 11pt; }
            td { border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 10pt; vertical-align: middle; }
            .text-center { text-align: center; }
            .header-title { font-size: 16pt; font-weight: bold; color: #047857; margin-bottom: 4px; }
            .header-subtitle { font-size: 11pt; color: #475569; margin-bottom: 12px; }
            .filter-info { font-size: 10pt; color: #334155; margin-bottom: 15px; }
          </style>
        </head>
        <body>
          <div class="header-title">DATA MASTER JAMAAH</div>
          <div class="header-subtitle">AJI (Aplikasi Jamaah Indonesia) - Yayasan Assalam Barokah Jamiul Huda</div>
          <div class="filter-info">
            <b>Kelompok:</b> ${kelompokVal} | 
            <b>Status Pernikahan:</b> ${pernikahanVal} | 
            <b>Peramutan:</b> ${peramutanVal} | 
            <b>Ekonomi:</b> ${ekonomiVal} | 
            <b>Keaktifan:</b> ${statusKeaktifanVal} | 
            <b>Kelancaran:</b> ${kelancaranVal}<br/>
            <b>Waktu Unduh:</b> ${dateStr} pukul ${timeStr} WIB | 
            <b>Total Data:</b> ${list.length} Jamaah
          </div>
          <table>
            <thead>
              <tr>
                <th style="width: 40px;">No</th>
                <th style="width: 80px;">ID Jamaah</th>
                <th style="width: 180px;">Nama Lengkap</th>
                <th style="width: 130px;">Kelompok</th>
                <th style="width: 90px;">Gender</th>
                <th style="width: 120px;">Tempat Lahir</th>
                <th style="width: 90px;">Tgl Lahir</th>
                <th style="width: 60px;">Umur</th>
                <th style="width: 120px;">Status Pernikahan</th>
                <th style="width: 120px;">Hubungan Keluarga</th>
                <th style="width: 90px;">ID KK</th>
                <th style="width: 100px;">Pendidikan</th>
                <th style="width: 120px;">Pekerjaan</th>
                <th style="width: 100px;">Peramutan</th>
                <th style="width: 120px;">Dapuan</th>
                <th style="width: 100px;">Ekonomi</th>
                <th style="width: 110px;">Sambung</th>
                <th style="width: 100px;">Keaktifan</th>
                <th style="width: 120px;">No. HP</th>
              </tr>
            </thead>
            <tbody>
      `;

      list.forEach((j, index) => {
        excelContent += `
          <tr>
            <td class="text-center">${index + 1}</td>
            <td class="text-center"><b>${j.id || ''}</b></td>
            <td>${j.namaLengkap || ''}</td>
            <td>${j.kelompokPengajian || ''}</td>
            <td class="text-center">${j.jenisKelamin || ''}</td>
            <td>${j.tempatLahir || ''}</td>
            <td class="text-center">${j.tanggalLahir || ''}</td>
            <td class="text-center">${j.umur !== undefined && j.umur !== null ? j.umur : ''}</td>
            <td class="text-center">${j.statusPernikahan || '-'}</td>
            <td>${j.statusHubunganKeluarga || ''}</td>
            <td class="text-center">${j.kepalaKeluargaId || ''}</td>
            <td>${j.tingkatPendidikan || ''}</td>
            <td>${j.pekerjaanUtama || ''}</td>
            <td class="text-center">${j.kelompokPeramutan || ''}</td>
            <td>${j.dapuan || ''}</td>
            <td class="text-center">${j.statusEkonomi || ''}</td>
            <td class="text-center">${j.kelancaranSambung || ''}</td>
            <td class="text-center">${j.statusKeaktifan || 'Aktif'}</td>
            <td style="mso-number-format:'\\@';">${j.nomorHp || ''}</td>
          </tr>
        `;
      });

      excelContent += `
            </tbody>
          </table>
        </body>
        </html>
      `;

      const blob = new Blob(['\ufeff', excelContent], { type: 'application/vnd.ms-excel;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cleanKel = kelompokVal.replace(/[^a-zA-Z0-9]/g, '_');
      const cleanDate = now.toISOString().slice(0, 10);
      a.download = `Data_Jamaah_${cleanKel}_${cleanDate}.xls`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (typeof showToast === 'function') showToast(`Berhasil mengunduh ${list.length} data jamaah ke Excel.`, "success");
    }

    function printJamaahPDF() {
      const list = filteredJamaahList && filteredJamaahList.length > 0 ? filteredJamaahList : getJamaahList();
      if (!list || list.length === 0) {
        if (typeof showToast === 'function') showToast("Tidak ada data jamaah untuk dicetak.", "warning");
        return;
      }

      let printContainer = document.getElementById("jamaah-print-container");
      if (!printContainer) {
        printContainer = document.createElement("div");
        printContainer.id = "jamaah-print-container";
        document.body.appendChild(printContainer);
      }

      const kelompokVal = document.getElementById("filter-kelompok")?.value || "Semua Kelompok";
      const pernikahanVal = document.getElementById("filter-pernikahan")?.value || "Semua";
      const peramutanVal = document.getElementById("filter-peramutan")?.value || "Semua";
      const ekonomiVal = document.getElementById("filter-ekonomi")?.value || "Semua";
      const kelancaranVal = document.getElementById("filter-kelancaran")?.value || "Semua";
      const statusKeaktifanVal = document.getElementById("filter-status-keaktifan")?.value || "Semua";

      const now = new Date();
      const dateStr = now.toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' });
      const timeStr = now.toLocaleTimeString("id-ID", { hour: '2-digit', minute: '2-digit' });

      let rowsHtml = "";
      list.forEach((j, index) => {
        rowsHtml += `
          <tr>
            <td style="text-align: center;">${index + 1}</td>
            <td style="text-align: center; font-weight: bold;">${j.id || ''}</td>
            <td><b>${j.namaLengkap || ''}</b></td>
            <td>${j.kelompokPengajian || ''}</td>
            <td style="text-align: center;">${j.jenisKelamin === 'Laki-laki' ? 'L' : j.jenisKelamin === 'Perempuan' ? 'P' : (j.jenisKelamin || '')}</td>
            <td style="text-align: center;">${j.umur !== undefined && j.umur !== null ? j.umur : '-'}</td>
            <td style="text-align: center;">${j.statusPernikahan || '-'}</td>
            <td style="text-align: center;">${j.kelompokPeramutan || '-'}</td>
            <td>${j.statusHubunganKeluarga || '-'}</td>
            <td>${j.tingkatPendidikan || '-'}</td>
            <td style="text-align: center;">${j.statusEkonomi || '-'}</td>
            <td style="text-align: center;">${j.kelancaranSambung || '-'}</td>
            <td>${j.nomorHp || '-'}</td>
          </tr>
        `;
      });

      printContainer.innerHTML = `
        <div style="font-family: Arial, sans-serif; color: #111827; padding: 10px;">
          <div style="border-bottom: 2px solid #059669; padding-bottom: 8px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end;">
            <div>
              <h2 style="margin: 0; color: #047857; font-size: 1.3rem; font-weight: 800; letter-spacing: 0.5px;">DATA MASTER JAMAAH</h2>
              <div style="font-size: 0.85rem; color: #4b5563; font-weight: 600; margin-top: 2px;">AJI - YAYASAN ASSALAM BAROKAH JAMIUL HUDA</div>
            </div>
            <div style="text-align: right; font-size: 0.78rem; color: #6b7280;">
              <div>Dicetak: ${dateStr}, ${timeStr} WIB</div>
              <div>Total: <b>${list.length}</b> Jamaah</div>
            </div>
          </div>

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; margin-bottom: 12px; font-size: 0.75rem; color: #334155; display: flex; flex-wrap: wrap; gap: 12px;">
            <div><b>Kelompok:</b> ${kelompokVal}</div>
            <div><b>Status Pernikahan:</b> ${pernikahanVal}</div>
            <div><b>Peramutan:</b> ${peramutanVal}</div>
            <div><b>Status Ekonomi:</b> ${ekonomiVal}</div>
            <div><b>Keaktifan:</b> ${statusKeaktifanVal}</div>
            <div><b>Sambung:</b> ${kelancaranVal}</div>
          </div>

          <table style="width: 100%; border-collapse: collapse; font-size: 8.5pt;">
            <thead>
              <tr style="background-color: #f1f5f9;">
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: center; width: 28px;">No</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: center; width: 55px;">ID</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 6px; text-align: left;">Nama Lengkap</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: left; width: 95px;">Kelompok</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: center; width: 28px;">JK</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: center; width: 35px;">Umur</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: center; width: 80px;">Status Nikah</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: center; width: 75px;">Peramutan</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: left; width: 85px;">Hub. Keluarga</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: left; width: 70px;">Pendidikan</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: center; width: 65px;">Ekonomi</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: center; width: 75px;">Sambung</th>
                <th style="border: 1px solid #cbd5e1; padding: 6px 4px; text-align: left; width: 85px;">No. HP</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div style="margin-top: 25px; display: flex; justify-content: flex-end; font-size: 0.8rem; color: #1f2937;">
            <div style="text-align: center; width: 200px;">
              <div>Mengetahui,</div>
              <div style="font-weight: 600; margin-top: 2px;">Pengurus / Operator</div>
              <div style="height: 50px;"></div>
              <div style="border-bottom: 1px solid #111827; width: 160px; margin: 0 auto;"></div>
              <div style="font-size: 0.75rem; color: #6b7280; margin-top: 3px;">Tanda Tangan & Nama Terang</div>
            </div>
          </div>
        </div>
      `;

      document.body.classList.remove("printing-laporan-bulanan", "printing-rapor-santri");
      document.body.classList.add("printing-jamaah");

      const cleanup = () => {
        document.body.classList.remove("printing-jamaah");
        window.removeEventListener("afterprint", cleanup);
      };
      window.addEventListener("afterprint", cleanup);

      window.print();
    }
    
    window.openJamaahViewModal = openJamaahViewModal;
    window.closeJamaahViewModal = closeJamaahViewModal;
    window.exportJamaahExcel = exportJamaahExcel;
    window.printJamaahPDF = printJamaahPDF;