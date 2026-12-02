 "use strict";

// ======================================================
// HELPER FILTER DASHBOARD DAN PROYEK
// ======================================================

const proyekFilterHelpers = (function () {
  const text = value =>
    String(value ?? "").trim();

  const normalisasiFilter = value =>
    text(value)
      .replace(/\s+/g, " ")
      .toLowerCase();

  const positif = value => {
    const number = Number(value);

    return Number.isInteger(number) && number > 0
      ? number
      : null;
  };

  const parameterKeys = [
    "search",
    "kategori",
    "jenis_proyek",
    "klasifikasi_proyek",
    "klien",
    "partner",
    "status_final",
    "pic_id",
    "pic_ids",
    "dashboard_group",
    "status_pengadaan",
    "tahun",
    "bulan",
    "periode_kontrak",
    "tanggal_akhir",
    "status_teknis_exclude",
    "terlambat",
    "kontrak"
  ];

  function normalize(filters = {}) {
    const tahun = Number(filters.tahun);
    const bulan = positif(filters.bulan);
    const picSource = filters.pic_ids ?? filters.pic_id ?? [];
    const picIds = [...new Set(
      (Array.isArray(picSource) ? picSource : text(picSource).split(","))
        .map(positif)
        .filter(id => id !== null)
    )];

    const excludes =
      Array.isArray(filters.status_teknis_exclude)
        ? filters.status_teknis_exclude
        : text(filters.status_teknis_exclude).split(",");

    return {
      search: text(filters.search),

      kategori: text(filters.kategori),

      jenis_proyek: text(filters.jenis_proyek),

            klasifikasi_proyek:
        normalisasiFilter(filters.klasifikasi_proyek),

      klien: text(filters.klien),

      partner: text(filters.partner),

      status_final: text(filters.status_final),

      pic_id: picIds.length === 1 ? picIds[0] : null,

      pic_ids: picIds,

      dashboard_group:
        normalisasiFilter(filters.dashboard_group),

      status_pengadaan:
        text(filters.status_pengadaan),

      tahun:
        Number.isInteger(tahun) &&
        tahun >= 2020 &&
        tahun <= 2100
          ? tahun
          : new Date().getFullYear(),

      bulan: bulan <= 12 ? bulan : null,

      periode_kontrak:
        normalisasiFilter(filters.periode_kontrak),

      tanggal_akhir:
        normalisasiFilter(filters.tanggal_akhir),

      status_teknis_exclude: [
        ...new Set(
          excludes
            .map(normalisasiFilter)
            .filter(Boolean)
        )
      ],

      terlambat:
        filters.terlambat === true ||
        String(filters.terlambat) === "1" ||
        normalisasiFilter(filters.kontrak) ===
          "proyek-terlambat"
    };
  }

  function fromUrl(query = "") {
    const params =
      query instanceof URLSearchParams
        ? query
        : new URLSearchParams(query);

    return normalize(
      Object.fromEntries(params.entries())
    );
  }

  function toSearchParams(filters = {}) {
    const state = normalize(filters);

    const params = new URLSearchParams();

    for (const key of parameterKeys) {
      if (
        key === "tahun" ||
        key === "kontrak" ||
        (key === "pic_ids" && state.pic_ids.length <= 1)
      ) {
        continue;
      }

      const value = state[key];

      if (key === "terlambat") {
        if (value) {
          params.set(key, "1");
        }

      } else if (Array.isArray(value)) {
        if (value.length > 0) {
          params.set(
            key,
            value.join(",")
          );
        }

      } else if (
        value !== "" &&
        value !== null &&
        value !== undefined
      ) {
        params.set(
          key,
          String(value)
        );
      }
    }

    if (
      state.dashboard_group === "total-project" ||
      state.periode_kontrak === "tahun"
    ) {
      params.set(
        "tahun",
        String(state.tahun)
      );
    }

    return params;
  }

  function getPicIds(item) {
    const source =
      item?.pic_ids ??
      item?.pic_id ??
      [];

    const ids =
      Array.isArray(source)
        ? source
        : text(source)
            .replace(/[{}\[\]"]/g, "")
            .split(",");

    const listed =
      Array.isArray(item?.pic_list)
        ? item.pic_list.map(pic => pic?.id)
        : [];

    return [
      ...new Set(
        [...ids, ...listed]
          .map(positif)
          .filter(id => id !== null)
      )
    ];
  }

  function listValue(
    item,
    arrayKey,
    textKey
  ) {
    const source = item?.[arrayKey];

    const values =
      Array.isArray(source) && source.length > 0
        ? source
        : text(item?.[textKey]).split(",");

    return values
      .map(text)
      .filter(Boolean);
  }

  function getCategories(item) {
    const source =
      item?.nama_kategori_produk_list ??
      item?.kategori ??
      item?.nama_kategori_produk ??
      item?.kategori_proyek ??
      [];

    const values =
      Array.isArray(source)
        ? source
        : text(source).split(",");

    return values
      .map(value => {
        if (
          typeof value === "object" &&
          value !== null
        ) {
          return text(
            value.nama_kategori_produk ??
            value.nama
          );
        }

        return text(value);
      })
      .filter(Boolean);
  }

  function getPicName(item) {
    const names = listValue(
      item,
      "nama_pic_list",
      "nama_pic"
    );

    if (names.length > 0) {
      return names.join(", ");
    }

    const picList =
      Array.isArray(item?.pic_list)
        ? item.pic_list
        : [];

    return (
      picList
        .map(pic => text(pic?.nama))
        .filter(Boolean)
        .join(", ") ||
      "Belum ditentukan"
    );
  }

  function getStatusPengadaan(item) {
    return text(
      item?.status_pengadaan ??
      item?.status_pengadaan_klien ??
      item?.klien_status_pengadaan
    );
  }

  function getStatusTeknis(item) {
    return text(
      item?.status_teknis ??
      item?.status_teknis_klien ??
      item?.klien_status_teknis
    );
  }

  function getTanggalMulaiKlien(item) {
    return (
      item?.tanggal_mulai_klien ??
      item?.tanggal_mulai_kontrak ??
      item?.klien_tanggal_mulai ??
      item?.tanggal_mulai ??
      null
    );
  }

  function getTanggalAkhirKlien(item) {
    return (
      item?.tanggal_akhir_klien ??
      item?.tanggal_akhir_kontrak ??
      item?.klien_tanggal_akhir ??
      item?.tanggal_akhir ??
      item?.end_date ??
      null
    );
  }

  function tanggalLokal(value) {
    if (!value) {
      return null;
    }

    const input =
      String(value).slice(0, 10);

    if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
      const [
        year,
        month,
        day
      ] = input
        .split("-")
        .map(Number);

      const date = new Date(
        year,
        month - 1,
        day
      );

      if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
      ) {
        return null;
      }

      return date;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return null;
    }

    date.setHours(0, 0, 0, 0);

    return date;
  }

  function isKontrakMasukTahun(
    item,
    tahun,
    bulan
  ) {
    const awalPeriode = new Date(tahun, (bulan || 1) - 1, 1);
    const akhirPeriode = bulan
      ? new Date(tahun, bulan, 1)
      : new Date(tahun + 1, 0, 1);
    const start = tanggalLokal(
      getTanggalMulaiKlien(item)
    );

    const end = tanggalLokal(
      getTanggalAkhirKlien(item)
    );

    return Boolean(
      start &&
      end &&
      start <= end &&
      start < akhirPeriode &&
      end >= awalPeriode
    );
  }

  function isTanggalAkhirExpired(
    item,
    today = new Date()
  ) {
    const end = tanggalLokal(
      getTanggalAkhirKlien(item)
    );

    const day = tanggalLokal(today);

    return Boolean(
      end &&
      day &&
      end < day
    );
  }

  function isProyekTerlambat(
    item,
    today = new Date()
  ) {
    const statusFinal =
      normalisasiFilter(item?.status_final);

    const statusPengadaan =
      normalisasiFilter(
        getStatusPengadaan(item)
      );

    const statusTeknis =
      normalisasiFilter(
        getStatusTeknis(item)
      );

    return (
      statusFinal === "aktif" &&
      statusPengadaan === "done" &&
      isTanggalAkhirExpired(item, today) &&
      !["done", "selesai"].includes(statusTeknis)
    );
  }

  function isProsesPengadaan(item) {
    const statusFinal =
      normalisasiFilter(item?.status_final);

    const statusPengadaan =
      normalisasiFilter(
        getStatusPengadaan(item)
      );

    return (
      statusFinal === "aktif" &&
      (
        (
          statusPengadaan.includes("submit") &&
          statusPengadaan.includes("pengadaan")
        ) ||
        statusPengadaan.includes("nego")
      )
    );
  }

  function isTotalProjectOverview(
    item,
    tahun,
    today = new Date(),
    bulan
  ) {
    const statusFinal =
      normalisasiFilter(item?.status_final);

    const statusPengadaan =
      normalisasiFilter(
        getStatusPengadaan(item)
      );

    const pipeline =
      statusFinal === "aktif" &&
      statusPengadaan.includes("pipeline");

    const submitPenawaran =
      statusFinal === "aktif" &&
      statusPengadaan.includes("submit penawaran");

    const prosesPengadaan =
      isProsesPengadaan(item);

    const prosesKontrak =
      statusFinal === "aktif" &&
      (
        (
          statusPengadaan.includes("proses") &&
          statusPengadaan.includes("kontrak")
        ) ||
        statusPengadaan === "kontrak"
      );

    const proyekAktif =
      statusFinal === "aktif" &&
      statusPengadaan === "done" &&
      isKontrakMasukTahun(item, tahun, bulan);

    const proyekSelesai =
      ["done", "selesai"].includes(statusFinal) &&
      isKontrakMasukTahun(item, tahun, bulan);

    const proyekTerlambat =
      isProyekTerlambat(item, today);

    return (
      pipeline ||
      submitPenawaran ||
      prosesPengadaan ||
      prosesKontrak ||
      proyekAktif ||
      proyekSelesai ||
      proyekTerlambat
    );
  }

  function resolvePicLabel(data, id) {
    for (const item of data) {
      const picList =
        Array.isArray(item?.pic_list)
          ? item.pic_list
          : [];

      const selected =
        picList.find(pic =>
          positif(pic?.id) === id
        );

      if (text(selected?.nama)) {
        return text(selected.nama);
      }

      const ids = getPicIds(item);

      const index = ids.indexOf(id);

      const names = listValue(
        item,
        "nama_pic_list",
        "nama_pic"
      );

      if (
        index >= 0 &&
        names.length === ids.length &&
        names[index]
      ) {
        return names[index];
      }
    }

    return `ID ${id}`;
  }

  function describe(
    filters,
    source = []
  ) {
    const f = normalize(filters);

    const labels = [];

    if (
      f.dashboard_group === "total-project"
    ) {
      labels.push(
        "Gabungan Seluruh Card Project Overview",
        `Tahun Laporan: ${f.tahun}`
      );
    }

    if (
      f.dashboard_group === "proses-pengadaan"
    ) {
      labels.push(
        "Proses Pengadaan: Submit Pengadaan dan Negosiasi"
      );
    }

    if (f.search) {
      labels.push(
        `Pencarian: ${f.search}`
      );
    }

    if (f.kategori) {
      labels.push(
        `Kategori: ${f.kategori}`
      );
    }

    if (f.jenis_proyek) {
      labels.push(
        `Jenis Proyek: ${f.jenis_proyek}`
      );
    }

    if (f.klien) {
      labels.push(
        `Klien: ${f.klien}`
      );
    }

    if (f.partner) {
      labels.push(
        `Partner: ${f.partner}`
      );
    }

    if (f.status_final) {
      labels.push(
        `Status Final: ${f.status_final}`
      );
    }

    if (f.pic_ids.length > 0) {
      labels.push(
        `PIC: ${f.pic_ids.map(id => resolvePicLabel(source, id)).join(", ")}`
      );
    }

    if (f.status_pengadaan) {
      labels.push(
        `Status Pengadaan: ${f.status_pengadaan}`
      );
    }

    if (
      f.periode_kontrak === "tahun" ||
      (f.dashboard_group === "total-project" && f.bulan)
    ) {
      const periode = f.bulan
        ? new Date(f.tahun, f.bulan - 1, 1).toLocaleDateString("id-ID", {
            month: "long",
            year: "numeric"
          })
        : f.tahun;
      labels.push(`Periode Kontrak: ${periode}`);
    }

    if (
      f.tanggal_akhir === "expired"
    ) {
      labels.push(
        "Tanggal Akhir: Telah Berakhir"
      );
    }

    if (
      f.status_teknis_exclude.length > 0
    ) {
      labels.push(
        `Status Teknis selain: ${
          f.status_teknis_exclude.join(", ")
        }`
      );
    }

    if (f.terlambat) {
      labels.push(
        "Proyek Terlambat"
      );
    }
    if (f.klasifikasi_proyek) {
      labels.push(
        `Klasifikasi: ${
          f.klasifikasi_proyek === "baru"
            ? "Baru"
            : "Perpanjangan"
        }`
      );
    }

    return labels;
  }

  function filterData(
    source = [],
    filters = {},
    options = {}
  ) {
    const f = normalize(filters);
    const search = normalisasiFilter(f.search);

    const rows =
      Array.isArray(source)
        ? source
        : [];

    const today =
      options.today ?? new Date();

    const same = (
      value,
      expected
    ) =>
      !expected ||
      normalisasiFilter(value) ===
        normalisasiFilter(expected);

    const has = (
      values,
      expected
    ) =>
      !expected ||
      values.some(value =>
        same(value, expected)
      );

    const data = rows.filter(item => {
      const categories =
        getCategories(item);
    
          if (
        f.klasifikasi_proyek &&
        normalisasiFilter(item?.klasifikasi_proyek) !==
          f.klasifikasi_proyek
      ) {
        return false;
      }

      const partners = listValue(
        item,
        "nama_partner_list",
        "nama_partner"
      );

      const statusPengadaan =
        normalisasiFilter(
          getStatusPengadaan(item)
        );

      const statusTeknis =
        normalisasiFilter(
          getStatusTeknis(item)
        );

      const searchText =
        normalisasiFilter(
          [
            item?.nama_proyek,
            item?.nama_pengadaan,
            item?.perusahaan_klien,
            categories.join(" "),
            partners.join(" "),
            getPicName(item),
            statusPengadaan,
            statusTeknis,
            item?.status_final
          ].join(" ")
        );

      if (search && !searchText.includes(search)) {
        const dokumen = item?.nomor_dokumen_proyek;
        if (!Array.isArray(dokumen) || !dokumen.some(nomor => normalisasiFilter(nomor).includes(search))) {
          return false;
        }
      }

      if (
        !has(categories, f.kategori) ||
        !has(partners, f.partner)
      ) {
        return false;
      }

      if (
        !same(item?.jenis_proyek, f.jenis_proyek) ||
        !same(item?.perusahaan_klien, f.klien) ||
        !same(item?.status_final, f.status_final)
      ) {
        return false;
      }

      if (
        f.pic_ids.length > 0 &&
        !getPicIds(item).some(id => f.pic_ids.includes(id))
      ) {
        return false;
      }

      if (
        f.status_pengadaan &&
        !statusPengadaan.includes(
          normalisasiFilter(f.status_pengadaan)
        )
      ) {
        return false;
      }

      if (
        f.periode_kontrak === "tahun" &&
        !isKontrakMasukTahun(item, f.tahun, f.bulan)
      ) {
        return false;
      }

      if (
        f.tanggal_akhir === "expired" &&
        !isTanggalAkhirExpired(item, today)
      ) {
        return false;
      }

      if (
        f.status_teknis_exclude.includes(
          statusTeknis
        )
      ) {
        return false;
      }

      if (
        f.terlambat &&
        !isProyekTerlambat(item, today)
      ) {
        return false;
      }

      if (
        f.dashboard_group === "total-project" &&
        !isTotalProjectOverview(
          item,
          f.tahun,
          today,
          f.bulan
        )
      ) {
        return false;
      }

      if (
        f.dashboard_group === "proses-pengadaan" &&
        !isProsesPengadaan(item)
      ) {
        return false;
      }

      return true;
    });

    return {
      data,
      total: data.length,
      filters: f,
      activeText: describe(f, rows)
    };
  }

  function showBanner(
    result,
    options = {}
  ) {
    const doc =
      options.document ??
      globalThis.document;

    if (!doc) {
      return null;
    }

    const id =
      options.id ??
      "dashboardFilterBanner";

    let banner =
      doc.getElementById(id);

    if (
      result.activeText.length === 0
    ) {
      banner?.remove();

      return null;
    }

    if (!banner) {
      banner =
        doc.createElement("div");

      banner.id = id;

      banner.className =
        "dashboard-filter-banner";

      const before =
        options.before;

      const container =
        options.container ??
        before?.parentElement;

      if (!container) {
        return null;
      }

      container.insertBefore(
        banner,
        before ?? null
      );
    }

    banner.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
      margin-bottom: 16px;
      padding: 13px 16px;
      border: 1px solid #c7d2fe;
      border-radius: 12px;
      background: #eef2ff;
      color: #3730a3;
      font-size: 12px;
      font-weight: 700;
    `;

    const label =
      doc.createElement("span");

    label.textContent =
      `Filter aktif: ${
        result.activeText.join(" • ")
      } — ${
        result.total.toLocaleString("id-ID")
      } proyek ditemukan`;

    const reset =
      doc.createElement("button");

    reset.type = "button";

    reset.className =
      "dashboard-filter-reset";

    reset.textContent =
      "Hapus Filter";

    reset.style.cssText = `
      border: 0;
      padding: 0;
      background: transparent;
      color: #4338ca;
      font: inherit;
      font-weight: 800;
      white-space: nowrap;
      cursor: pointer;
    `;

    reset.addEventListener(
      "click",
      () => options.onReset?.()
    );

    reset.hidden =
      typeof options.onReset !== "function";

    banner.replaceChildren(
      label,
      reset
    );

    return banner;
  }

  return Object.freeze({
    normalize,
    fromUrl,
    toSearchParams,
    parameterKeys,
    applyFilter: filterData,
    describe,
    showActiveDashboardFilter: showBanner,
    normalisasiFilter,
    getPicIds,
    getPicName,
    getCategories,
    listValue,
    getStatusPengadaan,
    getStatusTeknis,
    getTanggalMulaiKlien,
    getTanggalAkhirKlien,
    tanggalLokal,
    isKontrakMasukTahun,
    isTanggalAkhirExpired,
    isProyekTerlambat,
    isProsesPengadaan,
    isTotalProjectOverview
  });
})();

// ======================================================
// DATA DAN PAGINATION
// ======================================================

let allProyek = [];

let currentPage = 1;

let filtersInitialized = false;

let itemsPerPage = 25;

let dashboardFilters =
  proyekFilterHelpers.fromUrl(
    window.location.search
  );

// ======================================================
// ELEMENT HTML
// ======================================================

const proyekTable =
  document.getElementById("proyekTable");

const searchInput =
  document.getElementById("searchInput");

const kategoriFilter =
  document.getElementById("kategoriFilter");

const jenisFilter =
  document.getElementById("jenisFilter");

const klienFilter =
  document.getElementById("klienFilter");

const partnerFilter =
  document.getElementById("partnerFilter");

const statusFilter =
  document.getElementById("statusFilter");

const picFilter =
  document.getElementById("picFilter");

const klasifikasiFilter =
  document.getElementById("klasifikasiFilter");

const paginationContainer =
  document.getElementById("pagination");

// ======================================================
// HELPER FORMAT
// ======================================================

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatRupiah(value) {
  return new Intl.NumberFormat(
    "id-ID",
    {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }
  ).format(
    Number(value) || 0
  );
}

function formatTanggal(value) {
  if (!value) {
    return "-";
  }

  const text =
    String(value).slice(0, 10);

  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const [
      tahun,
      bulan,
      tanggal
    ] = text.split("-");

    return `${tanggal}/${bulan}/${tahun}`;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat(
    "id-ID",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "Asia/Jakarta"
    }
  ).format(date);
}

function normalisasiFilter(value) {
  return proyekFilterHelpers
    .normalisasiFilter(value);
}

// ======================================================
// HELPER DATA PROYEK
// ======================================================

function dapatkanNamaPic(item) {
  return proyekFilterHelpers
    .getPicName(item);
}

function dapatkanPicIds(item) {
  return proyekFilterHelpers
    .getPicIds(item);
}

function listValue(
  item,
  arrayKey,
  textKey
) {
  return proyekFilterHelpers.listValue(
    item,
    arrayKey,
    textKey
  );
}

function finalValue(
  item,
  prefix
) {
  const directValue =
    item?.[`nilai_final_${prefix}`];

  if (
    directValue !== null &&
    directValue !== undefined &&
    directValue !== ""
  ) {
    const number =
      Number(directValue);

    if (Number.isFinite(number)) {
      return number;
    }
  }

  const nilaiKeys = [
    `nilai_nego_3_${prefix}`,
    `nilai_nego_2_${prefix}`,
    `nilai_nego_1_${prefix}`,
    `nilai_submit_${prefix}`
  ];

  for (const key of nilaiKeys) {
    const value =
      Number(item?.[key]);

    if (
      Number.isFinite(value) &&
      value > 0
    ) {
      return value;
    }
  }

  return 0;
}

function projectValue(item) {
  const finalKlien =
    finalValue(item, "klien");

  if (finalKlien > 0) {
    return finalKlien;
  }

  return Number(
    item?.nilai_proyek
  ) || 0;
}

function partnerValue(item) {
  const directValue =
    item?.nilai_final_partner ??
    item?.nilai_partner;

  const number =
    Number(directValue);

  return Number.isFinite(number)
    ? number
    : 0;
}

function getKategoriProyek(item) {
  const kategoriList =
    proyekFilterHelpers.getCategories(item);

  return kategoriList.length > 0
    ? kategoriList.join(", ")
    : "Tanpa Kategori";
}

function getTanggalAkhirKlien(item) {
  return proyekFilterHelpers
    .getTanggalAkhirKlien(item);
}

// ======================================================
// FILTER DROPDOWN
// ======================================================

const searchableProyekFilters = new Map();

function initSearchableProyekFilter(select, inputId) {
  const input = document.getElementById(inputId);

  if (!select || !input) return;

  const list = document.createElement("div");
  list.id = `${inputId}Options`;
  list.className = "project-filter-options";
  list.hidden = true;
  list.setAttribute("role", "listbox");
  if (select.multiple) list.setAttribute("aria-multiselectable", "true");
  list.setAttribute("aria-label", input.getAttribute("aria-label"));
  // Di luar filter-card agar daftar tidak terpotong overflow horizontal.
  document.body.appendChild(list);

  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-controls", list.id);
  input.setAttribute("aria-expanded", "false");
  select.hidden = true;
  input.hidden = false;

  let buttons = [];
  let activeIndex = -1;

  function sync() {
    input.value = [...select.selectedOptions]
      .filter(option => option.value)
      .map(option => option.textContent)
      .join(", ");
    input.title = input.value;
  }

  function close() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    activeIndex = -1;
  }

  function position() {
    if (list.hidden) return;

    const rect = input.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 240), window.innerWidth - 16);
    list.style.width = `${width}px`;
    list.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const openAbove = below < 180 && above > below;
    list.style.maxHeight = `${Math.max(0, Math.min(260, openAbove ? above : below))}px`;
    list.style.top = openAbove ? "auto" : `${rect.bottom + 4}px`;
    list.style.bottom = openAbove ? `${window.innerHeight - rect.top + 4}px` : "auto";
  }

  function choose(option) {
    const previousIndex = activeIndex;
    if (select.multiple) {
      if (option.value) {
        option.selected = !option.selected;
        select.options[0].selected = false;
      } else {
        [...select.options].forEach(item => { item.selected = false; });
      }
    } else {
      select.value = option.value;
    }
    sync();
    select.dispatchEvent(new Event("change", { bubbles: true }));
    if (select.multiple) {
      render();
      // Pertahankan posisi keyboard setelah mencentang pilihan.
      activeIndex = Math.min(previousIndex, buttons.length - 1);
      if (activeIndex >= 0) {
        buttons[activeIndex].classList.toggle("is-active", true);
        input.setAttribute("aria-activedescendant", buttons[activeIndex].id);
      }
    } else {
      close();
    }
  }

  function render(query = "") {
    const search = normalisasiFilter(query);
    const matches = [...select.options].filter(option =>
      !option.disabled &&
      (!option.value || normalisasiFilter(option.textContent).includes(search))
    );

    list.replaceChildren();
    buttons = [];
    activeIndex = -1;
    input.removeAttribute("aria-activedescendant");

    matches.forEach((option, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.id = `${list.id}-${index}`;
      button.className = "project-filter-option";
      button.textContent = option.textContent;
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", String(select.multiple
        ? (option.value ? option.selected : ![...select.selectedOptions].some(item => item.value))
        : option.value === select.value));
      button.addEventListener("pointerdown", event => event.preventDefault());
      button.addEventListener("click", () => choose(option));
      buttons.push(button);
      list.appendChild(button);
    });

    if (search && !matches.some(option => option.value)) {
      const empty = document.createElement("p");
      empty.className = "project-filter-empty";
      empty.textContent = "Tidak ada hasil yang cocok.";
      list.appendChild(empty);
    }

    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    position();
  }

  input.addEventListener("focus", () => {
    input.select();
    render();
  });
  input.addEventListener("click", () => {
    if (list.hidden) render();
  });
  input.addEventListener("input", () => {
    if (!input.value && !select.multiple && select.value) {
      select.value = "";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    render(input.value);
  });
  input.addEventListener("blur", () => {
    sync();
    close();
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      sync();
      close();
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (list.hidden) render();
      if (!buttons.length) return;
      const direction = event.key === "ArrowDown" ? 1 : -1;
      activeIndex = activeIndex < 0
        ? (direction === 1 ? 0 : buttons.length - 1)
        : (activeIndex + direction + buttons.length) % buttons.length;
      buttons.forEach((button, index) => {
        button.classList.toggle("is-active", index === activeIndex);
      });
      input.setAttribute("aria-activedescendant", buttons[activeIndex].id);
      buttons[activeIndex].scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && !list.hidden) {
      event.preventDefault();
      if (activeIndex >= 0) buttons[activeIndex].click();
    }
  });

  select.addEventListener("change", sync);
  window.addEventListener("resize", position);
  document.addEventListener("scroll", position, true);
  searchableProyekFilters.set(select, () => {
    sync();
    close();
  });
  sync();
}

initSearchableProyekFilter(kategoriFilter, "kategoriFilterSearch");
initSearchableProyekFilter(partnerFilter, "partnerFilterSearch");
initSearchableProyekFilter(picFilter, "picFilterSearch");

function populateFilter(
  select,
  values,
  placeholder
) {
  if (!select) {
    return;
  }

  const previousValue =
    select.value;

  const uniqueValues = [
    ...new Set(
      values
        .map(value =>
          String(value || "").trim()
        )
        .filter(Boolean)
    )
  ].sort((first, second) =>
    first.localeCompare(second, "id")
  );

  select.replaceChildren(
    new Option(placeholder, "")
  );

  uniqueValues.forEach(value => {
    select.add(
      new Option(value, value)
    );
  });

  select.value =
    uniqueValues.includes(previousValue)
      ? previousValue
      : "";
}

// ======================================================
// FILTER PIC
// ======================================================

function populatePicFilter() {
  if (!picFilter) {
    return;
  }

  const previousValues = new Set(
    [...picFilter.selectedOptions].map(option => option.value)
  );

  const daftarPic =
    new Map();

  allProyek.forEach(item => {
    const picList =
      Array.isArray(item?.pic_list)
        ? item.pic_list
        : [];

    picList.forEach(pic => {
      const id =
        Number(pic?.id);

      const nama =
        String(pic?.nama || "").trim();

      if (
        Number.isInteger(id) &&
        id > 0 &&
        nama
      ) {
        daftarPic.set(
          String(id),
          nama
        );
      }
    });

    if (picList.length === 0) {
      const picIds =
        dapatkanPicIds(item);

      const namaPicList =
        listValue(
          item,
          "nama_pic_list",
          "nama_pic"
        );

      picIds.forEach((id, index) => {
        const nama =
          String(
            namaPicList[index] ||
            `PIC ${id}`
          ).trim();

        daftarPic.set(
          String(id),
          nama
        );
      });
    }
  });

  const options =
    [...daftarPic.entries()]
      .sort((first, second) =>
        first[1].localeCompare(
          second[1],
          "id"
        )
      );

  picFilter.replaceChildren(
    new Option("Semua PIC", "")
  );

  options.forEach(([id, nama]) => {
    picFilter.add(
      new Option(nama, id)
    );
  });

  [...picFilter.options].forEach(option => {
    option.selected = Boolean(option.value) && previousValues.has(option.value);
  });
}

// ======================================================
// BANGUN FILTER
// ======================================================

function buildFilters() {
  populateFilter(
    kategoriFilter,
    allProyek.flatMap(item =>
      proyekFilterHelpers.getCategories(item)
    ),
    "Semua Kategori"
  );

  populateFilter(
    jenisFilter,
    allProyek.map(item =>
      item?.jenis_proyek
    ),
    "Semua Jenis Proyek"
  );

  populateFilter(
    klienFilter,
    allProyek.map(item =>
      item?.perusahaan_klien
    ),
    "Semua Klien"
  );

  populateFilter(
    partnerFilter,
    allProyek.flatMap(item =>
      listValue(
        item,
        "nama_partner_list",
        "nama_partner"
      )
    ),
    "Semua Partner"
  );

  populateFilter(
    statusFilter,
    allProyek.map(item =>
      item?.status_final
    ),
    "Semua Status"
  );

  populatePicFilter();
}

// ======================================================
// TERAPKAN FILTER DASHBOARD KE FORM
// ======================================================

function terapkanFilterUrlKeForm() {
  if (searchInput) {
    searchInput.value =
      dashboardFilters.search;
  }

  const mapping = [
    [
      klasifikasiFilter,
      dashboardFilters.klasifikasi_proyek
    ],
    [
      kategoriFilter,
      dashboardFilters.kategori
    ],
    [
      jenisFilter,
      dashboardFilters.jenis_proyek
    ],
    [
      klienFilter,
      dashboardFilters.klien
    ],
    [
      partnerFilter,
      dashboardFilters.partner
    ],
    [
      statusFilter,
      dashboardFilters.status_final
    ]
  ];

  mapping.forEach(([select, value]) => {
    if (!select) {
      return;
    }

    const found =
      [...select.options].find(option =>
        normalisasiFilter(option.value) ===
        normalisasiFilter(value)
      );

    if (!found && value) {
      select.add(
        new Option(
          value,
          value
        )
      );
    }

    select.value =
      found ? found.value : value;
  });

  if (picFilter) {
    const selectedIds = new Set(dashboardFilters.pic_ids.map(String));
    for (const id of selectedIds) {
      if (![...picFilter.options].some(option => option.value === id)) {
        picFilter.add(new Option(`PIC ID ${id}`, id));
      }
    }
    [...picFilter.options].forEach(option => {
      option.selected = selectedIds.has(option.value);
    });
  }

  searchableProyekFilters.forEach(sync => sync());
}

// ======================================================
// FILTER AKTIF: DASHBOARD + DROPDOWN
// ======================================================

function getActiveProyekFilters() {
  return proyekFilterHelpers.normalize({
    ...dashboardFilters,

    klasifikasi_proyek:
      klasifikasiFilter?.value ??
      dashboardFilters.klasifikasi_proyek,

    search:
      searchInput?.value ??
      dashboardFilters.search,

    kategori:
      kategoriFilter?.value ??
      dashboardFilters.kategori,

    jenis_proyek:
      jenisFilter?.value ??
      dashboardFilters.jenis_proyek,

    klien:
      klienFilter?.value ??
      dashboardFilters.klien,

    partner:
      partnerFilter?.value ??
      dashboardFilters.partner,

    status_final:
      statusFilter?.value ??
      dashboardFilters.status_final,

    pic_ids: picFilter
      ? [...picFilter.selectedOptions].map(option => option.value).filter(Boolean)
      : dashboardFilters.pic_ids
  });
}

// ======================================================
// RESET FILTER
// ======================================================

function resetProyekFilters() {
  dashboardFilters =
    proyekFilterHelpers.normalize({});

  [
    klasifikasiFilter,
    searchInput,
    kategoriFilter,
    jenisFilter,
    klienFilter,
    partnerFilter,
    statusFilter,
    picFilter
  ]
    .filter(Boolean)
    .forEach(element => {
      element.value = "";
    });

  if (picFilter) {
    [...picFilter.options].forEach(option => { option.selected = false; });
  }

  searchableProyekFilters.forEach(sync => sync());

  const url =
    new URL(window.location.href);

  proyekFilterHelpers.parameterKeys
    .forEach(key => {
      url.searchParams.delete(key);
    });

  window.history.replaceState(
    null,
    "",
    url.pathname + url.search + url.hash
  );

  currentPage = 1;

  applyFilter();
}

// ======================================================
// APPLY FILTER
// ======================================================

function applyFilter() {
  const result =
    proyekFilterHelpers.applyFilter(
      allProyek,
      getActiveProyekFilters()
    );

  const totalPages =
    Math.max(
      1,
      Math.ceil(
        result.total / itemsPerPage
      )
    );

  currentPage =
    Math.min(
      Math.max(currentPage, 1),
      totalPages
    );

  const startIndex =
    (currentPage - 1) * itemsPerPage;

  const pageData =
    result.data.slice(
      startIndex,
      startIndex + itemsPerPage
    );

  renderTable(pageData);

  renderPagination(result.total);

  showActiveDashboardFilter(result);

  return result;
}

// ======================================================
// BANNER FILTER AKTIF
// ======================================================

function showActiveDashboardFilter(result) {
  const wrapper =
    proyekTable?.closest(
      ".table-wrapper, .table-wrap"
    ) ??
    proyekTable?.parentElement;

  return proyekFilterHelpers
    .showActiveDashboardFilter(
      result,
      {
        before: wrapper,

        container:
          wrapper?.parentElement,

        onReset:
          resetProyekFilters
      }
    );
}

function renderKlasifikasiProyek(item) {
  const klasifikasi =
    normalisasiFilter(item?.klasifikasi_proyek);

  if (
    !["baru", "perpanjangan"].includes(klasifikasi)
  ) {
    return "";
  }

  const label =
    klasifikasi === "baru"
      ? "Baru"
      : "Perpanjangan";

  return `
    <span
      class="proyek-klasifikasi proyek-klasifikasi-${klasifikasi}"
    >
      ${label}
    </span>
  `;
}
// ======================================================
// RENDER TABEL
// ======================================================

function renderTable(data) {
  if (!proyekTable) {
    return;
  }

  if (data.length === 0) {
    proyekTable.innerHTML = `
      <tr>
        <td
          colspan="12"
          class="empty-state"
        >
          Belum ada proyek yang sesuai.
        </td>
      </tr>
    `;

    return;
  }

  proyekTable.innerHTML =
    data
      .map(item => {
        const kategoriText =
          getKategoriProyek(item);

        const partners =
          listValue(
            item,
            "nama_partner_list",
            "nama_partner"
          );

        const partnerText =
          partners.length > 0
            ? partners
                .map(escapeHTML)
                .join(", ")
            : "-";

        const nilaiProyek =
          projectValue(item);

        const nilaiPartner =
          partnerValue(item);

        const marginNominal =
          nilaiProyek - nilaiPartner;

        const marginPersen =
          nilaiProyek > 0
            ? (
                marginNominal /
                nilaiProyek
              ) * 100
            : 0;

        const status =
          item?.status_final || "-";

        const statusKey =
          normalisasiFilter(status);

        let statusClass =
          "badge-aktif";

        if (
          ["done", "selesai"].includes(statusKey)
        ) {
          statusClass = "badge-done";

        } else if (
          ["cancel", "batal"].includes(statusKey)
        ) {
          statusClass = "badge-cancel";
        }

        const jenisUtama =
          escapeHTML(
            item?.jenis_proyek || "-"
          );

        const jenisText =
          item?.sub_jenis_proyek
            ? `
              ${jenisUtama}
              <div class="sub-text">
                ${escapeHTML(
                  item.sub_jenis_proyek
                )}
              </div>
            `
            : jenisUtama;

        const endDate =
          getTanggalAkhirKlien(item);

        return `
          <tr>
          <td class="proyek-info-cell">
              <div class="proyek-main-name">
                ${renderKlasifikasiProyek(item)}

                ${escapeHTML(
                  item?.nama_proyek || "-"
                )}
              </div>

              ${String(item?.nama_pengadaan ?? "").trim()
                ? `
                  <div
                    class="sub-text"
                    style="font-weight: 400;"
                  >
                    ${escapeHTML(
                      String(item.nama_pengadaan).trim()
                    )}
                  </div>
                `
                : ""}

              <div class="proyek-category-name">
                ${escapeHTML(kategoriText)}
              </div>
            </td>

            <td>
              ${jenisText}
            </td>

            <td>
              ${escapeHTML(
                dapatkanNamaPic(item)
              )}
            </td>

            <td>
              ${escapeHTML(
                item?.perusahaan_klien || "-"
              )}
            </td>

            <td>
              ${partnerText}
            </td>

            <td class="money">
              ${formatRupiah(nilaiProyek)}
            </td>

            <td class="money">
              ${formatRupiah(nilaiPartner)}
            </td>

            <td class="money">
              ${formatRupiah(marginNominal)}
            </td>

            <td class="money">
              ${marginPersen.toFixed(2)}%
            </td>

            <td>
              ${formatTanggal(endDate)}
            </td>

            <td>
              <span class="badge ${statusClass}">
                ${escapeHTML(status)}
              </span>
            </td>

            <td>
              <div class="table-actions">
                <a
                  class="btn-detail"
                  href="/detail-proyek.html?id=${
                    encodeURIComponent(item?.id)
                  }"
                >
                  Detail
                </a>

                <button
                  type="button"
                  class="btn-project-sum"
                  data-project-sum
                  data-project-id="${
                    Number(item?.id)
                  }"
                  data-project-name="${
                    escapeHTML(
                      item?.nama_proyek || "Proyek"
                    )
                  }"
                  aria-haspopup="dialog"
                  aria-controls="projectSumModal"
                  title="Lihat Ringkasan Final"
                >
                  Sum
                </button>

                <button
                  type="button"
                  class="btn-project-log"
                  data-project-log
                  data-project-id="${
                    Number(item?.id)
                  }"
                  data-project-name="${
                    escapeHTML(
                      item?.nama_proyek || "Proyek"
                    )
                  }"
                >
                  Log
                </button>

                <button
                  type="button"
                  class="btn-delete-project"
                  data-delete-project
                  data-project-id="${
                    Number(item?.id)
                  }"
                  data-project-name="${
                    escapeHTML(
                      item?.nama_proyek || "Proyek"
                    )
                  }"
                >
                  Hapus
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
}

