// =====================================================
// ID DARI URL
// =====================================================

const params =
  new URLSearchParams(
    window.location.search
  );

const proyekSewaId =
  params.get("id");


// =====================================================
// GLOBAL
// =====================================================

let detailProyekSewa = null;

let masterKlien = [];
let masterProyek = [];
let masterProduk = [];
let masterCabang = [];

let modeEditProduk = false;
const previewOrderExcel = new WeakMap();


// =====================================================
// HELPER ANGKA
// =====================================================

function angka(value) {

  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return 0;
  }

  if (
    typeof value === "number"
  ) {

    return Number.isFinite(value)
      ? value
      : 0;

  }

  let text =
    String(value)
      .trim()
      .replace(/[^\d,.-]/g, "");

  if (!text) {
    return 0;
  }

  if (
    text.includes(".") &&
    !text.includes(",")
  ) {

    const parts =
      text.split(".");

    const semuaRibuan =
      parts
        .slice(1)
        .every(
          part =>
            part.length === 3
        );

    if (semuaRibuan) {

      text =
        parts.join("");

    }

  }

  if (
    text.includes(",")
  ) {

    text =
      text
        .replace(/\./g, "")
        .replace(",", ".");

  }

  const result =
    Number(text);

  return Number.isFinite(result)
    ? result
    : 0;

}


// =====================================================
// RUPIAH
// =====================================================

function rupiah(value) {

  return new Intl.NumberFormat(
    "id-ID",
    {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }
  ).format(
    angka(value)
  );

}

// =====================================================
// FORMAT ANGKA DENGAN SEPARATOR TITIK
// =====================================================

function formatAngkaTitik(
  value
) {
  const nilai =
    Math.max(
      0,
      Math.trunc(
        angka(value)
      )
    );

  return String(nilai)
    .replace(
      /\B(?=(\d{3})+(?!\d))/g,
      "."
    );
}
// =====================================================
// FORMAT TANGGAL
// AMAN TIMEZONE - TIDAK MUNDUR 1 HARI
// =====================================================

// =====================================================
// FORMAT TANGGAL
// FIX DATE + TIMESTAMP POSTGRES
// =====================================================

function formatTanggal(value) {

  if (!value) {
    return "-";
  }


  const tanggal =
    tanggalInput(value);


  if (!tanggal) {
    return "-";
  }


  const [
    year,
    month,
    day
  ] =
    tanggal
      .split("-")
      .map(Number);


  const namaBulan = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des"
  ];


  return `${
    String(day).padStart(
      2,
      "0"
    )
  } ${
    namaBulan[
      month - 1
    ]
  } ${
    year
  }`;

}


// =====================================================
// TANGGAL UNTUK INPUT TYPE DATE
// AMAN TIMEZONE - TIDAK MUNDUR 1 HARI
// =====================================================

// =====================================================
// TANGGAL UNTUK INPUT TYPE="DATE"
// FIX TIMEZONE POSTGRESQL
// =====================================================

function tanggalInput(value) {

  if (!value) {
    return "";
  }


  // ===============================================
  // JIKA DATE MURNI
  // contoh:
  // 2026-09-11
  // ===============================================

  const text =
    String(value);


  if (
    /^\d{4}-\d{2}-\d{2}$/.test(
      text
    )
  ) {

    return text;

  }


  // ===============================================
  // JIKA TIMESTAMP DARI POSTGRES
  // contoh:
  // 2026-09-10T17:00:00.000Z
  //
  // Konversi ke waktu lokal Indonesia/browser
  // ===============================================

  const date =
    new Date(value);


  if (
    Number.isNaN(
      date.getTime()
    )
  ) {

    return "";

  }


  const year =
    date.getFullYear();


  const month =
    String(
      date.getMonth() + 1
    ).padStart(
      2,
      "0"
    );


  const day =
    String(
      date.getDate()
    ).padStart(
      2,
      "0"
    );


  return `${year}-${month}-${day}`;

}

// =====================================================
// HITUNG END DATE
//
// Tanggal DO + Durasi Bulan
// =====================================================

function hitungEndDate(
  tanggalDO,
  durasiBulan
) {

  if (
    !tanggalDO ||
    !durasiBulan
  ) {
    return "";
  }

  const parts =
    String(tanggalDO)
      .split("-")
      .map(Number);

  if (
    parts.length !== 3
  ) {
    return "";
  }

  const [
    year,
    month,
    day
  ] = parts;

  if (
    !year ||
    !month ||
    !day
  ) {
    return "";
  }

  /*
    Gunakan tanggal 1 dahulu agar
    31 Januari + 1 bulan
    tidak lompat ke bulan berikutnya.
  */

  const result =
    new Date(0);

  result.setFullYear(year, month - 1, 1);

  result.setMonth(
    result.getMonth() +
    Number(durasiBulan)
  );

  const akhirBulan = new Date(result);
  akhirBulan.setMonth(akhirBulan.getMonth() + 1, 0);

  result.setDate(
    Math.min(
      day,
      akhirBulan.getDate()
    )
  );

  const yyyy =
    String(result.getFullYear()).padStart(4, "0");

  const mm =
    String(
      result.getMonth() + 1
    ).padStart(
      2,
      "0"
    );

  const dd =
    String(
      result.getDate()
    ).padStart(
      2,
      "0"
    );

  return `${yyyy}-${mm}-${dd}`;

}


// =====================================================
// ESCAPE HTML
// =====================================================

function escapeHtml(value) {

  return String(
    value ?? ""
  )
    .replace(
      /&/g,
      "&amp;"
    )
    .replace(
      /</g,
      "&lt;"
    )
    .replace(
      />/g,
      "&gt;"
    )
    .replace(
      /"/g,
      "&quot;"
    )
    .replace(
      /'/g,
      "&#039;"
    );

}


// =====================================================
// SET TEXT
// =====================================================

function setText(
  id,
  value
) {

  const element =
    document.getElementById(
      id
    );

  if (element) {

    element.textContent =
      value;

  }

}


// =====================================================
// FETCH JSON
// =====================================================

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

  if (
    response.status === 401
  ) {

    window.location.href =
      "/login.html";

    throw new Error(
      "Belum login."
    );

  }

  const text =
    await response.text();

  let result = {};

  if (text) {

    try {

      result =
        JSON.parse(text);

    } catch (error) {

      console.error(
        "RESPONSE BUKAN JSON:",
        text
      );

      throw new Error(
        "Response server bukan JSON."
      );

    }

  }

  if (!response.ok) {

    throw new Error(
      result.error ||
      result.message ||
      "Terjadi kesalahan pada server."
    );

  }

  return result;

}


// =====================================================
// MODAL
// =====================================================

function bukaModal(id) {

  document
    .getElementById(id)
    ?.classList
    .add("show");

}


function tutupModal(id) {

  document
    .getElementById(id)
    ?.classList
    .remove("show");

}


// =====================================================
// CLOSE MODAL
// =====================================================

document.addEventListener(
  "click",
  event => {

    const closeButton =
      event.target.closest(
        "[data-close-modal]"
      );

    if (closeButton) {

      const id =
        closeButton.dataset
          .closeModal;

      tutupModal(id);

      return;

    }

    if (
      event.target.classList
        .contains(
          "modal-overlay"
        )
    ) {

      event.target
        .classList
        .remove("show");

    }

  }
);


// =====================================================
// LOAD MASTER
// =====================================================

async function loadMasterEdit() {

  const [
    klienResult,
    proyekResult,
    produkResult,
    cabangResult
  ] =
    await Promise.all([

      fetchJSON(
        "/api/proyek-sewa/master/klien"
      ),

      fetchJSON(
        "/api/proyek-sewa/master/proyek"
      ),

      fetchJSON(
        "/api/proyek-sewa/master/produk"
      ),

      fetchJSON(
        "/api/proyek-sewa/master/cabang"
      )

    ]);

  masterKlien =
    Array.isArray(
      klienResult
    )
      ? klienResult
      : [];

  masterProyek =
    Array.isArray(
      proyekResult
    )
      ? proyekResult
      : [];

  masterProduk =
    Array.isArray(
      produkResult
    )
      ? produkResult
      : [];

  masterCabang =
    Array.isArray(
      cabangResult
    )
      ? cabangResult
      : [];

}


// =====================================================
// LOAD DETAIL
// =====================================================

async function loadDetail() {

  if (!proyekSewaId) {

    alert(
      "ID Proyek Sewa tidak ditemukan."
    );

    window.location.href =
      "/proyek-sewa.html";

    return;

  }

  try {

    const result =
      await fetchJSON(
        `/api/proyek-sewa/${encodeURIComponent(
          proyekSewaId
        )}/detail`
      );

    console.log(
      "DETAIL PROYEK SEWA:",
      result
    );

    detailProyekSewa =
      result;

    renderDetail(
      result
    );

  } catch (error) {

    console.error(
      "ERROR LOAD DETAIL:",
      error
    );

    alert(
      error.message
    );

  }

}


// =====================================================
// RUJUKAN KONTRAK
// Server menyusun nomor_rujukan dari No Req Klien yang
// digabung dengan ", "; nomor ditampilkan apa adanya.
// =====================================================

function daftarRujukanKontrak(nilai) {
  return String(nilai ?? "")
    .split(", ")
    .map(item => item.trim())
    .filter(Boolean);
}

function renderRujukanKontrak(nilai) {
  const target = document.getElementById("detailRujukan");
  if (!target) return;
  const daftar = daftarRujukanKontrak(nilai);

  if (daftar.length === 0) {
    target.textContent = "-";
    return;
  }

  const pertama = document.createElement("span");
  pertama.className = "rujukan-utama";
  pertama.textContent = daftar[0];
  target.replaceChildren(pertama);

  if (daftar.length > 1) {
    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.className = "link-button";
    tombol.textContent = `Lihat semua (${daftar.length})`;
    tombol.addEventListener("click", () => {
      const list = document.getElementById("rujukanList");
      list?.replaceChildren(...daftar.map(nomor => {
        const item = document.createElement("li");
        item.textContent = nomor;
        return item;
      }));
      setText("rujukanJumlah", `${daftar.length} nomor rujukan kontrak`);
      bukaModal("modalRujukan");
      document.querySelector("#modalRujukan .modal-close")?.focus();
    });
    target.append(tombol);
  }
}


// =====================================================
// RENDER DETAIL
// =====================================================

function renderDetail(result) {

  const proyek =
    result?.proyek ||
    {};

  const produk =
    Array.isArray(
      result?.produk
    )
      ? result.produk
      : [];

  const pembayaran =
    Array.isArray(
      result?.pembayaran
    )
      ? result.pembayaran
      : [];

    const dokumen =
      Array.isArray(
        result?.dokumen
      )
        ? result.dokumen
        : [];
  // =================================================
  // HEADER
  // =================================================

  setText(
    "detailTitle",
    proyek.nomor_pr
      ? `Proyek Sewa ${proyek.nomor_pr}`
      : "Proyek Sewa"
  );

  document.title = `${proyek.nomor_pr ? `Proyek Sewa ${proyek.nomor_pr}` : "Detail Proyek Sewa"} - Bisboard`;

  setText(
    "detailSubtitle",
    proyek.nama_klien ||
    proyek.perusahaan_klien ||
    "Detail proyek sewa"
  );


  // =================================================
  // EDIT LINK
  // =================================================

  const btnEdit =
    document.getElementById(
      "btnEditProyekSewa"
    );

  if (btnEdit) {

    btnEdit.href =
      `/proyek-sewa-form.html?id=${encodeURIComponent(
        proyekSewaId
      )}`;

  }


  // =================================================
  // SUMMARY
  // =================================================

  const totalProyek =
    angka(
      proyek.total_nilai
    );

  const totalPerBulan =
    angka(
      proyek.total_nilai_per_bulan
    );

 const totalDibayar = pembayaran
  .filter(
    item =>
      normalisasiStatusPembayaranSewa(
        item.status_pembayaran
      ) === "Sudah Dibayar"
  )
  .reduce(
    (total, item) =>
      total + Number(item.nominal || 0),
    0
  );

  const sisa =
    Math.max(
      0,
      totalProyek -
      totalDibayar
    );

  setText(
    "summaryPerBulan",
    rupiah(
      totalPerBulan
    )
  );

  setText(
    "summaryTotal",
    rupiah(
      totalProyek
    )
  );

  setText(
    "summaryDibayar",
    rupiah(
      totalDibayar
    )
  );

  setText(
    "summarySisa",
    rupiah(
      sisa
    )
  );

  const semuaOrder = produk.flatMap(item => Array.isArray(item.orders) ? item.orders : []);
  const totalQuantity = semuaOrder.reduce((total, order) => total + angka(order.quantity), 0);
  setText("summaryQuantity", new Intl.NumberFormat("id-ID").format(totalQuantity));
  setText("summaryQuantityNote", `Total quantity dari ${semuaOrder.length} order`);


  // =================================================
  // INFORMASI
  // =================================================

  setText(
    "detailNomorPr",
    proyek.nomor_pr ||
    "-"
  );

  setText(
    "detailTanggalPr",
    formatTanggal(
      proyek.tanggal_pr
    )
  );

  renderRujukanKontrak(proyek.nomor_rujukan);

  setText(
    "detailKlien",
    proyek.nama_klien ||
    proyek.perusahaan_klien ||
    "-"
  );

  setText(
    "detailProyek",
    proyek.nama_proyek ||
    "-"
  );

  setText(
    "detailCreatedAt",
    formatTanggal(
      proyek.created_at
    )
  );

  setText(
    "detailUpdatedAt",
    formatTanggal(
      proyek.updated_at
    )
  );


  // =================================================
  // PRODUK
  // =================================================

  renderProduk(
    produk
  );

  renderTotalProduk();


  // =================================================
  // PEMBAYARAN
  // =================================================

  renderPembayaran(
    pembayaran,
    totalProyek
  );

  renderInformasiPartnerSewa(
  result?.partner || {}
);

renderPembayaranPartnerSewa(
  Array.isArray(
    result?.pembayaran_partner
  )
    ? result.pembayaran_partner
    : [],

  result?.partner || {}
);

renderDokumenSewa(
  Array.isArray(
    result?.dokumen
  )
    ? result.dokumen
    : []
);

}


// =====================================================
// PRODUK DAN LOKASI: KETIK DAN PILIH
// =====================================================

let inlineSearchCounter = 0;

function buatSelectInlineBisaDicari(
  select,
  placeholder
) {
  if (
    !select ||
    select.dataset.sewaSearchReady === "true"
  ) {
    return;
  }

  select.dataset.sewaSearchReady = "true";

  const uid =
    `inline-search-${++inlineSearchCounter}`;

  const wrapper =
    document.createElement("div");

  wrapper.className =
    "sewa-search-select";

  const input =
    document.createElement("input");

  input.type = "text";

  input.className =
    "inline-control sewa-search-input";

  input.id =
    select.id || `${uid}-input`;

  if (select.id) {
    select.id = `${uid}-select`;
  }

  input.placeholder = placeholder;
  input.autocomplete = "off";
  input.required = true;
  input.disabled = select.disabled;

  input.setAttribute("role", "combobox");
  input.setAttribute("aria-label", placeholder);
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", `${uid}-list`);

  const list =
    document.createElement("div");

  list.id = `${uid}-list`;

  list.className =
    "sewa-search-options";

  list.setAttribute("role", "listbox");

  list.hidden = true;

  // Select asli tetap menyimpan ID untuk harga dan payload.

  select.required = false;
  select.hidden = true;

  select.classList.add(
    "sewa-search-original"
  );

  select.before(wrapper);

  wrapper.append(
    input,
    select,
    list
  );

  let filtered = [];
  let activeIndex = -1;

  function validasi() {
    input.setCustomValidity(
      select.value
        ? ""
        : "Pilih salah satu pilihan dari daftar."
    );
  }

  function tutup() {
    list.hidden = true;

    input.setAttribute(
      "aria-expanded",
      "false"
    );

    input.removeAttribute(
      "aria-activedescendant"
    );

    activeIndex = -1;
  }

  function tandaiAktif() {
    list.querySelectorAll(
      ".sewa-search-option"
    ).forEach(
      (item, index) => {
        const aktif =
          index === activeIndex;

        item.classList.toggle(
          "is-active",
          aktif
        );

        item.setAttribute(
          "aria-selected",
          String(aktif)
        );

        if (aktif) {
          input.setAttribute(
            "aria-activedescendant",
            item.id
          );

          item.scrollIntoView({
            block: "nearest"
          });
        }
      }
    );
  }

  function pilih(option) {
    if (!option) {
      return;
    }

    select.value =
      option.value;

    input.value =
      option.textContent.trim();

    validasi();
    tutup();

    // Memicu event change yang sudah ada
    // untuk menghitung ulang harga produk.

    select.dispatchEvent(
      new Event(
        "change",
        { bubbles: true }
      )
    );
  }

  function tampilkan(query = "") {
    const keyword =
      query.trim().toLowerCase();

    filtered = [
      ...select.options
    ].filter(
      option =>
        option.value &&
        !option.disabled &&
        option.textContent
          .toLowerCase()
          .includes(keyword)
    );

    list.replaceChildren();

    activeIndex = -1;

    if (filtered.length === 0) {
      const empty =
        document.createElement("div");

      empty.className =
        "sewa-search-empty";

      empty.textContent =
        "Data tidak ditemukan";

      list.appendChild(empty);
    }

    filtered.forEach(
      (option, index) => {
        const button =
          document.createElement("button");

        button.type = "button";
        button.tabIndex = -1;

        button.id =
          `${uid}-option-${index}`;

        button.className =
          "sewa-search-option";

        button.textContent =
          option.textContent.trim();

        button.setAttribute(
          "role",
          "option"
        );

        button.setAttribute(
          "aria-selected",
          "false"
        );

        button.addEventListener(
          "mousedown",
          event => {
            event.preventDefault();
          }
        );

        button.addEventListener(
          "click",
          () => {
            pilih(option);
          }
        );

        list.appendChild(button);
      }
    );

    list.hidden = false;

    input.setAttribute(
      "aria-expanded",
      "true"
    );

    input.removeAttribute(
      "aria-activedescendant"
    );
  }

  // Tampilkan produk/lokasi existing saat edit.

  const selected =
    select.selectedOptions[0];

  input.value =
    selected?.value
      ? selected.textContent.trim()
      : "";

  validasi();

  input.addEventListener(
    "focus",
    () => {
      tampilkan(
        select.value
          ? ""
          : input.value
      );
    }
  );

  input.addEventListener(
    "input",
    () => {
      const sebelumnya =
        select.value;

      // Kosongkan ID lama ketika teks diubah.

      select.value = "";

      validasi();

      if (sebelumnya) {
        select.dispatchEvent(
          new Event(
            "change",
            { bubbles: true }
          )
        );
      }

      tampilkan(input.value);
    }
  );

  input.addEventListener(
    "keydown",
    event => {
      if (event.key === "Escape") {
        if (!list.hidden) {
          event.preventDefault();
          event.stopPropagation();

          tutup();
        }

        return;
      }

      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp"
      ) {
        event.preventDefault();

        if (list.hidden) {
          tampilkan(
            select.value
              ? ""
              : input.value
          );
        }

        if (filtered.length === 0) {
          return;
        }

        if (event.key === "ArrowDown") {
          activeIndex =
            (activeIndex + 1) %
            filtered.length;
        } else {
          activeIndex =
            activeIndex <= 0
              ? filtered.length - 1
              : activeIndex - 1;
        }

        tandaiAktif();

        return;
      }

      if (
        event.key === "Enter" &&
        !list.hidden
      ) {
        event.preventDefault();

        if (activeIndex >= 0) {
          pilih(
            filtered[activeIndex]
          );
        } else if (
          filtered.length === 1
        ) {
          pilih(filtered[0]);
        }
      }
    }
  );

  wrapper.addEventListener(
    "focusout",
    event => {
      if (
        !wrapper.contains(
          event.relatedTarget
        )
      ) {
        tutup();
      }
    }
  );

  select.addEventListener(
    "change",
    () => {
      const option =
        select.selectedOptions[0];

      if (option?.value) {
        input.value =
          option.textContent.trim();
      }

      validasi();
    }
  );
}


