const params =
  new URLSearchParams(window.location.search);

const proyekId =
  params.get("id");


let detailData = null;
let detailProjectTaskData = [];
let activeTaskDetailId = null;
let activePartnerTerminId = null;
let activePartnerId = null;
let activePartnerDokumenId = null;
let modeTerminKlien = null;
let editKategoriDipilih = [];
let activeDokumenEditId = null;
let activePartnerDokumenUploadId = null;
let activePartnerDokumenEditId = null;

// Dialog native juga ditutup lewat tombol di dalam dialog.
document.addEventListener("cancel", event => {
  if (event.target.matches?.("dialog")) event.preventDefault();
}, true);

// ======================================================
// FORMAT
// ======================================================

function rupiah(value) {

  const number =
    Number(value || 0);

  return new Intl.NumberFormat(
    "id-ID",
    {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }
  ).format(number);

}

function angka(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return 0;
  }

  const hasil =
    Number(value);

  return Number.isFinite(hasil)
    ? hasil
    : 0;
}

function tanggal(value) {

  if (!value) return "-";

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "-";
  }

  const hari =
    String(
      date.getDate()
    ).padStart(2, "0");

  const bulan =
    String(
      date.getMonth() + 1
    ).padStart(2, "0");

  const tahun =
    date.getFullYear();

  return `${hari}/${bulan}/${tahun}`;
}

function tanggalInput(value) {

  if (!value) return "";

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "";
  }

  const tahun =
    date.getFullYear();

  const bulan =
    String(
      date.getMonth() + 1
    ).padStart(2, "0");

  const hari =
    String(
      date.getDate()
    ).padStart(2, "0");

  return `${tahun}-${bulan}-${hari}`;
}

// ======================================================
// FORMAT TEKS TASK
// Mempertahankan Enter dan baris kosong
// ======================================================

function escapeTaskHtml(value) {

  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

}

// ======================================================
// NORMALISASI CATATAN TASK
// ======================================================

function normalisasiCatatanTaskDetail(value) {
  let teks = String(value ?? "")
    .replace(/\r\n?/g, "\n");

  const entitas = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    bull: "•",
    hellip: "…",
    ndash: "–",
    mdash: "—"
  };

  // Mendukung tag asli dan tag yang sudah ter-encode.

  for (let i = 0; i < 3; i++) {
    const hasil = teks.replace(
      /&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|bull|hellip|ndash|mdash);/gi,
      (seluruh, kode) => {
        const key = kode.toLowerCase();

        if (key[0] !== "#") {
          return entitas[key];
        }

        const nilai = key.startsWith("#x")
          ? parseInt(key.slice(2), 16)
          : parseInt(key.slice(1), 10);

        return (
          nilai > 0 &&
          nilai <= 0x10ffff &&
          !(nilai >= 0xd800 && nilai <= 0xdfff)
        )
          ? String.fromCodePoint(nilai)
          : "�";
      }
    );

    if (hasil === teks) break;

    teks = hasil;
  }

  return teks
    .replace(/<!--[\s\S]*?-->/g, "")

    .replace(
      /<(script|style|iframe|object|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      ""
    )

    .replace(
      /<\/(?:div|p|li|h[1-6]|section|article|blockquote|pre|tr)\s*>[ \t]*<(?:div|p|li|h[1-6]|section|article|blockquote|pre|tr)\b[^>]*>/gi,
      "\n"
    )

    .replace(/<br\b[^>]*>/gi, "\n")

    .replace(
      /<\/(?:div|p|li|ul|ol|h[1-6]|section|article|blockquote|pre|tr)\s*>/gi,
      "\n"
    )

    .replace(
      /<(?:div|p|li|ul|ol|h[1-6]|section|article|blockquote|pre|tr)\b[^>]*>/gi,
      "\n"
    )

    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/\u00a0/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}


// ======================================================
// NILAI MEDIA PENGADAAN KLIEN
// ======================================================

function mediaPengadaanKlienTampil(klien) {
  return String(
    klien?.metode_pengadaan ??
    klien?.media_pengadaan ??
    klien?.model_pengadaan ??
    ""
  ).trim();
}

function formatTaskNote(value) {
  const catatan = normalisasiCatatanTaskDetail(value)
    .split("\n")
    .map(baris => baris.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return catatan
    ? escapeTaskHtml(catatan)
    : "-";
}

// ======================================================
// CATATAN TASK - RINGKAS DAN SELENGKAPNYA
// ======================================================
function buatCatatanTaskDetail(value, taskId) {
const catatan = normalisasiCatatanTaskDetail(value);

  if (!catatan) {
    return `<span class="task-note-empty">-</span>`;
  }

  const batasKarakter = 200;
  const catatanAman = escapeTaskHtml(catatan);

  if (catatan.length <= batasKarakter) {
    return `<div class="task-note-text">${catatanAman}</div>`;
  }

  const id = Number(taskId);

  const catatanRingkas = escapeTaskHtml(
    catatan.substring(0, batasKarakter).trimEnd()
  );

  return `
    <div
      class="task-note-wrapper"
      id="taskNoteWrapper-${id}"
    >
      <div
        class="task-note-text task-note-short"
        id="taskNoteShort-${id}"
      >${catatanRingkas}...</div>

      <div
        class="task-note-text task-note-full"
        id="taskNoteFull-${id}"
        hidden
      >${catatanAman}</div>

      <button
        type="button"
        class="task-note-toggle"
        id="taskNoteButton-${id}"
        aria-expanded="false"
        onclick="toggleCatatanTaskDetail(${id})"
      >
        Lihat selengkapnya ↓
      </button>
    </div>
  `;
}

window.toggleCatatanTaskDetail = function (taskId) {
  const shortElement = document.getElementById(
    `taskNoteShort-${taskId}`
  );

  const fullElement = document.getElementById(
    `taskNoteFull-${taskId}`
  );

  const button = document.getElementById(
    `taskNoteButton-${taskId}`
  );

  if (!shortElement || !fullElement || !button) {
    return;
  }

  const buka = fullElement.hidden;

  shortElement.hidden = buka;
  fullElement.hidden = !buka;

  button.setAttribute("aria-expanded", String(buka));

  button.textContent = buka
    ? "Tampilkan lebih sedikit ↑"
    : "Lihat selengkapnya ↓";
};

// ======================================================
// FORMAT LAST UPDATE
// Contoh: Senin, 19 Januari 2026 14:30
// ======================================================

function formatLastUpdate(value) {
  if (!value) {
    return "-";
  }

  const date =
    new Date(value);


  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "-";
  }


  const namaHari = [
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu"
  ];


  const namaBulan = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember"
  ];


  const hari =
    namaHari[
      date.getDay()
    ];


  const tanggal =
    String(
      date.getDate()
    ).padStart(2, "0");


  const bulan =
    namaBulan[
      date.getMonth()
    ];


  const tahun =
    date.getFullYear();


  const jam =
    String(
      date.getHours()
    ).padStart(2, "0");


  const menit =
    String(
      date.getMinutes()
    ).padStart(2, "0");


  return (
    `${hari}, ${tanggal} ` +
    `${bulan} ${tahun} ` +
    `${jam}:${menit}`
  );
}
// ======================================================
// ESCAPE HTML
// ======================================================

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ======================================================
// FORMAT INPUT NOMINAL
// ======================================================

function ambilAngkaNominal(value) {
  return String(value ?? "")
    .replace(/[^\d]/g, "");
}

function formatInputNominal(value) {
  const angka =
    ambilAngkaNominal(value);

  if (!angka) {
    return "";
  }

  const number =
    Number(angka);

  return Number.isFinite(number)
    ? new Intl.NumberFormat(
        "id-ID",
        {
          maximumFractionDigits: 0
        }
      ).format(number)
    : "";
}

// ======================================================
// FORMAT NOMINAL DARI DATABASE
// PostgreSQL NUMERIC dapat mengirim 1200000.000
// ======================================================

function formatNominalDatabase(
  value
) {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return "";
  }

  /*
   * Number("1200000.000")
   * menghasilkan 1200000.
   *
   * Jadi .000 dari PostgreSQL tidak dianggap
   * sebagai separator ribuan.
   */
  const number =
    Number(value);

  if (!Number.isFinite(number)) {
    return "";
  }

  return new Intl.NumberFormat(
    "id-ID",
    {
      maximumFractionDigits: 0
    }
  ).format(number);
}

function nominalOrNull(value) {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const angka =
    ambilAngkaNominal(value);

  if (!angka) {
    return null;
  }

  const number =
    Number(angka);

  return Number.isFinite(number)
    ? number
    : null;
}


function isInputNominal(element) {
  if (
    !element ||
    element.tagName !== "INPUT"
  ) {
    return false;
  }

  return element.matches(`
    #editNilaiSubmitKlien,
    #editNilaiNego1Klien,
    #editNilaiNego2Klien,
    #editNilaiNego3Klien,
    #nominalTermin,
    .edit-partner-submit,
    .edit-partner-nego1,
    .edit-partner-nego2,
    .edit-partner-nego3
  `);
}

function setNilaiNominal(
  inputOrId,
  value
) {

  const input =
    typeof inputOrId === "string"
      ? document.getElementById(inputOrId)
      : inputOrId;


  if (!input) {
    return;
  }


  input.type = "text";
  input.inputMode = "numeric";
  input.autocomplete = "off";

  input.classList.add(
    "input-rupiah"
  );


  // Jika null / kosong
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {

    input.value = "";

    return;
  }


  /*
   * PENTING:
   *
   * Nilai dari PostgreSQL NUMERIC bisa datang seperti:
   *
   * 878000000.000
   *
   * Number() mengubahnya menjadi:
   *
   * 878000000
   *
   * sehingga .000 dari decimal database
   * TIDAK dianggap sebagai ribuan.
   */

  const nilaiDatabase =
    Number(value);


  if (
    !Number.isFinite(nilaiDatabase)
  ) {

    input.value = "";

    return;
  }


  input.value =
    new Intl.NumberFormat(
      "id-ID",
      {
        maximumFractionDigits: 0
      }
    ).format(
      nilaiDatabase
    );

}

// ======================================================
// FORMAT OTOMATIS SAAT DIKETIK
// ======================================================

document.addEventListener(
  "focusin",
  event => {
    const input =
      event.target;

    if (!isInputNominal(input)) {
      return;
    }

    input.type =
      "text";

    input.inputMode =
      "numeric";

    input.autocomplete =
      "off";
  }
);

document.addEventListener(
  "input",
  event => {
    const input =
      event.target;

    if (!isInputNominal(input)) {
      return;
    }

    input.value =
      formatInputNominal(
        input.value
      );

    const posisiAkhir =
      input.value.length;

    if (
      typeof input.setSelectionRange ===
      "function"
    ) {
      input.setSelectionRange(
        posisiAkhir,
        posisiAkhir
      );
    }
  }
);

// =====================================================
// CACHE MASTER DOKUMEN
// =====================================================

let masterDokumenData = [];

let masterDokumenPromise =
  null;


// =====================================================
// AMBIL DATA MASTER DOKUMEN
// =====================================================

async function ambilMasterDokumenData(
  forceReload = false
) {

  if (
    !forceReload &&
    masterDokumenData.length > 0
  ) {
    return masterDokumenData;
  }


  if (
    !forceReload &&
    masterDokumenPromise
  ) {
    return masterDokumenPromise;
  }


  masterDokumenPromise =
    fetch(
      "/api/master-dokumen",
      {
        credentials:
          "include",

        headers: {
          Accept:
            "application/json"
        },

        cache:
          "no-store"
      }
    )
      .then(
        async response => {

          const data =
            await response.json();


          if (!response.ok) {

            throw new Error(
              data.error ||
              "Gagal mengambil master dokumen"
            );

          }


          if (!Array.isArray(data)) {

            throw new Error(
              "Format master dokumen tidak valid"
            );

          }


          masterDokumenData =
            data;


          return data;

        }
      )
      .catch(
        error => {

          masterDokumenPromise =
            null;


          throw error;

        }
      );


  return masterDokumenPromise;

}

// =====================================================
// AMBIL KODE MASTER DOKUMEN
// =====================================================

function ambilKodeMasterDokumen(
  item
) {

  return String(
    item?.kode_dokumen ||
    item?.kode ||
    item?.name ||
    ""
  ).trim();

}


// =====================================================
// AMBIL DESKRIPSI MASTER DOKUMEN
// =====================================================

function ambilDeskripsiMasterDokumen(
  item
) {

  return String(
    item?.deskripsi ||
    item?.nama_dokumen ||
    item?.nama ||
    ""
  ).trim();

}


// =====================================================
// CARI DESKRIPSI BERDASARKAN KODE
// =====================================================

function cariDeskripsiDokumen(
  kodeDokumen
) {

  const kodeNormal =
    String(
      kodeDokumen || ""
    )
      .trim()
      .toLowerCase();


  if (!kodeNormal) {
    return "";
  }


  const master =
    masterDokumenData.find(
      item => {

        const kodeMaster =
          ambilKodeMasterDokumen(
            item
          )
            .toLowerCase();


        return (
          kodeMaster ===
          kodeNormal
        );

      }
    );


  return master
    ? ambilDeskripsiMasterDokumen(
        master
      )
    : "";

}


// =====================================================
// FORMAT KODE - DESKRIPSI
// =====================================================

function formatNamaDokumenDetail(
  namaDokumen,
  deskripsiDokumen = ""
) {

  const nama =
    String(
      namaDokumen || ""
    ).trim();


  if (!nama) {
    return "-";
  }


  /*
   * Jika data lama sudah berbentuk
   * "KODE - Deskripsi", ambil bagian
   * kode untuk mencari master.
   */
  const kode =
    nama.includes(" - ")
      ? nama.split(" - ")[0].trim()
      : nama;


  const deskripsiDariData =
    String(
      deskripsiDokumen || ""
    ).trim();


  const deskripsi =
    deskripsiDariData ||
    cariDeskripsiDokumen(
      kode
    );


  if (!deskripsi) {
    return nama;
  }


  /*
   * Hindari hasil:
   * BAST - Berita... - Berita...
   */
  const namaNormal =
    nama.toLowerCase();


  const deskripsiNormal =
    deskripsi.toLowerCase();


  if (
    namaNormal.includes(
      deskripsiNormal
    )
  ) {
    return nama;
  }


  return (
    `${kode} - ${deskripsi}`
  );

}

// =====================================================
// EDIT KATEGORI — PENCARIAN
// Menggunakan editKategoriDipilih yang sudah ada.
// =====================================================

let editKategoriSearchUI = null;

function initEditKategoriSearch() {
  if (editKategoriSearchUI) {
    return editKategoriSearchUI;
  }

  const select = document.getElementById(
    "editKategoriSelect"
  );

  if (!select) {
    return null;
  }

  // ===================================================
  // STYLE
  // ===================================================

  if (
    !document.getElementById(
      "edit-kategori-search-style"
    )
  ) {
    const style = document.createElement("style");

    style.id = "edit-kategori-search-style";

    style.textContent = `
      .edit-kategori-search {
        position: relative;
        width: 100%;
        min-width: 0;
      }

      .edit-kategori-search-input {
        box-sizing: border-box;
        width: 100%;
        padding: 10px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        background: #fff;
        color: #172033;
        font: inherit;
      }

      .edit-kategori-search-input:focus {
        outline: 2px solid #93c5fd;
        border-color: #2563eb;
      }

      .edit-kategori-search-list {
        position: absolute;
        top: calc(100% + 5px);
        left: 0;
        right: 0;
        z-index: 1000;
        max-height: 240px;
        overflow-y: auto;
        border: 1px solid #dbe2ea;
        border-radius: 8px;
        background: #fff;
        box-shadow: 0 8px 24px rgba(15, 23, 42, .12);
      }

      .edit-kategori-search-list[hidden] {
        display: none;
      }

      .edit-kategori-search-item {
        display: block;
        box-sizing: border-box;
        width: 100%;
        padding: 10px 12px;
        border: 0;
        border-bottom: 1px solid #edf0f5;
        background: #fff;
        color: #172033;
        font: inherit;
        text-align: left;
        white-space: normal;
        overflow-wrap: anywhere;
        cursor: pointer;
      }

      .edit-kategori-search-item:hover,
      .edit-kategori-search-item[aria-selected="true"] {
        background: #eff6ff;
        color: #1d4ed8;
      }

      .edit-kategori-search-message {
        padding: 10px 12px;
        color: #64748b;
      }
    `;

    document.head.appendChild(style);
  }

  // ===================================================
  // BUAT INPUT PENCARIAN
  // ===================================================

  const wrapper = document.createElement("div");

  wrapper.className = "edit-kategori-search";

  const input = document.createElement("input");

  input.id = "editKategoriSearchInput";
  input.type = "text";
  input.className = "edit-kategori-search-input";
  input.placeholder = "Ketik nama kategori...";
  input.autocomplete = "off";
  input.disabled = select.disabled;

  input.setAttribute("role", "combobox");
  input.setAttribute("aria-label", "Cari kategori");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");

  const list = document.createElement("div");

  list.id = "editKategoriSearchList";
  list.className = "edit-kategori-search-list";
  list.hidden = true;

  list.setAttribute("role", "listbox");

  input.setAttribute("aria-controls", list.id);

  const labels = Array.from(select.labels || []);

  select.before(wrapper);

  wrapper.append(
    input,
    list,
    select
  );

  select.hidden = true;
  select.style.display = "none";
  select.required = false;

  labels.forEach(label => {
    if (label.htmlFor === select.id) {
      label.htmlFor = input.id;
    }
  });

  // Klik hasil langsung menambahkan kategori.
  const tambahButton = document.getElementById(
    "tambahEditKategori"
  );

  if (tambahButton) {
    tambahButton.hidden = true;
    tambahButton.style.display = "none";
  }

  let buttons = [];
  let active = -1;

  // ===================================================
  // TUTUP / RESET PENCARIAN
  // ===================================================

  function close() {
    list.hidden = true;
    active = -1;

    input.setAttribute(
      "aria-expanded",
      "false"
    );

    input.removeAttribute(
      "aria-activedescendant"
    );
  }

  function reset() {
    input.value = "";
    select.value = "";

    close();
  }

  // ===================================================
  // TAMPILKAN HASIL PENCARIAN
  // ===================================================

  function render() {
    list.replaceChildren();

    buttons = [];
    active = -1;

    input.removeAttribute(
      "aria-activedescendant"
    );

    const query = input.value
      .trim()
      .toLocaleLowerCase("id-ID");

    if (!query || input.disabled) {
      close();
      return;
    }

    const selectedIds = new Set(
      editKategoriDipilih.map(
        item => Number(item.id)
      )
    );

    const matches = Array.from(
      select.options
    ).filter(option => {
      const id = Number(option.value);

      return (
        Number.isInteger(id) &&
        id > 0 &&
        !option.disabled &&
        !option.parentElement?.disabled &&
        !selectedIds.has(id) &&
        option.textContent
          .trim()
          .toLocaleLowerCase("id-ID")
          .includes(query)
      );
    });

    matches
      .slice(0, 50)
      .forEach((option, index) => {
        const button = document.createElement(
          "button"
        );

        button.type = "button";
        button.tabIndex = -1;

        button.id =
          `editKategoriSearchOption-${index}`;

        button.className =
          "edit-kategori-search-item";

        button.textContent =
          option.textContent.trim();

        button.setAttribute("role", "option");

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

        button.addEventListener("click", () => {
          tambahEditKategori(
            Number(option.value),
            option.textContent.trim()
          );
        });

        list.appendChild(button);

        buttons.push(button);
      });

    if (
      !matches.length ||
      matches.length > 50
    ) {
      const message = document.createElement(
        "div"
      );

      message.className =
        "edit-kategori-search-message";

      message.textContent = matches.length
        ? "Menampilkan 50 hasil. Ketik nama lebih lengkap."
        : "Kategori tidak ditemukan atau sudah ditambahkan.";

      list.appendChild(message);
    }

    list.hidden = false;

    input.setAttribute(
      "aria-expanded",
      "true"
    );
  }

  // ===================================================
  // EVENT INPUT
  // ===================================================

  input.addEventListener("input", render);
  input.addEventListener("focus", render);
  input.addEventListener("blur", close);

  input.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      close();
      return;
    }

    if (
      event.key === "Enter" &&
      !list.hidden
    ) {
      event.preventDefault();

      if (active >= 0) {
        buttons[active].click();
      }

      return;
    }

    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp"
    ) {
      return;
    }

    event.preventDefault();

    if (list.hidden) {
      render();
    }

    if (!buttons.length) {
      return;
    }

    active = event.key === "ArrowDown"
      ? (active + 1) % buttons.length
      : (
          active <= 0
            ? buttons.length - 1
            : active - 1
        );

    buttons.forEach((button, index) => {
      button.setAttribute(
        "aria-selected",
        String(index === active)
      );
    });

    input.setAttribute(
      "aria-activedescendant",
      buttons[active].id
    );

    buttons[active].scrollIntoView({
      block: "nearest"
    });
  });

  // ===================================================
  // SINKRONISASI OPTION KATEGORI
  // ===================================================

  new MutationObserver(() => {
    input.disabled = select.disabled;

    if (input.disabled) {
      close();

    } else if (
      document.activeElement === input &&
      !list.hidden
    ) {
      render();
    }

  }).observe(select, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      "disabled",
      "value",
      "label"
    ]
  });

  editKategoriSearchUI = {
    input,
    list,
    close,
    reset,
    render
  };

  return editKategoriSearchUI;
}

// =====================================================
// LOAD KATEGORI EDIT
// =====================================================

async function loadKategoriEdit() {
  const select = document.getElementById(
    "editKategoriSelect"
  );

  if (!select) {
    return;
  }

  const ui = initEditKategoriSearch();

  ui.reset();

  ui.input.disabled = true;
  ui.input.placeholder = "Memuat kategori...";

  try {
    const response = await fetch(
      "/api/proyek/kategori",
      {
        credentials: "same-origin"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error ||
        "Gagal mengambil kategori"
      );
    }

    const rows = Array.isArray(data)
      ? data
      : data.data;

    if (!Array.isArray(rows)) {
      throw new Error(
        "Format data kategori tidak sesuai."
      );
    }

    const placeholder = document.createElement(
      "option"
    );

    placeholder.value = "";
    placeholder.textContent = "Pilih Kategori";

    select.replaceChildren(placeholder);

    rows.forEach(item => {
      const option = document.createElement(
        "option"
      );

      option.value = item.id;

      option.textContent =
        item.nama_kategori_produk;

      select.appendChild(option);
    });

    ui.input.disabled = select.disabled;

    ui.input.placeholder =
      "Ketik nama kategori...";

  } catch (error) {
    console.error(
      "ERROR LOAD KATEGORI EDIT:",
      error
    );

    ui.input.disabled = true;

    ui.input.placeholder =
      "Kategori gagal dimuat";

    alert(
      error.message ||
      "Gagal mengambil kategori."
    );
  }
}

// =====================================================
// TAMBAH KATEGORI EDIT
// =====================================================

function tambahEditKategori(id, nama) {
  id = Number(id);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    return;
  }

  const sudahAda = editKategoriDipilih.some(
    item => Number(item.id) === id
  );

  if (!sudahAda) {
    editKategoriDipilih.push({
      id,
      nama: String(nama || "").trim()
    });

    renderEditKategori();
  }

  const ui = initEditKategoriSearch();

  ui?.reset();

  if (ui && !ui.input.disabled) {
    ui.input.focus();
  }
}

// =====================================================
// RENDER KATEGORI EDIT TERPILIH
// =====================================================

function renderEditKategori() {
  const container = document.getElementById(
    "editKategoriTerpilih"
  );

  if (!container) {
    return;
  }

  container.replaceChildren();

  editKategoriDipilih.forEach(kategori => {
    const chip = document.createElement("div");

    Object.assign(chip.style, {
      display: "flex",
      alignItems: "center",
      gap: "6px",
      padding: "6px 10px",
      border: "1px solid #d1d5db",
      borderRadius: "20px"
    });

    const label = document.createElement("span");

    label.textContent = kategori.nama;

    const button = document.createElement(
      "button"
    );

    button.type = "button";
    button.dataset.id = String(kategori.id);
    button.textContent = "×";

    button.setAttribute(
      "aria-label",
      "Hapus kategori"
    );

    Object.assign(button.style, {
      border: "none",
      background: "none",
      cursor: "pointer",
      fontSize: "16px"
    });

    chip.append(label, button);

    container.appendChild(chip);
  });

  const ui = editKategoriSearchUI;

  if (
    ui &&
    document.activeElement === ui.input &&
    !ui.list.hidden
  ) {
    ui.render();
  }
}

// =====================================================
// EVENT TOMBOL TAMBAH LAMA
// =====================================================

document.getElementById(
  "tambahEditKategori"
)?.addEventListener("click", () => {
  const select = document.getElementById(
    "editKategoriSelect"
  );

  const option = select?.selectedOptions[0];

  if (option?.value) {
    tambahEditKategori(
      option.value,
      option.textContent.trim()
    );
  }
});

// =====================================================
// HAPUS KATEGORI EDIT
// =====================================================

document.getElementById(
  "editKategoriTerpilih"
)?.addEventListener("click", event => {
  const button = event.target.closest(
    "button[data-id]"
  );

  if (!button) {
    return;
  }

  const id = Number(button.dataset.id);

  editKategoriDipilih = editKategoriDipilih.filter(
    item => Number(item.id) !== id
  );

  renderEditKategori();
});

// =====================================================
// INISIALISASI PENCARIAN
// =====================================================

initEditKategoriSearch();
// ======================================================
// LOAD LAST UPDATE PROYEK
// ======================================================

async function loadLastUpdate() {
  const element =
    document.getElementById(
      "projectLastUpdate"
    );


  if (!element) {
    return;
  }


  try {
    const response =
      await fetch(
        `/api/proyek/${proyekId}/last-update`,
        {
          headers: {
            Accept:
              "application/json"
          },

          cache:
            "no-store"
        }
      );


    const result =
      await response.json();


    if (!response.ok) {
      throw new Error(
        result.error ||
        "Gagal mengambil last update."
      );
    }


    element.textContent =
      `Terakhir diperbarui: ${
        formatLastUpdate(
          result.last_update
        )
      }`;

  } catch (error) {
    console.error(
      "ERROR LOAD LAST UPDATE:",
      error
    );


    element.textContent =
      "Terakhir diperbarui: -";
  }
}
// ======================================================
// LOAD DETAIL PROYEK
// ======================================================

async function loadDetail() {
const proyekId =
  new URLSearchParams(
    window.location.search
  ).get("id");

  try {
    if (!proyekId) {
      throw new Error(
        "ID proyek tidak ditemukan pada URL"
      );
    }

    const response =
      await fetch(
        `/api/proyek/${proyekId}/detail`
      );

    const result =
      await response.json();

    if (!response.ok) {
      throw new Error(
        result.error ||
        "Gagal mengambil detail proyek"
      );
    }

    // Simpan seluruh response
    detailData =
      result;

await loadTotalProgressProyek(
  proyekId
);

    // Render seluruh detail
    renderDetail();
    updateProgressReportLink();
    await loadLastUpdate();

  } catch (error) {
    console.error(
      "ERROR DETAIL:",
      error
    );

    const container =
      document.getElementById(
        "detailContainer"
      );

    if (container) {
      container.innerHTML = `
        <div class="empty-state">
          Gagal mengambil detail proyek:
          ${error.message}
        </div>
      `;
    }
  }
}

// ======================================================
// RENDER
// ======================================================

function renderDetail() {

  const proyek =
  detailData?.proyek || {};

const pic =
  Array.isArray(detailData?.pic)
    ? detailData.pic
    : [];

const klien =
  detailData?.klien || null;

const partners =
  Array.isArray(
    detailData?.partners
  )
    ? detailData.partners.filter(
        Boolean
      )
    : [];

const summary =
  detailData?.summary || {};


  // HEADER

  document.getElementById(
    "judulProyek"
  ).textContent =
    proyek.nama_proyek;



document.getElementById(
  "kategoriProyek"
).textContent =
  Array.isArray(proyek.nama_kategori_produk_list) &&
  proyek.nama_kategori_produk_list.length > 0
    ? proyek.nama_kategori_produk_list.join(", ")
    : (
        proyek.nama_kategori_produk ||
        "-"
      );


// ======================================================
// SUMMARY NILAI DAN PEMBAYARAN
// ======================================================

const jenisProyek =
  String(
    detailData?.proyek?.jenis_proyek ||
    ""
  )
    .trim()
    .toLowerCase();


const terminKlien =
  Array.isArray(klien?.termin)
    ? klien.termin
    : [];


const daftarPartner =
  Array.isArray(partners)
    ? partners
    : [];


// ======================================================
// CEK STATUS SUDAH DIBAYAR
// ======================================================

function statusSudahDibayar(status) {
  const statusNormal =
    String(status || "")
      .trim()
      .toLowerCase();

  return (
    statusNormal === "dibayar" ||
    statusNormal === "sudah dibayar" ||
    statusNormal === "lunas" ||
    statusNormal === "paid"
  );
}


// ======================================================
// HITUNG NILAI NOMINAL TERMIN
// ======================================================

function hitungNominalTermin(
  termin,
  nilaiAcuan
) {
  const nominal =
    angka(termin?.nominal);

  // Jika nominal termin tersedia,
  // gunakan nominal langsung
  if (nominal > 0) {
    return nominal;
  }

  const persentase =
    angka(termin?.persentase);

  // Jika nominal kosong tetapi persentase tersedia,
  // hitung dari nilai final
  if (
    persentase > 0 &&
    nilaiAcuan > 0
  ) {
    return (
      nilaiAcuan *
      persentase /
      100
    );
  }

  return 0;
}

// ======================================================
// NILAI FINAL KLIEN
// ======================================================

const nilaiKlienDariData =
  angka(summary?.nilai_klien) ||
  angka(summary?.nilai_final_klien) ||
  nilaiTerakhir(klien);


// Untuk proyek Transaksi,
// nilai klien bisa berasal dari total termin
const totalSeluruhTerminKlien =
  terminKlien.reduce(
    (total, item) => {
      return (
        total +
        angka(item.nominal)
      );
    },
    0
  );


const nilaiKlien =
  jenisProyek === "transaksi" &&
  totalSeluruhTerminKlien > 0
    ? totalSeluruhTerminKlien
    : nilaiKlienDariData;


// ======================================================
// NILAI FINAL PARTNER
// ======================================================

const nilaiPartnerDariData =
  daftarPartner.reduce(
    (total, partner) =>
      total +
      nilaiFinalPartnerTampil(partner),
    0
  );


const totalSeluruhTerminPartner =
  daftarPartner.reduce(
    (totalPartner, partner) => {
      const terminPartner =
        Array.isArray(partner.termin)
          ? partner.termin
          : [];

      const totalTermin =
        terminPartner.reduce(
          (subtotal, item) => {
            return (
              subtotal +
              angka(item.nominal)
            );
          },
          0
        );

      return (
        totalPartner +
        totalTermin
      );
    },
    0
  );


const nilaiPartner =
  jenisProyek === "transaksi" &&
  totalSeluruhTerminPartner > 0
    ? totalSeluruhTerminPartner
    : (
        nilaiPartnerDariData ||

        angka(
          summary?.nilai_partner
        ) ||

        angka(
          summary?.nilai_final_partner
        )
      );


// ======================================================
// DIBAYAR KLIEN
// ======================================================

const dibayarKlien =
  terminKlien
    .filter(item =>
      statusSudahDibayar(
        item.status_pembayaran
      )
    )
    .reduce(
      (total, item) => {
        return (
          total +
          hitungNominalTermin(
            item,
            nilaiKlien
          )
        );
      },
      0
    );


// ======================================================
// BELUM DIBAYAR KLIEN
// ======================================================

const belumDibayarKlien =
  Math.max(
    nilaiKlien -
    dibayarKlien,
    0
  );


// ======================================================
// DIBAYAR PARTNER
// ======================================================

const dibayarPartner =
  daftarPartner.reduce(
    (totalPartner, partner) => {
      const nilaiFinalPartner =
  nilaiFinalPartnerTampil(partner);

      const terminPartner =
        Array.isArray(partner.termin)
          ? partner.termin
          : [];

      const terminSudahDibayar =
        terminPartner
          .filter(item =>
            statusSudahDibayar(
              item.status_pembayaran
            )
          )
          .reduce(
            (subtotal, item) => {
              return (
                subtotal +
                hitungNominalTermin(
                  item,
                  nilaiFinalPartner
                )
              );
            },
            0
          );

      return (
        totalPartner +
        terminSudahDibayar
      );
    },
    0
  );


// ======================================================
// BELUM DIBAYAR PARTNER
// ======================================================

const belumDibayarPartner =
  Math.max(
    nilaiPartner -
    dibayarPartner,
    0
  );


// ======================================================
// MARGIN
// ======================================================

const marginNominal =
  nilaiKlien -
  nilaiPartner;


const marginPersenNilai =
  nilaiKlien > 0
    ? (
        marginNominal /
        nilaiKlien
      ) * 100
    : 0;


// ======================================================
// TAMPILKAN KE CARD
// ======================================================

const ringkasanNilai = {
  nilaiKlien:
    rupiah(nilaiKlien),

  nilaiPartner:
    rupiah(nilaiPartner),

  margin:
    rupiah(marginNominal),

  marginPersen:
    `${marginPersenNilai.toFixed(2)}%`,

  dibayarKlien:
    rupiah(dibayarKlien),

  belumDibayarKlien:
    rupiah(belumDibayarKlien),

  dibayarPartner:
    rupiah(dibayarPartner),

  belumDibayarPartner:
    rupiah(belumDibayarPartner)
};


Object.entries(
  ringkasanNilai
).forEach(
  ([id, value]) => {
    const element =
      document.getElementById(id);

    if (element) {
      element.textContent =
        value;
    }
  }
);


console.log(
  "RINGKASAN PEMBAYARAN:",
  {
    nilaiKlien,
    dibayarKlien,
    belumDibayarKlien,

    nilaiPartner,
    dibayarPartner,
    belumDibayarPartner,

    marginNominal,
    marginPersenNilai,

    terminKlien,
    daftarPartner
  }
);
  

  // PROYEK

  const kategoriList =
  detailData.proyek.nama_kategori_produk_list;

document.getElementById(
  "kategoriInfoProyek"
).textContent =
  Array.isArray(proyek.nama_kategori_produk_list) &&
  proyek.nama_kategori_produk_list.length > 0
    ? proyek.nama_kategori_produk_list.join(", ")
    : (
        detailData.proyek.nama_kategori_produk ||
        "-"
      );

  document.getElementById(
    "jenisProyek"
  ).textContent =
    proyek.jenis_proyek || "-";


  document.getElementById(
    "subJenisProyek"
  ).textContent =
    proyek.sub_jenis_proyek || "-";


  document.getElementById(
    "statusFinal"
  ).textContent =
    proyek.status_final || "-";


  document.getElementById(
    "deskripsi"
  ).textContent =
    proyek.deskripsi || "-";


// ======================================================
// NAMA PENGADAAN SESUAI TOR
// ======================================================

const namaPengadaanInfo = document.getElementById(
  "namaPengadaanInfoProyek"
);

if (namaPengadaanInfo) {
  namaPengadaanInfo.textContent =
    String(
      proyek.nama_pengadaan ?? ""
    ).trim() || "-";
}

  // PIC

  renderPIC(pic);


  // KLIEN

  renderKlien(klien);
  renderTermin(klien);
  renderDokumen(klien);
  muatSyaratDokumen();
  renderPartner(partners);

}

// ======================================================
// PIC
// ======================================================

function renderPIC(pic) {

  const container =
    document.getElementById(
      "picContainer"
    );

  if (!container) return;

  if (!pic || pic.length === 0) {

    container.innerHTML = `
      <div class="empty">
        Belum ada PIC.
      </div>
    `;

    return;
  }

  container.innerHTML =
    pic.map(item => `

      <div style="
        margin-bottom:8px;
        padding:10px;
        background:#f9fafb;
        border-radius:8px;
      ">

        <strong>
          ${item.nama || "-"}
        </strong>

        ${
          item.inisial
            ? `(${item.inisial})`
            : ""
        }

        <div class="label">
          ${item.jabatan || "-"}
        </div>

      </div>

    `).join("");

}

// ======================================================
// KLIEN
// ======================================================
function nilaiTerakhir(data) {
  // Menangani null, undefined,
  // atau data yang bukan object
  if (
    !data ||
    typeof data !== "object"
  ) {
    return 0;
  }

  const kandidat = [
    data.nilai_final,
    data.nilai_final_klien,
    data.nilai_final_partner,
    data.nilai_nego_3,
    data.nilai_nego_2,
    data.nilai_nego_1,
    data.nilai_submit
  ];

  for (const value of kandidat) {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) {
      continue;
    }

    const nominal =
      Number(value);

    if (
      Number.isFinite(nominal) &&
      nominal > 0
    ) {
      return nominal;
    }
  }

  return 0;
}