// ======================================================
// PAGINATION
// ======================================================

function renderPagination(totalItems) {
  createPagination({
    containerId: "pagination",
    currentPage,
    totalItems,
    itemsPerPage,

    itemLabel: "proyek",

    onPageChange: page => {
      currentPage = page;

      applyFilter();
    },

    onItemsPerPageChange: size => {
      itemsPerPage = size;

      currentPage = 1;

      applyFilter();
    }
  });
}

// ======================================================
// LOAD DATA PROYEK
// ======================================================

async function loadProyek() {
  if (!proyekTable) {
    return;
  }

  try {
    proyekTable.innerHTML = `
      <tr>
        <td
          colspan="12"
          class="empty-state"
        >
          Memuat proyek...
        </td>
      </tr>
    `;

    if (filtersInitialized) {
      dashboardFilters =
        getActiveProyekFilters();
    }

    const response = await fetch(
      "/api/proyek-listing",
      {
        headers: {
          Accept: "application/json"
        },
        credentials: "same-origin",
        cache: "no-store"
      }
    );

    if (response.status === 401) {
      window.location.href =
        "/login.html";

      return;
    }

    const contentType =
      response.headers.get("content-type") ||
      "";

    if (
      !contentType.includes("application/json")
    ) {
      const responseText =
        await response.text();

      throw new Error(
        `Server tidak mengembalikan JSON: ${
          responseText
        }`
      );
    }

    const result =
      await response.json();

    if (!response.ok) {
      throw new Error(
        result.error ||
        "Gagal mengambil proyek"
      );
    }

    allProyek =
      Array.isArray(result)
        ? result
        : Array.isArray(result?.data)
          ? result.data
          : [];

    buildFilters();

    terapkanFilterUrlKeForm();

    filtersInitialized = true;

    applyFilter();

  } catch (error) {
    console.error(
      "ERROR LOAD PROYEK:",
      error
    );

    proyekTable.innerHTML = `
      <tr>
        <td
          colspan="12"
          class="empty-state"
        >
          Gagal mengambil data proyek:
          ${escapeHTML(error.message)}
        </td>
      </tr>
    `;
  }
}