// =====================================================
// AKTIFKAN PENCARIAN PADA PRODUK DAN ORDER
// =====================================================

function initPencarianProdukLokasiInline(root) {
  if (!root) {
    return;
  }

  root.querySelectorAll(
    ".inlineProdukSelect"
  ).forEach(
    select => {
      buatSelectInlineBisaDicari(
        select,
        "Ketik atau pilih produk"
      );
    }
  );

  root.querySelectorAll(
    ".inlineCabang"
  ).forEach(
    select => {
      buatSelectInlineBisaDicari(
        select,
        "Ketik atau pilih lokasi"
      );
    }
  );
}

// =====================================================
// OPTION PRODUK
// =====================================================

function buatProdukOptions(
  selectedId = null
) {

  return `
    <option value="">
      Pilih Produk
    </option>

    ${masterProduk
      .map(
        item => {

          const selected =
            String(item.id) ===
            String(selectedId)
              ? "selected"
              : "";

          return `
            <option
              value="${item.id}"
              ${selected}
            >
              ${escapeHtml(
                item.item_produk ||
                "-"
              )}
            </option>
          `;

        }
      )
      .join("")}
  `;

}


// =====================================================
// OPTION CABANG
// =====================================================

function namaCabang(item) {
  return item.nama_cabang || item.nama || item.cabang || "-";
}

function buatCabangOptions(
  selectedId = null
) {

  return `
    <option value="">
      Pilih Lokasi
    </option>

    ${masterCabang
      .map(
        item => {

          const selected =
            String(item.id) ===
            String(selectedId)
              ? "selected"
              : "";

          return `
            <option
              value="${item.id}"
              ${selected}
            >
              ${escapeHtml(namaCabang(item))}
            </option>
          `;

        }
      )
      .join("")}
  `;

}


// =====================================================
// RENDER PRODUK
// =====================================================

// =====================================================
// RENDER PRODUK
// =====================================================

function renderProduk(produk) {
  const container =
    document.getElementById(
      "productEditContainer"
    );

  if (!container) {
    return;
  }

  if (
    !Array.isArray(produk) ||
    produk.length === 0
  ) {
    container.innerHTML = `
      <div class="message">
        Belum ada produk.
      </div>
    `;

    if (modeEditProduk) {
      hitungSemuaProduk();
    }

    return;
  }

  const produkTertutup = new Set(Array.from(
    container.querySelectorAll(".inline-product-card.is-collapsed[data-product-id]"),
    product => product.dataset.productId
  ));

  container.innerHTML =
    produk
      .map(
        (item, index) =>
          buatProdukInline(
            item,
            index
          )
      )
      .join("");

  container.querySelectorAll(".inline-product-card").forEach(product => {
    if (!panelProdukSudahDirender || produkTertutup.has(product.dataset.productId)) {
      aturPanelProduk(product, false);
    }
  });
  panelProdukSudahDirender = true;

  if (modeEditProduk) {
    initPencarianProdukLokasiInline(
      container
    );

    container.querySelectorAll(
      ".inline-product-card"
    ).forEach(
      product => {
        hitungProdukInline(
          product,
          false
        );
      }
    );

    hitungSemuaProduk();
  }
}

// =====================================================
// PRODUK HTML (PANEL BUKA-TUTUP + TABEL ORDER)
// Kelas lama (.inline-product-card, .inline-order-row, .inlineXxx,
// .btnTambahOrderInline, .btnUploadOrderExcel, .btnHapusOrderInline)
// dipertahankan agar alur hitung, validasi, Excel, dan simpan tetap sama.
// =====================================================

let panelProdukCounter = 0;
// Saat halaman dibuka/di-refresh, semua panel produk dimulai dalam keadaan tertutup.
// Render ulang berikutnya (ganti mode lihat/edit, setelah simpan) mempertahankan
// panel yang sedang dibuka atau ditutup pengguna.
let panelProdukSudahDirender = false;

const IKON_CHEVRON = `<svg class="product-panel-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
const IKON_CARI = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
const IKON_UNDUH = `<svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/></svg>`;
const IKON_UNGGAH = `<svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 19h14"/></svg>`;

function ringkasanProduk(subJenis, durasi, hargaItem) {
  return [
    String(subJenis || "").trim() || "—",
    `${angka(durasi)} Bulan`,
    `${rupiah(hargaItem)} / item / bulan`
  ].join(" · ");
}

function labelJumlahOrder(jumlah) {
  return `${jumlah} order`;
}

function buatMenuAksi(label, items) {
  return `
    <div class="row-menu">
      <button type="button" class="row-menu-toggle" aria-haspopup="true" aria-expanded="false"
        aria-label="${escapeHtml(label)}" title="Aksi">⋯</button>
      <div class="row-menu-list" role="menu" hidden>
        ${items.map(item => `
          <button type="button" role="menuitem" class="row-menu-item ${item.className || ""}" ${item.attrs || ""}>
            ${escapeHtml(item.label)}
          </button>`).join("")}
      </div>
    </div>`;
}

function buatToolbarOrder(edit, produkTersedia) {
  const upload = edit
    ? `<button type="button" class="btn btn-order-upload btnUploadOrderExcel" disabled title="Pilih produk terlebih dahulu untuk upload Excel">${IKON_UNGGAH}Upload Excel</button>`
    : `<button type="button" class="btn btn-order-upload" data-view-action="upload" ${produkTersedia ? "" : "disabled"}>${IKON_UNGGAH}Upload Excel</button>`;
  const tambah = edit
    ? `<button type="button" class="btn btn-order-add btnTambahOrderInline">+ Tambah Order</button>`
    : `<button type="button" class="btn btn-order-add" data-view-action="tambah-order">+ Tambah Order</button>`;

  return `
    <div class="order-toolbar">
      <label class="order-search">
        ${IKON_CARI}
        <input type="search" class="order-search-input" placeholder="Cari No Req Klien atau lokasi…"
          aria-label="Cari order berdasarkan No Req Klien atau lokasi" autocomplete="off">
      </label>
      <div class="inline-order-buttons">
        <a class="btn btn-order-template" href="/api/proyek-sewa/order/excel-template" download="template-order.xlsx">${IKON_UNDUH}Unduh Template Excel</a>
        ${upload}
        ${tambah}
      </div>
    </div>`;
}

function buatTabelOrder(isiBaris) {
  return `
    <div class="order-table-wrap">
      <table class="order-table inline-order-list">
        <thead>
          <tr>
            <th scope="col">No Req Klien</th>
            <th scope="col">Lokasi</th>
            <th scope="col" class="num">Qty</th>
            <th scope="col" class="num">Harga / Bulan</th>
            <th scope="col" class="num">Total Harga</th>
            <th scope="col" class="aksi">Aksi</th>
          </tr>
        </thead>
        <tbody class="order-empty-search" hidden>
          <tr><td colspan="6">Tidak ada order yang cocok dengan pencarian.</td></tr>
        </tbody>
        ${isiBaris}
      </table>
    </div>`;
}

function buatProdukInline(
  item = {},
  index = 0
) {
  const orders = Array.isArray(item.orders) ? item.orders : [];
  const bodyId = `produk-panel-${++panelProdukCounter}`;
  const edit = modeEditProduk;

  const header = `
    <div class="inline-product-header product-panel-header">
      <button type="button" class="product-panel-toggle" data-toggle-product aria-expanded="true" aria-controls="${bodyId}">
        ${IKON_CHEVRON}
        <span class="product-panel-heading">
          <span class="inline-product-title product-panel-index">Produk ${index + 1}</span>
          <span class="product-panel-name">${escapeHtml(item.item_produk || (edit ? "Produk baru" : "-"))}</span>
          <span class="product-panel-meta">${escapeHtml(ringkasanProduk(item.sub_jenis_proyek, item.durasi_bulan, item.harga_per_item))}</span>
        </span>
      </button>
      <div class="product-panel-side">
        <span class="product-panel-count">${labelJumlahOrder(orders.length || (edit ? 1 : 0))}</span>
        ${edit ? `<button type="button" class="btn btn-danger btnHapusProdukInline">Hapus Produk</button>` : ""}
      </div>
    </div>`;

  // ---------------- MODE LIHAT ----------------
  if (!edit) {
    const baris = orders.length
      ? orders.map(order => buatOrderInlineView(order)).join("")
      : `<tbody class="order-empty"><tr><td colspan="6">Belum ada order.</td></tr></tbody>`;

    return `
      <div class="inline-product-card product-panel" data-product-id="${escapeHtml(item.id || "")}">
        ${header}
        <div class="inline-product-body product-panel-body" id="${bodyId}">
          <div class="inline-order-section">
            ${buatToolbarOrder(false, Boolean(item.produk_id))}
            ${buatTabelOrder(baris)}
          </div>
        </div>
      </div>`;
  }

  // ---------------- MODE EDIT ----------------
  return `
    <div
      class="inline-product-card product-panel is-editing"
      data-product-id="${escapeHtml(item.id || "")}"
      data-original-produk-id="${escapeHtml(item.produk_id || "")}"
      data-original-harga="${angka(item.harga_per_item)}"
    >
      ${header}
      <div class="inline-product-body product-panel-body" id="${bodyId}">

        <div class="inline-product-grid">
          <div class="inline-form-group">
            <label>Produk</label>
            <select class="inline-control inlineProdukSelect" required>
              ${buatProdukOptions(item.produk_id)}
            </select>
          </div>

          <div class="inline-form-group">
            <label>Harga / Item / Bulan</label>
            <input type="text" class="inline-control inlineHargaItem" value="${rupiah(item.harga_per_item)}" readonly>
          </div>

          <div class="inline-form-group">
            <label>Sub Jenis Proyek</label>
            <input type="text" class="inline-control inlineSubJenis" value="${escapeHtml(item.sub_jenis_proyek || "")}" readonly>
          </div>

          <div class="inline-form-group">
            <label>Durasi</label>
            <input type="number" min="1" class="inline-control inlineDurasi"
              value="${Math.max(1, angka(item.durasi_bulan))}" required>
          </div>
        </div>

        <div class="inline-order-section">
          ${buatToolbarOrder(true, true)}
          ${buatTabelOrder(
            orders.length > 0
              ? orders.map(order => buatOrderInline(order)).join("")
              : buatOrderInline({}, true)
          )}
        </div>

      </div>
    </div>`;
}


// =====================================================
// ORDER MODE LIHAT (SATU BARIS TABEL PER ID ORDER)
// =====================================================

function namaLokasiOrder(order) {
  return order.nama_cabang || order.nama || order.cabang || "";
}

function buatOrderInlineView(
  order = {}
) {
  const noReq = String(order.no_req_klien ?? "");
  const lokasi = namaLokasiOrder(order);
  const cari = `${noReq} ${lokasi}`.toLocaleLowerCase("id-ID");
  const id = escapeHtml(order.id ?? "");

  return `
    <tbody class="inline-order-row" data-order-id="${id}" data-search="${escapeHtml(cari)}">
      <tr>
        <td class="order-no-req"><span class="order-noreq-text">${escapeHtml(noReq.trim() ? noReq : "—")}</span></td>
        <td class="order-lokasi">${escapeHtml(lokasi || "—")}</td>
        <td class="num order-quantity">${formatAngkaTitik(angka(order.quantity))}</td>
        <td class="num order-harga-bulan">${rupiah(order.harga_per_bulan)}</td>
        <td class="num order-total-harga">${rupiah(order.total_harga)}</td>
        <td class="aksi">
          ${buatMenuAksi(`Aksi order ${noReq || id}`, [
            { label: "Lihat detail", attrs: `data-view-action="detail-order"` },
            { label: "Edit order", attrs: `data-view-action="edit-order"` },
            { label: "Hapus order", className: "is-danger", attrs: `data-view-action="hapus-order"` }
          ])}
        </td>
      </tr>
    </tbody>`;
}


// =====================================================
// ORDER MODE EDIT
// Baris utama = kolom tabel; baris tambahan = field lain
// (Tanggal Req Klien, Tanggal DO, No DO, End Date).
// =====================================================

function buatOrderInline(
  order = {},
  barisAwal = false
) {
  // Order baru langsung menampilkan field tambahan karena Tanggal DO menentukan End Date.
  const tampilkanTambahan = !order.id;

  return `
    <tbody
      class="inline-order-row"
      data-order-id="${escapeHtml(order.id || "")}"
      ${barisAwal ? "data-order-awal" : ""}
      data-harga-per-bulan="${angka(order.harga_per_bulan)}"
      data-total-harga="${angka(order.total_harga)}"
    >
      <tr class="order-main">
        <td class="order-no-req">
          <input type="text" class="inline-control inlineNoReqKlien"
            value="${escapeHtml(order.no_req_klien || "")}"
            placeholder="Wajib diisi" aria-label="No Req Klien (wajib)" required>
        </td>

        <td class="order-lokasi">
          <select class="inline-control inlineCabang" required aria-label="Lokasi">
            ${buatCabangOptions(order.cabang_id)}
          </select>
        </td>

        <td class="num order-quantity">
          <input type="number" min="1" class="inline-control inlineQuantity" aria-label="Quantity"
            value="${Math.max(1, angka(order.quantity || 1))}" required>
        </td>

        <td class="num order-harga-bulan">
          <input type="text" class="inline-control inlineHargaBulan" aria-label="Harga / Bulan"
            value="${rupiah(order.harga_per_bulan)}" readonly>
        </td>

        <td class="num order-total-harga">
          <input type="text" class="inline-control inlineTotalHarga" aria-label="Total Harga"
            value="${rupiah(order.total_harga)}" readonly>
        </td>

        <td class="aksi">
          ${buatMenuAksi("Aksi order", [
            { label: tampilkanTambahan ? "Sembunyikan detail" : "Detail order", attrs: "data-toggle-order-extra" },
            { label: "Hapus order", className: "is-danger btnHapusOrderInline" }
          ])}
        </td>
      </tr>

      <tr class="order-extra" ${tampilkanTambahan ? "" : "hidden"}>
        <td colspan="6">
          <div class="order-extra-grid">
            <div class="inline-form-group order-tanggal-req">
              <label>Tanggal Req Klien</label>
              <input type="date" class="inline-control inlineTanggalReqKlien" value="${tanggalInput(order.tanggal_req_klien)}">
            </div>

            <div class="inline-form-group order-tanggal-do">
              <label>Tanggal DO</label>
              <input type="date" class="inline-control inlineTanggalDO" value="${tanggalInput(order.tanggal_do)}">
            </div>

            <div class="inline-form-group order-no-do">
              <label>No DO</label>
              <input type="text" class="inline-control inlineNoDO" value="${escapeHtml(order.no_do || "")}" placeholder="Opsional">
            </div>

            <div class="inline-form-group order-end-date">
              <label>End Date</label>
              <input type="date" class="inline-control inlineEndDate" value="${tanggalInput(order.end_date)}" readonly>
            </div>
          </div>
        </td>
      </tr>
    </tbody>`;
}


// =====================================================
// PANEL PRODUK: HEADER, PENCARIAN, MENU AKSI
// =====================================================

function perbaruiHeaderProduk(product, konteks) {
  if (!product) return;
  const jumlah = product.querySelectorAll(".inline-order-row").length;
  const count = product.querySelector(".product-panel-count");
  if (count) count.textContent = labelJumlahOrder(jumlah);
  if (!konteks) return;
  const nama = product.querySelector(".product-panel-name");
  if (nama) nama.textContent = konteks.master?.item_produk || teksPilihan(product.querySelector(".inlineProdukSelect"), "Produk baru");
  const meta = product.querySelector(".product-panel-meta");
  if (meta) {
    const subJenis = product.querySelector(".inlineSubJenis")?.value;
    meta.textContent = ringkasanProduk(subJenis, konteks.durasi, konteks.hargaItem);
  }
}

function teksPencarianOrder(row) {
  if (row.dataset.search !== undefined) return row.dataset.search;
  const noReq = row.querySelector(".inlineNoReqKlien")?.value || "";
  const lokasi = row.querySelector(".order-lokasi .sewa-search-input")?.value ||
    teksPilihan(row.querySelector(".inlineCabang"), "");
  return `${noReq} ${lokasi}`.toLocaleLowerCase("id-ID");
}

function filterOrderProduk(product) {
  if (!product) return;
  const keyword = (product.querySelector(".order-search-input")?.value || "").trim().toLocaleLowerCase("id-ID");
  let tampil = 0;
  let total = 0;
  for (const row of product.querySelectorAll(".inline-order-row")) {
    total++;
    // Baris baru (belum tersimpan) selalu terlihat agar tidak "hilang" saat ditambahkan.
    const cocok = !keyword || !row.dataset.orderId || teksPencarianOrder(row).includes(keyword);
    row.hidden = !cocok;
    if (cocok) tampil++;
  }
  const kosong = product.querySelector(".order-empty-search");
  if (kosong) kosong.hidden = !keyword || tampil > 0 || total === 0;
}

function resetPencarianOrder(product) {
  const input = product?.querySelector(".order-search-input");
  if (input && input.value) {
    input.value = "";
    filterOrderProduk(product);
  }
  const body = product?.querySelector(".product-panel-body");
  if (body?.hidden) aturPanelProduk(product, true);
}

function aturPanelProduk(product, buka) {
  const toggle = product?.querySelector("[data-toggle-product]");
  const body = product?.querySelector(".product-panel-body");
  if (!toggle || !body) return;
  toggle.setAttribute("aria-expanded", String(buka));
  body.hidden = !buka;
  product.classList.toggle("is-collapsed", !buka);
}

function tutupSemuaMenuAksi(kecuali) {
  document.querySelectorAll(".row-menu-list:not([hidden])").forEach(list => {
    if (list === kecuali) return;
    list.hidden = true;
    list.closest(".row-menu")?.querySelector(".row-menu-toggle")?.setAttribute("aria-expanded", "false");
  });
}

function bukaMenuAksi(toggle) {
  const list = toggle.parentElement.querySelector(".row-menu-list");
  if (!list) return;
  const buka = list.hidden;
  tutupSemuaMenuAksi(list);
  if (!buka) {
    list.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    return;
  }
  list.hidden = false;
  toggle.setAttribute("aria-expanded", "true");
  // Posisi fixed agar menu tidak terpotong oleh area scroll tabel.
  const rect = toggle.getBoundingClientRect();
  const tinggi = list.offsetHeight;
  const lebar = list.offsetWidth;
  const atas = rect.bottom + 6 + tinggi > window.innerHeight ? rect.top - tinggi - 6 : rect.bottom + 6;
  list.style.top = `${Math.max(8, atas)}px`;
  list.style.left = `${Math.max(8, Math.min(rect.right - lebar, window.innerWidth - lebar - 8))}px`;
  // preventScroll: fokus tidak boleh menggulir area tabel (akan menutup menu).
  list.querySelector(".row-menu-item")?.focus({ preventScroll: true });
}

document.addEventListener("click", event => {
  const toggle = event.target.closest(".row-menu-toggle");
  if (toggle) {
    bukaMenuAksi(toggle);
    return;
  }
  // Klik item menu tetap diteruskan ke handler yang sudah ada, lalu menu ditutup.
  tutupSemuaMenuAksi();
});

