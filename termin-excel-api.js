const { createHash } = require("node:crypto");
const multer = require("multer");
const { runExcel } = require("./timeline-excel");
const { simpanActivityLog } = require("./activity-log");
const { statusTerminKlien } = require("./termin-klien-status");

const sumberTermin = {
  klien: { tabel: "proyek_klien_termin", relasi: "proyek_klien", fk: "proyek_klien_id" },
  partner: { tabel: "proyek_partner_termin", relasi: "proyek_partner", fk: "proyek_partner_id" }
};
const statusTermin = new Map([
  ["belum dibayar", "Belum Dibayar"], ["proses", "Proses"],
  ["dibayar", "Dibayar"], ["sudah dibayar", "Dibayar"]
]);
const batasFile = 10 * 1024 * 1024;
const bacaFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: batasFile, files: 1, fields: 0 }
}).single("file");

function idValid(value) {
  return /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;
}

function dataPembayaran(row) {
  return {
    status_pembayaran: row.status_pembayaran,
    tanggal_jatuh_tempo: row.tanggal_jatuh_tempo || null,
    tanggal_bayar: row.tanggal_bayar || null,
    syarat_pembayaran: row.syarat_pembayaran?.trim() || null
  };
}

function versiTermin(sumber, relasiId, row) {
  return createHash("sha256")
    .update(JSON.stringify([sumber, relasiId, String(row.id), dataPembayaran(row)]))
    .digest("hex");
}

async function bacaTermin(db, req, ids) {
  const { sumber, relasiId } = req.params;
  const { tabel, relasi, fk } = sumberTermin[sumber];
  const params = ids ? [req.proyekId, relasiId, ids] : [req.proyekId, relasiId];
  const { rows } = await db.query(`
    SELECT t.id::text AS id, t.nama_termin, t.persentase, t.nominal, t.status_pembayaran,
           (to_jsonb(t) ->> 'tanggal_req_inv') AS tanggal_req_inv,
           TO_CHAR(t.tanggal_jatuh_tempo::date, 'YYYY-MM-DD') AS tanggal_jatuh_tempo,
           TO_CHAR(t.tanggal_bayar::date, 'YYYY-MM-DD') AS tanggal_bayar,
           t.syarat_pembayaran, p.nama_proyek
    FROM public.${tabel} t
    JOIN public.${relasi} r ON r.id = t.${fk}
    JOIN public.proyek p ON p.id = r.proyek_id
    WHERE p.id = $1 AND r.id = $2 ${ids ? "AND t.id = ANY($3::bigint[])" : ""}
    ORDER BY t.id
    ${ids ? "FOR UPDATE OF t" : "LIMIT 2001"}
  `, params);
  return rows;
}

function kirimError(res, error, pesan) {
  if (!error.status) console.error(pesan, error);
  return res.status(error.status || 500).json({ error: error.status ? error.message : pesan });
}