// ======================================================
// EVENT FILTER
// ======================================================

[
  klasifikasiFilter,
  searchInput,
  kategoriFilter,
  jenisFilter,
  klienFilter,
  partnerFilter,
  statusFilter,
  picFilter
]
  .filter(Boolean)
  .forEach(element => {
    const eventName =
      element === searchInput
        ? "input"
        : "change";

    element.addEventListener(
      eventName,
      () => {
        currentPage = 1;

        applyFilter();
      }
    );
  });

// ======================================================
// ACTIVITY LOG PROYEK
// ======================================================

const activityLogModal =
  document.getElementById(
    "activityLogModal"
  );

const activityLogProjectName =
  document.getElementById(
    "activityLogProjectName"
  );

const activityLogLoading =
  document.getElementById(
    "activityLogLoading"
  );

const activityLogEmpty =
  document.getElementById(
    "activityLogEmpty"
  );

const activityLogList =
  document.getElementById(
    "activityLogList"
  );

const activityLogTotal =
  document.getElementById(
    "activityLogTotal"
  );

function formatTanggalLog(value) {
  if (!value) {
    return "-";
  }

  const tanggal =
    new Date(value);

  if (
    Number.isNaN(tanggal.getTime())
  ) {
    return "-";
  }

  return new Intl.DateTimeFormat(
    "id-ID",
    {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }
  ).format(tanggal);
}