document.addEventListener("keydown", event => {
  const list = event.target.closest?.(".row-menu-list");
  if (event.key === "Escape" && document.querySelector(".row-menu-list:not([hidden])")) {
    const terbuka = document.querySelector(".row-menu-list:not([hidden])");
    const toggle = terbuka.closest(".row-menu")?.querySelector(".row-menu-toggle");
    tutupSemuaMenuAksi();
    toggle?.focus();
    return;
  }
  if (!list || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
  event.preventDefault();
  const items = [...list.querySelectorAll(".row-menu-item")];
  const index = items.indexOf(document.activeElement);
  const next = (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  items[next]?.focus();
});

window.addEventListener("resize", () => tutupSemuaMenuAksi());
// Tutup menu saat halaman/area yang memuat tombolnya digulir (posisi fixed jadi tidak sesuai).
document.addEventListener("scroll", event => {
  const terbuka = document.querySelector(".row-menu-list:not([hidden])");
  if (!terbuka) return;
  const sumber = event.target === document ? document.documentElement : event.target;
  if (sumber instanceof Node && sumber.contains(terbuka) && !terbuka.contains(sumber)) tutupSemuaMenuAksi();
}, true);

// =====================================================
// HITUNG SATU PRODUK
// =====================================================

function konteksProdukOrder(product) {
  const produkId = product.querySelector(".inlineProdukSelect")?.value;
  const master = masterProduk.find(item => String(item.id) === String(produkId));
  const hargaKontrak = product.dataset.productId &&
    String(produkId) === String(product.dataset.originalProdukId);
  const hargaItem = angka(hargaKontrak ? product.dataset.originalHarga : master?.harga_jual_per_item);
  const durasiInput = angka(product.querySelector(".inlineDurasi")?.value);

  return {
    produkId,
    master,
    hargaItem,
    durasi: Math.max(1, durasiInput),
    durasiValid: Number.isSafeInteger(durasiInput) && durasiInput > 0
  };
}

function hitungNilaiOrder(hargaItem, durasi, quantity, tanggalDO) {
  const hargaPerBulan = Math.max(0, angka(quantity)) * hargaItem;
  return {
    hargaPerBulan,
    totalHarga: hargaPerBulan * durasi,
    endDate: hitungEndDate(tanggalDO, durasi)
  };
}

function hitungProdukInline(product, updateGrandTotal = true) {
  if (!product) return;

  const konteks = konteksProdukOrder(product);
  const { master, hargaItem, durasi } = konteks;
  const hargaInput = product.querySelector(".inlineHargaItem");
  const subJenisInput = product.querySelector(".inlineSubJenis");
  const tombolUpload = product.querySelector(".btnUploadOrderExcel");

  if (hargaInput) hargaInput.value = rupiah(hargaItem);
  if (subJenisInput) subJenisInput.value = master?.sub_jenis_proyek || master?.nama_sub_jenis_proyek || "";
  if (tombolUpload) {
    tombolUpload.disabled = !konteks.produkId;
    tombolUpload.title = konteks.produkId ? "" : "Pilih produk terlebih dahulu untuk upload Excel";
  }

  for (const order of product.querySelectorAll(".inline-order-row")) {
    const quantity = order.querySelector(".inlineQuantity")?.value;
    const tanggalDO = order.querySelector(".inlineTanggalDO")?.value;
    const hasil = hitungNilaiOrder(hargaItem, durasi, quantity, tanggalDO);

    order.dataset.hargaPerBulan = hasil.hargaPerBulan;
    order.dataset.totalHarga = hasil.totalHarga;

    const hargaBulan = order.querySelector(".inlineHargaBulan");
    const totalHarga = order.querySelector(".inlineTotalHarga");
    const endDate = order.querySelector(".inlineEndDate");
    if (hargaBulan) hargaBulan.value = rupiah(hasil.hargaPerBulan);
    if (totalHarga) totalHarga.value = rupiah(hasil.totalHarga);
    if (endDate) endDate.value = hasil.endDate;
  }

  perbaruiHeaderProduk(product, konteks);
  const preview = previewOrderExcel.get(product);
  if (preview) renderPreviewOrderExcel(preview, konteks);
  if (updateGrandTotal) hitungSemuaProduk();
}

const kolomOrderExcel = [
  "no_req_klien", "tanggal_req_klien", "quantity", "lokasi", "tanggal_do", "no_do"
];

const fieldOrderInline = {
  cabang_id: { selector: ".inlineCabang", label: "Lokasi" },
  quantity: { selector: ".inlineQuantity", label: "Quantity" },
  tanggal_req_klien: { selector: ".inlineTanggalReqKlien", label: "Tanggal Req Klien" },
  tanggal_do: { selector: ".inlineTanggalDO", label: "Tanggal DO" },
  no_do: { selector: ".inlineNoDO", label: "No DO" }
};

function bacaOrderInline(row) {
  const values = {};
  for (const [field, { selector }] of Object.entries(fieldOrderInline)) {
    values[field] = row.querySelector(selector)?.value.trim() || null;
  }

  return {
    ...values,
    id: Number(row.dataset.orderId) || null,
    cabang_id: Number(values.cabang_id) || null,
    quantity: values.quantity === null ? null : angka(values.quantity),
    no_req_klien: row.querySelector(".inlineNoReqKlien")?.value.trim() || null,
    end_date: row.querySelector(".inlineEndDate")?.value || null
  };
}

function kunciNoReqKlien(nomor) {
  return String(nomor ?? "").trim().toLowerCase();
}

function indeksNoReqOrder() {
  const indeks = new Map();
  for (const row of document.querySelectorAll("#productEditContainer .inline-order-row")) {
    const nilai = bacaOrderInline(row);
    const kunci = kunciNoReqKlien(nilai.no_req_klien);
    if (!kunci) continue;

    if (!indeks.has(kunci)) indeks.set(kunci, []);
    indeks.get(kunci).push({ row, product: row.closest(".inline-product-card"), nilai });
  }
  return indeks;
}

function perubahanOrder(lama, masukan) {
  const perubahan = {};
  for (const field of Object.keys(fieldOrderInline)) {
    const value = masukan[field];
    if (value != null && value !== "" && String(lama[field] ?? "") !== String(value)) {
      perubahan[field] = value;
    }
  }
  return perubahan;
}

function perbaruiOrderInline(row, perubahan) {
  for (const [field, value] of Object.entries(perubahan)) {
    const input = row.querySelector(fieldOrderInline[field].selector);
    input.value = String(value);
    if (field === "cabang_id") input.dispatchEvent(new Event("change"));
  }
  if (perubahan.quantity != null) row.dataset.quantityDiisi = "true";
}

function konfirmasiNoReqOrder(duplikat) {
  if (duplikat.length === 0) return true;
  const daftar = duplikat.slice(0, 8).map(({ nomor, perubahan, konteks }) => {
    const fields = Object.keys(perubahan).map(field => fieldOrderInline[field].label);
    return `${nomor}${konteks ? ` (${konteks})` : ""} — ${fields.join(", ") || "Tidak ada nilai yang berubah"}`;
  });
  if (duplikat.length > 8) daftar.push(`dan ${duplikat.length - 8} baris lainnya`);
  return confirm(`No Req Klien sudah ada. Perbarui order dengan nomor berikut?\n\n${daftar.join("\n")}\n\nKolom yang kosong mempertahankan nilai lama.`);
}

function labelOrderTujuan(entri) {
  const produk = entri.product.querySelector(".inlineProdukSelect")?.selectedOptions[0]?.textContent.trim() || "Produk";
  const lokasi = entri.row.querySelector(".inlineCabang")?.selectedOptions?.[0]?.textContent.trim();
  const quantity = entri.row.querySelector(".inlineQuantity")?.value;
  const noDO = entri.row.querySelector(".inlineNoDO")?.value;
  const id = entri.nilai.id;
  return [id ? `Order #${id}` : "Order baru di form", produk, lokasi, `Qty ${quantity || "—"}`, `No DO ${noDO || "—"}`]
    .filter(Boolean).join(" · ");
}

function rencanaOrderExcel(preview) {
  const indeks = indeksNoReqOrder();
  const penambahan = [];
  const pembaruan = new Map();
  const duplikat = [];
  const baris = preview.rows.map(row => {
    const kunci = kunciNoReqKlien(row.no_req_klien);
    const cocok = indeks.get(kunci) || [];
    const pilihanSebelumnya = preview.orderTujuan.get(row.baris);
    if (cocok.length === 0) {
      const errors = { ...row.errors };
      if (pilihanSebelumnya) errors.no_req_klien = "Order tujuan sudah berubah. Unggah ulang Excel untuk memilih tujuan kembali.";
      for (const kolom of kolomOrderExcel.slice(0, 4)) {
        if (!row[kolom] && !errors[kolom]) errors[kolom] = "Wajib diisi.";
      }
      if (Object.keys(errors).length) return { row: { ...row, errors } };
    }
    if (Object.keys(row.errors).length) return { row };

    const pilihan = cocok.length > 1 || pilihanSebelumnya ? cocok : [];
    const target = pilihan.length ? pilihan.find(item => item.row === pilihanSebelumnya) : cocok[0];
    if (pilihan.length && !target) {
      return {
        pilihan,
        row: { ...row, errors: { no_req_klien: "Pilih order tujuan untuk nomor ini." } }
      };
    }

    if (!target) {
      const entri = { product: preview.product, nilai: { ...row } };
      penambahan.push(entri);
      indeks.set(kunci, [entri]);
      return { row, product: preview.product, nilai: row };
    }

    const perubahan = perubahanOrder(target.nilai, row);
    target.nilai = { ...target.nilai, ...perubahan };
    if (target.row) pembaruan.set(target, { ...pembaruan.get(target), ...perubahan });
    const dikenal = target.row ? labelOrderTujuan(target) : `baris ${target.nilai.baris} pada file ini`;
    duplikat.push({ nomor: row.no_req_klien, perubahan, konteks: dikenal });
    return { row, product: target.product, nilai: target.nilai, duplikat: dikenal, pilihan, target };
  });
  return { baris, penambahan, pembaruan, duplikat };
}

function validasiOrderExcel(row) {
  const errors = { ...row.errors };
  if (!errors.no_req_klien && !String(row.no_req_klien ?? "").trim()) {
    errors.no_req_klien = "No Req Klien wajib diisi.";
  }
  const quantity = row.quantity ? Number(row.quantity) : null;
  if (row.quantity && !errors.quantity && (
    !/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(row.quantity) ||
    !Number.isInteger(quantity) || quantity < 1 || quantity > 2147483647
  )) {
    errors.quantity = "Gunakan bilangan bulat antara 1 dan 2.147.483.647.";
  }

  let cabangId = null;
  if (row.lokasi && !errors.lokasi) {
    const lokasi = row.lokasi.toLocaleLowerCase("id-ID");
    const cocok = masterCabang.filter(item => namaCabang(item).trim().toLocaleLowerCase("id-ID") === lokasi);
    if (cocok.length === 1) {
      cabangId = cocok[0].id;
    } else {
      errors.lokasi = cocok.length === 0
        ? "Lokasi tidak ditemukan. Gunakan nama dari daftar Lokasi."
        : "Nama lokasi cocok dengan lebih dari satu cabang.";
    }
  }

  return { ...row, errors, cabang_id: cabangId, quantity: errors.quantity ? row.quantity : quantity };
}

function renderPreviewOrderExcel(preview, konteks) {
  if (preview.panel.hidden) return;

  const { rows, confirmButton, table, tbody, message } = preview;
  table.hidden = rows.length === 0;
  if (rows.length === 0) {
    confirmButton.disabled = true;
    tbody.replaceChildren();
    return;
  }

  const rencana = rencanaOrderExcel(preview);
  const jumlahInvalid = rencana.baris.filter(({ row }) => Object.keys(row.errors).length > 0).length;
  const konteksPerProduk = new Map([[preview.product, konteks]]);
  for (const { product } of rencana.baris) {
    if (product && !konteksPerProduk.has(product)) konteksPerProduk.set(product, konteksProdukOrder(product));
  }
  const siapHitung = [...konteksPerProduk.values()].every(item => item.produkId && item.durasiValid);
  confirmButton.disabled = jumlahInvalid > 0 || !siapHitung;

  const informasi = [];
  if (jumlahInvalid) informasi.push(`${jumlahInvalid} baris perlu diperbaiki. Lihat pesan pada kolom yang ditandai.`);
  else if (rencana.duplikat.length) informasi.push(`${rencana.penambahan.length} order baru. ${rencana.duplikat.length} baris dengan nomor yang sudah ada memerlukan konfirmasi update.`);
  else informasi.push(`${rows.length} baris order siap ditambahkan.`);
  if (!konteks.produkId) informasi.push("Pilih produk untuk menghitung harga dan End Date.");
  else if (!siapHitung) informasi.push("Pastikan produk dan durasi yang terkait sudah diisi dengan benar.");
  message.textContent = informasi.join(" ");

  preview.pilihanOrder = new Map();
  tbody.innerHTML = rencana.baris.map(({ row, product, nilai, duplikat, pilihan = [], target }) => {
    let pilihOrder = "";
    if (pilihan.length) {
      preview.pilihanOrder.set(row.baris, pilihan);
      const options = pilihan.map((item, index) =>
        `<option value="${index}"${item === target ? " selected" : ""}>${escapeHtml(labelOrderTujuan(item))}</option>`
      ).join("");
      pilihOrder = `<select class="inline-control order-excel-target" data-baris-excel="${row.baris}"
        aria-label="Order tujuan untuk baris Excel ${row.baris}"><option value="">Pilih order tujuan</option>${options}</select>`;
    }
    const cells = kolomOrderExcel.map(kolom => {
      const error = row.errors[kolom];
      const value = escapeHtml(row[kolom]);
      const pilihanTujuan = kolom === "no_req_klien" ? pilihOrder : "";
      if (error) return `<td class="order-excel-invalid">${value}<small class="order-excel-error">${escapeHtml(error)}</small>${pilihanTujuan}</td>`;
      const catatan = kolom === "no_req_klien" && duplikat && !pilihanTujuan
        ? `<small class="order-excel-duplicate">${escapeHtml(duplikat)} sudah ada.</small>`
        : "";
      return `<td>${value}${catatan}${pilihanTujuan}</td>`;
    }).join("");
    const hitung = konteksPerProduk.get(product);
    const hasil = konteks.produkId && hitung?.produkId && hitung.durasiValid && nilai
      ? hitungNilaiOrder(hitung.hargaItem, hitung.durasi, nilai.quantity, nilai.tanggal_do)
      : null;
    return `<tr><th scope="row">${escapeHtml(row.baris)}</th>${cells}
      <td>${hasil ? rupiah(hasil.hargaPerBulan) : ""}</td>
      <td>${hasil ? rupiah(hasil.totalHarga) : ""}</td>
      <td>${hasil?.endDate || ""}</td></tr>`;
  }).join("");

  return rencana;
}

function pilihFileOrderExcel(product, tombolUpload) {
  const sudahAda = previewOrderExcel.get(product);
  if (sudahAda) {
    sudahAda.input.click();
    return;
  }

  const panel = document.getElementById("orderExcelTemplate").content.firstElementChild.cloneNode(true);
  const list = product.querySelector(".inline-order-list");
  // Preview diletakkan di atas area tabel (di luar area scroll horizontal).
  (list.closest(".order-table-wrap") || list).before(panel);

  const preview = {
    panel,
    product,
    input: panel.querySelector(".order-excel-file-input"),
    fileName: panel.querySelector(".order-excel-file"),
    confirmButton: panel.querySelector(".order-excel-confirm"),
    table: panel.querySelector(".order-excel-table-wrap"),
    tbody: panel.querySelector("tbody"),
    message: panel.querySelector(".order-excel-message"),
    rows: [],
    orderTujuan: new Map(),
    pilihanOrder: new Map(),
    request: null
  };
  previewOrderExcel.set(product, preview);

  preview.tbody.addEventListener("change", event => {
    const select = event.target;
    if (!select.matches(".order-excel-target")) return;
    const baris = Number(select.dataset.barisExcel);
    const row = preview.pilihanOrder.get(baris)?.[select.value]?.row;
    if (row) preview.orderTujuan.set(baris, row);
    else preview.orderTujuan.delete(baris);
    renderPreviewOrderExcel(preview, konteksProdukOrder(product));
    preview.tbody.querySelector(`[data-baris-excel="${baris}"]`)?.focus();
  });

  function tutupPreview() {
    preview.request?.abort();
    preview.rows = [];
    preview.orderTujuan.clear();
    preview.pilihanOrder.clear();
    preview.tbody.replaceChildren();
    panel.hidden = true;
    tombolUpload.focus();
  }

  panel.querySelector(".order-excel-close").addEventListener("click", tutupPreview);
  preview.confirmButton.addEventListener("click", () => {
    if (!modeEditProduk || panel.hidden) return;
    const rencana = renderPreviewOrderExcel(preview, konteksProdukOrder(product));
    if (preview.confirmButton.disabled || !konfirmasiNoReqOrder(rencana.duplikat)) return;

    const produkDiubah = new Set([product]);
    for (const [entri, perubahan] of rencana.pembaruan) {
      perbaruiOrderInline(entri.row, perubahan);
      produkDiubah.add(entri.product);
    }

    list.insertAdjacentHTML("beforeend", rencana.penambahan.map(entri => buatOrderInline(entri.nilai)).join(""));
    const awal = list.querySelector("[data-order-awal]");
    if (rencana.penambahan.length && awal && awal.querySelector(".inlineQuantity").value === "1" &&
        ![".inlineCabang", ".order-lokasi .sewa-search-input", ".inlineNoReqKlien",
          ".inlineTanggalReqKlien", ".inlineTanggalDO", ".inlineNoDO"].some(
          selector => awal.querySelector(selector)?.value.trim()
        )) {
      awal.remove();
    }

    initPencarianProdukLokasiInline(list);
    tutupPreview();
    for (const item of produkDiubah) hitungProdukInline(item, false);
    hitungSemuaProduk();
  });

  preview.input.addEventListener("change", async () => {
    const file = preview.input.files[0];
    if (!file) return;
    preview.input.value = "";
    preview.request?.abort();
    preview.rows = [];
    preview.orderTujuan.clear();
    preview.pilihanOrder.clear();
    preview.fileName.textContent = file.name;
    panel.hidden = false;
    renderPreviewOrderExcel(preview, konteksProdukOrder(product));

    if (!/\.xlsx$/i.test(file.name) || file.size > 20 * 1024 * 1024) {
      preview.message.textContent = "Pilih satu file Excel .xlsx dengan ukuran maksimal 20 MB.";
      return;
    }

    const request = new AbortController();
    preview.request = request;
    preview.message.textContent = "Membaca file Excel…";
    const body = new FormData();
    body.append("file", file);

    try {
      const result = await fetchJSON("/api/proyek-sewa/order/excel-preview", {
        method: "POST", body, signal: request.signal
      });
      if (request.signal.aborted || !product.isConnected) return;
      preview.rows = result.rows.map(validasiOrderExcel);
      renderPreviewOrderExcel(preview, konteksProdukOrder(product));
    } catch (error) {
      if (!request.signal.aborted && product.isConnected) preview.message.textContent = error.message;
    }
  });

  preview.input.click();
}


// =====================================================
// HITUNG SEMUA PRODUK
// =====================================================

function hitungSemuaProduk() {

  let totalPerBulan = 0;
  let totalProyek = 0;

  document
    .querySelectorAll(
      "#productEditContainer .inline-order-row"
    )
    .forEach(
      order => {

        totalPerBulan +=
          angka(
            order.dataset
              .hargaPerBulan
          );

        totalProyek +=
          angka(
            order.dataset
              .totalHarga
          );

      }
    );

  setText(
    "editTotalPerBulan",
    rupiah(
      totalPerBulan
    )
  );

  setText(
    "editTotalProyek",
    rupiah(
      totalProyek
    )
  );

}


// =====================================================
// TOTAL PRODUK MODE VIEW
// =====================================================

function renderTotalProduk() {

  const produk =
    detailProyekSewa?.produk ||
    [];

  let totalPerBulan = 0;
  let totalProyek = 0;

  produk.forEach(
    item => {

      const orders =
        Array.isArray(
          item.orders
        )
          ? item.orders
          : [];

      orders.forEach(
        order => {

          totalPerBulan +=
            angka(
              order.harga_per_bulan
            );

          totalProyek +=
            angka(
              order.total_harga
            );

        }
      );

    }
  );

  setText(
    "editTotalPerBulan",
    rupiah(
      totalPerBulan
    )
  );

  setText(
    "editTotalProyek",
    rupiah(
      totalProyek
    )
  );

}


// =====================================================
// UPDATE NOMOR PRODUK
// =====================================================

function updateNomorProduk() {

  document
    .querySelectorAll(
      "#productEditContainer .inline-product-card"
    )
    .forEach(
      (
        product,
        index
      ) => {

        const title =
          product.querySelector(
            ".inline-product-title"
          );

        if (title) {

          title.textContent =
            `Produk ${index + 1}`;

        }

      }
    );

}


// =====================================================
// AKTIFKAN EDIT PRODUK
// =====================================================

async function aktifkanEditProduk() {

  try {

    if (
      masterProduk.length === 0 ||
      masterCabang.length === 0
    ) {

      await loadMasterEdit();

    }

    if (modeEditProduk) return;

    modeEditProduk =
      true;


    const btnTambah =
      document.getElementById(
        "btnTambahProduk"
      );

    const summary =
      document.getElementById(
        "produkEditSummary"
      );

    const actions =
      document.getElementById(
        "produkEditActions"
      );


    if (btnTambah) {

      btnTambah.style.display =
        "inline-flex";

    }

    if (summary) {

      summary.style.display =
        "block";

    }

    if (actions) {

      actions.style.display =
        "flex";

    }


    renderProduk(
      detailProyekSewa?.produk ||
      []
    );


    hitungSemuaProduk();


  } catch (error) {

    console.error(
      "ERROR AKTIFKAN EDIT PRODUK:",
      error
    );

    alert(
      error.message ||
      "Gagal membuka edit Produk & Order."
    );

  }

}


// =====================================================
// BATAL EDIT PRODUK
// =====================================================

document
  .getElementById(
    "btnBatalEditProduk"
  )
  ?.addEventListener(
    "click",
    () => {

      modeEditProduk =
        false;


      const btnTambah =
        document.getElementById(
          "btnTambahProduk"
        );

      const summary =
        document.getElementById(
          "produkEditSummary"
        );

      const actions =
        document.getElementById(
          "produkEditActions"
        );


      if (btnTambah) {

        btnTambah.style.display =
          "";

      }

      if (summary) {

        summary.style.display =
          "none";

      }

      if (actions) {

        actions.style.display =
          "none";

      }


      renderProduk(
        detailProyekSewa?.produk ||
        []
      );

      renderTotalProduk();

    }
  );


// =====================================================
// TAMBAH PRODUK
// =====================================================

document
  .getElementById(
    "btnTambahProduk"
  )
  ?.addEventListener(
    "click",
    async () => {

      // Tombol selalu tampil: dari mode lihat, buka mode edit lebih dulu.
      if (!modeEditProduk) {
        await aktifkanEditProduk();
        if (!modeEditProduk) return;
      }

      const container =
        document.getElementById(
          "productEditContainer"
        );

      if (!container) {
        return;
      }

      container
        .querySelector(
          ".message"
        )
        ?.remove();

      const jumlahProduk =
        container
          .querySelectorAll(
            ".inline-product-card"
          )
          .length;

      container.insertAdjacentHTML(
        "beforeend",
        buatProdukInline(
          {
            id: null,

            produk_id: null,

            harga_per_item: 0,

            sub_jenis_proyek: "",

            durasi_bulan: 1
          },
          jumlahProduk
        )
      );
      initPencarianProdukLokasiInline(
        container
      );

      hitungSemuaProduk();

      const produkBaru = [...container.querySelectorAll(".inline-product-card")].at(-1);
      hitungProdukInline(produkBaru, false);
      produkBaru?.scrollIntoView({ block: "start", behavior: "smooth" });
      produkBaru?.querySelector(".sewa-search-input, .inlineProdukSelect")?.focus({ preventScroll: true });

    }
  );


// =====================================================
// PANEL PRODUK, PENCARIAN ORDER, DAN AKSI MODE LIHAT
// Aksi di mode lihat membuka mode edit yang sudah ada lalu
// menjalankan tombol edit yang sama (tambah/upload/hapus order).
// =====================================================

function cariOrderTersimpan(orderId) {
  for (const produk of detailProyekSewa?.produk || []) {
    const order = (produk.orders || []).find(item => String(item.id) === String(orderId));
    if (order) return { produk, order };
  }
  return null;
}

function cariProdukEdit(productId) {
  return [...document.querySelectorAll("#productEditContainer .inline-product-card")]
    .find(card => card.dataset.productId === String(productId ?? ""));
}

function cariBarisOrder(product, orderId) {
  return [...(product?.querySelectorAll(".inline-order-row") || [])]
    .find(row => row.dataset.orderId === String(orderId ?? ""));
}

async function bukaEditUntukProduk(productId) {
  if (!modeEditProduk) await aktifkanEditProduk();
  if (!modeEditProduk) return null;
  const product = cariProdukEdit(productId);
  if (product) aturPanelProduk(product, true);
  return product;
}

function tampilkanDetailTambahan(row, tampil = true) {
  const extra = row?.querySelector(".order-extra");
  if (!extra) return;
  extra.hidden = !tampil;
  const tombol = row.querySelector("[data-toggle-order-extra]");
  if (tombol) tombol.textContent = tampil ? "Sembunyikan detail" : "Detail order";
}

function fokusOrderEdit(row) {
  if (!row) return;
  aturPanelProduk(row.closest(".inline-product-card"), true);
  row.hidden = false;
  tampilkanDetailTambahan(row, true);
  row.scrollIntoView({ block: "center", behavior: "smooth" });
  row.querySelector(".inlineNoReqKlien")?.focus({ preventScroll: true });
}

function bukaDetailOrder(orderId, productId) {
  const data = cariOrderTersimpan(orderId);
  const grid = document.getElementById("detailOrderGrid");
  if (!data || !grid) return;
  const { order, produk } = data;
  const isi = [
    ["No Req Klien", String(order.no_req_klien ?? "").trim() ? order.no_req_klien : "—"],
    ["Produk", produk.item_produk || "-"],
    ["Lokasi", namaLokasiOrder(order) || "-"],
    ["Quantity", formatAngkaTitik(order.quantity)],
    ["Harga / Bulan", rupiah(order.harga_per_bulan)],
    ["Total Harga", rupiah(order.total_harga)],
    ["Tanggal Req Klien", formatTanggal(order.tanggal_req_klien)],
    ["No DO", order.no_do || "-"],
    ["Tanggal DO", formatTanggal(order.tanggal_do)],
    ["End Date", formatTanggal(order.end_date)]
  ];
  grid.replaceChildren(...isi.map(([label, nilai]) => {
    const item = document.createElement("div");
    item.className = "order-detail-item";
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = nilai;
    item.append(dt, dd);
    return item;
  }));
  const tombolEdit = document.getElementById("btnEditDariDetailOrder");
  if (tombolEdit) {
    tombolEdit.dataset.orderId = String(order.id);
    tombolEdit.dataset.productId = String(productId ?? produk.id ?? "");
  }
  bukaModal("modalDetailOrder");
  document.querySelector("#modalDetailOrder .modal-close")?.focus();
}

document.getElementById("btnEditDariDetailOrder")?.addEventListener("click", async event => {
  const { orderId, productId } = event.currentTarget.dataset;
  tutupModal("modalDetailOrder");
  const product = await bukaEditUntukProduk(productId);
  fokusOrderEdit(cariBarisOrder(product, orderId));
});

document.getElementById("productEditContainer")?.addEventListener("input", event => {
  if (event.target.matches(".order-search-input")) {
    filterOrderProduk(event.target.closest(".inline-product-card"));
  }
});

document.getElementById("productEditContainer")?.addEventListener("click", async event => {
  const togglePanel = event.target.closest("[data-toggle-product]");
  if (togglePanel) {
    aturPanelProduk(
      togglePanel.closest(".inline-product-card"),
      togglePanel.getAttribute("aria-expanded") !== "true"
    );
    return;
  }

  const toggleExtra = event.target.closest("[data-toggle-order-extra]");
  if (toggleExtra) {
    const row = toggleExtra.closest(".inline-order-row");
    const tampil = Boolean(row?.querySelector(".order-extra")?.hidden);
    tampilkanDetailTambahan(row, tampil);
    if (tampil) row.querySelector(".order-extra input:not([readonly])")?.focus();
    return;
  }

  const aksi = event.target.closest("[data-view-action]");
  if (!aksi || modeEditProduk || aksi.disabled) return;

  const productId = aksi.closest(".inline-product-card")?.dataset.productId;
  const orderId = aksi.closest(".inline-order-row")?.dataset.orderId;

  switch (aksi.dataset.viewAction) {
    case "detail-order":
      bukaDetailOrder(orderId, productId);
      return;

    case "edit-order": {
      const product = await bukaEditUntukProduk(productId);
      fokusOrderEdit(cariBarisOrder(product, orderId));
      return;
    }

    case "hapus-order": {
      const data = cariOrderTersimpan(orderId);
      const nomor = String(data?.order.no_req_klien ?? "").trim() || "tanpa No Req Klien";
      if (!confirm(`Hapus order ${nomor}?\n\nPerubahan tersimpan setelah Anda klik "Simpan Produk & Order".`)) return;
      const product = await bukaEditUntukProduk(productId);
      cariBarisOrder(product, orderId)?.querySelector(".btnHapusOrderInline")?.click();
      return;
    }

    case "tambah-order": {
      const product = await bukaEditUntukProduk(productId);
      const tombol = product?.querySelector(".btnTambahOrderInline");
      const rowBaru = tombol ? await tambahOrderInlineTerverifikasi(tombol) : null;
      if (rowBaru) fokusOrderEdit(rowBaru);
      return;
    }

    case "upload": {
      const product = await bukaEditUntukProduk(productId);
      const tombol = product?.querySelector(".btnUploadOrderExcel");
      if (tombol && !tombol.disabled) tombol.click();
      return;
    }
  }
});

document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  for (const id of ["modalDetailOrder", "modalRujukan"]) {
    if (document.getElementById(id)?.classList.contains("show")) tutupModal(id);
  }
});


