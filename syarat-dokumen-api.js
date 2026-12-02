"use strict";

// =====================================================
// SYARAT DOKUMEN KLIEN
// Daftar dokumen (dari Master Dokumen) yang wajib dilengkapi
// untuk klien sebuah proyek. Status terpenuhi dihitung di halaman
// dengan mencocokkan kode ke Dokumen Klien yang sudah diunggah.
// =====================================================

const { simpanActivityLog } = require("./activity-log");

const MAKS_SYARAT = 1000;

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

let tabelSiap = null;

function siapkanTabel(pool) {
  tabelSiap ??= pool.query(`
    CREATE TABLE IF NOT EXISTS public.proyek_klien_syarat_dokumen (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      proyek_klien_id bigint NOT NULL REFERENCES public.proyek_klien(id) ON DELETE CASCADE,
      master_dokumen_id bigint NOT NULL REFERENCES public.master_dokumen(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      UNIQUE (proyek_klien_id, master_dokumen_id)
    );

    -- Syarat dokumen per termin klien: hanya boleh dari syarat dokumen proyek.
    -- Syarat yang dihapus dari proyek otomatis lepas dari semua termin.
    CREATE TABLE IF NOT EXISTS public.proyek_klien_termin_syarat_dokumen (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      termin_id bigint NOT NULL REFERENCES public.proyek_klien_termin(id) ON DELETE CASCADE,
      proyek_klien_id bigint NOT NULL,
      master_dokumen_id bigint NOT NULL,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      UNIQUE (termin_id, master_dokumen_id),
      FOREIGN KEY (proyek_klien_id, master_dokumen_id)
        REFERENCES public.proyek_klien_syarat_dokumen (proyek_klien_id, master_dokumen_id)
        ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS proyek_klien_termin_syarat_dokumen_syarat_idx
      ON public.proyek_klien_termin_syarat_dokumen (proyek_klien_id, master_dokumen_id);

    -- File Dokumen Klien yang dipilih untuk sebuah syarat pada sebuah termin
    -- (dipakai bila satu dokumen punya lebih dari satu file). Tanpa pilihan = semua file.
    CREATE TABLE IF NOT EXISTS public.proyek_klien_termin_syarat_file (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      termin_id bigint NOT NULL,
      master_dokumen_id bigint NOT NULL,
      proyek_klien_dokumen_id bigint NOT NULL
        REFERENCES public.proyek_klien_dokumen(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      UNIQUE (termin_id, proyek_klien_dokumen_id),
      FOREIGN KEY (termin_id, master_dokumen_id)
        REFERENCES public.proyek_klien_termin_syarat_dokumen (termin_id, master_dokumen_id)
        ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS proyek_klien_termin_syarat_file_dokumen_idx
      ON public.proyek_klien_termin_syarat_file (proyek_klien_dokumen_id);
  `).catch(error => {
    tabelSiap = null;
    throw error;
  });
  return tabelSiap;
}

async function ambilSyarat(db, proyekKlienId) {
  const { rows } = await db.query(
    `
      SELECT s.master_dokumen_id, md.kode, md.deskripsi, md.flag
      FROM public.proyek_klien_syarat_dokumen s
      JOIN public.master_dokumen md ON md.id = s.master_dokumen_id
      WHERE s.proyek_klien_id = $1
      ORDER BY md.flag, md.kode
    `,
    [proyekKlienId]
  );
  return rows;
}

const teksSyarat = rows => rows.map(row => row.kode).join(", ") || "-";

async function ambilSyaratTermin(db, proyekKlienId) {
  const { rows } = await db.query(
    `
      SELECT ts.termin_id, ts.master_dokumen_id
      FROM public.proyek_klien_termin_syarat_dokumen ts
      JOIN public.master_dokumen md ON md.id = ts.master_dokumen_id
      WHERE ts.proyek_klien_id = $1
      ORDER BY ts.termin_id, md.flag, md.kode
    `,
    [proyekKlienId]
  );
  return rows;
}

async function ambilSyaratTerminFile(db, proyekKlienId) {
  const { rows } = await db.query(
    `
      SELECT f.termin_id, f.master_dokumen_id, f.proyek_klien_dokumen_id
      FROM public.proyek_klien_termin_syarat_file f
      JOIN public.proyek_klien_termin t ON t.id = f.termin_id
      WHERE t.proyek_klien_id = $1
      ORDER BY f.termin_id, f.master_dokumen_id, f.proyek_klien_dokumen_id
    `,
    [proyekKlienId]
  );
  return rows;
}