function namaPenggunaLog(item) {
  const nama =
    item.dibuat_oleh ||
    item.nama_user ||
    item.user_nama ||
    item.user_name ||
    item.nama_pic ||
    item.username ||
    item.email;

  return String(
    nama || "Sistem"
  ).trim();
}

function tutupActivityLog() {
  if (!activityLogModal) {
    return;
  }

  activityLogModal.classList.remove(
    "is-open"
  );

  activityLogModal.setAttribute(
    "aria-hidden",
    "true"
  );

  document.body.classList.remove(
    "activity-modal-open"
  );
}

function bukaModalActivityLog() {
  if (!activityLogModal) {
    return;
  }

  activityLogModal.classList.add(
    "is-open"
  );

  activityLogModal.setAttribute(
    "aria-hidden",
    "false"
  );

  document.body.classList.add(
    "activity-modal-open"
  );
}

function renderActivityLog(items) {
  if (!activityLogList) {
    return;
  }

  activityLogTotal.textContent =
    `${items.length} aktivitas`;

  if (items.length === 0) {
    activityLogEmpty.hidden = false;

    activityLogList.innerHTML = "";

    return;
  }

  activityLogEmpty.hidden = true;

  activityLogList.innerHTML =
    items
      .map(item => {
        const nilaiLama =
          item.nilai_lama ?? "";

        const nilaiBaru =
          item.nilai_baru ?? "";

        const adaPerubahanNilai =
          String(nilaiLama).trim() ||
          String(nilaiBaru).trim();

        return `
          <article class="activity-log-item">
            <span class="activity-log-dot"></span>

            <div class="activity-log-card">
              <div class="activity-log-top">
                <p class="activity-log-description">
                  ${escapeHTML(
                    item.deskripsi ||
                    "Aktivitas proyek"
                  )}
                </p>

                <time class="activity-log-date">
                  ${escapeHTML(
                    formatTanggalLog(
                      item.created_at
                    )
                  )}
                </time>
              </div>

              <div class="activity-log-meta">
                <span class="activity-log-chip">
                  ${escapeHTML(
                    item.aktivitas ||
                    "AKTIVITAS"
                  )}
                </span>

                <span class="activity-log-chip">
                  ${escapeHTML(
                    item.modul ||
                    "PROYEK"
                  )}
                </span>

                ${
                  item.field_name
                    ? `
                      <span class="activity-log-chip">
                        ${escapeHTML(
                          item.field_name
                        )}
                      </span>
                    `
                    : ""
                }
              </div>

              <div class="activity-log-user">
                Oleh:
                ${escapeHTML(
                  namaPenggunaLog(item)
                )}
              </div>

              ${
                adaPerubahanNilai
                  ? `
                    <div class="activity-log-change">
                      <div class="activity-log-value">
                        ${escapeHTML(
                          String(
                            nilaiLama || "-"
                          )
                        )}
                      </div>

                      <div class="activity-log-arrow">
                        →
                      </div>

                      <div class="activity-log-value">
                        ${escapeHTML(
                          String(
                            nilaiBaru || "-"
                          )
                        )}
                      </div>
                    </div>
                  `
                  : ""
              }
            </div>
          </article>
        `;
      })
      .join("");
}