function selisihTanggal(mulai, akhir) {
  if (!mulai || !akhir) {
    return "-";
  }

  const start = new Date(mulai);
  const end = new Date(akhir);

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end < start
  ) {
    return "-";
  }

  let tahun =
    end.getUTCFullYear() -
    start.getUTCFullYear();

  let bulan =
    end.getUTCMonth() -
    start.getUTCMonth();

  let hari =
    end.getUTCDate() -
    start.getUTCDate();

  if (hari < 0) {
    bulan -= 1;

    hari += new Date(
      Date.UTC(
        end.getUTCFullYear(),
        end.getUTCMonth(),
        0
      )
    ).getUTCDate();
  }

  if (bulan < 0) {
    tahun -= 1;
    bulan += 12;
  }

  const hasil = [];

  // Tidak ditampilkan jika 0
  if (tahun > 0) {
    hasil.push(
      `${tahun} tahun`
    );
  }

  // Tidak ditampilkan jika 0
  if (bulan > 0) {
    hasil.push(
      `${bulan} bulan`
    );
  }

  // Hari tetap ditampilkan jika tahun dan bulan 0
  if (
    hari > 0 ||
    hasil.length === 0
  ) {
    hasil.push(
      `${hari} hari`
    );
  }

  return hasil.join(" ");
}

function berakhirDalam(tanggalAkhir) {
  if (!tanggalAkhir) {
    return {
      text: "-",
      className: "contract-expiry-warning"
    };
  }

  const sekarang = new Date();

  const hariIni = new Date(
    Date.UTC(
      sekarang.getFullYear(),
      sekarang.getMonth(),
      sekarang.getDate()
    )
  );

  const akhirAsli =
    new Date(tanggalAkhir);

  if (
    Number.isNaN(
      akhirAsli.getTime()
    )
  ) {
    return {
      text: "-",
      className: "contract-expiry-warning"
    };
  }

  const akhir = new Date(
    Date.UTC(
      akhirAsli.getUTCFullYear(),
      akhirAsli.getUTCMonth(),
      akhirAsli.getUTCDate()
    )
  );

  const selisihHari =
    Math.ceil(
      (
        akhir.getTime() -
        hariIni.getTime()
      ) /
      (
        1000 *
        60 *
        60 *
        24
      )
    );

  if (selisihHari < 0) {
    return {
      text: "Kontrak telah berakhir",
      className:
        "contract-expiry-expired"
    };
  }

  const text =
    selisihTanggal(
      hariIni,
      akhir
    );

  return {
    text,

    // Kurang dari 3 bulan atau 90 hari = kuning
    className:
      selisihHari < 90
        ? "contract-expiry-warning"
        : "contract-expiry-safe"
  };
}

function renderKlien(klien) {
  const container =
    document.getElementById("klienInfo");

  if (!container) {
    return;
  }

  if (!klien) {
    container.innerHTML = `
      <div class="empty">
        Belum ada klien.
      </div>
    `;

    return;
  }

  const nilaiSubmit =
    Number(
      nilaiSubmitKlienTampil(klien) || 0
    );

  const nilaiFinal =
    nilaiTerakhir(klien);

  const bisnisPerformance =
    nilaiSubmit > 0
      ? (
          (
            nilaiSubmit -
            nilaiFinal
          ) /
          nilaiSubmit
        ) * 100
      : 0;

  const informasiBerakhir =
  berakhirDalam(
    klien.tanggal_akhir
  );

  
 container.innerHTML = `
   <div class="partner-detail-header">
    <div>
      <div class="partner-name">
        ${escapeHtml(
          klien.perusahaan_klien ||
          klien.nama_klien ||
          "-"
        )}
      </div>
    </div>
  </div>

  <div
    class="
      contract-expiry
      ${informasiBerakhir.className}
    "
  >

    <div class="contract-expiry-label">
      Berakhir Dalam
    </div>

    <div class="contract-expiry-value">
      ${informasiBerakhir.text}
    </div>

  </div>

  <div class="grid">

      <div class="info">
        <div class="label">
          Tanggal Mulai
        </div>

        <div class="value">
          ${tanggal(klien.tanggal_mulai)}
        </div>
      </div>

      <div class="info">
        <div class="label">
          Tanggal Akhir
        </div>

        <div class="value">
          ${tanggal(klien.tanggal_akhir)}
        </div>
      </div>

      <div class="info">
        <div class="label">
          Durasi
        </div>

        <div class="value">
          ${selisihTanggal(
            klien.tanggal_mulai,
            klien.tanggal_akhir
          )}
        </div>
      </div>

      <div class="info">
        <div class="label">
          Model Pembayaran
        </div>

        <div class="value">
          ${
            klien.model_pembayaran ||
            klien.metode_pembayaran ||
            "-"
          }
        </div>
      </div>

      <div class="info">
        <div class="label">
          Media Pengadaan
        </div>

        <div class="value">
          ${escapeHtml(
            mediaPengadaanKlienTampil(klien) || "-"
          )}
        </div>

      </div>

      <div class="info">
        <div class="label">
          Nilai Submit
        </div>

        <div class="value">
          ${rupiah(nilaiSubmit)}
        </div>
      </div>

      <div class="info">
        <div class="label">
          Nilai Final
        </div>

        <div class="value">
          ${rupiah(nilaiFinal)}
        </div>
      </div>

      <div class="info">
        <div class="label">
          Bisnis Performance
        </div>

        <div class="value">
          ${bisnisPerformance.toFixed(2)}%
        </div>
      </div>

      <div class="info">
        <div class="label">
          Status Pengadaan
        </div>

        <div class="value">
          ${klien.status_pengadaan || "-"}
        </div>
      </div>

      <div class="info">
        <div class="label">
          Status Teknis
        </div>

        <div class="value">
          ${klien.status_teknis || "-"}
        </div>
      </div>

    </div>
  `;
}

// ======================================================
// FLOW PERSENTASE DAN NOMINAL TERMIN
// ======================================================

let inputTerminTerakhir =
  null;


// ======================================================
// UBAH NILAI MENJADI ANGKA
// ======================================================

function angkaTermin(value) {

  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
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


  const text =
    String(value)
      .trim()
      .replace(/rp/gi, "")
      .replace(/\s/g, "");


  /*
   * Nilai dari database biasanya:
   * 990000000.00
   *
   * Nilai tampilan nominal biasanya:
   * 990.000.000
   */

  if (
    /^\d{1,3}(\.\d{3})+$/.test(
      text
    )
  ) {

    const nominalIndonesia =
      Number(
        text.replace(/\./g, "")
      );


    return Number.isFinite(
      nominalIndonesia
    )
      ? nominalIndonesia
      : 0;

  }


  const number =
    Number(
      text.replace(",", ".")
    );


  return Number.isFinite(number)
    ? number
    : 0;

}


// ======================================================
// AMBIL NILAI FINAL KLIEN / PARTNER
// ======================================================

function ambilNilaiFinal(data) {

  if (!data) {
    return 0;
  }


  /*
   * Prioritaskan nilai final hasil API.
   * Kemudian fallback ke nilai negosiasi
   * dan nilai submit.
   */

  const daftarNilai = [

    data.nilai_final_partner,

    data.nilai_final_klien,

    data.nilai_final,

    data.nilai_nego_3,

    data.nilai_nego_2,

    data.nilai_nego_1,

    data.nilai_submit,

    data.nilai_partner,

    data.nilai_klien

  ];


  for (
    const nilai
    of daftarNilai
  ) {

    const angka =
      angkaTermin(nilai);


    if (angka > 0) {

      return angka;

    }

  }


  /*
   * Apabila nilai submit/nego kosong,
   * gunakan total nominal termin sebagai
   * nilai final efektif.
   */

  const daftarTermin =
    Array.isArray(
      data.termin
    )
      ? data.termin
      : [];


  const totalNominalTermin =
    daftarTermin.reduce(
      (total, termin) => {

        return (
          total +
          angkaTermin(
            termin?.nominal
          )
        );

      },
      0
    );


  return totalNominalTermin;

}


// ======================================================
// AMBIL DATA KLIEN ATAU PARTNER AKTIF
// ======================================================

function getDataTerminAktif() {

  const partnerId =
    Number(
      activePartnerId
    );


  if (
    Number.isInteger(partnerId) &&
    partnerId > 0
  ) {

    const partners =
      Array.isArray(
        detailData?.partners
      )
        ? detailData.partners
        : [];


    const partnerAktif =
      partners.find(item => {

        const proyekPartnerId =
          Number(
            item
              ?.proyek_partner_id ??
            item?.id
          );


        return (
          proyekPartnerId ===
          partnerId
        );

      });


    return (
      partnerAktif ||
      null
    );

  }


  return (
    detailData?.klien ||
    null
  );

}


// ======================================================
// NILAI FINAL TERMIN AKTIF
// ======================================================

function getNilaiFinalTerminAktif() {

  const dataAktif =
    getDataTerminAktif();


  const nilaiFinal =
    ambilNilaiFinal(
      dataAktif
    );


  return Number.isFinite(
    nilaiFinal
  )
    ? nilaiFinal
    : 0;

}

// ======================================================
// NILAI DASAR KONTRAK TERMIN AKTIF
// Berlaku untuk klien dan partner
// ======================================================

function getNilaiDasarTerminAktif() {

  const data =
    getDataTerminAktif();


  if (!data) {
    return 0;
  }


  const daftarNilai = [
    data.nilai_nego_3,
    data.nilai_nego_2,
    data.nilai_nego_1,
    data.nilai_submit
  ];


  for (
    const nilai
    of daftarNilai
  ) {

    const hasil =
      angkaTermin(nilai);


    if (hasil > 0) {
      return hasil;
    }

  }


  return 0;

}


// ======================================================
// KOMPATIBILITAS FUNGSI PARTNER LAMA
// ======================================================

function getNilaiDasarPartnerTermin() {

  if (
    !(Number(activePartnerId) > 0)
  ) {
    return 0;
  }


  return getNilaiDasarTerminAktif();

}


// ======================================================
// ACUAN PERHITUNGAN PERSENTASE
//
// Jika nilai final tersedia:
// persentase = nominal / nilai final
//
// Jika nilai final kosong:
// persentase = nominal / total seluruh termin
// ======================================================

function getAcuanNominalTermin(
  nominalBaru
) {

  const nilaiDasar =
    getNilaiDasarTerminAktif();


  if (nilaiDasar > 0) {
    return nilaiDasar;
  }


  const dataAktif =
    getDataTerminAktif();


  const daftarTermin =
    Array.isArray(
      dataAktif?.termin
    )
      ? dataAktif.termin
      : [];


  const idEdit =
    Number(
      document.getElementById(
        "terminId"
      )?.value ||
      activePartnerTerminId ||
      0
    );


  const totalTerminLain =
    daftarTermin.reduce(
      (total, item) => {

        /*
         * Saat edit, nominal termin yang sedang
         * diedit tidak ikut dihitung dua kali.
         */

        if (
          idEdit > 0 &&
          Number(item.id) === idEdit
        ) {
          return total;
        }


        return (
          total +
          angkaTermin(
            item.nominal
          )
        );

      },
      0
    );


  return (
    totalTerminLain +
    angkaTermin(nominalBaru)
  );

}

// ======================================================
// ATUR INPUT PERSENTASE DAN NOMINAL
// ======================================================

function aturInputTermin() {

  for (
    const id
    of [
      "persentaseTerminGroup",
      "nominalTerminGroup"
    ]
  ) {

    const group =
      document.getElementById(id);


    if (group) {
      group.style.display = "";
    }

  }


  const persen =
    document.getElementById(
      "persentaseTermin"
    );


  const nominal =
    document.getElementById(
      "nominalTermin"
    );


  if (
    !persen ||
    !nominal
  ) {
    return;
  }


  const nilaiDasar =
    getNilaiDasarTerminAktif();


  /*
   * Berlaku sama untuk klien dan partner.
   *
   * Jika submit/nego kosong:
   * - nominal tetap bisa diisi
   * - persentase otomatis dihitung
   * - persentase tidak diisi manual
   */

  const otomatisDariNominal =
    nilaiDasar <= 0;


  nominal.disabled =
    false;

  nominal.required =
    true;

  nominal.placeholder =
    "Isi nominal";


  persen.disabled =
    false;

  persen.readOnly =
    otomatisDariNominal;

  persen.required =
    !otomatisDariNominal;

  persen.min =
    otomatisDariNominal
      ? "0"
      : "0.000001";

  persen.max =
    "100";

  persen.step =
    "any";

  persen.setCustomValidity(
    ""
  );


  persen.placeholder =
    otomatisDariNominal
      ? "Otomatis dari total nominal termin"
      : "Isi persentase";


  if (otomatisDariNominal) {

    inputTerminTerakhir =
      "nominal";

  }

}

// ======================================================
// PERHITUNGAN OTOMATIS
// ======================================================

const persentaseTerminInput =
  document.getElementById(
    "persentaseTermin"
  );


const nominalTerminInput =
  document.getElementById(
    "nominalTermin"
  );


if (
  persentaseTerminInput &&
  nominalTerminInput
) {

  // ====================================================
  // PERSENTASE → NOMINAL
  // ====================================================

  persentaseTerminInput.addEventListener(
    "input",
    () => {

      inputTerminTerakhir =
        "persentase";


      const nilaiFinal =
        getNilaiFinalTerminAktif();


      const persentaseText =
        String(
          persentaseTerminInput
            .value || ""
        )
          .trim()
          .replace(/%/g, "")
          .replace(/\s/g, "")
          .replace(",", ".");


      const persentase =
        persentaseText === ""
          ? 0
          : Number(
              persentaseText
            );


      if (
        nilaiFinal <= 0 ||
        !Number.isFinite(
          persentase
        ) ||
        persentase <= 0
      ) {

        nominalTerminInput.value =
          "";

        return;

      }


      const nominal =
        nilaiFinal *
        persentase /
        100;


      setNilaiNominal(
        nominalTerminInput,
        Math.round(nominal)
      );

    }
  );


  // ====================================================
  // NOMINAL → PERSENTASE
  // ====================================================

 nominalTerminInput.addEventListener("input", () => {
  inputTerminTerakhir = "nominal";

  const nominal =
    nominalOrNull(nominalTerminInput.value) || 0;

  const nilaiAcuan =
    getAcuanNominalTermin(nominal);

  if (
    !Number.isFinite(nominal) ||
    nominal <= 0 ||
    nilaiAcuan <= 0
  ) {
    persentaseTerminInput.value = "";
    return;
  }

  persentaseTerminInput.value = String(
    Number(
      (
        nominal / nilaiAcuan * 100
      ).toFixed(6)
    )
  );

  persentaseTerminInput.setCustomValidity("");
});

}
// ======================================================
// TOTAL NOMINAL TERMIN
// ======================================================

function totalNominalTermin(termin = []) {

  return termin.reduce(
    (total, item) =>
      total +
      Number(item.nominal || 0),
    0
  );

}


// ======================================================
// NILAI SUBMIT KLIEN
//
// TRANSAKSI:
// Nilai Submit = total seluruh termin
//
// Selain transaksi:
// Tetap menggunakan nilai_submit lama
// ======================================================

function nilaiSubmitKlienTampil(klien) {

  if (
    detailData?.proyek?.jenis_proyek ===
    "Transaksi"
  ) {

    const termin =
      klien?.termin || [];

    return termin.reduce(
      (total, item) =>
        total +
        Number(item.nominal || 0),
      0
    );

  }

  return Number(
    klien?.nilai_submit || 0
  );

}


// ======================================================
// RENDER TERMIN KLIEN
// ======================================================

function nilaiTerminKlien(termin, nilaiFinal) {
  let nominal = Number(termin.nominal) || 0;
  let persentase = Number(String(termin.persentase ?? "").trim().replace(/%/g, "").replace(",", ".")) || 0;

  if (nilaiFinal > 0) {
    if (nominal <= 0 && persentase > 0) nominal = nilaiFinal * persentase / 100;
    if (persentase <= 0 && nominal > 0) persentase = nominal / nilaiFinal * 100;
  }

  return { nominal, persentase };
}

function buatToolbarExcelTermin(sumber, relasiId, termin) {
  const id = String(relasiId ?? "");
  if (!/^[1-9]\d*$/.test(id) || !termin?.length) return "";

  return `
    <div class="termin-excel-actions" data-termin-sumber="${sumber}" data-termin-relasi="${id}">
      <button type="button" class="termin-button" data-termin-excel-action="unduh">Unduh Data Excel</button>
      <button type="button" class="termin-button" data-termin-excel-action="upload">Upload Excel</button>
      <input type="file" accept=".xlsx" data-termin-excel-file hidden>
      <small class="termin-excel-status" role="status"></small>
    </div>`;
}

let terminExcelSedangBerjalan = false;

async function prosesExcelTermin(toolbar, file) {
  if (terminExcelSedangBerjalan) return;
  terminExcelSedangBerjalan = true;

  const { terminSumber, terminRelasi } = toolbar.dataset;
  const url = `/api/proyek/${encodeURIComponent(proyekId)}/termin-excel/${terminSumber}/${terminRelasi}`;
  const selector = `[data-termin-sumber="${terminSumber}"][data-termin-relasi="${terminRelasi}"]`;
  const status = (pesan, error = false) => {
    const target = (document.querySelector(selector) || toolbar).querySelector(".termin-excel-status");
    target.textContent = pesan;
    target.classList.toggle("is-error", error);
  };
  const aturTombol = disabled => document.querySelectorAll("[data-termin-excel-action]")
    .forEach(tombol => { tombol.disabled = disabled; });

  aturTombol(true);
  status(file ? "Memproses Excel…" : "Menyiapkan unduhan…");
  try {
    const body = file ? new FormData() : undefined;
    if (file) body.append("file", file);
    const response = await fetch(url, file ? { method: "POST", body } : { cache: "no-store" });
    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(result?.error || "Gagal memproses Excel termin pembayaran.");
    }

    if (file) {
      const { diperbarui } = await response.json();
      if (diperbarui > 0) await loadDetail();
      status(diperbarui > 0 ? `${diperbarui} termin berhasil diperbarui.` : "Tidak ada perubahan termin.");
    } else {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = `termin-${terminSumber}-${terminRelasi}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      status("");
    }
  } catch (error) {
    status(error.message, true);
  } finally {
    terminExcelSedangBerjalan = false;
    aturTombol(false);
  }
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-termin-excel-action]");
  if (!button || terminExcelSedangBerjalan) return;
  const toolbar = button.closest(".termin-excel-actions");
  if (button.dataset.terminExcelAction === "upload") {
    toolbar.querySelector("[data-termin-excel-file]").click();
  } else {
    prosesExcelTermin(toolbar);
  }
});

document.addEventListener("change", event => {
  const input = event.target;
  if (!input.matches("[data-termin-excel-file]")) return;
  const file = input.files[0];
  input.value = "";
  if (file) prosesExcelTermin(input.closest(".termin-excel-actions"), file);
});

function kelasStatusTermin(status) {
  const statusPembayaran = String(status).trim().toLowerCase();
  return ["dibayar", "sudah dibayar", "lunas", "paid"].includes(statusPembayaran)
    ? "is-paid"
    : statusPembayaran === "proses"
      ? "is-processing"
      : statusPembayaran === "req inv"
        ? "is-req-inv"
        : statusPembayaran === "belum ditagih"
          ? "is-not-billed"
          : statusPembayaran === "belum dibayar" ? "is-unpaid" : "";
}

function buatBarisTerminPembayaran(item, teksPersentase, teksNominal, partner = false) {
  const id = Number(item.id);
  const nama = escapeHtml(item.nama_termin || "—");
  const labelAksi = escapeHtml(item.nama_termin || `termin #${id}`);
  const status = item.status_pembayaran || (partner ? "Belum Dibayar" : "—");
  const aksiEdit = partner ? "editTerminPartner" : "editTerminKlien";
  const aksiHapus = partner ? "hapusTerminPartner" : "hapusTermin";

  return `
    <tr role="row">
      <th scope="row" role="rowheader">${nama}</th>
      <td role="cell" class="termin-number" data-label="Persentase">${teksPersentase}</td>
      <td role="cell" class="termin-number termin-amount" data-label="Nominal">${teksNominal}</td>
      <td role="cell" data-label="Status"><span class="termin-payment-status ${kelasStatusTermin(status)}">${escapeHtml(status)}</span></td>
      ${partner ? "" : `
      <td role="cell" class="termin-date" data-label="Tanggal Dibuat">${tanggal(item.tanggal_dibuat)}</td>
      <td role="cell" class="termin-date" data-label="Tanggal Req INV">${tanggal(item.tanggal_req_inv)}</td>`}
      <td role="cell" class="termin-date" data-label="Tanggal Tagihan">${tanggal(item.tanggal_jatuh_tempo)}</td>
      <td role="cell" class="termin-date" data-label="Tanggal Bayar">${tanggal(item.tanggal_bayar)}</td>
      <td role="cell" class="termin-conditions" data-label="Syarat Pembayaran">
        <span class="termin-conditions-text">${escapeHtml(item.syarat_pembayaran || "—")}</span>
        ${partner ? "" : `<div class="termin-syarat-chip-list" data-termin-syarat="${id}"></div>`}
      </td>
      <td role="cell" class="termin-action-cell">
        <div class="termin-row-actions">
          ${!partner && !item.tanggal_req_inv && !item.tanggal_bayar
            ? `<button type="button" class="termin-button is-req-inv" data-req-inv="${id}" aria-label="Req INV ${labelAksi}">Req INV</button>`
            : ""}
          <button type="button" class="termin-button" onclick="${aksiEdit}(${id})" aria-label="Edit ${labelAksi}">Edit</button>
          <button type="button" class="termin-button is-danger" onclick="${aksiHapus}(${id})" aria-label="Hapus ${labelAksi}">Hapus</button>
        </div>
      </td>
    </tr>`;
}

function renderTermin(klien) {
  const tbody = document.getElementById("terminTable");
  if (!tbody) return;

  const termin = Array.isArray(klien?.termin) ? klien.termin : [];
  const toolbarExcel = document.getElementById("terminExcelKlien");
  if (toolbarExcel) {
    toolbarExcel.innerHTML = buatToolbarExcelTermin("klien", klien?.proyek_klien_id, termin);
  }

  const nilaiFinal = Number(ambilNilaiFinal(klien)) || 0;
  let totalPersentase = 0;
  let totalNominal = 0;
  tbody.innerHTML = termin.map(item => {
    const { nominal, persentase } = nilaiTerminKlien(item, nilaiFinal);
    totalNominal += nominal;
    totalPersentase += persentase;
    return buatBarisTerminPembayaran(item, `${persentase.toFixed(2)}%`, rupiah(nominal));
  }).join("") || '<tr role="row"><td role="cell" colspan="10" class="termin-empty">Belum ada termin pembayaran.</td></tr>';

  if (nilaiFinal > 0 && Math.round(totalNominal * 100) === Math.round(nilaiFinal * 100)) {
    totalPersentase = 100;
  }
  const sisa = Math.max(0, 100 - totalPersentase);
  for (const [id, nilai] of Object.entries({
    nilaiFinalTermin: rupiah(nilaiFinal),
    totalNominalTermin: rupiah(totalNominal),
    totalTermin: `${totalPersentase.toFixed(2)}%`,
    sisaTermin: `${sisa.toFixed(2)}%`
  })) {
    const elemen = document.getElementById(id);
    if (elemen) elemen.textContent = nilai;
  }
  const progres = document.getElementById("terminProgress");
  if (progres) progres.value = Math.min(100, Math.max(0, totalPersentase));
}


// ======================================================
// MODAL TERMIN
// ======================================================

const terminModal =
  document.getElementById(
    "terminModal"
  );

function bukaModalTermin(editKlien = false) {
  terminModal.classList.toggle("termin-edit-klien", editKlien);
  aturModeStatusTermin(editKlien);
  siapkanSyaratTerminForm();
  terminModal.removeAttribute("aria-hidden");
  terminModal.classList.add("show");
  if (editKlien) document.getElementById("terminForm").scrollTop = 0;
}

// ======================================================
// STATUS TERMIN KLIEN OTOMATIS & REQ INV
// Urutan: Tanggal Dibuat → Req INV → Tagihan → Bayar.
// Bayar terisi = Dibayar; Tagihan terisi = Proses; Req INV terisi = Req INV;
// selain itu Belum Ditagih. Termin partner tetap memakai status manual.
// ======================================================

function statusTerminKlienDariTanggal({ tanggal_req_inv, tanggal_jatuh_tempo, tanggal_bayar }) {
  if (tanggal_bayar) return "Dibayar";
  if (tanggal_jatuh_tempo) return "Proses";
  if (tanggal_req_inv) return "Req INV";
  return "Belum Ditagih";
}

// true = form termin sedang untuk klien (bukan partner).
function sedangEditTerminKlien() {
  return !(Number(activePartnerId) > 0);
}

function terminKlienDalamForm() {
  const terminId = Number(document.getElementById("terminId")?.value);
  return (detailData?.klien?.termin || []).find(item => Number(item.id) === terminId);
}

function perbaruiStatusTerminOtomatis() {
  if (!sedangEditTerminKlien()) return;
  const editKlien = terminModal.classList.contains("termin-edit-klien");
  const status = statusTerminKlienDariTanggal({
    tanggal_req_inv: editKlien
      ? terminKlienDalamForm()?.tanggal_req_inv
      : document.getElementById("tanggalReqInv")?.value,
    tanggal_jatuh_tempo: document.getElementById("tanggalJatuhTempo")?.value,
    tanggal_bayar: document.getElementById("tanggalBayar")?.value
  });
  const select = document.getElementById("statusPembayaran");
  if (select) select.value = status;

  const statusTeks = document.getElementById("statusTerminKlienText");
  if (editKlien && statusTeks) {
    statusTeks.textContent = status;
    statusTeks.className = `termin-payment-status ${kelasStatusTermin(status)}`;
  }
  return status;
}

// Dipanggil setiap kali modal termin dibuka (setelah form diisi).
function aturModeStatusTermin(editKlien) {
  const klien = sedangEditTerminKlien();
  const select = document.getElementById("statusPembayaran");
  const grupStatus = document.getElementById("terminStatusPembayaranGroup");
  const grupTanggal = document.getElementById("tanggalTerminKlienGroup");
  const info = document.getElementById("terminKlienInfo");
  const keterangan = document.getElementById("statusTerminAuto");
  const reqInv = document.getElementById("tanggalReqInv");

  if (info) info.hidden = !editKlien;
  if (grupStatus) grupStatus.hidden = editKlien;
  if (grupTanggal) grupTanggal.hidden = !klien || editKlien;
  if (keterangan) keterangan.hidden = !klien || editKlien;
  if (reqInv) reqInv.disabled = !klien || editKlien;
  select?.querySelectorAll("[data-status-klien]").forEach(opsi => { opsi.hidden = !klien; opsi.disabled = !klien; });
  select?.querySelectorAll("[data-status-partner]").forEach(opsi => { opsi.hidden = klien; opsi.disabled = klien; });
  if (select) select.disabled = klien;

  if (!klien) {
    if (select && select.value && select.selectedOptions[0]?.disabled) select.value = "Belum Dibayar";
    return;
  }

  if (editKlien) {
    const termin = terminKlienDalamForm();
    for (const [id, tanggal] of [
      ["tanggalDibuatTermin", termin?.tanggal_dibuat],
      ["tanggalReqKlienTermin", termin?.tanggal_req_inv]
    ]) {
      const elemen = document.getElementById(id);
      if (elemen) elemen.textContent = tanggal ? String(tanggal).slice(0, 10).split("-").reverse().join("/") : "—";
    }
  }
  perbaruiStatusTerminOtomatis();
}

["tanggalReqInv", "tanggalJatuhTempo", "tanggalBayar"].forEach(id => {
  document.getElementById(id)?.addEventListener("input", perbaruiStatusTerminOtomatis);
  document.getElementById(id)?.addEventListener("change", perbaruiStatusTerminOtomatis);
});

// Tombol "Req INV" di tabel termin klien.
document.getElementById("terminTable")?.addEventListener("click", async event => {
  const tombol = event.target.closest("[data-req-inv]");
  if (!tombol || tombol.disabled) return;
  const id = Number(tombol.dataset.reqInv);
  if (!Number.isInteger(id) || id <= 0) return;

  tombol.disabled = true;
  tombol.textContent = "Memproses...";
  try {
    const response = await fetch(`/api/proyek/klien/termin/${id}/req-inv`, {
      method: "POST",
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    });
    const data = await response.json().catch(() => ({}));
    // 409 = sudah pernah Req INV (mis. dari tab lain): cukup muat ulang.
    if (!response.ok && response.status !== 409) throw new Error(data.error || "Gagal melakukan Req INV.");
    await loadDetail();
  } catch (error) {
    tombol.disabled = false;
    tombol.textContent = "Req INV";
    alert(error.message || "Gagal melakukan Req INV.");
  }
});

const tambahTerminButton =
  document.getElementById(
    "tambahTerminButton"
  );


if (tambahTerminButton) {

  tambahTerminButton.addEventListener(
    "click",
    () => {

      if (
        !detailData?.klien ||
        !detailData.klien.proyek_klien_id
      ) {

        alert(
          "Proyek belum memiliki klien."
        );

        return;
      }

      activePartnerId = null;
      activePartnerTerminId = null;

      const form =
        document.getElementById(
          "terminForm"
        );

      if (form) {
        form.reset();
      }

      document.getElementById(
        "terminId"
      ).value = "";

      document.getElementById(
        "terminModalTitle"
      ).textContent =
        "Tambah Termin Klien";

      inputTerminTerakhir =
        null;
      aturInputTermin();

      bukaModalTermin();

    }
  );

}


// ======================================================
// BATAL TERMIN
// ======================================================

const batalTermin =
  document.getElementById(
    "batalTermin"
  );

  if (batalTermin) {

    batalTermin.addEventListener(
      "click",
      () => {

        terminModal.classList.remove(
          "show"
        );


        activePartnerId = null;
        activePartnerTerminId = null;

      }
    );

  }


// ======================================================
// SAVE TERMIN
// ======================================================
// ======================================================
// SIMPAN TERMIN KLIEN DAN PARTNER
// ======================================================

const terminForm =
  document.getElementById(
    "terminForm"
  );


if (terminForm) {

  terminForm.addEventListener(
    "submit",
    async event => {

      event.preventDefault();


      // ==================================================
      // AMBIL ELEMEN FORM
      // ==================================================

      const terminIdInput =
        document.getElementById(
          "terminId"
        );

      const namaTerminInput =
        document.getElementById(
          "namaTermin"
        );

      const persentaseInput =
        document.getElementById(
          "persentaseTermin"
        );

      const nominalInput =
        document.getElementById(
          "nominalTermin"
        );

      const statusInput =
        document.getElementById(
          "statusPembayaran"
        );

      const tanggalJatuhTempoInput =
        document.getElementById(
          "tanggalJatuhTempo"
        );

      const tanggalBayarInput =
        document.getElementById(
          "tanggalBayar"
        );

      const syaratPembayaranInput =
        document.getElementById(
          "syaratPembayaran"
        );


      const terminId =
        String(
          terminIdInput?.value || ""
        ).trim();


      // ==================================================
      // NILAI FINAL
      // ==================================================

      const nilaiFinal =
        Number(
          getNilaiDasarTerminAktif() ||
          0
        );


      // ==================================================
      // PARSE PERSENTASE
      //
      // 90.91  -> 90.91
      // 90,91  -> 90.91
      // 90.91% -> 90.91
      // ==================================================

      const persentaseRaw =
        String(
          persentaseInput?.value || ""
        )
          .trim()
          .replace(/%/g, "")
          .replace(/\s/g, "")
          .replace(",", ".");


      const persenValue =
        persentaseRaw === ""
          ? null
          : Number(
              persentaseRaw
            );


      // ==================================================
      // PARSE NOMINAL
      //
      // 899.999.992 -> 899999992
      // ==================================================

      const nominalValue =
        nominalOrNull(
          nominalInput?.value
        );


      // ==================================================
      // TENTUKAN INPUT TERAKHIR
      // ==================================================

      let modeInput =
        String(
          inputTerminTerakhir || ""
        )
          .trim()
          .toLowerCase();


      if (
        modeInput !== "persentase" &&
        modeInput !== "nominal"
      ) {

        modeInput =
          persenValue !== null &&
          Number.isFinite(
            persenValue
          ) &&
          persenValue > 0
            ? "persentase"
            : "nominal";

      }


      // ==================================================
      // PAYLOAD
      //
      // Jangan lagi membuat persentase null hanya karena
      // nilaiFinal tidak ditemukan di frontend.
      // ==================================================
       if (
  getNilaiDasarTerminAktif() <= 0
) {

  modeInput =
    "nominal";

}
      const payload = {

        nama_termin:
          String(
            namaTerminInput?.value || ""
          ).trim(),

        persentase:
          persenValue,

        nominal:
          nominalValue,

        input_terakhir:
          modeInput,

        status_pembayaran:
          String(
            statusInput?.value ||
            "Belum Dibayar"
          ).trim(),

        tanggal_jatuh_tempo:
          tanggalJatuhTempoInput
            ?.value ||
          null,

        tanggal_bayar:
          tanggalBayarInput
            ?.value ||
          null,

        syarat_pembayaran:
          String(
            syaratPembayaranInput
              ?.value || ""
          ).trim() ||
          null

      };


      if (sedangEditTerminKlien()) {
        if (!terminId) payload.tanggal_req_inv = document.getElementById("tanggalReqInv")?.value || null;
        payload.status_pembayaran = perbaruiStatusTerminOtomatis();
      }

      // ==================================================
      // VALIDASI NAMA TERMIN
      // ==================================================

      if (!payload.nama_termin) {

        alert(
          "Nama termin wajib diisi."
        );

        namaTerminInput?.focus();

        return;

      }


      // ==================================================
      // VALIDASI NOMINAL
      // ==================================================

      if (
        payload.nominal === null ||
        !Number.isFinite(
          payload.nominal
        ) ||
        payload.nominal <= 0
      ) {

        alert(
          "Nominal termin harus lebih dari Rp 0."
        );

        nominalInput?.focus();

        return;

      }


      // ==================================================
      // VALIDASI PERSENTASE
      //
      // Jika kolom persentase memiliki nilai,
      // nilainya harus berada pada rentang 0–100.
      // ==================================================

      if (
        payload.persentase !== null &&
        (
          !Number.isFinite(
            payload.persentase
          ) ||
          payload.persentase <= 0 ||
          payload.persentase > 100
        )
      ) {

        console.error(
          "PERSENTASE TIDAK VALID:",
          {
            nilai_asli:
              persentaseInput?.value,

            nilai_parse:
              payload.persentase
          }
        );

        alert(
          "Persentase harus lebih dari 0 dan maksimal 100%."
        );

        persentaseInput?.focus();

        return;

      }


      /*
       * Apabila nilai final tersedia,
       * persentase wajib terisi.
       */

      if (
        nilaiFinal > 0 &&
        (
          payload.persentase === null ||
          !Number.isFinite(
            payload.persentase
          )
        )
      ) {

        alert(
          "Persentase termin wajib diisi."
        );

        persentaseInput?.focus();

        return;

      }


      // ==================================================
      // TENTUKAN URL DAN METHOD
      // ==================================================

      let url = "";
      let method = "";

      // null = syarat dokumen termin tidak diubah (termin partner / data belum siap).
      const pilihanSyaratTermin = bacaPilihanSyaratTermin();


      const partnerAktifId =
        Number(
          activePartnerId
        );


      const terminPartnerAktifId =
        Number(
          activePartnerTerminId
        );


      const adaPartnerAktif =
        Number.isInteger(
          partnerAktifId
        ) &&
        partnerAktifId > 0;


      const adaTerminPartnerAktif =
        Number.isInteger(
          terminPartnerAktifId
        ) &&
        terminPartnerAktifId > 0;


      // ==================================================
      // TERMIN PARTNER
      // ==================================================

      if (adaPartnerAktif) {

        if (
          adaTerminPartnerAktif
        ) {

          url =
            `/api/proyek/partner/termin/${terminPartnerAktifId}`;

          method =
            "PUT";

        } else {

          url =
            `/api/proyek/partner/${partnerAktifId}/termin`;

          method =
            "POST";

        }

      }


      // ==================================================
      // TERMIN KLIEN - EDIT
      // ==================================================

      else if (terminId) {

        url =
          `/api/proyek/klien/termin/${terminId}`;

        method =
          "PUT";

      }


      // ==================================================
      // TERMIN KLIEN - TAMBAH
      // ==================================================

      else {

        const proyekKlienId =
          Number(
            detailData
              ?.klien
              ?.proyek_klien_id
          );


        if (
          !Number.isInteger(
            proyekKlienId
          ) ||
          proyekKlienId <= 0
        ) {

          alert(
            "Data proyek klien tidak ditemukan."
          );

          return;

        }


        url =
          `/api/proyek/klien/${proyekKlienId}/termin`;

        method =
          "POST";

      }


      // ==================================================
      // DEBUG
      // ==================================================

      console.log(
        "SIMPAN TERMIN:",
        {
          url,
          method,

          activePartnerId,
          activePartnerTerminId,

          nilaiFinal,

          inputPersentase:
            persentaseInput?.value,

          payload
        }
      );


      console.log(
        "PAYLOAD TERMIN JSON:",
        JSON.stringify(
          payload,
          null,
          2
        )
      );


      // ==================================================
      // KIRIM KE API
      // ==================================================

      try {

        const response =
          await fetch(
            url,
            {
              method,

              headers: {
                "Content-Type":
                  "application/json",

                Accept:
                  "application/json"
              },

              credentials:
                "same-origin",

              body:
                JSON.stringify(
                  payload
                )
            }
          ).catch(() => {
            throw new Error("Tidak dapat menghubungi server. Periksa koneksi dan status termin sebelum menekan Simpan lagi.");
          });


        // ==================================================
// BACA RESPONSE DENGAN AMAN
// ==================================================

const responseText =
  await response.text();


let result = {};


if (
  responseText.trim()
) {

  try {

    result =
      JSON.parse(
        responseText
      );

  } catch (parseError) {

    console.warn(
      "RESPONSE TERMIN BUKAN JSON:",
      responseText
    );


    /*
     * Jika HTTP sukses tetapi response kosong
     * atau bukan JSON, penyimpanan tetap dianggap
     * berhasil.
     */

    result = {
      message:
        responseText
    };

  }

}


// ==================================================
// CEK RESPONSE API
// ==================================================

if (!response.ok) {

  console.error(
    "RESPONSE ERROR TERMIN:",
    {
      status:
        response.status,

      url,

      payload,

      responseText,

      result
    }
  );


  throw new Error(
    result.error ||
    `Gagal menyimpan termin (HTTP ${response.status}).`
  );

}

if (!adaPartnerAktif && pilihanSyaratTermin) {
  const idTerminTersimpan = Number(terminId || result?.data?.id);
  try {
    await simpanSyaratTermin(idTerminTersimpan, pilihanSyaratTermin);
  } catch (syaratError) {
    console.error("TERMIN TERSIMPAN, TETAPI SYARAT DOKUMEN GAGAL:", syaratError);
    alert(`Termin tersimpan, tetapi syarat dokumen gagal disimpan: ${syaratError.message}`);
  }
}


// ==================================================
// TUTUP SELURUH MODAL TERMIN YANG SEDANG TAMPIL
// ==================================================

document
  .querySelectorAll(
    '[id="terminModal"]'
  )
  .forEach(modal => {

    modal.classList.remove(
      "show"
    );

    modal.setAttribute(
      "aria-hidden",
      "true"
    );

  });


document.body.classList.remove(
  "modal-open"
);


// ==================================================
// RESET MODE TERMIN
// ==================================================

activePartnerId =
  null;

activePartnerTerminId =
  null;

inputTerminTerakhir =
  null;


if (terminForm) {

  terminForm.reset();

}


// ==================================================
// MUAT ULANG DETAIL
// ==================================================

try {

  await loadDetail();

} catch (reloadError) {

  /*
   * Kegagalan memuat ulang data tidak boleh
   * membuka kembali modal atau dianggap sebagai
   * kegagalan penyimpanan.
   */

  console.error(
    "TERMIN TERSIMPAN, TETAPI GAGAL MEMUAT ULANG DETAIL:",
    reloadError
  );

}


      } catch (error) {

        console.error(
          "ERROR SIMPAN TERMIN:",
          error
        );


        alert(
          error.message
        );

      }

    }
  );

}


// ======================================================
// EDIT TERMIN KLIEN
// ======================================================

window.editTerminKlien =
  function (id) {

    const daftarTermin =
      Array.isArray(
        detailData
          ?.klien
          ?.termin
      )
        ? detailData.klien.termin
        : [];


    const termin =
      daftarTermin.find(
        item =>
          Number(item.id) ===
          Number(id)
      );


    if (!termin) {

      alert(
        "Termin klien tidak ditemukan."
      );

      return;

    }


    // ==================================================
    // RESET MODE PARTNER
    // ==================================================

    activePartnerId =
      null;

    activePartnerTerminId =
      null;


    // ==================================================
    // NORMALISASI PERSENTASE
    // ==================================================

    const { nominal: nominalTermin, persentase: persentaseTermin } =
      nilaiTerminKlien(termin, ambilNilaiFinal(detailData.klien));


    // ==================================================
    // TENTUKAN INPUT TERAKHIR
    // ==================================================

    inputTerminTerakhir =
      !(Number(termin.nominal) > 0) && persentaseTermin > 0
        ? "persentase"
        : "nominal";


    // ==================================================
    // AMBIL ELEMEN
    // ==================================================

    const terminIdInput =
      document.getElementById(
        "terminId"
      );

    const namaTerminInput =
      document.getElementById(
        "namaTermin"
      );

    const persentaseInput =
      document.getElementById(
        "persentaseTermin"
      );

    const nominalInput =
      document.getElementById(
        "nominalTermin"
      );

    const tanggalJatuhTempoInput =
      document.getElementById(
        "tanggalJatuhTempo"
      );

    const tanggalBayarInput =
      document.getElementById(
        "tanggalBayar"
      );

    const syaratPembayaranInput =
      document.getElementById(
        "syaratPembayaran"
      );

    const modalTitle =
      document.getElementById(
        "terminModalTitle"
      );


    // ==================================================
    // ISI FORM
    // ==================================================

    if (terminIdInput) {

      terminIdInput.value =
        String(termin.id);

    }


    if (namaTerminInput) {

      namaTerminInput.value =
        termin.nama_termin ||
        "";

    }


    /*
     * Atur mode setelah activePartnerId
     * dikosongkan agar data aktif adalah klien.
     */

    aturInputTermin();


    if (persentaseInput) {

      if (
        Number.isFinite(
          persentaseTermin
        ) &&
        persentaseTermin > 0
      ) {

        persentaseInput.disabled =
          false;

        persentaseInput.required =
          true;

      }


      persentaseInput.value =
        Number.isFinite(persentaseTermin) && persentaseTermin > 0
          ? String(
              persentaseTermin
            )
          : "";

    }


    if (nominalInput) {
      setNilaiNominal(nominalInput, nominalTermin > 0 ? nominalTermin : termin.nominal);
    }

    if (tanggalJatuhTempoInput) {

      tanggalJatuhTempoInput.value =
        tanggalInput(
          termin.tanggal_jatuh_tempo
        );

    }


    if (tanggalBayarInput) {

      tanggalBayarInput.value =
        tanggalInput(
          termin.tanggal_bayar
        );

    }


    if (syaratPembayaranInput) {

      syaratPembayaranInput.value =
        termin.syarat_pembayaran ||
        "";

    }


    if (modalTitle) {

      modalTitle.textContent =
        "Edit Termin Klien";

    }


    bukaModalTermin(true);

  };

// ======================================================
// HAPUS TERMIN PARTNER
// ======================================================

async function hapusTerminPartner(id) {

  const konfirmasi =
    confirm(
      "Hapus termin partner ini?"
    );


  if (!konfirmasi) return;


  try {

    const response =
      await fetch(
        `/api/proyek/partner/termin/${id}`,
        {
          method: "DELETE"
        }
      );


    const result =
      await response.json();


    if (!response.ok) {

      throw new Error(
        result.error ||
        "Gagal menghapus termin partner"
      );

    }


    await loadDetail();


  } catch (error) {

    console.error(
      "ERROR HAPUS TERMIN PARTNER:",
      error
    );

    alert(error.message);

  }

}

// ======================================================
// TIMELINE PROYEK
// ======================================================

let timelineData = [];

const timelineModal =
  document.getElementById(
    "timelineModal"
  );

const timelineForm =
  document.getElementById(
    "timelineForm"
  );

// HITUNG SELISIH HARI TIMELINE PROYEK

function selisihHariTimeline(
  tanggalAwal,
  tanggalAkhir
) {
  if (
    !tanggalAwal ||
    !tanggalAkhir
  ) {
    return null;
  }

  const awal =
    new Date(
      `${tanggalAwal}T00:00:00`
    );

  const akhir =
    new Date(
      `${tanggalAkhir}T00:00:00`
    );

  if (
    Number.isNaN(awal.getTime()) ||
    Number.isNaN(akhir.getTime())
  ) {
    return null;
  }

  return Math.ceil(
    (
      akhir.getTime() -
      awal.getTime()
    ) /
    86400000
  );
}

// DURASI DAN BERAKHIR DALAM TIMELINE PROYEK

function updatePerhitunganTimeline() {
  const mulai =
    document.getElementById(
      "timelineTanggalMulai"
    ).value;

  const akhir =
    document.getElementById(
      "timelineTanggalAkhir"
    ).value;

  const durasiElement =
    document.getElementById(
      "timelineDurasi"
    );

  const berakhirElement =
    document.getElementById(
      "timelineBerakhirDalam"
    );

  const durasi =
    selisihHariTimeline(
      mulai,
      akhir
    );

  durasiElement.value =
    durasi !== null &&
    durasi >= 0
      ? `${durasi} hari`
      : "-";

  if (!akhir) {
    berakhirElement.value = "-";
    return;
  }

  const hariIni =
    new Date();

  const hariIniString = [
    hariIni.getFullYear(),
    String(
      hariIni.getMonth() + 1
    ).padStart(2, "0"),
    String(
      hariIni.getDate()
    ).padStart(2, "0")
  ].join("-");

  const sisaHari =
    selisihHariTimeline(
      hariIniString,
      akhir
    );

  if (sisaHari === null) {
    berakhirElement.value = "-";
  } else if (sisaHari < 0) {
    berakhirElement.value =
      `Berakhir ${Math.abs(sisaHari)} hari lalu`;
  } else if (sisaHari === 0) {
    berakhirElement.value =
      "Berakhir hari ini";
  } else {
    berakhirElement.value =
      `${sisaHari} hari lagi`;
  }
}

[
  "timelineTanggalMulai",
  "timelineTanggalAkhir"
].forEach(id => {
  document.getElementById(id)
    ?.addEventListener(
      "change",
      updatePerhitunganTimeline
    );
});

// LOAD TIMELINE PROYEK

async function loadTimeline() {
  try {
    const response =
      await fetch(
        `/api/proyek/${proyekId}/timeline`
      );

    const result =
      await response.json();

    if (!response.ok) {
      throw new Error(
        result.error ||
        "Gagal mengambil data lisensi"
      );
    }

    timelineData =
      Array.isArray(result)
        ? result
        : [];

    renderTimeline();

  } catch (error) {
    console.error(
      "ERROR LOAD TIMELINE:",
      error
    );

    const container =
      document.getElementById(
        "timelineContainer"
      );

    if (container) {
      container.style.display =
        "block";

      container.innerHTML = `
        <div class="empty">
          ${escapeHtml(error.message || "Gagal mengambil data lisensi")}
        </div>
      `;
    }
  }
}

// RENDER TIMELINE PROYEK

function renderTimeline() {
  const container =
    document.getElementById(
      "timelineContainer"
    );

  if (!container) {
    return;
  }

  if (
    !Array.isArray(timelineData) ||
    timelineData.length === 0
  ) {
    // Sama seperti Syarat Dokumen: tampilkan keterangan, jangan disembunyikan.
    container.style.display =
      "block";

    container.innerHTML = `
      <div class="empty">
        Belum ada lisensi. Klik "+ Tambah Lisensi" untuk menambahkan masa aktif lisensi.
      </div>
    `;

    return;
  }

  container.style.display =
    "block";

  const sekarang =
    new Date();

  const hariIni = [
    sekarang.getFullYear(),

    String(
      sekarang.getMonth() + 1
    ).padStart(2, "0"),

    String(
      sekarang.getDate()
    ).padStart(2, "0")
  ].join("-");


  // ====================================================
  // URUTKAN BERDASARKAN TANGGAL AKHIR PALING DEKAT
  // TANGGAL KOSONG DITEMPATKAN PALING BAWAH
  // ====================================================

  const timelineTerurut =
    [...timelineData].sort(
      (itemPertama, itemKedua) => {
        const tanggalPertama =
          tanggalInput(
            itemPertama.tanggal_akhir
          );

        const tanggalKedua =
          tanggalInput(
            itemKedua.tanggal_akhir
          );


        if (
          !tanggalPertama &&
          !tanggalKedua
        ) {
          return 0;
        }

        if (!tanggalPertama) {
          return 1;
        }

        if (!tanggalKedua) {
          return -1;
        }


        return (
          new Date(
            `${tanggalPertama}T00:00:00`
          ).getTime()
          -
          new Date(
            `${tanggalKedua}T00:00:00`
          ).getTime()
        );
      }
    );


  container.innerHTML = `
    <div class="table-wrapper">

      <table class="timeline-table">

        <thead>
          <tr>
            <th style="width: 60px;">
              No
            </th>

            <th>Deskripsi</th>
            <th>Tanggal Mulai</th>
            <th>Tanggal Akhir</th>
            <th>Durasi</th>
            <th>Berakhir Dalam</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>

        <tbody>

          ${timelineTerurut
            .map((item, index) => {
              const tanggalMulai =
                tanggalInput(
                  item.tanggal_mulai
                );

              const tanggalAkhir =
                tanggalInput(
                  item.tanggal_akhir
                );

              const durasi =
                selisihHariTimeline(
                  tanggalMulai,
                  tanggalAkhir
                );

              const sisaHari =
                selisihHariTimeline(
                  hariIni,
                  tanggalAkhir
                );

              const status =
                String(
                  item.status ||
                  "Aktif"
                ).trim();

              const statusClass =
                status
                  .toLowerCase()
                  .replaceAll(
                    " ",
                    "-"
                  );

              let durasiTampil =
                "-";

              let berakhirDalam =
                "-";

              let berakhirClass =
                "";

              if (
                durasi !== null &&
                durasi >= 0
              ) {
                durasiTampil =
                  `${durasi} hari`;
              }

              if (sisaHari !== null) {
                if (sisaHari < 0) {
                  berakhirDalam =
                    `Berakhir ${Math.abs(
                      sisaHari
                    )} hari lalu`;

                  berakhirClass =
                    "timeline-expired";

                } else if (
                  sisaHari === 0
                ) {
                  berakhirDalam =
                    "Berakhir hari ini";

                  berakhirClass =
                    "timeline-ending";

                } else {
                  berakhirDalam =
                    `${sisaHari} hari lagi`;

                  berakhirClass =
                    sisaHari <= 90
                      ? "timeline-ending"
                      : "timeline-safe";
                }
              }

              return `
                <tr>

                  <td class="timeline-number">
                    ${index + 1}
                  </td>

                  <td class="timeline-description-cell">
                    ${escapeHtml(
                      item.deskripsi ||
                      "-"
                    )}
                  </td>

                  <td>
                    ${tanggal(
                      item.tanggal_mulai
                    )}
                  </td>

                  <td>
                    ${tanggal(
                      item.tanggal_akhir
                    )}
                  </td>

                  <td>
                    ${durasiTampil}
                  </td>

                  <td>
                    <span
                      class="
                        timeline-expiry-text
                        ${berakhirClass}
                      "
                    >
                      ${berakhirDalam}
                    </span>
                  </td>

                  <td>
                    <span
                      class="
                        timeline-status
                        timeline-status-${statusClass}
                      "
                    >
                      ${escapeHtml(status)}
                    </span>
                  </td>

                  <td>
                    <div class="action-buttons">

                      <button
                        type="button"
                        class="btn btn-secondary"
                        onclick="
                          editTimeline(
                            ${Number(item.id)}
                          )
                        "
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        class="btn btn-danger"
                        onclick="
                          hapusTimeline(
                            ${Number(item.id)}
                          )
                        "
                      >
                        Hapus
                      </button>

                    </div>
                  </td>

                </tr>
              `;
            })
            .join("")}

        </tbody>

      </table>

    </div>
  `;
}

// BUKA TAMBAH TIMELINE PROYEK

document.getElementById(
  "tambahTimelineButton"
)?.addEventListener(
  "click",
  () => {
    timelineForm.reset();

    document.getElementById(
      "timelineId"
    ).value = "";

    document.getElementById(
      "timelineModalTitle"
    ).textContent =
      "Tambah Lisensi";

    updatePerhitunganTimeline();

    timelineModal.classList.add(
      "show"
    );
  }
);


// EDIT TIMELINE PROYEK

function editTimeline(id) {
  const item =
    timelineData.find(
      timeline =>
        Number(timeline.id) ===
        Number(id)
    );

  if (!item) {
    alert(
      "Lisensi tidak ditemukan"
    );

    return;
  }

  document.getElementById(
    "timelineId"
  ).value =
    item.id;

  document.getElementById(
    "timelineDeskripsi"
  ).value =
    item.deskripsi || "";

  document.getElementById(
    "timelineTanggalMulai"
  ).value =
    tanggalInput(
      item.tanggal_mulai
    );

  document.getElementById(
    "timelineTanggalAkhir"
  ).value =
    tanggalInput(
      item.tanggal_akhir
    );

  document.getElementById(
    "timelineStatus"
  ).value =
    item.status || "Aktif";

  document.getElementById(
    "timelineModalTitle"
  ).textContent =
    "Edit Lisensi";

  updatePerhitunganTimeline();

  timelineModal.classList.add(
    "show"
  );
}

// SIMPAN TIMELINE PROYEK

timelineForm?.addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    const timelineId =
      document.getElementById(
        "timelineId"
      ).value;

    const payload = {
      deskripsi:
        document.getElementById(
          "timelineDeskripsi"
        ).value.trim(),

      tanggal_mulai:
        document.getElementById(
          "timelineTanggalMulai"
        ).value,

      tanggal_akhir:
        document.getElementById(
          "timelineTanggalAkhir"
        ).value,

      status:
        document.getElementById(
          "timelineStatus"
        ).value
    };

    if (
      payload.tanggal_akhir <
      payload.tanggal_mulai
    ) {
      alert(
        "Tanggal akhir tidak boleh sebelum tanggal mulai"
      );

      return;
    }

    const url =
      timelineId
        ? `/api/proyek/timeline/${timelineId}`
        : `/api/proyek/${proyekId}/timeline`;

    const method =
      timelineId
        ? "PUT"
        : "POST";

    try {
      const response =
        await fetch(
          url,
          {
            method,

            headers: {
              "Content-Type":
                "application/json"
            },

            body:
              JSON.stringify(payload)
          }
        );

      const result =
        await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ||
          "Gagal menyimpan lisensi"
        );
      }

      timelineModal.classList.remove(
        "show"
      );

      await loadTimeline();

    } catch (error) {
      console.error(
        "ERROR SIMPAN TIMELINE:",
        error
      );

      alert(error.message);
    }
  }
);