async function dataSyarat(db, proyekKlienId) {
  return {
    syarat: await ambilSyarat(db, proyekKlienId),
    termin_syarat: await ambilSyaratTermin(db, proyekKlienId),
    termin_syarat_file: await ambilSyaratTerminFile(db, proyekKlienId)
  };
}

// { "<master_dokumen_id>": [dokumen_id, ...] } → Map(masterId → [dokumenId]).
// undefined = pilihan file tidak diubah.
function bacaFileDipilih(value, daftarMaster) {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw gagal("Pilihan file syarat dokumen tidak valid.");
  const hasil = new Map();
  let jumlah = 0;
  for (const [kunci, ids] of Object.entries(value)) {
    const masterId = idPositif(kunci, "Master Dokumen");
    if (!daftarMaster.includes(masterId)) throw gagal("File hanya bisa dipilih untuk syarat dokumen yang dicentang.");
    if (!Array.isArray(ids)) throw gagal("Pilihan file syarat dokumen tidak valid.");
    const unik = [...new Set(ids.map(id => idPositif(id, "File dokumen")))];
    jumlah += unik.length;
    if (jumlah > MAKS_SYARAT) throw gagal(`Maksimal ${MAKS_SYARAT} file dipilih.`);
    if (unik.length) hasil.set(masterId, unik);
  }
  return hasil;
}

