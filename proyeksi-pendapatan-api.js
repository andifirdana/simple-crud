"use strict";

const { runExcel } = require("./timeline-excel");

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];
const tahunJakarta = new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Asia/Jakarta" });

const gagalPenyesuaian = () => Object.assign(new Error("Penyesuaian proyeksi tidak valid."), { status: 400 });

/**
 * Baca daftar perubahan pengaturan. Setiap baris wajib punya proyek_id dan boleh
 * berisi sebagian field: nama_proyek_proyeksi, persentase_kenaikan, hold.
 * Field yang tidak dikirim tidak diubah (agar tidak menimpa perubahan orang lain).
 */
function bacaPerubahan(rows) {
  if (!Array.isArray(rows) || rows.length === 0) throw gagalPenyesuaian();
  const hasil = new Map();
  for (const row of rows) {
    const id = String(row?.proyek_id ?? "");
    if (!/^[1-9]\d{0,15}$/.test(id) || !Number.isSafeInteger(Number(id)) || hasil.has(id)) throw gagalPenyesuaian();
    const ubah = {};
    if ("nama_proyek_proyeksi" in row) {
      const nama = row.nama_proyek_proyeksi;
      if (typeof nama !== "string" || nama.length > 255 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(nama)) throw gagalPenyesuaian();
      ubah.nama_proyek_proyeksi = nama.trim();
    }
    if ("persentase_kenaikan" in row) {
      const persen = row.persentase_kenaikan;
      if (!Number.isFinite(persen) || persen < 0 || persen > 1e6) throw gagalPenyesuaian();
      ubah.persentase_kenaikan = persen;
    }
    if ("hold" in row) {
      if (typeof row.hold !== "boolean") throw gagalPenyesuaian();
      ubah.hold = row.hold;
    }
    if (!Object.keys(ubah).length) throw gagalPenyesuaian();
    hasil.set(id, ubah);
  }
  return hasil;
}

function pastikanNominal(nilai) {
  if (!Number.isFinite(nilai)) {
    throw Object.assign(new Error("Nominal proyeksi terlalu besar. Kurangi persentase kenaikan."), { status: 400 });
  }
  return nilai;
}