// HAPUS TIMELINE PROYEK

async function hapusTimeline(id) {
  if (
    !confirm(
      "Hapus lisensi ini?"
    )
  ) {
    return;
  }

  try {
    const response =
      await fetch(
        `/api/proyek/timeline/${id}`,
        {
          method: "DELETE"
        }
      );

    const result =
      await response.json();

    if (!response.ok) {
      throw new Error(
        result.error ||
        "Gagal menghapus lisensi"
      );
    }

    await loadTimeline();

  } catch (error) {
    alert(error.message);
  }
}

// TUTUP MODAL TIMELINE PROYEK

document.getElementById(
  "batalTimeline"
)?.addEventListener(
  "click",
  () => {
    timelineModal.classList.remove(
      "show"
    );
  }
);


// =====================================================
// SELECT DOKUMEN DARI MASTER
// =====================================================

async function loadMasterDokumen() {

  const select =
    document.getElementById(
      "namaDokumen"
    );


  if (!select) {
    return;
  }


  select.innerHTML = `

    <option value="">
      Memuat dokumen...
    </option>

  `;


  select.disabled =
    true;


  try {

    const data =
      await ambilMasterDokumenData();


    select.innerHTML = `

      <option value="">
        Pilih Kode Dokumen
      </option>

    `;


    data.forEach(
      item => {

        const kode =
          ambilKodeMasterDokumen(
            item
          );


        const deskripsi =
          ambilDeskripsiMasterDokumen(
            item
          );


        if (!kode) {
          return;
        }


        const option =
          document.createElement(
            "option"
          );


        /*
         * Database tetap menyimpan kode.
         * Contoh: BAST, KPBJ, PKS.
         */
        option.value =
          kode;


        /*
         * Dropdown menampilkan:
         * KODE - Deskripsi
         */
        option.textContent =
          deskripsi
            ? `${kode} - ${deskripsi}`
            : kode;


        option.dataset.id =
          String(
            item.id || ""
          );


        option.dataset.deskripsi =
          deskripsi;


        select.appendChild(
          option
        );

      }
    );


  } catch (error) {

    console.error(
      "ERROR MASTER DOKUMEN:",
      error
    );


    select.innerHTML = `

      <option value="">
        Gagal memuat dokumen
      </option>

    `;


  } finally {

    select.disabled =
      false;

  }

}

// ======================================================
// DOKUMEN PARTNER
// ======================================================

// ======================================================
// RENDER DOKUMEN PARTNER
// ======================================================

function renderDokumenPartner(dokumen = []) {

  if (
    !Array.isArray(dokumen) ||
    dokumen.length === 0
  ) {
    return `
      <div class="empty">
        Belum ada dokumen partner.
      </div>
    `;
  }

  return dokumen.map(item => {

    const ukuranFile =
      Number(item.ukuran_file || 0);

    const ukuranTampil =
      ukuranFile >= 1024 * 1024
        ? `${(
            ukuranFile / (1024 * 1024)
          ).toFixed(2)} MB`
        : ukuranFile > 0
          ? `${(
              ukuranFile / 1024
            ).toFixed(1)} KB`
          : "";

    const informasiFile =
      item.path_file
        ? `
          <div style="
            margin-top:10px;
            color:#64748b;
            font-size:13px;
          ">
            📎
            ${escapeHtml(
              item.nama_file_asli || "Dokumen"
            )}

            ${
              ukuranTampil
                ? ` • ${ukuranTampil}`
                : ""
            }
          </div>
        `
        : `
          <div style="
            margin-top:10px;
            color:#94a3b8;
            font-size:13px;
          ">
            Belum ada file
          </div>
        `;

    const tombolFile =
  item.path_file
    ? `
      <button
        type="button"
        class="btn-file btn-lihat-file"
        onclick="bukaDokumenPartner(${Number(item.id)}, false)"
      >
        Lihat
      </button>

      <button
        type="button"
        class="btn-file btn-unduh-file"
        onclick="bukaDokumenPartner(${Number(item.id)}, true)"
      >
        Unduh
      </button>
    `
    : "";

    return `
      <div class="dokumen-item">

        <div class="dokumen-info">

          <div class="dokumen-detail">

                 
          <strong>
            ${escapeHtml(
              formatNamaDokumenDetail(
                item.nama_dokumen,
                item.deskripsi_dokumen
              )
            )}
          </strong>

            <div class="label">
              No. Dokumen:
              ${escapeHtml(
                item.nomor_dokumen || "-"
              )}
            </div>

            ${informasiFile}

          </div>

        </div>

        <div class="dokumen-action">

          ${tombolFile}

          <button
            type="button"
            class="btn-file btn-edit-file"
            onclick="editDokumenPartner(${Number(item.id)})"
          >
            Edit
          </button>

          <button
            type="button"
            class="btn-file btn-hapus-file"
            onclick="hapusDokumenPartner(${Number(item.id)})"
          >
            Hapus
          </button>

        </div>

      </div>
    `;

  }).join("");

}
// ======================================================
// TAMBAH DOKUMEN PARTNER
// ======================================================

async function tambahDokumenPartner(proyekPartnerId) {

  if (!proyekPartnerId) {
    alert(
      "ID partner proyek tidak ditemukan."
    );
    return;
  }

  resetDokumenModal();

  activePartnerDokumenUploadId =
    Number(proyekPartnerId);

  activeDokumenEditId = null;
  activePartnerDokumenEditId = null;
  

  await loadMasterDokumen();

  document.getElementById(
    "dokumenModalTitle"
  ).textContent = "Tambah Dokumen Partner";

  document.getElementById(
    "simpanDokumenButton"
  ).textContent = "Simpan Dokumen";

  dokumenModal.classList.add("show");

}

// ======================================================
// EDIT DOKUMEN PARTNER
// ======================================================

async function editDokumenPartner(id) {

  try {

    const partners =
      detailData?.partners || [];

    let dokumen = null;

    let proyekPartnerId = null;

    for (const partner of partners) {

      const ditemukan =
        (partner.dokumen || []).find(
          item =>
            Number(item.id) === Number(id)
        );

      if (ditemukan) {

        dokumen = ditemukan;

        proyekPartnerId =
          partner.proyek_partner_id;

        break;

      }

    }

    if (!dokumen) {
      throw new Error(
        "Dokumen partner tidak ditemukan."
      );
    }

    // RESET FORM DAN STATE

    resetDokumenModal();

    // SET MODE EDIT PARTNER

    activeDokumenEditId = null;

    activePartnerDokumenUploadId =
      Number(proyekPartnerId);

    activePartnerDokumenEditId =
      Number(id);

    // LOAD MASTER DOKUMEN

    await loadMasterDokumen();

    // JUDUL MODAL

    document.getElementById(
      "dokumenModalTitle"
    ).textContent = "Edit Dokumen Partner";

    // NAMA DOKUMEN

    const namaSelect =
      document.getElementById(
        "namaDokumen"
      );

    const namaLama =
      String(
        dokumen.nama_dokumen || ""
      ).trim().toLowerCase();

    const option =
      Array.from(
        namaSelect.options
      ).find(item => {

        const value =
          String(
            item.value || ""
          ).trim().toLowerCase();

        const text =
          String(
            item.textContent || ""
          ).trim().toLowerCase();

        return (
          value === namaLama ||
          text === namaLama ||
          text.startsWith(
            `${namaLama} -`
          )
        );

      });

    if (option) {
      namaSelect.value = option.value;
      namaSelect.dispatchEvent(new Event("change"));
    }

    // NOMOR DOKUMEN

    document.getElementById(
      "nomorDokumen"
    ).value =
      dokumen.nomor_dokumen || "";

    // FILE INPUT

    const fileInput =
      document.getElementById(
        "fileDokumen"
      );

    fileInput.value = "";

    fileInput.required = false;

    // FILE LAMA

    const fileLama =
      document.getElementById(
        "dokumenFileLama"
      );

    fileLama.hidden = false;

    if (dokumen.path_file) {

      fileLama.innerHTML = `
        <strong>File saat ini:</strong>

         <strong>
                ${escapeHtml(
                  dokumen.nama_file_asli ||
                  "Dokumen"
                )}
              </strong>

              &nbsp;

          <button
          type="button"
          class="btn-file btn-lihat-file"
          onclick="bukaDokumenPartner(${Number(dokumen.id)}, false)"
        >
          Lihat
        </button>

        <div class="form-hint">
          Kosongkan upload jika tidak
          ingin mengganti file lama.
        </div>
      `;

    } else {

      fileLama.textContent =
        "Dokumen ini belum memiliki file.";

    }

    // TOMBOL SIMPAN

    document.getElementById(
      "simpanDokumenButton"
    ).textContent = "Simpan Perubahan";

    // BUKA MODAL

    dokumenModal.classList.add("show");

  } catch (error) {

    console.error(
      "ERROR EDIT DOKUMEN PARTNER:",
      error
    );

    alert(error.message);

  }

}

async function hapusDokumenPartner(id) {

  const konfirmasi =
    confirm(
      "Hapus dokumen partner ini?"
    );


  if (!konfirmasi) return;


  try {

    const response =
      await fetch(
        `/api/proyek/partner/dokumen/${id}`,
        {
          method: "DELETE"
        }
      );


    const result =
      await response.json();


    if (!response.ok) {

      throw new Error(
        result.error ||
        "Gagal menghapus dokumen partner"
      );

    }


    await loadDetail();


  } catch (error) {

    console.error(
      "ERROR HAPUS DOKUMEN PARTNER:",
      error
    );

    alert(error.message);

  }

}

async function bukaDokumenPartner(
  dokumenId,
  download = false
) {

  // Buka tab langsung saat tombol diklik
  // agar tidak diblokir oleh browser.

  const tabBaru =
    window.open("", "_blank");

  try {

    const response =
      await fetch(
        `/api/proyek/partner/dokumen/${dokumenId}/file?download=${download}`,
        {
          credentials: "same-origin"
        }
      );

    const result =
      await response.json();

    if (!response.ok) {

      throw new Error(
        result.error ||
        "Gagal mendapatkan URL dokumen"
      );

    }

    if (!result.url) {

      throw new Error(
        "URL dokumen tidak tersedia"
      );

    }

    // Arahkan browser ke presigned URL S3.

    if (tabBaru && !tabBaru.closed) {

      tabBaru.location.href =
        result.url;

    } else {

      window.location.href =
        result.url;

    }

  } catch (error) {

    if (tabBaru && !tabBaru.closed) {
      tabBaru.close();
    }

    console.error(
      "ERROR BUKA DOKUMEN PARTNER:",
      error
    );

    alert(error.message);

  }

}
// ======================================================
// EDIT TERMIN PARTNER
// ======================================================

function editTerminPartner(id) {

  let terminDitemukan = null;
  let partnerDitemukan = null;


  const partners =
    Array.isArray(
      detailData?.partners
    )
      ? detailData.partners
      : [];


  // ==================================================
  // CARI TERMIN DARI SELURUH PARTNER
  // ==================================================

  for (
    const partner
    of partners
  ) {

    const daftarTermin =
      Array.isArray(
        partner?.termin
      )
        ? partner.termin
        : [];


    const termin =
      daftarTermin.find(
        item =>
          Number(item.id) ===
          Number(id)
      );


    if (termin) {

      terminDitemukan =
        termin;

      partnerDitemukan =
        partner;

      break;

    }

  }


  if (
    !terminDitemukan ||
    !partnerDitemukan
  ) {

    alert(
      "Termin partner tidak ditemukan."
    );

    return;

  }


  // ==================================================
  // TENTUKAN ID PARTNER PROYEK
  // ==================================================

  const proyekPartnerId =
    Number(
      partnerDitemukan
        .proyek_partner_id ??
      partnerDitemukan.id
    );


  if (
    !Number.isInteger(
      proyekPartnerId
    ) ||
    proyekPartnerId <= 0
  ) {

    console.error(
      "DATA PARTNER TIDAK VALID:",
      partnerDitemukan
    );

    alert(
      "ID partner proyek tidak valid."
    );

    return;

  }


 activePartnerId =
  Number(
    partnerDitemukan
      .proyek_partner_id ??
    partnerDitemukan.id
  );

  activePartnerTerminId =
    Number(
      terminDitemukan.id
    );


  // ==================================================
  // AMBIL NILAI FINAL PARTNER
  // ==================================================

  const nilaiFinalPartner =
    ambilNilaiFinal(
      partnerDitemukan
    );


  // ==================================================
  // NORMALISASI PERSENTASE
  // ==================================================

  const persentaseText =
    String(
      terminDitemukan
        .persentase ?? ""
    )
      .trim()
      .replace(/%/g, "")
      .replace(",", ".");


  let persentaseValue =
    persentaseText
      ? Number(persentaseText)
      : null;


  if (
    !Number.isFinite(
      persentaseValue
    )
  ) {

    persentaseValue =
      null;

  }


  // ==================================================
  // NORMALISASI NOMINAL
  // ==================================================

  let nominalValue =
    Number(
      terminDitemukan
        .nominal || 0
    );


  if (
    !Number.isFinite(
      nominalValue
    )
  ) {

    nominalValue =
      0;

  }


  // ==================================================
  // HITUNG NILAI YANG BELUM TERSEDIA
  // ==================================================

  if (
    (
      persentaseValue === null ||
      persentaseValue <= 0
    ) &&
    nominalValue > 0 &&
    nilaiFinalPartner > 0
  ) {

    persentaseValue =
      Number(
        (
          nominalValue /
          nilaiFinalPartner *
          100
        ).toFixed(2)
      );

  }


  if (
    nominalValue <= 0 &&
    persentaseValue !== null &&
    persentaseValue > 0 &&
    nilaiFinalPartner > 0
  ) {

    nominalValue =
      Math.round(
        nilaiFinalPartner *
        persentaseValue /
        100
      );

  }


  // ==================================================
  // TENTUKAN INPUT TERAKHIR
  // ==================================================

  inputTerminTerakhir =
    persentaseValue !== null &&
    persentaseValue > 0
      ? "persentase"
      : "nominal";


  // ==================================================
  // AMBIL ELEMEN FORM
  // ==================================================

  const terminIdInput =
    document.getElementById(
      "terminId"
    );

  const namaTerminInput =
    document.getElementById(
      "namaTermin"
    );

  const persentaseInput =
    document.getElementById(
      "persentaseTermin"
    );

  const nominalInput =
    document.getElementById(
      "nominalTermin"
    );

  const statusInput =
    document.getElementById(
      "statusPembayaran"
    );

  const jatuhTempoInput =
    document.getElementById(
      "tanggalJatuhTempo"
    );

  const tanggalBayarInput =
    document.getElementById(
      "tanggalBayar"
    );

  const syaratInput =
    document.getElementById(
      "syaratPembayaran"
    );

  const modalTitle =
    document.getElementById(
      "terminModalTitle"
    );


  // ==================================================
  // ISI DATA FORM
  // ==================================================

  if (terminIdInput) {

    terminIdInput.value =
      String(
        terminDitemukan.id
      );

  }


  if (namaTerminInput) {

    namaTerminInput.value =
      terminDitemukan
        .nama_termin ||
      "";

  }


  /*
   * Dipanggil setelah activePartnerId terisi
   * agar nilai final diambil dari partner,
   * bukan dari klien.
   */

  aturInputTermin();


  if (persentaseInput) {

    /*
     * Jika data lama sudah mempunyai
     * persentase, jangan dibuat disabled.
     */

    if (
      persentaseValue !== null &&
      persentaseValue > 0
    ) {

      persentaseInput.disabled =
        false;

      persentaseInput.required =
        true;

    }


    persentaseInput.value =
      persentaseValue !== null &&
      persentaseValue > 0
        ? String(
            Number(
              persentaseValue.toFixed(2)
            )
          )
        : "";

  }


  if (nominalInput) {
  setNilaiNominal(
    nominalInput,
    nominalValue > 0 ? nominalValue : ""
  );

  if (getNilaiDasarPartnerTermin() <= 0) {
    nominalInput.dispatchEvent(
      new Event("input", {
        bubbles: true
      })
    );
  }
}

  if (statusInput) {

    statusInput.value =
      terminDitemukan
        .status_pembayaran ||
      "Belum Dibayar";

  }


  if (jatuhTempoInput) {

    jatuhTempoInput.value =
      tanggalInput(
        terminDitemukan
          .tanggal_jatuh_tempo
      );

  }


  if (tanggalBayarInput) {

    tanggalBayarInput.value =
      tanggalInput(
        terminDitemukan
          .tanggal_bayar
      );

  }


  if (syaratInput) {

    syaratInput.value =
      terminDitemukan
        .syarat_pembayaran ||
      "";

  }


  if (modalTitle) {

    modalTitle.textContent =
      `Edit Termin Partner - ${
        partnerDitemukan
          .nama_partner ||
        ""
      }`;

  }


  // ==================================================
  // DEBUG SEMENTARA
  // ==================================================

  console.log(
    "EDIT TERMIN PARTNER:",
    {
      proyekPartnerId:
        activePartnerId,

      terminId:
        activePartnerTerminId,

      nilaiFinalPartner,

      persentase:
        persentaseValue,

      nominal:
        nominalValue,

      inputTerakhir:
        inputTerminTerakhir
    }
  );


  // ==================================================
  // BUKA MODAL
  // ==================================================

  bukaModalTermin();

}
// ======================================================
// DELETE TERMIN
// ======================================================

async function hapusTermin(id) {

  const konfirmasi =
    confirm(
      "Hapus termin ini?"
    );


  if (!konfirmasi) return;


  try {

    const response =
      await fetch(
        `/api/proyek/klien/termin/${id}`,
        {
          method: "DELETE"
        }
      );


    const result =
      await response.json();


    if (!response.ok) {

      throw new Error(
        result.error ||
        "Gagal menghapus termin"
      );

    }


    await loadDetail();


  } catch (error) {

    alert(error.message);

  }

}

// ======================================================
// DOKUMEN
// ======================================================

// Urutan flag mengikuti pilihan di Master Dokumen; flag lain menyusul
// berurutan abjad, lalu dokumen yang kodenya tidak ada di master.
const URUTAN_FLAG_DOKUMEN = ["admin", "teknis", "pembayaran"];
const FLAG_DOKUMEN_KOSONG = "Tanpa Flag";

function kunciFlagDokumen(flag) {
  return String(flag || "").trim().toLowerCase();
}

function cariMasterDokumenKlien(namaDokumen) {
  const nama = String(namaDokumen || "").trim();
  if (!nama) return null;
  // Data lama bisa berbentuk "KODE - Deskripsi"; cocokkan kodenya.
  const kode = (nama.includes(" - ") ? nama.split(" - ")[0] : nama).trim().toLowerCase();
  return masterDokumenData.find(item =>
    ambilKodeMasterDokumen(item).toLowerCase() === kode
  ) || null;
}

function namaFlagDokumen(flag) {
  const teks = String(flag || "").trim();
  return teks ? teks.charAt(0).toUpperCase() + teks.slice(1) : FLAG_DOKUMEN_KOSONG;
}

function kelasFlagDokumen(flag) {
  const kunci = kunciFlagDokumen(flag);
  return URUTAN_FLAG_DOKUMEN.includes(kunci) ? `flag-${kunci}` : "flag-lain";
}