// =====================================================
// CLICK PRODUK & ORDER
// =====================================================

document
  .getElementById(
    "productEditContainer"
  )
  ?.addEventListener(
    "click",
    event => {

      if (!modeEditProduk) {
        return;
      }

      const tombolUpload = event.target.closest(".btnUploadOrderExcel");
      if (tombolUpload && !tombolUpload.disabled) {
        pilihFileOrderExcel(tombolUpload.closest(".inline-product-card"), tombolUpload);
        return;
      }


      // =================================================
      // HAPUS PRODUK
      // =================================================

      const btnHapusProduk =
        event.target.closest(
          ".btnHapusProdukInline"
        );

      if (btnHapusProduk) {

        const container =
          document.getElementById(
            "productEditContainer"
          );

        const jumlahProduk =
          container
            ?.querySelectorAll(
              ".inline-product-card"
            )
            .length ||
          0;

        if (
          jumlahProduk <= 1
        ) {

          alert(
            "Minimal harus ada 1 produk."
          );

          return;

        }

        const product =
          btnHapusProduk.closest(
            ".inline-product-card"
          );

        const yakin =
          confirm(
            "Hapus produk ini beserta seluruh ordernya?"
          );

        if (!yakin) {
          return;
        }

        product?.remove();

        updateNomorProduk();

        hitungSemuaProduk();

        return;

      }


      // =================================================
      // TAMBAH ORDER
      // =================================================

      const btnTambahOrder =
        event.target.closest(
          ".btnTambahOrderInline"
        );

      if (btnTambahOrder) {

        tambahOrderInlineTerverifikasi(btnTambahOrder);
        return;

      }


      // =================================================
      // HAPUS ORDER
      // =================================================

      const btnHapusOrder =
        event.target.closest(
          ".btnHapusOrderInline"
        );

      if (btnHapusOrder) {

        const product =
          btnHapusOrder.closest(
            ".inline-product-card"
          );

        const jumlahOrder =
          product
            ?.querySelectorAll(
              ".inline-order-row"
            )
            .length ||
          0;

        if (
          jumlahOrder <= 1
        ) {

          alert(
            "Setiap produk minimal harus memiliki 1 order."
          );

          return;

        }

        const order =
          btnHapusOrder.closest(
            ".inline-order-row"
          );

        order?.remove();

        hitungProdukInline(
          product
        );

      }

    }
  );


// =====================================================
// CHANGE PRODUK / TANGGAL DO
// =====================================================

document
  .getElementById(
    "productEditContainer"
  )
  ?.addEventListener(
    "change",
    event => {

      if (!modeEditProduk) {
        return;
      }

      if (
        !event.target.matches(
          ".inlineProdukSelect, .inlineTanggalDO"
        )
      ) {
        return;
      }

      const product =
        event.target.closest(
          ".inline-product-card"
        );

      hitungProdukInline(
        product
      );

    }
  );


// =====================================================
// INPUT QUANTITY / DURASI
// =====================================================

document
  .getElementById(
    "productEditContainer"
  )
  ?.addEventListener(
    "input",
    event => {

      if (!modeEditProduk) {
        return;
      }

      if (
        !event.target.matches(
          ".inlineQuantity, .inlineDurasi"
        )
      ) {
        return;
      }

      if (event.target.matches(".inlineQuantity")) {
        event.target.closest(".inline-order-row").dataset.quantityDiisi = "true";
      }

      const product =
        event.target.closest(
          ".inline-product-card"
        );

      hitungProdukInline(
        product
      );

    }
  );


// =====================================================
// BUILD PAYLOAD PRODUK & ORDER
// =====================================================

// No Req Klien harus unik di semua produk & order. Input manual yang
// memakai nomor yang sudah ada ditolak (tidak lagi digabung otomatis);
// pembaruan lewat Excel tetap memakai alur preview sendiri.
// hanyaKunci: batasi pengecekan ke satu nomor (dipakai saat input berubah).
function cekDuplikatNoReqManual(hanyaKunci = null) {
  document.querySelectorAll("#productEditContainer .inlineNoReqKlien.is-duplikat").forEach(input => {
    input.classList.remove("is-duplikat");
    input.removeAttribute("aria-invalid");
  });

  const grup = [...indeksNoReqOrder().entries()]
    .filter(([kunci, entri]) => entri.length > 1 && (!hanyaKunci || kunci === hanyaKunci))
    .map(([, entri]) => entri);
  if (grup.length === 0) return true;

  for (const entri of grup) {
    for (const { row } of entri) {
      const input = row.querySelector(".inlineNoReqKlien");
      input?.classList.add("is-duplikat");
      input?.setAttribute("aria-invalid", "true");
    }
  }

  tampilkanModalNoReq({
    judul: "No Req Klien tidak boleh sama",
    teks: `No Req Klien harus unik di semua produk dan order. ${grup.length} nomor dipakai lebih dari satu order:`,
    daftar: grup.map(entri =>
      // Tampilkan nomor versi order yang sudah tersimpan bila ada.
      `${(entri.find(item => item.nilai.id) || entri[0]).nilai.no_req_klien}: ${entri.map(({ row }) => labelBarisOrder(row)).join("; ")}`
    ),
    // Fokus ke order yang belum tersimpan (yang baru diketik); jika semua lama, ke baris kedua.
    input: (grup[0].find(item => !item.nilai.id) || grup[0][1]).row.querySelector(".inlineNoReqKlien"),
    tombol: "Perbaiki Sekarang"
  });
  return false;
}

// Tanya server No Req Klien mana yang sudah dipakai proyek sewa lain.
// Jika server tidak bisa dihubungi, pengecekan dilewati (simpan tetap memeriksa ulang).
// Mengembalikan true bila tidak ada bentrok.
async function cekNoReqProyekLainManual(daftarInput, masihBerlaku = () => true) {
  const terisi = daftarInput.filter(input => String(input?.value ?? "").trim());
  const nomor = [...new Set(terisi.map(input => input.value.trim()))];
  if (nomor.length === 0) return true;

  let data;
  try {
    const response = await fetch("/api/proyek-sewa/order/cek-no-req", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nomor, proyek_sewa_id: proyekSewaId || null })
    });
    if (!response.ok) return true;
    data = await response.json();
  } catch (error) {
    console.warn("Cek No Req Klien ke server dilewati:", error);
    return true;
  }
  if (!Array.isArray(data?.konflik) || data.konflik.length === 0) return true;
  // Mode edit ditutup atau nomor diubah lagi sementara menunggu server.
  if (!modeEditProduk || !masihBerlaku()) return true;

  const bentrok = new Set(data.konflik.map(item => kunciNoReqKlien(item.nomor)));
  const kena = terisi.filter(input => bentrok.has(kunciNoReqKlien(input.value)));
  if (kena.length === 0) return true;
  kena.forEach(input => {
    input.classList.add("is-duplikat");
    input.setAttribute("aria-invalid", "true");
  });

  const baris = String(data.pesan || "").split("\n");
  tampilkanModalNoReq({
    judul: "No Req Klien sudah dipakai",
    teks: baris.filter(teks => !teks.startsWith("- ")).join(" "),
    daftar: baris.filter(teks => teks.startsWith("- ")).map(teks => teks.slice(2)),
    input: kena[0],
    tombol: "Perbaiki Sekarang"
  });
  return false;
}

// Dipanggil sebelum order baru ditambahkan: semua No Req Klien harus unik
// di proyek ini dan belum dipakai proyek lain.
async function validasiNoReqSebelumTambahOrder() {
  if (!cekDuplikatNoReqManual()) return false;
  return cekNoReqProyekLainManual([
    ...document.querySelectorAll("#productEditContainer .inline-order-row .inlineNoReqKlien")
  ]);
}

// Order baru hanya ditambahkan setelah No Req Klien yang ada lolos pengecekan duplikat.
// Mengembalikan baris order baru, atau null bila dibatalkan.
async function tambahOrderInlineTerverifikasi(tombol) {
  if (tombol.disabled) return null;
  tombol.disabled = true;
  let lolos = false;
  try {
    lolos = await validasiNoReqSebelumTambahOrder();
  } finally {
    tombol.disabled = false;
  }
  if (!lolos || !modeEditProduk) return null;

  const product = tombol.closest(".inline-product-card");
  const list = product?.querySelector(".inline-order-list");
  if (!list) return null;

  list.insertAdjacentHTML("beforeend", buatOrderInline({
    id: null,
    cabang_id: null,
    quantity: 1,
    no_req_klien: null,
    tanggal_req_klien: null,
    tanggal_do: null,
    no_do: null,
    end_date: null,
    harga_per_bulan: 0,
    total_harga: 0
  }));
  initPencarianProdukLokasiInline(product);
  hitungProdukInline(product);
  return [...list.querySelectorAll(".inline-order-row")].at(-1) || null;
}

// Cek langsung begitu No Req Klien selesai diisi pada sebuah order.
let urutanCekNoReqManual = 0;
document.getElementById("productEditContainer")?.addEventListener("change", async event => {
  const input = event.target;
  if (!modeEditProduk || !input.matches?.(".inlineNoReqKlien")) return;
  const kunci = kunciNoReqKlien(input.value);
  if (!kunci) return;
  if (!cekDuplikatNoReqManual(kunci)) return;

  const urutan = ++urutanCekNoReqManual;
  await cekNoReqProyekLainManual([input], () =>
    urutan === urutanCekNoReqManual && input.isConnected && kunciNoReqKlien(input.value) === kunci
  );
});

// =====================================================
// MODAL PERINGATAN NO REQ KLIEN (WAJIB / TIDAK BOLEH SAMA)
// =====================================================

let inputNoReqKosongPertama = null;

function teksPilihan(select, cadangan) {
  return select?.value ? select.selectedOptions[0]?.textContent.trim() || cadangan : cadangan;
}

function labelBarisOrder(row) {
  const product = row.closest(".inline-product-card");
  const cards = [...document.querySelectorAll("#productEditContainer .inline-product-card")];
  const namaProduk = teksPilihan(product?.querySelector(".inlineProdukSelect"), "Produk belum dipilih");
  const indexOrder = [...(product?.querySelectorAll(".inline-order-row") || [])].indexOf(row);
  const lokasi = teksPilihan(row.querySelector(".inlineCabang"), "lokasi belum dipilih");
  return `Produk ${cards.indexOf(product) + 1} (${namaProduk}) · Order ${indexOrder + 1} · ${lokasi}`;
}

function tampilkanModalNoReq({ judul, teks, daftar, input, tombol }) {
  inputNoReqKosongPertama = input;
  const modal = document.getElementById("modalNoReqWajib");
  if (!modal) {
    alert(`${teks}\n\n${daftar.join("\n")}`);
    input?.focus();
    return;
  }
  setText("modalNoReqWajibTitle", judul);
  setText("modalNoReqWajibText", teks);
  setText("btnIsiNoReqWajib", tombol);
  document.getElementById("modalNoReqWajibList")?.replaceChildren(...daftar.map(label => {
    const item = document.createElement("li");
    item.textContent = label;
    return item;
  }));
  bukaModal("modalNoReqWajib");
  document.getElementById("btnIsiNoReqWajib")?.focus();
}

