package com.example.ajiportal.ui.absensi

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Cancel
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Analytics
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.ajiportal.data.DataRepository
import com.example.ajiportal.data.model.Jadwal
import com.example.ajiportal.data.model.Jamaah
import com.example.ajiportal.data.model.Presensi
import com.example.ajiportal.data.model.Pengurus
import com.example.ajiportal.data.model.MasterJenisPengajian
import com.example.ajiportal.utils.EligibilityHelper
import com.example.ajiportal.theme.*
import com.example.ajiportal.ui.components.IslamicMedallion
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

sealed interface AbsensiUiState {
    object Loading : AbsensiUiState
    data class Success(
        val schedules: List<Jadwal>,
        val allJamaah: List<Jamaah>,
        val pengurusRoles: List<Pengurus>,
        val allPengurus: List<Pengurus>,
        val myRole: String,
        val userKelompok: String,
        val masterJenisList: List<MasterJenisPengajian> = emptyList()
    ) : AbsensiUiState
    data class Error(val message: String) : AbsensiUiState
}

class AbsensiViewModel(private val repository: DataRepository) : ViewModel() {
    private val _uiState = MutableStateFlow<AbsensiUiState>(AbsensiUiState.Loading)
    val uiState: StateFlow<AbsensiUiState> = _uiState.asStateFlow()

    private val _presensiMap = MutableStateFlow<Map<String, Presensi>>(emptyMap())
    val presensiMap: StateFlow<Map<String, Presensi>> = _presensiMap.asStateFlow()

    var activeSchedule: Jadwal? = null
        private set

    fun loadData() {
        viewModelScope.launch {
            _uiState.value = AbsensiUiState.Loading
            try {
                val schedules = repository.getSchedules()
                val jamaahList = repository.getAllJamaah()
                val pengurus = repository.getMyPengurusRoles()
                val allPengurus = try { repository.getAllPengurus() } catch (e: Exception) { emptyList() }
                val masterJenis = try { repository.getMasterJenisPengajian() } catch (e: Exception) { emptyList() }
                val role = repository.sessionManager.getRole() ?: "jamaah"
                var userKelompok = repository.sessionManager.getKelompok() ?: ""
                val roleLower = role.lowercase().trim()

                val isDesaOrHigher = roleLower == "admin" ||
                    roleLower.contains("desa") ||
                    roleLower.contains("daerah") ||
                    userKelompok.equals("semua", ignoreCase = true) ||
                    pengurus.any { p ->
                        val t = (p.tingkatPengurus ?: "").lowercase()
                        t.contains("desa") || t.contains("daerah")
                    }
                
                // Fallback to linked jamaah's kelompok only if userKelompok is blank and not desa/admin
                if (userKelompok.isBlank() && !isDesaOrHigher) {
                    val myProfile = repository.getMyProfile()
                    if (myProfile != null && !myProfile.kelompokPengajian.isNullOrBlank()) {
                        userKelompok = myProfile.kelompokPengajian.trim()
                    }
                }

                // Operator Desa dan Pengurus Desa dapat melihat semua kelompok
                val effectiveUserKelompok = if (isDesaOrHigher) "Semua" else userKelompok
                val isRestricted = !isDesaOrHigher && (roleLower == "operator kelompok" || roleLower == "pengurus kelompok" || roleLower == "jamaah" || roleLower == "user")
                
                val filteredSchedules = if (isRestricted && effectiveUserKelompok.isNotBlank() && !effectiveUserKelompok.equals("semua", ignoreCase = true)) {
                    schedules.filter { s ->
                        val tk = (s.tingkatPengajian ?: "").lowercase()
                        val isKelompok = tk.contains("kelompok") || (!tk.contains("desa") && !tk.contains("daerah"))
                        if (isKelompok) {
                            val sk = (s.kelompokPengajian ?: "").trim().lowercase()
                            val jk = effectiveUserKelompok.trim().lowercase()
                            sk == jk
                        } else {
                            true
                        }
                    }
                } else {
                    schedules
                }
                
                // Find today's active schedule from the filtered list
                activeSchedule = findActiveSchedule(filteredSchedules)
                
                _uiState.value = AbsensiUiState.Success(
                    schedules = filteredSchedules,
                    allJamaah = jamaahList,
                    pengurusRoles = pengurus,
                    allPengurus = allPengurus,
                    myRole = role,
                    userKelompok = effectiveUserKelompok,
                    masterJenisList = masterJenis
                )

                activeSchedule?.let {
                    loadPresensiForSession(it.id)
                }
            } catch (e: Exception) {
                _uiState.value = AbsensiUiState.Error(e.message ?: "Gagal memuat data presensi.")
            }
        }
    }