function buatLaporan(termin, filter, penyesuaian) {
  const tahunKini = Number(tahunJakarta.format());
  const jadwal = [];
  const tahunData = new Set();
  const jenisTersedia = new Map();
  for (const item of termin) {
    const tanggal = /^(\d{4})-(0[1-9]|1[0-2])-\d{2}$/.exec(item.tanggal_proyeksi);
    if (!tanggal) continue;
    const tahun = Number(tanggal[1]);
    const jenisProyek = String(item.jenis_proyek ?? "").trim();
    const jenisKey = jenisProyek.toLocaleLowerCase("id-ID");
    const subJenis = String(item.sub_jenis_proyek ?? "").trim();
    const subJenisKey = subJenis.toLocaleLowerCase("id-ID");
    tahunData.add(tahun);
    if (jenisProyek && !jenisTersedia.has(jenisKey)) jenisTersedia.set(jenisKey, jenisProyek);
    jadwal.push({ item, tahun, bulan: Number(tanggal[2]) - 1, jenisProyek, jenisKey, subJenis, subJenisKey });
  }

  const tahunDefault = tahunKini + 1;
  const tahun = filter.tahun || tahunDefault;
  const tahunTersedia = [...new Set([tahunKini, tahunDefault, tahun, ...tahunData])].sort((a, b) => b - a);

  // Pilihan sub jenis mengikuti tahun dan Jenis Proyek yang dipilih.
  const subJenisTersedia = new Map();
  for (const jadwalItem of jadwal) {
    if (jadwalItem.tahun !== tahun || !jadwalItem.subJenis) continue;
    if (filter.jenisProyek && jadwalItem.jenisKey !== filter.jenisProyek) continue;
    if (!subJenisTersedia.has(jadwalItem.subJenisKey)) subJenisTersedia.set(jadwalItem.subJenisKey, jadwalItem.subJenis);
  }

  const perProyek = new Map();
  let bulanAwal = 12;
  let bulanAkhir = -1;
  for (const { item, tahun: tahunJadwal, bulan, jenisProyek, jenisKey, subJenis, subJenisKey } of jadwal) {
    if (tahunJadwal !== tahun) continue;
    if (filter.jenisProyek && jenisKey !== filter.jenisProyek) continue;
    if (filter.subJenisProyek && subJenisKey !== filter.subJenisProyek) continue;
    const nama = item.nama_proyek || "—";
    const pengaturan = penyesuaian.get(`${tahun}:${item.proyek_id}`);
    const namaProyeksi = pengaturan?.nama_proyek_proyeksi || nama;
    const sewa = item.sewa_order_id ? {
      order_id: String(item.sewa_order_id),
      nomor_pr: item.nomor_pr || "",
      no_req_klien: item.no_req_klien || "",
      item_produk: item.item_produk || "",
      nama_cabang: item.nama_cabang || "",
      quantity: item.quantity === null || item.quantity === undefined ? null : Number(item.quantity)
    } : null;
    const kataKunci = [nama, namaProyeksi, ...(sewa ? [sewa.nomor_pr, sewa.no_req_klien, sewa.item_produk, sewa.nama_cabang] : [])];
    if (!kataKunci.some(teks => String(teks).toLocaleLowerCase("id-ID").includes(filter.search))) continue;
    // Sewa: satu baris per order. Pengaturan (nama, %, hold) tetap per proyek.
    const kunciBaris = sewa ? `sewa:${sewa.order_id}` : `proyek:${item.proyek_id}`;
    if (!perProyek.has(kunciBaris)) {
      perProyek.set(kunciBaris, {
        kunci: kunciBaris,
        sewa,
        proyek_id: item.proyek_id,
        nama_proyek: nama,
        nama_proyek_proyeksi: namaProyeksi,
        persentase_kenaikan: pengaturan?.persentase_kenaikan ?? 0,
        hold: pengaturan?.hold ?? false,
        diubah_oleh: pengaturan?.diubah_oleh ?? null,
        diubah_pada: pengaturan?.diubah_pada ?? null,
        jenis_proyek: jenisProyek || "—",
        sub_jenis_proyek: subJenis,
        bulan: Array(12).fill(null)
      });
    }

    const proyek = perProyek.get(kunciBaris);
    const sel = proyek.bulan[bulan] ??= { nominal: 0, nominal_awal: 0, termin: [] };
    const nilai = Number(item.nilai_termin);
    const nominalAwal = Number.isFinite(nilai) ? nilai : 0;
    const nominal = pastikanNominal(nominalAwal * (1 + proyek.persentase_kenaikan / 100));
    sel.nominal = pastikanNominal(sel.nominal + nominal);
    sel.nominal_awal += nominalAwal;
    sel.termin.push({ tanggal: item.tanggal_proyeksi, nama: item.nama_termin || "", nominal_awal: nominalAwal, nominal });
    if (!proyek.hold) {
      bulanAwal = Math.min(bulanAwal, bulan);
      bulanAkhir = Math.max(bulanAkhir, bulan);
    }
  }

  const proyekTersusun = [...perProyek.values()].sort((a, b) =>
    a.nama_proyek.localeCompare(b.nama_proyek, "id-ID") ||
    String(a.sewa?.no_req_klien ?? "").localeCompare(String(b.sewa?.no_req_klien ?? ""), "id-ID", { numeric: true }) ||
    Number(a.sewa?.order_id ?? 0) - Number(b.sewa?.order_id ?? 0));
  const rows = [];
  const holdRows = [];
  for (const proyek of proyekTersusun) {
    proyek.total_awal = proyek.bulan.reduce((total, bulan) => total + (bulan?.nominal_awal ?? 0), 0);
    proyek.total = pastikanNominal(proyek.bulan.reduce((total, bulan) => total + (bulan?.nominal ?? 0), 0));
    for (const bulan of proyek.bulan) {
      bulan?.termin.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    }
    (proyek.hold ? holdRows : rows).push(proyek);
  }

  let periode = String(tahun);
  if (bulanAkhir >= 0) {
    const rentang = bulanAwal === bulanAkhir ? BULAN[bulanAwal] : `${BULAN[bulanAwal]}–${BULAN[bulanAkhir]}`;
    periode = `${rentang} ${tahun}`;
  }

  return {
    tahun,
    tahun_tersedia: tahunTersedia,
    jenis_proyek_tersedia: [...jenisTersedia.values()].sort((a, b) => a.localeCompare(b, "id-ID")),
    sub_jenis_proyek_tersedia: [...subJenisTersedia.values()].sort((a, b) => a.localeCompare(b, "id-ID")),
    rows,
    hold_rows: holdRows,
    ringkasan: {
      total: pastikanNominal(rows.reduce((total, proyek) => total + proyek.total, 0)),
      // Order Sewa tampil per baris, tetapi proyek dihitung sekali.
      jumlah_proyek: new Set(rows.map(proyek => String(proyek.proyek_id))).size,
      periode
    }
  };
}

