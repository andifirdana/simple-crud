document.addEventListener(
  "DOMContentLoaded",
  () => {
    // ================================================
    // ELEMENT
    // ================================================

    const searchInput =
      document.getElementById(
        "searchKontrak"
      );

    const filterJenis =
      document.getElementById(
        "filterJenis"
      );

    const filterStatus =
      document.getElementById(
        "filterStatus"
      );
    const filterPengadaan = document.getElementById("filterPengadaan");

    const resetFilter =
      document.getElementById(
        "resetFilter"
      );

    const tableBody =
      document.getElementById(
        "kontrakTableBody"
      );

    const totalKontrak =
      document.getElementById(
        "totalKontrak"
      );

    const totalKontrakAktif = document.getElementById("totalKontrakAktif");
    const totalKontrakSelesai = document.getElementById("totalKontrakSelesai");
    const totalKontrakDiperpanjang = document.getElementById("totalKontrakDiperpanjang");
    const totalKontrakBerakhir = document.getElementById("totalKontrakBerakhir");
    const totalKontrak90Hari = document.getElementById("totalKontrak90Hari");
    const totalKontrakBelumDitentukan = document.getElementById("totalKontrakBelumDitentukan");
    const formatJumlahKontrak = new Intl.NumberFormat("id-ID");
    const kartuStatus = document.querySelectorAll("[data-contract-status]");
    const filterContext = document.getElementById("contractFilterContext");
    const clearPeriod = document.getElementById("clearContractPeriod");
    const feedback = document.getElementById("contractFeedback");
    const tableRegion = document.getElementById("contractTableRegion");
    const pagination = document.getElementById("contractPagination");

    const tableSummary =
      document.getElementById(
        "tableSummary"
      );

    const paginationInfo =
      document.getElementById(
        "paginationInfo"
      );

    const pageInfo =
      document.getElementById(
        "pageInfo"
      );

    const prevPage =
      document.getElementById(
        "prevPage"
      );

    const nextPage =
      document.getElementById(
        "nextPage"
      );

    const noteModal = document.getElementById("contractNoteModal");
    const noteForm = document.getElementById("contractNoteForm");
    const noteStatus = document.getElementById("contractStatusInput");
    const noteInput = document.getElementById("contractNoteInput");
    const noteContext = document.getElementById("contractNoteContext");
    const noteError = document.getElementById("contractNoteError");
    const noteCancel = document.getElementById("contractNoteCancel");
    const noteSave = document.getElementById("contractNoteSave");
    const uploadModal = document.getElementById("contractUploadModal");
    const uploadForm = document.getElementById("contractUploadForm");
    const uploadCategory = document.getElementById("contractUploadCategory");
    const uploadNumber = document.getElementById("contractUploadNumber");
    const uploadInput = document.getElementById("contractUploadFile");
    const uploadContext = document.getElementById("contractUploadContext");
    const uploadError = document.getElementById("contractUploadError");
    const uploadCancel = document.getElementById("contractUploadCancel");
    const uploadSave = document.getElementById("contractUploadSave");
    const uploadNotice = document.getElementById("contractUploadNotice");
    const documentsPanel = document.getElementById("contractDocumentsPanel");
    const documentsTitle = document.getElementById("contractDocumentsTitle");
    const documentsBody = document.getElementById("contractDocumentsBody");
    const documentsCount = document.getElementById("contractDocumentsCount");
    const documentsProject = document.getElementById("contractDocumentsProject");
    const documentsRelation = document.getElementById("contractDocumentsRelation");
    const documentsList = document.getElementById("contractDocumentsList");
    const documentsEmpty = document.getElementById("contractDocumentsEmpty");
    const documentsClose = document.getElementById("closeContractDocuments");
    const documentsUpload = document.getElementById("contractDocumentsUpload");
    const logModal = document.getElementById("contractLogModal");
    const logContext = document.getElementById("contractLogContext");
    const logMessage = document.getElementById("contractLogMessage");
    const logResults = document.getElementById("contractLogResults");
    const logBody = document.getElementById("contractLogBody");
    const formatWaktuLog = new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta"
    });
    let displayedContracts = [];
    let selectedDocumentContract = null;
    let editedContract = null;
    let noteSaving = false;
    let uploadContract = null;
    let uploadPending = false;
    let logRequestId = 0;

    // ================================================
    // STATE
    // ================================================

   // ================================================
