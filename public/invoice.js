// =====================================================
// REQUEST INVOICE
// =====================================================

const BATAS_UKURAN_INVOICE = 20 * 1024 * 1024;
const EKSTENSI_INVOICE = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".jpg", ".jpeg", ".png"];
const PER_HALAMAN = 25;

const state = {
  page: 1,
  totalPages: 1,
  cari: "",
  status: "",
  invoice: "",
  bisaBukaProyek: true,
  data: [],
  urutanMuat: 0,
  terminUnggah: null,
  namaDokumenInvoice: "INV - Invoice"
};

const el = {
  tabel: document.getElementById("invoiceTable"),
  cari: document.getElementById("cariInvoice"),
  status: document.getElementById("filterStatus"),
  invoice: document.getElementById("filterInvoice"),
  file: document.getElementById("fileInvoice"),
  reset: document.getElementById("resetInvoice"),
  notice: document.getElementById("invoiceNotice"),
  tabelRegion: document.getElementById("invoiceTableRegion"),
  dialog: document.getElementById("dialogInvoice"),
  form: document.getElementById("formInvoice"),
  judul: document.getElementById("dialogInvoiceJudul"),
  konteks: document.getElementById("dialogInvoiceKonteks"),
  namaDokumen: document.getElementById("namaDokumenInvoice"),
  nomorDokumen: document.getElementById("nomorDokumenInvoice"),
  fileWajib: document.getElementById("fileWajib"),
  fileBantuan: document.getElementById("fileInvoiceBantuan"),
  dialogError: document.getElementById("dialogInvoiceError"),
  simpan: document.getElementById("simpanInvoice"),
  pagination: document.getElementById("pagination"),
  paginationInfo: document.getElementById("paginationInfo"),
  paginationButtons: document.getElementById("paginationButtons"),
  total: document.getElementById("ringkasTotal"),
  sudah: document.getElementById("ringkasSudah"),
  belum: document.getElementById("ringkasBelum"),
  dialogTanggal: document.getElementById("dialogTanggal"),
  formTanggal: document.getElementById("formTanggal"),
  konteksTanggal: document.getElementById("dialogTanggalKonteks"),
  tanggalTagihan: document.getElementById("tanggalTagihanInvoice"),
  tanggalBayar: document.getElementById("tanggalBayarInvoice"),
  statusTanggal: document.getElementById("statusTanggalInvoice"),
  errorTanggal: document.getElementById("dialogTanggalError"),
  simpanTanggal: document.getElementById("simpanTanggal")
};

// ---------------- Format ----------------

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function rupiah(value) {
  const n = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(n)) return "-";
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
}

function persen(value) {
  const n = Number(String(value ?? "").replace(/%/g, "").replace(",", "."));
  if (value === null || value === undefined || value === "" || !Number.isFinite(n)) return "-";
  return `${n.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

function tanggal(value) {
  if (!value) return "-";
  const teks = String(value).slice(0, 10);
  const [y, m, d] = teks.split("-").map(Number);
  if (!y || !m || !d) return "-";
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function waktu(value) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function ukuran(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n < 1024) return `${n} B`;
  return n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(2)} MB` : `${(n / 1024).toFixed(1)} KB`;
}

function badgeStatus(status) {
  const teks = String(status || "Belum Dibayar").trim();
  const kunci = teks.toLowerCase();
  const kelas = kunci.includes("proses") ? "badge-proses"
    : (kunci === "dibayar" || kunci === "sudah dibayar" || kunci === "lunas") ? "badge-dibayar"
      : kunci === "req inv" ? "badge-req-inv"
        : kunci === "belum ditagih" ? "badge-belum-ditagih"
          : "badge-belum";
  return `<span class="invoice-badge ${kelas}">${escapeHtml(teks)}</span>`;
}

// ---------------- Render ----------------

