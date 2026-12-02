"use strict";

// =====================================================
// REQUEST INVOICE
// Daftar termin pembayaran klien dari semua proyek, lengkap dengan
// syarat dokumen (file dari Dokumen Klien) dan dokumen invoice per termin.
// Akses API mengikuti hak akses halaman /invoice.html di Master Menu.
// =====================================================

const crypto = require("crypto");
const path = require("path");
const { simpanActivityLog } = require("./activity-log");
const { statusTerminKlien } = require("./termin-klien-status");

const HALAMAN = "/invoice.html";
const { userAdalahFinance } = require("./akses-finance");
// Status termin klien otomatis (termin-klien-status.js) + "Belum Dibayar" untuk data lama.
const STATUS = ["Belum Ditagih", "Req INV", "Proses", "Dibayar", "Belum Dibayar"];
const LIMIT_MAKS = 100;
const KODE_INVOICE = "INV";
const MAKS_NOMOR_DOKUMEN = 100;
// Dokumen kontrak yang nomornya ditampilkan (dari Dokumen Klien, dicocokkan lewat kode).
const KODE_KONTRAK = ["SPK", "KPBJ", "PKS", "RFQ", "TOR"];

function gagal(pesan, status = 400) {
  const error = new Error(pesan);
  error.status = status;
  return error;
}

function idPositif(value, label) {
  if (!/^[1-9]\d{0,15}$/.test(String(value ?? ""))) throw gagal(`${label} tidak valid.`);
  const id = Number(value);
  if (!Number.isSafeInteger(id)) throw gagal(`${label} tidak valid.`);
  return id;
}

function angkaHalaman(value, cadangan, maks) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? Math.min(n, maks) : cadangan;
}

let tabelSiap = null;

function siapkanTabel(pool) {
  tabelSiap ??= pool.query(`
    CREATE TABLE IF NOT EXISTS public.proyek_klien_termin_invoice (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      termin_id bigint NOT NULL UNIQUE
        REFERENCES public.proyek_klien_termin(id) ON DELETE CASCADE,
      nama_file_asli text NOT NULL,
      path_file text NOT NULL,
      tipe_file text,
      ukuran_file bigint,
      diunggah_oleh_id bigint,
      diunggah_oleh_nama text,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW()
    );
    ALTER TABLE public.proyek_klien_termin_invoice
      ADD COLUMN IF NOT EXISTS nama_dokumen text,
      ADD COLUMN IF NOT EXISTS nomor_dokumen text,
      -- Salinan invoice di Dokumen Klien; NULL bila record itu dihapus dari Detail Proyek.
      ADD COLUMN IF NOT EXISTS proyek_klien_dokumen_id bigint
        REFERENCES public.proyek_klien_dokumen(id) ON DELETE SET NULL;
  `).catch(error => {
    tabelSiap = null;
    throw error;
  });
  return tabelSiap;
}

// Tabel syarat dokumen dibuat oleh syarat-dokumen-api.js; bila belum ada,
// kolom Syarat Dokumen cukup kosong.
async function tabelAda(db, nama) {
  const { rows } = await db.query("SELECT to_regclass($1) IS NOT NULL AS ada", [nama]);
  return rows[0].ada;
}

const kodeDokumenSesuai = `(
  LOWER(BTRIM(d.nama_dokumen)) = LOWER(BTRIM(md.kode))
  OR LOWER(BTRIM(d.nama_dokumen)) LIKE LOWER(BTRIM(md.kode)) || ' - %'
)`;

async function saringFileSyarat(db) {
  if (!await tabelAda(db, "public.proyek_klien_termin_syarat_file")) return "";
  return `AND (
    NOT EXISTS (SELECT 1 FROM public.proyek_klien_termin_syarat_file f
                WHERE f.termin_id = ts.termin_id AND f.master_dokumen_id = ts.master_dokumen_id)
    OR EXISTS (SELECT 1 FROM public.proyek_klien_termin_syarat_file f
               WHERE f.termin_id = ts.termin_id AND f.master_dokumen_id = ts.master_dokumen_id
                 AND f.proyek_klien_dokumen_id = d.id)
  )`;
}

// Nama dokumen invoice selalu "INV - <deskripsi di Master Dokumen>".
async function masterInvoice(db) {
  const { rows } = await db.query(
    `SELECT kode, deskripsi FROM public.master_dokumen
     WHERE LOWER(BTRIM(kode)) = LOWER($1) ORDER BY id LIMIT 1`,
    [KODE_INVOICE]
  );
  const kode = String(rows[0]?.kode || KODE_INVOICE).trim();
  const deskripsi = String(rows[0]?.deskripsi || "Invoice").trim();
  return { kode, label: deskripsi ? `${kode} - ${deskripsi}` : kode };
}