async function loadActivityLogProyek(
  proyekId,
  namaProyek
) {
  if (
    !Number.isInteger(proyekId) ||
    proyekId <= 0
  ) {
    window.alert(
      "ID proyek tidak valid."
    );

    return;
  }

  activityLogProjectName.textContent =
    namaProyek || "Proyek";

  activityLogLoading.hidden = false;

  activityLogEmpty.hidden = true;

  activityLogList.innerHTML = "";

  activityLogTotal.textContent =
    "Memuat...";

  bukaModalActivityLog();

  try {
    const response = await fetch(
      `/api/proyek/${
        encodeURIComponent(proyekId)
      }/activity-log`,
      {
        headers: {
          Accept: "application/json"
        },
        credentials: "same-origin"
      }
    );

    const result =
      await response.json();

    if (!response.ok) {
      throw new Error(
        result.error ||
        "Gagal mengambil activity log"
      );
    }

    activityLogProjectName.textContent =
      result.proyek?.nama_proyek ||
      namaProyek ||
      "Proyek";

    renderActivityLog(
      Array.isArray(result.data)
        ? result.data
        : []
    );

  } catch (error) {
    console.error(
      "ERROR LOAD ACTIVITY LOG:",
      error
    );

    activityLogEmpty.hidden = false;

    activityLogEmpty.textContent =
      error.message;

    activityLogTotal.textContent =
      "Gagal dimuat";

  } finally {
    activityLogLoading.hidden = true;
  }
}