// ======================================================
// PENGATURAN PROYEKSI (nama proyeksi, % kenaikan, hold)
// Satu pengaturan bersama per proyek per tahun. Perubahan terakhir dari
// siapa pun yang berlaku; pengubah terakhir dan waktunya dicatat.
// Tabel dibuat otomatis saat pertama kali dipakai dan diisi dari tabel
// penyesuaian bersama, atau dari pengaturan per pengguna versi terbaru.
// ======================================================

const MAKS_PERUBAHAN = 5000;
let tabelSiap = null;

function siapkanTabel(pool) {
  tabelSiap ??= (async () => {
    const db = await pool.connect();
    try {
      await db.query("BEGIN");
      await db.query("SELECT pg_advisory_xact_lock(hashtext('proyeksi_pendapatan'))");
      const ada = await db.query("SELECT to_regclass('public.proyeksi_pendapatan') IS NOT NULL AS ada");
      if (!ada.rows[0].ada) {
        await db.query(`
          CREATE TABLE public.proyeksi_pendapatan (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            tahun integer NOT NULL CHECK (tahun BETWEEN 1000 AND 9999),
            proyek_id bigint NOT NULL,
            nama_proyek_proyeksi text NOT NULL DEFAULT '',
            persentase_kenaikan double precision NOT NULL DEFAULT 0 CHECK (persentase_kenaikan >= 0),
            hold boolean NOT NULL DEFAULT false,
            diubah_oleh_id bigint,
            diubah_oleh_nama text,
            created_at timestamptz NOT NULL DEFAULT NOW(),
            updated_at timestamptz NOT NULL DEFAULT NOW(),
            UNIQUE (tahun, proyek_id)
          )
        `);
        const lama = await db.query(`
          SELECT to_regclass('public.proyeksi_pendapatan_penyesuaian') IS NOT NULL AS bersama,
                 to_regclass('public.proyeksi_pendapatan_pengaturan') IS NOT NULL AS per_pengguna
        `);
        if (lama.rows[0].bersama) {
          await db.query(`
            INSERT INTO public.proyeksi_pendapatan
              (tahun, proyek_id, nama_proyek_proyeksi, persentase_kenaikan, hold,
               diubah_oleh_id, diubah_oleh_nama, created_at, updated_at)
            SELECT tahun, proyek_id, nama_proyek_proyeksi, persentase_kenaikan, hold,
                   diubah_oleh_id, diubah_oleh_nama, created_at, updated_at
              FROM public.proyeksi_pendapatan_penyesuaian
          `);
        } else if (lama.rows[0].per_pengguna) {
          await db.query(`
            INSERT INTO public.proyeksi_pendapatan
              (tahun, proyek_id, nama_proyek_proyeksi, persentase_kenaikan, hold, diubah_oleh_id, created_at, updated_at)
            SELECT DISTINCT ON (tahun, proyek_id)
                   tahun, proyek_id, nama_proyek_proyeksi, persentase_kenaikan, hold, pengguna_id, created_at, updated_at
              FROM public.proyeksi_pendapatan_pengaturan
             ORDER BY tahun, proyek_id, updated_at DESC, id DESC
          `);
        }
      }
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      db.release();
    }
  })().catch(error => {
    tabelSiap = null;
    throw error;
  });
  return tabelSiap;
}

function bacaTahun(nilai) {
  const teks = typeof nilai === "number" ? String(nilai) : nilai;
  if (typeof teks !== "string" || !/^[1-9]\d{3}$/.test(teks)) {
    throw Object.assign(new Error("Pilih tahun yang valid."), { status: 400 });
  }
  return Number(teks);
}

function barisPengaturan(row) {
  return {
    proyek_id: String(row.proyek_id),
    nama_proyek_proyeksi: row.nama_proyek_proyeksi,
    persentase_kenaikan: Number(row.persentase_kenaikan),
    hold: row.hold === true,
    diubah_oleh: row.diubah_oleh_nama || null,
    diubah_pada: row.updated_at ? new Date(row.updated_at).toISOString() : null
  };
}