function kelompokkanDokumenKlien(daftarDokumen) {
  const grup = new Map();
  const tambahGrup = flag => {
    const kunci = kunciFlagDokumen(flag);
    if (!grup.has(kunci)) grup.set(kunci, { flag: namaFlagDokumen(flag), dokumen: [] });
    return grup.get(kunci);
  };

  // Flag yang ada di master selalu tampil, walau belum ada dokumennya.
  masterDokumenData.forEach(item => {
    if (kunciFlagDokumen(item?.flag)) tambahGrup(item.flag);
  });
  daftarDokumen.forEach(item => {
    tambahGrup(cariMasterDokumenKlien(item.nama_dokumen)?.flag).dokumen.push(item);
  });

  const posisi = kunci => {
    if (!kunci) return [2, ""];
    const i = URUTAN_FLAG_DOKUMEN.indexOf(kunci);
    return i >= 0 ? [0, String(i)] : [1, kunci];
  };
  return [...grup.entries()]
    .filter(([kunci, isi]) => kunci || isi.dokumen.length > 0)
    .sort(([a], [b]) => {
      const [ga, ka] = posisi(a);
      const [gb, kb] = posisi(b);
      return ga - gb || ka.localeCompare(kb, "id-ID");
    })
    .map(([, isi]) => isi);
}

function htmlDokumenKlienItem(item) {

        const dokumenId =
          Number(item.id);

        const ukuranFile =
          Number(item.ukuran_file || 0);

        const ukuranTampil =
          ukuranFile >= 1024 * 1024
            ? `${(
                ukuranFile /
                (1024 * 1024)
              ).toFixed(2)} MB`
            : ukuranFile > 0
              ? `${(
                  ukuranFile / 1024
                ).toFixed(1)} KB`
              : "";

        const informasiFile =
          item.path_file
            ? `
              <div style="
                margin-top:10px;
                color:#64748b;
                font-size:13px;
              ">
                📎
                ${
                  escapeHtml(
                    item.nama_file_asli ||
                    "Dokumen"
                  )
                }

                ${
                  ukuranTampil
                    ? ` • ${ukuranTampil}`
                    : ""
                }
              </div>
            `
            : `
              <div style="
                margin-top:10px;
                color:#94a3b8;
                font-size:13px;
              ">
                Belum ada file
              </div>
            `;

        return `
          <div class="dokumen-item">

            <div class="dokumen-info">

              <div class="dokumen-detail">

                    <strong>
              ${
                escapeHtml(
                  formatNamaDokumenDetail(
                    item.nama_dokumen,
                    item.deskripsi_dokumen
                  )
                )
              }
            </strong>

                <div class="label">
                  No. Dokumen:
                  ${
                    escapeHtml(
                      item.nomor_dokumen ||
                      "-"
                    )
                  }
                </div>

                ${informasiFile}

              </div>

            </div>

            <div class="dokumen-action">

              ${
                item.path_file
                  ? `
                    <button
                      type="button"
                      class="btn-file btn-lihat-file"
                      onclick="
                        bukaDokumenKlien(
                          ${dokumenId},
                          false
                        )
                      "
                    >
                      Lihat
                    </button>

                    <button
                      type="button"
                      class="btn-file btn-unduh-file"
                      onclick="
                        bukaDokumenKlien(
                          ${dokumenId},
                          true
                        )
                      "
                    >
                      Unduh
                    </button>
                  `
                  : ""
              }

              <button
                type="button"
                class="btn-file btn-edit-file"
                onclick="
                  editDokumenKlien(
                    ${dokumenId}
                  )
                "
              >
                Edit
              </button>

              <button
                type="button"
                class="btn-danger"
                onclick="
                  hapusDokumen(
                    ${dokumenId}
                  )
                "
              >
                Hapus
              </button>

            </div>

          </div>
        `;

}

function renderDokumen(klien) {

  const container =
    document.getElementById(
      "dokumenContainer"
    );

  if (!container) return;

  const daftarDokumen =
    Array.isArray(klien?.dokumen)
      ? klien.dokumen
      : [];

  const grup = kelompokkanDokumenKlien(daftarDokumen);

  if (daftarDokumen.length === 0 && grup.length === 0) {

    container.innerHTML = `
      <div class="empty">
        Belum ada dokumen.
      </div>
    `;

    if (syaratDokumenState.dimuat) renderSyaratDokumen();
    return;
  }

  container.innerHTML = `
    <div class="dokumen-flag-grid">
      ${grup.map(({ flag, dokumen }, index) => {
        const kunci = kunciFlagDokumen(flag) || "__tanpa_flag__";
        const ciut = flagDokumenDiciutkan.has(kunci);
        const idIsi = `dokumenFlagIsi${index}`;
        return `
        <section class="dokumen-flag-group ${kelasFlagDokumen(flag)}${ciut ? " is-ciut" : ""}" aria-label="Dokumen ${escapeHtml(flag)}">
          <button type="button" class="dokumen-flag-header" data-flag-dokumen="${escapeHtml(kunci)}"
            aria-expanded="${ciut ? "false" : "true"}" aria-controls="${idIsi}"
            title="${ciut ? "Tampilkan" : "Sembunyikan"} dokumen ${escapeHtml(flag)}">
            <span class="dokumen-flag-judul">
              <span class="dokumen-flag-chevron" aria-hidden="true"></span>
              <span class="dokumen-flag-badge">${escapeHtml(flag)}</span>
            </span>
            <span class="dokumen-flag-count">${dokumen.length} dokumen</span>
          </button>
          <div class="dokumen-flag-isi" id="${idIsi}"${ciut ? " hidden" : ""}>
          ${
            dokumen.length
              ? `<div class="dokumen-flag-list">${dokumen.map(htmlDokumenKlienItem).join("")}</div>`
              : `<div class="dokumen-flag-empty">Belum ada dokumen ${escapeHtml(flag)}.</div>`
          }
          </div>
        </section>
      `;
      }).join("")}
    </div>
  `;

  // Status Syarat Dokumen bergantung pada Dokumen Klien.
  if (syaratDokumenState.dimuat) renderSyaratDokumen();

}

// Grup flag yang diciutkan diingat per browser (hanya kenyamanan tampilan).
const KUNCI_FLAG_DOKUMEN_CIUT = "detailProyek.dokumenFlagCiut";

const flagDokumenDiciutkan = new Set((() => {
  try {
    const data = JSON.parse(localStorage.getItem(KUNCI_FLAG_DOKUMEN_CIUT) || "[]");
    return Array.isArray(data) ? data.map(String) : [];
  } catch {
    return [];
  }
})());

function simpanFlagDokumenDiciutkan() {
  try {
    localStorage.setItem(KUNCI_FLAG_DOKUMEN_CIUT, JSON.stringify([...flagDokumenDiciutkan]));
  } catch {
    // Penyimpanan diblokir: status ciut hanya berlaku sampai halaman dimuat ulang.
  }
}

document.getElementById("dokumenContainer")?.addEventListener("click", event => {
  const tombol = event.target.closest(".dokumen-flag-header[data-flag-dokumen]");
  if (!tombol) return;

  const group = tombol.closest(".dokumen-flag-group");
  const isi = group?.querySelector(".dokumen-flag-isi");
  const kunci = tombol.dataset.flagDokumen;
  const ciut = !group.classList.contains("is-ciut");
  const flag = tombol.querySelector(".dokumen-flag-badge")?.textContent || "";

  group.classList.toggle("is-ciut", ciut);
  if (isi) isi.hidden = ciut;
  tombol.setAttribute("aria-expanded", String(!ciut));
  tombol.title = `${ciut ? "Tampilkan" : "Sembunyikan"} dokumen ${flag}`;

  if (ciut) flagDokumenDiciutkan.add(kunci);
  else flagDokumenDiciutkan.delete(kunci);
  simpanFlagDokumenDiciutkan();
});


// ======================================================
// LIHAT DAN UNDUH DOKUMEN KLIEN DARI S3
// ======================================================

async function bukaDokumenKlien(
  dokumenId,
  download = false
) {

  const tabFile = window.open(
    "",
    "_blank"
  );

  try {

    if (tabFile) {
      tabFile.document.title =
        "Memuat dokumen";

      tabFile.document.body.textContent =
        "Sedang mengambil dokumen...";
    }

    const response = await fetch(
      `/api/proyek/klien/dokumen/${dokumenId}/file?download=${download}`
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error ||
        "Gagal mengambil dokumen"
      );
    }

    if (!result.url) {
      throw new Error(
        "URL dokumen tidak tersedia"
      );
    }

    if (tabFile) {
      tabFile.location.replace(
        result.url
      );
    } else {
      window.location.href =
        result.url;
    }

  } catch (error) {

    if (tabFile && !tabFile.closed) {
      tabFile.close();
    }

    console.error(
      "ERROR BUKA DOKUMEN KLIEN:",
      error
    );

    alert(error.message);

  }

}

// ======================================================
// DOKUMEN KLIEN
// ======================================================

const dokumenModal =
  document.getElementById(
    "dokumenModal"
  );
// ======================================================
// BUKA MODAL DOKUMEN
// ======================================================
// ======================================================
// STATE DOKUMEN
// Pastikan deklarasi ini hanya SATU KALI di file
// ======================================================

// let activeDokumenEditId = null;
// let activePartnerDokumenUploadId = null;


// ======================================================
// HELPER RESET MODAL DOKUMEN
// ======================================================

function resetDokumenModal() {

  const form =
    document.getElementById(
      "dokumenForm"
    );

  const title =
    document.getElementById(
      "dokumenModalTitle"
    );

  const fileLama =
    document.getElementById(
      "dokumenFileLama"
    );

  const saveButton =
    document.getElementById(
      "simpanDokumenButton"
    );


  // ================================================
  // RESET STATE
  // ================================================

  activeDokumenEditId =
    null;

  activePartnerDokumenUploadId =
    null;


  // ================================================
  // RESET FORM
  // ================================================

  form?.reset();


  // ================================================
  // RESET TITLE
  // ================================================

  if (title) {

    title.textContent =
      "Tambah Dokumen Klien";

  }


  // ================================================
  // HILANGKAN INFO FILE LAMA
  // ================================================

  if (fileLama) {

    fileLama.hidden =
      true;

    fileLama.innerHTML =
      "";

  }


  // ================================================
  // RESET BUTTON
  // ================================================

  if (saveButton) {

    saveButton.textContent =
      "Simpan Dokumen";

    saveButton.disabled =
      false;

  }

}


// ======================================================
// TAMBAH DOKUMEN KLIEN
// ======================================================

const tambahDokumenButton =
  document.getElementById(
    "tambahDokumenButton"
  );


if (tambahDokumenButton) {

  tambahDokumenButton.addEventListener(
    "click",
    async () => {

      try {

        // ============================================
        // CEK DATA KLIEN
        // Jangan cek .id karena struktur detailData
        // tidak menggunakan detailData.klien.id
        // ============================================

        if (!detailData?.klien) {

          alert(
            "Proyek belum memiliki klien."
          );

          return;

        }


        // ============================================
        // RESET MODE
        // ============================================

        activeDokumenEditId =
          null;

        activePartnerDokumenUploadId =
          null;


        // ============================================
        // RESET FORM
        // ============================================

        const form =
          document.getElementById(
            "dokumenForm"
          );

        form?.reset();


        // ============================================
        // RESET FILE LAMA
        // ============================================

        const fileLama =
          document.getElementById(
            "dokumenFileLama"
          );

        if (fileLama) {

          fileLama.hidden =
            true;

          fileLama.innerHTML =
            "";

        }


        // ============================================
        // LOAD MASTER DOKUMEN
        // ============================================

        await loadMasterDokumen();


        // ============================================
        // TITLE
        // ============================================

        const title =
          document.getElementById(
            "dokumenModalTitle"
          );

        if (title) {

          title.textContent =
            "Tambah Dokumen Klien";

        }


        // ============================================
        // BUTTON
        // ============================================

        const saveButton =
          document.getElementById(
            "simpanDokumenButton"
          );

        if (saveButton) {

          saveButton.textContent =
            "Simpan Dokumen";

          saveButton.disabled =
            false;

        }


        // ============================================
        // BUKA MODAL
        // ============================================

        dokumenModal?.classList.add(
          "show"
        );


      } catch (error) {

        console.error(
          "ERROR BUKA TAMBAH DOKUMEN:",
          error
        );


        alert(
          error.message ||
          "Gagal membuka form dokumen."
        );

      }

    }
  );

}


// ======================================================
// BATAL / TUTUP MODAL DOKUMEN
// ======================================================

const batalDokumen =
  document.getElementById(
    "batalDokumen"
  );


if (batalDokumen) {

  batalDokumen.addEventListener(
    "click",
    () => {

      // ============================================
      // TUTUP
      // ============================================

      dokumenModal?.classList.remove(
        "show"
      );


      // ============================================
      // RESET SEMUA STATE
      // ============================================

      resetDokumenModal();

    }
  );

}

// ======================================================
// MODAL INFORMASI DOKUMEN
// ======================================================

function tampilkanModalDokumen(
  judul,
  pesan
) {
  let modal =
    document.getElementById(
      "alertDokumenDialog"
    );

  if (!modal) {
    const style =
      document.createElement("style");

    style.textContent = `
      #alertDokumenDialog {
        box-sizing: border-box;
        width: min(420px, calc(100vw - 32px));
        max-height: calc(100dvh - 32px);
        margin: auto;
        padding: 32px 28px 26px;
        overflow: auto;
        border: 1px solid #e2e8f0;
        border-radius: 24px;
        background: #ffffff;
        color: #0f172a;
        font-family: inherit;
        text-align: center;
        box-shadow: 0 24px 80px rgba(15, 23, 42, .24);
      }

      #alertDokumenDialog::backdrop {
        background: rgba(15, 23, 42, .48);
        backdrop-filter: blur(5px);
      }

      #alertDokumenDialog .ad-icon {
        display: grid;
        place-items: center;
        width: 76px;
        height: 76px;
        margin: 0 auto 22px;
        border: 8px solid #fffbeb;
        border-radius: 24px;
        background: #fef3c7;
        color: #d97706;
      }

      #alertDokumenDialog h2 {
        margin: 0 0 10px;
        color: #0f172a;
        font-size: 23px;
        font-weight: 700;
        line-height: 1.35;
      }

      #alertDokumenDialog p {
        margin: 0;
        color: #64748b;
        font-size: 14px;
        line-height: 1.7;
        overflow-wrap: anywhere;
      }

      #alertDokumenDialog .ad-button {
        width: 100%;
        margin-top: 26px;
        padding: 13px 18px;
        border: none;
        border-radius: 12px;
        background: #2563eb;
        color: white;
        font: inherit;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: background .15s ease;
      }

      #alertDokumenDialog .ad-button:hover {
        background: #1d4ed8;
      }

      #alertDokumenDialog .ad-button:focus-visible {
        outline: 3px solid #93c5fd;
        outline-offset: 3px;
      }
    `;

    document.head.appendChild(style);

    modal =
      document.createElement("dialog");

    modal.id = "alertDokumenDialog";

    modal.setAttribute(
      "role",
      "alertdialog"
    );

    modal.setAttribute(
      "aria-labelledby",
      "alertDokumenJudul"
    );

    modal.setAttribute(
      "aria-describedby",
      "alertDokumenPesan"
    );

    modal.innerHTML = `
      <div class="ad-icon" aria-hidden="true">
        <svg
          width="34"
          height="34"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <path d="M14 2v6h6"/>
          <path d="M12 12v4"/>
          <path d="M12 19h.01"/>
        </svg>
      </div>

      <h2 id="alertDokumenJudul"></h2>
      <p id="alertDokumenPesan"></p>

      <form method="dialog">
        <button
          type="submit"
          class="ad-button"
          autofocus
        >
          Mengerti
        </button>
      </form>
    `;

    document.body.appendChild(modal);
  }

  modal.querySelector(
    "#alertDokumenJudul"
  ).textContent = judul;

  modal.querySelector(
    "#alertDokumenPesan"
  ).textContent = pesan;

  if (!modal.open) {
    modal.showModal();
  }
}

// ======================================================
// SIMPAN DOKUMEN
// TAMBAH / EDIT KLIEN / TAMBAH PARTNER
// ======================================================

const dokumenForm =
  document.getElementById(
    "dokumenForm"
  );


if (dokumenForm) {

  dokumenForm.addEventListener(
    "submit",
    async event => {

      event.preventDefault();


      const saveButton =
        document.getElementById(
          "simpanDokumenButton"
        );


      try {

        // ============================================
        // CEGAH DOUBLE SUBMIT
        // ============================================

        if (saveButton?.disabled) {
          return;
        }
        // Maksimal 20 MB per file.
        const batasUkuranDokumen =
          20 * 1024 * 1024;

        const fileInput =
          document.getElementById(
            "fileDokumen"
          );

        const fileTerlaluBesar =
          Array.from(
            fileInput?.files || []
          ).some(
            file =>
              file.size > batasUkuranDokumen
          );

        if (fileTerlaluBesar) {
          tampilkanModalDokumen(
            "File Terlalu Besar",
            "Pastikan dokumen tidak melebihi 20 MB."
          );

          return;
        }


        if (saveButton) {
        


          saveButton.disabled =
            true;

          saveButton.textContent =
            "Menyimpan...";

        }

          // Berlaku untuk dokumen KLIEN dan PARTNER.

          const batasUkuran =
            20 * 1024 * 1024;

          const melebihiBatas =
            Array.from(
              fileInput?.files || []
            ).some(file => file.size > batasUkuran);

          if (melebihiBatas) {
            // Tombol mungkin sudah dinonaktifkan
            // oleh kode di atas bagian ini.
            if (saveButton) {
              saveButton.disabled = false;

              saveButton.textContent =
                activeDokumenEditId ||
                activePartnerDokumenEditId
                  ? "Simpan Perubahan"
                  : "Simpan Dokumen";
            }

            tampilkanModalDokumen(
              "File Terlalu Besar",
              "Pastikan dokumen tidak melebihi 20 MB."
            );

            return;
          }

        // ============================================
        // FORM DATA
        // ============================================

        const formData =
          new FormData(
            dokumenForm
          );


        // ============================================
        // DEBUG ISI FORM
        // ============================================

        console.log(
          "FORM DOKUMEN:",
          Object.fromEntries(
            formData.entries()
          )
        );


        console.log(
          "STATE DOKUMEN:",
          {
            activeDokumenEditId,
            activePartnerDokumenUploadId
          }
        );


        let url = "";
let method = "";

// ============================================
// EDIT DOKUMEN PARTNER
// ============================================

if (
  Number(activePartnerDokumenEditId) > 0
) {

  url =
    `/api/proyek/partner/dokumen/${
      activePartnerDokumenEditId
    }`;

  method = "PUT";

}

// ============================================
// EDIT DOKUMEN KLIEN
// ============================================

else if (
  Number(activeDokumenEditId) > 0
) {

  url =
    `/api/proyek/klien/dokumen/${
      activeDokumenEditId
    }`;

  method = "PUT";

}

// ============================================
// TAMBAH DOKUMEN PARTNER
// ============================================

else if (
  Number(activePartnerDokumenUploadId) > 0
) {

  url =
    `/api/proyek/partner/${
      activePartnerDokumenUploadId
    }/dokumen`;

  method = "POST";

}

// ============================================
// TAMBAH DOKUMEN KLIEN
// ============================================

else {

  const proyekKlienId =
    Number(
      detailData?.klien?.proyek_klien_id ||
      detailData?.klien?.id
    );

  if (
    !Number.isInteger(proyekKlienId) ||
    proyekKlienId <= 0
  ) {
    throw new Error(
      "ID proyek klien tidak ditemukan."
    );
  }

  url =
    `/api/proyek/klien/${
      proyekKlienId
    }/dokumen`;

  method = "POST";

}


        // ============================================
        // DEBUG REQUEST
        // ============================================

        console.log(
          "REQUEST DOKUMEN:",
          {
            method,
            url
          }
        );


        // ============================================
        // REQUEST
        // ============================================

        const response =
          await fetch(
            url,
            {
              method,
              body:
                formData
            }
          );


        // ============================================
        // RESPONSE
        // ============================================

        const contentType =
          response.headers.get(
            "content-type"
          ) || "";


        let result;


        if (
          contentType.includes(
            "application/json"
          )
        ) {

          result =
            await response.json();

        } else {

          const text =
            await response.text();


          throw new Error(
            text ||
            `Server error (${response.status})`
          );

        }


        if (!response.ok) {

          throw new Error(
            result.error ||
            "Gagal menyimpan dokumen."
          );

        }


        console.log(
          "DOKUMEN BERHASIL:",
          result
        );


        // ============================================
        // TUTUP MODAL
        // ============================================

        dokumenModal?.classList.remove(
          "show"
        );


        // ============================================
        // RESET STATE
        // ============================================

        resetDokumenModal();


        // ============================================
        // REFRESH DETAIL
        // ============================================

        await loadDetail();


      } catch (error) {

        console.error(
          "ERROR SIMPAN DOKUMEN:",
          error
        );


       const pesanError =
      String(error.message || "");

      const fileTerlaluBesar =
        error.code === "LIMIT_FILE_SIZE" ||
        /LIMIT_FILE_SIZE|File too large/i.test(
          pesanError
        );

      if (fileTerlaluBesar) {
        tampilkanModalDokumen(
          "File Terlalu Besar",
          "Pastikan dokumen tidak melebihi 20 MB."
        );
      } else {
        // Jangan tampilkan halaman HTML error server.
        const responsHtml =
          /<!doctype|<html|<head|<body|<pre/i.test(
            pesanError
          );

        tampilkanModalDokumen(
          "Gagal Menyimpan Dokumen",
          responsHtml
            ? "Dokumen belum berhasil disimpan. Silakan coba kembali."
            : pesanError ||
              "Terjadi kesalahan saat menyimpan dokumen."
        );
      }


        // ============================================
        // BUTTON AKTIF KEMBALI
        // ============================================

        if (saveButton) {

          saveButton.disabled = false;

          saveButton.textContent =
            activeDokumenEditId ||
            activePartnerDokumenEditId
              ? "Simpan Perubahan"
              : "Simpan Dokumen";

        }

      }

    }
  );

}

// ======================================================
// EDIT DOKUMEN KLIEN
// ======================================================

async function editDokumenKlien(id) {

  try {

    const dokumen =
      detailData?.klien?.dokumen?.find(
        item =>
          Number(item.id) ===
          Number(id)
      );


    if (!dokumen) {

      throw new Error(
        "Dokumen tidak ditemukan."
      );

    }


 // ===============================================
// MODE EDIT DOKUMEN KLIEN
// ===============================================

activeDokumenEditId =
  Number(id);

// Nonaktifkan seluruh mode dokumen Partner
activePartnerDokumenEditId =
  null;

activePartnerDokumenUploadId =
  null;

    // ===============================================
    // RESET
    // ===============================================

    const form =
      document.getElementById(
        "dokumenForm"
      );

    form?.reset();


    // ===============================================
    // LOAD MASTER DOKUMEN
    // ===============================================

    await loadMasterDokumen();


    // ===============================================
    // TITLE
    // ===============================================

    const title =
      document.getElementById(
        "dokumenModalTitle"
      );

    if (title) {

      title.textContent =
        "Edit Dokumen Klien";

    }


    // ===============================================
    // NAMA DOKUMEN
    // ===============================================

    const namaSelect =
      document.getElementById(
        "namaDokumen"
      );


    if (namaSelect) {

      const namaLama =
        String(
          dokumen.nama_dokumen || ""
        )
          .trim()
          .toLowerCase();


      const option =
        Array.from(
          namaSelect.options
        ).find(item => {

          const value =
            String(
              item.value || ""
            )
              .trim()
              .toLowerCase();


          const text =
            String(
              item.textContent || ""
            )
              .trim()
              .toLowerCase();


          return (
            value === namaLama ||
            text === namaLama ||
            text.startsWith(
              `${namaLama} `
            ) ||
            text.startsWith(
              `${namaLama} -`
            )
          );

        });


      if (option) {

        namaSelect.value =
          option.value;
        namaSelect.dispatchEvent(new Event("change"));

      } else {

        console.warn(
          "Nama dokumen tidak ditemukan di master:",
          dokumen.nama_dokumen
        );

      }

    }


    // ===============================================
    // NOMOR DOKUMEN
    // ===============================================

    const nomorInput =
      document.getElementById(
        "nomorDokumen"
      );


    if (nomorInput) {

      nomorInput.value =
        dokumen.nomor_dokumen ||
        "";

    }


    // ===============================================
    // FILE INPUT
    // ===============================================

    const fileInput =
      document.getElementById(
        "fileDokumen"
      );


    if (fileInput) {

      fileInput.value = "";
      fileInput.required = false;

    }


    // ===============================================
    // FILE LAMA
    // ===============================================

    const fileLama =
      document.getElementById(
        "dokumenFileLama"
      );


    if (fileLama) {

      if (dokumen.path_file) {

        fileLama.hidden =
          false;


        fileLama.innerHTML = `

          <div
            style="
              padding:12px 14px;
              margin-bottom:16px;
              background:#f8fafc;
              border:1px solid #e2e8f0;
              border-radius:10px;
            "
          >

            <div
              style="
                font-size:13px;
                color:#64748b;
                margin-bottom:5px;
              "
            >
              File saat ini
            </div>


            <div>

              <strong>
                ${escapeHtml(
                  dokumen.nama_file_asli ||
                  "Dokumen"
                )}
              </strong>

              &nbsp;

             <button
              type="button"
              class="btn-file btn-lihat-file"
              onclick="bukaDokumenKlien(${Number(dokumen.id)}, false)"
            >
              Lihat
            </button>

            </div>


            <div
              style="
                font-size:12px;
                color:#94a3b8;
                margin-top:5px;
              "
            >
              Kosongkan Upload Dokumen
              jika tidak ingin mengganti file.
            </div>

          </div>

        `;

      } else {

        fileLama.hidden =
          false;


        fileLama.innerHTML = `

          <div
            style="
              padding:12px 14px;
              margin-bottom:16px;
              background:#f8fafc;
              border:1px solid #e2e8f0;
              border-radius:10px;
              color:#64748b;
            "
          >
            Dokumen ini belum memiliki file.
          </div>

        `;

      }

    }


    // ===============================================
    // BUTTON
    // ===============================================

    const saveButton =
      document.getElementById(
        "simpanDokumenButton"
      );


    if (saveButton) {

      saveButton.textContent =
        "Simpan Perubahan";

    }


    // ===============================================
    // OPEN MODAL
    // ===============================================

    dokumenModal?.classList.add(
      "show"
    );


  } catch (error) {

    console.error(
      "ERROR EDIT DOKUMEN:",
      error
    );


    alert(
      error.message
    );

  }

}

// ======================================================
// HAPUS DOKUMEN
// ======================================================

async function hapusDokumen(id) {

  const konfirmasi =
    confirm(
      "Hapus dokumen ini?"
    );


  if (!konfirmasi) return;


  try {

    const response =
      await fetch(
        `/api/proyek/klien/dokumen/${id}`,
        {
          method: "DELETE"
        }
      );


    const result =
      await response.json();


    if (!response.ok) {

      throw new Error(
        result.error ||
        "Gagal menghapus dokumen"
      );

    }


    await loadDetail();


  } catch (error) {

    alert(error.message);

  }

}

// FORMAT WAKTU CHECKLIST
function formatTanggalWaktu(value) {

  if (!value) return "-";


  return new Date(value)
    .toLocaleString(
      "id-ID",
      {
        dateStyle: "medium",
        timeStyle: "short"
      }
    );

}

// ======================================================
// PARTNER
// ======================================================

function renderPartner(partners) {
  const container =
    document.getElementById(
      "partnerContainer"
    );

  if (!container) {
    return;
  }

  if (
    !Array.isArray(partners) ||
    partners.length === 0
  ) {
    container.innerHTML = `
      <div class="empty">
        Belum ada partner.
      </div>
    `;

    return;
  }

  container.innerHTML =
    partners
      .map((item, index) => {
        const nilaiSubmitPartner =
  nilaiSubmitPartnerTampil(item);

const nilaiFinalPartner =
  nilaiFinalPartnerTampil(item);

        const bisnisPerformance =
          nilaiSubmitPartner > 0
            ? (
                (
                  nilaiSubmitPartner -
                  nilaiFinalPartner
                ) /
                nilaiSubmitPartner
              ) * 100
            : 0;

        const informasiBerakhir =
          berakhirDalam(
            item.tanggal_akhir
          );
        
        const terminHtml =
          renderTerminPartner(
            item.termin || [],
            nilaiFinalPartner
          );

        return `
          <div class="partner-detail-card">
            <div class="partner-detail-header">
              <div>
                <div class="partner-name">
                  ${
                    item.nama_partner ||
                    item.inisial ||
                    "-"
                  }
                </div>
              </div>
            </div>

            <div
              class="
                contract-expiry
                ${informasiBerakhir.className}
              "
            >
              <div class="contract-expiry-label">
                Berakhir Dalam
              </div>

              <div class="contract-expiry-value">
                ${informasiBerakhir.text}
              </div>
            </div>

            <div class="grid">
              <div class="info">
                <div class="label">
                  Tanggal Mulai
                </div>

                <div class="value">
                  ${
                    tanggal(
                      item.tanggal_mulai
                    )
                  }
                </div>
              </div>

              <div class="info">
                <div class="label">
                  Tanggal Akhir
                </div>

                <div class="value">
                  ${
                    tanggal(
                      item.tanggal_akhir
                    )
                  }
                </div>
              </div>

              <div class="info">
                <div class="label">
                  Durasi
                </div>

                <div class="value">
                  ${
                    selisihTanggal(
                      item.tanggal_mulai,
                      item.tanggal_akhir
                    )
                  }
                </div>
              </div>

              <div class="info">
                <div class="label">
                  Model Pembayaran
                </div>

                <div class="value">
                  ${
                    item.model_pembayaran ||
                    item.metode_pembayaran ||
                    "-"
                  }
                </div>
              </div>

              <div class="info">
                <div class="label">
                  Nilai Submit
                </div>

                <div class="value">
                  ${
                    rupiah(
                      nilaiSubmitPartner
                    )
                  }
                </div>
              </div>

              <div class="info">
                <div class="label">
                  Nilai Final
                </div>

                <div class="value">
                  ${
                    rupiah(
                      nilaiFinalPartner
                    )
                  }
                </div>
              </div>

              <div class="info">
                <div class="label">
                  Bisnis Performance
                </div>

                <div class="value">
                  ${
                    bisnisPerformance
                      .toFixed(2)
                  }%
                </div>
              </div>

              <div class="info">
                <div class="label">
                  Status Pengadaan
                </div>

                <div class="value">
                  ${
                    item.status_pengadaan ||
                    "-"
                  }
                </div>
              </div>

              <div class="info">
                <div class="label">
                  Status Teknis
                </div>

                <div class="value">
                  ${
                    item.status_teknis ||
                    "-"
                  }
                </div>
              </div>
            </div>

            <section class="termin-panel" aria-labelledby="terminPartnerTitle-${Number(item.proyek_partner_id)}">
              <header class="termin-panel-header">
                <h3 id="terminPartnerTitle-${Number(item.proyek_partner_id)}">Termin Pembayaran</h3>
                <button
                  type="button"
                  class="termin-button is-primary"
                  onclick="tambahTerminPartner(${Number(item.proyek_partner_id)})"
                >
                  + Tambah Termin
                </button>
              </header>

              ${buatToolbarExcelTermin("partner", item.proyek_partner_id, item.termin)}
              ${terminHtml}
            </section>

            <div class="partner-sub-section">
              <div class="partner-sub-header">
                <div>
                  <div class="partner-sub-title">
                    Dokumen Partner
                  </div>

                  <div class="partner-sub-description">
                    Dokumen kontrak dan administrasi partner
                  </div>
                </div>

                <button
                  type="button"
                  class="btn btn-secondary"
                  onclick="
                    tambahDokumenPartner(
                      ${item.proyek_partner_id}
                    )
                  "
                >
                  + Tambah Dokumen
                </button>
              </div>

              ${
                renderDokumenPartner(
                  item.dokumen || []
                )
              }
            </div>
          </div>
        `;
      })
      .join("");
}

// ======================================================
// TERMIN PARTNER
// ======================================================

function renderTerminPartner(termin = [], nilaiFinal = 0) {
  if (!Array.isArray(termin) || termin.length === 0) {
    return '<p class="termin-empty">Belum ada termin pembayaran partner.</p>';
  }

  const nilaiFinalPartner = Number(nilaiFinal) || 0;
  const baris = termin.map(item => {
    let persentase = Number(item.persentase);
    let nominal = Number(item.nominal);

    if (nilaiFinalPartner > 0) {
      if ((!Number.isFinite(nominal) || nominal <= 0) && Number.isFinite(persentase) && persentase > 0) {
        nominal = nilaiFinalPartner * persentase / 100;
      }
      if ((!Number.isFinite(persentase) || persentase <= 0) && Number.isFinite(nominal) && nominal > 0) {
        persentase = nominal / nilaiFinalPartner * 100;
      }
    }

    const teksPersentase = Number.isFinite(persentase) && persentase > 0 ? `${persentase.toFixed(2)}%` : "—";
    const teksNominal = Number.isFinite(nominal) && nominal > 0 ? rupiah(nominal) : rupiah(0);
    return buatBarisTerminPembayaran(item, teksPersentase, teksNominal, true);
  });

  return `
    <div class="termin-table-wrap" role="region" aria-label="Daftar termin partner" tabindex="0">
      <table class="termin-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col">Termin</th>
            <th scope="col" class="termin-number">Persentase</th>
            <th scope="col" class="termin-number">Nominal</th>
            <th scope="col">Status</th>
            <th scope="col">Tanggal Tagihan</th>
            <th scope="col">Tanggal Bayar</th>
            <th scope="col">Syarat Pembayaran</th>
            <th scope="col">Aksi</th>
          </tr>
        </thead>
        <tbody role="rowgroup">${baris.join("")}</tbody>
      </table>
    </div>`;
}

// ======================================================
// EDIT INFORMASI PROYEK
// ======================================================

// ======================================================
// HELPER SELECT OPTION BERDASARKAN ID ATAU NAMA
// ======================================================
function pilihOption(selectElement, id, nama) {
  if (!selectElement) return false;

  const nilaiId =
    id !== null &&
    id !== undefined
      ? String(id)
      : "";

  const nilaiNama =
    String(nama || "")
      .trim()
      .toLowerCase();

  const optionDitemukan =
    Array.from(selectElement.options).find(option => {
      const optionValue =
        String(option.value || "").trim();

      const optionText =
        String(option.textContent || "")
          .trim()
          .toLowerCase();

      return (
        (nilaiId && optionValue === nilaiId) ||
        (nilaiNama && optionText === nilaiNama)
      );
    });

  if (!optionDitemukan) {
    selectElement.value = "";
    return false;
  }

  selectElement.value =
    optionDitemukan.value;

  return true;
}
// ======================================================
// LOAD JENIS PROYEK AKTIF
// ======================================================
async function loadJenisProyekEdit() {
  const select =
    document.getElementById(
      "editJenisProyek"
    );

  select.innerHTML = `
    <option value="">
      Pilih Jenis Proyek
    </option>
  `;

  const response =
    await fetch(
      "/api/proyek/jenis"
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.error ||
      "Gagal mengambil jenis proyek"
    );
  }

  data.forEach(item => {
    const option =
      document.createElement("option");

    option.value = item.id;
    option.textContent =
      item.name ||
      item.nama ||
      item.jenis_proyek;

    select.appendChild(option);
  });
}

// ======================================================
// LOAD SUB JENIS PROYEK AKTIF
// ======================================================
async function loadSubJenisProyekEdit(
  jenisId
) {
  const select =
    document.getElementById(
      "editSubJenisProyek"
    );

  select.innerHTML = `
    <option value="">
      Pilih Sub Jenis Proyek
    </option>
  `;

  if (!jenisId) return;

  const response =
    await fetch(
      `/api/proyek/sub-jenis?jenis_id=${encodeURIComponent(
        jenisId
      )}`
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.error ||
      "Gagal mengambil sub jenis proyek"
    );
  }

  data.forEach(item => {
    const option =
      document.createElement("option");

    option.value = item.id;
    option.textContent =
      item.name ||
      item.nama ||
      item.sub_jenis_proyek;

    select.appendChild(option);
  });
}

// ======================================================
// LOAD STATUS FINAL AKTIF
// ======================================================
async function loadStatusFinalEdit() {
  const select =
    document.getElementById(
      "editStatusFinal"
    );

  select.innerHTML = `
    <option value="">
      Pilih Status
    </option>
  `;

  const response =
    await fetch(
      "/api/proyek/status?flag=final"
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.error ||
      "Gagal mengambil status final"
    );
  }

  data.forEach(item => {
    const option =
      document.createElement("option");

    /*
     * Jika kolom proyek masih menyimpan nama status,
     * option.value akan memakai deskripsi.
     *
     * Jika PUT API sudah memakai status_final_id,
     * ubah menjadi: option.value = item.id;
     */
    option.value =
      item.deskripsi ||
      item.name ||
      item.nama;

    option.dataset.id = item.id;

    option.textContent =
      item.deskripsi ||
      item.name ||
      item.nama;

    select.appendChild(option);
  });
}