function htmlSyaratDokumen(daftar, terbuka) {
  if (!daftar.length) return '<span class="invoice-muted">Tanpa syarat dokumen</span>';
  const tersedia = daftar.filter(syarat => syarat.dokumen?.length).length;
  return `
    <details class="invoice-requirements${tersedia === daftar.length ? " is-complete" : ""}" ${terbuka ? "open" : ""}>
      <summary>Dokumen ${tersedia}/${daftar.length} tersedia</summary>
      <div class="invoice-requirement-list">
        ${daftar.map(syarat => {
          const dokumen = syarat.dokumen || [];
          return `
            <div class="invoice-requirement${dokumen.length ? " is-available" : ""}">
              <div class="invoice-requirement-title">${escapeHtml(syarat.kode)}</div>
              ${syarat.deskripsi ? `<div class="invoice-requirement-description">${escapeHtml(syarat.deskripsi)}</div>` : ""}
              ${dokumen.length ? dokumen.map(dok => `
                <div class="invoice-file-item">
                  <span class="invoice-file-name">${escapeHtml(dok.nama_file_asli || dok.nomor_dokumen || "Dokumen")}</span>
                  <div class="invoice-file-actions">
                    <button type="button" class="invoice-button" data-aksi="lihat-dokumen" data-id="${Number(dok.id)}">Lihat</button>
                    <button type="button" class="invoice-button" data-aksi="unduh-dokumen" data-id="${Number(dok.id)}">Unduh</button>
                  </div>
                </div>`).join("") : '<span class="invoice-muted">File belum tersedia</span>'}
            </div>`;
        }).join("")}
      </div>
    </details>`;
}

function htmlInvoice(row) {
  const id = Number(row.termin_id);
  if (!row.invoice) {
    return `
      <div class="invoice-upload-card">
        <div class="invoice-muted">Belum diunggah</div>
        <button type="button" class="invoice-button is-primary" data-aksi="unggah" data-id="${id}">Unggah Invoice</button>
      </div>`;
  }
  const inv = row.invoice;
  const meta = [ukuran(inv.ukuran_file), inv.diunggah_oleh, waktu(inv.diunggah_pada)].filter(Boolean).join(" · ");
  return `
    <div class="invoice-file">
      <div class="invoice-file-name">${escapeHtml(inv.nama_file_asli || "Dokumen invoice")}</div>
      ${inv.nomor_dokumen ? `<div class="invoice-meta">${escapeHtml(inv.nomor_dokumen)}</div>` : ""}
      ${meta ? `<div class="invoice-meta">${escapeHtml(meta)}</div>` : ""}
      <div class="invoice-file-actions">
        <button type="button" class="invoice-button" data-aksi="lihat-invoice" data-id="${id}">Lihat</button>
        <button type="button" class="invoice-button" data-aksi="unduh-invoice" data-id="${id}">Unduh</button>
        <button type="button" class="invoice-button" data-aksi="unggah" data-id="${id}">Ganti</button>
        <button type="button" class="invoice-button is-danger" data-aksi="hapus-invoice" data-id="${id}">Hapus</button>
      </div>
    </div>`;
}

// Nomor SPK/KPBJ/PKS/RFQ/TOR, dikelompokkan per kode: "SPK: 001/A, 002/B".
function htmlKontrak(daftar) {
  if (!daftar?.length) return '<span class="invoice-contract is-empty">No. SPK/KPBJ/PKS/RFQ/TOR: —</span>';
  const perKode = new Map();
  for (const dok of daftar) {
    if (!perKode.has(dok.kode)) perKode.set(dok.kode, []);
    perKode.get(dok.kode).push(dok.nomor_dokumen || "tanpa nomor");
  }
  return `<dl class="invoice-contract">${[...perKode].map(([kode, nomor]) => `
    <div><dt>${escapeHtml(kode)}</dt><dd>${nomor.map(escapeHtml).join(", ")}</dd></div>`).join("")}
  </dl>`;
}