    fun loadPresensiForSession(sessionId: Int) {
        viewModelScope.launch {
            try {
                val presensiList = repository.getPresensiForSession(sessionId)
                _presensiMap.value = presensiList.associateBy { it.idJamaah }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun updatePresensi(sessionId: Int, jamaahId: String, status: String, keterangan: String?, onResult: (Boolean) -> Unit) {
        viewModelScope.launch {
            val success = repository.submitPresensi(sessionId, jamaahId, status, keterangan)
            if (success) {
                loadPresensiForSession(sessionId)
            }
            onResult(success)
        }
    }

    private fun findActiveSchedule(schedules: List<Jadwal>): Jadwal? {
        val todayStr = LocalDate.now().toString()
        val todaySchedules = schedules.filter { it.tanggal == todayStr }
        if (todaySchedules.isEmpty()) return null

        val nowTime = LocalTime.now()
        return todaySchedules.find { schedule ->
            val startStr = schedule.waktuMulai
            val endStr = schedule.waktuSelesai
            if (startStr != null) {
                val startTime = parseLocalTime(startStr)
                val endTime = if (endStr != null) parseLocalTime(endStr) else startTime?.plusHours(2)
                if (startTime != null && endTime != null) {
                    !nowTime.isBefore(startTime) && !nowTime.isAfter(endTime)
                } else {
                    false
                }
            } else {
                false
            }
        } ?: todaySchedules.firstOrNull()
    }

    private fun parseLocalTime(timeStr: String): LocalTime? {
        return try {
            val clean = timeStr.trim()
            val parts = clean.split(":")
            if (parts.size >= 2) {
                val hour = parts[0].toIntOrNull() ?: 0
                val min = parts[1].toIntOrNull() ?: 0
                val sec = if (parts.size >= 3) parts[2].toIntOrNull() ?: 0 else 0
                LocalTime.of(hour, min, sec)
            } else {
                null
            }
        } catch (e: Exception) {
            null
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AbsensiScreen(
    repository: DataRepository,
    modifier: Modifier = Modifier
) {
    val viewModel: AbsensiViewModel = viewModel { AbsensiViewModel(repository) }
    val uiState by viewModel.uiState.collectAsState()
    val presensiMap by viewModel.presensiMap.collectAsState()
    val context = LocalContext.current

    LaunchedEffect(Unit) {
        viewModel.loadData()
    }

    when (val state = uiState) {
        is AbsensiUiState.Loading -> {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = EmeraldPrimary)
            }
        }
        is AbsensiUiState.Error -> {
            Box(modifier = Modifier.fillMaxSize().padding(16.dp), contentAlignment = Alignment.Center) {
                Text(text = state.message, color = ColorDanger, textAlign = TextAlign.Center)
            }
        }
        is AbsensiUiState.Success -> {
            var searchQuery by remember { mutableStateOf("") }

            val roleLower = state.myRole.lowercase().trim()
            val isDesaOrHigher = remember(roleLower, state.pengurusRoles, state.userKelompok) {
                roleLower == "admin" ||
                roleLower.contains("desa") ||
                roleLower.contains("daerah") ||
                state.userKelompok.equals("semua", ignoreCase = true) ||
                state.pengurusRoles.any { p ->
                    val t = (p.tingkatPengurus ?: "").lowercase()
                    t.contains("desa") || t.contains("daerah")
                }
            }

            val isKelompokLocked = remember(state.userKelompok, isDesaOrHigher) {
                !isDesaOrHigher && 
                state.userKelompok.isNotBlank() && 
                !state.userKelompok.equals("semua", ignoreCase = true)
            }

            val allKelompokOptions = remember(state.allJamaah) {
                val fromDb = state.allJamaah.map { it.kelompokPengajian.trim() }.filter { it.isNotBlank() }.distinct()
                val standard = listOf("Pondok Melati", "Pondok Melati Selatan", "Jatiranggon", "Chandra")
                val combined = (standard + fromDb).distinct().sorted()
                listOf("Semua") + combined
            }

            var selectedKelompok by remember(state.userKelompok, isKelompokLocked, isDesaOrHigher) {
                mutableStateOf(if (isKelompokLocked) state.userKelompok.trim() else "Semua")
            }

            val activeKelompok = if (isKelompokLocked) state.userKelompok.trim() else selectedKelompok

            // Filter schedules according to selected / active kelompok
            // Pengajian Tingkat Desa dan Daerah tetap muncul untuk semua kelompok karena melibatkan seluruh jamaah
            val filteredSchedulesByKelompok = remember(state.schedules, activeKelompok) {
                val k = activeKelompok.trim().lowercase()
                if (k.isEmpty() || k == "semua") {
                    state.schedules
                } else {
                    state.schedules.filter { s ->
                        val sk = (s.kelompokPengajian ?: "").trim().lowercase()
                        val tk = (s.tingkatPengajian ?: "").trim().lowercase()
                        val isDesaOrDaerah = tk.contains("desa") || tk.contains("daerah") || sk == "desa" || sk == "daerah" || sk == "semua"
                        sk == k || isDesaOrDaerah
                    }
                }
            }

            // Filter today's schedules & define visible sessions based on filtered schedules
            val todayStr = LocalDate.now().toString()
            val todaySchedules = filteredSchedulesByKelompok.filter { it.tanggal == todayStr }
            
            // Show today's sessions for selected kelompok, or fallback to the latest 5 sessions
            val visibleSessions = remember(todaySchedules, filteredSchedulesByKelompok) {
                if (todaySchedules.isNotEmpty()) {
                    todaySchedules
                } else {
                    filteredSchedulesByKelompok.sortedByDescending { it.tanggal + " " + (it.waktuMulai ?: "") }.take(5)
                }
            }

            var selectedSession by remember { mutableStateOf<Jadwal?>(null) }
            
            LaunchedEffect(viewModel.activeSchedule, visibleSessions) {
                if (visibleSessions.isNotEmpty()) {
                    if (selectedSession == null || visibleSessions.none { it.id == selectedSession?.id }) {
                        selectedSession = viewModel.activeSchedule?.takeIf { act -> visibleSessions.any { it.id == act.id } }
                            ?: visibleSessions.firstOrNull()
                    }
                } else {
                    selectedSession = null
                }
            }

            LaunchedEffect(selectedSession) {
                selectedSession?.let {
                    viewModel.loadPresensiForSession(it.id)
                }
            }

            // Check if current user is authorized (admin/operator/pengurus)
            val isAuthorized = remember(state.myRole, state.pengurusRoles) {
                val r = state.myRole.lowercase().trim()
                r == "admin" || 
                r.contains("operator") || 
                r.contains("pengurus") || 
                state.pengurusRoles.isNotEmpty()
            }

            val canEditOrDelete = remember(state.myRole) {
                val r = state.myRole.lowercase().trim()
                r == "admin" || r.contains("operator")
            }

            var dialogTargetJamaah by remember { mutableStateOf<Pair<Jamaah, String>?>(null) } // Jamaah and Status (Online/Izin)
            var dialogKeterangan by remember { mutableStateOf("") }
            var isSubmittingPresensi by remember { mutableStateOf(false) }

            Box(
                modifier = modifier
                    .fillMaxSize()
                    .background(MaterialTheme.colorScheme.background)
            ) {
                // Subtle Islamic watermark pattern in background
                IslamicMedallion(
                    modifier = Modifier
                        .align(Alignment.Center)
                        .fillMaxSize(0.7f),
                    color = EmeraldPrimary.copy(alpha = 0.03f)
                )

                var selectedTab by remember { mutableStateOf(0) } // 0: Semua/Input, 1: Hadir Fisik, 2: Online, 3: Izin, 4: Belum
                var selectedGender by remember { mutableStateOf("Semua") } // "Semua", "Laki-laki", "Perempuan"

                val baseList = remember(state.allJamaah, activeKelompok, selectedSession) {
                    val session = selectedSession
                    if (session == null) emptyList()
                    else {
                        val sessionKelompok = (session.kelompokPengajian ?: "").trim()
                        val isSessionSpecificKelompok = sessionKelompok.isNotEmpty() && 
                            !sessionKelompok.equals("semua", ignoreCase = true) && 
                            !sessionKelompok.equals("desa", ignoreCase = true) && 
                            !sessionKelompok.equals("daerah", ignoreCase = true)

                        var list = if (isSessionSpecificKelompok) {
                            state.allJamaah.filter { it.kelompokPengajian.trim().equals(sessionKelompok, ignoreCase = true) }
                        } else {
                            state.allJamaah
                        }

                        if (activeKelompok.isNotEmpty() && !activeKelompok.equals("semua", ignoreCase = true)) {
                            list = list.filter { it.kelompokPengajian.trim().equals(activeKelompok, ignoreCase = true) }
                        }

                        list
                    }
                }

                val sessionTargetJamaah = remember(baseList, selectedSession, state.masterJenisList, state.allPengurus) {
                    val session = selectedSession
                    if (session == null) emptyList()
                    else {
                        val eligible = baseList.filter { j ->
                            EligibilityHelper.isJamaahEligible(j, session, state.masterJenisList, state.allPengurus)
                        }
                        if (eligible.isNotEmpty()) eligible else baseList
                    }
                }

                val currentTargetJamaah = remember(sessionTargetJamaah, selectedGender) {
                    if (selectedGender == "Semua") sessionTargetJamaah
                    else sessionTargetJamaah.filter { it.jenisKelamin.trim().equals(selectedGender, ignoreCase = true) }
                }

                val countFisik = remember(currentTargetJamaah, presensiMap) {
                    currentTargetJamaah.count { presensiMap[it.id]?.status == "Hadir Fisik" }
                }
                val countOnline = remember(currentTargetJamaah, presensiMap) {
                    currentTargetJamaah.count { presensiMap[it.id]?.status == "Online" }
                }
                val countIzin = remember(currentTargetJamaah, presensiMap) {
                    currentTargetJamaah.count { presensiMap[it.id]?.status == "Izin" }
                }
                val countBelum = remember(currentTargetJamaah, presensiMap) {
                    currentTargetJamaah.count { presensiMap[it.id] == null || presensiMap[it.id]?.status == "Alpha" }
                }

                val targetCategory = remember(selectedSession, state.masterJenisList) {
                    val session = selectedSession
                    if (session == null) ""
                    else {
                        val cleanName = (session.jenisPengajian ?: "").trim().lowercase().replace("\\s+".toRegex(), "")
                        val match = state.masterJenisList.find { item ->
                            item.nama.trim().lowercase().replace("\\s+".toRegex(), "") == cleanName
                        }
                        match?.pesertaPengajian?.takeIf { it.isNotBlank() } ?: (session.tingkatPengajian ?: "Umum")
                    }
                }

                val countSemuaInput = remember(baseList, selectedGender) {
                    if (selectedGender == "Semua") baseList.size
                    else baseList.count { it.jenisKelamin.trim().equals(selectedGender, ignoreCase = true) }
                }

                data class StatusTabItem(val id: Int, val label: String, val count: Int, val activeColor: Color)
                val statusTabs = listOf(
                    StatusTabItem(0, "Semua / Input", countSemuaInput, EmeraldPrimary),
                    StatusTabItem(1, "Hadir Fisik", countFisik, Color(0xFF10B981)),
                    StatusTabItem(2, "Online", countOnline, Color(0xFF3B82F6)),
                    StatusTabItem(3, "Izin", countIzin, Color(0xFFF59E0B)),
                    StatusTabItem(4, "Belum", countBelum, Color(0xFF6B7280))
                )

                val filteredJamaah = remember(selectedTab, searchQuery, selectedGender, baseList, currentTargetJamaah, presensiMap) {
                    val searchClean = searchQuery.trim()
                    val tabList = when (selectedTab) {
                        1 -> baseList.filter { presensiMap[it.id]?.status == "Hadir Fisik" }
                        2 -> baseList.filter { presensiMap[it.id]?.status == "Online" }
                        3 -> baseList.filter { presensiMap[it.id]?.status == "Izin" }
                        4 -> currentTargetJamaah.filter { presensiMap[it.id] == null || presensiMap[it.id]?.status == "Alpha" }
                        else -> baseList
                    }

                    val byGender = if (selectedGender == "Semua") {
                        tabList
                    } else {
                        tabList.filter { it.jenisKelamin.trim().equals(selectedGender, ignoreCase = true) }
                    }

                    if (searchClean.isEmpty()) {
                        byGender
                    } else {
                        byGender.filter { it.namaLengkap.contains(searchClean, ignoreCase = true) }
                    }
                }

                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    // Kelompok Filter Bar
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp, vertical = 10.dp)
                            ) {
                                Text("Kelompok:", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = TextMuted)
                                Spacer(modifier = Modifier.width(8.dp))
                                if (isKelompokLocked) {
                                    // Terkunci untuk jamaah/operator yang memiliki kelompok spesifik
                                    Box(
                                        modifier = Modifier
                                            .background(EmeraldPrimary.copy(alpha = 0.12f), RoundedCornerShape(16.dp))
                                            .border(1.dp, EmeraldPrimary.copy(alpha = 0.4f), RoundedCornerShape(16.dp))
                                            .padding(horizontal = 12.dp, vertical = 6.dp)
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.Lock,
                                                contentDescription = "Terkunci",
                                                tint = EmeraldDark,
                                                modifier = Modifier.size(13.dp)
                                            )
                                            Text(
                                                text = activeKelompok,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = EmeraldDark
                                            )
                                        }
                                    }
                                } else {
                                    // Pilihan kelompok untuk user dengan status Semua atau Operator/Pengurus Desa
                                    androidx.compose.foundation.lazy.LazyRow(
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        contentPadding = PaddingValues(vertical = 2.dp)
                                    ) {
                                        items(allKelompokOptions) { kOption ->
                                            val isSelected = activeKelompok.equals(kOption, ignoreCase = true)
                                            Box(
                                                modifier = Modifier
                                                    .background(
                                                        if (isSelected) EmeraldPrimary else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
                                                        RoundedCornerShape(16.dp)
                                                    )
                                                    .border(
                                                        1.dp,
                                                        if (isSelected) EmeraldPrimary else MaterialTheme.colorScheme.outline.copy(alpha = 0.2f),
                                                        RoundedCornerShape(16.dp)
                                                    )
                                                    .clickable { selectedKelompok = kOption }
                                                    .padding(horizontal = 12.dp, vertical = 6.dp)
                                            ) {
                                                Text(
                                                    text = kOption,
                                                    fontSize = 12.sp,
                                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                    color = if (isSelected) Color.White else MaterialTheme.colorScheme.onSurface
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // Active Session Selector Card
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Text(
                                    text = if (todaySchedules.isNotEmpty()) "Pilih Sesi Pengajian Hari Ini" else "Pilih Sesi Pengajian Terbaru",
                                    fontSize = 13.sp,
                                    color = EmeraldDark,
                                    fontWeight = FontWeight.Bold
                                )
                                Spacer(modifier = Modifier.height(8.dp))

                                if (visibleSessions.isEmpty()) {
                                    Text(
                                        text = "Tidak ada jadwal pengajian tersedia.",
                                        fontSize = 14.sp,
                                        color = TextMuted,
                                        fontWeight = FontWeight.Medium
                                    )
                                } else {
                                    androidx.compose.foundation.lazy.LazyRow(
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        contentPadding = PaddingValues(vertical = 4.dp),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        items(visibleSessions) { s ->
                                            val isSelected = selectedSession?.id == s.id
                                            val chipColor = if (isSelected) EmeraldPrimary else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)
                                            val textColor = if (isSelected) Color.White else MaterialTheme.colorScheme.onSurface
                                            val borderColor = if (isSelected) EmeraldPrimary else MaterialTheme.colorScheme.outline.copy(alpha = 0.2f)
                                            
                                            Box(
                                                modifier = Modifier
                                                    .background(chipColor, RoundedCornerShape(12.dp))
                                                    .border(1.dp, borderColor, RoundedCornerShape(12.dp))
                                                    .clickable {
                                                        selectedSession = s
                                                    }
                                                    .padding(horizontal = 14.dp, vertical = 8.dp)
                                            ) {
                                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                                    Text(
                                                        text = s.jenisPengajian ?: "Pengajian",
                                                        fontSize = 13.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        color = textColor
                                                    )
                                                    Text(
                                                        text = if (s.tanggal == todayStr) "Hari Ini (${s.waktuMulai ?: ""})" else "${s.tanggal} (${s.waktuMulai ?: ""})",
                                                        fontSize = 10.sp,
                                                        color = if (isSelected) Color.White.copy(alpha = 0.8f) else TextMuted
                                                    )
                                                }
                                            }
                                        }
                                    }

                                    selectedSession?.let { s ->
                                        Spacer(modifier = Modifier.height(10.dp))
                                        Text(
                                            text = "Detail Materi & Pengajar:",
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = EmeraldDark
                                        )
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = formatMateriPengajar(s.materiPengajar),
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Medium,
                                            color = MaterialTheme.colorScheme.onSurface,
                                            lineHeight = 16.sp
                                        )
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(
                                            text = "Tingkat: ${s.tingkatPengajian ?: "Umum"} | Kelompok: ${s.kelompokPengajian ?: "Semua"}",
                                            fontSize = 11.sp,
                                            color = TextMuted
                                        )
                                    }
                                }
                            }
                        }
                    }

                    if (selectedSession == null) {
                        item {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(32.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "Silakan pilih sesi pengajian terlebih dahulu.",
                                    color = TextMuted,
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    } else {
                        val session = selectedSession!!

                        // Informasi Prosentase Kehadiran Sesi Sesuai Jadwal
                        item {
                            SesiKehadiranStatsCard(
                                session = session,
                                targetCategory = targetCategory,
                                totalTarget = currentTargetJamaah.size,
                                hadirFisik = countFisik,
                                online = countOnline,
                                izin = countIzin,
                                belum = countBelum,
                                selectedGender = selectedGender,
                                selectedKelompok = activeKelompok
                            )
                        }

                        // Search input
                        item {
                            OutlinedTextField(
                                value = searchQuery,
                                onValueChange = { searchQuery = it },
                                label = { Text(if (selectedTab == 0) "Cari Nama Jamaah untuk Presensi" else "Filter Nama Jamaah") },
                                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = EmeraldPrimary) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = EmeraldPrimary,
                                    focusedLabelColor = EmeraldPrimary
                                ),
                                shape = RoundedCornerShape(12.dp)
                            )
                        }



                        // Gender Filter Bar
                        item {
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("JK:", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = TextMuted)
                                listOf("Semua", "Laki-laki", "Perempuan").forEach { genderOption ->
                                    val isSelected = selectedGender == genderOption
                                    Box(
                                        modifier = Modifier
                                            .background(
                                                if (isSelected) EmeraldPrimary.copy(alpha = 0.15f) else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
                                                RoundedCornerShape(16.dp)
                                            )
                                            .border(
                                                1.dp,
                                                if (isSelected) EmeraldPrimary else MaterialTheme.colorScheme.outline.copy(alpha = 0.2f),
                                                RoundedCornerShape(16.dp)
                                            )
                                            .clickable { selectedGender = genderOption }
                                            .padding(horizontal = 12.dp, vertical = 5.dp)
                                    ) {
                                        Text(
                                            text = genderOption,
                                            fontSize = 11.sp,
                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                            color = if (isSelected) EmeraldDark else MaterialTheme.colorScheme.onSurface
                                        )
                                    }
                                }
                            }
                        }

                        // Sub-menu Tabs Row for Presence Status Filtering
                        item {
                            androidx.compose.foundation.lazy.LazyRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                contentPadding = PaddingValues(vertical = 2.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                items(statusTabs) { tab ->
                                    val isSelected = selectedTab == tab.id
                                    val bgColor = if (isSelected) tab.activeColor else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)
                                    val textColor = if (isSelected) Color.White else MaterialTheme.colorScheme.onSurface
                                    val borderColor = if (isSelected) tab.activeColor else MaterialTheme.colorScheme.outline.copy(alpha = 0.2f)

                                    Box(
                                        modifier = Modifier
                                            .background(bgColor, RoundedCornerShape(20.dp))
                                            .border(1.dp, borderColor, RoundedCornerShape(20.dp))
                                            .clickable { selectedTab = tab.id }
                                            .padding(horizontal = 14.dp, vertical = 7.dp)
                                    ) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(
                                                text = tab.label,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = textColor
                                            )
                                            if (tab.id != 0) {
                                                Spacer(modifier = Modifier.width(6.dp))
                                                Box(
                                                    modifier = Modifier
                                                        .background(if (isSelected) Color.White.copy(alpha = 0.25f) else tab.activeColor.copy(alpha = 0.15f), RoundedCornerShape(10.dp))
                                                        .padding(horizontal = 6.dp, vertical = 2.dp)
                                                ) {
                                                    Text(
                                                        text = "${tab.count}",
                                                        fontSize = 10.sp,
                                                        fontWeight = FontWeight.ExtraBold,
                                                        color = if (isSelected) Color.White else tab.activeColor
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        if (filteredJamaah.isEmpty()) {
                            item {
                                val kLabel = if (activeKelompok != "Semua") "$activeKelompok • " else ""
                                val emptyMessage = when {
                                    searchQuery.trim().isNotEmpty() -> "Jamaah dengan nama \"$searchQuery\" tidak ditemukan pada filter ini."
                                    selectedTab == 1 -> "Belum ada jamaah ($kLabel$selectedGender) yang tercatat Hadir Fisik pada sesi ini."
                                    selectedTab == 2 -> "Belum ada jamaah ($kLabel$selectedGender) yang tercatat Online pada sesi ini."
                                    selectedTab == 3 -> "Belum ada jamaah ($kLabel$selectedGender) yang tercatat Izin pada sesi ini."
                                    selectedTab == 4 -> "Alhamdulillah! Semua jamaah ($kLabel$selectedGender) sasaran sudah tercatat presensi."
                                    else -> "Tidak ada data jamaah ($kLabel$selectedGender)."
                                }
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 32.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = emptyMessage,
                                        color = TextMuted,
                                        textAlign = TextAlign.Center,
                                        fontSize = 13.sp,
                                        modifier = Modifier.padding(horizontal = 24.dp)
                                    )
                                }
                            }
                        } else {
                            items(filteredJamaah, key = { it.id }) { j ->
                                val presensi = presensiMap[j.id]
                                if (selectedTab == 0) {
                                    JamaahAbsensiCard(
                                        jamaah = j,
                                        presensi = presensi,
                                        canEditOrDelete = canEditOrDelete,
                                        onStatusSelected = { status ->
                                            if (status == "Hadir Fisik") {
                                                isSubmittingPresensi = true
                                                viewModel.updatePresensi(session.id, j.id, "Hadir Fisik", null) { success ->
                                                    isSubmittingPresensi = false
                                                    if (success) {
                                                        Toast.makeText(context, "Presensi ${j.namaLengkap} berhasil disimpan.", Toast.LENGTH_SHORT).show()
                                                    } else {
                                                        Toast.makeText(context, "Gagal mengirim presensi.", Toast.LENGTH_SHORT).show()
                                                    }
                                                }
                                            } else {
                                                dialogTargetJamaah = Pair(j, status)
                                                dialogKeterangan = presensi?.keterangan ?: ""
                                            }
                                        },
                                        onReset = {
                                            isSubmittingPresensi = true
                                            viewModel.updatePresensi(session.id, j.id, "Alpha", null) { success ->
                                                isSubmittingPresensi = false
                                                if (success) {
                                                    Toast.makeText(context, "Presensi ${j.namaLengkap} berhasil dihapus.", Toast.LENGTH_SHORT).show()
                                                }
                                            }
                                        }
                                    )
                                } else if (selectedTab == 4) {
                                    // Kartu khusus tab Belum dengan tombol Hadir, Online, dan Izin
                                    JamaahBelumCard(
                                        jamaah = j,
                                        onStatusSelected = { status ->
                                            if (status == "Hadir Fisik") {
                                                isSubmittingPresensi = true
                                                viewModel.updatePresensi(session.id, j.id, "Hadir Fisik", null) { success ->
                                                    isSubmittingPresensi = false
                                                    if (success) {
                                                        Toast.makeText(context, "Presensi ${j.namaLengkap} berhasil disimpan.", Toast.LENGTH_SHORT).show()
                                                    } else {
                                                        Toast.makeText(context, "Gagal mengirim presensi.", Toast.LENGTH_SHORT).show()
                                                    }
                                                }
                                            } else {
                                                dialogTargetJamaah = Pair(j, status)
                                                dialogKeterangan = ""
                                            }
                                        }
                                    )
                                } else {
                                    // Compact list item for Hadir Fisik, Online, Izin tabs with delete button
                                    JamaahListItem(
                                        jamaah = j,
                                        presensi = presensi,
                                        onReset = {
                                            isSubmittingPresensi = true
                                            viewModel.updatePresensi(session.id, j.id, "Alpha", null) { success ->
                                                isSubmittingPresensi = false
                                                if (success) {
                                                    Toast.makeText(context, "Presensi ${j.namaLengkap} berhasil dihapus.", Toast.LENGTH_SHORT).show()
                                                }
                                            }
                                        }
                                    )
                                }
                            }
                        }

                        item {
                            Spacer(modifier = Modifier.height(16.dp))
                        }
                    }
                }
            }

            // Keterangan / Alasan input Dialog for Online & Izin
            if (dialogTargetJamaah != null && selectedSession != null) {
                val (jamaah, status) = dialogTargetJamaah!!
                val session = selectedSession!!

                AlertDialog(
                    onDismissRequest = { dialogTargetJamaah = null },
                    title = {
                        Text(
                            text = "Presensi: $status",
                            fontWeight = FontWeight.Bold,
                            fontSize = 16.sp
                        )
                    },
                    text = {
                        Column {
                            Text(
                                text = "Masukkan keterangan/alasan untuk ${jamaah.namaLengkap}:",
                                fontSize = 13.sp,
                                modifier = Modifier.padding(bottom = 8.dp)
                            )
                            OutlinedTextField(
                                value = dialogKeterangan,
                                onValueChange = { dialogKeterangan = it },
                                label = { Text("Keterangan/Alasan") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = EmeraldPrimary,
                                    focusedLabelColor = EmeraldPrimary
                                )
                            )
                        }
                    },
                    confirmButton = {
                        Button(
                            onClick = {
                                isSubmittingPresensi = true
                                viewModel.updatePresensi(session.id, jamaah.id, status, dialogKeterangan) { success ->
                                    isSubmittingPresensi = false
                                    dialogTargetJamaah = null
                                    if (success) {
                                        Toast.makeText(context, "Presensi $status untuk ${jamaah.namaLengkap} disimpan.", Toast.LENGTH_SHORT).show()
                                    } else {
                                        Toast.makeText(context, "Gagal menyimpan presensi.", Toast.LENGTH_SHORT).show()
                                    }
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldPrimary),
                            enabled = !isSubmittingPresensi
                        ) {
                            Text("Simpan", color = Color.White)
                        }
                    },
                    dismissButton = {
                        TextButton(onClick = { dialogTargetJamaah = null }) {
                            Text("Batal", color = EmeraldDark)
                        }
                    },
                    shape = RoundedCornerShape(16.dp)
                )
            }
        }
    }
}

@Composable
fun JamaahAbsensiCard(
    jamaah: Jamaah,
    presensi: Presensi?,
    canEditOrDelete: Boolean,
    onStatusSelected: (String) -> Unit,
    onReset: () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            // Profile & Name row
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .background(EmeraldLight, RoundedCornerShape(10.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Person,
                        contentDescription = null,
                        tint = EmeraldDark
                    )
                }

                Spacer(modifier = Modifier.width(12.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = jamaah.namaLengkap,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "Kelompok: ${jamaah.kelompokPengajian} | JK: ${jamaah.jenisKelamin}",
                        fontSize = 12.sp,
                        color = TextMuted
                    )
                    if (presensi != null && !presensi.keterangan.isNullOrEmpty()) {
                        Text(
                            text = "Keterangan: ${presensi.keterangan}",
                            fontSize = 11.sp,
                            color = ColorDanger,
                            fontWeight = FontWeight.Medium,
                            modifier = Modifier.padding(top = 2.dp)
                        )
                    }
                }

                // Current Presence Status Badge (Short text only, no layout wrapping)
                presensi?.let { pr ->
                    if (pr.status != "Alpha") {
                        val badgeColor = when (pr.status) {
                            "Hadir Fisik" -> Color(0xFF10B981) // Emerald Green
                            "Online" -> Color(0xFF3B82F6) // Blue
                            "Izin" -> Color(0xFFF59E0B) // Amber
                            else -> Color.Gray
                        }

                        Box(
                            modifier = Modifier
                                .background(badgeColor.copy(alpha = 0.12f), RoundedCornerShape(8.dp))
                                .border(1.dp, badgeColor.copy(alpha = 0.3f), RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = pr.status,
                                color = badgeColor,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Action Buttons
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                val isRecorded = presensi != null && presensi.status != "Alpha"
                val isActionEnabled = !isRecorded || canEditOrDelete
                
                OutlinedButton(
                    onClick = { onStatusSelected("Hadir Fisik") },
                    enabled = isActionEnabled,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(vertical = 4.dp),
                    colors = ButtonDefaults.outlinedButtonColors(
                        contentColor = EmeraldDark
                    ),
                    border = androidx.compose.foundation.BorderStroke(1.dp, EmeraldPrimary.copy(alpha = if (isActionEnabled) 0.4f else 0.1f))
                ) {
                    Text("Hadir", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }

                OutlinedButton(
                    onClick = { onStatusSelected("Online") },
                    enabled = isActionEnabled,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(vertical = 4.dp),
                    colors = ButtonDefaults.outlinedButtonColors(
                        contentColor = ColorInfo
                    ),
                    border = androidx.compose.foundation.BorderStroke(1.dp, ColorInfo.copy(alpha = if (isActionEnabled) 0.4f else 0.1f))
                ) {
                    Text("Online", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }

                OutlinedButton(
                    onClick = { onStatusSelected("Izin") },
                    enabled = isActionEnabled,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(vertical = 4.dp),
                    colors = ButtonDefaults.outlinedButtonColors(
                        contentColor = ColorWarning
                    ),
                    border = androidx.compose.foundation.BorderStroke(1.dp, ColorWarning.copy(alpha = if (isActionEnabled) 0.4f else 0.1f))
                ) {
                    Text("Izin", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }

                if (isRecorded && canEditOrDelete) {
                    IconButton(
                        onClick = onReset,
                        modifier = Modifier
                            .size(32.dp)
                            .background(ColorDanger.copy(alpha = 0.08f), RoundedCornerShape(8.dp))
                            .border(1.dp, ColorDanger.copy(alpha = 0.2f), RoundedCornerShape(8.dp))
                    ) {
                        Icon(
                            imageVector = Icons.Default.Cancel,
                            contentDescription = "Reset Presensi",
                            tint = ColorDanger,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }
        }
    }
}

fun formatMateriPengajar(jsonStr: String?): String {
    if (jsonStr.isNullOrEmpty()) return "-"
    return try {
        val jsonArray = Json.parseToJsonElement(jsonStr).jsonArray
        if (jsonArray.isEmpty()) return "-"
        jsonArray.map { element ->
            val obj = element.jsonObject
            val materi = obj["materi"]?.jsonPrimitive?.content ?: ""
            val pengajar = obj["pengajar_nama"]?.jsonPrimitive?.content ?: ""
            if (materi.isNotEmpty() && pengajar.isNotEmpty()) {
                "$materi (Ustadz/Ustadzah: $pengajar)"
            } else if (materi.isNotEmpty()) {
                materi
            } else {
                pengajar
            }
        }.joinToString("\n• ", prefix = "• ")
    } catch (e: Exception) {
        jsonStr
    }
}

@Composable
fun JamaahBelumCard(
    jamaah: Jamaah,
    onStatusSelected: (String) -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .background(EmeraldLight, RoundedCornerShape(8.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Person,
                        contentDescription = null,
                        tint = EmeraldDark,
                        modifier = Modifier.size(20.dp)
                    )
                }

                Spacer(modifier = Modifier.width(10.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = jamaah.namaLengkap,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "${jamaah.kelompokPengajian} • ${jamaah.jenisKelamin}",
                        fontSize = 11.sp,
                        color = TextMuted
                    )
                }

                Box(
                    modifier = Modifier
                        .background(Color(0xFF6B7280).copy(alpha = 0.12f), RoundedCornerShape(6.dp))
                        .border(1.dp, Color(0xFF6B7280).copy(alpha = 0.25f), RoundedCornerShape(6.dp))
                        .padding(horizontal = 7.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = "Belum",
                        color = Color(0xFF6B7280),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Action Buttons for Hadir, Online, & Izin
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = { onStatusSelected("Hadir Fisik") },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(vertical = 4.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF10B981))
                ) {
                    Icon(
                        imageVector = Icons.Default.CheckCircle,
                        contentDescription = null,
                        modifier = Modifier.size(14.dp),
                        tint = Color.White
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("Hadir", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                }

                Button(
                    onClick = { onStatusSelected("Online") },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(vertical = 4.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF3B82F6))
                ) {
                    Text("Online", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                }

                OutlinedButton(
                    onClick = { onStatusSelected("Izin") },
                    modifier = Modifier.weight(0.8f),
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(vertical = 4.dp),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFF59E0B)),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFF59E0B).copy(alpha = 0.5f))
                ) {
                    Text("Izin", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
fun JamaahListItem(
    jamaah: Jamaah,
    presensi: Presensi?,
    onReset: () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .background(EmeraldLight, RoundedCornerShape(8.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Default.Person,
                    contentDescription = null,
                    tint = EmeraldDark,
                    modifier = Modifier.size(20.dp)
                )
            }

            Spacer(modifier = Modifier.width(10.dp))

            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = jamaah.namaLengkap,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "${jamaah.kelompokPengajian} • ${jamaah.jenisKelamin}",
                    fontSize = 11.sp,
                    color = TextMuted
                )
                if (presensi != null && !presensi.keterangan.isNullOrEmpty()) {
                    Text(
                        text = "Ket: ${presensi.keterangan}",
                        fontSize = 11.sp,
                        color = ColorDanger,
                        fontWeight = FontWeight.Medium,
                        modifier = Modifier.padding(top = 1.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.width(8.dp))

            presensi?.let { pr ->
                if (pr.status != "Alpha") {
                    val badgeColor = when (pr.status) {
                        "Hadir Fisik" -> Color(0xFF10B981)
                        "Online" -> Color(0xFF3B82F6)
                        "Izin" -> Color(0xFFF59E0B)
                        else -> Color.Gray
                    }
                    Box(
                        modifier = Modifier
                            .background(badgeColor.copy(alpha = 0.12f), RoundedCornerShape(6.dp))
                            .border(1.dp, badgeColor.copy(alpha = 0.3f), RoundedCornerShape(6.dp))
                            .padding(horizontal = 7.dp, vertical = 3.dp)
                    ) {
                        Text(
                            text = pr.status,
                            color = badgeColor,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                }
            }

            if (presensi != null && presensi.status != "Alpha") {
                IconButton(
                    onClick = onReset,
                    modifier = Modifier
                        .size(32.dp)
                        .background(ColorDanger.copy(alpha = 0.08f), RoundedCornerShape(8.dp))
                        .border(1.dp, ColorDanger.copy(alpha = 0.2f), RoundedCornerShape(8.dp))
                ) {
                    Icon(
                        imageVector = Icons.Default.Delete,
                        contentDescription = "Hapus Presensi",
                        tint = ColorDanger,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

@Composable
fun SesiKehadiranStatsCard(
    session: Jadwal,
    targetCategory: String,
    totalTarget: Int,
    hadirFisik: Int,
    online: Int,
    izin: Int,
    belum: Int,
    selectedGender: String,
    selectedKelompok: String = "Semua",
    modifier: Modifier = Modifier
) {
    val totalHadir = hadirFisik + online
    val pctKehadiran = if (totalTarget > 0) Math.round((totalHadir.toFloat() / totalTarget) * 100) else 0
    val safePct = pctKehadiran.coerceIn(0, 100)

    val pctFisik = if (totalTarget > 0) Math.round((hadirFisik.toFloat() / totalTarget) * 100) else 0
    val pctOnline = if (totalTarget > 0) Math.round((online.toFloat() / totalTarget) * 100) else 0
    val pctIzin = if (totalTarget > 0) Math.round((izin.toFloat() / totalTarget) * 100) else 0
    val pctBelum = if (totalTarget > 0) Math.round((belum.toFloat() / totalTarget) * 100) else 0

    val pctColor = when {
        safePct >= 75 -> Color(0xFF10B981) // Green
        safePct >= 50 -> Color(0xFFF59E0B) // Amber
        else -> Color(0xFFEF4444) // Red
    }

    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            // Header Row: Title & Percentage
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(28.dp)
                                .background(EmeraldPrimary.copy(alpha = 0.12f), RoundedCornerShape(8.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.Analytics,
                                contentDescription = null,
                                tint = EmeraldPrimary,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "PROSENTASE KEHADIRAN",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = EmeraldDark,
                            letterSpacing = 0.5.sp
                        )
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    val kelompokText = if (selectedKelompok != "Semua") " • Kelompok: $selectedKelompok" else ""
                    val genderText = if (selectedGender != "Semua") " • $selectedGender" else ""
                    Text(
                        text = "${session.jenisPengajian ?: "Pengajian"} • Sasaran: $totalTarget Jamaah ($targetCategory)$kelompokText$genderText",
                        fontSize = 11.sp,
                        color = TextMuted,
                        fontWeight = FontWeight.Medium
                    )
                }

                Spacer(modifier = Modifier.width(12.dp))

                // Percentage Badge
                Column(horizontalAlignment = Alignment.End) {
                    Row(verticalAlignment = Alignment.Bottom) {
                        Text(
                            text = "$safePct",
                            fontSize = 26.sp,
                            fontWeight = FontWeight.Black,
                            color = pctColor,
                            lineHeight = 26.sp
                        )
                        Text(
                            text = "%",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            color = pctColor,
                            modifier = Modifier.padding(bottom = 2.dp, start = 1.dp)
                        )
                    }
                    Text(
                        text = "$totalHadir/$totalTarget Hadir",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextMuted
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Multi-segment progress bar
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(8.dp)
                    .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f), RoundedCornerShape(4.dp))
            ) {
                if (totalTarget > 0) {
                    Row(modifier = Modifier.fillMaxSize()) {
                        val weightFisik = (hadirFisik.toFloat() / totalTarget).coerceIn(0f, 1f)
                        val weightOnline = (online.toFloat() / totalTarget).coerceIn(0f, 1f)
                        val weightIzin = (izin.toFloat() / totalTarget).coerceIn(0f, 1f)
                        val weightBelum = (belum.toFloat() / totalTarget).coerceIn(0f, 1f)

                        if (weightFisik > 0f) {
                            Box(
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .weight(weightFisik)
                                    .background(Color(0xFF10B981))
                            )
                        }
                        if (weightOnline > 0f) {
                            Box(
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .weight(weightOnline)
                                    .background(Color(0xFF3B82F6))
                            )
                        }
                        if (weightIzin > 0f) {
                            Box(
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .weight(weightIzin)
                                    .background(Color(0xFFF59E0B))
                            )
                        }
                        if (weightBelum > 0f) {
                            Box(
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .weight(weightBelum)
                                    .background(Color(0xFF9CA3AF).copy(alpha = 0.35f))
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // 4 Mini Breakdown Chips
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                StatusMiniChip(
                    label = "Fisik",
                    count = hadirFisik,
                    pct = pctFisik,
                    color = Color(0xFF10B981)
                )
                StatusMiniChip(
                    label = "Online",
                    count = online,
                    pct = pctOnline,
                    color = Color(0xFF3B82F6)
                )
                StatusMiniChip(
                    label = "Izin",
                    count = izin,
                    pct = pctIzin,
                    color = Color(0xFFF59E0B)
                )
                StatusMiniChip(
                    label = "Belum",
                    count = belum,
                    pct = pctBelum,
                    color = Color(0xFF6B7280)
                )
            }
        }
    }
}

@Composable
private fun StatusMiniChip(
    label: String,
    count: Int,
    pct: Int,
    color: Color
) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(6.dp)
                    .background(color, RoundedCornerShape(3.dp))
            )
            Spacer(modifier = Modifier.width(4.dp))
            Text(
                text = label,
                fontSize = 11.sp,
                fontWeight = FontWeight.Medium,
                color = TextMuted
            )
        }
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = "$count ($pct%)",
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onSurface
        )
    }
}