async function namaDokumenInvoice(db) {
  return (await masterInvoice(db)).label;
}

function bacaNomorDokumen(value) {
  const nomor = typeof value === "string" ? value.trim() : "";
  if (!nomor) throw gagal("Nomor Dokumen wajib diisi.");
  if (nomor.length > MAKS_NOMOR_DOKUMEN || nomor.includes("\0")) {
    throw gagal(`Nomor Dokumen maksimal ${MAKS_NOMOR_DOKUMEN} karakter.`);
  }
  return nomor;
}

// null / "" = dikosongkan; selain itu harus YYYY-MM-DD yang valid.
function bacaTanggal(value, label) {
  if (value === null || value === undefined || value === "") return null;
  const teks = typeof value === "string" ? value : "";
  const valid = /^[1-9]\d{3}-\d{2}-\d{2}$/.test(teks) && !Number.isNaN(Date.parse(teks)) &&
    new Date(teks).toISOString().slice(0, 10) === teks;
  if (!valid) throw gagal(`${label} tidak valid.`);
  return teks;
}

function dataInvoice(row) {
  return {
    id: row.id,
    nama_dokumen: row.nama_dokumen,
    nomor_dokumen: row.nomor_dokumen,
    nama_file_asli: row.nama_file_asli,
    ukuran_file: row.ukuran_file,
    diunggah_oleh: row.diunggah_oleh_nama,
    diunggah_pada: row.updated_at
  };
}