function tampilkanModalNoReqWajib() {
  const kosong = [...document.querySelectorAll("#productEditContainer .inline-order-row")]
    .filter(row => !row.querySelector(".inlineNoReqKlien")?.value.trim());
  if (kosong.length === 0) return;

  tampilkanModalNoReq({
    judul: "No Req Klien wajib diisi",
    teks: `No Req Klien wajib diisi pada semua order. ${kosong.length} order masih kosong:`,
    daftar: kosong.map(labelBarisOrder),
    input: kosong[0].querySelector(".inlineNoReqKlien"),
    tombol: "Isi Sekarang"
  });
}

// Tanda duplikat hilang begitu nomor diubah.
document.getElementById("productEditContainer")?.addEventListener("input", event => {
  if (event.target.matches(".inlineNoReqKlien.is-duplikat")) {
    event.target.classList.remove("is-duplikat");
    event.target.removeAttribute("aria-invalid");
  }
});

document.getElementById("btnIsiNoReqWajib")?.addEventListener("click", () => {
  tutupModal("modalNoReqWajib");
  // Pastikan baris tidak tersembunyi oleh pencarian atau panel yang tertutup.
  resetPencarianOrder(inputNoReqKosongPertama?.closest(".inline-product-card"));
  inputNoReqKosongPertama?.scrollIntoView({ block: "center", behavior: "smooth" });
  inputNoReqKosongPertama?.focus({ preventScroll: true });
});

document.addEventListener("keydown", event => {
  const modal = document.getElementById("modalNoReqWajib");
  if (event.key === "Escape" && modal?.classList.contains("show")) tutupModal("modalNoReqWajib");
});

function buildProdukOrderPayload() {

  return [
    ...document
      .querySelectorAll(
        "#productEditContainer .inline-product-card"
      )
  ]
    .map(
      product => {

        const produkId =
          Number(
            product
              .querySelector(
                ".inlineProdukSelect"
              )
              ?.value
          ) ||
          null;

        const durasi =
          angka(
            product
              .querySelector(
                ".inlineDurasi"
              )
              ?.value
          );

        const orders = [...product.querySelectorAll(".inline-order-row")].map(bacaOrderInline);

        return {

          id:
            Number(
              product.dataset
                .productId
            ) ||
            null,

          produk_id:
            produkId,

          durasi_bulan:
            durasi,

          orders

        };

      }
    );

}


// =====================================================
// SIMPAN PRODUK & ORDER
// =====================================================

document
  .getElementById(
    "btnSimpanProdukOrder"
  )
  ?.addEventListener(
    "click",
    async () => {

      if (!modeEditProduk) return;

      // No Req Klien wajib diisi, lalu wajib unik di semua produk & order.
      const noReqKosong = [
        ...document.querySelectorAll("#productEditContainer .inline-order-row .inlineNoReqKlien")
      ].find(input => !input.value.trim());
      if (noReqKosong) {
        tampilkanModalNoReqWajib();
        return;
      }

      if (!cekDuplikatNoReqManual()) return;

      const produk =
        buildProdukOrderPayload();


      // =================================================
      // VALIDASI
      // =================================================

      if (
        produk.length === 0
      ) {

        alert(
          "Minimal harus ada 1 produk."
        );

        return;

      }

      for (
        const item
        of produk
      ) {

        if (!item.produk_id) {

          alert(
            "Semua produk harus dipilih."
          );

          return;

        }

        if (
          item.durasi_bulan <= 0
        ) {

          alert(
            "Durasi harus lebih dari 0 bulan."
          );

          return;

        }

        if (
          item.orders.length === 0
        ) {

          alert(
            "Setiap produk minimal memiliki 1 order."
          );

          return;

        }

        for (
          const order
          of item.orders
        ) {

          if (!order.cabang_id) {

            alert(
              "Semua lokasi order harus dipilih."
            );

            return;

          }

          if (
            order.quantity <= 0
          ) {

            alert(
              "Quantity harus lebih dari 0."
            );

            return;

          }

        }

      }


      // =================================================
      // SAVE
      // =================================================

      const button =
        document.getElementById(
          "btnSimpanProdukOrder"
        );

      const textAwal =
        button?.textContent ||
        "Simpan Perubahan";

      try {

        if (button) {

          button.disabled =
            true;

          button.textContent =
            "Menyimpan...";

        }

        const result =
          await fetchJSON(
            `/api/proyek-sewa/${encodeURIComponent(
              proyekSewaId
            )}/produk`,
            {
              method:
                "PUT",

              headers: {
                "Content-Type":
                  "application/json"
              },

              body:
                JSON.stringify({
                  produk
                })
            }
          );

        console.log(
          "UPDATE PRODUK:",
          result
        );

        alert(
          "Produk & Order berhasil disimpan."
        );


        // =============================================
        // KEMBALI MODE VIEW
        // =============================================

        modeEditProduk =
          false;

        const btnTambah =
          document.getElementById(
            "btnTambahProduk"
          );

        const summary =
          document.getElementById(
            "produkEditSummary"
          );

        const actions =
          document.getElementById(
            "produkEditActions"
          );

        if (btnTambah) {

          btnTambah.style.display =
            "";

        }

        if (summary) {

          summary.style.display =
            "none";

        }

        if (actions) {

          actions.style.display =
            "none";

        }

        await loadDetail();

      } catch (error) {

        console.error(
          "ERROR SAVE PRODUK ORDER:",
          error
        );

        alert(
          error.message
        );

      } finally {

        if (button) {

          button.disabled =
            false;

          button.textContent =
            textAwal;

        }

      }

    }
  );

// =====================================================
// RENDER PEMBAYARAN
// =====================================================

// =====================================================
// DAFTAR ORDER DARI PRODUK & ORDER
// =====================================================

function daftarOrderPembayaran() {
  return (detailProyekSewa?.produk || []).flatMap(
    produk =>
      (produk.orders || []).map(
        order => ({
          ...order,
          produk
        })
      )
  );
}


// =====================================================
// FORMAT NOMINAL PEMBAYARAN
// =====================================================