function htmlBaris(row, syaratTerbuka) {
  const proyek = escapeHtml(row.nama_proyek || "—");
  return `
    <tr role="row" data-termin="${Number(row.termin_id)}">
      <th scope="row" role="rowheader">
        ${state.bisaBukaProyek
          ? `<a class="invoice-project" href="/detail-proyek.html?id=${encodeURIComponent(row.proyek_id)}">${proyek}</a>`
          : `<span class="invoice-project">${proyek}</span>`}
        <span class="invoice-client">${escapeHtml(row.nama_klien || "Klien belum diisi")}</span>
        <span class="invoice-termin">${escapeHtml(row.nama_termin || "—")}</span>
        ${htmlKontrak(row.dokumen_kontrak)}
      </th>
      <td role="cell">
        <span class="invoice-cell-label" aria-hidden="true">Pembayaran</span>
        <strong class="invoice-amount">${rupiah(row.nominal)}</strong>
        <span class="invoice-percent">${persen(row.persentase)}</span>
        ${badgeStatus(row.status_pembayaran)}
      </td>
      <td role="cell">
        <dl class="invoice-dates">
          <div><dt>Tanggal Dibuat</dt><dd>${tanggal(row.tanggal_dibuat)}</dd></div>
          <div><dt>Tanggal Req INV</dt><dd>${tanggal(row.tanggal_req_inv)}</dd></div>
          <div><dt>Tanggal Tagihan</dt><dd>${tanggal(row.tanggal_jatuh_tempo)}</dd></div>
          <div><dt>Tanggal Bayar</dt><dd>${tanggal(row.tanggal_bayar)}</dd></div>
        </dl>
        <button type="button" class="invoice-button invoice-dates-edit" data-aksi="ubah-tanggal" data-id="${Number(row.termin_id)}">Ubah Tanggal</button>
      </td>
      <td role="cell" class="invoice-documents-cell">
        <span class="invoice-cell-label" aria-hidden="true">Syarat</span>
        ${row.syarat_pembayaran ? `<p class="invoice-conditions">${escapeHtml(row.syarat_pembayaran)}</p>` : ""}
        ${htmlSyaratDokumen(row.syarat_dokumen || [], syaratTerbuka)}
      </td>
      <td role="cell" class="invoice-file-cell">
        <span class="invoice-cell-label" aria-hidden="true">Invoice</span>
        ${htmlInvoice(row)}
      </td>
    </tr>`;
}

function tampilkanPesanTabel(pesan, gagal = false) {
  el.tabel.innerHTML = `
    <tr role="row">
      <td role="cell" colspan="5" class="invoice-empty${gagal ? " is-error" : ""}">
        <p role="${gagal ? "alert" : "status"}">${escapeHtml(pesan)}</p>
        ${gagal ? '<button type="button" class="invoice-button" data-aksi="muat-ulang">Coba Lagi</button>' : ""}
      </td>
    </tr>`;
}

function renderTabel() {
  if (!state.data.length) {
    const difilter = state.cari || state.status || state.invoice;
    tampilkanPesanTabel(difilter
      ? "Tidak ada termin yang cocok dengan filter."
      : "Belum ada Request Invoice. Termin muncul di sini setelah tombol Req INV diklik pada Termin Pembayaran di Detail Proyek.");
    return;
  }
  const terbuka = new Set([...el.tabel.querySelectorAll(".invoice-requirements[open]")]
    .map(panel => Number(panel.closest("[data-termin]").dataset.termin)));
  el.tabel.innerHTML = state.data.map(row => htmlBaris(row, terbuka.has(Number(row.termin_id)))).join("");
}

function renderRingkasan(ringkasan) {
  el.total.textContent = (ringkasan?.total ?? 0).toLocaleString("id-ID");
  el.sudah.textContent = (ringkasan?.sudah ?? 0).toLocaleString("id-ID");
  el.belum.textContent = (ringkasan?.belum ?? 0).toLocaleString("id-ID");
}

function renderPaginasi(total) {
  state.totalPages = Math.max(1, Math.ceil(total / PER_HALAMAN));
  el.pagination.hidden = total === 0;
  if (!total) return;

  const awal = (state.page - 1) * PER_HALAMAN + 1;
  const akhir = Math.min(state.page * PER_HALAMAN, total);
  el.paginationInfo.textContent = `Menampilkan ${awal}–${akhir} dari ${total.toLocaleString("id-ID")} termin`;

  const halaman = [];
  const dari = Math.max(1, state.page - 2);
  const sampai = Math.min(state.totalPages, state.page + 2);
  for (let i = dari; i <= sampai; i++) halaman.push(i);

  el.paginationButtons.innerHTML = `
    <button type="button" class="page-button" data-page="${state.page - 1}" ${state.page <= 1 ? "disabled" : ""} aria-label="Halaman sebelumnya">‹</button>
    ${halaman.map(i => `<button type="button" class="page-button${i === state.page ? " active" : ""}" data-page="${i}" ${i === state.page ? 'aria-current="page"' : ""}>${i}</button>`).join("")}
    <button type="button" class="page-button" data-page="${state.page + 1}" ${state.page >= state.totalPages ? "disabled" : ""} aria-label="Halaman berikutnya">›</button>
  `;
}