/** Semua pengaturan, dikunci "tahun:proyek_id". */
async function petaPengaturan(pool) {
  await siapkanTabel(pool);
  const { rows } = await pool.query(
    `SELECT tahun, proyek_id, nama_proyek_proyeksi, persentase_kenaikan, hold, diubah_oleh_nama, updated_at
       FROM public.proyeksi_pendapatan`
  );
  return new Map(rows.map(row => [`${row.tahun}:${row.proyek_id}`, barisPengaturan(row)]));
}

async function daftarPengaturan(db, tahun, proyekIds = null) {
  const { rows } = await db.query(
    `SELECT proyek_id, nama_proyek_proyeksi, persentase_kenaikan, hold, diubah_oleh_nama, updated_at
       FROM public.proyeksi_pendapatan
      WHERE tahun = $1 AND ($2::bigint[] IS NULL OR proyek_id = ANY($2::bigint[]))
      ORDER BY proyek_id`,
    [tahun, proyekIds]
  );
  return rows.map(barisPengaturan);
}

async function simpanPerubahan(pool, user, tahun, perubahan) {
  await siapkanTabel(pool);
  const penggunaId = Number.isSafeInteger(Number(user?.id)) ? Number(user.id) : null;
  const namaPengguna = String(user?.nama || user?.email || "").trim().slice(0, 255) || null;
  const ids = [...perubahan.keys()];
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    for (const [id, ubah] of perubahan) {
      const nama = ubah.nama_proyek_proyeksi ?? null;
      const persen = ubah.persentase_kenaikan ?? null;
      const hold = ubah.hold ?? null;
      // Hanya field yang dikirim yang diperbarui; field lain tetap versi terakhir di database.
      await db.query(
        `INSERT INTO public.proyeksi_pendapatan AS t
           (tahun, proyek_id, nama_proyek_proyeksi, persentase_kenaikan, hold, diubah_oleh_id, diubah_oleh_nama)
         VALUES ($1, $2, COALESCE($3::text, ''), COALESCE($4::double precision, 0), COALESCE($5::boolean, false), $6, $7)
         ON CONFLICT (tahun, proyek_id) DO UPDATE SET
           nama_proyek_proyeksi = COALESCE($3::text, t.nama_proyek_proyeksi),
           persentase_kenaikan = COALESCE($4::double precision, t.persentase_kenaikan),
           hold = COALESCE($5::boolean, t.hold),
           diubah_oleh_id = $6,
           diubah_oleh_nama = $7,
           updated_at = NOW()`,
        [tahun, id, nama, persen, hold, penggunaId, namaPengguna]
      );
    }
    const hasil = await daftarPengaturan(db, tahun, ids);
    await db.query("COMMIT");
    return hasil;
  } catch (error) {
    await db.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    db.release();
  }
}

// ======================================================
// SEWA
// Satu baris jadwal untuk setiap bulan masa sewa order:
// - mulai bulan tanggal DO, sebanyak durasi sewa produk (bulan);
//   jika durasi kosong, dihitung dari tanggal DO s.d. end date order;
// - nominal per bulan = harga per bulan order (quantity × harga per item);
// - order tanpa tanggal DO belum dihitung.
// Termin klien milik proyek yang punya data Proyek Sewa tidak dihitung lagi
// agar nilai sewa tidak tercatat dua kali.
// ======================================================