// ======================================================
// EVENT PERUBAHAN JENIS PROYEK
// ======================================================
const editJenisProyek =
  document.getElementById(
    "editJenisProyek"
  );

editJenisProyek.addEventListener(
  "change",
  async function () {
    try {
      await loadSubJenisProyekEdit(
        this.value
      );
    } catch (error) {
      console.error(
        "ERROR LOAD SUB JENIS:",
        error
      );
    }
  }
);

// ======================================================
// BUKA MODAL EDIT INFORMASI PROYEK
// ======================================================
const editProyekButton =
  document.getElementById(
    "editProyekButton"
  );

editProyekButton.addEventListener(
  "click",
  async () => {
    const proyek =
      detailData?.proyek;

    if (!proyek) {
      alert(
        "Data proyek belum tersedia"
      );
      return;
    }

    try {
      // ================================================
      // FIELD BIASA
      // ================================================
      document.getElementById(
        "editNamaProyek"
      ).value =
        proyek.nama_proyek || "";
      
     const inputNamaPengadaan =
        document.querySelector(
          "#editProyekForm #editNamaPengadaanKlien"
        );

      if (!inputNamaPengadaan) {
        throw new Error(
          "Input Nama Pengadaan tidak ditemukan di form Edit Proyek"
        );
      }

      inputNamaPengadaan.value =
        proyek.nama_pengadaan ?? "";

      document.getElementById(
        "editDeskripsi"
      ).value =
        proyek.deskripsi || "";


      // ================================================
      // KATEGORI
      // ================================================
      await loadKategoriEdit();

      editKategoriDipilih = [];

      let kategoriIds = [];

      if (
        Array.isArray(
          proyek.kategori_produk_ids
        )
      ) {
        kategoriIds =
          proyek.kategori_produk_ids
            .map(Number)
            .filter(Boolean);
      } else if (
        proyek.kategori_produk_id
      ) {
        kategoriIds = [
          Number(
            proyek.kategori_produk_id
          )
        ];
      }

      const selectKategori =
        document.getElementById(
          "editKategoriSelect"
        );

      kategoriIds.forEach(id => {
        const option =
          Array.from(
            selectKategori.options
          ).find(item =>
            Number(item.value) === id
          );

        if (!option) return;

        editKategoriDipilih.push({
          id,
          nama:
            option.textContent.trim()
        });
      });

      renderEditKategori();


      // ================================================
      // LOAD JENIS DAN STATUS TERLEBIH DAHULU
      // ================================================
      await Promise.all([
        loadJenisProyekEdit(),
        loadStatusFinalEdit()
      ]);


      // ================================================
      // PILIH JENIS PROYEK
      // ================================================
      const selectJenis =
        document.getElementById(
          "editJenisProyek"
        );

      pilihOption(
        selectJenis,
        proyek.jenis_proyek_id,
        proyek.jenis_proyek
      );

      const jenisIdTerpilih =
        selectJenis.value;


      // ================================================
      // LOAD DAN PILIH SUB JENIS
      // ================================================
      await loadSubJenisProyekEdit(
        jenisIdTerpilih
      );

      const selectSubJenis =
        document.getElementById(
          "editSubJenisProyek"
        );

      pilihOption(
        selectSubJenis,
        proyek.sub_jenis_proyek_id,
        proyek.sub_jenis_proyek
      );


      // ================================================
      // PILIH STATUS FINAL
      // ================================================
      const selectStatus =
        document.getElementById(
          "editStatusFinal"
        );

      pilihOption(
        selectStatus,
        proyek.status_final_id,
        proyek.status_final
      );


      // ================================================
      // BUKA MODAL SETELAH SEMUA NILAI SELESAI
      // ================================================
      document.getElementById(
        "editProyekModal"
      ).classList.add("show");

    } catch (error) {
      console.error(
        "ERROR BUKA EDIT PROYEK:",
        error
      );

      alert(
        `Gagal membuka edit proyek: ${error.message}`
      );
    }
  }
);

document.getElementById("batalEditProyek")?.addEventListener("click", () => {
  document.getElementById("editProyekModal")?.classList.remove("show");
});

// ======================================================
// TOTAL TERMIN TRANSAKSI
// ======================================================

function getTotalTerminTransaksi() {

  if (
    detailData?.proyek?.jenis_proyek !==
    "Transaksi"
  ) {

    return null;

  }


  const termin =
    detailData?.klien?.termin || [];


  return termin.reduce(
    (total, item) => {

      return (
        total +
        Number(
          item.nominal || 0
        )
      );

    },
    0
  );

}

// ======================================================
// EDIT PIC
// ======================================================

const editPicButton =
  document.getElementById("editPicButton");

const editPicModal =
  document.getElementById("editPicModal");

const editPicContainer =
  document.getElementById(
    "editPicContainer"
  );

const batalEditPic =
  document.getElementById(
    "batalEditPic"
  );


if (editPicButton) {

  editPicButton.addEventListener(
    "click",
    async () => {

      try {

        const response =
          await fetch("/api/pic");

        const allPic =
          await response.json();


        if (!response.ok) {

          throw new Error(
            allPic.error ||
            "Gagal mengambil PIC"
          );

        }


        const selectedIds =
          new Set(
            (detailData.pic || [])
              .map(
                item =>
                  Number(item.id)
              )
          );


        editPicContainer.innerHTML =
          allPic.map(item => {

            const checked =
              selectedIds.has(
                Number(item.id)
              )
                ? "checked"
                : "";


            return `
              <label
                style="
                  display:flex;
                  align-items:center;
                  gap:12px;
                  padding:12px;
                  border:1px solid #e5e7eb;
                  border-radius:10px;
                  margin-bottom:8px;
                  cursor:pointer;
                "
              >

                <input
                  type="checkbox"
                  name="editPic"
                  value="${item.id}"
                  ${checked}
                  style="
                    width:auto;
                    min-height:auto;
                  "
                >

                <div>

                  <strong>
                    ${item.nama || "-"}
                  </strong>

                  <div class="label">
                    ${item.jabatan || "-"}
                  </div>

                </div>

              </label>
            `;

          }).join("");


        editPicModal.classList.add(
          "show"
        );


      } catch (error) {

        console.error(
          "ERROR LOAD PIC:",
          error
        );

        alert(error.message);

      }

    }
  );

}


if (batalEditPic) {

  batalEditPic.addEventListener(
    "click",
    () => {

      editPicModal.classList.remove(
        "show"
      );

    }
  );

}


// ======================================================
// EDIT KLIEN
// ======================================================

const editKlienButton =
  document.getElementById(
    "editKlienButton"
  );

const editKlienModal =
  document.getElementById(
    "editKlienModal"
  );

const editKlienId =
  document.getElementById(
    "editKlienId"
  );

const batalEditKlien =
  document.getElementById(
    "batalEditKlien"
  );


// ======================================================
// PILIH OPTION BERDASARKAN ID ATAU DESKRIPSI
// ======================================================

function pilihStatusEdit(
  select,
  statusId,
  statusNama
) {
  if (!select) return false;

  const targetId =
    statusId !== null &&
    statusId !== undefined
      ? String(statusId).trim()
      : "";

  const targetNama =
    String(statusNama || "")
      .trim()
      .toLowerCase();

  const optionDitemukan =
    Array.from(
      select.options
    ).find(option => {
      const optionId =
        String(
          option.dataset.id || ""
        ).trim();

      const optionValue =
        String(option.value || "")
          .trim()
          .toLowerCase();

      const optionText =
        String(
          option.textContent || ""
        )
          .trim()
          .toLowerCase();

      return (
        (
          targetId &&
          optionId === targetId
        ) ||
        (
          targetNama &&
          (
            optionValue === targetNama ||
            optionText === targetNama
          )
        )
      );
    });

  if (optionDitemukan) {
    select.value =
      optionDitemukan.value;

    return true;
  }

  /*
   * Jika status tersimpan tetapi tidak ada
   * di master status aktif, tampilkan tetap.
   */
  if (statusNama) {
    const optionLama =
      document.createElement(
        "option"
      );

    optionLama.value =
      String(statusNama).trim();

    optionLama.textContent =
      `${String(statusNama).trim()} (Tidak Aktif)`;

    optionLama.dataset.legacy =
      "true";

    select.appendChild(
      optionLama
    );

    select.value =
      optionLama.value;

    return true;
  }

  select.value = "";

  return false;
}

// ======================================================
// PILIH OPTION BIASA BERDASARKAN VALUE ATAU TEXT
// ======================================================

function pilihSelectBerdasarkanNama(
  select,
  nilai
) {
  if (!select) return false;

  const target =
    String(nilai || "")
      .trim()
      .toLowerCase();

  if (!target) {
    select.value = "";
    return false;
  }

  const optionDitemukan =
    Array.from(
      select.options
    ).find(option => {
      const optionValue =
        String(option.value || "")
          .trim()
          .toLowerCase();

      const optionText =
        String(
          option.textContent || ""
        )
          .trim()
          .toLowerCase();

      return (
        optionValue === target ||
        optionText === target
      );
    });

  if (optionDitemukan) {
    select.value =
      optionDitemukan.value;

    return true;
  }

  select.value = "";

  return false;
}


// ======================================================
// LOAD STATUS PENGADAAN DAN STATUS TEKNIS
// ======================================================

async function loadStatusEditKlien() {
  const statusPengadaanSelect =
    document.getElementById(
      "editStatusPengadaanKlien"
    );

  const statusTeknisSelect =
    document.getElementById(
      "editStatusTeknisKlien"
    );

  if (
    !statusPengadaanSelect ||
    !statusTeknisSelect
  ) {
    throw new Error(
      "Dropdown status klien tidak ditemukan"
    );
  }

  statusPengadaanSelect.innerHTML = `
    <option value="">
      Memuat status...
    </option>
  `;

  statusTeknisSelect.innerHTML = `
    <option value="">
      Memuat status...
    </option>
  `;

  const response =
    await fetch(
      "/api/proyek/status"
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.error ||
      "Gagal mengambil status proyek"
    );
  }

  if (!Array.isArray(data)) {
    throw new Error(
      "Format data status tidak valid"
    );
  }


  // ====================================================
  // FILTER STATUS PENGADAAN
  // ====================================================

  const statusPengadaan =
    data.filter(item =>
      String(item.flag || "")
        .trim()
        .toLowerCase() ===
      "pengadaan"
    );


  // ====================================================
  // FILTER STATUS TEKNIS
  // ====================================================

  const statusTeknis =
    data.filter(item =>
      String(item.flag || "")
        .trim()
        .toLowerCase() ===
      "teknis"
    );


  // ====================================================
  // ISI STATUS PENGADAAN
  // ====================================================

  statusPengadaanSelect.innerHTML = `
    <option value="">
      Pilih Status Pengadaan
    </option>
  `;

  statusPengadaan.forEach(item => {
    const deskripsi =
      String(
        item.deskripsi || ""
      ).trim();

    if (!deskripsi) return;

    const option =
      document.createElement(
        "option"
      );

    option.value =
      deskripsi;

    option.textContent =
      deskripsi;

    option.dataset.id =
      item.id;

    statusPengadaanSelect.appendChild(
      option
    );
  });


  // ====================================================
  // ISI STATUS TEKNIS
  // ====================================================

  statusTeknisSelect.innerHTML = `
    <option value="">
      Pilih Status Teknis
    </option>
  `;

  statusTeknis.forEach(item => {
    const deskripsi =
      String(
        item.deskripsi || ""
      ).trim();

    if (!deskripsi) return;

    const option =
      document.createElement(
        "option"
      );

    option.value =
      deskripsi;

    option.textContent =
      deskripsi;

    option.dataset.id =
      item.id;

    statusTeknisSelect.appendChild(
      option
    );
  });

// ======================================================
// MEDIA PENGADAAN DARI MASTER STATUS
// FLAG: mpengadaan
// ======================================================

const mediaPengadaanSelect = document.getElementById(
  "editMetodePengadaanKlien"
);

if (mediaPengadaanSelect) {
  mediaPengadaanSelect.replaceChildren(
    new Option(
      "Pilih Media Pengadaan",
      ""
    )
  );

  const daftarMediaPengadaan = data.filter(item => {
    const flag = String(
      item.flag || ""
    ).trim().toLowerCase();

    const status = String(
      item.status ?? "Aktif"
    ).trim().toLowerCase();

    return (
      flag === "mpengadaan" &&
      status === "aktif"
    );
  });

  daftarMediaPengadaan.forEach(item => {
    const nama = String(
      item.deskripsi ||
      item.nama ||
      item.name ||
      ""
    ).trim();

    if (!nama) return;

    const option = new Option(
      nama,
      nama
    );

    option.dataset.id = item.id;

    mediaPengadaanSelect.appendChild(option);
  });
}

  console.log(
    "MASTER STATUS EDIT KLIEN:",
    {
      pengadaan:
        statusPengadaan,

      teknis:
        statusTeknis
    }
  );
}

// ======================================================
// LOAD MASTER KLIEN
// ======================================================

async function loadMasterKlienEdit() {
  const response =
    await fetch(
      "/api/proyek/klien"
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.error ||
      "Gagal mengambil master klien"
    );
  }

  if (!Array.isArray(data)) {
    throw new Error(
      "Format data master klien tidak valid"
    );
  }

  editKlienId.innerHTML = `
    <option value="">
      Pilih Klien
    </option>
  `;

  data.forEach(item => {
    const option =
      document.createElement(
        "option"
      );

    option.value =
      item.id;

    option.textContent =
      item.perusahaan_klien;

    editKlienId.appendChild(
      option
    );
  });
}

// ======================================================
// BUKA MODAL TAMBAH / EDIT KLIEN
// ======================================================

if (editKlienButton) {
  editKlienButton.addEventListener(
    "click",
    async () => {
      try {
        /*
         * Jika proyek belum memiliki klien,
         * gunakan object kosong agar modal
         * tetap dapat dibuka.
         */
        const klien =
          detailData?.klien || {};

        const modeTambahKlien =
          !detailData?.klien;


        // ==============================================
        // UBAH JUDUL MODAL
        // ==============================================

        const judulModal =
          editKlienModal?.querySelector(
            ".modal-header h3"
          );

        if (judulModal) {
          judulModal.textContent =
            modeTambahKlien
              ? "Tambah Data Klien"
              : "Edit Data Klien";
        }


        // ==============================================
        // UBAH TEKS TOMBOL UTAMA
        // ==============================================

        const tombolSimpan =
          editKlienForm?.querySelector(
            'button[type="submit"]'
          );

        if (tombolSimpan) {
          tombolSimpan.textContent =
            modeTambahKlien
              ? "Tambah Klien"
              : "Simpan Perubahan";
        }


        // ==============================================
        // LOAD MASTER KLIEN DAN STATUS
        // ==============================================

        await Promise.all([
          loadMasterKlienEdit(),
          loadStatusEditKlien()
        ]);


        // ==============================================
        // ISI DROPDOWN KLIEN
        // ==============================================

        if (editKlienId) {
        editKlienId.value = String(
          klien.klien_id ?? ""
        );

        editKlienId.dispatchEvent(
          new Event("change", {
            bubbles: true
          })
        );
      }


        // ==============================================
        // ISI NILAI SUBMIT DAN NEGO
        // ==============================================

      setNilaiNominal(
        "editNilaiSubmitKlien",
        klien.nilai_submit
      );

      setNilaiNominal(
        "editNilaiNego1Klien",
        klien.nilai_nego_1
      );

      setNilaiNominal(
        "editNilaiNego2Klien",
        klien.nilai_nego_2
      );

      setNilaiNominal(
        "editNilaiNego3Klien",
        klien.nilai_nego_3
      );


        // ==============================================
        // ISI TANGGAL
        // ==============================================

        document.getElementById(
          "editTanggalMulaiKlien"
        ).value =
          tanggalInput(
            klien.tanggal_mulai
          );

        document.getElementById(
          "editTanggalAkhirKlien"
        ).value =
          tanggalInput(
            klien.tanggal_akhir
          );


        // ==============================================
        // MODEL PEMBAYARAN
        // ==============================================

        const modelPembayaranSelect =
          document.getElementById(
            "editModelPembayaranKlien"
          );

        if (modeTambahKlien) {
          modelPembayaranSelect.value =
            "";
        } else {
          pilihSelectBerdasarkanNama(
            modelPembayaranSelect,

            klien.model_pembayaran ||
            klien.metode_pembayaran
          );
        }

        // ======================================================
        // ISI MEDIA PENGADAAN SAAT EDIT
        // ======================================================

        const mediaPengadaanSelect = document.getElementById(
          "editMetodePengadaanKlien"
        );

        if (modeTambahKlien) {
          mediaPengadaanSelect.value = "";
        } else {
          pilihStatusEdit(
            mediaPengadaanSelect,

            klien.metode_pengadaan_id ||
            klien.media_pengadaan_id ||
            null,

            mediaPengadaanKlienTampil(klien)
          );
        }


        // ==============================================
        // STATUS PENGADAAN
        // ==============================================

        const statusPengadaanSelect =
          document.getElementById(
            "editStatusPengadaanKlien"
          );

        if (modeTambahKlien) {
          statusPengadaanSelect.value =
            "";
        } else {
          pilihStatusEdit(
            statusPengadaanSelect,

            klien.status_pengadaan_id ||
            null,

            klien.status_pengadaan
          );
        }


        // ==============================================
        // STATUS TEKNIS
        // ==============================================

        const statusTeknisSelect =
          document.getElementById(
            "editStatusTeknisKlien"
          );

        if (modeTambahKlien) {
          statusTeknisSelect.value =
            "";
        } else {
          pilihStatusEdit(
            statusTeknisSelect,

            klien.status_teknis_id ||
            null,

            klien.status_teknis
          );
        }


        // ==============================================
        // SIMPAN MODE PADA FORM
        // ==============================================

        if (editKlienForm) {
          editKlienForm.dataset.mode =
            modeTambahKlien
              ? "tambah"
              : "edit";
        }


        // ==============================================
        // DEBUG
        // ==============================================

        console.log(
          "BUKA MODAL KLIEN:",
          {
            mode:
              modeTambahKlien
                ? "tambah"
                : "edit",

            proyek_id:
              proyekId,

            proyek_klien_id:
              klien.proyek_klien_id ||
              null,

            klien_id:
              klien.klien_id ||
              null
          }
        );


        // ==============================================
        // BUKA MODAL
        // ==============================================

        if (!editKlienModal) {
          throw new Error(
            "Modal edit klien tidak ditemukan"
          );
        }

        editKlienModal.classList.add(
          "show"
        );

      } catch (error) {
        console.error(
          "ERROR LOAD EDIT KLIEN:",
          error
        );

        alert(
          `Gagal membuka data klien: ${error.message}`
        );
      }
    }
  );
}
// ======================================================
// TOMBOL BATAL EDIT KLIEN
// ======================================================

if (batalEditKlien) {
  batalEditKlien.addEventListener(
    "click",
    () => {
      editKlienModal.classList.remove(
        "show"
      );
    }
  );
}

// ======================================================
// KELOLA PARTNER
// ======================================================

const editPartnerButton =
  document.getElementById(
    "editPartnerButton"
  );

const editPartnerModal =
  document.getElementById(
    "editPartnerModal"
  );

const editPartnerContainer =
  document.getElementById(
    "editPartnerContainer"
  );

const batalEditPartner =
  document.getElementById(
    "batalEditPartner"
  );


let masterPartnerEdit = [];


let masterStatusPartnerEdit = [];


// ======================================================
// OPTION STATUS PARTNER
// ======================================================

function statusPartnerOptions(
  flag,
  selectedValue = ""
) {
  const selected =
    String(selectedValue || "")
      .trim()
      .toLowerCase();

  const daftarStatus =
    masterStatusPartnerEdit.filter(
      item =>
        String(item.flag || "")
          .trim()
          .toLowerCase() ===
        String(flag || "")
          .trim()
          .toLowerCase()
    );

  return `
    <option value="">
      Pilih Status
    </option>

    ${daftarStatus
      .map(item => {
        const deskripsi =
          item.deskripsi ||
          item.nama ||
          item.name ||
          "";

        const isSelected =
          String(deskripsi)
            .trim()
            .toLowerCase() ===
          selected;

        return `
          <option
            value="${deskripsi}"
            data-id="${item.id}"
            ${
              isSelected
                ? "selected"
                : ""
            }
          >
            ${deskripsi}
          </option>
        `;
      })
      .join("")}
  `;
}


// ======================================================
// OPTION MODEL PEMBAYARAN
// ======================================================

function modelPembayaranPartnerOptions(
  selectedValue = ""
) {
  const selected =
    String(selectedValue || "")
      .trim()
      .toLowerCase();

  const daftar = [
    "Tahunan",
    "Bulanan",
    "Termin",
    "One Time Charge"
  ];

  return `
    <option value="">
      Pilih Model Pembayaran
    </option>

    ${daftar
      .map(item => `
        <option
          value="${item}"
          ${
            item.toLowerCase() ===
            selected
              ? "selected"
              : ""
          }
        >
          ${item}
        </option>
      `)
      .join("")}
  `;
}
// ======================================================
// BUAT OPTION MASTER PARTNER
// ======================================================

function partnerOptions(
  selectedId = ""
) {

  return `
    <option value="">
      Pilih Partner
    </option>

    ${masterPartnerEdit.map(
      partner => `
        <option
          value="${partner.id}"
          ${
            Number(partner.id) ===
            Number(selectedId)
              ? "selected"
              : ""
          }
        >
          ${partner.nama_partner}
        </option>
      `
    ).join("")}
  `;

}

// ======================================================
// BUAT CARD PARTNER
// ======================================================

function buatPartnerCard(
  item = {},
  index = 0
) {
  const proyekPartnerId =
    item.proyek_partner_id || "";

  return `
    <div
      class="card edit-partner-card"
      data-edit-partner="${proyekPartnerId}"
      style="
        margin-bottom:18px;
        border:1px solid #e5e7eb;
        border-radius:16px;
        padding:24px;
      "
    >
      <div
        style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:12px;
          margin-bottom:24px;
        "
      >
        <strong class="partner-card-title">
          Partner ${index + 1}
        </strong>

        <button
          type="button"
          class="btn-danger"
          onclick="hapusPartnerCard(this)"
        >
          Hapus Partner
        </button>
      </div>

      <input
        type="hidden"
        class="edit-proyek-partner-id"
        value="${proyekPartnerId}"
      >

      <div class="form-group">
        <label>
          Partner
        </label>

        <select
          class="edit-partner-id"
          required
        >
          ${
            partnerOptions(
              item.partner_id
            )
          }
        </select>
      </div>

      <div class="form-grid">
        <div class="form-group">
          <label>
            Nilai Submit
          </label>

          <input
            type="text"
            inputmode="numeric"
            class="edit-partner-submit input-rupiah"
            value="${formatNominalDatabase(
              item.nilai_submit
            )}"
            autocomplete="off"
          >
        </div>

        <div class="form-group">
          <label>
            Nilai Nego 1
          </label>

          <input
            type="text"
            inputmode="numeric"
            class="edit-partner-nego1 input-rupiah"
            value="${formatNominalDatabase(
              item.nilai_nego_1
            )}"
            autocomplete="off"
          >
        </div>

        <div class="form-group">
          <label>
            Nilai Nego 2
          </label>

          <input
            type="text"
            inputmode="numeric"
            class="edit-partner-nego2 input-rupiah"
           value="${formatNominalDatabase(
              item.nilai_nego_2
            )}"
            autocomplete="off"
          >
        </div>

        <div class="form-group">
          <label>
            Nilai Nego 3
          </label>

          <input
            type="text"
            inputmode="numeric"
            class="edit-partner-nego3 input-rupiah"
           value="${formatNominalDatabase(
            item.nilai_nego_3
          )}"
            autocomplete="off"
          >
        </div>

        <div class="form-group">
          <label>
            Tanggal Mulai
          </label>

          <input
            type="date"
            class="edit-partner-mulai"
            value="${
              tanggalInput(
                item.tanggal_mulai
              )
            }"
          >
        </div>

        <div class="form-group">
          <label>
            Tanggal Akhir
          </label>

          <input
            type="date"
            class="edit-partner-akhir"
            value="${
              tanggalInput(
                item.tanggal_akhir
              )
            }"
          >
        </div>

        <div
          class="form-group"
          style="grid-column:1 / -1;"
        >
          <label>
            Model Pembayaran
          </label>

          <select
            class="edit-partner-model-pembayaran"
          >
            ${
              modelPembayaranPartnerOptions(
                item.model_pembayaran ||
                item.metode_pembayaran
              )
            }
          </select>
        </div>

        <div class="form-group">
          <label>
            Status Pengadaan
          </label>

          <select
            class="edit-partner-pengadaan"
          >
            ${
              statusPartnerOptions(
                "pengadaan",
                item.status_pengadaan
              )
            }
          </select>
        </div>

        <div class="form-group">
          <label>
            Status Teknis
          </label>

          <select
            class="edit-partner-teknis"
          >
            ${
              statusPartnerOptions(
                "teknis",
                item.status_teknis
              )
            }
          </select>
        </div>
      </div>
    </div>
  `;
}


// ======================================================
// UPDATE NOMOR PARTNER
// ======================================================

function updateNomorPartner() {

  const cards =
    editPartnerContainer
      .querySelectorAll(
        ".edit-partner-card"
      );

  cards.forEach(
    (card, index) => {

      const title =
        card.querySelector(
          ".partner-card-title"
        );

      if (title) {

        title.textContent =
          `Partner ${index + 1}`;

      }

    }
  );

}


// ======================================================
// TAMBAH PARTNER
// ======================================================

function tambahPartnerCard() {

  const list =
    document.getElementById(
      "editPartnerList"
    );

  if (!list) return;


  const index =
    list.querySelectorAll(
      ".edit-partner-card"
    ).length;


  list.insertAdjacentHTML(
    "beforeend",
    buatPartnerCard(
      {},
      index
    )
  );


  updateNomorPartner();

}

// ======================================================
// HAPUS PARTNER DARI FORM
// ======================================================

function hapusPartnerCard(
  button
) {

  const card =
    button.closest(
      ".edit-partner-card"
    );

  if (!card) return;


  const namaPartner =
    card.querySelector(
      ".edit-partner-id"
    );

  const nama =
    namaPartner &&
    namaPartner.options[
      namaPartner.selectedIndex
    ]
      ? namaPartner.options[
          namaPartner.selectedIndex
        ].text
      : "partner ini";


  const konfirmasi =
    confirm(
      `Hapus ${nama} dari proyek?`
    );


  if (!konfirmasi) return;


  card.remove();

  updateNomorPartner();

}

// ======================================================
// BUKA KELOLA PARTNER
// ======================================================

if (editPartnerButton) {

  editPartnerButton.addEventListener(
    "click",
    async () => {

      try {

        const [
          responsePartner,
          responseStatus
        ] = await Promise.all([
          fetch("/api/proyek/partner"),
          fetch("/api/proyek/status")
        ]);

        const dataPartner =
          await responsePartner.json();

        const dataStatus =
          await responseStatus.json();

        if (!responsePartner.ok) {
          throw new Error(
            dataPartner.error ||
            "Gagal mengambil master partner"
          );
        }

        if (!responseStatus.ok) {
          throw new Error(
            dataStatus.error ||
            "Gagal mengambil status proyek"
          );
        }

        masterPartnerEdit =
          Array.isArray(dataPartner)
            ? dataPartner
            : [];

        masterStatusPartnerEdit =
          Array.isArray(dataStatus)
            ? dataStatus
            : [];

        const partners =
          detailData.partners || [];


        editPartnerContainer.innerHTML = `

          <form id="editPartnerForm">

            <div id="editPartnerList">

              ${
                partners.length
                  ? partners.map(
                      (
                        item,
                        index
                      ) =>
                        buatPartnerCard(
                          item,
                          index
                        )
                    ).join("")
                  : `
                    <div
                      id="partnerKosongInfo"
                      class="empty"
                      style="
                        margin-bottom:16px;
                      "
                    >
                      Proyek belum memiliki partner.
                    </div>
                  `
              }

            </div>


            <div
              style="
                margin-top:16px;
                margin-bottom:24px;
              "
            >

              <button
                type="button"
                class="btn-secondary"
                id="tambahPartnerEditButton"
              >
                + Tambah Partner
              </button>

            </div>


            <div
              style="
                display:flex;
                justify-content:flex-end;
                gap:10px;
              "
            >

              <button
                type="button"
                class="btn-secondary"
                id="batalPartnerForm"
              >
                Batal
              </button>

              <button
                type="submit"
                class="btn-primary"
              >
                Simpan Perubahan
              </button>

            </div>

          </form>

        `;


        editPartnerModal.classList.add(
          "show"
        );


        // ===============================
        // TAMBAH PARTNER
        // ===============================

        document.getElementById(
          "tambahPartnerEditButton"
        ).addEventListener(
          "click",
          () => {

            const info =
              document.getElementById(
                "partnerKosongInfo"
              );

            if (info) {
              info.remove();
            }

            tambahPartnerCard();

          }
        );


        // ===============================
        // BATAL
        // ===============================

        document.getElementById(
          "batalPartnerForm"
        ).addEventListener(
          "click",
          () => {

            editPartnerModal
              .classList.remove(
                "show"
              );

          }
        );


        // ===============================
        // SIMPAN
        // ===============================

        document.getElementById(
          "editPartnerForm"
        ).addEventListener(
          "submit",
          async event => {

            event.preventDefault();


            const cards =
              editPartnerContainer
                .querySelectorAll(
                  ".edit-partner-card"
                );


            const partnerPayload =
              Array.from(cards)
                .map(card => {

                  function numberOrNull(
                selector
              ) {
                const input =
                  card.querySelector(
                    selector
                  );

                if (!input) {
                  return null;
                }

                return nominalOrNull(
                  input.value
                );
              }


                  return {

                    proyek_partner_id:
                      card.querySelector(
                        ".edit-proyek-partner-id"
                      ).value
                        ? Number(
                            card.querySelector(
                              ".edit-proyek-partner-id"
                            ).value
                          )
                        : null,


                    partner_id:
                      Number(
                        card.querySelector(
                          ".edit-partner-id"
                        ).value
                      ),


                    nilai_submit:
                      numberOrNull(
                        ".edit-partner-submit"
                      ),


                    nilai_nego_1:
                      numberOrNull(
                        ".edit-partner-nego1"
                      ),


                    nilai_nego_2:
                      numberOrNull(
                        ".edit-partner-nego2"
                      ),


                    nilai_nego_3:
                      numberOrNull(
                        ".edit-partner-nego3"
                      ),


                    tanggal_mulai:
                      card.querySelector(
                        ".edit-partner-mulai"
                      ).value || null,


                    tanggal_akhir:
                      card.querySelector(
                        ".edit-partner-akhir"
                      ).value || null,

                    model_pembayaran:
                      card.querySelector(
                        ".edit-partner-model-pembayaran"
                      ).value || null,

                    status_pengadaan:
                      card.querySelector(
                        ".edit-partner-pengadaan"
                      ).value.trim() || null,


                    status_teknis:
                      card.querySelector(
                        ".edit-partner-teknis"
                      ).value.trim() || null

                  };

                });


            // ===============================
            // VALIDASI PARTNER
            // ===============================

            const partnerKosong =
              partnerPayload.some(
                item =>
                  !item.partner_id
              );


            if (partnerKosong) {

              alert(
                "Partner wajib dipilih."
              );

              return;

            }


            try {

              const saveResponse =
                await fetch(
                  `/api/proyek/${proyekId}/partners`,
                  {

                    method: "PUT",

                    headers: {
                      "Content-Type":
                        "application/json"
                    },

                    body:
                      JSON.stringify({
                        partners:
                          partnerPayload
                      })

                  }
                );


              const result =
                await saveResponse.json();


              if (!saveResponse.ok) {

                throw new Error(
                  result.error ||
                  "Gagal memperbarui partner"
                );

              }


              editPartnerModal
                .classList.remove(
                  "show"
                );


              await loadDetail();


            } catch (error) {

              console.error(
                "ERROR UPDATE PARTNER:",
                error
              );

              alert(
                error.message
              );

            }

          }
        );


      } catch (error) {

        console.error(
          "ERROR LOAD PARTNER:",
          error
        );

        alert(
          error.message
        );

      }

    }
  );

}


// ======================================================
// BATAL KELOLA PARTNER
// ======================================================

if (batalEditPartner) {

  batalEditPartner.addEventListener(
    "click",
    () => {

      editPartnerModal
        .classList.remove(
          "show"
        );

    }
  );

}

// ======================================================
// NILAI SUBMIT PARTNER TAMPIL
// ======================================================

// =====================================================
// NILAI FINAL PARTNER UNTUK TAMPILAN
// =====================================================
function nilaiFinalPartnerTampil(partner) {
  // Prioritaskan nilai kontrak yang sudah tersedia.
  // Jika kosong / nol, gunakan total nominal termin.
  return (
    nilaiTerakhir(partner) ||
    ambilNilaiFinal(partner)
  );
}

// =====================================================
// NILAI SUBMIT PARTNER UNTUK TAMPILAN
// =====================================================
function nilaiSubmitPartnerTampil(partner) {
  const jenis = String(
    detailData?.proyek?.jenis_proyek || ""
  )
    .trim()
    .toLowerCase();

  const termin = Array.isArray(partner?.termin)
    ? partner.termin
    : [];

  // Transaksi: nilai submit berasal dari total termin.
  if (jenis.includes("transaksi")) {
    return termin.reduce(
      (total, item) =>
        total +
        Math.max(
          angkaTermin(item?.nominal),
          0
        ),
      0
    );
  }

  const nilaiSubmit = angkaTermin(
    partner?.nilai_submit
  );

  const nilaiKontrak = nilaiTerakhir(partner);

  if (
    nilaiSubmit > 0 ||
    nilaiKontrak > 0
  ) {
    return nilaiSubmit;
  }

  // Submit dan final sama-sama nol:
  // gunakan jumlah nominal seluruh termin partner.
  return nilaiFinalPartnerTampil(partner);
}

// ======================================================
// TAMBAH TERMIN PARTNER
// ======================================================

function tambahTerminPartner(
  proyekPartnerId
) {

  console.log(
    "TAMBAH TERMIN PARTNER:",
    proyekPartnerId
  );

  // tandai bahwa termin yang sedang
  // dikelola adalah termin partner
  activePartnerId =
    Number(proyekPartnerId);

  activePartnerTerminId =
    null;


  // reset form
  const form =
    document.getElementById(
      "terminForm"
    );

  if (form) {
    form.reset();
  }


  // kosongkan ID termin
  const terminId =
    document.getElementById(
      "terminId"
    );

  if (terminId) {
    terminId.value = "";
  }


  // judul modal
  const title =
    document.getElementById(
      "terminModalTitle"
    );

  if (title) {
    title.textContent =
      "Tambah Termin Partner";
  }

aturInputTermin();


  // buka modal
  const modal =
    document.getElementById(
      "terminModal"
    );

  if (!modal) {

    console.error(
      "terminModal tidak ditemukan"
    );

    return;

  }


  bukaModalTermin();

}
// ======================================================
// SIMPAN EDIT PROYEK
// ======================================================
const editProyekForm =
  document.getElementById(
    "editProyekForm"
  );

if (editProyekForm) {
  editProyekForm.addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      // Ambil elemen dropdown
      const jenisSelect =
        document.getElementById(
          "editJenisProyek"
        );

      const subJenisSelect =
        document.getElementById(
          "editSubJenisProyek"
        );

      const statusSelect =
        document.getElementById(
          "editStatusFinal"
        );

      // Validasi
      if (
        editKategoriDipilih.length === 0
      ) {
        alert(
          "Minimal satu kategori harus dipilih"
        );
        return;
      }

      if (!jenisSelect.value) {
        alert(
          "Jenis proyek wajib dipilih"
        );
        return;
      }

      if (
        !document
          .getElementById(
            "editNamaProyek"
          )
          .value.trim()
      ) {
        alert(
          "Nama proyek wajib diisi"
        );
        return;
      }

      // Susun data yang dikirim ke server
      const payload = {
        kategori_produk_ids:
          editKategoriDipilih.map(
            item => item.id
          ),

        nama_proyek:
          document.getElementById(
            "editNamaProyek"
          ).value.trim(),

        nama_pengadaan:
        document.querySelector(
          "#editProyekForm #editNamaPengadaanKlien"
        ).value.trim() || null,

        jenis_proyek_id:
          jenisSelect.value
            ? Number(
                jenisSelect.value
              )
            : null,

        jenis_proyek:
          jenisSelect
            .selectedOptions[0]
            ?.textContent
            .trim() || null,

        sub_jenis_proyek_id:
          subJenisSelect.value
            ? Number(
                subJenisSelect.value
              )
            : null,

        sub_jenis_proyek:
          subJenisSelect.value
            ? subJenisSelect
                .selectedOptions[0]
                ?.textContent
                .trim()
            : null,

        status_final_id:
          statusSelect
            .selectedOptions[0]
            ?.dataset.id
            ? Number(
                statusSelect
                  .selectedOptions[0]
                  .dataset.id
              )
            : null,

        status_final:
          statusSelect.value || null,

        deskripsi:
          document.getElementById(
            "editDeskripsi"
          ).value.trim()
      };

      console.log(
        "PAYLOAD EDIT PROYEK:",
        payload
      );

      const tombolSimpan =
        editProyekForm.querySelector(
          'button[type="submit"]'
        );

      try {
        if (tombolSimpan) {
          tombolSimpan.disabled = true;
          tombolSimpan.textContent =
            "Menyimpan...";
        }

        const response =
          await fetch(
            `/api/proyek/${proyekId}`,
            {
              method: "PUT",

              headers: {
                "Content-Type":
                  "application/json"
              },

              body:
                JSON.stringify(payload)
            }
          );

        const result =
          await response.json();

        if (!response.ok) {
          throw new Error(
            result.error ||
            "Gagal memperbarui proyek"
          );
        }

        alert(
          result.message ||
          "Proyek berhasil diperbarui"
        );

        document
          .getElementById(
            "editProyekModal"
          )
          .classList.remove("show");

        // Muat ulang detail proyek
        await loadDetail();

      } catch (error) {
        console.error(
          "ERROR UPDATE PROYEK:",
          error
        );

        alert(
          `Gagal menyimpan perubahan: ${error.message}`
        );

      } finally {
        if (tombolSimpan) {
          tombolSimpan.disabled = false;
          tombolSimpan.textContent =
            "Simpan Perubahan";
        }
      }
    }
  );
}