function rupiahPembayaranSewa(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function totalTerminPembayaran(daftar = []) {
  return daftar.reduce(
    (total, item) =>
      total + Number(item.nominal || 0),
    0
  );
}

function totalLunasPembayaran(daftar = []) {
  return totalTerminPembayaran(
    daftar.filter(
      item =>
        normalisasiStatusPembayaranSewa(
          item.status_pembayaran
        ) === "Sudah Dibayar"
    )
  );
}

function tombolGrupPembayaran(produkId, orderId = "", jumlahTermin = 0) {
  const data = `data-produk-id="${escapeHtml(String(produkId))}" data-order-id="${escapeHtml(String(orderId))}"`;
  const adaTermin = jumlahTermin > 0;
  return `
    <div class="payment-group-actions">
      <button
        type="button"
        class="btn btn-secondary payment-group-generate"
        ${data}
        ${adaTermin ? 'disabled title="Hapus seluruh termin order ini terlebih dahulu untuk generate ulang."' : ""}
      >
        Generate Termin
      </button>
      ${adaTermin ? `
      <button type="button" class="btn btn-secondary payment-group-delete" ${data}>
        Hapus Semua Termin
      </button>` : ""}
      <button
        type="button"
        class="btn btn-secondary payment-group-edit"
        ${data}
      >
        Edit
      </button>
    </div>
  `;
}

function ringkasanGrupPembayaran(daftar) {
  return `
    <div class="payment-group-summary">
      <span>
        Total Termin:
        <strong>
          ${rupiahPembayaranSewa(
            totalTerminPembayaran(daftar)
          )}
        </strong>
      </span>

      <span>
        Sudah Dibayar:
        <strong>
          ${rupiahPembayaranSewa(
            totalLunasPembayaran(daftar)
          )}
        </strong>
      </span>
    </div>
  `;
}

// =====================================================
// RENDER RIWAYAT PEMBAYARAN PER ORDER
// =====================================================

function renderPembayaran(
  pembayaran = [],
  totalProyek = 0
) {
  const tbody =
    document.getElementById("paymentBody");

  if (!tbody) return;

  const orders = daftarOrderPembayaran();

  const table = tbody.closest("table");

  const thead =
    table.tHead || table.createTHead();

  thead.innerHTML = `
  <tr>
    <th class="payment-check-cell">
      <input type="checkbox" class="payment-check-all" aria-label="Pilih semua termin">
    </th>
    <th>No</th>
    <th>Termin</th>
    <th>Bulan Dibayar</th>
    <th>Total Dibayar</th>
    <th>Tanggal Tagihan</th>
    <th>Tanggal Dibayar</th>
    <th>Status</th>
    <th>Syarat Pembayaran</th>
  </tr>
`;

table.classList.add("payment-group-table");

const grupProduk = new Map();

// Semua order ditampilkan (termasuk yang belum punya termin)
// agar tombol Generate Termin tersedia per order.
for (const order of orders) {
  const produkKey = String(order.produk.id);
  if (!grupProduk.has(produkKey)) {
    grupProduk.set(produkKey, {
      nama: order.produk.item_produk || "Produk",
      lokasi: new Map()
    });
  }
  grupProduk.get(produkKey).lokasi.set(String(order.id), {
    order,
    pembayaran: []
  });
}

for (const item of pembayaran) {
  const order = orders.find(
    row =>
      String(row.id) ===
      String(item.proyek_sewa_order_id)
  );

  const produkKey = order
    ? String(order.produk.id)
    : "data-lama";

  if (!grupProduk.has(produkKey)) {
    grupProduk.set(produkKey, {
      nama:
        order?.produk.item_produk ||
        "Data lama — belum dikaitkan",
      lokasi: new Map()
    });
  }

  const grup = grupProduk.get(produkKey);

  const orderKey = order
    ? String(order.id)
    : "tanpa-order";

  if (!grup.lokasi.has(orderKey)) {
    grup.lokasi.set(orderKey, {
      order,
      pembayaran: []
    });
  }

  grup.lokasi
    .get(orderKey)
    .pembayaran.push(item);
}

let nomor = 0;
let html = "";

for (const [produkKey, grup] of grupProduk.entries()) {
 html += `
  <tr class="payment-product-group">
    <th colspan="9">
      ${escapeHtml(grup.nama)}
    </th>
  </tr>
`;

  for (const lokasi of grup.lokasi.values()) {
    const order = lokasi.order;

    html += `
      <tr class="payment-location-group">
        <th colspan="9">
          <div class="payment-group-heading">
            <span class="payment-group-title">
              ${order || lokasi.pembayaran.length ? `<input type="checkbox" class="payment-check-group"
                data-group-key="${escapeHtml(order ? String(order.id) : "tanpa-order")}"
                ${order ? `data-order-id="${escapeHtml(String(order.id))}"` : ""}
                aria-label="Pilih semua termin ${escapeHtml(order ? `${order.nama_cabang || "-"} No Req Klien ${String(order.no_req_klien || "").trim() || "—"}` : "tanpa order")}">` : ""}
              <span>
              ${escapeHtml(
                order
                  ? order.nama_cabang || "-"
                  : "Lokasi belum dikaitkan"
              )}

              ${
                order
                  ? `<span class="payment-order-note">
                       No Req Klien: ${escapeHtml(String(order.no_req_klien || "").trim() || "—")}
                     </span>`
                  : ""
              }
              </span>
            </span>

            ${
              order
                ? tombolGrupPembayaran(
                    produkKey,
                    order.id,
                    lokasi.pembayaran.length
                  )
                : ""
            }
          </div>

          ${ringkasanGrupPembayaran(
            lokasi.pembayaran
          )}
        </th>
      </tr>
    `;

    if (!lokasi.pembayaran.length) {
      html += `
        <tr class="payment-empty-row">
          <td colspan="9">Belum ada termin. Klik Generate Termin untuk membuat termin dari order ini.</td>
        </tr>
      `;
    }

    // Lanjutkan kode const daftar dan render termin
    // yang sudah ada di bawah bagian ini.

    const daftar = [...lokasi.pembayaran].sort(
      (a, b) =>
        String(a.deskripsi || "").localeCompare(
          String(b.deskripsi || ""),
          "id",
          { numeric: true }
        )
    );

    for (const item of daftar) {
      nomor += 1;

      const status =
        normalisasiStatusPembayaranSewa(
          item.status_pembayaran
        );

      const statusClass =
        status === "Sudah Dibayar"
          ? "payment-status-paid"
          : status === "Proses"
            ? "payment-status-process"
            : "payment-status-unpaid";

      html += `
        <tr class="payment-term-row" data-payment-id="${escapeHtml(String(item.id))}">
          <td class="payment-check-cell">
            <input type="checkbox" class="payment-check"
              value="${escapeHtml(String(item.id))}"
              data-group-key="${escapeHtml(order ? String(order.id) : "tanpa-order")}"
              aria-label="Pilih ${escapeHtml(item.deskripsi || "termin")}${order ? ` ${escapeHtml(order.nama_cabang || "")}` : ""}">
          </td>
          <td>${nomor}</td>

          <td class="payment-term-name">
            ${escapeHtml(item.deskripsi || "-")}
          </td>

          <td>
            ${
              item.bulan_dibayar == null
                ? "-"
                : Number(item.bulan_dibayar)
                    .toLocaleString("id-ID")
            }
          </td>

          <td class="currency">
            ${rupiahPembayaranSewa(item.nominal)}
          </td>

          <td>
            ${
              item.tanggal_tagihan
                ? formatTanggal(item.tanggal_tagihan)
                : "-"
            }
          </td>

          <td>
            ${
              item.tanggal_bayar
                ? formatTanggal(item.tanggal_bayar)
                : "-"
            }
          </td>

          <td>
            <span class="payment-status ${statusClass}">
              ${escapeHtml(status)}
            </span>
          </td>
          <td>${escapeHtml(item.syarat_pembayaran || "—")}</td>
        </tr>
        
        
      `;
    }
  }
}

tbody.innerHTML = html || `
  <tr>
    <td colspan="9" class="message">
      Belum ada pembayaran.
    </td>
  </tr>
`;

  // Pilihan checklist dibersihkan setiap render ulang.
  perbaruiPilihanPembayaran();

  const totalDibayar = pembayaran
    .filter(
      item =>
        normalisasiStatusPembayaranSewa(
          item.status_pembayaran
        ) === "Sudah Dibayar"
    )
    .reduce(
      (total, item) =>
        total + Number(item.nominal || 0),
      0
    );

  const sisa = Math.max(
    0,
    Number(totalProyek) - totalDibayar
  );

  setText(
    "paymentTotalProyek",
    rupiahPembayaranSewa(totalProyek)
  );

  setText(
    "paymentTotalDibayar",
    rupiahPembayaranSewa(totalDibayar)
  );

  setText(
    "paymentSisa",
    rupiahPembayaranSewa(sisa)
  );
}

// =====================================================
// EDIT INFORMASI
// =====================================================

document
  .getElementById(
    "btnEditInformasi"
  )
  ?.addEventListener(
    "click",
    async () => {

      try {

        if (
          masterKlien.length === 0 ||
          masterProyek.length === 0
        ) {

          await loadMasterEdit();

        }

        const proyek =
          detailProyekSewa
            ?.proyek ||
          {};


        // =============================================
        // KLIEN
        // =============================================

        const klienSelect =
          document.getElementById(
            "editKlienId"
          );

        if (klienSelect) {

          klienSelect.innerHTML = `
            <option value="">
              Pilih Klien
            </option>

            ${masterKlien
              .map(
                item => `
                  <option
                    value="${item.id}"
                    ${
                      String(item.id) ===
                      String(
                        proyek.klien_id
                      )
                        ? "selected"
                        : ""
                    }
                  >
                    ${escapeHtml(
                      item.perusahaan_klien ||
                      item.nama_klien ||
                      "-"
                    )}
                  </option>
                `
              )
              .join("")}
          `;

        }


        // =============================================
        // PROYEK EXISTING
        // =============================================

        const proyekSelect =
          document.getElementById(
            "editProyekId"
          );

        if (proyekSelect) {

          proyekSelect.innerHTML = `
            <option value="">
              Tidak menggunakan proyek existing
            </option>

            ${masterProyek
              .map(
                item => `
                  <option
                    value="${item.id}"
                    ${
                      String(item.id) ===
                      String(
                        proyek.proyek_id
                      )
                        ? "selected"
                        : ""
                    }
                  >
                    ${escapeHtml(
                      item.nama_proyek ||
                      "-"
                    )}
                  </option>
                `
              )
              .join("")}
          `;

        }


        // =============================================
        // NOMOR PR
        // =============================================

        const nomorPrInput =
          document.getElementById(
            "editNomorPr"
          );

        if (nomorPrInput) {

          nomorPrInput.value =
            proyek.nomor_pr ||
            "";

        }


        // =============================================
        // TANGGAL PR
        // =============================================

        const tanggalPrInput =
          document.getElementById(
            "editTanggalPr"
          );

        if (tanggalPrInput) {

          tanggalPrInput.value =
            tanggalInput(
              proyek.tanggal_pr
            );

        }


        // =============================================
        // RUJUKAN READONLY
        // =============================================

        const rujukanInput =
          document.getElementById(
            "editNomorRujukan"
          );

        if (rujukanInput) {

          rujukanInput.value =
            proyek.nomor_rujukan ||
            "";

          rujukanInput.readOnly =
            true;

        }


        bukaModal(
          "modalEditInformasi"
        );

      } catch (error) {

        console.error(
          "ERROR OPEN INFORMASI:",
          error
        );

        alert(
          error.message
        );

      }

    }
  );


// =====================================================
// SIMPAN INFORMASI
// =====================================================

document
  .getElementById(
    "formEditInformasi"
  )
  ?.addEventListener(
    "submit",
    async event => {

      event.preventDefault();


      const nomorPr =
        document
          .getElementById(
            "editNomorPr"
          )
          ?.value
          ?.trim() ||
        "";


      const tanggalPr =
        document
          .getElementById(
            "editTanggalPr"
          )
          ?.value ||
        null;


      const proyekId =
        Number(
          document
            .getElementById(
              "editProyekId"
            )
            ?.value
        ) ||
        null;


      const klienId =
        Number(
          document
            .getElementById(
              "editKlienId"
            )
            ?.value
        ) ||
        null;


      if (!nomorPr) {

        alert(
          "Nomor PR wajib diisi."
        );

        return;

      }


      if (!klienId) {

        alert(
          "Klien wajib dipilih."
        );

        return;

      }


      const button =
        document.getElementById(
          "btnSimpanInformasi"
        );

      const textAwal =
        button?.textContent ||
        "Simpan Perubahan";


      try {

        if (button) {

          button.disabled =
            true;

          button.textContent =
            "Menyimpan...";

        }


        await fetchJSON(
          `/api/proyek-sewa/${encodeURIComponent(
            proyekSewaId
          )}/informasi`,
          {
            method:
              "PUT",

            headers: {
              "Content-Type":
                "application/json"
            },

            body:
              JSON.stringify({

                nomor_pr:
                  nomorPr,

                tanggal_pr:
                  tanggalPr,

                proyek_id:
                  proyekId,

                klien_id:
                  klienId

              })
          }
        );


        tutupModal(
          "modalEditInformasi"
        );


        alert(
          "Informasi proyek sewa berhasil diperbarui."
        );


        await loadDetail();


      } catch (error) {

        console.error(
          "ERROR SAVE INFORMASI:",
          error
        );

        alert(
          error.message
        );


      } finally {

        if (button) {

          button.disabled =
            false;

          button.textContent =
            textAwal;

        }

      }

    }
  );


// =====================================================
// NORMALISASI STATUS PEMBAYARAN
// =====================================================

function normalisasiStatusPembayaranSewa(
  value
) {
  const status =
    String(value || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();

  if (
    status === "sudah dibayar" ||
    status === "dibayar" ||
    status === "lunas" ||
    status === "paid"
  ) {
    return "Sudah Dibayar";
  }

  if (
    status === "proses" ||
    status === "diproses" ||
    status === "processing"
  ) {
    return "Proses";
  }

  return "Belum Dibayar";
}


// =====================================================
// RENDER EDIT PEMBAYARAN
// =====================================================
// =====================================================
// OPSI LOKASI BERDASARKAN PRODUK KONTRAK
// Value lokasi menggunakan ID order.
// =====================================================

function opsiLokasiPembayaran(
  produkId,
  orderId = ""
) {
  const opsi = daftarOrderPembayaran()
    .filter(
      order =>
        String(order.produk.id) ===
        String(produkId)
    )
    .map(order => {
      const selected =
        String(order.id) === String(orderId)
          ? "selected"
          : "";

      const label =
        `${order.nama_cabang || "-"} · No Req Klien ${String(order.no_req_klien || "").trim() || "—"}` +
        (order.no_do
          ? ` · DO ${order.no_do}`
          : "");

      return `
        <option
          value="${order.id}"
          ${selected}
        >
          ${escapeHtml(label)}
        </option>
      `;
    })
    .join("");

  return `
    <option value="">
      Pilih lokasi / order
    </option>
    ${opsi}
  `;
}


// =====================================================
// HTML FORM PEMBAYARAN
// =====================================================

function buatEditPembayaranHtml(item = {}) {
  const order = daftarOrderPembayaran().find(
    row =>
      String(row.id) ===
      String(item.proyek_sewa_order_id)
  );

  const dataLama = Boolean(
    item.id && !item.proyek_sewa_order_id
  );

  const orderTersimpan = Boolean(
    item.proyek_sewa_order_id
  );

  const status =
    normalisasiStatusPembayaranSewa(
      item.status_pembayaran
    );

  const field = (label, input) => `
    <div class="modal-form-group">
      <label>${label}</label>
      ${input}
    </div>
  `;

  const opsiProduk = (
    detailProyekSewa?.produk || []
  )
    .map(produk => {
      const selected =
        String(produk.id) ===
        String(order?.produk.id)
          ? "selected"
          : "";

      return `
        <option
          value="${produk.id}"
          ${selected}
        >
          ${escapeHtml(
            `${produk.item_produk} · ${produk.durasi_bulan} bulan · #${produk.id}`
          )}
        </option>
      `;
    })
    .join("");

  return `
    <div
      class="edit-payment-row"
      data-payment-id="${item.id || ""}"
      data-legacy="${dataLama ? "1" : "0"}"
    >

      ${field(
        "Produk",
        `
        <select
          class="modal-form-control editPaymentProduk"
          ${orderTersimpan ? "disabled" : ""}
          ${dataLama ? "" : "required"}
        >
          <option value="">
            ${
              dataLama
                ? "Data lama — belum dikaitkan"
                : "Pilih produk"
            }
          </option>

          ${opsiProduk}
        </select>
        `
      )}

      ${field(
        "Lokasi",
        `
        <select
          class="modal-form-control editPaymentOrder"
          ${orderTersimpan ? "disabled" : ""}
          ${dataLama ? "" : "required"}
        >
          ${opsiLokasiPembayaran(
            order?.produk.id,
            order?.id
          )}
        </select>
        `
      )}

      ${field(
        "Termin",
        `
        <input
          type="text"
          class="modal-form-control editPaymentTermin"
          value="${escapeHtml(
            item.deskripsi || "Termin 1"
          )}"
          placeholder="Termin 1"
          required
        >
        `
      )}

      ${field(
        "Total Harga",
        `
        <input
          type="text"
          class="modal-form-control editPaymentTotalHarga"
          readonly
        >
        `
      )}

     ${field(
  "Bulan Dibayar",
  `
  <input
    type="number"
    step="any"
    min="0"
    class="modal-form-control editPaymentBulan"
    value="${escapeHtml(
      item.bulan_dibayar == null ||
      item.bulan_dibayar === ""
        ? ""
        : String(Number(item.bulan_dibayar))
    )}"
    ${dataLama ? "disabled" : "required"}
  >
  `
)}

      ${field(
        "Total Dibayar",
        `
        <input
          type="text"
          class="modal-form-control editPaymentNominal"
          readonly
        >
        `
      )}

      ${field(
        "Tanggal Tagihan",
        `
        <input
          type="date"
          class="modal-form-control editPaymentTanggalTagihan"
          value="${tanggalInput(
            item.tanggal_tagihan
          )}"
        >
        `
      )}

      ${field(
        "Tanggal Dibayar",
        `
        <input
          type="date"
          class="modal-form-control editPaymentTanggal"
          value="${tanggalInput(
            item.tanggal_bayar
          )}"
        >
        `
      )}

      ${field(
        "Status",
        `
        <select
          class="modal-form-control editPaymentStatus"
          required
        >
          ${[
            "Belum Dibayar",
            "Proses",
            "Sudah Dibayar"
          ]
            .map(value => `
              <option
                value="${value}"
                ${
                  value === status
                    ? "selected"
                    : ""
                }
              >
                ${value}
              </option>
            `)
            .join("")}
        </select>
        `
      )}

      <div>
        <button
          type="button"
          class="btn btn-danger btnHapusPayment"
        >
          Hapus
        </button>
      </div>

    </div>
  `;
}


// =====================================================
// HITUNG NOMINAL PER BARIS
// Quantity × harga per item per bulan × bulan dibayar
// =====================================================

function hitungBarisPembayaran(
  row,
  gantiOrder = false
) {
  const orderSelect =
    row.querySelector(".editPaymentOrder");

  const bulanInput =
    row.querySelector(".editPaymentBulan");

  const totalHargaInput =
    row.querySelector(".editPaymentTotalHarga");

  const nominalInput =
    row.querySelector(".editPaymentNominal");

  const order = daftarOrderPembayaran().find(
    item =>
      String(item.id) === orderSelect.value
  );

  const pembayaranLama = (
    detailProyekSewa?.pembayaran || []
  ).find(
    item =>
      String(item.id) === row.dataset.paymentId
  );

  bulanInput.disabled = !order;

  bulanInput.required =
    Boolean(order) ||
    row.dataset.legacy !== "1";

  if (order) {
    const durasi =
      Number(order.produk.durasi_bulan);

    bulanInput.max = String(durasi);

    if (
      gantiOrder ||
      bulanInput.value === ""
    ) {
      const jumlahTermin =
        durasi >= 3 ? 3 : 1;

      bulanInput.value = String(
        Math.ceil(durasi / jumlahTermin)
      );
    }

  } else {
    bulanInput.value = "";
  }

  totalHargaInput.value = order
    ? rupiahPembayaranSewa(
        order.total_harga
      )
    : "-";

  const hasilHitung = order
    ? Math.round(
        Number(order.quantity) *
        Number(order.produk.harga_per_item) *
        Number(bulanInput.value || 0) *
        100
      ) / 100
    : 0;

  // Pertahankan selisih pembulatan termin otomatis
  // selama order dan bulan tidak berubah.
  const tidakBerubah =
    pembayaranLama &&
    String(
      pembayaranLama.proyek_sewa_order_id
    ) === orderSelect.value &&
    Number(
      pembayaranLama.bulan_dibayar
    ) === Number(bulanInput.value) &&
    Math.abs(
      Number(pembayaranLama.nominal) -
      hasilHitung
    ) <= 0.010001;

  const nominal = !order
    ? Number(pembayaranLama?.nominal || 0)
    : tidakBerubah
      ? Number(pembayaranLama.nominal)
      : hasilHitung;

  nominalInput.value =
    rupiahPembayaranSewa(
      Math.round(nominal * 100) / 100
    );
}


// =====================================================
// RENDER MODAL EDIT PEMBAYARAN
// =====================================================

let pembayaranDalamModal = [];
let konteksPembayaranModal = {
  produkId: "",
  orderId: ""
};

function renderEditPembayaran(
  produkId = "",
  orderId = ""
) {
  const container = document.getElementById(
    "editPaymentContainer"
  );

  if (!container) return;

  konteksPembayaranModal = {
    produkId: String(produkId),
    orderId: String(orderId)
  };

  const orderGrup = new Set(
    daftarOrderPembayaran()
      .filter(order =>
        (!produkId ||
          String(order.produk.id) === String(produkId)) &&
        (!orderId ||
          String(order.id) === String(orderId))
      )
      .map(order => String(order.id))
  );

  pembayaranDalamModal = (
    detailProyekSewa?.pembayaran || []
  ).filter(item =>
    !produkId && !orderId
      ? true
      : orderGrup.has(
          String(item.proyek_sewa_order_id)
        )
  );

  container.innerHTML = pembayaranDalamModal
    .map(buatEditPembayaranHtml)
    .join("");

  container
    .querySelectorAll(".edit-payment-row")
    .forEach(row => hitungBarisPembayaran(row));
}

function tambahBarisPembayaranModal() {
  const container = document.getElementById(
    "editPaymentContainer"
  );

  if (!container) return;

  const { produkId, orderId } =
    konteksPembayaranModal;

  container.insertAdjacentHTML(
    "beforeend",
    buatEditPembayaranHtml()
  );

  const row = container.lastElementChild;

  if (produkId) {
    row.querySelector(
      ".editPaymentProduk"
    ).value = produkId;

    row.querySelector(
      ".editPaymentOrder"
    ).innerHTML = opsiLokasiPembayaran(
      produkId,
      orderId
    );
  }

  if (orderId) {
    row.querySelector(
      ".editPaymentOrder"
    ).value = orderId;
  }

  hitungBarisPembayaran(row);
}

document
  .getElementById("paymentBody")
  ?.addEventListener("click", event => {
    const button = event.target.closest(
      ".payment-group-edit, .payment-group-add"
    );

    if (!button) return;

    renderEditPembayaran(
      button.dataset.produkId,
      button.dataset.orderId
    );

    if (
      button.classList.contains(
        "payment-group-add"
      )
    ) {
      tambahBarisPembayaranModal();
    }

    bukaModal("modalEditPembayaran");
  });

document
  .getElementById("btnModalTambahPembayaran")
  ?.addEventListener(
    "click",
    tambahBarisPembayaranModal
  );

// =====================================================
// HAPUS BARIS DARI FORM
// Penghapusan database dilakukan saat Simpan.
// =====================================================

document
  .getElementById("editPaymentContainer")
  ?.addEventListener("click", event => {
    const button = event.target.closest(
      ".btnHapusPayment"
    );

    if (!button) return;

    button
      .closest(".edit-payment-row")
      ?.remove();
  });


// =====================================================
// PILIH PRODUK / LOKASI
// =====================================================

document
  .getElementById("editPaymentContainer")
  ?.addEventListener("change", event => {
    const row = event.target.closest(
      ".edit-payment-row"
    );

    if (!row) return;

    if (
      event.target.matches(
        ".editPaymentProduk"
      )
    ) {
      const orderSelect =
        row.querySelector(
          ".editPaymentOrder"
        );

      orderSelect.innerHTML =
        opsiLokasiPembayaran(
          event.target.value
        );

      orderSelect.required =
        Boolean(event.target.value) ||
        row.dataset.legacy !== "1";

      hitungBarisPembayaran(
        row,
        true
      );

    } else if (
      event.target.matches(
        ".editPaymentOrder"
      )
    ) {
      hitungBarisPembayaran(
        row,
        true
      );
    }
  });


// =====================================================
// PERUBAHAN BULAN DIBAYAR
// =====================================================

document
  .getElementById("editPaymentContainer")
  ?.addEventListener("input", event => {
    if (
      !event.target.matches(
        ".editPaymentBulan"
      )
    ) {
      return;
    }

    const row = event.target.closest(
      ".edit-payment-row"
    );

    if (row) {
      hitungBarisPembayaran(row);
    }
  });


// =====================================================
// PAYLOAD PEMBAYARAN
// Nominal dihitung ulang oleh server.
// =====================================================

function buildPembayaranPayload() {
  const rows = [
    ...document.querySelectorAll(
      "#editPaymentContainer .edit-payment-row"
    )
  ];

  return rows.map(row => {
    const value = selector =>
      row.querySelector(selector).value;

    return {
      id:
        Number(
          row.dataset.paymentId
        ) || null,

      proyek_sewa_order_id:
        Number(
          value(".editPaymentOrder")
        ) || null,

      deskripsi:
        value(
          ".editPaymentTermin"
        ).trim(),

      bulan_dibayar:
        value(
          ".editPaymentBulan"
        ) || null,

      status_pembayaran:
        value(
          ".editPaymentStatus"
        ),

      tanggal_tagihan:
        row.querySelector(
          ".editPaymentTanggalTagihan"
        )?.value || null,

      tanggal_bayar:
        value(
          ".editPaymentTanggal"
        ) || null
    };
  });
}


// =====================================================
// SIMPAN PEMBAYARAN
// Tanggal dibayar opsional untuk semua status.
// =====================================================

document
  .getElementById("formEditPembayaran")
  ?.addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      if (
        !event.currentTarget.reportValidity()
      ) {
        return;
      }

      const pembayaran =
        buildPembayaranPayload();

      const idDisimpan = new Set(
        pembayaran
          .filter(item => item.id)
          .map(item => String(item.id))
      );

    const hapus_ids = pembayaranDalamModal
      .filter(
        item =>
          !idDisimpan.has(String(item.id))
      )
      .map(item => item.id);

      const button =
        document.getElementById(
          "btnSimpanPembayaran"
        );

      const textAwal =
        button?.textContent ||
        "Simpan Pembayaran";

      try {
        if (button) {
          button.disabled = true;
          button.textContent =
            "Menyimpan...";
        }

       const hasilSimpan = await fetchJSON(
  `/api/proyek-sewa/${encodeURIComponent(
    proyekSewaId
  )}/pembayaran`,
  {
    method: "PUT",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify({
      pembayaran,
      hapus_ids
    })
  }
);

// Periksa hasil yang dikembalikan API setelah simpan.
console.table(
  (hasilSimpan.pembayaran || []).map(item => ({
    id: item.id,
    termin: item.deskripsi,
    bulan_dibayar: item.bulan_dibayar,
    nominal: item.nominal
  }))
);

tutupModal("modalEditPembayaran");

await loadDetail();

alert("Pembayaran berhasil disimpan.");

} catch (error) {
  console.error(
    "ERROR SAVE PEMBAYARAN:",
    error
  );

  alert(error.message);

      } finally {
        if (button) {
          button.disabled = false;
          button.textContent =
            textAwal;
        }
      }
    }
  );


function buatSummaryProyek(
  produkSummary
) {

  const produk =
    Array.isArray(
      produkSummary
    )
      ? produkSummary
      : [];


  if (
    produk.length === 0
  ) {

    return `
      <div class="project-summary">
        -
      </div>
    `;

  }


  let totalSemuaUnit = 0;


  const html =
    produk
      .map(
        item => {

          const orders =
            Array.isArray(
              item.orders
            )
              ? item.orders
              : [];


          const totalProduk =
            orders.reduce(
              (
                total,
                order
              ) => {

                return (
                  total +
                  Number(
                    order.quantity ||
                    0
                  )
                );

              },
              0
            );


          totalSemuaUnit +=
            totalProduk;


          return `
            <div
              class="project-summary-product"
            >
              ${escapeHtml(
                item.item_produk ||
                "-"
              )}
            </div>


            ${orders
              .map(
                order => `
                  <div
                    class="project-summary-order"
                  >
                    ${escapeHtml(
                      order.nama_cabang ||
                      "-"
                    )}

                    ${Number(
                      order.quantity ||
                      0
                    )}

                    Unit
                  </div>
                `
              )
              .join("")}
          `;

        }
      )
      .join("");


  return `
    <div class="project-summary">

      ${html}

      <div
        class="project-summary-total"
      >
        Total ${totalSemuaUnit} Unit
      </div>

    </div>
  `;

}

// =====================================================
// INFORMASI PARTNER SEWA
// =====================================================

function renderInformasiPartnerSewa(
  partner = {}
) {
  setText(
    "detailPartnerSewa",
    partner.nama_partner ||
    "Belum memilih partner"
  );

  setText(
    "detailNilaiPartnerSewa",
    rupiah(
      partner.nilai_final_partner ||
      0
    )
  );

  setText(
    "modalPartnerPaymentName",
    partner.nama_partner ||
    "Belum memilih partner"
  );

  const button =
    document.getElementById(
      "btnEditPembayaranPartner"
    );

  if (button) {
    button.disabled =
      !Number(
        partner.proyek_partner_id
      );
  }
}


// =====================================================
// RENDER PEMBAYARAN PARTNER
// =====================================================

function renderPembayaranPartnerSewa(
  pembayaran = [],
  partner = {}
) {
  const tbody =
    document.getElementById(
      "partnerPaymentBody"
    );

  if (!tbody) {
    return;
  }

  const data =
    Array.isArray(pembayaran)
      ? pembayaran
      : [];

  const totalPartner =
    angka(
      partner.nilai_final_partner
    );

  const totalDibayar =
    data
      .filter(
        item =>
          normalisasiStatusPembayaranSewa(
            item.status_pembayaran
          ) ===
          "Sudah Dibayar"
      )
      .reduce(
        (total, item) =>
          total +
          angka(item.nominal),
        0
      );

  if (data.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td
          colspan="6"
          class="message"
        >
          Belum ada pembayaran partner.
        </td>
      </tr>
    `;

  } else {
    tbody.innerHTML =
      data
        .map((item, index) => {
          const status =
            normalisasiStatusPembayaranSewa(
              item.status_pembayaran
            );

          const statusClass =
            status === "Sudah Dibayar"
              ? "payment-status-paid"
              : status === "Proses"
                ? "payment-status-process"
                : "payment-status-unpaid";

          return `
            <tr>
              <td>${index + 1}</td>

              <td>
                ${escapeHtml(
                  item.deskripsi || "-"
                )}
              </td>

              <td class="currency">
                ${rupiah(item.nominal)}
              </td>

              <td>
                <span
                  class="
                    payment-status
                    ${statusClass}
                  "
                >
                  ${escapeHtml(status)}
                </span>
              </td>

              <td>
                ${
                  item.tanggal_bayar
                    ? formatTanggal(
                        item.tanggal_bayar
                      )
                    : "-"
                }
              </td>

              <td>
                ${escapeHtml(
                  item.syarat_pembayaran ||
                  "-"
                )}
              </td>
            </tr>
          `;
        })
        .join("");
  }

  setText(
    "partnerPaymentTotal",
    rupiah(totalPartner)
  );

  setText(
    "partnerPaymentDibayar",
    rupiah(totalDibayar)
  );

  setText(
    "partnerPaymentSisa",
    rupiah(
      Math.max(
        0,
        totalPartner -
        totalDibayar
      )
    )
  );
}


// =====================================================
// FORM BARIS PEMBAYARAN PARTNER
// =====================================================

function buatPembayaranPartnerHtml(
  item = {}
) {
  const status =
    normalisasiStatusPembayaranSewa(
      item.status_pembayaran
    );

  return `
    <div class="edit-payment-row partner-payment-row">

      <div class="modal-form-group">
        <label>
          Deskripsi
          <span class="required">*</span>
        </label>

        <input
          type="text"
          class="
            modal-form-control
            partnerPaymentDeskripsi
          "
          value="${escapeHtml(
            item.deskripsi || ""
          )}"
          placeholder="Contoh: Pembayaran Partner Januari"
          required
        >
      </div>

      <div class="modal-form-group">
        <label>
          Nominal
          <span class="required">*</span>
        </label>

        <input
          type="number"
          min="0"
          step="1"
          class="
            modal-form-control
            partnerPaymentNominal
          "
          value="${angka(
            item.nominal
          )}"
          required
        >
      </div>

      <div class="modal-form-group">
        <label>Status Pembayaran</label>

        <select
          class="
            modal-form-control
            partnerPaymentStatus
          "
          required
        >
          <option
            value="Belum Dibayar"
            ${
              status === "Belum Dibayar"
                ? "selected"
                : ""
            }
          >
            Belum Dibayar
          </option>

          <option
            value="Proses"
            ${
              status === "Proses"
                ? "selected"
                : ""
            }
          >
            Proses
          </option>

          <option
            value="Sudah Dibayar"
            ${
              status === "Sudah Dibayar"
                ? "selected"
                : ""
            }
          >
            Sudah Dibayar
          </option>
        </select>
      </div>

      <div class="modal-form-group">
        <label>Tanggal Bayar</label>

        <input
          type="date"
          class="
            modal-form-control
            partnerPaymentTanggal
          "
          value="${tanggalInput(
            item.tanggal_bayar
          )}"
          ${
            status === "Sudah Dibayar"
              ? "required"
              : ""
          }
        >
      </div>

      <div class="modal-form-group">
        <label>Syarat Pembayaran</label>

        <textarea
          class="
            modal-form-control
            partnerPaymentSyarat
          "
          rows="2"
        >${escapeHtml(
          item.syarat_pembayaran || ""
        )}</textarea>
      </div>

      <div class="modal-form-group">
        <label>&nbsp;</label>

        <button
          type="button"
          class="
            btn
            btn-danger
            btnHapusPartnerPayment
          "
        >
          Hapus
        </button>
      </div>

    </div>
  `;
}


// =====================================================
// BUKA PEMBAYARAN PARTNER
// =====================================================

document
  .getElementById(
    "btnEditPembayaranPartner"
  )
  ?.addEventListener(
    "click",
    () => {
      const container =
        document.getElementById(
          "partnerPaymentEditContainer"
        );

      const pembayaran =
        Array.isArray(
          detailProyekSewa
            ?.pembayaran_partner
        )
          ? detailProyekSewa
              .pembayaran_partner
          : [];

      container.innerHTML =
        pembayaran.length > 0
          ? pembayaran
              .map(
                buatPembayaranPartnerHtml
              )
              .join("")
          : `
            <div class="message">
              Belum ada pembayaran partner.
            </div>
          `;

      bukaModal(
        "modalPembayaranPartner"
      );
    }
  );


// =====================================================
// TAMBAH BARIS PEMBAYARAN PARTNER
// =====================================================

document
  .getElementById(
    "btnTambahPembayaranPartner"
  )
  ?.addEventListener(
    "click",
    () => {
      const container =
        document.getElementById(
          "partnerPaymentEditContainer"
        );

      container
        ?.querySelector(".message")
        ?.remove();

      container?.insertAdjacentHTML(
        "beforeend",

        buatPembayaranPartnerHtml({
          status_pembayaran:
            "Belum Dibayar"
        })
      );
    }
  );


document
  .getElementById(
    "partnerPaymentEditContainer"
  )
  ?.addEventListener(
    "click",
    event => {
      const button =
        event.target.closest(
          ".btnHapusPartnerPayment"
        );

      if (!button) {
        return;
      }

      button
        .closest(
          ".partner-payment-row"
        )
        ?.remove();
    }
  );


document
  .getElementById(
    "partnerPaymentEditContainer"
  )
  ?.addEventListener(
    "change",
    event => {
      if (
        !event.target.classList
          .contains(
            "partnerPaymentStatus"
          )
      ) {
        return;
      }

      const row =
        event.target.closest(
          ".partner-payment-row"
        );

      const tanggal =
        row?.querySelector(
          ".partnerPaymentTanggal"
        );

      if (!tanggal) {
        return;
      }

      tanggal.required =
        event.target.value ===
        "Sudah Dibayar";

      if (
        event.target.value !==
        "Sudah Dibayar"
      ) {
        tanggal.value = "";
      }
    }
  );
// =====================================================
// MODAL TAMBAH PEMBAYARAN
// =====================================================
document
  .getElementById("btnTambahPembayaran")
  ?.addEventListener("click", () => {
    konteksPembayaranModal = {
      produkId: "",
      orderId: ""
    };

    pembayaranDalamModal = [];

    document.getElementById(
      "editPaymentContainer"
    ).innerHTML = "";

    tambahBarisPembayaranModal();
    bukaModal("modalEditPembayaran");
  });
// =====================================================
// SIMPAN PEMBAYARAN PARTNER
// =====================================================

document
  .getElementById(
    "formPembayaranPartner"
  )
  ?.addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      const rows = [
        ...document
          .querySelectorAll(
            "#partnerPaymentEditContainer .partner-payment-row"
          )
      ];

      const pembayaran =
        rows.map(row => ({
          deskripsi:
            row
              .querySelector(
                ".partnerPaymentDeskripsi"
              )
              ?.value
              ?.trim() || "",

          nominal:
            angka(
              row
                .querySelector(
                  ".partnerPaymentNominal"
                )
                ?.value
            ),

          status_pembayaran:
            row
              .querySelector(
                ".partnerPaymentStatus"
              )
              ?.value ||
            "Belum Dibayar",

          tanggal_bayar:
            row
              .querySelector(
                ".partnerPaymentTanggal"
              )
              ?.value ||
            null,

          syarat_pembayaran:
            row
              .querySelector(
                ".partnerPaymentSyarat"
              )
              ?.value
              ?.trim() ||
            null
        }));

      const button =
        document.getElementById(
          "btnSimpanPembayaranPartner"
        );

      try {
        button.disabled = true;

        button.textContent =
          "Menyimpan...";

        await fetchJSON(
          `/api/proyek-sewa/${encodeURIComponent(
            proyekSewaId
          )}/pembayaran-partner`,
          {
            method: "PUT",

            headers: {
              "Content-Type":
                "application/json"
            },

            body:
              JSON.stringify({
                pembayaran
              })
          }
        );

        tutupModal(
          "modalPembayaranPartner"
        );

        await loadDetail();

      } catch (error) {
        alert(error.message);

      } finally {
        button.disabled = false;

        button.textContent =
          "Simpan Pembayaran Partner";
      }
    }
  );