const SQL_SEWA = `
  WITH akses AS (
    SELECT $1::boolean AS admin, $2::bigint AS pic_id
  ),
  order_sewa AS (
    SELECT
      p.id AS proyek_id,
      p.nama_proyek,
      ps.nomor_pr,
      o.id AS sewa_order_id,
      o.no_req_klien,
      o.quantity,
      o.tanggal_do::date AS tanggal_do,
      mp.item_produk,
      mc.nama_cabang,
      COALESCE(
        CASE
          WHEN BTRIM(produk.sub_jenis_proyek) ~ '^[0-9]+$' THEN NULLIF(BTRIM(sub_order.name), '')
          ELSE NULLIF(BTRIM(produk.sub_jenis_proyek), '')
        END,
        NULLIF(BTRIM(sub_master.name), ''),
        NULLIF(BTRIM(p.sub_jenis_proyek), '')
      ) AS sub_jenis_proyek,
      COALESCE(NULLIF(o.harga_per_bulan, 0), o.quantity * produk.harga_per_item, 0)::numeric AS harga_bulanan,
      COALESCE(
        NULLIF(produk.durasi_bulan, 0),
        CASE WHEN o.end_date IS NOT NULL AND o.end_date::date >= o.tanggal_do::date THEN
          ((EXTRACT(YEAR FROM o.end_date::date) - EXTRACT(YEAR FROM o.tanggal_do::date)) * 12
            + EXTRACT(MONTH FROM o.end_date::date) - EXTRACT(MONTH FROM o.tanggal_do::date)
            + CASE WHEN EXTRACT(DAY FROM o.end_date::date) >= EXTRACT(DAY FROM o.tanggal_do::date) THEN 1 ELSE 0 END
          )::integer
        END
      ) AS durasi
    FROM public.proyek_sewa_order o
    JOIN public.proyek_sewa_produk produk ON produk.id = o.proyek_sewa_produk_id
    JOIN public.proyek_sewa ps ON ps.id = produk.proyek_sewa_id
    JOIN public.proyek p ON p.id = ps.proyek_id
    LEFT JOIN public.master_produk_sewa mp ON mp.id = produk.produk_id
    LEFT JOIN public.master_cabang mc ON mc.id = o.cabang_id
    LEFT JOIN public.jenis_proyek sub_order ON sub_order.id::text = BTRIM(produk.sub_jenis_proyek)
    LEFT JOIN public.jenis_proyek sub_master ON sub_master.id = mp.sub_jenis_proyek_id
    CROSS JOIN akses
    WHERE o.tanggal_do IS NOT NULL
      AND (akses.admin OR EXISTS (
        SELECT 1 FROM public.proyek_pic pp WHERE pp.proyek_id = p.id AND pp.pic_id = akses.pic_id
      ))
  )
  SELECT
    order_sewa.proyek_id,
    order_sewa.nama_proyek,
    'Sewa'::text AS jenis_proyek,
    order_sewa.sub_jenis_proyek,
    order_sewa.nomor_pr,
    order_sewa.sewa_order_id,
    order_sewa.no_req_klien,
    order_sewa.quantity,
    order_sewa.item_produk,
    order_sewa.nama_cabang,
    order_sewa.harga_bulanan AS nilai_termin,
    'Sewa ke-' || (bulan.ke + 1) || '/' || order_sewa.durasi AS nama_termin,
    TO_CHAR((order_sewa.tanggal_do + make_interval(months => bulan.ke))::date, 'YYYY-MM-DD') AS tanggal_proyeksi
  FROM order_sewa
  CROSS JOIN LATERAL generate_series(0, LEAST(order_sewa.durasi, 600) - 1) AS bulan(ke)
  WHERE order_sewa.durasi > 0
`;

function keteranganSewa(sewa) {
  const isi = nilai => String(nilai ?? "").trim() || "—";
  return `No Req Klien: ${isi(sewa.no_req_klien)} · ${isi(sewa.item_produk)} · ${isi(sewa.nama_cabang)} · Qty ${isi(sewa.quantity)}`;
}

function isAdminProyeksi(user) {
  // Sama dengan aturan ambilDataPrognosa di server.js.
  return String(user?.role || "").toLowerCase() === "admin";
}

async function ambilDataProyeksi(pool, ambilDataPrognosa, user) {
  const [termin, sewa, proyekSewa] = await Promise.all([
    ambilDataPrognosa(user),
    pool.query(SQL_SEWA, [isAdminProyeksi(user), Number(user?.id) || 0]),
    pool.query("SELECT DISTINCT proyek_id FROM public.proyek_sewa WHERE proyek_id IS NOT NULL")
  ]);
  const punyaSewa = new Set(proyekSewa.rows.map(row => String(row.proyek_id)));
  return [
    ...termin.filter(item => !punyaSewa.has(String(item.proyek_id))),
    ...sewa.rows
  ];
}