// FILTER DARI URL DASHBOARD
// ================================================

const urlParams =
  new URLSearchParams(
    window.location.search
  );

const jenisUrl =
  String(
    urlParams.get("jenis") || ""
  ).trim();

const statusUrl =
  String(
    urlParams.get("status") || ""
  )
    .trim()
    .toLowerCase();

const periodeUrl =
  String(
    urlParams.get("periode") || ""
  )
    .trim()
    .toLowerCase();

const state = {
  page: 1,
  limit: 20,
  totalData: 0,
  totalPages: 1,
  search: (urlParams.get("search") ?? "").trim(),

  jenis:
    [
      "Klien",
      "Partner"
    ].includes(jenisUrl)
      ? jenisUrl
      : "",

  status: [...filterStatus.options].some(option => option.value === statusUrl)
    ? statusUrl
    : "",
  pengadaan: (urlParams.get("status_pengadaan") ?? "").trim().toLowerCase(),

  periode:
    periodeUrl === "3-bulan"
      ? "3-bulan"
      : ""
};

/*
 * Munculkan filter URL di dropdown.
 */
filterJenis.value =
  state.jenis;

filterStatus.value =
  state.status;

searchInput.value = state.search;

    let searchTimer = null;
    let latestRequest = 0;

    // ================================================
    // FETCH JSON
    // ================================================

    async function fetchJSON(
      url,
      options = {}
    ) {
      const response =
        await fetch(
          url,
          {
            credentials:
              "same-origin",

            ...options
          }
        );

      const result =
        await response.json()
          .catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.error ||
          "Terjadi kesalahan pada server."
        );
      }

      return result;
    }

    // ================================================
    // ESCAPE HTML
    // ================================================

    function escapeHTML(value) {
      return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll(
          "'",
          "&#039;"
        );
    }

    // ================================================
    // FORMAT TANGGAL
    // ================================================

    const formatTanggalKontrak = new Intl.DateTimeFormat("id-ID", {
      day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
    });

    function renderTanggal(value) {
      const iso = String(value ?? "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "—";
      const date = new Date(`${iso}T00:00:00Z`);
      if (Number.isNaN(date.getTime())) return "—";
      return `<time datetime="${iso}">${formatTanggalKontrak.format(date)}</time>`;
    }

    function getRelationBadge(jenis) {
      if (!jenis) return "";
      const color = jenis === "Partner" ? "relation-partner" : "relation-klien";
      return `<span class="relation-badge ${color}">${escapeHTML(jenis)}</span>`;
    }

    function getBerakhirBadge(item) {
      const hari = item.sisa_hari == null ? NaN : Number(item.sisa_hari);
      let label = "Belum ditentukan";
      let warna = "empty-badge";

      if (item.status_kontrak === "selesai") {
        label = "Kontrak selesai";
        warna = "completed-badge";
      } else if (item.status_kontrak === "diperpanjang") {
        label = "Kontrak diperpanjang";
        warna = "extended-badge";
      } else if (item.status_kontrak === "berakhir") {
        label = "Sudah berakhir";
        warna = "expired-badge";
      } else if (hari === 0) {
        label = "Berakhir hari ini";
        warna = "today-badge";
      } else if (Number.isFinite(hari) && hari > 0) {
        label = `${hari} hari lagi`;
        warna = hari <= 90 ? "warning-badge" : "active-badge";
      }

      return `<span class="contract-time-badge ${warna}">${label}</span>`;
    }

    function renderStatusKontrak(kontrak) {
      const status = Array.isArray(kontrak.status_monitoring) ? kontrak.status_monitoring.join(", ") : "";
      const catatan = String(kontrak.catatan ?? "").trim();
      const waktu = kontrak.status_monitoring_waktu ? new Date(kontrak.status_monitoring_waktu) : null;
      const waktuTampil = waktu && Number.isFinite(waktu.getTime())
        ? `<time class="contract-status-time" datetime="${waktu.toISOString()}">${formatWaktuLog.format(waktu)} WIB</time>`
        : "";

      return `
        <strong class="contract-status-name">${escapeHTML(status || "Belum ada status")}</strong>
        ${catatan ? `<span class="contract-status-note">${escapeHTML(catatan)}</span>` : ""}
        ${waktuTampil}
      `;
    }

    function dokumenKontrak(kontrak) {
      return Array.isArray(kontrak.dokumen_kontrak) ? kontrak.dokumen_kontrak : [];
    }

    function labelJumlahDokumen(jumlah) {
      return `${formatJumlahKontrak.format(jumlah)} dokumen`;
    }

    function kontrakSama(a, b) {
      return Boolean(a && b && a.jenis_relasi === b.jenis_relasi && a.kontrak_id === b.kontrak_id);
    }

    function urlDokumenKontrak(kontrak) {
      const jenis = encodeURIComponent(kontrak.jenis_relasi.toLowerCase());
      return `/api/kontrak/${jenis}/${encodeURIComponent(kontrak.kontrak_id)}/dokumen`;
    }

    function perbaruiSorotanDokumen() {
      for (const tombol of tableBody.querySelectorAll("[data-contract-documents]")) {
        const kontrak = displayedContracts[Number(tombol.dataset.contractDocuments)];
        const aktif = kontrakSama(kontrak, selectedDocumentContract);
        tombol.setAttribute("aria-expanded", String(aktif));
        tombol.closest("tr").classList.toggle("is-document-selected", aktif);
      }
    }

    function renderPanelDokumen(kontrak) {
      const dokumen = dokumenKontrak(kontrak);
      documentsCount.textContent = labelJumlahDokumen(dokumen.length);
      documentsProject.textContent = kontrak.nama_proyek || "—";
      documentsRelation.textContent = [kontrak.jenis_relasi, kontrak.nama_relasi].filter(Boolean).join(" · ");
      documentsEmpty.hidden = dokumen.length > 0;
      documentsList.hidden = dokumen.length === 0;
      documentsList.innerHTML = dokumen.map(file => {
        const judul = file.nama_file_asli || file.nama_dokumen || "Dokumen kontrak";
        const jenis = file.nama_dokumen !== judul ? file.nama_dokumen : "";
        const url = `${urlDokumenKontrak(kontrak)}/${encodeURIComponent(file.dokumen_id)}`;
        return `
          <li>
            <div class="contract-document-info">
              <strong class="contract-document-name">${escapeHTML(judul)}</strong>
              ${jenis ? `<span class="contract-document-detail">${escapeHTML(jenis)}</span>` : ""}
              ${file.nomor_dokumen ? `<span class="contract-document-detail contract-document-number">No. ${escapeHTML(file.nomor_dokumen)}</span>` : ""}
            </div>
            <a class="document-link" href="${url}" target="_blank" rel="noopener" aria-label="${escapeHTML(`Buka ${judul}`)}">Buka</a>
          </li>`;
      }).join("");
    }

    function bukaPanelDokumen(kontrak) {
      uploadNotice.hidden = true;
      selectedDocumentContract = kontrak;
      renderPanelDokumen(kontrak);
      documentsPanel.hidden = false;
      documentsBody.scrollTop = 0;
      perbaruiSorotanDokumen();
      documentsTitle.focus();
    }

    function tutupPanelDokumen() {
      selectedDocumentContract = null;
      uploadNotice.hidden = true;
      documentsPanel.hidden = true;
      perbaruiSorotanDokumen();
    }

    function tutupPanelDokumenDariPanel() {
      const tombol = tableBody.querySelector('[data-contract-documents][aria-expanded="true"]');
      tutupPanelDokumen();
      tombol?.focus();
    }

    documentsClose.addEventListener("click", tutupPanelDokumenDariPanel);
    documentsPanel.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        tutupPanelDokumenDariPanel();
      }
    });
    documentsUpload.addEventListener("click", () => {
      if (selectedDocumentContract && !uploadPending) bukaUploadKontrak(selectedDocumentContract);
    });

    function renderTable(data, bisaBukaDetailProyek) {
      displayedContracts = Array.isArray(data) ? data : [];
      if (displayedContracts.length === 0) {
        const pesan = adaFilterAktif() ? "Tidak ada kontrak yang cocok dengan filter." : "Belum ada data kontrak.";
        tableBody.innerHTML = `<tr role="row"><td role="cell" colspan="4" class="table-message">${pesan}</td></tr>`;
      } else {
        tableBody.innerHTML = displayedContracts.map((item, index) => {
          const namaProyek = escapeHTML(item.nama_proyek || "—");
          const jumlahDokumen = dokumenKontrak(item).length;
          return `
            <tr role="row">
              <th scope="row" role="rowheader" class="contract-project-cell">
                <div class="contract-project-name">
                  ${bisaBukaDetailProyek && item.proyek_id
                    ? `<a class="project-detail-link" href="/detail-proyek.html?id=${encodeURIComponent(item.proyek_id)}">${namaProyek}</a>`
                    : namaProyek}
                </div>
                <div class="contract-relation">
                  <span class="relation-name">${escapeHTML(item.nama_relasi || "—")}</span>
                  ${getRelationBadge(item.jenis_relasi)}
                </div>
              </th>
              <td role="cell">
                <span class="contract-mobile-label" aria-hidden="true">Masa berlaku</span>
                ${getBerakhirBadge(item)}
                <dl class="contract-period">
                  <dt>Mulai</dt><dd>${renderTanggal(item.tanggal_mulai)}</dd>
                  <dt>Akhir</dt><dd>${renderTanggal(item.tanggal_akhir)}</dd>
                </dl>
              </td>
              <td role="cell">
                <span class="contract-mobile-label" aria-hidden="true">Status &amp; catatan</span>
                <p class="contract-procurement"><span class="contract-procurement-label">Pengadaan</span>
                  ${escapeHTML(String(item.status_pengadaan ?? "").trim() || "—")}</p>
                <div data-contract-status-summary="${index}">${renderStatusKontrak(item)}</div>
              </td>
              <td role="cell" class="contract-action-cell">
                <div class="contract-status-actions">
                  <button type="button" class="note-button document-count-button${jumlahDokumen === 0 ? " is-empty" : ""}" data-contract-documents="${index}" aria-controls="contractDocumentsPanel" aria-expanded="false" aria-label="${labelJumlahDokumen(jumlahDokumen)} untuk ${namaProyek}">${labelJumlahDokumen(jumlahDokumen)}</button>
                  <button type="button" class="note-button" data-edit-note="${index}" aria-label="Tambah status untuk ${namaProyek}">Tambah status</button>
                  <button type="button" class="note-button" data-contract-log="${index}" aria-label="Riwayat status ${namaProyek}">Riwayat</button>
                </div>
              </td>
            </tr>`;
        }).join("");
      }

      if (selectedDocumentContract) {
        const kontrak = displayedContracts.find(item => kontrakSama(item, selectedDocumentContract));
        if (!kontrak) {
          tutupPanelDokumen();
        } else {
          selectedDocumentContract = kontrak;
          renderPanelDokumen(kontrak);
          perbaruiSorotanDokumen();
        }
      }
    }

    async function muatPilihanStatusKontrak(kontrak) {
      noteStatus.replaceChildren(new Option("Memuat status…", ""));
      noteStatus.disabled = true;
      noteSave.disabled = true;

      try {
        const pilihan = await fetchJSON("/api/proyek/status?flag=kontrak", { cache: "no-store" });
        if (editedContract !== kontrak || !noteModal.open) return;

        if (pilihan.length === 0) {
          noteStatus.replaceChildren(new Option("Status tidak tersedia", ""));
          noteError.textContent = "Belum ada status kontrak aktif di Master Status.";
          noteError.hidden = false;
          return;
        }

        noteStatus.replaceChildren(
          new Option("Pilih status", ""),
          ...pilihan.map(item => new Option(item.deskripsi, String(item.id)))
        );
        noteStatus.disabled = false;
        noteSave.disabled = false;
      } catch {
        if (editedContract !== kontrak || !noteModal.open) return;

        noteStatus.replaceChildren(new Option("Status tidak tersedia", ""));
        noteError.textContent = "Gagal memuat status kontrak.";
        noteError.hidden = false;
      }
    }

    function urlLogKontrak(kontrak) {
      const jenis = encodeURIComponent(kontrak.jenis_relasi.toLowerCase());
      const id = encodeURIComponent(kontrak.kontrak_id);
      return `/api/kontrak/${jenis}/${id}/status-log`;
    }

    function teksKonteksKontrak(item) {
      return `${item.nama_proyek || "-"} · ${item.jenis_relasi} · ${item.nama_relasi || "-"}`;
    }

    function bukaUploadKontrak(kontrak) {
      uploadContract = kontrak;
      uploadForm.reset();
      uploadContext.textContent = teksKonteksKontrak(kontrak);
      uploadError.hidden = true;
      uploadModal.showModal();
    }

    uploadCancel.addEventListener("click", () => uploadModal.close());
    uploadModal.addEventListener("cancel", event => {
      if (uploadPending) event.preventDefault();
    });
    uploadModal.addEventListener("close", () => { uploadContract = null; });

    uploadForm.addEventListener("submit", async event => {
      event.preventDefault();
      if (!uploadContract || uploadPending || !uploadForm.reportValidity()) return;

      const kontrak = uploadContract;
      const payload = new FormData(uploadForm);
      uploadError.hidden = true;
      uploadPending = true;
      uploadCategory.disabled = uploadNumber.disabled = uploadInput.disabled =
        uploadCancel.disabled = uploadSave.disabled = true;
      uploadSave.textContent = "Mengunggah…";

      try {
        const { data: dokumen } = await fetchJSON(urlDokumenKontrak(kontrak), {
          method: "POST",
          body: payload
        });

        if (!dokumen?.dokumen_id) {
          await loadKontrak();
        } else {
          const index = displayedContracts.findIndex(item => kontrakSama(item, kontrak));
          const kontrakTerbaru = displayedContracts[index] || kontrak;
          const list = dokumenKontrak(kontrakTerbaru);
          if (!list.some(item => String(item.dokumen_id) === String(dokumen.dokumen_id))) {
            kontrakTerbaru.dokumen_kontrak = [...list, dokumen];
          }
          const tombol = tableBody.querySelector(`[data-contract-documents="${index}"]`);
          if (tombol) {
            const jumlahDokumen = dokumenKontrak(kontrakTerbaru).length;
            const label = labelJumlahDokumen(jumlahDokumen);
            tombol.textContent = label;
            tombol.setAttribute("aria-label", `${label} untuk ${kontrakTerbaru.nama_proyek || "—"}`);
            tombol.classList.toggle("is-empty", jumlahDokumen === 0);
          }
          if (kontrakSama(selectedDocumentContract, kontrakTerbaru)) {
            selectedDocumentContract = kontrakTerbaru;
            renderPanelDokumen(kontrakTerbaru);
          }
        }

        uploadModal.close();
        if (kontrakSama(selectedDocumentContract, kontrak)) {
          uploadNotice.textContent = "Dokumen kontrak berhasil diunggah.";
          uploadNotice.hidden = false;
        }
      } catch (error) {
        uploadError.textContent = error.message || "Gagal mengunggah dokumen kontrak.";
        uploadError.hidden = false;
      } finally {
        uploadPending = false;
        uploadCategory.disabled = uploadNumber.disabled = uploadInput.disabled =
          uploadCancel.disabled = uploadSave.disabled = false;
        uploadSave.textContent = "Unggah";
      }
    });

    async function bukaLogKontrak(kontrak) {
      const requestId = ++logRequestId;
      logContext.textContent = teksKonteksKontrak(kontrak);
      logResults.hidden = true;
      logMessage.hidden = false;
      logMessage.textContent = "Memuat log kontrak…";
      logModal.showModal();

      try {
        const { data } = await fetchJSON(urlLogKontrak(kontrak), { cache: "no-store" });
        if (requestId !== logRequestId || !logModal.open) return;
        if (!data.length) {
          logMessage.textContent = "Belum ada log untuk kontrak ini.";
          return;
        }

        logBody.innerHTML = data.map(item => {
          const waktu = item.waktu ? new Date(item.waktu) : null;
          const waktuTampil = waktu && !Number.isNaN(waktu.getTime()) ? formatWaktuLog.format(waktu) : "—";
          return `<tr>
            <td>${escapeHTML(item.status.join(", ") || "—")}</td>
            <td>${escapeHTML(item.catatan || "—")}</td>
            <td>${escapeHTML(item.pic || "—")}</td>
            <td>${escapeHTML(waktuTampil)}</td>
          </tr>`;
        }).join("");
        logResults.hidden = false;
        logMessage.hidden = true;
      } catch (error) {
        if (requestId === logRequestId && logModal.open) {
          logMessage.textContent = error.message || "Gagal memuat log kontrak.";
        }
      }
    }

    tableBody.addEventListener("click", event => {
      if (event.target.closest("[data-retry-contracts]")) return loadKontrak();

      const documentsButton = event.target.closest("[data-contract-documents]");
      if (documentsButton) {
        const kontrak = displayedContracts[Number(documentsButton.dataset.contractDocuments)];
        if (kontrakSama(kontrak, selectedDocumentContract)) tutupPanelDokumenDariPanel();
        else if (kontrak) bukaPanelDokumen(kontrak);
        return;
      }

      const logButton = event.target.closest("[data-contract-log]");
      if (logButton) {
        const kontrak = displayedContracts[Number(logButton.dataset.contractLog)];
        if (kontrak) bukaLogKontrak(kontrak);
        return;
      }

      const button = event.target.closest("[data-edit-note]");
      if (!button || noteSaving) return;
      const item = displayedContracts[Number(button.dataset.editNote)];
      if (!item) return;

      editedContract = { ...item };
      noteContext.textContent = teksKonteksKontrak(item);
      noteInput.value = "";
      noteError.hidden = true;
      noteError.textContent = "";
      muatPilihanStatusKontrak(editedContract);
      noteModal.showModal();
    });

    noteCancel.addEventListener("click", () => {
      if (!noteSaving) noteModal.close();
    });

    noteModal.addEventListener("cancel", event => {
      if (noteSaving) event.preventDefault();
    });

    noteModal.addEventListener("close", () => {
      editedContract = null;
    });

    noteForm.addEventListener("submit", async event => {
      event.preventDefault();
      if (noteSaving || noteStatus.disabled || !editedContract || !noteForm.reportValidity()) return;

      const statusDipilih = noteStatus.value;
      const contract = editedContract;
      noteSaving = true;
      noteInput.disabled = true;
      noteStatus.disabled = true;
      noteCancel.disabled = true;
      noteSave.disabled = true;
      noteSave.textContent = "Menyimpan…";
      noteError.hidden = true;

      try {
        const result = await fetchJSON(
          urlLogKontrak(contract),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              catatan: noteInput.value,
              status_ids: [statusDipilih],
              tanggal_mulai: contract.tanggal_mulai ?? null,
              tanggal_akhir: contract.tanggal_akhir ?? null
            })
          }
        );
        if (
          typeof result.catatan !== "string" ||
          !Array.isArray(result.status)
        ) {
          throw new Error("Respons penyimpanan status tidak valid. Muat ulang halaman untuk memeriksa hasilnya.");
        }

        const index = displayedContracts.findIndex(item => kontrakSama(item, contract));
        if (index >= 0) {
          const kontrak = displayedContracts[index];
          kontrak.status_monitoring = result.status;
          kontrak.status_monitoring_waktu = result.waktu;
          kontrak.catatan = result.catatan;
          const cell = tableBody.querySelector(`[data-contract-status-summary="${index}"]`);
          if (cell) cell.innerHTML = renderStatusKontrak(kontrak);
        }

        noteModal.close();
        feedback.textContent = "Status dan catatan kontrak berhasil disimpan.";
        if (index >= 0) tableBody.querySelector(`[data-edit-note="${index}"]`)?.focus({ preventScroll: true });
      } catch (error) {
        noteError.textContent = error.message || "Gagal menyimpan status kontrak.";
        noteError.hidden = false;
      } finally {
        noteSaving = false;
        noteInput.disabled = false;
        noteStatus.disabled = false;
        noteCancel.disabled = false;
        noteSave.disabled = false;
        noteSave.textContent = "Simpan";
        if (noteModal.open) noteInput.focus();
      }
    });

    // ================================================
    // RENDER PAGINATION
    // ================================================

    function renderRingkasan(ringkasan = {}) {
      const format = nilai => nilai == null ? "—" : formatJumlahKontrak.format(nilai);
      totalKontrak.textContent = format(ringkasan.total_kontrak);
      totalKontrakAktif.textContent = format(ringkasan.kontrak_aktif);
      totalKontrakSelesai.textContent = format(ringkasan.kontrak_selesai);
      totalKontrakDiperpanjang.textContent = format(ringkasan.kontrak_diperpanjang);
      totalKontrakBerakhir.textContent = format(ringkasan.sudah_berakhir);
      totalKontrak90Hari.textContent = format(ringkasan.akan_berakhir_90_hari);
      totalKontrakBelumDitentukan.textContent = format(ringkasan.belum_ditentukan);
    }

    function adaFilterAktif() {
      return Boolean(state.search || state.jenis || state.status || state.pengadaan || state.periode);
    }

    function perbaruiTampilanFilter() {
      filterContext.hidden = !state.periode;
      resetFilter.disabled = !adaFilterAktif();
      kartuStatus.forEach(kartu => {
        const aktif = !state.periode && kartu.dataset.contractStatus === state.status;
        kartu.setAttribute("aria-pressed", String(aktif));
      });
    }

    function renderPilihanPengadaan(pilihan = []) {
      const options = pilihan.map(({ value, label }) => new Option(label, value));
      if (state.pengadaan && !options.some(option => option.value === state.pengadaan)) {
        options.push(new Option(state.pengadaan, state.pengadaan));
      }
      filterPengadaan.replaceChildren(new Option("Semua", ""), ...options);
      filterPengadaan.value = state.pengadaan;
      filterPengadaan.disabled = false;
    }

    function renderPagination() {
      pagination.hidden = state.totalPages <= 1;
      const start =
        state.totalData === 0
          ? 0
          : (
              (
                state.page - 1
              ) *
              state.limit
            ) + 1;

      const end =
        Math.min(
          state.page *
          state.limit,
          state.totalData
        );

      tableSummary.textContent =
        `${state.totalData.toLocaleString(
          "id-ID"
        )} kontrak ditemukan`;

      paginationInfo.textContent =
        state.totalData > 0
          ? `${start}–${end} dari ${formatJumlahKontrak.format(state.totalData)} kontrak`
          : "";

      pageInfo.textContent =
        `Halaman ${state.page} ` +
        `dari ${state.totalPages}`;

      prevPage.disabled =
        state.page <= 1;

      nextPage.disabled =
        state.page >=
        state.totalPages;
    }

    // ================================================
    // LOADING TABLE
    // ================================================

    function renderLoading() {
      tableSummary.textContent = "Memuat data…";
      prevPage.disabled = nextPage.disabled = true;
      tableBody.innerHTML = `
        <tr role="row">
          <td
            role="cell"
            colspan="4"
            class="table-message"
          >
            Memuat data kontrak...
          </td>
        </tr>
      `;
    }

    // ================================================
    // ERROR TABLE
    // ================================================

    function renderError(message) {
      tableBody.innerHTML = `
        <tr role="row">
          <td
            role="cell"
            colspan="4"
            class="table-message"
          >
            <p role="alert">${escapeHTML(message)}</p>
            <button type="button" class="note-button" data-retry-contracts>Coba lagi</button>
          </td>
        </tr>
      `;
    }

    // ================================================
    // LOAD KONTRAK
    // ================================================

    async function loadKontrak() {
      const request = ++latestRequest;
      perbaruiTampilanFilter();
      renderLoading();
      tableRegion.setAttribute("aria-busy", "true");

      try {
        const params = new URLSearchParams({
          page: String(state.page),
          limit: String(state.limit),
          search: state.search,
          jenis: state.jenis,
          status: state.status,
          status_pengadaan: state.pengadaan,
          periode: state.periode
        });
        const result =
          await fetchJSON(
            `/api/kontrak?${params.toString()}`
          );

        if (request !== latestRequest) return;

        state.totalData =
          Number(
            result.pagination
              ?.total_data || 0
          );

        state.totalPages =
          Math.max(
            Number(
              result.pagination
                ?.total_pages || 1
            ),
            1
          );

        /*
         * Kembali ke halaman terakhir
         * jika halaman saat ini melebihi total.
         */
        if (
          state.page >
          state.totalPages
        ) {
          state.page =
            state.totalPages;

          return loadKontrak();
        }

        renderTable(
          result.data || [],
          result.bisa_buka_detail_proyek !== false
        );

        renderRingkasan(result.ringkasan);
        renderPilihanPengadaan(result.pilihan_status_pengadaan);
        renderPagination();

      } catch (error) {
        if (request !== latestRequest) return;

        console.error(
          "ERROR LOAD KONTRAK:",
          error
        );

        displayedContracts = [];
        if (selectedDocumentContract) tutupPanelDokumen();
        renderError(
          error.message ||
          "Gagal memuat data kontrak."
        );

        renderRingkasan();

        tableSummary.textContent =
          "Gagal memuat data";

        paginationInfo.textContent = "";

        pageInfo.textContent =
          "Halaman 1 dari 1";

        prevPage.disabled = true;
        nextPage.disabled = true;
        pagination.hidden = true;
      } finally {
        if (request === latestRequest) tableRegion.setAttribute("aria-busy", "false");
      }
    }

    function simpanFilterKeUrl() {
      const url = new URL(window.location.href);
      for (const [key, value] of Object.entries({
        search: state.search,
        jenis: state.jenis,
        status: state.status,
        status_pengadaan: state.pengadaan,
        periode: state.periode
      })) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      window.history.replaceState(window.history.state, "", url);
    }

    function terapkanFilter() {
      clearTimeout(searchTimer);
      state.search = searchInput.value.trim();
      state.jenis = filterJenis.value;
      state.status = filterStatus.value;
      if (!filterPengadaan.disabled) state.pengadaan = filterPengadaan.value;
      state.page = 1;
      feedback.textContent = "";
      simpanFilterKeUrl();
      loadKontrak();
    }

    searchInput.addEventListener("input", () => {
      clearTimeout(searchTimer);
      resetFilter.disabled = !(searchInput.value.trim() || adaFilterAktif());
      searchTimer = setTimeout(terapkanFilter, 300);
    });
    filterJenis.addEventListener("change", terapkanFilter);
    filterPengadaan.addEventListener("change", terapkanFilter);
    filterStatus.addEventListener("change", () => {
      state.periode = "";
      terapkanFilter();
    });
    kartuStatus.forEach(kartu => {
      kartu.addEventListener("click", () => {
        filterStatus.value = kartu.dataset.contractStatus;
        state.periode = "";
        terapkanFilter();
      });
    });
    clearPeriod.addEventListener("click", () => {
      state.periode = "";
      terapkanFilter();
      filterStatus.focus();
    });
    resetFilter.addEventListener("click", () => {
      searchInput.value = filterJenis.value = filterStatus.value = filterPengadaan.value = "";
      state.pengadaan = "";
      state.periode = "";
      terapkanFilter();
      searchInput.focus();
    });

    // ================================================
    // PREVIOUS PAGE
    // ================================================

    prevPage.addEventListener(
      "click",
      () => {
        if (state.page <= 1) {
          return;
        }

        state.page -= 1;

        loadKontrak();
      }
    );

    // ================================================
    // NEXT PAGE
    // ================================================

    nextPage.addEventListener(
      "click",
      () => {
        if (
          state.page >=
          state.totalPages
        ) {
          return;
        }

        state.page += 1;

        loadKontrak();
      }
    );

    // ================================================
    // INITIAL LOAD
    // ================================================

    loadKontrak();
  }
);