// ======================================================
// SIMPAN PIC PROYEK
// ======================================================

const editPicForm =
  document.getElementById(
    "editPicForm"
  );


if (editPicForm) {

  editPicForm.addEventListener(
    "submit",
    async event => {

      event.preventDefault();


      const picIds =
        Array.from(
          document.querySelectorAll(
            'input[name="editPic"]:checked'
          )
        )
        .map(
          item =>
            Number(item.value)
        );


      try {

        const response =
          await fetch(
            `/api/proyek/${proyekId}/pic`,
            {
              method: "PUT",

              headers: {
                "Content-Type":
                  "application/json"
              },

              body:
                JSON.stringify({
                  pic_ids: picIds
                })
            }
          );


        const result =
          await response.json();


        if (!response.ok) {

          throw new Error(
            result.error ||
            "Gagal memperbarui PIC"
          );

        }


        editPicModal.classList.remove(
          "show"
        );


        await loadDetail();


      } catch (error) {

        console.error(
          "ERROR UPDATE PIC:",
          error
        );

        alert(error.message);

      }

    }
  );

}
// ======================================================
// SIMPAN EDIT KLIEN
// ======================================================

const editKlienForm =
  document.getElementById(
    "editKlienForm"
  );


function angkaAtauNull(id) {
  const element =
    document.getElementById(id);

  if (!element) {
    return null;
  }

  return nominalOrNull(
    element.value
  );
}


if (editKlienForm) {

  editKlienForm.addEventListener(
    "submit",
    async event => {

      event.preventDefault();


      const payload = {
  klien_id:
    editKlienId.value
      ? Number(editKlienId.value)
      : null,

  nilai_submit:
    angkaAtauNull(
      "editNilaiSubmitKlien"
    ),

  nilai_nego_1:
    angkaAtauNull(
      "editNilaiNego1Klien"
    ),

  nilai_nego_2:
    angkaAtauNull(
      "editNilaiNego2Klien"
    ),

  nilai_nego_3:
    angkaAtauNull(
      "editNilaiNego3Klien"
    ),

  tanggal_mulai:
    document.getElementById(
      "editTanggalMulaiKlien"
    ).value || null,

  tanggal_akhir:
    document.getElementById(
      "editTanggalAkhirKlien"
    ).value || null,

  model_pembayaran:
    document.getElementById(
      "editModelPembayaranKlien"
    ).value || null,

  metode_pengadaan:
  document.getElementById(
    "editMetodePengadaanKlien"
  ).value.trim() || null,

  status_pengadaan:
    document.getElementById(
      "editStatusPengadaanKlien"
    ).value || null,

  status_teknis:
    document.getElementById(
      "editStatusTeknisKlien"
    ).value || null
};

console.log(
  "PAYLOAD EDIT KLIEN:",
  payload
);


      if (!payload.klien_id) {

        alert(
          "Silakan pilih klien."
        );

        return;

      }


      try {

        const response =
          await fetch(
            `/api/proyek/${proyekId}/klien`,
            {
              method: "PUT",

              headers: {
                "Content-Type":
                  "application/json"
              },

              body:
                JSON.stringify(payload)
            }
          );


        const result =
          await response.json();


        if (!response.ok) {

          throw new Error(
            result.error ||
            "Gagal memperbarui klien"
          );

        }


        editKlienModal.classList.remove(
          "show"
        );


        await loadDetail();


      } catch (error) {

        console.error(
          "ERROR UPDATE KLIEN:",
          error
        );

        alert(error.message);

      }

    }
  );

}

// ======================================================
// FORMAT TANGGAL TASK
// ======================================================

function formatTaskDate(value) {
  if (!value) return "-";

  return new Date(value).toLocaleDateString(
    "id-ID",
    {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }
  );
}


function formatTaskDateTime(value) {
  if (!value) return "-";

  return new Date(value).toLocaleString(
    "id-ID",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }
  );
}


// ======================================================
// LOAD TASK LIST DETAIL PROYEK
// ======================================================

// ======================================================
// LOAD DETAIL PROJECT TASK
// ======================================================

async function loadDetailProjectTask() {

  const tbody =
    document.getElementById(
      "detailProjectTaskBody"
    );


  if (!tbody) {
    return;
  }


  // ====================================================
  // VALIDASI ID PROYEK
  // ====================================================

  if (!proyekId) {

    tbody.innerHTML = `
      <tr>

        <td
          colspan="11"
          class="task-loading-cell"
        >
          ID proyek tidak ditemukan.
        </td>

      </tr>
    `;

    return;
  }


  // ====================================================
  // STATUS MEMUAT
  // ====================================================

  tbody.innerHTML = `
    <tr>

      <td
        colspan="11"
        class="task-loading-cell"
      >
        Memuat task...
      </td>

    </tr>
  `;


  try {

    // ==================================================
    // AMBIL TASK BERDASARKAN PROYEK
    // ==================================================

   const response = await fetch(
  `/api/proyek/${encodeURIComponent(proyekId)}/task-list`,
  {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store"
  }
);


    const data =
      await response.json();


    if (!response.ok) {

      throw new Error(
        data.error ||
        "Gagal mengambil task"
      );

    }


    if (!Array.isArray(data)) {

      throw new Error(
        "Format data task tidak valid"
      );

    }


    detailProjectTaskData =
      data;


    // ==================================================
    // DATA KOSONG
    // ==================================================

    if (
      detailProjectTaskData.length === 0
    ) {

      tbody.innerHTML = `
        <tr>

          <td
            colspan="11"
            class="task-loading-cell"
          >
            Belum ada task pada proyek ini.
          </td>

        </tr>
      `;

      return;
    }


    // ==================================================
    // RENDER TASK
    // ==================================================

    tbody.innerHTML =
      detailProjectTaskData
        .map(item => {

          // ============================================
          // STATUS CLASS
          // ============================================

          const statusClass =
            String(
              item.status || ""
            )
              .trim()
              .toLowerCase()
              .replace(
                /[^a-z0-9]+/g,
                "-"
              );


          // ============================================
          // CATATAN
          // ============================================

          const catatan =
            buatCatatanTaskDetail(
              item.catatan,
              item.id
            );


          // ============================================
          // LINK
          // ============================================

          const link =
            String(
              item.link || ""
            ).trim();


          let linkHtml =
            `<span class="task-empty-value">-</span>`;


          if (link) {

            try {

              const url =
                new URL(link);


              if (
                url.protocol === "http:" ||
                url.protocol === "https:"
              ) {

                linkHtml = `
                  <a
                    href="${escapeTaskHtml(url.href)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="detail-task-link"
                    title="Buka Link"
                  >
                    ↗
                  </a>
                `;

              }

            } catch (error) {

              linkHtml =
                `<span class="task-empty-value">-</span>`;

            }

          }


          // ============================================
          // LABEL TASK / SUB TASK
          // ============================================

          const tipeTaskHtml =
            item.parent_task_id
              ? `
                <span class="task-parent-label">
                  Sub Task
                </span>
              `
              : `
                <span class="task-main-label">
                  Task Utama
                </span>
              `;


          // ============================================
          // BARIS TASK
          // ============================================

          return `
            <tr>

              <!-- PIC -->

              <td class="task-cell-pic">

                <span class="task-pic-name">
                  ${escapeTaskHtml(
                    item.nama_pic ||
                    item.dibuat_oleh ||
                    "-"
                  )}
                </span>

              </td>


              <!-- TASK -->

              <td class="task-cell-name">

                <div class="task-name-value">
                  ${escapeTaskHtml(
                    item.task || "-"
                  )}
                </div>

                ${tipeTaskHtml}

              </td>


              <!-- CATATAN -->

              <td class="task-cell-catatan">

                ${catatan}

              </td>


              <!-- LINK -->

              <td class="task-cell-link">

                ${linkHtml}

              </td>


              <!-- STATUS -->

              <td class="task-cell-status">

                <span
                  class="
                    detail-task-status
                    detail-task-status-${statusClass}
                  "
                >
                  ${escapeTaskHtml(
                    item.status || "-"
                  )}
                </span>

              </td>


              <!-- TANGGAL MULAI -->

              <td class="task-cell-date">

                ${formatTaskDate(
                  item.tanggal_mulai
                )}

              </td>


              <!-- TARGET DATE -->

              <td class="task-cell-date">

                ${formatTaskDate(
                  item.target_date
                )}

              </td>


              <!-- TINDAK LANJUT -->

              <td class="task-cell-date">

                ${formatTaskDate(
                  item.tanggal_tindak_lanjut
                )}

              </td>


              <!-- TANGGAL SELESAI -->

              <td class="task-cell-date">

                ${formatTaskDate(
                  item.tanggal_selesai
                )}

              </td>



              <!-- AKSI -->

              <td class="task-cell-action">

                <div class="task-action-buttons">

                  <button
                    type="button"
                    class="task-action-button edit"
                    onclick="editTaskDetail(${Number(item.id)})"
                    title="Edit Task"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    class="task-action-button delete"
                    onclick="hapusTaskDetail(${Number(item.id)})"
                    title="Hapus Task"
                  >
                    Hapus
                  </button>

                </div>

              </td>

            </tr>
          `;

        })
        .join("");


  } catch (error) {

    console.error(
      "ERROR LOAD TASK DETAIL:",
      error
    );


    detailProjectTaskData =
      [];


    tbody.innerHTML = `
      <tr>

        <td
          colspan="11"
          class="task-loading-cell task-error-cell"
        >
          ${escapeTaskHtml(
            error.message ||
            "Gagal mengambil task"
          )}
        </td>

      </tr>
    `;

  }

}
loadDetailProjectTask();

// ======================================================
// MODAL TASK DETAIL PROYEK
// ======================================================

const taskDetailModal =
  document.getElementById(
    "taskDetailModal"
  );

const taskDetailForm =
  document.getElementById(
    "taskDetailForm"
  );

const taskDetailNeedFollowUp =
  document.getElementById(
    "taskDetailNeedFollowUp"
  );

const taskDetailFollowUpFields =
  document.getElementById(
    "taskDetailFollowUpFields"
  );

const taskDetailStatus =
  document.getElementById(
    "taskDetailStatus"
  );


function kategoriProyekDetail() {

  const daftarKategori =
    detailData
      ?.proyek
      ?.nama_kategori_produk_list;


  if (
    Array.isArray(
      daftarKategori
    ) &&
    daftarKategori.length > 0
  ) {
    return daftarKategori.join(
      ", "
    );
  }


  return (
    detailData
      ?.proyek
      ?.nama_kategori_produk ||
    "Tanpa Kategori"
  );
}


function bukaTaskDetailModal() {

  if (!taskDetailModal) {
    return;
  }


  taskDetailModal.classList.add(
    "show"
  );

  document.body.classList.add(
    "modal-open"
  );
}


function tutupTaskDetailModal() {

  if (!taskDetailModal) {
    return;
  }


  taskDetailModal.classList.remove(
    "show"
  );

  document.body.classList.remove(
    "modal-open"
  );


  activeTaskDetailId =
    null;
}


function aturFieldFollowUpTaskDetail() {
  const aktif = Boolean(
    taskDetailNeedFollowUp?.checked
  );

  const sedangEdit = Boolean(activeTaskDetailId);

  if (taskDetailFollowUpFields) {
    taskDetailFollowUpFields.hidden = !aktif;
  }

  const subTaskInput = document.getElementById(
    "taskDetailSubTask"
  );

  const tanggalInput = document.getElementById(
    "taskDetailTanggalTindakLanjut"
  );

  if (subTaskInput) {
    // Sub Task wajib hanya ketika menambahkan task baru.
    subTaskInput.required = aktif && !sedangEdit;
  }

  if (tanggalInput) {
    tanggalInput.required = aktif;
  }

  if (aktif && taskDetailStatus) {
    taskDetailStatus.value = "Need Follow Up";
  } else if (
    taskDetailStatus?.value === "Need Follow Up"
  ) {
    taskDetailStatus.value = "Not Started";
  }
}


function resetTaskDetailForm() {

  taskDetailForm?.reset();


  activeTaskDetailId =
    null;


  document.getElementById(
    "taskDetailId"
  ).value =
    "";


  document.getElementById(
    "taskDetailParentId"
  ).value =
    "";


  document.getElementById(
    "taskDetailProyek"
  ).value =
    detailData
      ?.proyek
      ?.nama_proyek ||
    "";


  document.getElementById(
    "taskDetailKategori"
  ).value =
    kategoriProyekDetail();


  document.getElementById(
    "taskDetailStatus"
  ).value =
    "Not Started";


  document.getElementById(
    "taskDetailModalTitle"
  ).textContent =
    "Tambah Task";


  document.getElementById(
    "simpanTaskDetailButton"
  ).textContent =
    "Simpan Task";


  aturFieldFollowUpTaskDetail();
}


document.getElementById(
  "tambahTaskDetailButton"
)?.addEventListener(
  "click",
  () => {

    resetTaskDetailForm();

    bukaTaskDetailModal();

  }
);


document.getElementById(
  "tutupTaskDetailModal"
)?.addEventListener(
  "click",
  tutupTaskDetailModal
);


document.getElementById(
  "batalTaskDetailButton"
)?.addEventListener(
  "click",
  tutupTaskDetailModal
);


taskDetailNeedFollowUp
  ?.addEventListener(
    "change",
    aturFieldFollowUpTaskDetail
  );


taskDetailStatus
  ?.addEventListener(
    "change",
    () => {

      if (
        taskDetailStatus.value ===
        "Need Follow Up"
      ) {

        taskDetailNeedFollowUp.checked =
          true;

      } else if (
        taskDetailNeedFollowUp.checked
      ) {

        taskDetailNeedFollowUp.checked =
          false;

      }


      aturFieldFollowUpTaskDetail();

    }
  );


// ======================================================
// EDIT TASK
// ======================================================

window.editTaskDetail =
  function (id) {

    const item =
      detailProjectTaskData.find(
        taskItem =>
          Number(taskItem.id) ===
          Number(id)
      );


    if (!item) {

      alert(
        "Task tidak ditemukan."
      );

      return;

    }


    activeTaskDetailId =
      Number(item.id);


    document.getElementById(
      "taskDetailId"
    ).value =
      item.id;


    document.getElementById(
      "taskDetailParentId"
    ).value =
      item.parent_task_id || "";


    document.getElementById(
      "taskDetailProyek"
    ).value =
      item.nama_proyek ||
      detailData
        ?.proyek
        ?.nama_proyek ||
      "";


    document.getElementById(
      "taskDetailKategori"
    ).value =
      item.kategori ||
      kategoriProyekDetail();


    document.getElementById(
      "taskDetailTargetDate"
    ).value =
      tanggalInput(
        item.target_date
      );


    document.getElementById(
      "taskDetailTask"
    ).value =
      item.task || "";


    document.getElementById(
      "taskDetailLink"
    ).value =
      item.link || "";


      document.getElementById(
      "taskDetailCatatan"
    ).value = normalisasiCatatanTaskDetail(
      item.catatan
    );


    document.getElementById(
      "taskDetailStatus"
    ).value =
      item.status ||
      "Not Started";


    document.getElementById(
      "taskDetailNeedFollowUp"
    ).checked =
      Boolean(
        item.need_follow_up
      );


    document.getElementById(
      "taskDetailTanggalTindakLanjut"
    ).value =
      tanggalInput(
        item.tanggal_tindak_lanjut
      );


    document.getElementById(
      "taskDetailSubTask"
    ).value =
      "";


    document.getElementById(
      "taskDetailModalTitle"
    ).textContent =
      item.parent_task_id
        ? "Edit Sub Task"
        : "Edit Task";


    document.getElementById(
      "simpanTaskDetailButton"
    ).textContent =
      "Simpan Perubahan";


    aturFieldFollowUpTaskDetail();

    bukaTaskDetailModal();

  };

// ======================================================
// SIMPAN TASK
// ======================================================

let taskDetailSaving = false;

async function kirimTaskDetail(url, method, payload) {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",

    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },

    body: JSON.stringify(payload)
  });

  let result;

  try {
    result = await response.json();
  } catch (error) {
    throw new Error(
      `${method} ${url}: respons API bukan JSON ` +
      `(HTTP ${response.status}).`
    );
  }

  if (!response.ok) {
    throw new Error(
      result?.error ||
      `Gagal menyimpan task (HTTP ${response.status}).`
    );
  }

  const data = result?.data || result;
  const id = Number(data?.id);

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(
      "API merespons berhasil, tetapi ID task tidak tersedia. " +
      "Periksa Response sebelum mencoba menyimpan ulang."
    );
  }

  if (
    Number(data.proyek_id) !==
    Number(payload.proyek_id)
  ) {
    throw new Error(
      "Proyek pada hasil API berbeda dari proyek yang disimpan."
    );
  }

  return data;
}

if (!taskDetailForm) {
  console.error(
    "Form taskDetailForm tidak ditemukan; " +
    "handler Simpan belum terpasang."
  );
} else {
  taskDetailForm.addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      if (taskDetailSaving) return;

      let simpanButton;
      let taskTersimpan = null;
      let semuaTersimpan = false;

      const field = id => {
        const element = document.getElementById(id);

        if (!element) {
          throw new Error(
            `Elemen form ${id} tidak ditemukan.`
          );
        }

        return element;
      };

      try {
        simpanButton = field(
          "simpanTaskDetailButton"
        );

        const taskValue = field(
          "taskDetailTask"
        ).value.trim();

        const targetDate = field(
          "taskDetailTargetDate"
        ).value;

        const link = field(
          "taskDetailLink"
        ).value.trim();

       const catatan = normalisasiCatatanTaskDetail(
        field("taskDetailCatatan").value
      );

        const status = field(
          "taskDetailStatus"
        ).value;

        const needFollowUp = field(
          "taskDetailNeedFollowUp"
        ).checked;

        const tanggalTindakLanjut = field(
          "taskDetailTanggalTindakLanjut"
        ).value;

        const subTaskInput = field(
          "taskDetailSubTask"
        );

        const subTask =
          subTaskInput.value.trim();

        const parentTaskId = field(
          "taskDetailParentId"
        ).value;

        const taskId = activeTaskDetailId
          ? Number(activeTaskDetailId)
          : null;

        const proyekIdValue = Number(proyekId);

        if (
          !Number.isInteger(proyekIdValue) ||
          proyekIdValue <= 0
        ) {
          throw new Error(
            "ID proyek pada URL tidak valid."
          );
        }

        if (
          taskId !== null &&
          (
            !Number.isInteger(taskId) ||
            taskId <= 0
          )
        ) {
          throw new Error(
            "ID task yang diedit tidak valid."
          );
        }

        if (!taskValue) {
          throw new Error("Task wajib diisi.");
        }

        if (taskValue.length > 250) {
          throw new Error(
            "Task maksimal 250 karakter."
          );
        }

        if (!targetDate) {
          throw new Error(
            "Target Date wajib diisi."
          );
        }

        if (
          needFollowUp &&
          !tanggalTindakLanjut
        ) {
          throw new Error(
            "Tanggal Tindak Lanjut wajib diisi."
          );
        }

        if (
          needFollowUp &&
          !taskId &&
          !subTask
        ) {
          throw new Error(
            "Sub Task wajib diisi apabila " +
            "Need Follow Up dipilih."
          );
        }

        if (
          needFollowUp &&
          subTask.length > 250
        ) {
          throw new Error(
            "Sub Task maksimal 250 karakter."
          );
        }

        const payload = {
          proyek_id: proyekIdValue,

          parent_task_id: parentTaskId
            ? Number(parentTaskId)
            : null,

          task: taskValue,
          catatan: catatan || null,
          link: link || null,
          target_date: targetDate,

          status: needFollowUp
            ? "Need Follow Up"
            : status,

          need_follow_up: needFollowUp,

          tanggal_tindak_lanjut: needFollowUp
            ? tanggalTindakLanjut
            : null
        };

        taskDetailSaving = true;
        simpanButton.disabled = true;
        simpanButton.textContent = "Menyimpan...";

        const method = taskId
          ? "PUT"
          : "POST";

        const url = taskId
          ? `/api/task-list/${taskId}`
          : "/api/task-list";

        const saved = await kirimTaskDetail(
          url,
          method,
          payload
        );

        taskTersimpan = saved;

        // Pertahankan ID jika pembuatan Sub Task gagal.
        // Percobaan ulang memperbarui task yang sama.
        activeTaskDetailId = Number(saved.id);

        field("taskDetailId").value = saved.id;

        // Buat Sub Task baru saat Tambah maupun Edit.
        if (needFollowUp && subTask) {
          await kirimTaskDetail(
            "/api/task-list",
            "POST",
            {
              proyek_id: proyekIdValue,
              parent_task_id: Number(saved.id),

              task: subTask,
              catatan: null,
              link: link || null,

              target_date: tanggalTindakLanjut,
              status: "Not Started",
              need_follow_up: false,
              tanggal_tindak_lanjut: null
            }
          );

          // Kosongkan setelah Sub Task berhasil disimpan.
          subTaskInput.value = "";
        }

        semuaTersimpan = true;
      } catch (error) {
        console.error(
          "ERROR SAVE TASK DETAIL:",
          error
        );

        const pesan = taskTersimpan
          ? (
              `Task sudah tersimpan ` +
              `(ID ${taskTersimpan.id}), ` +
              `tetapi proses berikutnya gagal: ` +
              error.message
            )
          : (
              error.message ||
              "Gagal menyimpan task."
            );

        alert(pesan);
      } finally {
        taskDetailSaving = false;

        if (simpanButton) {
          simpanButton.disabled = false;

          simpanButton.textContent =
            activeTaskDetailId
              ? "Simpan Perubahan"
              : "Simpan Task";
        }
      }

      if (!semuaTersimpan) return;

      // Refresh dipisahkan dari proses penyimpanan.
      tutupTaskDetailModal();

      if (simpanButton) {
        simpanButton.textContent = "Simpan Task";
      }

      try {
        await loadDetailProjectTask();
        await loadLastUpdate();
      } catch (error) {
        console.error(
          "ERROR REFRESH SETELAH SAVE TASK:",
          error
        );

        alert(
          "Task sudah tersimpan, tetapi tampilan " +
          "gagal dimuat ulang. Muat ulang halaman."
        );
      }
    }
  );
}

// ======================================================
// HAPUS TASK
// ======================================================

window.hapusTaskDetail =
  async function (id) {

    const item =
      detailProjectTaskData.find(
        taskItem =>
          Number(taskItem.id) ===
          Number(id)
      );


    if (!item) {

      alert(
        "Task tidak ditemukan."
      );

      return;

    }


    const yakin =
      window.confirm(
        `Hapus task "${item.task}"?`
      );


    if (!yakin) {
      return;
    }


    try {

      const response =
        await fetch(
          `/api/task-list/${id}`,
          {
            method:
              "DELETE"
          }
        );


      const result =
        await response.json();


      if (!response.ok) {

        throw new Error(
          result.error ||
          "Gagal menghapus task"
        );

      }


      await loadDetailProjectTask();

      await loadLastUpdate();


    } catch (error) {

      console.error(
        "ERROR DELETE TASK DETAIL:",
        error
      );


      alert(
        error.message ||
        "Gagal menghapus task"
      );

    }

  };
// ======================================================
// TERMIN - MODE BERDASARKAN JENIS PROYEK
// ======================================================

function isTerminNominal() {

  const jenisProyek =
    String(
      detailData?.proyek?.jenis_proyek || ""
    )
      .trim()
      .toLowerCase();

  console.log(
    "JENIS PROYEK TERMIN:",
    jenisProyek
  );

  return (
    jenisProyek.includes("sewa") ||
    jenisProyek.includes("transaksi")
  );

}


// ======================================================
// MODAL RINGKASAN PEMBAYARAN
// ======================================================

const pembayaranModal =
  document.getElementById(
    "pembayaranModal"
  );

const bukaPembayaranButton =
  document.getElementById(
    "bukaPembayaranButton"
  );

const tutupPembayaranButton =
  document.getElementById(
    "tutupPembayaranButton"
  );

const tutupPembayaranButtonBawah =
  document.getElementById(
    "tutupPembayaranButtonBawah"
  );


function bukaModalPembayaran() {
  if (!pembayaranModal) {
    return;
  }

  pembayaranModal.classList.add(
    "show"
  );

  document.body.style.overflow =
    "hidden";
}


function tutupModalPembayaran() {
  if (!pembayaranModal) {
    return;
  }

  pembayaranModal.classList.remove(
    "show"
  );

  document.body.style.overflow = "";
}


if (bukaPembayaranButton) {
  bukaPembayaranButton.addEventListener(
    "click",
    bukaModalPembayaran
  );
}


if (tutupPembayaranButton) {
  tutupPembayaranButton.addEventListener(
    "click",
    tutupModalPembayaran
  );
}


if (tutupPembayaranButtonBawah) {
  tutupPembayaranButtonBawah
    .addEventListener(
      "click",
      tutupModalPembayaran
    );
}


// ======================================================
// LINK UPDATE PROGRESS SESUAI PROYEK
// ======================================================

function updateProgressReportLink() {
  const link =
    document.getElementById(
      "progressReportLink"
    );

  if (!link) {
    return;
  }

  if (!proyekId) {
    link.href =
      "/proyek.html";

    return;
  }

  link.href =
    `/update-progress.html?id=${encodeURIComponent(
      proyekId
    )}`;
}

// ======================================================
// LOAD TOTAL PROGRESS DARI UPDATE PROGRESS
// ======================================================

async function loadTotalProgressProyek(proyekId) {

  const totalElement =
    document.getElementById(
      "totalProgressProyek"
    );

  const progressBar =
    document.getElementById(
      "progressBarProyek"
    );

  const infoElement =
    document.getElementById(
      "progressReportInfo"
    );

  const link =
    document.getElementById(
      "progressReportLink"
    );


  // Link menuju Update Progress
  if (link) {

    link.href =
      `/update-progress.html?id=${encodeURIComponent(
        proyekId
      )}`;

  }


  try {

    const response =
      await fetch(
        `/api/proyek/${encodeURIComponent(
          proyekId
        )}/progress-modul`,
        {
          credentials:
            "same-origin",

          cache:
            "no-store"
        }
      );


    if (!response.ok) {

      throw new Error(
        "Gagal mengambil progress proyek"
      );

    }


    const result =
      await response.json();

    console.log(
  "=== DATA PROGRESS DETAIL ===",
  result
);

console.log(
  "=== RESULT.DATA ===",
  result.data
);

console.log(
  "=== MODULES ===",
  result.data?.modules
);

console.log(
  "PROGRESS PROYEK 170:",
  result
);


    // ==============================================
    // BELUM ADA DATA PROGRESS
    // ==============================================

    if (
      !result.data ||
      !Array.isArray(
        result.data.modules
      )
    ) {

      if (totalElement) {

        totalElement.textContent =
          "0.00%";

      }


      if (progressBar) {

        progressBar.style.width =
          "0%";

      }


      if (infoElement) {

        infoElement.textContent =
          "Belum ada progress proyek.";

      }


      return;

    }


    // ==============================================
    // AMBIL SEMUA SUBMODUL
    // ==============================================

    const items =
      result.data.modules.flatMap(
        module =>
          Array.isArray(module.items)
            ? module.items
            : []
      );


    // ==============================================
    // HITUNG TOTAL DURASI TARGET
    // Sama seperti update-progress.js
    // ==============================================

    const hitungDurasi =
      (start, end) => {

        if (
          !start ||
          !end
        ) {

          return 0;

        }


        const startDate =
          new Date(
            `${start}T00:00:00Z`
          );

        const endDate =
          new Date(
            `${end}T00:00:00Z`
          );


        const selisih =
          Math.floor(
            (
              endDate -
              startDate
            ) /
            86400000
          );


        return selisih >= 0
          ? selisih + 1
          : 0;

      };


    const totalTargetDuration =
      items.reduce(
        (total, item) => {

          return (
            total +
            hitungDurasi(
              item.targetStart,
              item.targetEnd
            )
          );

        },
        0
      );


    // ==============================================
    // HITUNG TOTAL PROGRESS
    // DONE = BOBOT TARGET
    // ==============================================

    let totalProgress = 0;


    items.forEach(
      item => {

        const targetDuration =
          hitungDurasi(
            item.targetStart,
            item.targetEnd
          );


        const targetWeight =
          totalTargetDuration > 0

            ? (
                targetDuration /
                totalTargetDuration
              ) * 100

            : 0;


        const status =
          item.actualStart &&
          item.actualEnd

            ? "Done"

            : item.actualStart

              ? "In Progress"

              : "Not Yet";


        if (
          status === "Done"
        ) {

          totalProgress +=
            targetWeight;

        }

      }
    );


    // Batasi 0 - 100
    totalProgress =
      Math.max(
        0,
        Math.min(
          100,
          totalProgress
        )
      );


    const progressText =
      new Intl.NumberFormat(
        "id-ID",
        {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        }
      ).format(
        totalProgress
      ) + "%";


    // ==============================================
    // TAMPILKAN
    // ==============================================

    if (totalElement) {

      totalElement.textContent =
        progressText;

    }


    if (progressBar) {

      progressBar.style.width =
        `${totalProgress}%`;

    }


    if (infoElement) {

      const selesai =
        items.filter(
          item =>
            item.actualStart &&
            item.actualEnd
        ).length;


      infoElement.textContent =
        `${selesai} dari ${items.length} pekerjaan selesai. Klik untuk membuka laporan progress.`;

    }


  } catch (error) {

    console.error(
      "ERROR LOAD TOTAL PROGRESS:",
      error
    );


    if (totalElement) {

      totalElement.textContent =
        "0.00%";

    }


    if (progressBar) {

      progressBar.style.width =
        "0%";

    }


    if (infoElement) {

      infoElement.textContent =
        "Progress belum dapat dimuat.";

    }

  }

}

// =====================================================
// SYARAT DOKUMEN KLIEN
// Checklist dokumen dari Master Dokumen yang wajib dilengkapi klien.
// Terpenuhi = sudah ada Dokumen Klien dengan kode tsb. dan file-nya terunggah.
// =====================================================

const syaratDokumenState = {
  proyekKlienId: null,
  syarat: [],      // [{ master_dokumen_id, kode, deskripsi, flag }]
  dimuat: false,
  gagal: "",
  urutanMuat: 0,
  terminSyarat: new Map(), // termin_id -> [master_dokumen_id]
  terminSyaratFile: new Map() // "termin_id:master_dokumen_id" -> [proyek_klien_dokumen_id]
};

const kunciSyaratFile = (terminId, masterId) => `${Number(terminId)}:${Number(masterId)}`;

function simpanDataSyaratKeState(data) {
  syaratDokumenState.syarat = Array.isArray(data?.syarat) ? data.syarat : [];
  const peta = new Map();
  (Array.isArray(data?.termin_syarat) ? data.termin_syarat : []).forEach(row => {
    const id = Number(row.termin_id);
    if (!peta.has(id)) peta.set(id, []);
    peta.get(id).push(Number(row.master_dokumen_id));
  });
  syaratDokumenState.terminSyarat = peta;
  const petaFile = new Map();
  (Array.isArray(data?.termin_syarat_file) ? data.termin_syarat_file : []).forEach(row => {
    const kunci = kunciSyaratFile(row.termin_id, row.master_dokumen_id);
    if (!petaFile.has(kunci)) petaFile.set(kunci, []);
    petaFile.get(kunci).push(Number(row.proyek_klien_dokumen_id));
  });
  syaratDokumenState.terminSyaratFile = petaFile;
}

// File Dokumen Klien (yang sudah diunggah) untuk sebuah syarat.
function fileSyaratDokumen(masterId) {
  const daftar = Array.isArray(detailData?.klien?.dokumen) ? detailData.klien.dokumen : [];
  return daftar.filter(item =>
    item.path_file && Number(cariMasterDokumenKlien(item.nama_dokumen)?.id) === Number(masterId)
  );
}

// Status syarat pada sebuah termin: bila file dipilih, hanya file itu yang dihitung.
function statusSyaratTermin(terminId, masterId) {
  const pilihan = syaratDokumenState.terminSyaratFile.get(kunciSyaratFile(terminId, masterId)) || [];
  if (!pilihan.length) return { ...statusSyaratDokumen(masterId), file: fileSyaratDokumen(masterId), dipilih: false };
  const file = fileSyaratDokumen(masterId).filter(item => pilihan.includes(Number(item.id)));
  if (file.length) {
    return { terpenuhi: true, teks: file.length > 1 ? `${file.length} file dipilih` : "File dipilih", file, dipilih: true };
  }
  return { ...statusSyaratDokumen(masterId), file: [], dipilih: true };
}