module.exports = function terminExcelApi(app, pool, validasiAksesProyek, getActivityUser, tanggalTerminValid) {
  const route = "/api/proyek/:proyekId/termin-excel/:sumber/:relasiId";

  function validasiRelasi(req, res, next) {
    if (!Object.hasOwn(sumberTermin, req.params.sumber) || !idValid(req.params.relasiId)) {
      return res.status(400).json({ error: "Klien atau partner termin tidak valid." });
    }
    res.set("Cache-Control", "no-store");
    return next();
  }

  app.get(route, validasiAksesProyek, validasiRelasi, async (req, res) => {
    try {
      const { sumber, relasiId } = req.params;
      const rows = await bacaTermin(pool, req);
      if (!rows.length) return res.status(404).json({ error: "Belum ada termin pada bagian ini." });
      if (rows.length > 2000 || rows.some(row => Object.values(row).some(value => typeof value === "string" && value.length > 32767))) {
        return res.status(422).json({ error: "Data termin melebihi batas template Excel." });
      }
      const workbook = await runExcel("export-termin", {
        rows: rows.map(row => ({ ...row, versi: versiTermin(sumber, relasiId, row) }))
      });
      if (workbook.length > batasFile) return res.status(422).json({ error: "Data termin melebihi batas 10 MB." });
      return res.attachment(`termin-${sumber}-${relasiId}.xlsx`).send(workbook);
    } catch (error) {
      return kirimError(res, error, "Gagal mengunduh data termin.");
    }
  });

  app.post(route, validasiAksesProyek, validasiRelasi, (req, res, next) => {
    bacaFile(req, res, error => {
      if (error || !req.file || !/\.xlsx$/i.test(req.file.originalname)) {
        return res.status(400).json({ error: "Pilih satu file Excel .xlsx dengan ukuran maksimal 10 MB." });
      }
      return next();
    });
  }, async (req, res) => {
    let client;
    try {
      const { sumber, relasiId } = req.params;
      const rows = await runExcel("import-termin", req.file.buffer);
      const ids = new Set();
      for (const row of rows) {
        if (!idValid(row.id) || ids.has(row.id) || !/^[a-f0-9]{64}$/.test(row.versi)) {
          return res.status(400).json({ error: `Baris ${row.baris}: ID Termin atau Versi Data tidak valid atau berulang.` });
        }
        if (!tanggalTerminValid(row.tanggal_jatuh_tempo || null) || !tanggalTerminValid(row.tanggal_bayar || null)) {
          return res.status(400).json({ error: `Baris ${row.baris}: tanggal tidak valid.` });
        }
        if (row.syarat_pembayaran.includes("\0")) {
          return res.status(400).json({ error: `Baris ${row.baris}: Syarat Pembayaran mengandung karakter tidak valid.` });
        }
        ids.add(row.id);
      }

      client = await pool.connect();
      await client.query("BEGIN");
      const tersimpan = await bacaTermin(client, req, [...ids]);
      const menurutId = new Map(tersimpan.map(row => [row.id, row]));
      const perubahan = [];

      for (const row of rows) {
        const lama = menurutId.get(row.id);
        if (!lama) {
          throw Object.assign(new Error(`Baris ${row.baris}: termin tidak ditemukan pada bagian ini.`), { status: 400 });
        }
        const status = row.status_pembayaran;
        // Termin klien: status otomatis dari tanggal (kolom Status di Excel diabaikan).
        const statusBaru = sumber === "klien"
          ? statusTerminKlien({
              tanggal_req_inv: lama.tanggal_req_inv,
              tanggal_jatuh_tempo: row.tanggal_jatuh_tempo || null,
              tanggal_bayar: row.tanggal_bayar || null
            })
          : !status || status === lama.status_pembayaran?.trim()
            ? lama.status_pembayaran
            : statusTermin.get(status.toLowerCase().replace(/\s+/g, " "));
        if (statusBaru === undefined) {
          throw Object.assign(new Error(`Baris ${row.baris}: pilih status Belum Dibayar, Proses, atau Dibayar.`), { status: 400 });
        }
        const baru = dataPembayaran({ ...row, status_pembayaran: statusBaru });
        if (JSON.stringify(baru) === JSON.stringify(dataPembayaran(lama))) continue;
        if (row.versi !== versiTermin(sumber, relasiId, lama)) {
          throw Object.assign(new Error(`Baris ${row.baris}: data termin sudah berubah. Unduh ulang Excel sebelum mengunggah perubahan.`), { status: 409 });
        }
        perubahan.push({ id: row.id, ...baru });
      }

      if (perubahan.length) {
        await client.query(`
          UPDATE public.${sumberTermin[sumber].tabel} t
          SET status_pembayaran = baru.status_pembayaran, tanggal_jatuh_tempo = baru.tanggal_jatuh_tempo,
              tanggal_bayar = baru.tanggal_bayar, syarat_pembayaran = baru.syarat_pembayaran,
              updated_at = CURRENT_TIMESTAMP
          FROM jsonb_to_recordset($1::jsonb) AS baru(id bigint, status_pembayaran text,
            tanggal_jatuh_tempo date, tanggal_bayar date, syarat_pembayaran text)
          WHERE t.id = baru.id
        `, [JSON.stringify(perubahan)]);
        await simpanActivityLog(client, {
          ...getActivityUser(req), aktivitas: "UPDATE", modul: "PROYEK",
          entity_id: req.proyekId, entity_nama: tersimpan[0].nama_proyek,
          field_name: `TERMIN ${sumber.toUpperCase()}`,
          deskripsi: `Memperbarui ${perubahan.length} termin ${sumber} melalui Excel`
        });
      }
      await client.query("COMMIT");
      return res.json({ diperbarui: perubahan.length });
    } catch (error) {
      if (client) await client.query("ROLLBACK").catch(() => {});
      return kirimError(res, error, "Gagal memperbarui termin dari Excel.");
    } finally {
      client?.release();
    }
  });
};