// =====================================================
// DOKUMEN PROYEK SEWA
// =====================================================

let dokumenSewaEditId = null;


// =====================================================
// FORMAT UKURAN FILE
// =====================================================

function formatUkuranFile(
  value
) {
  const ukuran =
    Number(value || 0);

  if (
    !Number.isFinite(ukuran) ||
    ukuran <= 0
  ) {
    return "";
  }

  if (ukuran < 1024) {
    return `${ukuran} B`;
  }

  if (
    ukuran <
    1024 * 1024
  ) {
    return `${
      (
        ukuran / 1024
      ).toFixed(1)
    } KB`;
  }

  return `${
    (
      ukuran /
      1024 /
      1024
    ).toFixed(1)
  } MB`;
}


// =====================================================
// LOAD MASTER DOKUMEN
// =====================================================

async function loadMasterDokumenSewa(
  selectedValue = ""
) {
  const select =
    document.getElementById(
      "namaDokumenSewa"
    );

  if (!select) {
    return;
  }

  select.disabled = true;

  select.innerHTML = `
    <option value="">
      Memuat dokumen...
    </option>
  `;

  try {
    const result =
      await fetchJSON(
        "/api/master-dokumen"
      );

    const data =
      Array.isArray(result)
        ? result
        : Array.isArray(
            result?.data
          )
          ? result.data
          : [];

    select.innerHTML = `
      <option value="">
        Pilih Dokumen
      </option>
    `;

    data.forEach(item => {
      const kode =
        String(
          item.kode_dokumen ||
          item.kode ||
          item.name ||
          item.nama_dokumen ||
          ""
        ).trim();

      const deskripsi =
        String(
          item.deskripsi ||
          item.nama_dokumen ||
          item.nama ||
          ""
        ).trim();

      const value =
        kode || deskripsi;

      if (!value) {
        return;
      }

      const option =
        document.createElement(
          "option"
        );

      option.value =
        value;

      option.textContent =
        kode && deskripsi
          ? `${kode} - ${deskripsi}`
          : value;

      select.appendChild(
        option
      );
    });

    // ==============================================
    // PILIH DATA LAMA SAAT EDIT
    // ==============================================

    if (selectedValue) {
      const nilaiLama =
        String(selectedValue)
          .trim()
          .toLowerCase();

      const optionCocok =
        Array.from(
          select.options
        ).find(option => {
          const value =
            String(
              option.value || ""
            )
              .trim()
              .toLowerCase();

          const text =
            String(
              option.textContent || ""
            )
              .trim()
              .toLowerCase();

          return (
            value === nilaiLama ||
            text === nilaiLama ||
            text.startsWith(
              `${nilaiLama} -`
            )
          );
        });

      if (optionCocok) {
        select.value =
          optionCocok.value;

      } else {
        /*
         * Jika data lama sudah tidak ada
         * di master, tetap munculkan supaya
         * dokumen masih dapat diedit.
         */

        const optionLama =
          document.createElement(
            "option"
          );

        optionLama.value =
          selectedValue;

        optionLama.textContent =
          `${selectedValue} (data lama)`;

        select.appendChild(
          optionLama
        );

        select.value =
          selectedValue;
      }
    }

  } catch (error) {
    console.error(
      "ERROR LOAD MASTER DOKUMEN SEWA:",
      error
    );

    select.innerHTML = `
      <option value="">
        Gagal memuat dokumen
      </option>
    `;

    throw error;

  } finally {
    select.disabled = false;
  }
}


// =====================================================
// RENDER DOKUMEN
// =====================================================

function renderDokumenSewa(
  dokumen = []
) {
  const tbody =
    document.getElementById(
      "dokumenSewaBody"
    );

  if (!tbody) {
    return;
  }

  const daftar =
    Array.isArray(dokumen)
      ? dokumen
      : [];

  if (daftar.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td
          colspan="5"
          class="message"
        >
          Belum ada dokumen proyek sewa.
        </td>
      </tr>
    `;

    return;
  }

  tbody.innerHTML =
    daftar
      .map(
        (
          item,
          index
        ) => {
          const id =
            Number(item.id);

          const memilikiFile =
            Boolean(
              String(
                item.path_file ||
                item.nama_file_simpan ||
                ""
              ).trim()
            );

          const ukuran =
            formatUkuranFile(
              item.ukuran_file
            );

          const urlFile =
            `/api/proyek-sewa/dokumen/` +
            `${encodeURIComponent(id)}/file`;

          return `
            <tr>

              <td>
                ${index + 1}
              </td>

              <td>
                <strong class="document-name">
                  ${escapeHtml(
                    item.nama_dokumen ||
                    "-"
                  )}
                </strong>
              </td>

              <td>
                ${escapeHtml(
                  item.nomor_dokumen ||
                  "-"
                )}
              </td>

              <td>
                ${
                  memilikiFile
                    ? `
                      <div class="document-file-info">

                        <span class="document-file-name">
                          ${escapeHtml(
                            item.nama_file_asli ||
                            item.nama_file_simpan ||
                            "Dokumen"
                          )}
                        </span>

                        ${
                          ukuran
                            ? `
                              <small>
                                ${escapeHtml(
                                  ukuran
                                )}
                              </small>
                            `
                            : ""
                        }

                      </div>
                    `
                    : `
                      <span class="document-no-file">
                        Belum ada file
                      </span>
                    `
                }
              </td>

              <td>
                <div class="document-actions">

                  ${
                    memilikiFile
                      ? `
                        <a
                          href="${urlFile}"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="
                            document-action-btn
                            document-action-view
                          "
                        >
                          Lihat
                        </a>

                        <a
                          href="${urlFile}?download=1"
                          class="
                            document-action-btn
                            document-action-download
                          "
                        >
                          Unduh
                        </a>
                      `
                      : ""
                  }

                  <button
                    type="button"
                    class="
                      document-action-btn
                      document-action-edit
                    "
                    data-edit-dokumen-sewa="${id}"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    class="
                      document-action-btn
                      document-action-delete
                    "
                    data-delete-dokumen-sewa="${id}"
                  >
                    Hapus
                  </button>

                </div>
              </td>

            </tr>
          `;
        }
      )
      .join("");
}


// =====================================================
// BUKA MODAL TAMBAH DOKUMEN
// =====================================================

async function bukaTambahDokumenSewa() {
  try {
    dokumenSewaEditId =
      null;

    const form =
      document.getElementById(
        "formDokumenSewa"
      );

    form?.reset();

    setText(
      "judulModalDokumenSewa",
      "Tambah Dokumen"
    );

    const fileLama =
      document.getElementById(
        "fileDokumenSewaLama"
      );

    if (fileLama) {
      fileLama.innerHTML = "";
    }

    const fileInput =
      document.getElementById(
        "fileDokumenSewa"
      );

    if (fileInput) {
      fileInput.value = "";
      fileInput.required = false;
    }

    await loadMasterDokumenSewa();

    bukaModal(
      "modalDokumenSewa"
    );

  } catch (error) {
    console.error(
      "ERROR BUKA TAMBAH DOKUMEN:",
      error
    );

    alert(
      error.message
    );
  }
}


// =====================================================
// BUKA MODAL EDIT DOKUMEN
// =====================================================

async function bukaEditDokumenSewa(
  id
) {
  try {
    const dokumenId =
      Number(id);

    const daftarDokumen =
      Array.isArray(
        detailProyekSewa?.dokumen
      )
        ? detailProyekSewa.dokumen
        : [];

    const dokumen =
      daftarDokumen.find(
        item =>
          Number(item.id) ===
          dokumenId
      );

    if (!dokumen) {
      throw new Error(
        "Data dokumen tidak ditemukan."
      );
    }

    dokumenSewaEditId =
      dokumenId;

    const form =
      document.getElementById(
        "formDokumenSewa"
      );

    form?.reset();

    setText(
      "judulModalDokumenSewa",
      "Edit Dokumen"
    );

    // Master harus selesai dimuat
    // sebelum menentukan pilihan lama.
    await loadMasterDokumenSewa(
      dokumen.nama_dokumen || ""
    );

    const nomorInput =
      document.getElementById(
        "nomorDokumenSewa"
      );

    if (nomorInput) {
      nomorInput.value =
        dokumen.nomor_dokumen ||
        "";
    }

    const fileInput =
      document.getElementById(
        "fileDokumenSewa"
      );

    if (fileInput) {
      fileInput.value = "";
      fileInput.required = false;
    }

    const fileLama =
      document.getElementById(
        "fileDokumenSewaLama"
      );

    if (fileLama) {
      const memilikiFile =
        Boolean(
          dokumen.path_file ||
          dokumen.nama_file_simpan
        );

      if (memilikiFile) {
        const urlFile =
          `/api/proyek-sewa/dokumen/` +
          `${encodeURIComponent(
            dokumenId
          )}/file`;

        fileLama.innerHTML = `
          <div
            style="
              margin-top: 10px;
              padding: 12px 14px;
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 9px;
            "
          >
            <div
              style="
                margin-bottom: 5px;
                color: #64748b;
                font-size: 11px;
              "
            >
              File saat ini
            </div>

            <strong>
              ${escapeHtml(
                dokumen.nama_file_asli ||
                dokumen.nama_file_simpan ||
                "Dokumen"
              )}
            </strong>

            <a
              href="${urlFile}"
              target="_blank"
              rel="noopener noreferrer"
              style="
                margin-left: 8px;
                color: #4f46e5;
                font-weight: 700;
                text-decoration: none;
              "
            >
              Lihat
            </a>

            <div
              style="
                margin-top: 7px;
                color: #94a3b8;
                font-size: 11px;
              "
            >
              Kosongkan upload file jika tidak
              ingin mengganti file lama.
            </div>
          </div>
        `;

      } else {
        fileLama.innerHTML = `
          <div
            style="
              margin-top: 10px;
              color: #94a3b8;
              font-size: 11px;
            "
          >
            Dokumen ini belum memiliki file.
          </div>
        `;
      }
    }

    bukaModal(
      "modalDokumenSewa"
    );

  } catch (error) {
    console.error(
      "ERROR EDIT DOKUMEN SEWA:",
      error
    );

    alert(
      error.message
    );
  }
}


// =====================================================
// HAPUS DOKUMEN
// =====================================================

async function hapusDokumenSewa(
  id
) {
  const dokumenId =
    Number(id);

  if (
    !Number.isInteger(dokumenId) ||
    dokumenId <= 0
  ) {
    alert(
      "ID dokumen tidak valid."
    );

    return;
  }

  const konfirmasi =
    confirm(
      "Hapus dokumen proyek sewa ini?"
    );

  if (!konfirmasi) {
    return;
  }

  try {
    await fetchJSON(
      `/api/proyek-sewa/dokumen/${encodeURIComponent(
        dokumenId
      )}`,
      {
        method: "DELETE"
      }
    );

    await loadDetail();

  } catch (error) {
    console.error(
      "ERROR HAPUS DOKUMEN SEWA:",
      error
    );

    alert(
      error.message
    );
  }
}


// =====================================================
// EVENT TOMBOL DOKUMEN
// EVENT DELEGATION UNTUK TOMBOL DINAMIS
// =====================================================

document.addEventListener(
  "click",
  async event => {

    const tombolTambah =
      event.target.closest(
        "#btnTambahDokumenSewa"
      );

    if (tombolTambah) {
      event.preventDefault();

      await bukaTambahDokumenSewa();

      return;
    }

    const tombolEdit =
      event.target.closest(
        "[data-edit-dokumen-sewa]"
      );

    if (tombolEdit) {
      event.preventDefault();

      const id =
        tombolEdit.getAttribute(
          "data-edit-dokumen-sewa"
        );

      await bukaEditDokumenSewa(
        id
      );

      return;
    }

    const tombolHapus =
      event.target.closest(
        "[data-delete-dokumen-sewa]"
      );

    if (tombolHapus) {
      event.preventDefault();

      const id =
        tombolHapus.getAttribute(
          "data-delete-dokumen-sewa"
        );

      await hapusDokumenSewa(
        id
      );
    }
  }
);


// =====================================================
// SUBMIT TAMBAH / EDIT DOKUMEN
// =====================================================

const formDokumenSewa =
  document.getElementById(
    "formDokumenSewa"
  );

formDokumenSewa?.addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    const namaDokumen =
      String(
        document.getElementById(
          "namaDokumenSewa"
        )?.value || ""
      ).trim();

    const nomorDokumen =
      String(
        document.getElementById(
          "nomorDokumenSewa"
        )?.value || ""
      ).trim();

    const fileInput =
      document.getElementById(
        "fileDokumenSewa"
      );

    if (!namaDokumen) {
      alert(
        "Pilih dokumen terlebih dahulu."
      );

      return;
    }

    const formData =
      new FormData();

    formData.append(
      "nama_dokumen",
      namaDokumen
    );

    formData.append(
      "nomor_dokumen",
      nomorDokumen
    );

    if (
      fileInput?.files?.[0]
    ) {
      formData.append(
        "file_dokumen",
        fileInput.files[0]
      );
    }

    const sedangEdit =
      Number.isInteger(
        dokumenSewaEditId
      ) &&
      dokumenSewaEditId > 0;

    const url =
      sedangEdit
        ? `/api/proyek-sewa/dokumen/${encodeURIComponent(
            dokumenSewaEditId
          )}`
        : `/api/proyek-sewa/${encodeURIComponent(
            proyekSewaId
          )}/dokumen`;

    const method =
      sedangEdit
        ? "PUT"
        : "POST";

    const button =
      document.getElementById(
        "btnSimpanDokumenSewa"
      );

    const textAwal =
      button?.textContent ||
      "Simpan Dokumen";

    try {
      if (button) {
        button.disabled = true;

        button.textContent =
          sedangEdit
            ? "Menyimpan Perubahan..."
            : "Menyimpan Dokumen...";
      }

      const result =
        await fetchJSON(
          url,
          {
            method,
            body: formData
          }
        );

      alert(
        result.message ||
        (
          sedangEdit
            ? "Dokumen berhasil diperbarui."
            : "Dokumen berhasil ditambahkan."
        )
      );

      tutupModal(
        "modalDokumenSewa"
      );

      dokumenSewaEditId =
        null;

      formDokumenSewa.reset();

      await loadDetail();

    } catch (error) {
      console.error(
        "ERROR SIMPAN DOKUMEN SEWA:",
        error
      );

      alert(
        error.message
      );

    } finally {
      if (button) {
        button.disabled = false;

        button.textContent =
          textAwal;
      }
    }
  }
);
// =====================================================
// INITIALIZE
// =====================================================

document.addEventListener(
  "DOMContentLoaded",
  async () => {

    try {

      await loadDetail();

      console.log(
        "PROYEK SEWA DETAIL SIAP"
      );

    } catch (error) {

      console.error(
        "ERROR INITIALIZE DETAIL:",
        error
      );

    }

  }
);


// =====================================================
// RIWAYAT PEMBAYARAN: GENERATE, HAPUS, DAN BULK STATUS
// =====================================================

function tambahBulanTanggal(tanggalIso, jumlahBulan) {
  const [tahun, bulan, hari] = tanggalIso.split("-").map(Number);
  const hasil = new Date(Date.UTC(tahun, bulan - 1 + jumlahBulan, 1));
  // Tanggal 29–31 menyesuaikan hari terakhir bulan tujuan (31 Jan + 1 bulan = 28/29 Feb).
  const hariTerakhir = new Date(Date.UTC(hasil.getUTCFullYear(), hasil.getUTCMonth() + 1, 0)).getUTCDate();
  hasil.setUTCDate(Math.min(hari, hariTerakhir));
  return hasil.toISOString().slice(0, 10);
}

// Aturan termin:
// - Durasi 1–3 bulan  -> 1 termin
// - Durasi 4–24 bulan -> 2 termin
// - Durasi > 24 bulan -> 3 termin
// Bulan dibagi rata; sisa diberikan ke termin awal (23 -> 12, 11).
// Termin 1 ditagih pada Tanggal DO, termin berikutnya pada
// Tanggal DO + total bulan termin sebelumnya.
// Total nilai = bulan dibayar x total per bulan order.
function rencanaTerminOrder(order) {
  const durasi = Number(order?.produk?.durasi_bulan);
  const tanggalDO = tanggalInput(order?.tanggal_do);
  const hargaItem = Number(order?.produk?.harga_per_item);
  const quantity = Number(order?.quantity);
  const totalPerBulan = Number.isFinite(hargaItem * quantity) && hargaItem * quantity > 0
    ? hargaItem * quantity
    : Number(order?.harga_per_bulan) || 0;

  const masalah = [];
  if (!tanggalDO) masalah.push("Tanggal DO order belum diisi. Isi Tanggal DO di Produk & Order terlebih dahulu.");
  if (!Number.isInteger(durasi) || durasi <= 0) masalah.push("Durasi produk harus bilangan bulat lebih dari 0.");
  if (!(totalPerBulan > 0)) masalah.push("Total per bulan order harus lebih dari 0.");
  if (masalah.length) return { durasi, tanggalDO, totalPerBulan, termin: [], masalah };

  const jumlah = durasi <= 3 ? 1 : durasi <= 24 ? 2 : 3;
  const dasar = Math.floor(durasi / jumlah);
  const sisa = durasi % jumlah;
  const termin = [];
  let bulanBerjalan = 0;
  for (let i = 1; i <= jumlah; i++) {
    const bulan = dasar + (i <= sisa ? 1 : 0);
    termin.push({
      nomor: i,
      deskripsi: `Termin ${i}`,
      bulan,
      tanggal_tagihan: tambahBulanTanggal(tanggalDO, bulanBerjalan),
      nominal: Math.round(bulan * totalPerBulan * 100) / 100
    });
    bulanBerjalan += bulan;
  }
  return { durasi, tanggalDO, totalPerBulan, termin, masalah };
}

function cariOrderPembayaran(orderId) {
  return daftarOrderPembayaran().find(order => String(order.id) === String(orderId));
}

function pembayaranMilikOrder(orderId) {
  return (detailProyekSewa?.pembayaran || []).filter(
    item => String(item.proyek_sewa_order_id) === String(orderId)
  );
}

async function simpanPerubahanPembayaran(body) {
  return fetchJSON(`/api/proyek-sewa/${encodeURIComponent(proyekSewaId)}/pembayaran`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

// ---------------- GENERATE TERMIN (PREVIEW, SATU / BANYAK ORDER) ----------------

let generateTerminOrderIds = [];

function labelOrderSingkat(order) {
  return `${order.nama_cabang || "-"} · No Req Klien ${String(order.no_req_klien || "").trim() || "—"}`;
}

function analisisGenerateTermin(orderIds) {
  const unik = [...new Set([].concat(orderIds).map(String))];
  return unik.map(cariOrderPembayaran).filter(Boolean).map(order => {
    const rencana = rencanaTerminOrder(order);
    const masalah = [...rencana.masalah];
    const ada = pembayaranMilikOrder(order.id).length;
    if (ada) masalah.unshift(`Sudah memiliki ${ada} termin. Hapus seluruh termin terlebih dahulu untuk generate ulang.`);
    return { order, rencana, masalah };
  });
}

function bukaPreviewGenerateTermin(orderIds) {
  const hasil = analisisGenerateTermin(orderIds);
  if (!hasil.length) return;
  const siap = hasil.filter(item => !item.masalah.length);
  const dilewati = hasil.filter(item => item.masalah.length);
  const tunggal = hasil.length === 1;
  generateTerminOrderIds = siap.map(item => String(item.order.id));

  document.getElementById("generateTerminTitle").textContent =
    tunggal ? "Generate Termin" : `Generate Termin · ${hasil.length} order`;

  const infoEl = document.getElementById("generateTerminInfo");
  infoEl.hidden = !tunggal;
  if (tunggal) {
    const { order, rencana } = hasil[0];
    infoEl.innerHTML = [
      ["Produk", order.produk.item_produk || "-"],
      ["Lokasi", order.nama_cabang || "-"],
      ["No Req Klien", String(order.no_req_klien || "").trim() || "—"],
      ["Tanggal DO", rencana.tanggalDO ? formatTanggal(rencana.tanggalDO) : "Belum diisi"],
      ["Durasi", Number.isFinite(rencana.durasi) ? `${rencana.durasi} bulan` : "-"],
      ["Total / Bulan", rupiahPembayaranSewa(rencana.totalPerBulan)]
    ].map(([label, nilai]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(nilai)}</dd></div>`).join("");
  }

  const table = document.querySelector("#modalGenerateTermin .generate-termin-table");
  table.classList.toggle("is-single", tunggal);

  const jumlahTermin = siap.reduce((total, item) => total + item.rencana.termin.length, 0);
  const message = document.getElementById("generateTerminMessage");
  message.classList.toggle("is-error", siap.length === 0);
  if (tunggal) {
    message.textContent = dilewati.length
      ? dilewati[0].masalah.join(" ")
      : `${jumlahTermin} termin akan dibuat dengan status Belum Dibayar.`;
  } else {
    message.textContent = [
      siap.length
        ? `${jumlahTermin} termin untuk ${siap.length} order akan dibuat dengan status Belum Dibayar.`
        : "Tidak ada order yang bisa digenerate.",
      dilewati.length ? `${dilewati.length} order dilewati (lihat keterangan di tabel).` : ""
    ].filter(Boolean).join(" ");
  }

  const selOrder = (order, rowspan) => `<td class="generate-col-order" rowspan="${rowspan}">
      <strong>${escapeHtml(order.produk.item_produk || "-")}</strong>
      <small>${escapeHtml(labelOrderSingkat(order))}</small>
      <small>DO ${escapeHtml(order.tanggal_do ? formatTanggal(order.tanggal_do) : "—")} · ${escapeHtml(String(order.produk.durasi_bulan ?? "-"))} bulan</small>
    </td>`;

  const baris = hasil.map(({ order, rencana, masalah }) => {
    if (masalah.length) {
      return tunggal ? "" : `<tr class="generate-skip">${selOrder(order, 1)}<td colspan="6">Dilewati: ${escapeHtml(masalah.join(" "))}</td></tr>`;
    }
    return rencana.termin.map((item, index) => `
      <tr${index === 0 && !tunggal ? ' class="generate-order-start"' : ""}>
        ${index === 0 && !tunggal ? selOrder(order, rencana.termin.length) : ""}
        <td>${escapeHtml(item.deskripsi)}</td>
        <td>${item.bulan.toLocaleString("id-ID")} bulan</td>
        <td>${escapeHtml(formatTanggal(item.tanggal_tagihan))}</td>
        <td class="currency">${rupiahPembayaranSewa(rencana.totalPerBulan)}</td>
        <td class="currency">${rupiahPembayaranSewa(item.nominal)}</td>
        <td><span class="payment-status payment-status-unpaid">Belum Dibayar</span></td>
      </tr>`).join("");
  }).join("");
  document.getElementById("generateTerminBody").innerHTML =
    baris || `<tr><td colspan="7" class="message">Preview belum dapat dibuat.</td></tr>`;

  const totalBulan = siap.reduce((total, item) => total + item.rencana.termin.reduce((t, x) => t + x.bulan, 0), 0);
  const totalNilai = siap.reduce((total, item) => total + item.rencana.termin.reduce((t, x) => t + x.nominal, 0), 0);
  document.getElementById("generateTerminFoot").innerHTML = siap.length ? `
    <tr>
      <th scope="row" class="generate-col-order">Total ${siap.length} order</th>
      <th scope="row">${tunggal ? "Total" : `${jumlahTermin} termin`}</th>
      <td>${totalBulan.toLocaleString("id-ID")} bulan</td>
      <td></td>
      <td></td>
      <td class="currency">${rupiahPembayaranSewa(totalNilai)}</td>
      <td></td>
    </tr>` : "";

  const tombol = document.getElementById("btnSimpanGenerateTermin");
  tombol.disabled = siap.length === 0;
  tombol.textContent = jumlahTermin ? `Simpan ${jumlahTermin} Termin` : "Simpan Termin";
  bukaModal("modalGenerateTermin");
}

