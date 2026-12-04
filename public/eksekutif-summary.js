// ======================================================
// EKSEKUTIF SUMMARY
// 1. Tahun berjalan (Jan–Des): Pendapatan — sumber & aturan sama dengan Pendapatan 2.
// 2. Tahun berjalan + 1 (Jan–Des): Proyeksi Pendapatan & Prognosa — proyek Hold diabaikan.
// Setiap bagian: Total Proyek → Total per Jenis Proyek → Total per Sub Jenis
// (Sewa: Nilai dan Qty), lalu tabel bulanan seperti Pendapatan 2.
// ======================================================

(() => {
  "use strict";

  const PER_HALAMAN = 50;
  const TANPA_SUB = "Tanpa Sub Jenis";
  const BULAN = Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat("id-ID", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, i, 1))));

  const tahunBerjalan = Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date()));
  const tahunPrognosa = tahunBerjalan + 1;

  const rupiahFmt = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const angkaFmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
  const rupiah = nilai => rupiahFmt.format(Number(nilai) || 0);
  const angka = nilai => angkaFmt.format(Number(nilai) || 0);
  const $ = id => document.getElementById(id);

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  async function ambilJson(url) {
    const response = await fetch(url, { headers: { Accept: "application/json" }, credentials: "include", cache: "no-store" });
    if (response.status === 401) {
      window.location.href = "/login.html";
      throw new Error("Belum login");
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error || data?.message || `Gagal memuat data (HTTP ${response.status}).`);
    return data;
  }

  // ====================================================
  // ATURAN PENDAPATAN (sama dengan pendapatan.js / Pendapatan 2)
  // ====================================================

  const isSewa = item =>
    String(item?.sumber_pendapatan || "").trim().toUpperCase() === "SEWA" ||
    String(item?.jenis_proyek || "").trim().toLowerCase() === "sewa";

  const orderTanpaTermin = item => item?.proyek_sewa_order_id != null && item.termin_id == null && isSewa(item);

  const statusTeks = item => String(item?.status_pembayaran || "").trim().replace(/\s+/g, " ").toLowerCase();

  function statusPembayaran(item) {
    const status = statusTeks(item);
    if (["dibayar", "sudah dibayar", "lunas", "paid"].includes(status)) return "Sudah Dibayar";
    if (status.includes("proses") || status === "processing") return "Proses";
    if (["belum dibayar", "belum bayar", "unpaid"].includes(status)) return "Belum Dibayar";
    return item?.tanggal_bayar ? "Sudah Dibayar" : "Belum Dibayar";
  }

  function sudahDibayar(item) {
    const status = statusTeks(item);
    if (["dibayar", "sudah dibayar", "lunas", "paid"].includes(status)) return true;
    if (["belum dibayar", "belum bayar", "unpaid"].includes(status) || status.includes("proses") || status === "processing") return false;
    return Boolean(item?.tanggal_bayar);
  }

  function tanggalPendapatan(item) {
    if (orderTanpaTermin(item)) return item.tanggal_order_pendapatan ?? null;
    if (item.kontrak_tanpa_termin) return item.tanggal_mulai_kontrak ?? null;
    const tagihan = item?.tanggal_tagihan || item?.tanggal_jatuh_tempo || null;
    const bayar = item?.tanggal_bayar || null;
    return sudahDibayar(item) ? bayar || tagihan : tagihan || bayar;
  }

  function tahunBulan(value) {
    if (!value) return null;
    const cocok = String(value).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (cocok) return { tahun: Number(cocok[1]), bulan: Number(cocok[2]) };
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : { tahun: date.getUTCFullYear(), bulan: date.getUTCMonth() + 1 };
  }

  const nilaiPendapatan = item => Number(item.nilai_pendapatan ?? item.nilai_termin ?? item.nominal ?? 0) || 0;
  const nilaiKontrak = item => item.nilai_kontrak ?? item.total_nilai ?? item.nilai_proyek;
  const kategori = item => item.kategori_pendapatan || item.kategori_proyek || item.nama_kategori_produk || "Tanpa Kategori";
  const deskripsi = item => isSewa(item) ? item.deskripsi || item.nama_termin : item.nama_termin || item.deskripsi;
  const kelasStatus = status => status === "Sudah Dibayar" ? "sudah-dibayar" : status === "Proses" ? "proses" : "belum-dibayar";
  const jenisDari = item => String(item.jenis_proyek || "").trim() || "Tanpa Jenis";
  const subDari = item => String(item.sub_jenis_proyek ?? "").trim() || TANPA_SUB;
  const isiAtauStrip = nilai => String(nilai ?? "").trim() || "—";

  function kunciKontrak(item) {
    if (isSewa(item)) return `sewa:${item.proyek_sewa_order_id ?? item.proyek_sewa_id}`;
    const klien = item.proyek_klien_id ?? item.klien_id ?? item.nama_klien ?? item.perusahaan_klien;
    return JSON.stringify([item.proyek_id ?? item.nomor_pr ?? item.nama_proyek, klien]);
  }

  // Kunci baris Sewa di Eksekutif Summary (ringkas untuk BOD): proyek eksisting (induk) + produk,
  // sehingga produk yang sama dari banyak PR digabung menjadi satu baris.
  const teksKunci = v => String(v ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  const kunciProdukSewa = item => JSON.stringify(["sewa", item.proyek_id ?? item.nama_proyek ?? item.proyek_sewa_id,
    teksKunci(item.item_produk)]);

  function linkProyek(item) {
    if (item.bisa_buka_proyek === false) return null;
    const sewa = isSewa(item);
    const id = Number(sewa ? item.proyek_sewa_id : item.proyek_id);
    if (!Number.isInteger(id) || id <= 0) return null;
    return `/${sewa ? "proyek-sewa-detail.html" : "detail-proyek.html"}?id=${encodeURIComponent(id)}`;
  }

  // ====================================================
  // NILAI PROYEK & MARGIN per proyek (sumber /api/proyek, rumus sama dengan halaman Proyek):
  //   Nilai Proyek = nilai final klien, Margin = nilai final klien − nilai partner.
  // ====================================================

  let nilaiProyekJanji = null;
  function muatNilaiProyek() {
    nilaiProyekJanji ??= ambilJson("/api/proyek")
      .then(daftar => new Map((Array.isArray(daftar) ? daftar : []).map(p => [String(p.id), {
        nilai: Number(p.nilai_final_klien) || 0,
        margin: Number(p.nilai_margin) || 0
      }])))
      .catch(error => {
        console.error("Nilai proyek & margin gagal dimuat:", error);
        return null;
      });
    return nilaiProyekJanji;
  }

  // ====================================================
  // RINGKASAN: TOTAL → JENIS → SUB JENIS
  // baris: [{ jenis, sub, nilai, proyekKey, orderKey, qty }]
  // ====================================================

  function susunRingkasan(baris, nilaiProyek) {
    const total = { nilai: 0, proyek: new Set(), order: new Map() };
    const perJenis = new Map();
    const proyekSewa = new Set();   // Sewa tidak dihitung dalam Gross Margin
    for (const b of baris) {
      if (String(b.jenis).toLowerCase() === "sewa" && b.proyekKey != null) proyekSewa.add(b.proyekKey);
      const jenis = perJenis.get(b.jenis) ?? { nama: b.jenis, nilai: 0, proyek: new Set(), order: new Map(), sub: new Map() };
      perJenis.set(b.jenis, jenis);
      const sub = jenis.sub.get(b.sub) ?? { nama: b.sub, nilai: 0, proyek: new Set(), order: new Map() };
      jenis.sub.set(b.sub, sub);
      for (const t of [total, jenis, sub]) {
        t.nilai += b.nilai;
        if (b.proyekKey != null) t.proyek.add(b.proyekKey);
        if (b.orderKey != null) t.order.set(b.orderKey, Number(b.qty) || 0);
      }
    }
    const urut = (a, b) => b.nilai - a.nilai || a.nama.localeCompare(b.nama, "id");
    // Nilai Proyek & Gross Margin dijumlah per proyek unik (proyek dengan nilai klien 0 tidak dihitung).
    // Gross Margin hanya dari proyek non-Sewa; persennya terhadap Nilai Proyek non-Sewa.
    const proyekMargin = t => {
      const kosong = { nilaiProyek: null, margin: null, basisMargin: 0 };
      if (!nilaiProyek) return kosong;
      let nilai = 0, margin = 0, basisMargin = 0, ada = false, adaMargin = false;
      for (const key of t.proyek) {
        const p = nilaiProyek.get(String(key));
        if (!p || p.nilai <= 0) continue;
        nilai += p.nilai; ada = true;
        if (!proyekSewa.has(key)) { margin += p.margin; basisMargin += p.nilai; adaMargin = true; }
      }
      return ada ? { nilaiProyek: nilai, margin: adaMargin ? margin : null, basisMargin } : kosong;
    };
    const ringkas = t => ({ nilai: t.nilai, jumlahProyek: t.proyek.size, jumlahOrder: t.order.size, qty: [...t.order.values()].reduce((s, q) => s + q, 0), ...proyekMargin(t) });
    return {
      ...ringkas(total),
      jenis: [...perJenis.values()].map(j => ({
        nama: j.nama, ...ringkas(j), sewa: j.nama.toLowerCase() === "sewa",
        sub: [...j.sub.values()].map(s => ({ nama: s.nama, ...ringkas(s) })).sort(urut)
      })).sort(urut)
    };
  }

  function renderRingkasan(wadah, data, opsi) {
    const { bagian, filter, labelNilai } = opsi;
    if (!data.jenis.length) {
      wadah.innerHTML = `<div class="empty-state" role="status">${escapeHtml(opsi.kosong)}</div>`;
      return;
    }
    const aktif = (jenis, sub = "") => filter.jenis === jenis && filter.sub === sub;
    const meta = (t, sewa) => [
      `${angka(t.jumlahProyek)} proyek`,
      sewa ? `${angka(t.jumlahOrder)} order` : null
    ].filter(Boolean).join(" · ");
    const qty = (t, sewa) => sewa ? `<span class="es-qty"><small>Qty</small> ${angka(t.qty)}</span>` : "";
    const persenMargin = t => t.basisMargin > 0 ? ` (${angka(t.margin / t.basisMargin * 100)}%)` : "";
    const kelasMargin = t => t.margin < 0 ? " is-minus" : "";
    // Sewa: hanya Nilai Proyek (tanpa Gross Margin).
    const nilaiMargin = (t, kelas, sewa = false) => `
      <span class="es-nm ${kelas}">
        <span><small>Nilai Proyek</small><b>${t.nilaiProyek == null ? "—" : rupiah(t.nilaiProyek)}</b></span>
        ${sewa ? "" : `<span><small>Gross Margin</small><b class="es-margin${kelasMargin(t)}">${t.margin == null ? "—" : `${rupiah(t.margin)}${persenMargin(t)}`}</b></span>`}
      </span>`;
    const semuaSewa = data.jenis.every(j => j.sewa);

    wadah.innerHTML = `
      <button type="button" class="es-total${aktif("") ? " is-active" : ""}" data-bagian="${bagian}" data-jenis="" data-sub=""
        aria-pressed="${aktif("")}">
        <span class="es-total-label">Total Proyek</span>
        <strong class="es-total-nilai">${rupiah(data.nilai)}</strong>
        <span class="es-total-meta">${angka(data.jumlahProyek)} proyek · ${data.jenis.length} jenis proyek · ${escapeHtml(labelNilai)}</span>
        ${nilaiMargin(data, "es-nm-total", semuaSewa)}
      </button>
      <div class="es-jenis-grid">
        ${data.jenis.map(j => `
          <article class="es-jenis${filter.jenis === j.nama ? " is-active" : ""}">
            <button type="button" class="es-jenis-head" data-bagian="${bagian}" data-jenis="${escapeHtml(j.nama)}" data-sub=""
              aria-pressed="${aktif(j.nama)}">
              <span class="es-jenis-nama">${escapeHtml(j.nama)}</span>
              <strong>${rupiah(j.nilai)}</strong>
              <span class="es-jenis-meta">${escapeHtml(meta(j, j.sewa))}${qty(j, j.sewa)}</span>
              ${nilaiMargin(j, "es-nm-jenis", j.sewa)}
              <span class="es-share" aria-hidden="true"><span style="width:${data.nilai > 0 ? Math.max(0, Math.min(100, j.nilai / data.nilai * 100)).toFixed(1) : 0}%"></span></span>
            </button>
            <ul class="es-sub-list">
              ${j.sub.map(s => `
                <li><button type="button" class="es-sub${aktif(j.nama, s.nama) ? " is-active" : ""}" data-bagian="${bagian}"
                    data-jenis="${escapeHtml(j.nama)}" data-sub="${escapeHtml(s.nama)}" aria-pressed="${aktif(j.nama, s.nama)}">
                  <span class="es-sub-nama">${escapeHtml(s.nama)}<small>${escapeHtml(meta(s, j.sewa))}</small>${nilaiMargin(s, "es-nm-sub", j.sewa)}</span>
                  <span class="es-sub-nilai"><strong>${rupiah(s.nilai)}</strong>${qty(s, j.sewa)}</span>
                </button></li>`).join("")}
            </ul>
          </article>`).join("")}
      </div>`;
  }

  // ====================================================
  // STATE
  // ====================================================

  const state = {
    pendapatan: { rows: [], ringkasan: null, filter: { jenis: "", sub: "" }, cari: "", halaman: 1 },
    prognosa: { rows: [], ringkasan: null, filter: { jenis: "", sub: "" }, cari: "", halaman: 1 }
  };
  const rincianTersimpan = { pendapatan: [], prognosa: [] };

  function cocokFilter(row, bagian) {
    const { filter, cari } = state[bagian];
    if (filter.jenis && row.jenis !== filter.jenis) return false;
    if (filter.sub && row.sub !== filter.sub) return false;
    return !cari || row.cari.includes(cari);
  }

  function labelFilter(bagian) {
    const { filter } = state[bagian];
    if (!filter.jenis) return "Menampilkan semua jenis proyek.";
    return `Menampilkan ${filter.jenis}${filter.sub ? ` › ${filter.sub}` : ""}. Klik Total Proyek untuk menampilkan semua.`;
  }

  function renderPaginasi(nav, bagian, total) {
    const jumlahHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));
    const s = state[bagian];
    s.halaman = Math.min(s.halaman, jumlahHalaman);
    if (total <= PER_HALAMAN) { nav.innerHTML = total ? `<span>${angka(total)} baris</span>` : ""; return; }
    const awal = (s.halaman - 1) * PER_HALAMAN;
    nav.innerHTML = `
      <span>${angka(awal + 1)}–${angka(Math.min(total, awal + PER_HALAMAN))} dari ${angka(total)} baris</span>
      <div class="pendapatan2-page-buttons">
        <button type="button" data-bagian="${bagian}" data-halaman="${s.halaman - 1}" ${s.halaman <= 1 ? "disabled" : ""}>‹ Sebelumnya</button>
        <span class="es-page-now">Halaman ${s.halaman} / ${jumlahHalaman}</span>
        <button type="button" data-bagian="${bagian}" data-halaman="${s.halaman + 1}" ${s.halaman >= jumlahHalaman ? "disabled" : ""}>Berikutnya ›</button>
      </div>`;
  }

  // ====================================================
  // BAGIAN 1: PENDAPATAN TAHUN BERJALAN
  // ====================================================

  async function muatPendapatan() {
    const [proyek, sewa] = await Promise.allSettled([
      ambilJson("/api/pendapatan/detail?include_contracts=1"),
      ambilJson("/api/pendapatan/sewa/detail?per_order=1")
    ]);
    const gagal = [proyek.status === "rejected" && "proyek", sewa.status === "rejected" && "sewa"].filter(Boolean);
    if (gagal.length === 2) throw proyek.reason;
    if (gagal.length) {
      $("pesanPendapatan").textContent = `Data pendapatan ${gagal.join(" dan ")} gagal dimuat, sehingga angka di bawah belum lengkap. Muat ulang halaman untuk mencoba lagi.`;
      $("pesanPendapatan").hidden = false;
    }
    // Sama seperti Pendapatan 2: API mengirim { pendapatan: [...] } (atau { data: [...] } / array).
    const daftar = hasil => {
      const isi = hasil.status === "fulfilled" ? hasil.value : null;
      if (Array.isArray(isi?.pendapatan)) return isi.pendapatan;
      if (Array.isArray(isi?.data)) return isi.data;
      return Array.isArray(isi) ? isi : [];
    };
    const daftarProyek = daftar(proyek);
    const daftarSewa = daftar(sewa);
    const semua = [
      ...daftarProyek.filter(item => !isSewa(item)).map(item => ({ ...item, sumber_pendapatan: item.sumber_pendapatan || "PROYEK" })),
      ...daftarSewa.filter(item => item.proyek_sewa_order_id != null).map(item => ({ ...item, sumber_pendapatan: "SEWA", jenis_proyek: item.jenis_proyek || "Sewa" }))
    ];

    // Hanya Januari–Desember tahun berjalan (tanggal sama seperti Pendapatan 2).
    const dataTahun = semua
      .map(item => ({ item, tb: tahunBulan(tanggalPendapatan(item)) }))
      .filter(({ tb }) => tb && tb.tahun === tahunBerjalan && tb.bulan >= 1 && tb.bulan <= 12);

    // Baris tabel per kontrak / order Sewa (urutan tanggal terbaru seperti Pendapatan 2).
    const urut = dataTahun.filter(({ item }) => !item.kontrak_tanpa_termin)
      .sort((a, b) => new Date(tanggalPendapatan(b.item) || 0) - new Date(tanggalPendapatan(a.item) || 0));
    // Sewa: satu baris per proyek eksisting + produk (gabungan semua PR, order & lokasi untuk produk yang sama).
    const grup = new Map();
    for (const { item, tb } of urut) {
      const sewaItem = isSewa(item);
      const kunci = sewaItem ? kunciProdukSewa(item) : kunciKontrak(item);
      if (!grup.has(kunci)) {
        grup.set(kunci, {
          item, sewa: sewaItem, jenis: jenisDari(item), sub: subDari(item),
          bulan: Array(12).fill(null), total: 0, dibayar: 0, outstanding: 0,
          kontrak: sewaItem ? 0 : nilaiKontrak(item),
          orders: new Map(),   // Sewa: id order → { qty, nilai }
          proyekKey: String(item.proyek_id ?? item.nama_proyek ?? kunci),
          cari: [item.nama_proyek, item.nama_klien, item.perusahaan_klien, item.jenis_proyek, item.sub_jenis_proyek,
            kategori(item), item.nomor_pr, item.item_produk, item.nama_cabang].filter(Boolean).join(" ").toLowerCase()
        });
      }
      const row = grup.get(kunci);
      let order = null;
      if (sewaItem) {
        const idOrder = String(item.proyek_sewa_order_id);
        order = row.orders.get(idOrder);
        if (!order) {
          order = { qty: Number(item.quantity) || 0, nilai: 0 };
          row.orders.set(idOrder, order);
          row.kontrak += Number(nilaiKontrak(item)) || 0;
          row.cari += ` ${[item.no_req_klien, item.nomor_pr, item.nama_cabang].filter(Boolean).join(" ").toLowerCase()}`;
        }
      }
      if (orderTanpaTermin(item)) continue;
      const nilai = nilaiPendapatan(item);
      if (statusPembayaran(item) === "Sudah Dibayar") row.dibayar += nilai; else row.outstanding += nilai;
      row.total += nilai;
      if (order) order.nilai += nilai;
      const sel = row.bulan[tb.bulan - 1] ??= { nilai: 0, termin: [] };
      sel.nilai += nilai;
      sel.termin.push(item);
      row.cari += ` ${String(deskripsi(item) || "").toLowerCase()}`;
    }
    state.pendapatan.rows = [...grup.values()];

    // Ringkasan memakai Total Termin tahun berjalan (semua status), seperti kolom Total pada tabel.
    // Jumlah order & Qty tetap dihitung per order.
    state.pendapatan.ringkasan = susunRingkasan(state.pendapatan.rows.flatMap(row => row.sewa
      ? [...row.orders].map(([id, o]) => ({ jenis: row.jenis, sub: row.sub, nilai: o.nilai, proyekKey: row.proyekKey, orderKey: id, qty: o.qty }))
      : [{ jenis: row.jenis, sub: row.sub, nilai: row.total, proyekKey: row.proyekKey, orderKey: null, qty: 0 }]
    ), await muatNilaiProyek());
    renderPendapatan();
  }

  function renderPendapatan() {
    const s = state.pendapatan;
    renderRingkasan($("ringkasanPendapatan"), s.ringkasan, {
      bagian: "pendapatan", filter: s.filter,
      labelNilai: `total termin Januari–Desember ${tahunBerjalan}`,
      kosong: `Belum ada data pendapatan tahun ${tahunBerjalan}.`
    });
    $("panelPendapatan").hidden = !s.rows.length;
    $("filterInfoPendapatan").textContent = labelFilter("pendapatan");

    const data = s.rows.filter(row => cocokFilter(row, "pendapatan"));
    renderPaginasi($("halamanPendapatan"), "pendapatan", data.length);
    const awal = (s.halaman - 1) * PER_HALAMAN;
    const tampil = data.slice(awal, awal + PER_HALAMAN);
    rincianTersimpan.pendapatan = tampil;
    const totalBulan = Array(12).fill(0);
    let tDibayar = 0, tOutstanding = 0, tTotal = 0, tKontrak = 0;
    for (const row of data) {
      row.bulan.forEach((sel, i) => { if (sel) totalBulan[i] += sel.nilai; });
      tDibayar += row.dibayar; tOutstanding += row.outstanding; tTotal += row.total;
      tKontrak += Number(row.kontrak) || 0;
    }

    const sel = (nilai, kelas = "") => `<td class="amount${kelas ? ` ${kelas}` : ""}">${nilai == null ? "—" : rupiah(nilai)}</td>`;
    const selBulan = (cell, index, bulan, nama) => {
      if (!cell) return sel(null);
      const status = [...new Set(cell.termin.map(statusPembayaran))];
      const kelas = status.length === 1 ? ` ${kelasStatus(status[0])}` : "";
      const termin = [...new Map(cell.termin.map(t => [String(deskripsi(t) || "").trim(), statusPembayaran(t)])).entries()].filter(([n]) => n);
      const label = termin.map(([n, st]) => `<span class="${kelasStatus(st)}" title="${escapeHtml(st)}">${escapeHtml(n)}</span>`).join(" · ");
      return `<td class="amount"><button type="button" class="projection-month${kelas}" data-rincian="pendapatan" data-index="${index}" data-bulan="${bulan}"
        aria-haspopup="dialog" aria-label="${escapeHtml(`Rincian ${nama}, ${BULAN[bulan]} ${tahunBerjalan}, ${rupiah(cell.nilai)}`)}">
        <strong>${rupiah(cell.nilai)}</strong>${label ? `<small>${label}</small>` : ""}</button></td>`;
    };

    $("tabelPendapatan").innerHTML = data.length ? `
      <div class="pendapatan-table-wrap" role="region" aria-label="Tabel pendapatan bulanan ${tahunBerjalan}" tabindex="0">
        <table class="pendapatan-table pendapatan-table-bulanan">
          <thead><tr>
            <th scope="col" rowspan="2">No</th><th scope="col" rowspan="2">Proyek</th><th scope="col" rowspan="2">Jenis Proyek</th>
            <th scope="col" rowspan="2" class="amount">Nilai Kontrak</th>
            <th scope="col" rowspan="2" class="amount pendapatan-total pendapatan-total-paid">Sudah Dibayar</th>
            <th scope="col" rowspan="2" class="amount pendapatan-total pendapatan-total-outstanding">Outstanding</th>
            <th scope="col" rowspan="2" class="amount pendapatan-total">Total Termin</th>
            <th scope="colgroup" colspan="13" class="pendapatan-year-head"><span class="p2-year-label">${tahunBerjalan}</span></th>
          </tr><tr class="pendapatan-month-head">
            ${BULAN.map(b => `<th scope="col" class="amount">${b}</th>`).join("")}
            <th scope="col" class="amount pendapatan-year-total">Total ${tahunBerjalan}</th>
          </tr></thead>
          <tbody>${tampil.map((row, index) => {
            const { item, sewa } = row;
            // Sewa: baris gabungan banyak PR → tautkan ke proyek eksisting, tanpa nomor PR.
            const link = sewa
              ? (item.bisa_buka_proyek !== false && Number(item.proyek_id) > 0 ? `/detail-proyek.html?id=${encodeURIComponent(item.proyek_id)}` : null)
              : linkProyek(item);
            const namaProyek = item.nama_proyek || item.nomor_pr || "—";
            const nama = namaProyek;
            const subtext = sewa
              ? `<span class="pendapatan-subtext p2-subtext-proyek">${escapeHtml(isiAtauStrip(item.item_produk))}</span>`
              : `<span class="pendapatan-subtext">${escapeHtml(kategori(item))}</span>`;
            const kontrak = row.kontrak;
            return `<tr>
              <td>${awal + index + 1}</td>
              <td>${link ? `<a href="${link}" class="pendapatan-project-link">${escapeHtml(nama)}</a>` : escapeHtml(nama)}${subtext}</td>
              <td>${escapeHtml(item.jenis_proyek || "—")}${row.sub !== TANPA_SUB ? `<span class="pendapatan-subtext">${escapeHtml(row.sub)}</span>` : ""}</td>
              <td class="amount"><span class="pendapatan-contract-value">${kontrak == null ? "—" : rupiah(kontrak)}</span></td>
              ${sel(row.dibayar, "pendapatan-total pendapatan-total-paid")}
              ${sel(row.outstanding, "pendapatan-total pendapatan-total-outstanding")}
              ${sel(row.total, "pendapatan-total")}
              ${row.bulan.map((cell, bulan) => selBulan(cell, index, bulan, nama)).join("")}
              <td class="amount pendapatan-year-total">${rupiah(row.total)}</td>
            </tr>`;
          }).join("")}</tbody>
          <tfoot><tr class="es-foot">
            <th scope="row" colspan="3">Total (${angka(data.length)} baris)</th>
            ${sel(tKontrak)}${sel(tDibayar, "pendapatan-total pendapatan-total-paid")}${sel(tOutstanding, "pendapatan-total pendapatan-total-outstanding")}${sel(tTotal, "pendapatan-total")}
            ${totalBulan.map(n => sel(n || null)).join("")}
            ${sel(tTotal, "pendapatan-year-total")}
          </tr></tfoot>
        </table>
      </div>` : `<div class="empty-state" role="status">Tidak ada data yang cocok.</div>`;
  }

  // ====================================================
  // BAGIAN 2: PROGNOSA TAHUN BERJALAN + 1 (tanpa Hold)
  // ====================================================

  async function muatPrognosa() {
    const laporan = await ambilJson(`/api/proyeksi-pendapatan?tahun=${tahunPrognosa}`);
    const rows = Array.isArray(laporan?.rows) ? laporan.rows : [];   // hold_rows sengaja tidak dipakai
    const jumlahHold = Array.isArray(laporan?.hold_rows) ? laporan.hold_rows.length : 0;
    $("periodePrognosa").textContent = `Januari – Desember ${tahunPrognosa}` +
      (jumlahHold ? ` · ${angka(jumlahHold)} baris Hold tidak dihitung` : "");

    // Sewa: satu baris per proyek + produk; nilai bulanan = jumlah semua order (semua lokasi) produk itu.
    const grupPrognosa = new Map();
    for (const row of rows) {
      const sewa = row.sewa || null;
      const kunci = sewa
        ? JSON.stringify(["sewa", row.proyek_id, teksKunci(sewa.item_produk)])
        : `baris:${grupPrognosa.size}`;
      let r = grupPrognosa.get(kunci);
      if (!r) {
        r = {
          row: sewa ? { ...row, bulan: Array(12).fill(null), total: 0 } : row, sewa,
          jenis: String(row.jenis_proyek || "").trim().replace(/^—$/, "") || "Tanpa Jenis",
          sub: String(row.sub_jenis_proyek || "").trim() || TANPA_SUB,
          nilai: 0, orders: new Map(),
          proyekKey: String(row.proyek_id),
          cari: [row.nama_proyek, row.nama_proyek_proyeksi, row.jenis_proyek, row.sub_jenis_proyek,
            sewa?.nomor_pr, sewa?.item_produk, sewa?.nama_cabang].filter(Boolean).join(" ").toLowerCase()
        };
        grupPrognosa.set(kunci, r);
      }
      const nilai = Number(row.total) || 0;
      r.nilai += nilai;
      if (sewa) {
        const idOrder = String(sewa.order_id);
        const order = r.orders.get(idOrder) ?? { qty: Number(sewa.quantity) || 0, nilai: 0 };
        if (!r.orders.has(idOrder)) r.cari += ` ${[sewa.no_req_klien, sewa.nomor_pr, sewa.nama_cabang].filter(Boolean).join(" ").toLowerCase()}`;
        r.orders.set(idOrder, order);
        order.nilai += nilai;
        r.row.total += nilai;
        (row.bulan || []).forEach((cell, i) => {
          if (!cell) return;
          const gabung = r.row.bulan[i] ??= { nominal: 0, termin: [] };
          gabung.nominal += Number(cell.nominal) || 0;
          gabung.termin.push(...(cell.termin || []).map(t => ({ ...t, nomor_pr: sewa.nomor_pr, no_req_klien: sewa.no_req_klien, nama_cabang: sewa.nama_cabang })));
        });
      }
    }
    state.prognosa.rows = [...grupPrognosa.values()];
    state.prognosa.ringkasan = susunRingkasan(state.prognosa.rows.flatMap(r => r.sewa
      ? [...r.orders].map(([id, o]) => ({ jenis: r.jenis, sub: r.sub, nilai: o.nilai, proyekKey: r.proyekKey, orderKey: id, qty: o.qty }))
      : [{ jenis: r.jenis, sub: r.sub, nilai: r.nilai, proyekKey: r.proyekKey, orderKey: null, qty: 0 }]
    ), await muatNilaiProyek());
    renderPrognosa();
  }

  function renderPrognosa() {
    const s = state.prognosa;
    renderRingkasan($("ringkasanPrognosa"), s.ringkasan, {
      bagian: "prognosa", filter: s.filter,
      labelNilai: `proyeksi Januari–Desember ${tahunPrognosa}`,
      kosong: `Belum ada proyeksi pendapatan tahun ${tahunPrognosa} (selain yang di-Hold).`
    });
    $("panelPrognosa").hidden = !s.rows.length;
    $("filterInfoPrognosa").textContent = labelFilter("prognosa");

    const data = s.rows.filter(row => cocokFilter(row, "prognosa"));
    renderPaginasi($("halamanPrognosa"), "prognosa", data.length);
    const awal = (s.halaman - 1) * PER_HALAMAN;
    const tampil = data.slice(awal, awal + PER_HALAMAN);
    rincianTersimpan.prognosa = tampil;
    const totalBulan = Array(12).fill(0);
    let total = 0;
    for (const r of data) {
      r.row.bulan?.forEach((cell, i) => { if (cell) totalBulan[i] += Number(cell.nominal) || 0; });
      total += r.nilai;
    }
    const sel = (nilai, kelas = "") => `<td class="amount${kelas ? ` ${kelas}` : ""}">${nilai == null ? "—" : rupiah(nilai)}</td>`;

    $("tabelPrognosa").innerHTML = data.length ? `
      <div class="pendapatan-table-wrap" role="region" aria-label="Tabel prognosa bulanan ${tahunPrognosa}" tabindex="0">
        <table class="pendapatan-table pendapatan-table-bulanan es-table-prognosa">
          <thead><tr>
            <th scope="col" rowspan="2">No</th><th scope="col" rowspan="2">Proyek</th><th scope="col" rowspan="2">Jenis Proyek</th>
            <th scope="col" rowspan="2" class="amount">Kenaikan</th>
            <th scope="col" rowspan="2" class="amount pendapatan-total">Total Proyeksi</th>
            <th scope="colgroup" colspan="13" class="pendapatan-year-head"><span class="p2-year-label">${tahunPrognosa}</span></th>
          </tr><tr class="pendapatan-month-head">
            ${BULAN.map(b => `<th scope="col" class="amount">${b}</th>`).join("")}
            <th scope="col" class="amount pendapatan-year-total">Total ${tahunPrognosa}</th>
          </tr></thead>
          <tbody>${tampil.map((r, index) => {
            const { row, sewa } = r;
            const nama = row.nama_proyek_proyeksi || row.nama_proyek || "—";
            const link = Number(row.proyek_id) > 0 ? `/detail-proyek.html?id=${encodeURIComponent(row.proyek_id)}` : null;
            const subtext = sewa
              ? `<span class="pendapatan-subtext p2-subtext-proyek">${escapeHtml(isiAtauStrip(sewa.item_produk))}</span>`
              : nama !== row.nama_proyek && row.nama_proyek ? `<span class="pendapatan-subtext">${escapeHtml(row.nama_proyek)}</span>` : "";
            return `<tr>
              <td>${awal + index + 1}</td>
              <td>${(() => {
                // Biru = data 2026 (jadwal kontrak Sewa yang tercatat); Hijau = perhitungan H+1 sistem (termin 2026 digeser +1 tahun).
                const kelas = sewa ? "es-nama-data" : "es-nama-h1";
                const ket = sewa ? `Data ${tahunBerjalan}: jadwal kontrak Sewa yang tercatat` : `Perhitungan H+1 sistem: termin ${tahunBerjalan} digeser +1 tahun`;
                return link && !sewa
                  ? `<a href="${link}" class="pendapatan-project-link ${kelas}" title="${escapeHtml(ket)}">${escapeHtml(nama)}</a>`
                  : `<span class="${kelas}" title="${escapeHtml(ket)}">${escapeHtml(nama)}</span>`;
              })()}<span class="p2-visually-hidden"> (${sewa ? `data ${tahunBerjalan}` : "perhitungan H+1 sistem"})</span>${subtext}</td>
              <td>${escapeHtml(row.jenis_proyek || "—")}${r.sub !== TANPA_SUB ? `<span class="pendapatan-subtext">${escapeHtml(r.sub)}</span>` : ""}</td>
              <td class="amount">${Number(row.persentase_kenaikan) ? `${angka(row.persentase_kenaikan)}%` : "—"}</td>
              ${sel(r.nilai, "pendapatan-total")}
              ${(row.bulan || Array(12).fill(null)).map((cell, bulan) => cell
                ? `<td class="amount"><button type="button" class="projection-month" data-rincian="prognosa" data-index="${index}" data-bulan="${bulan}"
                    aria-haspopup="dialog" aria-label="${escapeHtml(`Rincian ${nama}, ${BULAN[bulan]} ${tahunPrognosa}, ${rupiah(cell.nominal)}`)}">
                    <strong>${rupiah(cell.nominal)}</strong>${!sewa && cell.termin?.length ? `<small>${escapeHtml([...new Set(cell.termin.map(t => t.nama).filter(Boolean))].join(" · "))}</small>` : ""}</button></td>`
                : sel(null)).join("")}
              <td class="amount pendapatan-year-total">${rupiah(r.nilai)}</td>
            </tr>`;
          }).join("")}</tbody>
          <tfoot><tr class="es-foot">
            <th scope="row" colspan="4">Total (${angka(data.length)} baris)</th>
            ${sel(total, "pendapatan-total")}
            ${totalBulan.map(n => sel(n || null)).join("")}
            ${sel(total, "pendapatan-year-total")}
          </tr></tfoot>
        </table>
      </div>` : `<div class="empty-state" role="status">Tidak ada data yang cocok.</div>`;
  }

  // ====================================================
  // RINCIAN BULAN (hanya lihat)
  // ====================================================

  const tanggalFmt = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  function tampilTanggal(value) {
    const tb = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return tb ? tanggalFmt.format(new Date(Date.UTC(+tb[1], +tb[2] - 1, +tb[3]))) : "—";
  }

  // Kolom tabel rincian: { judul, kelas, isi(t) }. Kolom yang seluruhnya kosong ("—") disembunyikan.
  function isiTabelRincian(kolom, baris, total) {
    const tampil = kolom.filter(k => k.wajib || baris.some(t => k.isi(t) !== "—"));
    const iTotal = tampil.findIndex(k => k.total);
    $("esRincianHead").innerHTML = `<tr>${tampil.map(k => `<th scope="col" class="${k.kelas || ""}">${k.judul}</th>`).join("")}</tr>`;
    $("esRincianRows").innerHTML = baris.length
      ? baris.map(t => `<tr>${tampil.map(k => `<td class="${k.kelas || ""}">${k.html ? k.html(t) : escapeHtml(k.isi(t))}</td>`).join("")}</tr>`).join("")
      : `<tr><td colspan="${tampil.length}" class="es-rincian-kosong">Tidak ada rincian.</td></tr>`;
    $("esRincianFoot").innerHTML = baris.length && iTotal > 0
      ? `<tr><th scope="row" colspan="${iTotal}">Total (${angka(baris.length)} baris)</th><td class="amount">${rupiah(total)}</td>${tampil.slice(iTotal + 1).map(() => "<td></td>").join("")}</tr>`
      : "";
  }

  const urutLokasi = (a, b) => String(a.nama_cabang || "").localeCompare(String(b.nama_cabang || ""), "id") ||
    String(a.nomor_pr || "").localeCompare(String(b.nomor_pr || ""), "id") ||
    String(a.no_req_klien || "").localeCompare(String(b.no_req_klien || ""), "id", { numeric: true });

  function bukaRincian(bagian, index, bulan) {
    const dialog = $("esRincian");
    const data = rincianTersimpan[bagian][index];
    if (!data) return;
    const kolomSewa = data.sewa ? [
      { judul: "Lokasi", kelas: "es-col-lokasi", isi: t => isiAtauStrip(t.nama_cabang), wajib: true },
      { judul: "PR", kelas: "es-nowrap", isi: t => isiAtauStrip(t.nomor_pr) },
      { judul: "No Req Klien", kelas: "es-nowrap", isi: t => isiAtauStrip(t.no_req_klien) }
    ] : [];
    if (bagian === "pendapatan") {
      const cell = data.bulan[bulan];
      const baris = [...(cell?.termin || [])];
      if (data.sewa) baris.sort(urutLokasi);
      $("esRincianJudul").textContent = `Rincian ${BULAN[bulan]} ${tahunBerjalan}`;
      $("esRincianKonteks").textContent = data.sewa
        ? `${data.item.nama_proyek || "—"} · ${isiAtauStrip(data.item.item_produk)}`
        : data.item.nama_proyek || "—";
      $("esRincianTotal").textContent = rupiah(cell?.nilai);
      isiTabelRincian([
        ...kolomSewa,
        { judul: "Termin", kelas: "es-nowrap", isi: t => isiAtauStrip(deskripsi(t)), wajib: true },
        { judul: "Nilai", kelas: "amount", isi: t => rupiah(nilaiPendapatan(t)), wajib: true, total: true },
        { judul: "Status", kelas: "es-nowrap", isi: t => statusPembayaran(t), wajib: true,
          html: t => `<span class="es-status ${kelasStatus(statusPembayaran(t))}">${escapeHtml(statusPembayaran(t))}</span>` },
        { judul: "Tgl Tagihan", kelas: "es-nowrap", isi: t => tampilTanggal(t.tanggal_tagihan || t.tanggal_jatuh_tempo) },
        { judul: "Tgl Dibayar", kelas: "es-nowrap", isi: t => tampilTanggal(t.tanggal_bayar) },
        { judul: "Syarat Pembayaran", kelas: "es-pre es-col-syarat", isi: t => isiAtauStrip(t.syarat_pembayaran) }
      ], baris, cell?.nilai);
    } else {
      const cell = data.row.bulan?.[bulan];
      const baris = [...(cell?.termin || [])];
      if (data.sewa) baris.sort(urutLokasi);
      $("esRincianJudul").textContent = `Rincian Prognosa ${BULAN[bulan]} ${tahunPrognosa}`;
      $("esRincianKonteks").textContent = (data.row.nama_proyek_proyeksi || data.row.nama_proyek || "—") +
        (data.sewa ? ` · ${isiAtauStrip(data.sewa.item_produk)}` : "");
      $("esRincianTotal").textContent = rupiah(cell?.nominal);
      isiTabelRincian([
        ...kolomSewa,
        { judul: "Termin", kelas: "es-nowrap", isi: t => isiAtauStrip(t.nama), wajib: true },
        { judul: "Tanggal", kelas: "es-nowrap", isi: t => tampilTanggal(t.tanggal), wajib: true },
        { judul: "Nominal Proyeksi", kelas: "amount", isi: t => rupiah(t.nominal), wajib: true, total: true },
        { judul: "Nominal Awal", kelas: "amount", isi: t => rupiah(t.nominal_awal), wajib: true }
      ], baris, cell?.nominal);
    }
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
    dialog.querySelector(".projection-scroll").scrollTop = 0;
  }

  // ====================================================
  // EVENT
  // ====================================================

  const render = { pendapatan: renderPendapatan, prognosa: renderPrognosa };

  document.addEventListener("click", event => {
    const pilih = event.target.closest("[data-bagian][data-jenis]");
    if (pilih) {
      const s = state[pilih.dataset.bagian];
      const jenis = pilih.dataset.jenis;
      const sub = pilih.dataset.sub;
      // Klik ulang filter yang sama = kembali ke semua.
      s.filter = s.filter.jenis === jenis && s.filter.sub === sub ? { jenis: "", sub: "" } : { jenis, sub };
      s.halaman = 1;
      render[pilih.dataset.bagian]();
      document.querySelector(`[data-bagian="${pilih.dataset.bagian}"][data-jenis="${CSS.escape(s.filter.jenis)}"][data-sub="${CSS.escape(s.filter.sub)}"]`)?.focus({ preventScroll: true });
      return;
    }
    const halaman = event.target.closest("button[data-halaman]");
    if (halaman) {
      state[halaman.dataset.bagian].halaman = Number(halaman.dataset.halaman);
      render[halaman.dataset.bagian]();
      return;
    }
    const rincian = event.target.closest("[data-rincian]");
    if (rincian) bukaRincian(rincian.dataset.rincian, Number(rincian.dataset.index), Number(rincian.dataset.bulan));
  });

  let jedaCari;
  for (const [id, bagian] of [["cariPendapatan", "pendapatan"], ["cariPrognosa", "prognosa"]]) {
    $(id).addEventListener("input", event => {
      clearTimeout(jedaCari);
      jedaCari = setTimeout(() => {
        state[bagian].cari = event.target.value.trim().toLowerCase();
        state[bagian].halaman = 1;
        render[bagian]();
      }, 200);
    });
  }

  // ====================================================
  // MULAI
  // ====================================================

  $("judulPendapatan").textContent = `Tahun ${tahunBerjalan}`;
  $("judulPrognosa").textContent = `Tahun ${tahunPrognosa}`;
  $("periodePendapatan").textContent = `Januari – Desember ${tahunBerjalan}`;
  $("periodePrognosa").textContent = `Januari – Desember ${tahunPrognosa}`;
  $("esLinkPendapatan").textContent = `Pendapatan ${tahunBerjalan}`;
  $("esLinkPrognosa").textContent = `Prognosa ${tahunPrognosa}`;
  $("legendaData").textContent = `Data ${tahunBerjalan}`;
  $("bukaPendapatan2").href = `/pendapatan2.html?bulan_awal=1&tahun_awal=${tahunBerjalan}&bulan_akhir=12&tahun_akhir=${tahunBerjalan}`;
  $("bukaPrognosa").href = `/proyeksi-pendapatan.html?tahun=${tahunPrognosa}`;

  muatNilaiProyek();
  muatPendapatan().catch(error => {
    console.error("ERROR EKSEKUTIF SUMMARY PENDAPATAN:", error);
    $("ringkasanPendapatan").innerHTML = `<div class="empty-state error-state" role="alert">Gagal memuat data pendapatan: ${escapeHtml(error.message)}</div>`;
  });
  muatPrognosa().catch(error => {
    console.error("ERROR EKSEKUTIF SUMMARY PROGNOSA:", error);
    $("ringkasanPrognosa").innerHTML = `<div class="empty-state error-state" role="alert">Gagal memuat data prognosa: ${escapeHtml(error.message)}</div>`;
  });
})();