module.exports = function daftarProyeksiPendapatan(app, wajibLogin, ambilDataPrognosa, pool) {
  const ambilData = user => ambilDataProyeksi(pool, ambilDataPrognosa, user);

  function ruteLaporan(kirim) {
    return async (req, res) => {
      const { tahun, search, jenis_proyek: jenisProyek, sub_jenis_proyek: subJenisProyek } = req.query;
      res.setHeader("Cache-Control", "no-store");
      if (tahun !== undefined && !/^[1-9]\d{3}$/.test(typeof tahun === "string" ? tahun : "")) {
        return res.status(400).json({ error: "Pilih tahun yang valid." });
      }

      try {
        // Pengaturan selalu dibaca dari database (versi terakhir), bukan dari browser.
        const [termin, penyesuaian] = await Promise.all([ambilData(req.session.user), petaPengaturan(pool)]);
        const laporan = buatLaporan(termin, {
          tahun: Number(tahun),
          search: typeof search === "string" ? search.trim().toLocaleLowerCase("id-ID") : "",
          jenisProyek: typeof jenisProyek === "string" ? jenisProyek.trim().toLocaleLowerCase("id-ID") : "",
          subJenisProyek: typeof subJenisProyek === "string" ? subJenisProyek.trim().toLocaleLowerCase("id-ID") : ""
        }, penyesuaian);
        return await kirim(res, laporan, req.session.user);
      } catch (error) {
        if (!error.status) console.error("ERROR PROYEKSI PENDAPATAN:", error);
        return res.status(error.status || 500).json({
          error: error.status ? error.message : "Gagal memproses proyeksi pendapatan. Silakan coba kembali."
        });
      }
    };
  }

  const tampilkan = ruteLaporan((res, laporan, user) => res.json({ ...laporan, pengguna_id: String(user.id) }));
  const ekspor = ruteLaporan(async (res, { tahun, rows, ringkasan }) => {
    const barisExcel = rows.map(row => row.sewa ? { ...row, nama_proyek: `${row.nama_proyek} — ${keteranganSewa(row.sewa)}` } : row);
    const file = await runExcel("export-proyeksi-pendapatan", { rows: barisExcel, ringkasan, bulan: BULAN });
    res.attachment(`proyeksi-pendapatan-${tahun}.xlsx`);
    return res.send(file);
  });
  const kirimGalat = (res, error, label) => {
    if (!error.status) console.error(`ERROR ${label} PENGATURAN PROYEKSI:`, error);
    return res.status(error.status || 500).json({
      error: error.status ? error.message : "Pengaturan proyeksi gagal diproses. Silakan coba kembali."
    });
  };

  app.get("/api/proyeksi-pendapatan/pengaturan", wajibLogin, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const tahun = bacaTahun(req.query.tahun);
      await siapkanTabel(pool);
      const termin = await ambilData(req.session.user);
      const boleh = new Set(termin.map(item => String(item.proyek_id)));
      const penyesuaian = (await daftarPengaturan(pool, tahun)).filter(item => boleh.has(item.proyek_id));
      return res.json({ tahun, pengguna_id: String(req.session.user.id), penyesuaian });
    } catch (error) {
      return kirimGalat(res, error, "MEMUAT");
    }
  });

  // Simpan perubahan (hanya proyek & field yang dikirim). Proyek harus termasuk
  // proyek yang dapat dilihat pengguna di Proyeksi Pendapatan.
  app.put("/api/proyeksi-pendapatan/pengaturan", wajibLogin, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const tahun = bacaTahun(req.body?.tahun);
      if (Array.isArray(req.body?.penyesuaian) && req.body.penyesuaian.length > MAKS_PERUBAHAN) {
        throw Object.assign(new Error("Penyesuaian proyeksi terlalu banyak."), { status: 400 });
      }
      const perubahan = bacaPerubahan(req.body?.penyesuaian);
      const termin = await ambilData(req.session.user);
      const boleh = new Set(termin.map(item => String(item.proyek_id)));
      if ([...perubahan.keys()].some(id => !boleh.has(id))) {
        throw Object.assign(new Error("Anda tidak memiliki akses ke salah satu proyek."), { status: 403 });
      }
      const penyesuaian = await simpanPerubahan(pool, req.session.user, tahun, perubahan);
      return res.json({ tahun, penyesuaian });
    } catch (error) {
      return kirimGalat(res, error, "MENYIMPAN");
    }
  });

  app.get("/api/proyeksi-pendapatan", wajibLogin, tampilkan);
  app.post("/api/proyeksi-pendapatan", wajibLogin, tampilkan);
  app.get("/api/proyeksi-pendapatan/export", wajibLogin, ekspor);
  app.post("/api/proyeksi-pendapatan/export", wajibLogin, ekspor);
};

module.exports.buatLaporan = buatLaporan;
module.exports.bacaPerubahan = bacaPerubahan;