module.exports = function invoiceApi(app, pool, deps) {
  const {
    wajibLogin,
    getActivityUser,
    cekAksesHalaman,
    upload,          // middleware multer (memory storage, batas ukuran & tipe file)
    uploadFile,
    getFileLink,
    hapusFileS3
  } = deps;

  // Hanya user yang boleh membuka halaman Request Invoice.
  async function wajibAksesInvoice(req, res, next) {
    try {
      const hasil = await cekAksesHalaman(pool, req.session?.user, HALAMAN);
      if (!hasil.boleh) return res.status(403).json({ error: "Anda tidak memiliki akses ke Request Invoice." });
      return next();
    } catch (error) {
      console.error("ERROR CEK AKSES INVOICE:", error);
      return res.status(500).json({ error: "Gagal memeriksa hak akses." });
    }
  }

  const jaga = [wajibLogin, wajibAksesInvoice];

  // ---------------- Daftar termin ----------------
  app.get("/api/invoice", ...jaga, async (req, res) => {
    try {
      await siapkanTabel(pool);

      const cari = String(req.query.cari ?? "").trim().slice(0, 200);
      const status = String(req.query.status ?? "").trim();
      const invoice = String(req.query.invoice ?? "").trim();
      if (status && !STATUS.includes(status)) throw gagal("Filter status tidak valid.");
      if (invoice && !["sudah", "belum"].includes(invoice)) throw gagal("Filter invoice tidak valid.");
      const limit = angkaHalaman(req.query.limit, 25, LIMIT_MAKS);
      const page = angkaHalaman(req.query.page, 1, 100000);

      // Hanya termin yang sudah diklik "Req INV" di Detail Proyek.
      // to_jsonb: tidak error walau kolom tanggal_req_inv belum dibuat (hasilnya kosong).
      const kondisi = ["(to_jsonb(t) ->> 'tanggal_req_inv') IS NOT NULL"];
      const nilai = [];
      if (cari) {
        nilai.push(`%${cari.replace(/[\\%_]/g, c => `\\${c}`)}%`);
        kondisi.push(`(p.nama_proyek ILIKE $${nilai.length} OR t.nama_termin ILIKE $${nilai.length}
          OR d.perusahaan_klien ILIKE $${nilai.length})`);
      }
      if (status) {
        nilai.push(status.toLowerCase());
        kondisi.push(`LOWER(BTRIM(COALESCE(t.status_pembayaran, 'Belum Dibayar'))) = $${nilai.length}`);
      }
      if (invoice === "sudah") kondisi.push("inv.id IS NOT NULL");
      if (invoice === "belum") kondisi.push("inv.id IS NULL");
      const where = kondisi.length ? `WHERE ${kondisi.join(" AND ")}` : "";

      const dari = `
        FROM public.proyek_klien_termin t
        JOIN public.proyek_klien pk ON pk.id = t.proyek_klien_id
        JOIN public.proyek p ON p.id = pk.proyek_id
        LEFT JOIN public.proyek_klien_termin_invoice inv ON inv.termin_id = t.id
        LEFT JOIN public.data d ON d.id = pk.klien_id
      `;

      const ringkasan = await pool.query(
        `SELECT COUNT(*)::int AS total,
                COUNT(inv.id)::int AS sudah
         ${dari} ${where}`,
        nilai
      );
      const total = ringkasan.rows[0].total;

      nilai.push(limit, (page - 1) * limit);
      const { rows } = await pool.query(
        `
          SELECT
            t.id AS termin_id,
            t.proyek_klien_id,
            p.id AS proyek_id,
            p.nama_proyek,
            d.perusahaan_klien AS nama_klien,
            t.nama_termin,
            t.persentase,
            t.nominal,
            t.status_pembayaran,
            -- Dikirim sebagai teks agar tidak bergeser zona waktu.
            TO_CHAR(t.created_at, 'YYYY-MM-DD') AS tanggal_dibuat,
            (to_jsonb(t) ->> 'tanggal_req_inv') AS tanggal_req_inv,
            TO_CHAR(t.tanggal_jatuh_tempo, 'YYYY-MM-DD') AS tanggal_jatuh_tempo,
            TO_CHAR(t.tanggal_bayar, 'YYYY-MM-DD') AS tanggal_bayar,
            t.syarat_pembayaran,
            inv.id AS invoice_id,
            inv.nama_dokumen AS invoice_nama_dokumen,
            inv.nomor_dokumen AS invoice_nomor_dokumen,
            inv.nama_file_asli AS invoice_nama_file,
            inv.ukuran_file AS invoice_ukuran,
            inv.diunggah_oleh_nama AS invoice_oleh,
            inv.updated_at AS invoice_waktu
          ${dari}
          ${where}
          -- Req INV terbaru di atas.
          ORDER BY (to_jsonb(t) ->> 'tanggal_req_inv') DESC, t.id DESC
          LIMIT $${nilai.length - 1} OFFSET $${nilai.length}
        `,
        nilai
      );

      // Nomor SPK/KPBJ/PKS/RFQ/TOR dari Dokumen Klien tiap klien proyek di halaman ini.
      const kontrakPerKlien = new Map();
      const klienIds = [...new Set(rows.map(row => row.proyek_klien_id))];
      if (klienIds.length) {
        const kontrak = await pool.query(
          `
            SELECT dk.proyek_klien_id, kode.kode, dk.nomor_dokumen
            FROM public.proyek_klien_dokumen dk
            JOIN UNNEST($2::text[]) WITH ORDINALITY AS kode(kode, urutan)
              ON LOWER(BTRIM(dk.nama_dokumen)) = LOWER(kode.kode)
              OR LOWER(BTRIM(dk.nama_dokumen)) LIKE LOWER(kode.kode) || ' - %'
            WHERE dk.proyek_klien_id = ANY($1::bigint[])
            ORDER BY dk.proyek_klien_id, kode.urutan, dk.id
          `,
          [klienIds, KODE_KONTRAK]
        );
        for (const row of kontrak.rows) {
          const key = String(row.proyek_klien_id);
          if (!kontrakPerKlien.has(key)) kontrakPerKlien.set(key, []);
          kontrakPerKlien.get(key).push({ kode: row.kode, nomor_dokumen: row.nomor_dokumen });
        }
      }

      // Syarat dokumen per termin + file Dokumen Klien yang kodenya cocok.
      const syaratPerTermin = new Map();
      const terminIds = rows.map(row => row.termin_id);
      if (terminIds.length && await tabelAda(pool, "public.proyek_klien_termin_syarat_dokumen")) {
        // Bila file dipilih untuk syarat pada termin ini, hanya file itu yang ditampilkan.
        const saringFile = await saringFileSyarat(pool);
        const syarat = await pool.query(
          `
            SELECT
              ts.termin_id,
              md.id AS master_dokumen_id,
              md.kode,
              md.deskripsi,
              COALESCE(
                JSON_AGG(
                  JSON_BUILD_OBJECT(
                    'id', d.id,
                    'nomor_dokumen', d.nomor_dokumen,
                    'nama_file_asli', d.nama_file_asli,
                    'ukuran_file', d.ukuran_file
                  ) ORDER BY d.id
                ) FILTER (WHERE d.id IS NOT NULL),
                '[]'
              ) AS dokumen
            FROM public.proyek_klien_termin_syarat_dokumen ts
            JOIN public.master_dokumen md ON md.id = ts.master_dokumen_id
            LEFT JOIN public.proyek_klien_dokumen d
              ON d.proyek_klien_id = ts.proyek_klien_id
             AND d.path_file IS NOT NULL
             AND ${kodeDokumenSesuai}
             ${saringFile}
            WHERE ts.termin_id = ANY($1::bigint[])
            GROUP BY ts.termin_id, md.id, md.kode, md.deskripsi, md.flag
            ORDER BY ts.termin_id, md.flag, md.kode
          `,
          [terminIds]
        );
        for (const row of syarat.rows) {
          const key = String(row.termin_id);
          if (!syaratPerTermin.has(key)) syaratPerTermin.set(key, []);
          syaratPerTermin.get(key).push({
            master_dokumen_id: row.master_dokumen_id,
            kode: row.kode,
            deskripsi: row.deskripsi,
            dokumen: row.dokumen
          });
        }
      }

      return res.json({
        data: rows.map(row => ({
          termin_id: row.termin_id,
          proyek_id: row.proyek_id,
          nama_proyek: row.nama_proyek,
          nama_klien: row.nama_klien,
          dokumen_kontrak: kontrakPerKlien.get(String(row.proyek_klien_id)) || [],
          nama_termin: row.nama_termin,
          persentase: row.persentase,
          nominal: row.nominal,
          status_pembayaran: row.status_pembayaran,
          tanggal_dibuat: row.tanggal_dibuat,
          tanggal_req_inv: row.tanggal_req_inv,
          tanggal_jatuh_tempo: row.tanggal_jatuh_tempo,
          tanggal_bayar: row.tanggal_bayar,
          syarat_pembayaran: row.syarat_pembayaran,
          syarat_dokumen: syaratPerTermin.get(String(row.termin_id)) || [],
          invoice: row.invoice_id
            ? {
                id: row.invoice_id,
                nama_dokumen: row.invoice_nama_dokumen,
                nomor_dokumen: row.invoice_nomor_dokumen,
                nama_file_asli: row.invoice_nama_file,
                ukuran_file: row.invoice_ukuran,
                diunggah_oleh: row.invoice_oleh,
                diunggah_pada: row.invoice_waktu
              }
            : null
        })),
        total,
        page,
        limit,
        bisa_buka_proyek: !userAdalahFinance(req.session.user),
        nama_dokumen_invoice: await namaDokumenInvoice(pool),
        ringkasan: { total, sudah: ringkasan.rows[0].sudah, belum: total - ringkasan.rows[0].sudah }
      });
    } catch (error) {
      if (!error.status) console.error("ERROR DAFTAR INVOICE:", error);
      return res.status(error.status || 500).json({
        error: error.status ? error.message : "Gagal mengambil data Request Invoice."
      });
    }
  });

  // ---------------- Unggah / ganti dokumen invoice ----------------
  app.post(
    "/api/invoice/termin/:terminId/file",
    ...jaga,
    (req, res, next) => upload(req, res, error => {
      if (!error) return next();
      const pesan = error.code === "LIMIT_FILE_SIZE"
        ? "Ukuran file maksimal 20 MB."
        : error.message || "File tidak dapat diproses.";
      return res.status(400).json({ error: pesan });
    }),
    async (req, res) => {
      let client;
      let keyBaru = null;
      let keyDokumenBaru = null;
      let tersimpan = false;
      // Langkah yang sedang berjalan, untuk pesan error yang jelas bila gagal.
      let tahap = "menyiapkan tabel invoice";
      try {
        const terminId = idPositif(req.params.terminId, "ID termin");
        const nomorDokumen = bacaNomorDokumen(req.body?.nomor_dokumen);
        await siapkanTabel(pool);

        tahap = "membaca data termin";
        client = await pool.connect();
        await client.query("BEGIN");

        const termin = await client.query(
          `
            SELECT t.id, t.nama_termin, t.proyek_klien_id, p.id AS proyek_id, p.nama_proyek
            FROM public.proyek_klien_termin t
            JOIN public.proyek_klien pk ON pk.id = t.proyek_klien_id
            JOIN public.proyek p ON p.id = pk.proyek_id
            WHERE t.id = $1
            FOR UPDATE OF t
          `,
          [terminId]
        );
        if (!termin.rowCount) throw gagal("Termin tidak ditemukan.", 404);
        const {
          nama_termin: namaTermin,
          proyek_klien_id: proyekKlienId,
          proyek_id: proyekId,
          nama_proyek: namaProyek
        } = termin.rows[0];

        const lama = await client.query(
          `SELECT path_file, nama_file_asli, nomor_dokumen, proyek_klien_dokumen_id
           FROM public.proyek_klien_termin_invoice WHERE termin_id = $1`,
          [terminId]
        );
        const adaLama = lama.rowCount > 0;
        // File wajib untuk invoice baru; saat mengganti boleh hanya memperbaiki nomor.
        if (!req.file && !adaLama) throw gagal("Pilih file dokumen invoice.");

        // Record Dokumen Klien yang dulu dibuat invoice ini (bila masih ada).
        const dokLama = lama.rows[0]?.proyek_klien_dokumen_id
          ? (await client.query(
              "SELECT id, path_file, nomor_dokumen FROM public.proyek_klien_dokumen WHERE id = $1 FOR UPDATE",
              [lama.rows[0].proyek_klien_dokumen_id]
            )).rows[0] || null
          : null;

        const { kode: kodeInvoice, label: namaDokumen } = await masterInvoice(client);
        const user = getActivityUser(req);
        const picId = Number.isSafeInteger(Number(user.pic_id)) ? user.pic_id : null;
        let rows;
        let namaFile = lama.rows[0]?.nama_file_asli ?? null;
        let dokumenKlienId = dokLama?.id ?? null;
        let aksiDokumenKlien = null; // "CREATE" | "UPDATE" | null

        if (req.file) {
          const ekstensi = path.extname(req.file.originalname || "").toLowerCase().slice(0, 10);
          namaFile = String(req.file.originalname || "invoice").slice(0, 255);
          tahap = "mengunggah file invoice ke S3";
          keyBaru = (await uploadFile(req.file, `/invoice/${crypto.randomUUID()}${ekstensi}`)).key;
          // Salinan terpisah untuk Dokumen Klien, agar menghapus salah satunya tidak merusak yang lain.
          tahap = "mengunggah salinan Dokumen Klien ke S3";
          keyDokumenBaru = (await uploadFile(req.file, `/${crypto.randomUUID()}${ekstensi}`)).key;

          tahap = "menyimpan ke Dokumen Klien";
          if (dokLama) {
            await client.query(
              `UPDATE public.proyek_klien_dokumen
               SET nama_dokumen = $2, nomor_dokumen = $3, nama_file_asli = $4, nama_file_simpan = $5,
                   path_file = $6, tipe_file = $7, ukuran_file = $8
               WHERE id = $1`,
              [dokLama.id, kodeInvoice, nomorDokumen, namaFile, keyDokumenBaru, keyDokumenBaru,
                req.file.mimetype || null, req.file.size ?? null]
            );
            aksiDokumenKlien = "UPDATE";
          } else {
            const dok = await client.query(
              `INSERT INTO public.proyek_klien_dokumen
                 (proyek_klien_id, nama_dokumen, nomor_dokumen, nama_file_asli, nama_file_simpan, path_file, tipe_file, ukuran_file)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
               RETURNING id`,
              [proyekKlienId, kodeInvoice, nomorDokumen, namaFile, keyDokumenBaru, keyDokumenBaru,
                req.file.mimetype || null, req.file.size ?? null]
            );
            dokumenKlienId = dok.rows[0].id;
            aksiDokumenKlien = "CREATE";
          }

          tahap = "menyimpan data invoice";
          ({ rows } = await client.query(
            `
              INSERT INTO public.proyek_klien_termin_invoice
                (termin_id, nama_dokumen, nomor_dokumen, nama_file_asli, path_file, tipe_file, ukuran_file,
                 diunggah_oleh_id, diunggah_oleh_nama, proyek_klien_dokumen_id)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
              ON CONFLICT (termin_id) DO UPDATE SET
                nama_dokumen = EXCLUDED.nama_dokumen,
                nomor_dokumen = EXCLUDED.nomor_dokumen,
                nama_file_asli = EXCLUDED.nama_file_asli,
                path_file = EXCLUDED.path_file,
                tipe_file = EXCLUDED.tipe_file,
                ukuran_file = EXCLUDED.ukuran_file,
                diunggah_oleh_id = EXCLUDED.diunggah_oleh_id,
                diunggah_oleh_nama = EXCLUDED.diunggah_oleh_nama,
                proyek_klien_dokumen_id = EXCLUDED.proyek_klien_dokumen_id,
                updated_at = NOW()
              RETURNING *
            `,
            [terminId, namaDokumen, nomorDokumen, namaFile, keyBaru, req.file.mimetype || null,
              req.file.size ?? null, picId, user.nama_pic || null, dokumenKlienId]
          ));
        } else {
          tahap = "memperbarui nomor dokumen invoice";
          // Hanya nomor: ikut perbarui nomor di Dokumen Klien bila record-nya masih ada.
          if (dokLama && dokLama.nomor_dokumen !== nomorDokumen) {
            await client.query(
              "UPDATE public.proyek_klien_dokumen SET nomor_dokumen = $2 WHERE id = $1",
              [dokLama.id, nomorDokumen]
            );
            aksiDokumenKlien = "UPDATE";
          }
          ({ rows } = await client.query(
            `
              UPDATE public.proyek_klien_termin_invoice
              SET nama_dokumen = $2, nomor_dokumen = $3,
                  diunggah_oleh_id = $4, diunggah_oleh_nama = $5, updated_at = NOW()
              WHERE termin_id = $1
              RETURNING *
            `,
            [terminId, namaDokumen, nomorDokumen, picId, user.nama_pic || null]
          ));
        }

        tahap = "mencatat activity log";
        const teksLog = (nomor, file) => nomor || file ? `No. ${nomor || "-"} • ${file || "-"}` : null;
        await simpanActivityLog(client, {
          ...user,
          aktivitas: adaLama ? "UPDATE" : "CREATE",
          modul: "PROYEK",
          entity_id: proyekId,
          entity_nama: namaProyek,
          field_name: `DOKUMEN INVOICE TERMIN KLIEN #${terminId}`,
          nilai_lama: adaLama ? teksLog(lama.rows[0].nomor_dokumen, lama.rows[0].nama_file_asli) : null,
          nilai_baru: teksLog(nomorDokumen, namaFile),
          deskripsi: `${adaLama ? "Memperbarui" : "Mengunggah"} dokumen invoice ${namaTermin || "termin"} pada proyek ${namaProyek}`
        });
        if (aksiDokumenKlien) {
          await simpanActivityLog(client, {
            ...user,
            aktivitas: aksiDokumenKlien,
            modul: "PROYEK",
            entity_id: proyekId,
            entity_nama: namaProyek,
            field_name: "DOKUMEN KLIEN",
            nilai_lama: aksiDokumenKlien === "UPDATE" ? `${kodeInvoice} - ${dokLama?.nomor_dokumen || "-"}` : null,
            nilai_baru: `${kodeInvoice} - ${nomorDokumen}`,
            deskripsi: `${aksiDokumenKlien === "CREATE" ? "Menambahkan" : "Memperbarui"} dokumen klien ${namaDokumen} dari Request Invoice ${namaTermin || "termin"}`
          });
        }

        await client.query("COMMIT");
        tersimpan = true;

        // File lama dihapus setelah data baru pasti tersimpan (hanya bila file diganti).
        if (req.file) {
          for (const key of [lama.rows[0]?.path_file, dokLama?.path_file]) {
            if (!key) continue;
            hapusFileS3(key).catch(error => console.error("GAGAL MENGHAPUS FILE INVOICE LAMA DI S3:", error));
          }
        }

        const pesan = !adaLama ? "Dokumen invoice diunggah" : req.file ? "Dokumen invoice diganti" : "Nomor dokumen invoice diperbarui";
        return res.status(adaLama ? 200 : 201).json({
          message: `${pesan}${aksiDokumenKlien === "CREATE" ? " dan ditambahkan ke Dokumen Klien." : aksiDokumenKlien === "UPDATE" ? " (Dokumen Klien ikut diperbarui)." : "."}`,
          dokumen_klien_id: rows[0].proyek_klien_dokumen_id,
          invoice: dataInvoice(rows[0])
        });
      } catch (error) {
        if (client && !tersimpan) await client.query("ROLLBACK").catch(() => {});
        // File baru yang terlanjur terunggah dibersihkan bila data gagal disimpan.
        if (!tersimpan) {
          for (const key of [keyBaru, keyDokumenBaru]) {
            if (!key) continue;
            hapusFileS3(key).catch(hapusError =>
              console.error("GAGAL MEMBERSIHKAN FILE INVOICE DI S3:", hapusError)
            );
          }
        }
        if (error.status) return res.status(error.status).json({ error: error.message });

        // Kode error database (mis. 23505) atau S3 (mis. AccessDenied) aman ditampilkan dan
        // memudahkan mencari penyebab; detail lengkap tetap hanya di log server.
        const kode = error.code || (error.name && error.name !== "Error" ? error.name : "");
        console.error(`ERROR UNGGAH INVOICE (langkah: ${tahap}${kode ? `, kode ${kode}` : ""}):`, error);
        return res.status(500).json({
          error: `Gagal mengunggah dokumen invoice (langkah: ${tahap}${kode ? `, kode ${kode}` : ""}).`
        });
      } finally {
        client?.release();
      }
    }
  );

  // ---------------- Ubah tanggal tagihan & tanggal bayar ----------------
  // Status termin ikut dihitung otomatis (Tagihan → Proses, Bayar → Dibayar).
  app.put("/api/invoice/termin/:terminId/tanggal", ...jaga, async (req, res) => {
    let client;
    try {
      const terminId = idPositif(req.params.terminId, "ID termin");
      const tanggalTagihan = bacaTanggal(req.body?.tanggal_jatuh_tempo, "Tanggal Tagihan");
      const tanggalBayar = bacaTanggal(req.body?.tanggal_bayar, "Tanggal Bayar");

      client = await pool.connect();
      await client.query("BEGIN");
      const { rows: [lama] } = await client.query(
        `
          SELECT t.id, t.nama_termin, t.status_pembayaran,
                 (to_jsonb(t) ->> 'tanggal_req_inv') AS tanggal_req_inv,
                 TO_CHAR(t.tanggal_jatuh_tempo, 'YYYY-MM-DD') AS tanggal_jatuh_tempo,
                 TO_CHAR(t.tanggal_bayar, 'YYYY-MM-DD') AS tanggal_bayar,
                 p.id AS proyek_id, p.nama_proyek
          FROM public.proyek_klien_termin t
          JOIN public.proyek_klien pk ON pk.id = t.proyek_klien_id
          JOIN public.proyek p ON p.id = pk.proyek_id
          WHERE t.id = $1
          FOR UPDATE OF t
        `,
        [terminId]
      );
      if (!lama) throw gagal("Termin tidak ditemukan.", 404);

      const status = statusTerminKlien({
        tanggal_req_inv: lama.tanggal_req_inv,
        tanggal_jatuh_tempo: tanggalTagihan,
        tanggal_bayar: tanggalBayar
      });
      const berubah = lama.tanggal_jatuh_tempo !== tanggalTagihan || lama.tanggal_bayar !== tanggalBayar ||
        lama.status_pembayaran !== status;

      if (berubah) {
        await client.query(
          `UPDATE public.proyek_klien_termin
           SET tanggal_jatuh_tempo = $2, tanggal_bayar = $3, status_pembayaran = $4
           WHERE id = $1`,
          [terminId, tanggalTagihan, tanggalBayar, status]
        );
        const teks = (st, tagihan, bayar) =>
          `${lama.nama_termin || "Termin"} | Status: ${st || "-"} | Tanggal Tagihan: ${tagihan || "-"} | Tanggal Bayar: ${bayar || "-"}`;
        await simpanActivityLog(client, {
          ...getActivityUser(req),
          aktivitas: "UPDATE",
          modul: "PROYEK",
          entity_id: lama.proyek_id,
          entity_nama: lama.nama_proyek,
          field_name: "TERMIN KLIEN",
          nilai_lama: teks(lama.status_pembayaran, lama.tanggal_jatuh_tempo, lama.tanggal_bayar),
          nilai_baru: teks(status, tanggalTagihan, tanggalBayar),
          deskripsi: `Mengubah tanggal ${lama.nama_termin || "termin"} dari Request Invoice pada proyek ${lama.nama_proyek}`
        });
      }

      await client.query("COMMIT");
      return res.json({
        message: berubah ? `Tanggal disimpan. Status: ${status}.` : "Tidak ada perubahan.",
        termin: { id: lama.id, status_pembayaran: status, tanggal_jatuh_tempo: tanggalTagihan, tanggal_bayar: tanggalBayar }
      });
    } catch (error) {
      if (client) await client.query("ROLLBACK").catch(() => {});
      if (!error.status) console.error("ERROR UBAH TANGGAL INVOICE:", error);
      return res.status(error.status || 500).json({
        error: error.status ? error.message : "Gagal menyimpan tanggal termin."
      });
    } finally {
      client?.release();
    }
  });

  // ---------------- Hapus dokumen invoice ----------------
  // Salinan di Dokumen Klien yang dibuat otomatis saat unggah ikut dihapus.
  app.delete("/api/invoice/termin/:terminId/file", ...jaga, async (req, res) => {
    let client;
    let terhapus = false;
    try {
      const terminId = idPositif(req.params.terminId, "ID termin");
      await siapkanTabel(pool);
      client = await pool.connect();
      await client.query("BEGIN");

      const { rows: [inv] } = await client.query(
        `
          SELECT i.id, i.path_file, i.nama_file_asli, i.nomor_dokumen, i.proyek_klien_dokumen_id,
                 t.nama_termin, p.id AS proyek_id, p.nama_proyek
          FROM public.proyek_klien_termin_invoice i
          JOIN public.proyek_klien_termin t ON t.id = i.termin_id
          JOIN public.proyek_klien pk ON pk.id = t.proyek_klien_id
          JOIN public.proyek p ON p.id = pk.proyek_id
          WHERE i.termin_id = $1
          FOR UPDATE OF i
        `,
        [terminId]
      );
      if (!inv) throw gagal("Dokumen invoice tidak ditemukan atau sudah dihapus.", 404);

      const dok = inv.proyek_klien_dokumen_id
        ? (await client.query(
            "DELETE FROM public.proyek_klien_dokumen WHERE id = $1 RETURNING path_file, nomor_dokumen",
            [inv.proyek_klien_dokumen_id]
          )).rows[0] || null
        : null;
      await client.query("DELETE FROM public.proyek_klien_termin_invoice WHERE id = $1", [inv.id]);

      const user = getActivityUser(req);
      await simpanActivityLog(client, {
        ...user,
        aktivitas: "DELETE",
        modul: "PROYEK",
        entity_id: inv.proyek_id,
        entity_nama: inv.nama_proyek,
        field_name: `DOKUMEN INVOICE TERMIN KLIEN #${terminId}`,
        nilai_lama: `No. ${inv.nomor_dokumen || "-"} • ${inv.nama_file_asli || "-"}`,
        nilai_baru: null,
        deskripsi: `Menghapus dokumen invoice ${inv.nama_termin || "termin"} pada proyek ${inv.nama_proyek}`
      });
      if (dok) {
        await simpanActivityLog(client, {
          ...user,
          aktivitas: "DELETE",
          modul: "PROYEK",
          entity_id: inv.proyek_id,
          entity_nama: inv.nama_proyek,
          field_name: "DOKUMEN KLIEN",
          nilai_lama: `${KODE_INVOICE} - ${dok.nomor_dokumen || "-"}`,
          nilai_baru: null,
          deskripsi: `Menghapus dokumen klien invoice dari Request Invoice ${inv.nama_termin || "termin"}`
        });
      }

      await client.query("COMMIT");
      terhapus = true;

      // File di S3 dihapus setelah data pasti terhapus.
      for (const key of [inv.path_file, dok?.path_file]) {
        if (!key) continue;
        hapusFileS3(key).catch(error => console.error("GAGAL MENGHAPUS FILE INVOICE DI S3:", error));
      }

      return res.json({
        message: dok ? "Dokumen invoice dihapus (termasuk salinannya di Dokumen Klien)." : "Dokumen invoice dihapus."
      });
    } catch (error) {
      if (client && !terhapus) await client.query("ROLLBACK").catch(() => {});
      if (!error.status) console.error("ERROR HAPUS INVOICE:", error);
      return res.status(error.status || 500).json({
        error: error.status ? error.message : "Gagal menghapus dokumen invoice."
      });
    } finally {
      client?.release();
    }
  });

  app.get("/api/invoice/dokumen/:dokumenId/file", ...jaga, async (req, res) => {
    try {
      const id = idPositif(req.params.dokumenId, "ID dokumen");
      const tidakAda = "Dokumen tidak tersedia pada syarat termin invoice.";
      if (!await tabelAda(pool, "public.proyek_klien_termin_syarat_dokumen")) throw gagal(tidakAda, 404);
      const saringFile = await saringFileSyarat(pool);
      const { rows: [dokumen] } = await pool.query(`
        SELECT d.path_file, d.nama_file_asli
        FROM public.proyek_klien_dokumen d
        WHERE d.id = $1 AND d.path_file IS NOT NULL AND EXISTS (
          SELECT 1
          FROM public.proyek_klien_termin_syarat_dokumen ts
          JOIN public.master_dokumen md ON md.id = ts.master_dokumen_id
          JOIN public.proyek_klien_termin t ON t.id = ts.termin_id AND t.proyek_klien_id = ts.proyek_klien_id
          WHERE ts.proyek_klien_id = d.proyek_klien_id AND ${kodeDokumenSesuai}
          ${saringFile}
        )
      `, [id]);
      if (!dokumen) throw gagal(tidakAda, 404);
      const url = await getFileLink(dokumen.path_file, {
        download: req.query.download === "true", isPrivate: true, originalName: dokumen.nama_file_asli
      });
      return res.json({ url });
    } catch (error) {
      if (!error.status) console.error("ERROR FILE SYARAT INVOICE:", error);
      return res.status(error.status || 500).json({
        error: error.status ? error.message : "Gagal membuka dokumen syarat invoice."
      });
    }
  });

  // ---------------- Lihat / unduh dokumen invoice ----------------
  app.get("/api/invoice/termin/:terminId/file", ...jaga, async (req, res) => {
    try {
      const terminId = idPositif(req.params.terminId, "ID termin");
      await siapkanTabel(pool);
      const { rows } = await pool.query(
        "SELECT path_file, nama_file_asli FROM public.proyek_klien_termin_invoice WHERE termin_id = $1",
        [terminId]
      );
      if (!rows.length) throw gagal("Dokumen invoice belum diunggah.", 404);
      const url = await getFileLink(rows[0].path_file, {
        download: req.query.download === "true",
        isPrivate: true,
        originalName: rows[0].nama_file_asli
      });
      return res.json({ url });
    } catch (error) {
      if (!error.status) console.error("ERROR FILE INVOICE:", error);
      return res.status(error.status || 500).json({
        error: error.status ? error.message : "Gagal membuka dokumen invoice."
      });
    }
  });
};
