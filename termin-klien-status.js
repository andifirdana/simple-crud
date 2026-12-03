"use strict";

// =====================================================
// STATUS TERMIN KLIEN OTOMATIS
// Urutan tanggal: Dibuat → Req INV → Tagihan → Bayar.
// Status selalu dihitung dari tanggal yang terisi (yang paling akhir menang):
//   Tanggal Bayar   → Dibayar
//   Tanggal Tagihan → Proses
//   Tanggal Req INV → Req INV
//   (tidak ada)     → Belum Ditagih
// =====================================================

const { simpanActivityLog } = require("./activity-log");

const STATUS_TERMIN_KLIEN = Object.freeze({
  BELUM_DITAGIH: "Belum Ditagih",
  REQ_INV: "Req INV",
  PROSES: "Proses",
  DIBAYAR: "Dibayar"
});

function statusTerminKlien({ tanggal_req_inv, tanggal_jatuh_tempo, tanggal_bayar } = {}) {
  if (tanggal_bayar) return STATUS_TERMIN_KLIEN.DIBAYAR;
  if (tanggal_jatuh_tempo) return STATUS_TERMIN_KLIEN.PROSES;
  if (tanggal_req_inv) return STATUS_TERMIN_KLIEN.REQ_INV;
  return STATUS_TERMIN_KLIEN.BELUM_DITAGIH;
}

// Tanggal hari ini menurut zona waktu operasional (WIB).
function tanggalHariIni() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

let kolomSiap = null;

function siapkanKolomReqInv(pool) {
  kolomSiap ??= pool.query(
    "ALTER TABLE public.proyek_klien_termin ADD COLUMN IF NOT EXISTS tanggal_req_inv date"
  ).catch(error => {
    kolomSiap = null;
    throw error;
  });
  return kolomSiap;
}

function daftarRuteReqInv(app, pool, { wajibLogin, getActivityUser }) {
  // Coba siapkan kolom saat server mulai; bila gagal (mis. izin), endpoint akan mencoba lagi.
  siapkanKolomReqInv(pool).catch(error =>
    console.error("KOLOM tanggal_req_inv BELUM DAPAT DIBUAT:", error.message)
  );

  // Tombol "Req INV": isi Tanggal Req INV dengan tanggal hari ini (sekali saja).
  app.post("/api/proyek/klien/termin/:id/req-inv", wajibLogin, async (req, res) => {
    const id = String(req.params.id ?? "");
    if (!/^[1-9]\d{0,15}$/.test(id)) {
      return res.status(400).json({ error: "ID termin klien tidak valid." });
    }

    let client;
    try {
      await siapkanKolomReqInv(pool);
      client = await pool.connect();
      await client.query("BEGIN");

      const { rows: [termin] } = await client.query(
        `
          SELECT t.id, t.nama_termin, t.status_pembayaran,
                 TO_CHAR(t.tanggal_req_inv, 'YYYY-MM-DD') AS tanggal_req_inv,
                 TO_CHAR(t.tanggal_jatuh_tempo::date, 'YYYY-MM-DD') AS tanggal_jatuh_tempo,
                 TO_CHAR(t.tanggal_bayar::date, 'YYYY-MM-DD') AS tanggal_bayar,
                 pk.proyek_id, p.nama_proyek
          FROM public.proyek_klien_termin t
          JOIN public.proyek_klien pk ON pk.id = t.proyek_klien_id
          JOIN public.proyek p ON p.id = pk.proyek_id
          WHERE t.id = $1
          FOR UPDATE OF t
        `,
        [id]
      );

      if (!termin) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Termin klien tidak ditemukan." });
      }
      if (termin.tanggal_req_inv) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          error: `Req INV sudah dilakukan pada ${termin.tanggal_req_inv}.`,
          tanggal_req_inv: termin.tanggal_req_inv
        });
      }

      const tanggalReqInv = tanggalHariIni();
      const status = statusTerminKlien({ ...termin, tanggal_req_inv: tanggalReqInv });

      await client.query(
        "UPDATE public.proyek_klien_termin SET tanggal_req_inv = $2, status_pembayaran = $3 WHERE id = $1",
        [id, tanggalReqInv, status]
      );

      await simpanActivityLog(client, {
        ...getActivityUser(req),
        aktivitas: "UPDATE",
        modul: "PROYEK",
        entity_id: termin.proyek_id,
        entity_nama: termin.nama_proyek,
        field_name: "TERMIN KLIEN",
        nilai_lama: `${termin.nama_termin || "Termin"} | Status: ${termin.status_pembayaran || "-"} | Tanggal Req INV: -`,
        nilai_baru: `${termin.nama_termin || "Termin"} | Status: ${status} | Tanggal Req INV: ${tanggalReqInv}`,
        deskripsi: `Req INV ${termin.nama_termin || "termin"} pada proyek ${termin.nama_proyek}`
      });

      await client.query("COMMIT");
      return res.json({
        message: "Req INV berhasil.",
        termin: { id: termin.id, tanggal_req_inv: tanggalReqInv, status_pembayaran: status }
      });
    } catch (error) {
      if (client) await client.query("ROLLBACK").catch(() => {});
      console.error("ERROR REQ INV TERMIN KLIEN:", error);
      return res.status(500).json({ error: "Gagal melakukan Req INV." });
    } finally {
      client?.release();
    }
  });
}

module.exports = {
  STATUS_TERMIN_KLIEN,
  statusTerminKlien,
  tanggalHariIni,
  siapkanKolomReqInv,
  daftarRuteReqInv
};