module.exports = function syaratDokumenApi(app, pool, { wajibLogin, getActivityUser }) {
  const rute = "/api/proyek/klien/:proyekKlienId/syarat-dokumen";

  app.get(rute, wajibLogin, async (req, res) => {
    try {
      const proyekKlienId = idPositif(req.params.proyekKlienId, "ID proyek klien");
      await siapkanTabel(pool);
      const { rowCount } = await pool.query("SELECT 1 FROM public.proyek_klien WHERE id = $1", [proyekKlienId]);
      if (!rowCount) throw gagal("Klien proyek tidak ditemukan.", 404);
      return res.json(await dataSyarat(pool, proyekKlienId));
    } catch (error) {
      if (!error.status) console.error("ERROR GET SYARAT DOKUMEN:", error);
      return res.status(error.status || 500).json({
        error: error.status ? error.message : "Gagal mengambil syarat dokumen."
      });
    }
  });

  // Mengganti seluruh daftar syarat dengan pilihan checklist terbaru.
  app.put(rute, wajibLogin, async (req, res) => {
    let client;
    try {
      const proyekKlienId = idPositif(req.params.proyekKlienId, "ID proyek klien");
      const masukan = req.body?.master_dokumen_id;
      if (!Array.isArray(masukan)) throw gagal("Daftar syarat dokumen tidak valid.");
      if (masukan.length > MAKS_SYARAT) throw gagal(`Maksimal ${MAKS_SYARAT} syarat dokumen.`);
      const daftarId = [...new Set(masukan.map(id => idPositif(id, "Master Dokumen")))];

      await siapkanTabel(pool);
      client = await pool.connect();
      await client.query("BEGIN");

      const klien = await client.query(
        `
          SELECT pk.id, pk.proyek_id, p.nama_proyek
          FROM public.proyek_klien pk
          JOIN public.proyek p ON p.id = pk.proyek_id
          WHERE pk.id = $1
          FOR UPDATE OF pk
        `,
        [proyekKlienId]
      );
      if (!klien.rowCount) throw gagal("Klien proyek tidak ditemukan.", 404);

      if (daftarId.length) {
        const ada = await client.query(
          "SELECT COUNT(*)::int AS jumlah FROM public.master_dokumen WHERE id = ANY($1::bigint[])",
          [daftarId]
        );
        if (ada.rows[0].jumlah !== daftarId.length) {
          throw gagal("Sebagian Master Dokumen sudah tidak ada. Muat ulang halaman lalu coba lagi.", 409);
        }
      }

      const lama = await ambilSyarat(client, proyekKlienId);

      await client.query(
        `DELETE FROM public.proyek_klien_syarat_dokumen
         WHERE proyek_klien_id = $1 AND NOT (master_dokumen_id = ANY($2::bigint[]))`,
        [proyekKlienId, daftarId]
      );
      if (daftarId.length) {
        await client.query(
          `INSERT INTO public.proyek_klien_syarat_dokumen (proyek_klien_id, master_dokumen_id)
           SELECT $1, UNNEST($2::bigint[])
           ON CONFLICT (proyek_klien_id, master_dokumen_id) DO NOTHING`,
          [proyekKlienId, daftarId]
        );
      }

      const baru = await ambilSyarat(client, proyekKlienId);
      const { proyek_id: proyekId, nama_proyek: namaProyek } = klien.rows[0];

      if (teksSyarat(lama) !== teksSyarat(baru)) {
        await simpanActivityLog(client, {
          ...getActivityUser(req),
          aktivitas: "UPDATE",
          modul: "PROYEK",
          entity_id: proyekId,
          entity_nama: namaProyek,
          field_name: "SYARAT DOKUMEN KLIEN",
          nilai_lama: teksSyarat(lama),
          nilai_baru: teksSyarat(baru),
          deskripsi: `Memperbarui syarat dokumen klien proyek ${namaProyek}`
        });
      }

      const hasil = await dataSyarat(client, proyekKlienId);
      await client.query("COMMIT");
      return res.json({ message: "Syarat dokumen disimpan.", ...hasil });
    } catch (error) {
      if (client) await client.query("ROLLBACK").catch(() => {});
      if (!error.status) console.error("ERROR SIMPAN SYARAT DOKUMEN:", error);
      return res.status(error.status || 500).json({
        error: error.status ? error.message : "Gagal menyimpan syarat dokumen."
      });
    } finally {
      client?.release();
    }
  });

  // Mengganti syarat dokumen sebuah termin klien.
  app.put("/api/proyek/klien/termin/:terminId/syarat-dokumen", wajibLogin, async (req, res) => {
    let client;
    try {
      const terminId = idPositif(req.params.terminId, "ID termin");
      const masukan = req.body?.master_dokumen_id;
      if (!Array.isArray(masukan)) throw gagal("Daftar syarat dokumen tidak valid.");
      if (masukan.length > MAKS_SYARAT) throw gagal(`Maksimal ${MAKS_SYARAT} syarat dokumen.`);
      const daftarId = [...new Set(masukan.map(id => idPositif(id, "Master Dokumen")))];
      const fileDipilih = bacaFileDipilih(req.body?.file_dipilih, daftarId);

      await siapkanTabel(pool);
      client = await pool.connect();
      await client.query("BEGIN");

      const termin = await client.query(
        `
          SELECT t.id, t.nama_termin, t.proyek_klien_id, pk.proyek_id, p.nama_proyek
          FROM public.proyek_klien_termin t
          JOIN public.proyek_klien pk ON pk.id = t.proyek_klien_id
          JOIN public.proyek p ON p.id = pk.proyek_id
          WHERE t.id = $1
          FOR UPDATE OF t
        `,
        [terminId]
      );
      if (!termin.rowCount) throw gagal("Termin tidak ditemukan.", 404);
      const { proyek_klien_id: proyekKlienId, nama_termin: namaTermin, proyek_id: proyekId, nama_proyek: namaProyek } = termin.rows[0];

      if (daftarId.length) {
        const sah = await client.query(
          `SELECT COUNT(*)::int AS jumlah FROM public.proyek_klien_syarat_dokumen
           WHERE proyek_klien_id = $1 AND master_dokumen_id = ANY($2::bigint[])`,
          [proyekKlienId, daftarId]
        );
        if (sah.rows[0].jumlah !== daftarId.length) {
          throw gagal("Syarat dokumen termin harus dipilih dari Syarat Dokumen proyek. Muat ulang halaman lalu coba lagi.", 409);
        }
      }

      // File yang dipilih harus milik klien ini, berkode sama dengan syaratnya, dan punya file.
      if (fileDipilih?.size) {
        const pasangan = [...fileDipilih].flatMap(([masterId, ids]) => ids.map(id => [masterId, id]));
        const { rows: [cek] } = await client.query(
          `
            SELECT COUNT(*)::int AS jumlah
            FROM UNNEST($2::bigint[], $3::bigint[]) AS pilih(master_dokumen_id, dokumen_id)
            JOIN public.master_dokumen md ON md.id = pilih.master_dokumen_id
            JOIN public.proyek_klien_dokumen d ON d.id = pilih.dokumen_id
            WHERE d.proyek_klien_id = $1
              AND d.path_file IS NOT NULL
              AND (
                LOWER(BTRIM(d.nama_dokumen)) = LOWER(BTRIM(md.kode))
                OR LOWER(BTRIM(d.nama_dokumen)) LIKE LOWER(BTRIM(md.kode)) || ' - %'
              )
          `,
          [proyekKlienId, pasangan.map(p => p[0]), pasangan.map(p => p[1])]
        );
        if (cek.jumlah !== pasangan.length) {
          throw gagal("File yang dipilih tidak cocok dengan dokumen syaratnya atau sudah dihapus. Muat ulang halaman lalu coba lagi.", 409);
        }
      }

      // Untuk log: kode syarat beserta file yang dipilih, mis. "BAST (bast-2.pdf), SPH".
      const kodeTermin = async () => (await client.query(
        `SELECT md.kode ||
                COALESCE(' (' || STRING_AGG(d.nama_file_asli, ', ' ORDER BY d.id) || ')', '') AS kode
         FROM public.proyek_klien_termin_syarat_dokumen ts
         JOIN public.master_dokumen md ON md.id = ts.master_dokumen_id
         LEFT JOIN public.proyek_klien_termin_syarat_file f
           ON f.termin_id = ts.termin_id AND f.master_dokumen_id = ts.master_dokumen_id
         LEFT JOIN public.proyek_klien_dokumen d ON d.id = f.proyek_klien_dokumen_id
         WHERE ts.termin_id = $1
         GROUP BY md.kode, md.flag
         ORDER BY md.flag, md.kode`,
        [terminId]
      )).rows;
      const lama = await kodeTermin();

      await client.query(
        `DELETE FROM public.proyek_klien_termin_syarat_dokumen
         WHERE termin_id = $1 AND NOT (master_dokumen_id = ANY($2::bigint[]))`,
        [terminId, daftarId]
      );
      if (daftarId.length) {
        await client.query(
          `INSERT INTO public.proyek_klien_termin_syarat_dokumen (termin_id, proyek_klien_id, master_dokumen_id)
           SELECT $1, $2, UNNEST($3::bigint[])
           ON CONFLICT (termin_id, master_dokumen_id) DO NOTHING`,
          [terminId, proyekKlienId, daftarId]
        );
      }

      if (fileDipilih) {
        await client.query("DELETE FROM public.proyek_klien_termin_syarat_file WHERE termin_id = $1", [terminId]);
        const pasangan = [...fileDipilih].flatMap(([masterId, ids]) => ids.map(id => [masterId, id]));
        if (pasangan.length) {
          await client.query(
            `INSERT INTO public.proyek_klien_termin_syarat_file (termin_id, master_dokumen_id, proyek_klien_dokumen_id)
             SELECT $1, pilih.master_dokumen_id, pilih.dokumen_id
             FROM UNNEST($2::bigint[], $3::bigint[]) AS pilih(master_dokumen_id, dokumen_id)`,
            [terminId, pasangan.map(p => p[0]), pasangan.map(p => p[1])]
          );
        }
      }

      const baru = await kodeTermin();
      if (teksSyarat(lama) !== teksSyarat(baru)) {
        await simpanActivityLog(client, {
          ...getActivityUser(req),
          aktivitas: "UPDATE",
          modul: "PROYEK",
          entity_id: proyekId,
          entity_nama: namaProyek,
          field_name: `SYARAT DOKUMEN TERMIN KLIEN #${terminId}`,
          nilai_lama: teksSyarat(lama),
          nilai_baru: teksSyarat(baru),
          deskripsi: `Memperbarui syarat dokumen ${namaTermin || "termin"} pada proyek ${namaProyek}`
        });
      }

      const hasil = await dataSyarat(client, proyekKlienId);
      await client.query("COMMIT");
      return res.json({ message: "Syarat dokumen termin disimpan.", ...hasil });
    } catch (error) {
      if (client) await client.query("ROLLBACK").catch(() => {});
      if (!error.status) console.error("ERROR SIMPAN SYARAT DOKUMEN TERMIN:", error);
      return res.status(error.status || 500).json({
        error: error.status ? error.message : "Gagal menyimpan syarat dokumen termin."
      });
    } finally {
      client?.release();
    }
  });
};