// ======================================================
// KLIK TOMBOL LOG PROYEK
// ======================================================

proyekTable?.addEventListener("click", event => {
  const tombol =
    event.target.closest("[data-project-log]");

  if (!tombol) return;

  event.preventDefault();

  const proyekId =
    Number(tombol.dataset.projectId);

  const namaProyek =
    tombol.dataset.projectName || "Proyek";

  loadActivityLogProyek(
    proyekId,
    namaProyek
  );
});

// ======================================================
// TUTUP MODAL LOG
// ======================================================

document
  .querySelectorAll(
    "[data-close-activity-log]"
  )
  .forEach(button => {
    button.addEventListener(
      "click",
      tutupActivityLog
    );
  });

document.addEventListener(
  "keydown",
  event => {
    if (
      event.key === "Escape" &&
      activityLogModal
        ?.classList
        .contains("is-open")
    ) {
      tutupActivityLog();
    }
  }
);

// ======================================================
// HAPUS PROYEK
// ======================================================



// ======================================================
// HAPUS PROYEK DENGAN MODAL
// ======================================================

(() => {
  "use strict";

  const modal =
    document.getElementById(
      "deleteProjectModal"
    );

  const table =
    document.getElementById(
      "proyekTable"
    );

  if (!modal || !table) {
    return;
  }

  const $delete = id =>
    document.getElementById(id);

  const title =
    $delete("deleteProjectTitle");

  const projectBox =
    $delete("deleteProjectBox");

  const projectName =
    $delete("deleteProjectName");

  const intro =
    $delete("deleteProjectIntro");

  const verification =
    $delete("deleteProjectVerification");

  const input =
    $delete("deleteProjectInput");

  const errorBox =
    $delete("deleteProjectError");

  const successBox =
    $delete("deleteProjectSuccess");

  const next =
    $delete("deleteProjectNext");

  const back =
    $delete("deleteProjectBack");

  const cancel =
    $delete("deleteProjectCancel");

  const submit =
    $delete("deleteProjectSubmit");

  const done =
    $delete("deleteProjectDone");

  const form =
    $delete("deleteProjectForm");

  const closeButtons =
    modal.querySelectorAll(
      "[data-close-delete-project]"
    );

  let selected = null;
  let busy = false;
  let phase = "intro";

  // ====================================================
  // VALIDASI KONFIRMASI
  // ====================================================

  function validText() {
    return (
      input.value
        .trim()
        .toUpperCase() === "HAPUS"
    );
  }

  // ====================================================
  // PESAN ERROR
  // ====================================================

  function clearError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }

  // ====================================================
  // STATUS PROSES
  // ====================================================

  function setBusy(value) {
    busy = value;

    modal.setAttribute(
      "aria-busy",
      String(value)
    );

    closeButtons.forEach(button => {
      button.disabled = value;
    });

    next.disabled =
      value || !selected;

    back.disabled = value;
    input.disabled = value;

    submit.disabled =
      value ||
      !selected ||
      !validText();

    submit.textContent =
      value
        ? "Menghapus…"
        : "Ya, hapus proyek";

    if (
      selected?.trigger?.isConnected
    ) {
      selected.trigger.disabled =
        value;
    }
  }

  // ====================================================
  // TAHAP MODAL
  // ====================================================

  function showPhase(value) {
    phase = value;

    clearError();

    title.textContent =
      value === "success"
        ? "Proyek berhasil dihapus"
        : (
            value === "confirm"
              ? "Konfirmasi penghapusan"
              : "Hapus proyek?"
          );

    projectBox.hidden =
      value === "success";

    intro.hidden =
      value !== "intro";

    verification.hidden =
      value !== "confirm";

    successBox.hidden =
      value !== "success";

    next.hidden =
      value !== "intro";

    back.hidden =
      value !== "confirm";

    submit.hidden =
      value !== "confirm";

    cancel.hidden =
      value === "success";

    done.hidden =
      value !== "success";

    setBusy(false);

    if (value === "confirm") {
      input.focus();
    }

    if (value === "success") {
      done.focus();
    }
  }

 // ====================================================
// BUKA MODAL HAPUS
// ====================================================

table.addEventListener(
  "click",
  event => {
    const trigger =
      event.target.closest(
        "[data-delete-project]"
      );

    if (!trigger) {
      return;
    }

    // Cegah submit form atau navigasi dari tombol.
    event.preventDefault();

    // Hentikan klik sebelum diterima handler hapus lain.
    event.stopImmediatePropagation();

    if (busy) {
      return;
    }

    const id =
      Number(
        trigger.dataset.projectId
      );

    const validId =
      Number.isInteger(id) &&
      id > 0;

    selected =
      validId
        ? {
            id,

            name:
              trigger.dataset.projectName ||
              "Proyek",

            trigger
          }
        : null;

    // Selalu mulai dari konfirmasi awal.
    input.value = "";

    projectName.textContent =
      trigger.dataset.projectName ||
      "Proyek";

    showPhase("intro");

    if (!modal.open) {
      modal.showModal();
    }

    document.body.classList.add(
      "project-delete-open"
    );

    if (!validId) {
      showError(
        "ID proyek tidak valid. " +
        "Muat ulang daftar proyek."
      );
    }
  },

  // Capture: dijalankan sebelum event klik biasa.
  true
);

  // ====================================================
  // LANJUT KE KONFIRMASI
  // ====================================================

  next.addEventListener(
    "click",
    () => {
      if (!selected || busy) {
        return;
      }

      showPhase("confirm");
    }
  );

  // ====================================================
  // KEMBALI KE TAHAP AWAL
  // ====================================================

  back.addEventListener(
    "click",
    () => {
      if (busy) {
        return;
      }

      input.value = "";

      showPhase("intro");

      next.focus();
    }
  );

  // ====================================================
  // AKTIFKAN TOMBOL SETELAH MENGETIK HAPUS
  // ====================================================

  input.addEventListener(
    "input",
    () => {
      submit.disabled =
        busy ||
        !selected ||
        !validText();

      clearError();
    }
  );

  // ====================================================
  // TUTUP MODAL
  // ====================================================

  closeButtons.forEach(button => {
    button.addEventListener(
      "click",
      () => {
        if (!busy) {
          modal.close();
        }
      }
    );
  });

  // Tunggu proses selesai sebelum modal ditutup.
  modal.addEventListener(
    "cancel",
    event => {
      if (busy) {
        event.preventDefault();
      }
    }
  );

  modal.addEventListener(
    "close",
    () => {
      document.body.classList.remove(
        "project-delete-open"
      );

      input.value = "";
      selected = null;
    }
  );

  // ====================================================
  // SUBMIT PENGHAPUSAN
  // ====================================================

  form.addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      if (
        busy ||
        !selected ||
        phase !== "confirm"
      ) {
        return;
      }

      if (!validText()) {
        showError(
          "Ketik HAPUS untuk melanjutkan penghapusan."
        );

        input.focus();

        return;
      }

      const project = selected;

      clearError();
      setBusy(true);

      let deleted = false;

      try {
        const response =
          await fetch(
            `/api/proyek/${
              encodeURIComponent(project.id)
            }`,
            {
              method: "DELETE",

              headers: {
                Accept:
                  "application/json"
              },

              credentials:
                "same-origin"
            }
          );

        if (response.status === 401) {
          throw new Error(
            "Sesi berakhir. " +
            "Silakan login kembali."
          );
        }

        let result = {};

        // HTTP 204 tidak mempunyai response body.
        if (response.status !== 204) {
          const type =
            response.headers.get(
              "content-type"
            ) || "";

          if (
            !type.includes(
              "application/json"
            )
          ) {
            throw new Error(
              "Server tidak mengembalikan JSON " +
              `(HTTP ${response.status}).`
            );
          }

          result =
            await response.json();
        }

        if (
          !response.ok ||
          result?.success === false ||
          result?.error
        ) {
          throw new Error(
            result?.error ||
            result?.message ||
            "Gagal menghapus proyek."
          );
        }

        deleted = true;

        successBox.textContent =
          `Proyek “${project.name}” berhasil dihapus.`;

        showPhase("success");

      } catch (error) {
        showError(
          error.message ||
          (
            "Gagal menghapus proyek. " +
            "Silakan coba lagi."
          )
        );

      } finally {
        setBusy(false);
      }

      // Perbarui daftar setelah penghapusan berhasil.
      if (deleted) {
        currentPage = 1;

        try {
          await loadProyek();

        } catch {
          if (
            selected === project &&
            phase === "success"
          ) {
            successBox.textContent =
              `Proyek “${project.name}” berhasil dihapus. ` +
              "Muat ulang halaman untuk memperbarui daftar.";
          }
        }
      }
    }
  );
})();