function idProyekKlienAktif() {
  const klien = detailData?.klien;
  const id = Number(klien?.proyek_klien_id ?? klien?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Status setiap syarat berdasarkan Dokumen Klien yang ada saat ini.
function statusSyaratDokumen(masterId) {
  const daftar = Array.isArray(detailData?.klien?.dokumen) ? detailData.klien.dokumen : [];
  const cocok = daftar.filter(item => Number(cariMasterDokumenKlien(item.nama_dokumen)?.id) === Number(masterId));
  const denganFile = cocok.filter(item => item.path_file);
  if (denganFile.length) return { terpenuhi: true, teks: denganFile.length > 1 ? `${denganFile.length} file diunggah` : "Sudah diunggah" };
  if (cocok.length) return { terpenuhi: false, teks: "Tercatat, file belum diunggah", dokumenId: cocok[0].id };
  return { terpenuhi: false, teks: "Belum ada" };
}

async function muatSyaratDokumen() {
  const proyekKlienId = idProyekKlienAktif();
  const urutan = ++syaratDokumenState.urutanMuat;
  syaratDokumenState.proyekKlienId = proyekKlienId;
  syaratDokumenState.gagal = "";

  if (!proyekKlienId) {
    simpanDataSyaratKeState({});
    syaratDokumenState.dimuat = true;
    renderSyaratDokumen();
    return;
  }

  try {
    const response = await fetch(`/api/proyek/klien/${proyekKlienId}/syarat-dokumen`, {
      credentials: "include",
      headers: { Accept: "application/json" },
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Gagal mengambil syarat dokumen.");
    if (urutan !== syaratDokumenState.urutanMuat) return;
    simpanDataSyaratKeState(data);
  } catch (error) {
    if (urutan !== syaratDokumenState.urutanMuat) return;
    console.error("ERROR SYARAT DOKUMEN:", error);
    syaratDokumenState.gagal = error.message || "Gagal mengambil syarat dokumen.";
  }
  syaratDokumenState.dimuat = true;
  renderSyaratDokumen();
}

function renderSyaratDokumen() {
  isiChipSyaratTermin();
  const container = document.getElementById("syaratDokumenContainer");
  const tombolAtur = document.getElementById("aturSyaratDokumenButton");
  if (!container) return;

  const adaKlien = Boolean(idProyekKlienAktif());
  if (tombolAtur) tombolAtur.disabled = !adaKlien;

  if (!syaratDokumenState.dimuat) {
    container.innerHTML = `<div class="empty">Memuat syarat dokumen...</div>`;
    return;
  }
  if (!adaKlien) {
    container.innerHTML = `<div class="empty">Tambahkan klien terlebih dahulu untuk mengatur syarat dokumen.</div>`;
    return;
  }
  if (syaratDokumenState.gagal) {
    container.innerHTML = `<div class="empty">${escapeHtml(syaratDokumenState.gagal)}</div>`;
    return;
  }

  const syarat = syaratDokumenState.syarat;
  if (syarat.length === 0) {
    container.innerHTML = `<div class="empty">Belum ada syarat dokumen. Klik "Atur Syarat Dokumen" untuk memilih dari Master Dokumen.</div>`;
    return;
  }

  // Urutkan: belum terpenuhi dulu, lalu per flag dan kode.
  const urutFlag = flag => {
    const i = URUTAN_FLAG_DOKUMEN.indexOf(kunciFlagDokumen(flag));
    return i >= 0 ? i : URUTAN_FLAG_DOKUMEN.length;
  };
  const baris = syarat
    .map(item => ({ item, status: statusSyaratDokumen(item.master_dokumen_id) }))
    .sort((a, b) =>
      Number(a.status.terpenuhi) - Number(b.status.terpenuhi) ||
      urutFlag(a.item.flag) - urutFlag(b.item.flag) ||
      String(a.item.kode).localeCompare(String(b.item.kode), "id-ID")
    );

  const terpenuhi = baris.filter(b => b.status.terpenuhi).length;
  const persen = Math.round((terpenuhi / baris.length) * 100);
  const lengkap = terpenuhi === baris.length;

  container.innerHTML = `
    <div class="syarat-ringkasan">
      <div class="syarat-ringkasan-teks">
        ${terpenuhi} dari ${baris.length} dokumen terpenuhi <span>(${persen}%)</span>
      </div>
      <div class="syarat-progress${lengkap ? " is-lengkap" : ""}" role="progressbar"
        aria-label="Kelengkapan syarat dokumen" aria-valuemin="0" aria-valuemax="${baris.length}" aria-valuenow="${terpenuhi}">
        <span style="width:${persen}%"></span>
      </div>
    </div>
    <div class="syarat-list">
      ${baris.map(({ item, status }) => `
        <div class="syarat-item${status.terpenuhi ? " is-terpenuhi" : ""}">
          <span class="syarat-ikon" aria-hidden="true">${status.terpenuhi ? "✓" : "!"}</span>
          <div class="syarat-info">
            <strong title="${escapeHtml(`${item.kode} - ${item.deskripsi || ""}`)}">
              ${escapeHtml(item.deskripsi ? `${item.kode} - ${item.deskripsi}` : item.kode)}
            </strong>
            <div class="syarat-meta">
              ${item.flag ? `<span class="syarat-flag ${kelasFlagDokumen(item.flag)}">${escapeHtml(namaFlagDokumen(item.flag))}</span>` : ""}
              <span class="syarat-status-teks">${escapeHtml(status.teks)}</span>
            </div>
          </div>
          ${
            status.terpenuhi
              ? ""
              : status.dokumenId
                ? `<button type="button" class="syarat-unggah" data-syarat-edit="${Number(status.dokumenId)}">Unggah File</button>`
                : `<button type="button" class="syarat-unggah" data-syarat-unggah="${escapeHtml(item.kode)}">+ Unggah</button>`
          }
        </div>
      `).join("")}
    </div>
  `;
}

// Buka form Tambah Dokumen dengan Nama Dokumen sudah terpilih.
async function unggahDariSyarat(kodeDokumen) {
  const tombol = document.getElementById("tambahDokumenButton");
  const select = document.getElementById("namaDokumen");
  if (!tombol || !select) return;
  tombol.click();
  for (let i = 0; i < 50; i++) {
    const modalTerbuka = document.getElementById("dokumenModal")?.classList.contains("show");
    const opsi = Array.from(select.options).find(option => option.value === kodeDokumen);
    if (modalTerbuka && opsi && !select.disabled) {
      select.value = opsi.value;
      select.dispatchEvent(new Event("change"));
      document.getElementById("nomorDokumen")?.focus();
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

document.getElementById("syaratDokumenContainer")?.addEventListener("click", event => {
  const unggah = event.target.closest("[data-syarat-unggah]");
  if (unggah) {
    unggahDariSyarat(unggah.dataset.syaratUnggah);
    return;
  }
  const edit = event.target.closest("[data-syarat-edit]");
  if (edit) editDokumenKlien(Number(edit.dataset.syaratEdit));
});

// ---------------- Syarat dokumen per termin ----------------

function namaTerminKlien(id) {
  const termin = (detailData?.klien?.termin || []).find(item => Number(item.id) === Number(id));
  return termin?.nama_termin || `Termin #${id}`;
}

// Nama termin yang memakai sebuah syarat dokumen.
function terminPemakaiSyarat(masterId) {
  const nama = [];
  syaratDokumenState.terminSyarat.forEach((daftar, terminId) => {
    if (daftar.includes(Number(masterId))) nama.push(namaTerminKlien(terminId));
  });
  return nama;
}

function syaratById(masterId) {
  return syaratDokumenState.syarat.find(item => Number(item.master_dokumen_id) === Number(masterId));
}

// Chip syarat dokumen + status di kolom Syarat Pembayaran tabel termin klien.
function isiChipSyaratTermin() {
  document.querySelectorAll("#terminTable [data-termin-syarat]").forEach(el => {
    const daftar = (syaratDokumenState.terminSyarat.get(Number(el.dataset.terminSyarat)) || [])
      .map(syaratById)
      .filter(Boolean);
    if (!daftar.length) {
      el.replaceChildren();
      el.hidden = true;
      return;
    }
    const terminId = Number(el.dataset.terminSyarat);
    const terpenuhi = daftar.filter(item => statusSyaratTermin(terminId, item.master_dokumen_id).terpenuhi).length;
    el.hidden = false;
    el.innerHTML = `
      <span class="termin-syarat-ringkas${terpenuhi === daftar.length ? " is-lengkap" : ""}">
        Dokumen ${terpenuhi}/${daftar.length}
      </span>
      ${daftar.map(item => {
        const status = statusSyaratTermin(terminId, item.master_dokumen_id);
        const namaFile = status.dipilih && status.file.length
          ? ` (${status.file.map(f => f.nama_file_asli || f.nomor_dokumen || "file").join(", ")})`
          : "";
        return `<span class="termin-syarat-chip${status.terpenuhi ? " is-terpenuhi" : ""}"
          title="${escapeHtml(`${item.kode} - ${item.deskripsi || ""}: ${status.teks}${namaFile}`)}">
          <span aria-hidden="true">${status.terpenuhi ? "✓" : "!"}</span>${escapeHtml(item.kode)}
          <span class="sr-only">${escapeHtml(status.teks)}</span>
        </span>`;
      }).join("")}
    `;
  });
}

// Dipanggil setiap kali modal termin dibuka.
function siapkanSyaratTerminForm() {
  const group = document.getElementById("terminSyaratDokumenGroup");
  const wadah = document.getElementById("terminSyaratDokumenPilihan");
  if (!group || !wadah) return;

  // Hanya untuk termin klien.
  const modePartner = Number(activePartnerId) > 0;
  group.hidden = modePartner;
  group.dataset.siap = "";
  if (modePartner) return;

  if (!syaratDokumenState.dimuat || syaratDokumenState.gagal) {
    wadah.innerHTML = `<div class="termin-syarat-kosong">${escapeHtml(syaratDokumenState.gagal || "Syarat dokumen sedang dimuat. Tutup lalu buka kembali form ini.")}</div>`;
    return;
  }

  const syarat = syaratDokumenState.syarat;
  if (!syarat.length) {
    wadah.innerHTML = `<div class="termin-syarat-kosong">Belum ada Syarat Dokumen proyek. Tambahkan lewat tombol "Atur Syarat Dokumen" terlebih dahulu.</div>`;
    group.dataset.siap = "1";
    return;
  }

  const terminId = Number(document.getElementById("terminId")?.value);
  const terpilih = new Set(syaratDokumenState.terminSyarat.get(terminId) || []);
  wadah.innerHTML = syarat.map(item => {
    const masterId = Number(item.master_dokumen_id);
    const status = statusSyaratDokumen(masterId);
    const file = fileSyaratDokumen(masterId);
    const fileTerpilih = new Set(syaratDokumenState.terminSyaratFile.get(kunciSyaratFile(terminId, masterId)) || []);
    const dicentang = terpilih.has(masterId);
    return `
      <div class="termin-syarat-item">
        <label class="termin-syarat-opsi${status.terpenuhi ? " is-terpenuhi" : ""}">
          <input type="checkbox" data-syarat-termin value="${masterId}"${dicentang ? " checked" : ""}>
          <span class="termin-syarat-opsi-teks">
            <strong>${escapeHtml(item.kode)}</strong>
            <span>${escapeHtml(item.deskripsi || "")}</span>
          </span>
          <span class="termin-syarat-opsi-status">${status.terpenuhi ? (file.length > 1 ? `✓ ${file.length} file` : "✓ Ada") : "Belum ada"}</span>
        </label>
        ${file.length > 1 ? `
          <fieldset class="termin-syarat-file-list" data-file-untuk="${masterId}"${dicentang ? "" : " hidden"}>
            <legend>Pilih file ${escapeHtml(item.kode)} untuk termin ini</legend>
            ${file.map(f => `
              <label class="termin-syarat-file">
                <input type="checkbox" data-file-syarat="${masterId}" value="${Number(f.id)}"${fileTerpilih.has(Number(f.id)) ? " checked" : ""}>
                <span class="termin-syarat-file-nama">${escapeHtml(f.nama_file_asli || "Dokumen")}</span>
                <span class="termin-syarat-file-nomor">${escapeHtml(f.nomor_dokumen ? `No. ${f.nomor_dokumen}` : "")}</span>
              </label>`).join("")}
            <small>Kosongkan untuk memakai semua file.</small>
          </fieldset>` : ""}
      </div>
    `;
  }).join("");
  group.dataset.siap = "1";
}

// Daftar file tampil hanya untuk syarat yang dicentang; memilih file ikut mencentang syaratnya.
document.getElementById("terminSyaratDokumenPilihan")?.addEventListener("change", event => {
  const input = event.target;
  const wadah = event.currentTarget;
  if (input.matches("[data-syarat-termin]")) {
    const daftar = wadah.querySelector(`[data-file-untuk="${input.value}"]`);
    if (daftar) daftar.hidden = !input.checked;
  } else if (input.matches("[data-file-syarat]") && input.checked) {
    const syarat = wadah.querySelector(`[data-syarat-termin][value="${input.dataset.fileSyarat}"]`);
    if (syarat) syarat.checked = true;
  }
});

// null bila pilihan tidak perlu disimpan (termin partner / data belum siap).
// Hasil: { master: [master_dokumen_id], file: { [master_dokumen_id]: [dokumen_id] } }
function bacaPilihanSyaratTermin() {
  const group = document.getElementById("terminSyaratDokumenGroup");
  if (!group || group.hidden || group.dataset.siap !== "1") return null;
  const master = Array.from(group.querySelectorAll("[data-syarat-termin]:checked")).map(input => Number(input.value));
  const file = {};
  group.querySelectorAll("[data-file-syarat]:checked").forEach(input => {
    const masterId = Number(input.dataset.fileSyarat);
    if (!master.includes(masterId)) return;
    (file[masterId] ||= []).push(Number(input.value));
  });
  return { master, file };
}

async function simpanSyaratTermin(terminId, pilihan) {
  if (!Number.isInteger(terminId) || terminId <= 0) {
    throw new Error("ID termin baru tidak ditemukan. Atur syarat dokumen lewat Edit termin.");
  }
  const daftarId = pilihan.master;
  // Bandingkan dengan yang tersimpan (syarat + file) agar tidak mengirim bila tidak berubah.
  const ringkas = (master, ambilFile) => [...master].sort((a, b) => a - b)
    .map(id => `${id}:${[...(ambilFile(id) || [])].sort((a, b) => a - b).join("|")}`).join(",");
  const lama = ringkas(syaratDokumenState.terminSyarat.get(terminId) || [],
    id => syaratDokumenState.terminSyaratFile.get(kunciSyaratFile(terminId, id)));
  const baru = ringkas(daftarId, id => pilihan.file[id]);
  if (lama === baru) return;

  const response = await fetch(`/api/proyek/klien/termin/${terminId}/syarat-dokumen`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ master_dokumen_id: daftarId, file_dipilih: pilihan.file })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Gagal menyimpan syarat dokumen termin.");
  simpanDataSyaratKeState(data);
  renderSyaratDokumen();
}

// ---------------- Modal checklist ----------------

function tampilkanErrorSyarat(pesan) {
  const el = document.getElementById("syaratDokumenError");
  if (!el) return;
  el.textContent = pesan || "";
  el.hidden = !pesan;
}

function perbaruiHitunganSyarat() {
  const semua = Array.from(document.querySelectorAll("#syaratChecklist .syarat-opsi input"));
  const dipilih = semua.filter(input => input.checked).length;
  const label = document.getElementById("jumlahSyaratTerpilih");
  if (label) label.textContent = `${dipilih} dari ${semua.length} dipilih`;

  document.querySelectorAll("#syaratChecklist .syarat-grup").forEach(grup => {
    const isi = Array.from(grup.querySelectorAll(".syarat-opsi input"));
    const centang = isi.filter(input => input.checked).length;
    const induk = grup.querySelector(".syarat-grup-header input");
    if (induk) {
      induk.checked = isi.length > 0 && centang === isi.length;
      induk.indeterminate = centang > 0 && centang < isi.length;
    }
    const hitung = grup.querySelector(".syarat-grup-header small");
    if (hitung) hitung.textContent = `${centang}/${isi.length}`;
  });
}

function filterChecklistSyarat() {
  const q = String(document.getElementById("cariSyaratDokumen")?.value || "").trim().toLocaleLowerCase("id-ID");
  document.querySelectorAll("#syaratChecklist .syarat-grup").forEach(grup => {
    let tampil = 0;
    grup.querySelectorAll(".syarat-opsi").forEach(opsi => {
      const cocok = !q || opsi.dataset.cari.includes(q);
      opsi.hidden = !cocok;
      if (cocok) tampil++;
    });
    grup.hidden = tampil === 0;
  });
  const kosong = document.getElementById("syaratChecklistKosong");
  const adaTampil = Array.from(document.querySelectorAll("#syaratChecklist .syarat-grup")).some(grup => !grup.hidden);
  if (kosong) kosong.hidden = adaTampil;
}

function renderChecklistSyarat(master) {
  const container = document.getElementById("syaratChecklist");
  if (!container) return;

  const terpilih = new Set(syaratDokumenState.syarat.map(item => Number(item.master_dokumen_id)));
  const grup = new Map();
  master.forEach(item => {
    const kodeItem = ambilKodeMasterDokumen(item);
    if (!kodeItem || !Number(item.id)) return;
    const kunci = kunciFlagDokumen(item.flag);
    if (!grup.has(kunci)) grup.set(kunci, { flag: namaFlagDokumen(item.flag), item: [] });
    grup.get(kunci).item.push(item);
  });

  if (grup.size === 0) {
    container.innerHTML = `<div class="empty">Master Dokumen masih kosong. Tambahkan di menu Master Dokumen.</div>`;
    perbaruiHitunganSyarat();
    return;
  }

  const posisi = kunci => {
    const i = URUTAN_FLAG_DOKUMEN.indexOf(kunci);
    return !kunci ? [2, ""] : i >= 0 ? [0, String(i)] : [1, kunci];
  };
  const urut = [...grup.entries()].sort(([a], [b]) => {
    const [ga, ka] = posisi(a);
    const [gb, kb] = posisi(b);
    return ga - gb || ka.localeCompare(kb, "id-ID");
  });

  container.innerHTML = urut.map(([kunci, { flag, item }], gi) => `
    <section class="syarat-grup" aria-label="${escapeHtml(flag)}">
      <div class="syarat-grup-header">
        <label>
          <input type="checkbox" data-syarat-grup="${gi}" aria-label="Pilih semua dokumen ${escapeHtml(flag)}">
          <span class="syarat-flag ${kelasFlagDokumen(kunci)}">${escapeHtml(flag)}</span>
        </label>
        <small></small>
      </div>
      ${item
        .slice()
        .sort((a, b) => ambilKodeMasterDokumen(a).localeCompare(ambilKodeMasterDokumen(b), "id-ID"))
        .map(m => {
          const kodeM = ambilKodeMasterDokumen(m);
          const deskripsi = ambilDeskripsiMasterDokumen(m);
          const status = statusSyaratDokumen(m.id);
          return `
            <label class="syarat-opsi" data-cari="${escapeHtml(`${kodeM} ${deskripsi}`.toLocaleLowerCase("id-ID"))}">
              <input type="checkbox" value="${Number(m.id)}"${terpilih.has(Number(m.id)) ? " checked" : ""}>
              <span class="syarat-opsi-teks"><strong>${escapeHtml(kodeM)}</strong>${escapeHtml(deskripsi)}</span>
              <span class="syarat-opsi-catatan">
                ${terminPemakaiSyarat(m.id).length ? `<span class="syarat-opsi-termin">Dipakai di ${terminPemakaiSyarat(m.id).length} termin</span>` : ""}
                ${status.terpenuhi ? `<span class="syarat-opsi-ada">✓ Sudah diunggah</span>` : ""}
              </span>
            </label>
          `;
        }).join("")}
    </section>
  `).join("") + `<div class="empty" id="syaratChecklistKosong" hidden>Dokumen tidak ditemukan.</div>`;

  perbaruiHitunganSyarat();
  filterChecklistSyarat();
}

async function bukaModalSyaratDokumen() {
  if (!idProyekKlienAktif()) {
    alert("Proyek belum memiliki klien.");
    return;
  }
  const modal = document.getElementById("syaratDokumenModal");
  const cari = document.getElementById("cariSyaratDokumen");
  const simpan = document.getElementById("simpanSyaratDokumen");
  if (cari) cari.value = "";
  if (simpan) { simpan.disabled = true; simpan.textContent = "Simpan Syarat"; }
  tampilkanErrorSyarat("");
  document.getElementById("syaratChecklist").innerHTML = `<div class="empty">Memuat Master Dokumen...</div>`;
  modal?.classList.add("show");

  try {
    // Ambil versi terbaru agar dokumen yang baru ditambahkan di master ikut tampil.
    const master = await ambilMasterDokumenData(true);
    renderChecklistSyarat(master);
    if (simpan) simpan.disabled = false;
    cari?.focus();
  } catch (error) {
    document.getElementById("syaratChecklist").innerHTML = "";
    tampilkanErrorSyarat(error.message || "Gagal mengambil Master Dokumen.");
  }
}

function tutupModalSyaratDokumen() {
  document.getElementById("syaratDokumenModal")?.classList.remove("show");
}

async function simpanSyaratDokumen() {
  const proyekKlienId = idProyekKlienAktif();
  const tombol = document.getElementById("simpanSyaratDokumen");
  if (!proyekKlienId || !tombol || tombol.disabled) return;

  const dipilih = Array.from(document.querySelectorAll("#syaratChecklist .syarat-opsi input:checked"))
    .map(input => Number(input.value));

  const dilepas = syaratDokumenState.syarat.filter(item =>
    !dipilih.includes(Number(item.master_dokumen_id)) && terminPemakaiSyarat(item.master_dokumen_id).length
  );
  if (dilepas.length) {
    const daftar = dilepas.map(item => `- ${item.kode} (dipakai di ${terminPemakaiSyarat(item.master_dokumen_id).join(", ")})`).join("\n");
    if (!confirm(`Syarat berikut juga akan dilepas dari termin pembayaran:\n${daftar}\n\nLanjutkan?`)) return;
  }

  tombol.disabled = true;
  tombol.textContent = "Menyimpan...";
  tampilkanErrorSyarat("");
  try {
    const response = await fetch(`/api/proyek/klien/${proyekKlienId}/syarat-dokumen`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ master_dokumen_id: dipilih })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Gagal menyimpan syarat dokumen.");
    simpanDataSyaratKeState(data);
    syaratDokumenState.gagal = "";
    syaratDokumenState.dimuat = true;
    renderSyaratDokumen();
    tutupModalSyaratDokumen();
  } catch (error) {
    tampilkanErrorSyarat(error.message || "Gagal menyimpan syarat dokumen.");
  } finally {
    tombol.disabled = false;
    tombol.textContent = "Simpan Syarat";
  }
}

document.getElementById("aturSyaratDokumenButton")?.addEventListener("click", bukaModalSyaratDokumen);
document.getElementById("tutupSyaratDokumen")?.addEventListener("click", tutupModalSyaratDokumen);
document.getElementById("batalSyaratDokumen")?.addEventListener("click", tutupModalSyaratDokumen);
document.getElementById("simpanSyaratDokumen")?.addEventListener("click", simpanSyaratDokumen);
document.getElementById("cariSyaratDokumen")?.addEventListener("input", filterChecklistSyarat);

document.getElementById("syaratChecklist")?.addEventListener("change", event => {
  const induk = event.target.closest("[data-syarat-grup]");
  if (induk) {
    // Centang grup = pilih semua dokumen yang sedang tampil di flag tsb.
    induk.closest(".syarat-grup").querySelectorAll(".syarat-opsi:not([hidden]) input").forEach(input => {
      input.checked = induk.checked;
    });
  }
  perbaruiHitunganSyarat();
});

// =====================================================
// NAMA DOKUMEN: KETIK + SARAN
// Select asli tetap menjadi sumber nilai (disembunyikan) agar alur
// simpan/edit lama tidak berubah. Input ini hanya untuk mencari & memilih.
// =====================================================

const MAKS_SARAN_NAMA_DOKUMEN = 50;

function initNamaDokumenSuggest() {
  const select = document.getElementById("namaDokumen");
  if (!select || select.dataset.suggest === "1") return;
  select.dataset.suggest = "1";

  const wrapper = document.createElement("div");
  wrapper.className = "nama-dokumen-suggest";

  const input = document.createElement("input");
  input.type = "text";
  input.id = "namaDokumenInput";
  input.className = "nama-dokumen-input";
  input.placeholder = "Ketik kode atau nama dokumen...";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.required = true;
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");

  const list = document.createElement("div");
  list.id = "namaDokumenSaran";
  list.className = "nama-dokumen-saran";
  list.setAttribute("role", "listbox");
  list.hidden = true;
  input.setAttribute("aria-controls", list.id);

  select.before(wrapper);
  wrapper.append(input, list, select);
  select.hidden = true;
  select.required = false;
  select.tabIndex = -1;
  Array.from(select.labels || []).forEach(label => { label.htmlFor = input.id; });

  let hasil = [];
  let aktif = -1;
  // true saat select dikosongkan karena pengguna mengetik: teks jangan ditimpa.
  let lepasDariKetikan = false;

  const normal = teks => String(teks || "").trim().toLocaleLowerCase("id-ID");
  const opsiValid = () => Array.from(select.options).filter(option => option.value);
  const teksOpsi = option => option.textContent.trim();

  function aturValiditas() {
    const kosong = !input.value.trim();
    input.setCustomValidity(
      !kosong && !select.value ? "Pilih Nama Dokumen dari daftar saran." : ""
    );
  }

  // Tampilkan teks opsi yang sedang terpilih di select.
  function sinkron() {
    if (lepasDariKetikan) return;
    const option = select.selectedOptions[0];
    input.value = option && option.value ? teksOpsi(option) : "";
    input.disabled = select.disabled;
    input.placeholder = select.disabled ? "Memuat dokumen..." : "Ketik kode atau nama dokumen...";
    aturValiditas();
  }

  function tutup() {
    list.hidden = true;
    aktif = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  function tandaiAktif(index) {
    const tombol = list.querySelectorAll(".nama-dokumen-opsi");
    tombol.forEach((item, i) => item.setAttribute("aria-selected", String(i === index)));
    aktif = index;
    if (tombol[index]) {
      input.setAttribute("aria-activedescendant", tombol[index].id);
      tombol[index].scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }

  function pilih(option) {
    select.value = option.value;
    input.value = teksOpsi(option);
    aturValiditas();
    tutup();
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function render() {
    if (input.disabled) return tutup();
    const query = normal(input.value);
    const terpilih = select.selectedOptions[0];
    // Saat fokus dengan nilai yang sudah terpilih, tampilkan semua pilihan.
    const kataKunci = terpilih?.value && normal(teksOpsi(terpilih)) === query ? "" : query;

    hasil = opsiValid()
      .map(option => {
        const kodeOpsi = normal(option.value);
        const teks = normal(teksOpsi(option));
        let skor = -1;
        if (!kataKunci) skor = 3;
        else if (kodeOpsi === kataKunci) skor = 0;
        else if (kodeOpsi.startsWith(kataKunci)) skor = 1;
        else if (teks.includes(kataKunci)) skor = 2;
        return { option, skor };
      })
      .filter(item => item.skor >= 0)
      .sort((a, b) => a.skor - b.skor);

    list.replaceChildren();
    hasil.slice(0, MAKS_SARAN_NAMA_DOKUMEN).forEach(({ option }, index) => {
      const tombol = document.createElement("button");
      tombol.type = "button";
      tombol.tabIndex = -1;
      tombol.id = `namaDokumenSaran-${index}`;
      tombol.className = "nama-dokumen-opsi";
      tombol.setAttribute("role", "option");
      tombol.setAttribute("aria-selected", "false");

      const kodeEl = document.createElement("strong");
      kodeEl.textContent = option.value;
      const deskripsiEl = document.createElement("span");
      deskripsiEl.textContent = option.dataset.deskripsi || "";
      tombol.append(kodeEl, deskripsiEl);

      const flag = cariMasterDokumenKlien(option.value)?.flag;
      if (flag) {
        const flagEl = document.createElement("em");
        flagEl.className = `nama-dokumen-flag ${kelasFlagDokumen(flag)}`;
        flagEl.textContent = namaFlagDokumen(flag);
        tombol.append(flagEl);
      }

      // mousedown dicegah agar input tidak blur sebelum klik terjadi.
      tombol.addEventListener("mousedown", event => event.preventDefault());
      tombol.addEventListener("click", () => pilih(option));
      list.appendChild(tombol);
    });

    if (hasil.length === 0 || hasil.length > MAKS_SARAN_NAMA_DOKUMEN) {
      const pesan = document.createElement("div");
      pesan.className = "nama-dokumen-pesan";
      pesan.textContent = hasil.length
        ? `Menampilkan ${MAKS_SARAN_NAMA_DOKUMEN} dari ${hasil.length} dokumen. Ketik lebih lengkap.`
        : "Dokumen tidak ditemukan di Master Dokumen.";
      list.appendChild(pesan);
    }

    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    if (kataKunci && hasil.length) tandaiAktif(0);
    else aktif = -1;
  }

  input.addEventListener("input", () => {
    // Teks diubah: pilihan lama tidak berlaku sampai memilih lagi.
    if (select.value) {
      select.value = "";
      lepasDariKetikan = true;
      try {
        select.dispatchEvent(new Event("change", { bubbles: true }));
      } finally {
        lepasDariKetikan = false;
      }
    }
    aturValiditas();
    render();
  });
  input.addEventListener("focus", render);
  input.addEventListener("click", () => { if (list.hidden) render(); });

  input.addEventListener("blur", () => {
    // Ketikan persis sama dengan kode / "KODE - Deskripsi" dianggap memilih.
    if (!select.value && input.value.trim()) {
      const q = normal(input.value);
      const cocok = opsiValid().find(option => normal(option.value) === q || normal(teksOpsi(option)) === q);
      if (cocok) pilih(cocok);
    }
    tutup();
    aturValiditas();
  });

  input.addEventListener("keydown", event => {
    const jumlah = list.querySelectorAll(".nama-dokumen-opsi").length;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (list.hidden) render();
      if (jumlah) tandaiAktif(aktif < jumlah - 1 ? aktif + 1 : 0);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (jumlah) tandaiAktif(aktif > 0 ? aktif - 1 : jumlah - 1);
    } else if (event.key === "Enter") {
      if (!list.hidden && aktif >= 0 && hasil[aktif]) {
        event.preventDefault();
        pilih(hasil[aktif].option);
      }
    } else if (event.key === "Escape") {
      if (!list.hidden) {
        // Tutup saran saja, jangan tutup modal.
        event.preventDefault();
        event.stopPropagation();
        tutup();
      }
    } else if (event.key === "Tab") {
      tutup();
    }
  });

  select.addEventListener("change", sinkron);
  // Opsi diisi ulang saat master dimuat (dan disabled selama memuat).
  new MutationObserver(sinkron).observe(select, { childList: true, attributes: true, attributeFilter: ["disabled"] });
  // form.reset() tidak memicu change; sinkronkan setelah reset selesai.
  select.form?.addEventListener("reset", () => setTimeout(sinkron, 0));
  // Setiap kali modal dibuka, tampilkan nilai terkini.
  const modal = document.getElementById("dokumenModal");
  if (modal) {
    new MutationObserver(() => {
      if (modal.classList.contains("show")) sinkron();
      else tutup();
    }).observe(modal, { attributes: true, attributeFilter: ["class"] });
  }

  sinkron();
}

initNamaDokumenSuggest();

// =====================================================
// START
// =====================================================

async function mulaiDetailProyek() {

  /*
   * Master dokumen wajib dimuat terlebih dahulu
   * agar seluruh kode dapat dicocokkan dengan
   * deskripsinya.
   */
  try {

    await ambilMasterDokumenData();

  } catch (error) {

    console.error(
      "MASTER DOKUMEN TIDAK DAPAT DIMUAT:",
      error
    );

  }


  await Promise.all([

    loadDetail(),

    loadTimeline()

  ]);

}

// =====================================================
// PENCARIAN KLIEN DAN PARTNER DI DETAIL
// =====================================================
(() => {
  const controls = new Map();
  let counter = 0;

  const style = document.createElement("style");

  style.textContent = `
    .detail-kp-search {
      position: relative;
      width: 100%;
    }

    .detail-kp-search-input {
      width: 100%;
      box-sizing: border-box;
      padding: 10px 12px;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      background: #fff;
      font: inherit;
    }

    .detail-kp-search-input:focus {
      outline: 2px solid #93c5fd;
    }

    .detail-kp-search-list {
      position: absolute;
      top: 100%;
      left: 0;
      right: 0;
      margin-top: 4px;
      max-height: 240px;
      overflow-y: auto;
      background: #fff;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      box-shadow: 0 6px 16px #0002;
      z-index: 1000;
    }

    .detail-kp-search-list[hidden] {
      display: none;
    }

    .detail-kp-search-option {
      display: block;
      width: 100%;
      padding: 10px 12px;
      border: 0;
      background: #fff;
      text-align: left;
      font: inherit;
      cursor: pointer;
      color: #111827;
    }

    .detail-kp-search-option:hover,
    .detail-kp-search-option[aria-selected="true"] {
      background: #eff6ff;
    }

    .detail-kp-search-info {
      padding: 10px 12px;
      color: #6b7280;
    }
  `;

  document.head.appendChild(style);

  function enhance(select, kind) {
    if (!select || controls.has(select)) return;

    const id = `detailKpSearch-${++counter}`;

    const wrapper = document.createElement("div");
    wrapper.className = "detail-kp-search";

    const input = document.createElement("input");

    input.id = `${id}-input`;
    input.type = "text";
    input.className = "detail-kp-search-input";
    input.placeholder = `Ketik nama ${kind}...`;
    input.autocomplete = "off";
    input.required = select.required;
    input.disabled = select.disabled;

    input.setAttribute("role", "combobox");
    input.setAttribute("aria-label", `Cari ${kind}`);
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", `${id}-list`);

    const list = document.createElement("div");

    list.id = `${id}-list`;
    list.className = "detail-kp-search-list";
    list.setAttribute("role", "listbox");
    list.hidden = true;

    const labels = Array.from(select.labels || []);

    select.before(wrapper);
    wrapper.append(input, list, select);

    labels.forEach(label => {
      label.htmlFor = input.id;
    });

    // Select asli tetap menyimpan ID untuk proses simpan.
    select.hidden = true;
    select.style.display = "none";
    select.required = false;

    let buttons = [];
    let active = -1;
    let editing = false;

    function close() {
      list.hidden = true;
      active = -1;

      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }

    function sync() {
      const option = select.selectedOptions[0];

      input.value = select.value && option
        ? option.textContent.trim()
        : "";

      input.disabled = select.disabled;
      input.setCustomValidity("");

      close();
    }

    function unavailable(option) {
      return option.disabled || option.parentElement?.disabled;
    }

    function render() {
      if (input.disabled) return close();

      list.replaceChildren();
      buttons = [];
      active = -1;

      input.removeAttribute("aria-activedescendant");

      const query = input.value.trim().toLowerCase();

      const matches = Array.from(select.options)
        .filter(option =>
          option.value &&
          !unavailable(option) &&
          option.textContent
            .toLowerCase()
            .includes(query)
        );

      matches.slice(0, 50).forEach((option, index) => {
        const button = document.createElement("button");

        button.type = "button";
        button.id = `${id}-option-${index}`;
        button.className = "detail-kp-search-option";
        button.tabIndex = -1;
        button.textContent = option.textContent.trim();

        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", "false");

        button.addEventListener("mousedown", event => {
          event.preventDefault();
        });

        button.addEventListener("click", () => {
          if (unavailable(option)) return render();

          select.value = option.value;

          select.dispatchEvent(
            new Event("change", {
              bubbles: true
            })
          );

          sync();
          input.focus();
          close();
        });

        buttons.push(button);
        list.appendChild(button);
      });

      if (!matches.length || matches.length > 50) {
        const info = document.createElement("div");

        info.className = "detail-kp-search-info";

        info.textContent = !matches.length
          ? `${
              kind === "klien" ? "Klien" : "Partner"
            } tidak ditemukan atau belum tersedia.`
          : "Ketik lebih lengkap untuk mempersempit hasil.";

        list.appendChild(info);
      }

      list.hidden = false;

      input.setAttribute("aria-expanded", "true");
    }

    input.addEventListener("input", () => {
      const hadValue = Boolean(select.value);

      // Ketika teks diubah, pilihan sebelumnya dibatalkan.
      select.value = "";

      editing = true;

      if (hadValue) {
        select.dispatchEvent(
          new Event("change", {
            bubbles: true
          })
        );
      }

      editing = false;

      // Teks harus dipilih dari hasil pencarian.
      input.setCustomValidity(
        input.value.trim()
          ? `Klik salah satu hasil pencarian ${kind}.`
          : ""
      );

      render();
    });

    input.addEventListener("focus", render);
    input.addEventListener("click", render);
    input.addEventListener("blur", close);

    input.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        return close();
      }

      if (event.key === "Enter" && !list.hidden) {
        event.preventDefault();

        if (active >= 0) {
          buttons[active]?.click();
        }

        return;
      }

      if (
        !["ArrowDown", "ArrowUp"].includes(event.key)
      ) {
        return;
      }

      event.preventDefault();

      if (list.hidden) render();
      if (!buttons.length) return;

      active = active < 0
        ? (
            event.key === "ArrowDown"
              ? 0
              : buttons.length - 1
          )
        : (
            active +
            (event.key === "ArrowDown" ? 1 : -1) +
            buttons.length
          ) % buttons.length;

      buttons.forEach((button, index) => {
        button.setAttribute(
          "aria-selected",
          String(index === active)
        );
      });

      input.setAttribute(
        "aria-activedescendant",
        buttons[active].id
      );

      buttons[active].scrollIntoView({
        block: "nearest"
      });
    });

    select.addEventListener("change", () => {
      if (!editing) {
        queueMicrotask(sync);
      }
    });

    // Sinkronkan ketika opsi dimuat atau modal dibuka ulang.
    const observer = new MutationObserver(() => {
      input.disabled = select.disabled;

      if (select.value) {
        sync();
      } else if (document.activeElement === input) {
        render();
      } else {
        close();
      }
    });

    observer.observe(select, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true
    });

    controls.set(select, {
      sync,
      observer
    });

    sync();
  }

  // ===================================================
  // EDIT KLIEN
  // ===================================================
  enhance(
    document.getElementById("editKlienId"),
    "klien"
  );

  // ===================================================
  // EDIT PARTNER
  // ===================================================
  const container = document.getElementById(
    "editPartnerContainer"
  );

  function initPartners() {
    container
      ?.querySelectorAll("select.edit-partner-id")
      .forEach(select => {
        enhance(select, "partner");
      });

    // Bersihkan observer kartu yang sudah dihapus.
    for (const [select, control] of controls) {
      if (!select.isConnected) {
        control.observer.disconnect();
        controls.delete(select);
      }
    }
  }

  initPartners();

  // Menangani kartu yang dibuat saat membuka modal
  // dan saat menekan Tambah Partner.
  if (container) {
    new MutationObserver(initPartners).observe(
      container,
      {
        childList: true,
        subtree: true
      }
    );
  }

  // ===================================================
  // RESET FORM MODAL
  // ===================================================
  document.addEventListener(
    "reset",
    event => {
      if (
        ![
          "editKlienForm",
          "editPartnerForm"
        ].includes(event.target.id)
      ) {
        return;
      }

      queueMicrotask(() => {
        controls.forEach((control, select) => {
          if (event.target.contains(select)) {
            control.sync();
          }
        });
      });
    },
    true
  );
})();

// ======================================================
// GENERATE TERMIN KLIEN
// ======================================================

(() => {
  const anchor = document.getElementById(
    "tambahTerminButton"
  );

  if (
    !anchor ||
    document.getElementById(
      "generateTerminKlienButton"
    )
  ) {
    return;
  }


  // ====================================================
  // TOMBOL
  // ====================================================

  const button = document.createElement("button");

  button.id = "generateTerminKlienButton";
  button.type = "button";
  button.className = "termin-button";
  button.textContent = "Generate Termin Klien";
  anchor.after(button);

  const style = document.createElement("style");

  style.textContent = `
    #generateTerminKlienDialog {
  position: fixed;
  inset: auto;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);

  box-sizing: border-box;
  width: min(850px, calc(100vw - 32px));
  max-height: 85vh;
  max-height: 85dvh;

  margin: 0;
  padding: 26px;
  overflow: auto;

  border: 0;
  border-radius: 18px;
  background: #ffffff;
  color: #172033;
  box-shadow: 0 24px 70px rgba(15, 23, 42, .25);
}

    #gtkPersen {
      display: grid;
      grid-template-columns:
        repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }

    #gtkPersen .gtk-item {
      display: grid;
      gap: 10px;
      align-content: start;
      padding: 12px;
      border: 1px solid #dbe1ea;
      border-radius: 10px;
    }

    #gtkPersen .gtk-item > label {
      display: grid;
      gap: 4px;
      font-size: 13px;
    }

    #gtkPersen .gtk-item textarea {
      box-sizing: border-box;
      width: 100%;
      min-height: 56px;
      resize: vertical;
      font: inherit;
    }

    #gtkPersen .gtk-syarat-dokumen {
      margin: 0;
      padding: 8px 10px;
      border: 1px solid #e5e9f0;
      border-radius: 8px;
      font-size: 13px;
    }

    #gtkPersen .gtk-syarat-dokumen legend {
      padding: 0 4px;
    }

    #gtkPersen .gtk-syarat-list {
      display: grid;
      gap: 4px;
      max-height: 260px;
      overflow: auto;
    }

    #gtkPersen .gtk-syarat-opsi {
      display: flex;
      gap: 6px;
      align-items: flex-start;
    }

    #gtkPersen .gtk-syarat-opsi input {
      flex: 0 0 auto;
      width: 16px;
      height: 16px;
      min-height: 0;
      margin: 2px 0 0;
      padding: 0;
    }

    #gtkPersen .gtk-syarat-opsi span {
      flex: 1;
      text-align: left;
      font-weight: 600;
    }

    #gtkPersen .gtk-syarat-opsi small {
      color: #64748b;
      font-weight: 400;
    }

    #gtkPersen .gtk-syarat-kosong {
      margin: 0;
      color: #64748b;
      font-size: 12px;
    }

    #gtkPersen .gtk-syarat-file {
      display: grid;
      gap: 3px;
      margin: 0 0 4px 22px;
      padding: 6px 8px;
      border: 1px dashed #cbd5e1;
      border-radius: 6px;
      font-size: 12px;
    }

    #gtkPersen .gtk-syarat-file legend {
      padding: 0 4px;
      color: #475569;
    }

    #gtkPersen .gtk-syarat-file small {
      color: #64748b;
    }

    #gtkPesan {
      color: #b91c1c;
      white-space: pre-wrap;
    }

    #gtkPreview {
      overflow-x: auto;
      margin-top: 16px;
    }

    #generateTerminKlienDialog [hidden] {
      display: none !important;
    }

    #gtkSimpan {
      background: #4f46e5;
      color: white;
    }

    #gtkHapus {
      background: #dc2626;
      color: white;
    }
  `;

  document.head.appendChild(style);


  // ====================================================
  // MODAL
  // ====================================================

  const modal = document.createElement("dialog");

  modal.id = "generateTerminKlienDialog";

  modal.innerHTML = `
    <h3>Generate Termin Klien</h3>

    <p id="gtkInfo"></p>

    <p
      id="gtkPesan"
      role="alert"
    ></p>

    <div id="gtkSudahAda" hidden>
      <p>
        Termin sudah terbentuk.
        Hapus seluruh termin terlebih dahulu
        untuk generate ulang.
      </p>

      <button
        type="button"
        id="gtkHapus"
      >
        Hapus Seluruh Termin
      </button>
    </div>

    <form id="gtkForm" hidden>
      <label>
        <span id="gtkJumlahLabel"></span>

        <input
          id="gtkJumlah"
          type="number"
          min="1"
          max="120"
          required
        >
      </label>

      <p id="gtkPetunjuk"></p>

      <div id="gtkPersen"></div>

      <button type="submit">
        Preview Termin
      </button>

      <div id="gtkPreview"></div>

      <div class="gtk-actions">
        <button
          type="button"
          id="gtkSimpan"
          disabled
        >
          Generate Termin
        </button>
      </div>
    </form>

    <div class="gtk-actions">
      <button
        type="button"
        id="gtkTutup"
      >
        Tutup
      </button>
    </div>
  `;

  document.body.appendChild(modal);

  // ====================================================
// RAPIKAN TOMBOL MODAL GENERATE TERMIN
// ====================================================

const previewButton = modal.querySelector(
  '#gtkForm button[type="submit"]'
);

const simpanButton = modal.querySelector(
  "#gtkSimpan"
);

const tutupButton = modal.querySelector(
  "#gtkTutup"
);


// Preview tetap terhubung dengan form
// meskipun tombol dipindahkan ke footer.

previewButton.setAttribute(
  "form",
  "gtkForm"
);


const footerButtons =
  document.createElement("div");

footerButtons.className =
  "gtk-footer-buttons";

footerButtons.append(
  tutupButton,
  previewButton,
  simpanButton
);

modal.appendChild(footerButtons);


// Hapus pembungkus tombol lama yang sudah kosong.

modal.querySelectorAll(
  ".gtk-actions"
).forEach(wrapper => {
  if (!wrapper.children.length) {
    wrapper.remove();
  }
});


const footerButtonsStyle =
  document.createElement("style");

footerButtonsStyle.textContent = `
  #generateTerminKlienDialog .gtk-footer-buttons {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 10px;

    margin-top: 24px;
    padding-top: 18px;

    border-top: 1px solid #e2e8f0;
  }

  #generateTerminKlienDialog .gtk-footer-buttons button {
    display: inline-flex;
    align-items: center;
    justify-content: center;

    box-sizing: border-box;
    width: auto;
    min-height: 42px;
    margin: 0;
    padding: 10px 18px;

    border: 1px solid #dbe1ea;
    border-radius: 10px;

    font-family: inherit;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.4;

    white-space: nowrap;
    cursor: pointer;

    transition:
      background-color .2s,
      border-color .2s;
  }

  #generateTerminKlienDialog .gtk-footer-buttons #gtkTutup {
    margin-right: auto;
    background: #ffffff;
    border-color: #cbd5e1;
    color: #475569;
  }

  #generateTerminKlienDialog .gtk-footer-buttons #gtkTutup:hover {
    background: #f1f5f9;
  }

  #generateTerminKlienDialog .gtk-footer-buttons button[type="submit"] {
    background: #eef2ff;
    border-color: #c7d2fe;
    color: #4338ca;
  }

  #generateTerminKlienDialog .gtk-footer-buttons button[type="submit"]:hover {
    background: #e0e7ff;
  }

  #generateTerminKlienDialog .gtk-footer-buttons #gtkSimpan {
    background: #5b43ef;
    border-color: #5b43ef;
    color: #ffffff;
  }

  #generateTerminKlienDialog .gtk-footer-buttons #gtkSimpan:hover {
    background: #4933d5;
    border-color: #4933d5;
  }

  #generateTerminKlienDialog .gtk-footer-buttons button:disabled {
    opacity: .5;
    cursor: not-allowed;
  }

  #generateTerminKlienDialog .gtk-footer-buttons button:focus-visible {
    outline: 3px solid #c4b5fd;
    outline-offset: 3px;
  }

  /* Saat termin sudah ada, hanya tampilkan Tutup. */

  #generateTerminKlienDialog #gtkForm[hidden]
    ~ .gtk-footer-buttons button[form="gtkForm"],
  #generateTerminKlienDialog #gtkForm[hidden]
    ~ .gtk-footer-buttons #gtkSimpan {
    display: none;
  }

  @media (max-width: 640px) {
    #generateTerminKlienDialog .gtk-footer-buttons button {
      flex: 1 1 150px;
      white-space: normal;
    }

    #generateTerminKlienDialog .gtk-footer-buttons #gtkTutup {
      margin-right: 0;
    }
  }
`;

document.head.appendChild(
  footerButtonsStyle
);


  const el = id =>
    modal.querySelector(`#${id}`);

  const rupiah = value =>
    `Rp ${Number(value).toLocaleString("id-ID")}`;

  const tampilTanggal = value =>
    String(value).split("-").reverse().join("/");


  let preview = null;
  let konfigurasi = null;
  let klienId = null;
  let model = "";
  let busy = false;


  // ====================================================
  // RESET PREVIEW
  // ====================================================

  function resetPreview() {
    preview = null;
    konfigurasi = null;

    el("gtkPreview").replaceChildren();

    el("gtkSimpan").disabled = true;
  }


  // ====================================================
  // INPUT TERMIN MANUAL
  // ====================================================

  function isiPersen() {
    resetPreview();

    el("gtkPersen").replaceChildren();

    const jumlah = Number(
      el("gtkJumlah").value
    );

    if (
      model !== "termin" ||
      !Number.isInteger(jumlah) ||
      jumlah < 1 ||
      jumlah > 120
    ) {
      return;
    }


    for (let i = 1; i <= jumlah; i++) {
      const card = document.createElement("div");

      card.className = "gtk-item";


      const title = document.createElement("strong");

      title.textContent = `Termin ${i}`;

      card.appendChild(title);


      // Persentase.

      const label = document.createElement("label");

      label.textContent = "Persentase (%)";

      const input = document.createElement("input");

      input.type = "text";
      input.inputMode = "decimal";
      input.required = true;
      input.className = "gtk-persentase";
      input.placeholder = "Contoh: 30 atau 33,33";

      label.appendChild(input);

      card.appendChild(label);


      // Syarat pembayaran (opsional).

      const syaratLabel =
        document.createElement("label");

      syaratLabel.textContent =
        "Syarat Pembayaran";

      const syaratInput =
        document.createElement("textarea");

      syaratInput.className = "gtk-syarat-pembayaran";
      syaratInput.maxLength = 5000;
      syaratInput.placeholder = "Opsional";

      syaratLabel.appendChild(syaratInput);

      card.appendChild(syaratLabel);


      // Syarat dokumen (opsional, dari Syarat Dokumen proyek).

      const syaratDokumen =
        document.createElement("fieldset");

      syaratDokumen.className = "gtk-syarat-dokumen";

      const legend = document.createElement("legend");

      legend.textContent = "Syarat Dokumen";

      syaratDokumen.appendChild(legend);

      const daftarSyarat = syaratDokumenState.syarat;

      if (syaratDokumenState.gagal || !daftarSyarat.length) {
        const kosong = document.createElement("p");

        kosong.className = "gtk-syarat-kosong";

        kosong.textContent = syaratDokumenState.gagal ||
          "Belum ada Syarat Dokumen proyek. Bisa ditambahkan nanti lewat Edit Termin.";

        syaratDokumen.appendChild(kosong);
      } else {
        const list = document.createElement("div");

        list.className = "gtk-syarat-list";

        daftarSyarat.forEach(item => {
          const opsi = document.createElement("label");

          opsi.className = "gtk-syarat-opsi";

          const centang = document.createElement("input");

          centang.type = "checkbox";
          centang.className = "gtk-syarat-dokumen-input";
          centang.value = String(Number(item.master_dokumen_id));

          const teks = document.createElement("span");

          teks.textContent = item.kode || "-";

          if (item.deskripsi) {
            const deskripsi = document.createElement("small");

            deskripsi.textContent = ` ${item.deskripsi}`;

            teks.appendChild(deskripsi);
          }

          opsi.append(centang, teks);

          list.appendChild(opsi);

          // Dokumen dengan lebih dari satu file: pilih file untuk termin ini.
          const file = fileSyaratDokumen(item.master_dokumen_id);

          if (file.length > 1) {
            const pilihFile = document.createElement("fieldset");

            pilihFile.className = "gtk-syarat-file";
            pilihFile.dataset.fileUntuk = centang.value;
            pilihFile.hidden = true;

            const judul = document.createElement("legend");

            judul.textContent = `Pilih file ${item.kode || ""}`.trim();

            pilihFile.appendChild(judul);

            file.forEach(f => {
              const opsiFile = document.createElement("label");

              opsiFile.className = "gtk-syarat-opsi";

              const centangFile = document.createElement("input");

              centangFile.type = "checkbox";
              centangFile.className = "gtk-syarat-file-input";
              centangFile.dataset.master = centang.value;
              centangFile.value = String(Number(f.id));

              const namaFile = document.createElement("span");

              namaFile.textContent = f.nama_file_asli || "Dokumen";

              if (f.nomor_dokumen) {
                const nomor = document.createElement("small");

                nomor.textContent = ` No. ${f.nomor_dokumen}`;

                namaFile.appendChild(nomor);
              }

              opsiFile.append(centangFile, namaFile);

              pilihFile.appendChild(opsiFile);
            });

            const catatan = document.createElement("small");

            catatan.textContent = "Kosongkan untuk memakai semua file.";

            pilihFile.appendChild(catatan);

            list.appendChild(pilihFile);
          }
        });

        syaratDokumen.appendChild(list);
      }

      card.appendChild(syaratDokumen);


      el("gtkPersen").appendChild(card);
    }
  }


  // ====================================================
  // SIAPKAN FORM
  // ====================================================

  function tampilkanForm() {
    const klien = detailData?.klien;

    klienId = Number(
      klien?.proyek_klien_id
    );

    if (
      !Number.isSafeInteger(klienId) ||
      klienId <= 0
    ) {
      throw new Error(
        "Proyek belum memiliki klien."
      );
    }

    model = String(
      klien.model_pembayaran || ""
    )
      .trim()
      .toLowerCase();

    const ada =
      Array.isArray(klien.termin) &&
      klien.termin.length > 0;


    resetPreview();

    el("gtkSudahAda").hidden = !ada;
    el("gtkForm").hidden = ada;

    el("gtkInfo").textContent =
      `Model Pembayaran: ${
        klien.model_pembayaran || "-"
      }`;


    if (ada) {
      return;
    }


    if (!["termin", "bulanan"].includes(model)) {
      throw new Error(
        "Isi Model Pembayaran dengan Termin atau Bulanan terlebih dahulu."
      );
    }

    el("gtkJumlahLabel").textContent =
      model === "bulanan"
        ? "Jumlah Bulan"
        : "Jumlah Termin";

    el("gtkJumlah").value =
      model === "bulanan" ? "12" : "3";

    el("gtkPetunjuk").textContent =
      model === "bulanan"
        ? "Tanggal Dibuat diisi otomatis setiap bulan pada tanggal yang sama dengan Tanggal Mulai Kontrak (hari terakhir bulan bila tanggal itu tidak ada). Tanggal Tagihan dikosongkan, status awal Belum Ditagih."
        : "Isi persentase, syarat pembayaran, dan syarat dokumen setiap termin. Total persentase harus 100%. Tanggal Dibuat otomatis diisi tanggal hari ini, Tanggal Tagihan dikosongkan, status awal Belum Ditagih.";

    isiPersen();
  }


  // ====================================================
  // REQUEST API
  // ====================================================

  async function api(path, method, payload) {
    const response = await fetch(
      `/api/proyek/klien/${klienId}/termin${path}`,
      {
        method,

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify(payload)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Gagal memproses termin."
      );
    }

    return data;
  }


  // ====================================================
  // PROSES REQUEST
  // ====================================================

  async function jalankan(task) {
    if (busy) return;

    busy = true;
    button.disabled = true;

    el("gtkPesan").textContent = "";

    modal.querySelectorAll(
      "button,input,textarea"
    ).forEach(node => {
      node.disabled = true;
    });

    try {
      await task();

    } catch (error) {
      if (modal.open) {
        el("gtkPesan").textContent =
          error.message;
      } else {
        alert(error.message);
      }

    } finally {
      busy = false;
      button.disabled = false;

      modal.querySelectorAll(
        "button,input,textarea"
      ).forEach(node => {
        node.disabled = false;
      });

      el("gtkSimpan").disabled = !preview;
    }
  }


  // ====================================================
  // BUKA / TUTUP MODAL
  // ====================================================

  button.addEventListener(
    "click",
    () => jalankan(async () => {
      await loadDetail();

      // Daftar Syarat Dokumen proyek dipakai di isian setiap termin.
      if (
        !syaratDokumenState.dimuat ||
        syaratDokumenState.proyekKlienId !== idProyekKlienAktif()
      ) {
        await muatSyaratDokumen();
      }

      tampilkanForm();

      modal.showModal();
    })
  );

  el("gtkJumlah").addEventListener(
    "input",
    isiPersen
  );

  el("gtkPersen").addEventListener(
    "input",
    resetPreview
  );

  // Daftar file tampil hanya untuk syarat yang dicentang; memilih file ikut mencentang syaratnya.
  el("gtkPersen").addEventListener(
    "change",
    event => {
      const input = event.target;
      const card = input.closest(".gtk-item");

      if (!card) return;

      if (input.matches(".gtk-syarat-dokumen-input")) {
        const daftar = card.querySelector(
          `.gtk-syarat-file[data-file-untuk="${input.value}"]`
        );

        if (daftar) daftar.hidden = !input.checked;
      } else if (input.matches(".gtk-syarat-file-input") && input.checked) {
        const syarat = card.querySelector(
          `.gtk-syarat-dokumen-input[value="${input.dataset.master}"]`
        );

        if (syarat && !syarat.checked) {
          syarat.checked = true;

          const daftar = input.closest(".gtk-syarat-file");

          if (daftar) daftar.hidden = false;
        }
      }
    }
  );

  el("gtkTutup").addEventListener(
    "click",
    () => {
      if (!busy) modal.close();
    }
  );

  // ====================================================
  // PREVIEW
  // ====================================================

  el("gtkForm").addEventListener(
    "submit",
    event => {
      event.preventDefault();

      jalankan(async () => {
        const payload = {
          jumlah: Number(
            el("gtkJumlah").value
          ),

          persentase: [
            ...modal.querySelectorAll(
              ".gtk-persentase"
            )
          ].map(input => input.value.trim()),

          syarat_pembayaran: [
            ...modal.querySelectorAll(
              ".gtk-syarat-pembayaran"
            )
          ].map(input => input.value.trim()),

          syarat_dokumen: [
            ...modal.querySelectorAll(
              "#gtkPersen .gtk-item"
            )
          ].map(card => [
            ...card.querySelectorAll(
              ".gtk-syarat-dokumen-input:checked"
            )
          ].map(input => Number(input.value))),

          // Hanya file dari syarat yang dicentang.
          syarat_file: [
            ...modal.querySelectorAll(
              "#gtkPersen .gtk-item"
            )
          ].map(card => {
            const hasil = {};

            card.querySelectorAll(
              ".gtk-syarat-file-input:checked"
            ).forEach(input => {
              const master = input.dataset.master;

              if (!card.querySelector(`.gtk-syarat-dokumen-input[value="${master}"]`)?.checked) return;

              (hasil[master] ??= []).push(Number(input.value));
            });

            return hasil;
          })
        };

        if (model !== "termin") {
          payload.syarat_pembayaran = [];
          payload.syarat_dokumen = [];
          payload.syarat_file = [];
        }


        resetPreview();


        const data = await api(
          "/generate/preview",
          "POST",
          payload
        );

        preview = data;
        konfigurasi = payload;

        const denganSyarat = data.model_pembayaran === "termin";
        const kodeSyarat = masterId =>
          syaratDokumenState.syarat.find(
            item => Number(item.master_dokumen_id) === Number(masterId)
          )?.kode || `#${masterId}`;
        const namaFileDokumen = new Map(
          (detailData?.klien?.dokumen || []).map(dok => [
            Number(dok.id),
            dok.nama_file_asli || "Dokumen"
          ])
        );
        const labelSyarat = (masterId, pilihanFile) => {
          const file = (pilihanFile?.[masterId] || [])
            .map(id => namaFileDokumen.get(Number(id)) || `#${id}`);

          return file.length
            ? `${kodeSyarat(masterId)} (${file.join(", ")})`
            : kodeSyarat(masterId);
        };


        el("gtkPreview").innerHTML = `
          <p>
            Nilai Final:
            <strong>
              ${rupiah(data.nilai_final)}
            </strong>
          </p>

          <p>
            Model:
            ${escapeHtml(data.model_pembayaran)}

            | Mulai:
            ${escapeHtml(
              data.tanggal_mulai || "-"
            )}
          </p>

          <table>
            <thead>
              <tr>
                <th>Nama Termin</th>
                <th>Persentase</th>
                <th>Nominal</th>
                <th>Tanggal Dibuat</th>
                ${denganSyarat ? "<th>Syarat Pembayaran</th><th>Syarat Dokumen</th>" : ""}
              </tr>
            </thead>

            <tbody>
              ${data.data.map(item => `
                <tr>
                  <td>
                    ${escapeHtml(
                      item.nama_termin
                    )}
                  </td>

                  <td>
                    ${
                      Number(
                        item.persentase
                      ).toLocaleString("id-ID")
                    }%
                  </td>

                  <td>
                    ${rupiah(item.nominal)}
                  </td>

                  <td>
                    ${escapeHtml(
                      tampilTanggal(
                        item.tanggal_dibuat || item.tanggal_jatuh_tempo
                      )
                    )}
                  </td>
                  ${denganSyarat ? `
                    <td style="white-space: pre-wrap">${escapeHtml(item.syarat_pembayaran || "-")}</td>
                    <td>${escapeHtml((item.syarat_dokumen || []).map(masterId => labelSyarat(masterId, item.syarat_file)).join(", ") || "-")}</td>
                  ` : ""}
                </tr>
              `).join("")}
            </tbody>

            <tfoot>
              <tr>
                <th>Total</th>
                <th>100%</th>

                <th>
                  ${rupiah(data.nilai_final)}
                </th>

                <th${denganSyarat ? ' colspan="3"' : ""}></th>
              </tr>
            </tfoot>
          </table>
        `;
      });
    }
  );


  // ====================================================
  // SIMPAN
  // ====================================================

  el("gtkSimpan").addEventListener(
    "click",
    () => jalankan(async () => {
      if (!preview || !konfigurasi) {
        throw new Error(
          "Buat preview terlebih dahulu."
        );
      }

      const result = await api(
        "/generate",
        "POST",
        {
          ...konfigurasi,
          preview_key: preview.preview_key
        }
      );

      resetPreview();

      await loadDetail();

      modal.close();

      alert(result.message);
    })
  );


  // ====================================================
  // HAPUS SEMUA
  // ====================================================

  el("gtkHapus").addEventListener(
    "click",
    () => {
      const setuju = confirm(
        "Hapus SELURUH termin klien ini? " +
        "Data termin, termasuk catatan pembayarannya, akan dihapus."
      );

      if (!setuju) return;

      jalankan(async () => {
        await api(
          "",
          "DELETE",
          {
            konfirmasi_hapus: true
          }
        );

        await loadDetail();

        tampilkanForm();
      });
    }
  );
})();

// ======================================================
// GENERATE TERMIN PARTNER
// ======================================================

(() => {
  const container = document.getElementById(
    "partnerContainer"
  );

  if (
    !container ||
    document.getElementById(
      "generateTerminPartnerDialog"
    )
  ) {
    return;
  }


  // ====================================================
  // STYLE
  // ====================================================

  const style = document.createElement("style");

  style.textContent = `
    #partnerContainer .partner-termin-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
    }

    #partnerContainer .partner-termin-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-left: auto;
    }

    #partnerContainer .partner-termin-actions button {
      width: auto;
      min-height: 42px;
      margin: 0;
      padding: 10px 16px;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }

    #partnerContainer .generate-termin-partner-button {
      background: #5b43ef;
      color: #ffffff;
    }

    #partnerContainer .generate-termin-partner-button:hover {
      background: #4933d5;
    }

    #generateTerminPartnerDialog {
      position: fixed;
      inset: auto;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);

      box-sizing: border-box;
      width: min(850px, calc(100vw - 32px));
      max-height: 85vh;
      max-height: 85dvh;

      margin: 0;
      padding: 26px;
      overflow: auto;

      border: 0;
      border-radius: 18px;
      background: #ffffff;
      color: #172033;
      box-shadow: 0 24px 70px #0f172a40;
    }

    #generateTerminPartnerDialog::backdrop {
      background: #17203399;
    }

    #generateTerminPartnerDialog label {
      display: block;
      margin: 14px 0;
    }

    #generateTerminPartnerDialog input {
      box-sizing: border-box;
      width: 100%;
      padding: 10px;
      border: 1px solid #dbe1ea;
      border-radius: 8px;
      font: inherit;
    }

    #gtpInputs {
      display: grid;
      grid-template-columns:
        repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }

    #gtpInputs .gtp-item {
      border: 1px solid #dbe1ea;
      border-radius: 10px;
      padding: 12px;
    }

    #gtpPreview {
      overflow-x: auto;
      margin-top: 16px;
    }

    #generateTerminPartnerDialog table {
      width: 100%;
      border-collapse: collapse;
    }

    #generateTerminPartnerDialog th,
    #generateTerminPartnerDialog td {
      padding: 10px;
      text-align: left;
      border-bottom: 1px solid #e2e8f0;
      white-space: nowrap;
    }

    #generateTerminPartnerDialog .gtp-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;

      border-top: 1px solid #e2e8f0;
      margin-top: 24px;
      padding-top: 18px;
    }

    #generateTerminPartnerDialog button {
      min-height: 42px;
      padding: 10px 18px;
      border: 1px solid #dbe1ea;
      border-radius: 10px;
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }

    #generateTerminPartnerDialog #gtpClose {
      margin-right: auto;
      background: #ffffff;
      color: #475569;
    }

    #generateTerminPartnerDialog #gtpPreviewButton {
      background: #eef2ff;
      border-color: #c7d2fe;
      color: #4338ca;
    }

    #generateTerminPartnerDialog #gtpSave {
      background: #5b43ef;
      border-color: #5b43ef;
      color: #ffffff;
    }

    #generateTerminPartnerDialog #gtpDelete {
      background: #dc2626;
      border-color: #dc2626;
      color: #ffffff;
    }

    #generateTerminPartnerDialog button:disabled {
      opacity: .5;
      cursor: wait;
    }

    #generateTerminPartnerDialog button:focus-visible {
      outline: 3px solid #c4b5fd;
      outline-offset: 3px;
    }

    #gtpError {
      color: #b91c1c;
      white-space: pre-wrap;
    }

    #generateTerminPartnerDialog [hidden] {
      display: none !important;
    }

    #generateTerminPartnerDialog #gtpForm[hidden]
      ~ .gtp-actions #gtpPreviewButton,
    #generateTerminPartnerDialog #gtpForm[hidden]
      ~ .gtp-actions #gtpSave {
      display: none;
    }

    @media (max-width: 640px) {
      #partnerContainer .partner-termin-actions {
        width: 100%;
      }

      #partnerContainer .partner-termin-actions button {
        flex: 1 1 160px;
      }

      #generateTerminPartnerDialog .gtp-actions button {
        flex: 1 1 150px;
      }

      #generateTerminPartnerDialog #gtpClose {
        margin-right: 0;
      }
    }
  `;

  document.head.appendChild(style);


  // ====================================================
  // MODAL
  // ====================================================

  const modal = document.createElement("dialog");

  modal.id = "generateTerminPartnerDialog";

  modal.innerHTML = `
    <h3>Generate Termin Partner</h3>

    <p id="gtpInfo"></p>

    <p
      id="gtpError"
      role="alert"
    ></p>

    <div id="gtpExisting" hidden>
      <p>
        Termin partner sudah terbentuk.
        Hapus seluruh termin partner ini
        untuk generate ulang.
      </p>

      <button
        type="button"
        id="gtpDelete"
      >
        Hapus Seluruh Termin Partner
      </button>
    </div>

    <form id="gtpForm" hidden>
      <label>
        <span id="gtpCountLabel"></span>

        <input
          id="gtpCount"
          type="number"
          min="1"
          max="120"
          required
        >
      </label>

      <p id="gtpHint"></p>

      <div id="gtpInputs"></div>
    </form>

    <div id="gtpPreview"></div>

    <div class="gtp-actions">
      <button
        type="button"
        id="gtpClose"
      >
        Tutup
      </button>

      <button
        type="submit"
        form="gtpForm"
        id="gtpPreviewButton"
      >
        Preview Termin
      </button>

      <button
        type="button"
        id="gtpSave"
        disabled
      >
        Generate Termin
      </button>
    </div>
  `;

  document.body.appendChild(modal);


  const el = id =>
    modal.querySelector(`#${id}`);

  const rupiah = value =>
    `Rp ${Number(value).toLocaleString("id-ID")}`;


  let partnerId = null;
  let model = "";
  let preview = null;
  let payloadPreview = null;
  let busy = false;


  // ====================================================
  // RESET PREVIEW
  // ====================================================

  function resetPreview() {
    preview = null;
    payloadPreview = null;

    el("gtpPreview").replaceChildren();

    el("gtpSave").disabled = true;
  }


  // ====================================================
  // INPUT TERMIN
  // ====================================================

  function inputs() {
    resetPreview();

    el("gtpInputs").replaceChildren();

    const jumlah = Number(
      el("gtpCount").value
    );

    if (
      model !== "termin" ||
      !Number.isInteger(jumlah) ||
      jumlah < 1 ||
      jumlah > 120
    ) {
      return;
    }

    for (let i = 1; i <= jumlah; i++) {
      const card = document.createElement("div");

      card.className = "gtp-item";

      card.innerHTML = `
        <strong>Termin ${i}</strong>

        <label>
          Persentase (%)

          <input
            class="gtp-percent"
            type="text"
            inputmode="decimal"
            placeholder="Contoh: 30 atau 33,33"
            required
          >
        </label>

        <label>
          Tanggal Jatuh Tempo

          <input
            class="gtp-date"
            type="date"
            required
          >
        </label>
      `;

      el("gtpInputs").appendChild(card);
    }
  }


  // ====================================================
  // DATA PARTNER YANG DIPILIH
  // ====================================================

  function prepare() {
    const partner = (
      detailData?.partners || []
    ).find(
      item =>
        Number(item.proyek_partner_id) ===
        partnerId
    );

    if (!partner) {
      throw new Error(
        "Data proyek partner tidak ditemukan."
      );
    }


    model = String(
      partner.model_pembayaran ||
      partner.metode_pembayaran ||
      ""
    )
      .trim()
      .toLowerCase();


    const exists =
      Array.isArray(partner.termin) &&
      partner.termin.length > 0;


    resetPreview();


    el("gtpInfo").textContent =
      `${
        partner.nama_partner ||
        partner.inisial ||
        "Partner"
      } | Model Pembayaran: ${model || "-"}`;

    el("gtpExisting").hidden = !exists;

    el("gtpForm").hidden = exists;


    if (exists) {
      return;
    }


    if (!["termin", "bulanan"].includes(model)) {
      throw new Error(
        "Isi Model Pembayaran partner dengan Termin atau Bulanan terlebih dahulu."
      );
    }


    el("gtpCountLabel").textContent =
      model === "bulanan"
        ? "Jumlah Bulan"
        : "Jumlah Termin";

    el("gtpCount").value =
      model === "bulanan" ? "12" : "3";

    el("gtpHint").textContent =
      model === "bulanan"
        ? "Jatuh tempo mengikuti tanggal mulai kontrak partner. Jika tanggal tidak tersedia, digunakan hari terakhir bulan tersebut."
        : "Isi persentase dan tanggal jatuh tempo setiap termin. Total persentase harus 100%.";

    inputs();
  }


  // ====================================================
  // REQUEST API
  // ====================================================

  async function api(path, method, body) {
    const response = await fetch(
      `/api/proyek/partner/${partnerId}/termin${path}`,
      {
        method,

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify(body)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error ||
        "Gagal memproses termin partner."
      );
    }

    return data;
  }


  // ====================================================
  // PROSES REQUEST
  // ====================================================

  async function run(task) {
    if (busy) return;

    busy = true;

    el("gtpError").textContent = "";


    modal.querySelectorAll(
      "button,input"
    ).forEach(node => {
      node.disabled = true;
    });

    container.querySelectorAll(
      ".generate-termin-partner-button"
    ).forEach(node => {
      node.disabled = true;
    });


    try {
      await task();

    } catch (error) {
      if (modal.open) {
        el("gtpError").textContent =
          error.message;
      } else {
        alert(error.message);
      }

    } finally {
      busy = false;

      modal.querySelectorAll(
        "button,input"
      ).forEach(node => {
        node.disabled = false;
      });

      container.querySelectorAll(
        ".generate-termin-partner-button"
      ).forEach(node => {
        node.disabled = false;
      });

      el("gtpSave").disabled = !preview;
    }
  }


  // ====================================================
  // PASANG TOMBOL PADA SETIAP KARTU PARTNER
  // ====================================================

  function installButtons() {
    container.querySelectorAll(
      'button[onclick*="tambahTerminPartner"]'
    ).forEach(addButton => {
      if (
        addButton.closest(
          ".partner-termin-actions"
        )
      ) {
        return;
      }


      const match = String(
        addButton.getAttribute("onclick")
      ).match(
        /tambahTerminPartner\s*\(\s*(\d+)\s*\)/
      );

      if (!match) return;


      const header = addButton.parentElement;

      header.classList.add(
        "partner-termin-toolbar"
      );


      const actions =
        document.createElement("div");

      actions.className =
        "partner-termin-actions";


      const generateButton =
        document.createElement("button");

      generateButton.type = "button";

      generateButton.className =
        "generate-termin-partner-button";

      generateButton.textContent =
        "Generate Termin Partner";

      generateButton.dataset.proyekPartnerId =
        match[1];

      generateButton.disabled = busy;


      addButton.before(actions);

      actions.append(
        addButton,
        generateButton
      );
    });
  }


  installButtons();

  new MutationObserver(
    installButtons
  ).observe(container, {
    childList: true,
    subtree: true
  });


  // ====================================================
  // BUKA MODAL
  // ====================================================

  container.addEventListener(
    "click",
    event => {
      const clickedButton = event.target.closest(
        ".generate-termin-partner-button"
      );

      if (!clickedButton || busy) {
        return;
      }

      run(async () => {
        partnerId = Number(
          clickedButton.dataset.proyekPartnerId
        );

        await loadDetail();

        prepare();

        modal.showModal();
      });
    }
  );


  el("gtpCount").addEventListener(
    "input",
    inputs
  );

  el("gtpInputs").addEventListener(
    "input",
    resetPreview
  );

  el("gtpClose").addEventListener(
    "click",
    () => {
      if (!busy) modal.close();
    }
  );

  // ====================================================
  // PREVIEW
  // ====================================================

  el("gtpForm").addEventListener(
    "submit",
    event => {
      event.preventDefault();

      run(async () => {
        const body = {
          jumlah: Number(
            el("gtpCount").value
          ),

          persentase: [
            ...modal.querySelectorAll(
              ".gtp-percent"
            )
          ].map(input => input.value.trim()),

          tanggal_jatuh_tempo: [
            ...modal.querySelectorAll(
              ".gtp-date"
            )
          ].map(input => input.value)
        };


        resetPreview();


        const result = await api(
          "/generate/preview",
          "POST",
          body
        );

        preview = result;
        payloadPreview = body;


        el("gtpPreview").innerHTML = `
          <p>
            Nilai Final Partner:
            <strong>
              ${rupiah(result.nilai_final)}
            </strong>
          </p>

          <table>
            <thead>
              <tr>
                <th>Nama Termin</th>
                <th>Persentase</th>
                <th>Nominal</th>
                <th>Jatuh Tempo</th>
              </tr>
            </thead>

            <tbody>
              ${result.data.map(item => `
                <tr>
                  <td>
                    ${escapeHtml(
                      item.nama_termin
                    )}
                  </td>

                  <td>
                    ${
                      Number(
                        item.persentase
                      ).toLocaleString("id-ID")
                    }%
                  </td>

                  <td>
                    ${rupiah(item.nominal)}
                  </td>

                  <td>
                    ${escapeHtml(
                      item.tanggal_jatuh_tempo
                        .split("-")
                        .reverse()
                        .join("/")
                    )}
                  </td>
                </tr>
              `).join("")}
            </tbody>

            <tfoot>
              <tr>
                <th>Total</th>
                <th>100%</th>

                <th>
                  ${rupiah(result.nilai_final)}
                </th>

                <th></th>
              </tr>
            </tfoot>
          </table>
        `;
      });
    }
  );


  // ====================================================
  // SIMPAN
  // ====================================================

  el("gtpSave").addEventListener(
    "click",
    () => run(async () => {
      if (!preview || !payloadPreview) {
        throw new Error(
          "Buat preview terlebih dahulu."
        );
      }


      const result = await api(
        "/generate",
        "POST",
        {
          ...payloadPreview,

          preview_key:
            preview.preview_key
        }
      );


      resetPreview();

      await loadDetail();

      modal.close();

      alert(result.message);
    })
  );


  // ====================================================
  // HAPUS SELURUH TERMIN PARTNER TERPILIH
  // ====================================================

  el("gtpDelete").addEventListener(
    "click",
    () => {
      const setuju = confirm(
        "Hapus SELURUH termin partner ini? " +
        "Data termin, termasuk catatan pembayarannya, akan dihapus."
      );

      if (!setuju) return;


      run(async () => {
        await api(
          "",
          "DELETE",
          {
            konfirmasi_hapus: true
          }
        );

        await loadDetail();

        prepare();
      });
    }
  );
})();

mulaiDetailProyek();