document.getElementById("btnSimpanGenerateTermin")?.addEventListener("click", async event => {
  const tombol = event.currentTarget;
  if (tombol.disabled || !generateTerminOrderIds.length) return;

  // Cek ulang dengan data terbaru sebelum menyimpan.
  const hasil = analisisGenerateTermin(generateTerminOrderIds);
  if (!hasil.length || hasil.some(item => item.masalah.length)) {
    bukaPreviewGenerateTermin(generateTerminOrderIds);
    return;
  }

  const pembayaran = hasil.flatMap(({ order, rencana }) => rencana.termin.map(item => ({
    proyek_sewa_order_id: order.id,
    deskripsi: item.deskripsi,
    bulan_dibayar: String(item.bulan),
    status_pembayaran: "Belum Dibayar",
    tanggal_tagihan: item.tanggal_tagihan,
    tanggal_bayar: null
  })));

  const teksAwal = tombol.textContent;
  tombol.disabled = true;
  tombol.textContent = "Menyimpan...";
  try {
    await simpanPerubahanPembayaran({ pembayaran, hapus_ids: [] });
    tutupModal("modalGenerateTermin");
    await loadDetail();
    alert(`${pembayaran.length} termin untuk ${hasil.length} order berhasil dibuat.`);
  } catch (error) {
    const message = document.getElementById("generateTerminMessage");
    message.classList.add("is-error");
    message.textContent = error.message || "Gagal menyimpan termin.";
    tombol.disabled = false;
    tombol.textContent = teksAwal;
  }
});

// ---------------- HAPUS TERMIN (PER ORDER / TERPILIH) ----------------

async function hapusTerminPembayaran(ids, tombol) {
  const idSet = new Set(ids.map(String));
  const daftar = (detailProyekSewa?.pembayaran || []).filter(item => idSet.has(String(item.id)));
  if (!daftar.length) return false;

  const orderIds = [...new Set(daftar.map(item => String(item.proyek_sewa_order_id ?? "tanpa-order")))];
  const lunas = daftar.filter(
    item => normalisasiStatusPembayaranSewa(item.status_pembayaran) === "Sudah Dibayar"
  ).length;
  const sasaran = orderIds.length === 1
    ? (() => { const order = cariOrderPembayaran(orderIds[0]); return order ? `pada order ${labelOrderSingkat(order)}` : ""; })()
    : `dari ${orderIds.length} order`;
  const peringatan = lunas ? `\n\nPERHATIAN: ${lunas} termin berstatus Sudah Dibayar ikut terhapus.` : "";
  if (!confirm(`Hapus ${daftar.length} termin ${sasaran}?${peringatan}\n\nTindakan ini tidak dapat dibatalkan.`)) return false;

  const teksAwal = tombol?.textContent;
  if (tombol) {
    tombol.disabled = true;
    tombol.textContent = "Menghapus...";
  }
  try {
    await simpanPerubahanPembayaran({ pembayaran: [], hapus_ids: daftar.map(item => item.id) });
    await loadDetail();
    alert(`${daftar.length} termin berhasil dihapus.`);
    return true;
  } catch (error) {
    alert(error.message || "Gagal menghapus termin.");
    if (tombol?.isConnected) {
      tombol.disabled = false;
      tombol.textContent = teksAwal;
    }
    return false;
  }
}

document.getElementById("paymentBody")?.addEventListener("click", event => {
  const generate = event.target.closest(".payment-group-generate");
  if (generate && !generate.disabled) {
    bukaPreviewGenerateTermin([generate.dataset.orderId]);
    return;
  }
  const hapus = event.target.closest(".payment-group-delete");
  if (hapus && !hapus.disabled) {
    hapusTerminPembayaran(pembayaranMilikOrder(hapus.dataset.orderId).map(item => item.id), hapus);
  }
});

// ---------------- CHECKLIST: STATUS, GENERATE, HAPUS ----------------

function hariIniIso() {
  const sekarang = new Date();
  return new Date(sekarang.getTime() - sekarang.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function aturFieldTanggalBulk() {
  const status = document.getElementById("paymentBulkStatus")?.value;
  const tanggal = document.getElementById("paymentBulkTanggal");
  const hint = document.getElementById("paymentBulkHint");
  if (!tanggal) return;
  const adaTermin = document.querySelectorAll("#paymentBody .payment-check:checked").length > 0;
  document.getElementById("paymentBulkStatus").disabled = !adaTermin;
  document.getElementById("paymentBulkTerapkan").disabled = !adaTermin;
  if (!adaTermin) {
    tanggal.disabled = true;
    hint.textContent = "Order yang dicentang belum memiliki termin. Gunakan Generate Termin untuk membuat termin.";
    return;
  }
  if (status === "Belum Dibayar") {
    tanggal.value = "";
    tanggal.disabled = true;
    tanggal.required = false;
    hint.textContent = "Tanggal dibayar akan dikosongkan untuk status Belum Dibayar.";
  } else {
    tanggal.disabled = false;
    tanggal.required = status === "Sudah Dibayar";
    if (status === "Sudah Dibayar" && !tanggal.value) tanggal.value = hariIniIso();
    hint.textContent = status === "Sudah Dibayar"
      ? "Tanggal dibayar wajib diisi untuk status Sudah Dibayar."
      : "Tanggal dibayar opsional untuk status Proses. Jika kosong, tanggal dibayar dikosongkan.";
  }
}

function pilihanPembayaran() {
  const tbody = document.getElementById("paymentBody");
  const terminIds = [...tbody.querySelectorAll(".payment-check:checked")].map(input => input.value);
  const orderIds = [...tbody.querySelectorAll(".payment-check-group[data-order-id]:checked")].map(input => input.dataset.orderId);
  const orderTanpaTermin = orderIds.filter(id => pembayaranMilikOrder(id).length === 0);
  return { terminIds, orderIds, orderTanpaTermin };
}

function perbaruiPilihanPembayaran() {
  const tbody = document.getElementById("paymentBody");
  const table = tbody?.closest("table");
  if (!tbody || !table) return;

  const semua = [...tbody.querySelectorAll(".payment-check")];
  semua.forEach(input => input.closest("tr")?.classList.toggle("is-selected", input.checked));

  const grupKosong = [];
  tbody.querySelectorAll(".payment-check-group").forEach(grup => {
    const anggota = semua.filter(input => input.dataset.groupKey === grup.dataset.groupKey);
    if (!anggota.length) {
      // Order tanpa termin: checkbox berdiri sendiri (untuk Generate Termin).
      grup.indeterminate = false;
      grupKosong.push(grup);
      return;
    }
    const terpilih = anggota.filter(input => input.checked).length;
    grup.checked = terpilih === anggota.length;
    grup.indeterminate = terpilih > 0 && terpilih < anggota.length;
  });

  const kotak = [...semua, ...grupKosong];
  const tercentang = kotak.filter(input => input.checked).length;
  const all = table.querySelector(".payment-check-all");
  if (all) {
    all.disabled = kotak.length === 0;
    all.checked = kotak.length > 0 && tercentang === kotak.length;
    all.indeterminate = tercentang > 0 && tercentang < kotak.length;
  }

  const bar = document.getElementById("paymentBulkBar");
  if (!bar) return;
  const { terminIds, orderIds, orderTanpaTermin } = pilihanPembayaran();
  bar.hidden = terminIds.length === 0 && orderIds.length === 0;
  document.getElementById("paymentBulkCount").textContent = [
    orderIds.length ? `${orderIds.length} order` : "",
    `${terminIds.length} termin`
  ].filter(Boolean).join(" · ") + " dipilih";

  const tombolGenerate = document.getElementById("paymentBulkGenerate");
  tombolGenerate.disabled = orderTanpaTermin.length === 0;
  tombolGenerate.textContent = `Generate Termin${orderTanpaTermin.length ? ` (${orderTanpaTermin.length} order)` : ""}`;
  tombolGenerate.title = orderTanpaTermin.length ? "" : "Centang order yang belum memiliki termin.";

  const tombolHapus = document.getElementById("paymentBulkHapus");
  tombolHapus.disabled = terminIds.length === 0;
  tombolHapus.textContent = `Hapus Termin${terminIds.length ? ` (${terminIds.length})` : ""}`;

  if (!bar.hidden) aturFieldTanggalBulk();
}

document.querySelector("#paymentBody")?.closest("table")?.addEventListener("change", event => {
  const tbody = document.getElementById("paymentBody");
  const target = event.target;
  if (target.matches(".payment-check-all")) {
    tbody.querySelectorAll(".payment-check").forEach(input => { input.checked = target.checked; });
    tbody.querySelectorAll(".payment-check-group").forEach(input => { input.checked = target.checked; });
  } else if (target.matches(".payment-check-group")) {
    tbody.querySelectorAll(".payment-check").forEach(input => {
      if (input.dataset.groupKey === target.dataset.groupKey) input.checked = target.checked;
    });
  } else if (!target.matches(".payment-check")) {
    return;
  }
  perbaruiPilihanPembayaran();
});

document.getElementById("paymentBulkStatus")?.addEventListener("change", aturFieldTanggalBulk);

document.getElementById("paymentBulkBatal")?.addEventListener("click", () => {
  document.querySelectorAll("#paymentBody .payment-check, #paymentBody .payment-check-group").forEach(input => { input.checked = false; });
  perbaruiPilihanPembayaran();
});

document.getElementById("paymentBulkGenerate")?.addEventListener("click", () => {
  const { orderIds } = pilihanPembayaran();
  // Order yang sudah punya termin ikut ditampilkan sebagai "dilewati" di preview.
  if (orderIds.length) bukaPreviewGenerateTermin(orderIds);
});

document.getElementById("paymentBulkHapus")?.addEventListener("click", event => {
  const { terminIds } = pilihanPembayaran();
  if (terminIds.length) hapusTerminPembayaran(terminIds, event.currentTarget).then(() => perbaruiPilihanPembayaran());
});

document.getElementById("paymentBulkTerapkan")?.addEventListener("click", async event => {
  const tombol = event.currentTarget;
  const ids = pilihanPembayaran().terminIds.map(Number);
  const status = document.getElementById("paymentBulkStatus").value;
  const inputTanggal = document.getElementById("paymentBulkTanggal");
  if (!ids.length) return;
  if (status === "Sudah Dibayar" && !inputTanggal.value) {
    inputTanggal.reportValidity();
    inputTanggal.focus();
    return;
  }

  const tanggal = status === "Belum Dibayar" ? null : inputTanggal.value || null;
  const keteranganTanggal = tanggal ? ` dengan tanggal dibayar ${formatTanggal(tanggal)}` : " dan tanggal dibayar dikosongkan";
  if (!confirm(`Ubah ${ids.length} termin menjadi "${status}"${keteranganTanggal}?`)) return;

  tombol.disabled = true;
  tombol.textContent = "Menyimpan...";
  try {
    const hasil = await fetchJSON(`/api/proyek-sewa/${encodeURIComponent(proyekSewaId)}/pembayaran/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, status_pembayaran: status, tanggal_bayar: tanggal })
    });
    await loadDetail();
    alert(hasil.message || "Status termin berhasil diperbarui.");
  } catch (error) {
    alert(error.message || "Gagal mengubah status termin.");
  } finally {
    tombol.textContent = "Terapkan";
    perbaruiPilihanPembayaran();
  }
});