// ---------------- Data ----------------

async function muatData() {
  const urutan = ++state.urutanMuat;
  el.tabelRegion.setAttribute("aria-busy", "true");
  const params = new URLSearchParams({ page: state.page, limit: PER_HALAMAN });
  if (state.cari) params.set("cari", state.cari);
  if (state.status) params.set("status", state.status);
  if (state.invoice) params.set("invoice", state.invoice);

  try {
    const response = await fetch(`/api/invoice?${params}`, {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Gagal mengambil data Request Invoice.");
    if (urutan !== state.urutanMuat) return;

    // Halaman di luar jangkauan (mis. setelah filter berubah): kembali ke halaman terakhir.
    const totalHalaman = Math.max(1, Math.ceil(data.total / PER_HALAMAN));
    if (state.page > totalHalaman) {
      state.page = totalHalaman;
      return muatData();
    }

    state.data = Array.isArray(data.data) ? data.data : [];
    state.bisaBukaProyek = data.bisa_buka_proyek !== false;
    if (data.nama_dokumen_invoice) state.namaDokumenInvoice = data.nama_dokumen_invoice;
    renderTabel();
    renderRingkasan(data.ringkasan);
    renderPaginasi(Number(data.total) || 0);
  } catch (error) {
    if (urutan !== state.urutanMuat) return;
    console.error("ERROR REQUEST INVOICE:", error);
    state.data = [];
    tampilkanPesanTabel(error.message, true);
    el.pagination.hidden = true;
    for (const indikator of [el.total, el.sudah, el.belum]) indikator.textContent = "—";
  } finally {
    if (urutan === state.urutanMuat) el.tabelRegion.setAttribute("aria-busy", "false");
  }
}

// ---------------- Lihat / unduh file ----------------

async function bukaFile(url, unduh, tombol) {
  // Tab dibuka lebih dulu agar tidak diblokir browser (bukan hasil klik langsung).
  const tab = unduh ? null : window.open("", "_blank");
  if (tombol) tombol.disabled = true;
  try {
    const response = await fetch(url, { credentials: "same-origin", headers: { Accept: "application/json" } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.url) throw new Error(data.error || "File tidak dapat dibuka.");
    if (unduh) window.location.href = data.url;
    else if (tab) tab.location.href = data.url;
    else window.open(data.url, "_blank", "noopener");
  } catch (error) {
    tab?.close();
    alert(error.message || "File tidak dapat dibuka.");
  } finally {
    if (tombol) tombol.disabled = false;
  }
}

// ---------------- Unggah invoice ----------------

function validasiFile(file) {
  const nama = String(file?.name || "").toLowerCase();
  if (!EKSTENSI_INVOICE.some(ext => nama.endsWith(ext))) return "Format file tidak didukung. Gunakan PDF, Word, Excel, JPG, atau PNG.";
  if (file.size > BATAS_UKURAN_INVOICE) return "Ukuran file maksimal 20 MB.";
  if (file.size === 0) return "File kosong.";
  return "";
}

function tampilkanErrorDialog(pesan) {
  el.dialogError.textContent = pesan || "";
  el.dialogError.hidden = !pesan;
}

function bukaDialogInvoice(terminId) {
  const row = state.data.find(item => Number(item.termin_id) === terminId);
  if (!row) return;
  const ganti = Boolean(row.invoice);
  state.terminUnggah = terminId;
  el.notice.textContent = "";

  el.form.reset();
  el.judul.textContent = ganti ? "Ganti Invoice" : "Unggah Invoice";
  el.konteks.textContent = `${row.nama_proyek || "-"} · ${row.nama_termin || "-"}`;
  el.namaDokumen.value = state.namaDokumenInvoice;
  el.nomorDokumen.value = row.invoice?.nomor_dokumen || "";
  el.file.required = !ganti;
  el.fileWajib.hidden = ganti;
  el.fileBantuan.textContent = ganti
    ? `File saat ini: ${row.invoice.nama_file_asli}. Kosongkan jika file tidak diganti. PDF, Word, Excel, JPG, atau PNG. Maksimal 20 MB.`
    : "PDF, Word, Excel, JPG, atau PNG. Maksimal 20 MB.";
  el.simpan.disabled = false;
  el.simpan.textContent = "Simpan";
  tampilkanErrorDialog("");

  if (typeof el.dialog.showModal === "function") el.dialog.showModal();
  else el.dialog.setAttribute("open", "");
  el.nomorDokumen.focus();
}

function tutupDialogInvoice() {
  state.terminUnggah = null;
  if (el.dialog.open) el.dialog.close();
}

async function simpanInvoice(event) {
  event.preventDefault();
  const terminId = state.terminUnggah;
  if (!terminId || el.simpan.disabled) return;

  const nomor = el.nomorDokumen.value.trim();
  const file = el.file.files?.[0] || null;
  if (!nomor) {
    tampilkanErrorDialog("Nomor Dokumen wajib diisi.");
    el.nomorDokumen.focus();
    return;
  }
  if (el.file.required && !file) {
    tampilkanErrorDialog("Pilih file dokumen invoice.");
    el.file.focus();
    return;
  }
  if (file) {
    const pesanSalah = validasiFile(file);
    if (pesanSalah) {
      tampilkanErrorDialog(pesanSalah);
      el.file.focus();
      return;
    }
  }

  el.simpan.disabled = true;
  el.simpan.textContent = "Menyimpan...";
  tampilkanErrorDialog("");

  try {
    const form = new FormData();
    form.append("nomor_dokumen", nomor);
    if (file) form.append("file_invoice", file);
    const response = await fetch(`/api/invoice/termin/${terminId}/file`, {
      method: "POST",
      credentials: "same-origin",
      body: form
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Gagal menyimpan dokumen invoice.");

    await muatData();
    tutupDialogInvoice();
    el.notice.textContent = data.message || "Dokumen invoice tersimpan.";
    const aksiBaris = el.tabel.querySelector(`[data-aksi="unggah"][data-id="${terminId}"]`);
    (aksiBaris || el.invoice).focus({ preventScroll: true });
  } catch (error) {
    tampilkanErrorDialog(error.message || "Gagal menyimpan dokumen invoice.");
    el.simpan.disabled = false;
    el.simpan.textContent = "Simpan";
  }
}

// ---------------- Ubah tanggal tagihan & bayar ----------------

let terminTanggal = null;

function statusDariTanggal(row, tagihan, bayar) {
  if (bayar) return "Dibayar";
  if (tagihan) return "Proses";
  if (row?.tanggal_req_inv) return "Req INV";
  return "Belum Ditagih";
}

function keInputTanggal(value) {
  return value ? String(value).slice(0, 10) : "";
}

function perbaruiStatusTanggal() {
  const row = state.data.find(item => Number(item.termin_id) === terminTanggal);
  el.statusTanggal.textContent = `Status otomatis: ${statusDariTanggal(row, el.tanggalTagihan.value, el.tanggalBayar.value)}`;
}

function tampilkanErrorTanggal(pesan) {
  el.errorTanggal.textContent = pesan || "";
  el.errorTanggal.hidden = !pesan;
}

function bukaDialogTanggal(terminId) {
  const row = state.data.find(item => Number(item.termin_id) === terminId);
  if (!row) return;
  terminTanggal = terminId;
  el.notice.textContent = "";
  el.konteksTanggal.textContent = `${row.nama_proyek || "-"} · ${row.nama_termin || "-"}`;
  el.tanggalTagihan.value = keInputTanggal(row.tanggal_jatuh_tempo);
  el.tanggalBayar.value = keInputTanggal(row.tanggal_bayar);
  el.simpanTanggal.disabled = false;
  el.simpanTanggal.textContent = "Simpan";
  tampilkanErrorTanggal("");
  perbaruiStatusTanggal();
  if (typeof el.dialogTanggal.showModal === "function") el.dialogTanggal.showModal();
  else el.dialogTanggal.setAttribute("open", "");
  el.tanggalTagihan.focus();
}

function tutupDialogTanggal() {
  terminTanggal = null;
  if (el.dialogTanggal.open) el.dialogTanggal.close();
}

async function simpanTanggalTermin(event) {
  event.preventDefault();
  const terminId = terminTanggal;
  if (!terminId || el.simpanTanggal.disabled) return;
  el.simpanTanggal.disabled = true;
  el.simpanTanggal.textContent = "Menyimpan...";
  tampilkanErrorTanggal("");
  try {
    const response = await fetch(`/api/invoice/termin/${terminId}/tanggal`, {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        tanggal_jatuh_tempo: el.tanggalTagihan.value || null,
        tanggal_bayar: el.tanggalBayar.value || null
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Gagal menyimpan tanggal termin.");
    tutupDialogTanggal();
    await muatData();
    el.notice.textContent = data.message || "Tanggal disimpan.";
    el.tabel.querySelector(`[data-aksi="ubah-tanggal"][data-id="${terminId}"]`)?.focus({ preventScroll: true });
  } catch (error) {
    tampilkanErrorTanggal(error.message || "Gagal menyimpan tanggal termin.");
    el.simpanTanggal.disabled = false;
    el.simpanTanggal.textContent = "Simpan";
  }
}

// ---------------- Hapus invoice ----------------

const elHapus = {
  dialog: document.getElementById("dialogHapus"),
  form: document.getElementById("formHapus"),
  konteks: document.getElementById("dialogHapusKonteks"),
  file: document.getElementById("dialogHapusFile"),
  error: document.getElementById("dialogHapusError"),
  batal: document.getElementById("batalHapus"),
  konfirmasi: document.getElementById("konfirmasiHapus")
};
let terminHapus = null;
let tombolPemicuHapus = null;

function tampilkanErrorHapus(pesan) {
  elHapus.error.textContent = pesan || "";
  elHapus.error.hidden = !pesan;
}

function aturSibukHapus(sibuk) {
  elHapus.konfirmasi.disabled = sibuk;
  elHapus.batal.disabled = sibuk;
  elHapus.konfirmasi.textContent = sibuk ? "Menghapus..." : "Hapus Invoice";
}

// Buka modal konfirmasi hapus.
function hapusInvoice(terminId, tombol) {
  const row = state.data.find(item => Number(item.termin_id) === terminId);
  if (!row?.invoice) return;
  terminHapus = terminId;
  tombolPemicuHapus = tombol;
  el.notice.textContent = "";

  elHapus.konteks.textContent = `${row.nama_proyek || "-"} · ${row.nama_termin || "-"}`;
  const inv = row.invoice;
  elHapus.file.innerHTML = `
    <strong>${escapeHtml(inv.nama_file_asli || "Dokumen invoice")}</strong>
    ${inv.nomor_dokumen ? `<span>No. Dokumen: ${escapeHtml(inv.nomor_dokumen)}</span>` : ""}`;
  tampilkanErrorHapus("");
  aturSibukHapus(false);

  if (typeof elHapus.dialog.showModal === "function") elHapus.dialog.showModal();
  else elHapus.dialog.setAttribute("open", "");
  // Fokus awal di Batal agar Enter tidak langsung menghapus.
  elHapus.batal.focus();
}

function tutupDialogHapus() {
  if (elHapus.konfirmasi.disabled) return;
  if (elHapus.dialog.open) elHapus.dialog.close();
}

async function jalankanHapusInvoice(event) {
  event.preventDefault();
  const terminId = terminHapus;
  if (!terminId || elHapus.konfirmasi.disabled) return;
  aturSibukHapus(true);
  tampilkanErrorHapus("");
  try {
    const response = await fetch(`/api/invoice/termin/${terminId}/file`, {
      method: "DELETE",
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    });
    const data = await response.json().catch(() => ({}));
    // 404 = sudah dihapus (mis. dari tab lain): cukup muat ulang.
    if (!response.ok && response.status !== 404) throw new Error(data.error || "Gagal menghapus dokumen invoice.");
    aturSibukHapus(false);
    tutupDialogHapus();
    await muatData();
    el.notice.textContent = data.message || data.error || "Dokumen invoice dihapus.";
    el.tabel.querySelector(`[data-aksi="unggah"][data-id="${terminId}"]`)?.focus({ preventScroll: true });
  } catch (error) {
    aturSibukHapus(false);
    tampilkanErrorHapus(error.message || "Gagal menghapus dokumen invoice.");
  }
}

elHapus.form.addEventListener("submit", jalankanHapusInvoice);
elHapus.dialog.addEventListener("click", event => {
  if (event.target.closest("[data-tutup-hapus]") || event.target === elHapus.dialog) tutupDialogHapus();
});
// Esc tidak menutup modal saat penghapusan sedang berjalan.
elHapus.dialog.addEventListener("cancel", event => { if (elHapus.konfirmasi.disabled) event.preventDefault(); });
elHapus.dialog.addEventListener("close", () => {
  const pemicu = tombolPemicuHapus;
  terminHapus = null;
  tombolPemicuHapus = null;
  // Kembalikan fokus ke tombol Hapus bila invoice masih ada (dibatalkan).
  if (pemicu?.isConnected) pemicu.focus({ preventScroll: true });
});

// ---------------- Event ----------------

el.tabel.addEventListener("click", event => {
  const tombol = event.target.closest("[data-aksi]");
  if (!tombol || tombol.disabled) return;
  if (tombol.dataset.aksi === "muat-ulang") return muatData();
  const id = Number(tombol.dataset.id);
  if (!Number.isInteger(id) || id <= 0) return;

  switch (tombol.dataset.aksi) {
    case "lihat-dokumen":
      return bukaFile(`/api/invoice/dokumen/${id}/file?download=false`, false, tombol);
    case "unduh-dokumen":
      return bukaFile(`/api/invoice/dokumen/${id}/file?download=true`, true, tombol);
    case "lihat-invoice":
      return bukaFile(`/api/invoice/termin/${id}/file?download=false`, false, tombol);
    case "unduh-invoice":
      return bukaFile(`/api/invoice/termin/${id}/file?download=true`, true, tombol);
    case "unggah":
      bukaDialogInvoice(id);
      return undefined;
    case "ubah-tanggal":
      bukaDialogTanggal(id);
      return undefined;
    case "hapus-invoice":
      return hapusInvoice(id, tombol);
    default:
      return undefined;
  }
});

el.form.addEventListener("submit", simpanInvoice);
el.dialog.addEventListener("click", event => {
  // Klik tombol Batal / × atau area gelap di luar kotak dialog menutup dialog.
  if (!el.simpan.disabled && (event.target.closest("[data-tutup-dialog]") || event.target === el.dialog)) tutupDialogInvoice();
});
el.dialog.addEventListener("cancel", event => { if (el.simpan.disabled) event.preventDefault(); });
el.dialog.addEventListener("close", () => { state.terminUnggah = null; });

el.formTanggal.addEventListener("submit", simpanTanggalTermin);
el.tanggalTagihan.addEventListener("input", perbaruiStatusTanggal);
el.tanggalBayar.addEventListener("input", perbaruiStatusTanggal);
el.dialogTanggal.addEventListener("click", event => {
  if (!el.simpanTanggal.disabled && (event.target.closest("[data-tutup-tanggal]") || event.target === el.dialogTanggal)) tutupDialogTanggal();
});
el.dialogTanggal.addEventListener("cancel", event => { if (el.simpanTanggal.disabled) event.preventDefault(); });
el.dialogTanggal.addEventListener("close", () => { terminTanggal = null; });

let jedaCari = null;
function terapkanFilter() {
  clearTimeout(jedaCari);
  state.cari = el.cari.value.trim();
  state.status = el.status.value;
  state.invoice = el.invoice.value;
  state.page = 1;
  el.reset.disabled = !(state.cari || state.status || state.invoice);
  el.notice.textContent = "";
  muatData();
}

el.cari.addEventListener("input", () => {
  clearTimeout(jedaCari);
  el.reset.disabled = !(el.cari.value.trim() || el.status.value || el.invoice.value);
  jedaCari = setTimeout(terapkanFilter, 300);
});
el.status.addEventListener("change", terapkanFilter);
el.invoice.addEventListener("change", terapkanFilter);
el.reset.addEventListener("click", () => {
  el.cari.value = "";
  el.status.value = "";
  el.invoice.value = "";
  terapkanFilter();
  el.cari.focus();
});

el.paginationButtons.addEventListener("click", event => {
  const tombol = event.target.closest("[data-page]");
  if (!tombol || tombol.disabled) return;
  const page = Number(tombol.dataset.page);
  if (!Number.isInteger(page) || page < 1 || page > state.totalPages || page === state.page) return;
  state.page = page;
  muatData();
  document.querySelector(".invoice-workspace")?.scrollIntoView({ block: "start" });
});

muatData();