// ======================================================
// MODAL SUM — RINGKASAN FINAL PROYEK
// ======================================================

(() => {
  "use strict";

  const table =
    document.getElementById(
      "proyekTable"
    );

  const modal =
    document.getElementById(
      "projectSumModal"
    );

  if (!table || !modal) {
    return;
  }

  const projectName =
    document.getElementById(
      "projectSumName"
    );

  const status =
    document.getElementById(
      "projectSumStatus"
    );

  const content =
    document.getElementById(
      "projectSumContent"
    );

  const retry =
    document.getElementById(
      "projectSumRetry"
    );

  let requestId = 0;
  let controller = null;

  let selectedId = null;
  let selectedName = "Proyek";

  // ====================================================
  // STATUS MODAL
  // ====================================================

  function setStatus(text, state) {
    status.textContent = text;

    status.dataset.state = state;
  }

  // ====================================================
  // MEMUAT JSON API
  // ====================================================

  async function fetchSumJSON(
    url,
    signal
  ) {
    const response = await fetch(
      url,
      {
        credentials:
          "same-origin",

        cache:
          "no-store",

        headers: {
          Accept:
            "application/json"
        },

        signal
      }
    );

    if (response.status === 401) {
      throw new Error(
        "Sesi berakhir. Silakan login kembali."
      );
    }

    const contentType =
      response.headers.get(
        "content-type"
      ) || "";

    if (
      !contentType.includes(
        "application/json"
      )
    ) {
      throw new Error(
        "Response API bukan JSON " +
        `(HTTP ${response.status}).`
      );
    }

    const data =
      await response.json();

    if (
      !response.ok ||
      data?.success === false ||
      data?.error
    ) {
      throw new Error(
        data?.error ||
        data?.message ||
        (
          "Gagal memuat data " +
          `(HTTP ${response.status}).`
        )
      );
    }

    return data;
  }

  // ====================================================
  // MENAMPILKAN RINGKASAN FINAL
  // ====================================================

  function renderSum(text) {
    content.replaceChildren();

    // Semua data sudah terisi.
    if (text === "Lengkap") {
      setStatus(
        "Lengkap",
        "success"
      );

      const message =
        document.createElement(
          "div"
        );

      message.className =
        "project-sum-success";

      message.textContent =
        "✓ Seluruh data Ringkasan Final sudah terisi.";

      content.append(message);

      return;
    }

    if (
      !text.startsWith(
        "Belum lengkap\n"
      )
    ) {
      throw new Error(
        text ||
        "Ringkasan Final belum tersedia."
      );
    }

    // Ambil daftar data yang masih kosong.
    const lines =
      text
        .split("\n")
        .slice(1)
        .filter(Boolean);

    setStatus(
      `${lines.length} data belum lengkap`,
      "warning"
    );

    const list =
      document.createElement(
        "ul"
      );

    list.className =
      "project-sum-list";

    lines.forEach(line => {
      const item =
        document.createElement(
          "li"
        );

      const separator =
        line.indexOf(":");

      const label =
        document.createElement(
          "strong"
        );

      const value =
        document.createElement(
          "span"
        );

      label.textContent =
        separator < 0
          ? line
          : line.slice(
              0,
              separator
            );

      value.textContent =
        separator < 0
          ? "Belum diisi"
          : line
              .slice(separator + 1)
              .trim();

      item.append(
        label,
        value
      );

      list.append(item);
    });

    content.append(list);
  }

  // ====================================================
  // MEMUAT DATA PROYEK YANG DIPILIH
  // ====================================================

  async function loadProjectSum() {
    const currentRequest =
      ++requestId;

    // Batalkan pemuatan proyek sebelumnya.
    controller?.abort();

    const activeController =
      new AbortController();

    controller =
      activeController;

    let timedOut = false;

    const timeout =
      setTimeout(
        () => {
          timedOut = true;

          activeController.abort();
        },
        30000
      );

    projectName.textContent =
      selectedName;

    content.replaceChildren();

    retry.hidden = true;

    setStatus(
      "Memeriksa kelengkapan data…",
      "loading"
    );

    modal.setAttribute(
      "aria-busy",
      "true"
    );

    try {
      const helper =
        window.BisboardSummaryFinal;

      if (!helper) {
        throw new Error(
          "Fungsi Ringkasan Final belum tersedia. " +
          "Periksa pemuatan summary.js."
        );
      }

      const id =
        encodeURIComponent(
          selectedId
        );

      const [
        detail,
        tasks,
        rentals,
        rentalTerms
      ] = await Promise.all([
        fetchSumJSON(
          `/api/proyek/${id}/detail`,
          activeController.signal
        ),

        fetchSumJSON(
          `/api/proyek/${id}/task-list`,
          activeController.signal
        ),

        fetchSumJSON(
          "/api/proyek-sewa",
          activeController.signal
        ),

        fetchSumJSON(
          "/api/pendapatan/sewa/detail",
          activeController.signal
        )
      ]);

      // Abaikan respons lama atau modal yang sudah ditutup.
      if (
        currentRequest !== requestId ||
        !modal.open
      ) {
        return;
      }

      const listing =
        allProyek.find(
          item =>
            Number(item.id) ===
            selectedId
        ) || {};

      // Gunakan perhitungan yang sama dengan halaman Summary.
      const row =
        helper.normalizeProject(
          listing,
          detail,

          helper.collection(
            tasks
          ),

          helper.collection(
            rentals
          ),

          helper.collection(
            rentalTerms
          )
        );

      projectName.textContent =
        row.nama ||
        selectedName;

      renderSum(
        helper.finalSummary(row)
      );

    } catch (error) {
      if (
        currentRequest !== requestId ||
        !modal.open
      ) {
        return;
      }

      activeController.abort();

      setStatus(
        "Ringkasan gagal dimuat",
        "error"
      );

      const message =
        document.createElement(
          "p"
        );

      message.className =
        "project-sum-error";

      message.textContent =
        timedOut
          ? (
              "Pemuatan data terlalu lama. " +
              "Silakan coba lagi."
            )
          : error.message;

      content.replaceChildren(
        message
      );

      retry.hidden = false;

    } finally {
      clearTimeout(timeout);

      if (
        currentRequest === requestId
      ) {
        modal.setAttribute(
          "aria-busy",
          "false"
        );

        controller = null;
      }
    }
  }

  // ====================================================
  // KLIK TOMBOL SUM
  // ====================================================

  table.addEventListener(
    "click",
    event => {
      const button =
        event.target.closest(
          "[data-project-sum]"
        );

      if (!button) {
        return;
      }

      const id =
        Number(
          button.dataset.projectId
        );

      if (
        !Number.isInteger(id) ||
        id <= 0
      ) {
        return;
      }

      selectedId = id;

      selectedName =
        button.dataset.projectName ||
        "Proyek";

      if (!modal.open) {
        modal.showModal();
      }

      document.body.classList.add(
        "project-sum-open"
      );

      loadProjectSum();
    }
  );

  // ====================================================
  // TUTUP MODAL
  // ====================================================

  modal
    .querySelectorAll(
      "[data-close-project-sum]"
    )
    .forEach(button => {
      button.addEventListener(
        "click",
        () => modal.close()
      );
    });

  // Tombol Escape ditangani otomatis oleh dialog.
  modal.addEventListener(
    "close",
    () => {
      requestId++;

      controller?.abort();

      controller = null;

      modal.setAttribute(
        "aria-busy",
        "false"
      );

      document.body.classList.remove(
        "project-sum-open"
      );
    }
  );

  // ====================================================
  // COBA LAGI
  // ====================================================

  retry.addEventListener(
    "click",
    loadProjectSum
  );
})();
// ======================================================
// START
// ======================================================

loadProyek();
