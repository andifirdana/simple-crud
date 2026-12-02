"use strict";

const { halamanFinance, userAdalahFinance } = require("./akses-finance");

// ======================================================
// MASTER MENU (tabel public.master_menu)
// GET    /api/master-menu        : daftar menu (wajib login)
// POST   /api/master-menu        : tambah menu (admin)
// PUT    /api/master-menu/:id    : ubah menu (admin)
// DELETE /api/master-menu/:id    : hapus menu (admin)
//
// HAK AKSES (tabel public.master_menu_hak_akses, dibuat otomatis)
// - Satu menu dapat diberi beberapa role.
// - Menu tanpa hak akses = dapat dibuka semua role (perilaku lama).
// - Admin / administrator selalu dapat membuka semua menu.
// - Dipakai untuk menyaring sidebar (/api/menu) dan membuka halaman .html.
// ======================================================

const STATUS_MENU = ["Aktif", "Nonaktif"];
const KUNCI_KODE_MENU = "master_menu.kode_menu";
const ROLE_BAWAAN = "PIC"; // role default session saat pic.role kosong
// Sama dengan pilihan role bawaan di halaman Master PIC (public/pic.js).
const ROLE_PILIHAN_PIC = ["PIC", "admin", "Legal", "Finance"];
const MAKS_ROLE = 30;
const TTL_ATURAN_MS = 15000;

const gagal = (message, status = 400) => Object.assign(new Error(message), { status });
const kunciRole = role => String(role ?? "").trim().toLowerCase();

function adminMenu(user) {
  const role = kunciRole(user?.role);
  return role === "admin" || role === "administrator";
}

const roleUser = user => kunciRole(user?.role || ROLE_BAWAAN);

function teks(nilai, label, max, wajib = false) {
  if (nilai === undefined || nilai === null) nilai = "";
  if (typeof nilai === "number") nilai = String(nilai);
  if (typeof nilai !== "string" || /[\x00-\x1f\x7f]/.test(nilai)) {
    throw gagal(`${label} harus berupa teks.`);
  }
  const hasil = nilai.trim();
  if (wajib && !hasil) throw gagal(`${label} wajib diisi.`);
  if (hasil.length > max) throw gagal(`${label} maksimal ${max} karakter.`);
  return hasil;
}

function bilangan(nilai, label, { min = 0, max = 9999 } = {}) {
  if (nilai === undefined || nilai === null || nilai === "") return null;
  const angka = typeof nilai === "string" && /^\s*\d+\s*$/.test(nilai) ? Number(nilai) : nilai;
  if (!Number.isSafeInteger(angka) || angka < min || angka > max) {
    throw gagal(`${label} harus bilangan bulat ${min}–${max}.`);
  }
  return angka;
}

function daftarHakAkses(nilai) {
  if (nilai === undefined || nilai === null || nilai === "") return [];
  if (!Array.isArray(nilai)) throw gagal("Hak Akses harus berupa daftar role.");
  if (nilai.length > MAKS_ROLE) throw gagal(`Hak Akses maksimal ${MAKS_ROLE} role.`);
  const hasil = new Map();
  for (const item of nilai) {
    const role = teks(item, "Role pada Hak Akses", 50, true);
    // Akses admin, Legal, dan Finance ditentukan oleh aturan role.
    if (adminMenu({ role }) || kunciRole(role) === "legal" || userAdalahFinance({ role })) continue;
    if (!hasil.has(kunciRole(role))) hasil.set(kunciRole(role), role);
  }
  return [...hasil.values()];
}

function nilaiMenu(body = {}) {
  const nama_menu = teks(body.nama_menu, "Nama Menu", 100, true);
  const kode_menu = teks(body.kode_menu, "Kode Menu", 100, true);
  if (!/^[A-Za-z0-9_.-]+$/.test(kode_menu)) {
    throw gagal("Kode Menu hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung tanpa spasi.");
  }

  const url = teks(body.url, "URL", 255);
  if (url && !/^\/(?!\/)\S*$/.test(url)) {
    throw gagal("URL harus berupa alamat halaman internal yang diawali \"/\", contoh /dashboard.html.");
  }

  const status = teks(body.status, "Status", 20) || "Aktif";
  if (!STATUS_MENU.includes(status)) throw gagal(`Status harus ${STATUS_MENU.join(" atau ")}.`);

  return {
    nama_menu,
    kode_menu,
    url: url || null,
    icon: teks(body.icon, "Icon", 100) || null,
    parent_id: bilangan(body.parent_id, "Parent Menu", { min: 1, max: Number.MAX_SAFE_INTEGER }),
    urutan: bilangan(body.urutan, "Urutan"),
    status,
    group_menu: teks(body.group_menu, "Group Menu", 100) || null,
    hak_akses: daftarHakAkses(body.hak_akses)
  };
}

function idDariParam(param) {
  if (!/^[1-9]\d{0,15}$/.test(String(param))) throw gagal("ID menu tidak valid.", 404);
  const id = Number(param);
  if (!Number.isSafeInteger(id)) throw gagal("ID menu tidak valid.", 404);
  return id;
}

// ---------------- Tabel hak akses ----------------

let tabelAksesSiap = null;

function siapkanTabelAkses(pool) {
  tabelAksesSiap ??= pool.query(`
    CREATE TABLE IF NOT EXISTS public.master_menu_hak_akses (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      menu_id bigint NOT NULL REFERENCES public.master_menu(id) ON DELETE CASCADE,
      role text NOT NULL CHECK (BTRIM(role) <> ''),
      created_at timestamptz NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS master_menu_hak_akses_menu_role_uq
      ON public.master_menu_hak_akses (menu_id, LOWER(BTRIM(role)));
  `).catch(error => {
    tabelAksesSiap = null;
    throw error;
  });
  return tabelAksesSiap;
}

async function simpanHakAkses(db, menuId, roles) {
  await db.query("DELETE FROM public.master_menu_hak_akses WHERE menu_id = $1", [menuId]);
  if (roles.length) {
    await db.query(
      `INSERT INTO public.master_menu_hak_akses (menu_id, role)
       SELECT $1, UNNEST($2::text[])`,
      [menuId, roles]
    );
  }
}

// ---------------- Aturan akses (cache singkat) ----------------

let cacheAturan = null;
const hapusCacheAturan = () => { cacheAturan = null; };

async function muatAturan(pool) {
  if (cacheAturan && cacheAturan.berlaku > Date.now()) return cacheAturan.data;
  await siapkanTabelAkses(pool);
  const { rows } = await pool.query(`
    SELECT m.id, m.nama_menu, m.url, m.status, m.group_menu, m.urutan,
           COALESCE(ARRAY_AGG(a.role ORDER BY a.role) FILTER (WHERE a.role IS NOT NULL), '{}') AS hak_akses
      FROM public.master_menu m
      LEFT JOIN public.master_menu_hak_akses a ON a.menu_id = m.id
     GROUP BY m.id
  `);
  const data = new Map(rows.map(row => [Number(row.id), row]));
  cacheAturan = { data, berlaku: Date.now() + TTL_ATURAN_MS };
  return data;
}

function bolehMembuka(user, hakAkses) {
  if (adminMenu(user)) return true;
  if (!hakAkses?.length) return true;
  const role = roleUser(user);
  return hakAkses.some(item => kunciRole(item) === role);
}

const pathUrl = url => {
  const bersih = String(url || "").trim().split(/[?#]/)[0].toLowerCase();
  if (!bersih) return "";
  return bersih.startsWith("/") ? bersih : `/${bersih}`;
};

/** Saring daftar menu sidebar sesuai role user. Menu tanpa id (menu tambahan sistem) dibiarkan. */
async function saringMenuSesuaiAkses(pool, user, menus) {
  if (adminMenu(user)) return menus;
  const aturan = await muatAturan(pool);
  return menus.filter(menu => {
    const id = Number(menu.id);
    if (!Number.isSafeInteger(id) || !aturan.has(id)) return true;
    return bolehMembuka(user, aturan.get(id).hak_akses);
  });
}

/**
 * Cek apakah user boleh membuka halaman (path .html).
 * Halaman yang tidak terdaftar di master_menu tidak dibatasi.
 * Jika URL dipakai beberapa menu, cukup salah satu menu yang mengizinkan.
 */
async function cekAksesHalaman(pool, user, path) {
  if (adminMenu(user)) return { boleh: true };
  const target = pathUrl(path);
  if (userAdalahFinance(user)) return { boleh: halamanFinance.has(target) };
  const aturan = await muatAturan(pool);
  const cocok = [...aturan.values()].filter(menu => pathUrl(menu.url) === target);
  if (!cocok.length || cocok.some(menu => bolehMembuka(user, menu.hak_akses))) return { boleh: true };

  const alternatif = [...aturan.values()]
    .filter(menu => menu.status === "Aktif" && pathUrl(menu.url) && pathUrl(menu.url) !== target &&
      bolehMembuka(user, menu.hak_akses))
    .sort((a, b) => (a.group_menu === "Overview" ? 0 : 1) - (b.group_menu === "Overview" ? 0 : 1) ||
      (a.urutan ?? 9999) - (b.urutan ?? 9999) || a.id - b.id)[0];
  return { boleh: false, menu: cocok[0], alternatif };
}

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function halamanAksesDitolak({ menu, alternatif }, user) {
  const tujuan = alternatif ? pathUrl(alternatif.url) : null;
  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Akses Ditolak - Bisboard</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;box-sizing:border-box;
    background:#f4f7fe;color:#2b3674;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
  main{width:min(460px,100%);padding:32px 28px;border:1px solid #e6eaf5;border-radius:18px;background:#fff;
    box-shadow:0 10px 30px rgba(27,37,89,.08);text-align:center;box-sizing:border-box}
  .ikon{display:grid;place-items:center;width:56px;height:56px;margin:0 auto 14px;border-radius:50%;background:#ffeded;color:#d92d4c;font-size:26px;font-weight:800}
  h1{margin:0 0 8px;color:#1b2559;font-size:22px} p{margin:0 0 20px;color:#6b7899;line-height:1.5}
  .aksi{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
  a,button{display:inline-flex;align-items:center;min-height:42px;padding:0 18px;border-radius:10px;font:inherit;font-size:14px;font-weight:650;text-decoration:none;cursor:pointer}
  a{background:#5b4fe0;color:#fff;border:1px solid #5b4fe0} button{background:#fff;color:#5b4fe0;border:1px solid #c9c3fb}
</style></head>
<body><main>
  <div class="ikon" aria-hidden="true">!</div>
  <h1>Akses ditolak</h1>
  <p>Role <strong>${escapeHtml(user?.role || ROLE_BAWAAN)}</strong> tidak memiliki hak akses ke menu
    <strong>${escapeHtml(menu?.nama_menu || "ini")}</strong>. Hubungi admin jika Anda memerlukan akses.</p>
  <div class="aksi">
    ${tujuan ? `<a href="${escapeHtml(tujuan)}">Buka ${escapeHtml(alternatif.nama_menu)}</a>` : ""}
    <button type="button" id="keluar">Logout</button>
  </div>
</main>
<script>
document.getElementById("keluar").addEventListener("click", async () => {
  try { await fetch("/api/logout", { method: "POST" }); } finally { location.href = "/login.html"; }
});
</script></body></html>`;
}

/** Middleware untuk permintaan halaman .html (dipasang setelah cek login). */
function middlewareAksesHalaman(pool) {
  return async (req, res, next) => {
    if (!req.session?.user || !req.path.toLowerCase().endsWith(".html")) return next();
    // Role Legal dan Finance sudah dibatasi aturan khusus di server.js.
    if (kunciRole(req.session.user.role) === "legal" || userAdalahFinance(req.session.user)) return next();
    try {
      const hasil = await cekAksesHalaman(pool, req.session.user, req.path);
      if (hasil.boleh) return next();
      res.setHeader("Cache-Control", "no-store");
      return res.status(403).type("html").send(halamanAksesDitolak(hasil, req.session.user));
    } catch (error) {
      // Tabel hak akses belum bisa dibaca: perilaku lama (tanpa pembatasan) tetap berjalan.
      console.error("ERROR CEK HAK AKSES HALAMAN:", error);
      return next();
    }
  };
}

// ---------------- Query master menu ----------------

async function cekKodeUnik(db, kode, kecualiId = null) {
  const { rows } = await db.query(
    `SELECT id FROM public.master_menu
      WHERE LOWER(BTRIM(kode_menu)) = LOWER($1) AND ($2::bigint IS NULL OR id <> $2)
      LIMIT 1`,
    [kode, kecualiId]
  );
  if (rows.length) throw gagal(`Kode Menu "${kode}" sudah dipakai menu lain.`, 409);
}

async function cekParent(db, parentId, idMenu = null) {
  if (parentId === null) return;
  if (idMenu !== null && parentId === idMenu) throw gagal("Menu tidak boleh menjadi parent dirinya sendiri.");

  const { rows } = await db.query(
    `WITH RECURSIVE leluhur AS (
       SELECT id, parent_id, 1 AS kedalaman FROM public.master_menu WHERE id = $1
       UNION ALL
       SELECT m.id, m.parent_id, l.kedalaman + 1
         FROM public.master_menu m JOIN leluhur l ON m.id = l.parent_id
        WHERE l.kedalaman < 50
     )
     SELECT id FROM leluhur`,
    [parentId]
  );
  if (!rows.length) throw gagal("Parent Menu tidak ditemukan.");
  if (idMenu !== null && rows.some(row => Number(row.id) === idMenu)) {
    throw gagal("Parent Menu tidak boleh berasal dari sub menu milik menu ini sendiri.");
  }
}

async function urutanBerikutnya(db, groupMenu) {
  const { rows } = await db.query(
    `SELECT COALESCE(MAX(urutan), 0) + 1 AS urutan FROM public.master_menu
      WHERE COALESCE(group_menu, '') = COALESCE($1, '')`,
    [groupMenu]
  );
  return Math.min(Number(rows[0].urutan) || 1, 9999);
}

const pilihMenu = `
  SELECT m.id, m.nama_menu, m.kode_menu, m.url, m.icon, m.parent_id, m.urutan,
         m.status, m.created_at, m.updated_at, m.group_menu,
         p.nama_menu AS nama_parent,
         COALESCE((SELECT ARRAY_AGG(a.role ORDER BY LOWER(a.role))
                     FROM public.master_menu_hak_akses a WHERE a.menu_id = m.id), '{}') AS hak_akses
    FROM public.master_menu m
    LEFT JOIN public.master_menu p ON p.id = m.parent_id`;

async function ambilMenu(db, id) {
  const { rows } = await db.query(`${pilihMenu} WHERE m.id = $1`, [id]);
  return rows[0] ? normalisasi(rows[0]) : null;
}

function normalisasi(row) {
  return {
    ...row,
    id: Number(row.id),
    parent_id: row.parent_id === null ? null : Number(row.parent_id),
    urutan: row.urutan === null ? null : Number(row.urutan),
    hak_akses: Array.isArray(row.hak_akses) ? row.hak_akses : []
  };
}

/**
 * Daftar role mengikuti halaman Master PIC: semua role yang tersimpan di tabel pic
 * ditambah role bawaan PIC, admin, Legal, dan Finance (bawaan hanya ditambahkan jika belum ada,
 * tanpa membedakan huruf besar/kecil). Role yang sudah dipakai di hak akses ikut dimuat.
 */
async function daftarRole(db, menus) {
  const { rows } = await db.query(
    `SELECT DISTINCT BTRIM(role::text) AS role FROM public.pic
      WHERE role IS NOT NULL AND BTRIM(role::text) <> ''`
  );
  const semua = new Map();
  const tambah = role => {
    const kunci = kunciRole(role);
    if (kunci && !semua.has(kunci)) semua.set(kunci, String(role).trim());
  };
  rows.forEach(row => tambah(row.role));
  ROLE_PILIHAN_PIC.forEach(tambah);
  menus.flatMap(m => m.hak_akses).forEach(tambah);
  return [...semua.values()]
    .sort((a, b) => a.localeCompare(b, "id"))
    .map(role => ({
      role,
      terkunci: adminMenu({ role }) ? "admin" : ["legal", "finance"].find(kunci => kunci === kunciRole(role)) ?? null
    }));
}

function pesanDatabase(error) {
  if (error.status) return error;
  if (error.code === "23505") return gagal("Data menu bentrok dengan menu lain (nilai unik sudah dipakai).", 409);
  if (error.code === "23503") return gagal("Menu masih direferensikan data lain atau Parent Menu tidak valid.", 409);
  if (error.code === "22001") return gagal("Salah satu isian terlalu panjang untuk kolom database.");
  return error;
}

async function transaksi(pool, kerja) {
  await siapkanTabelAkses(pool);
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [KUNCI_KODE_MENU]);
    const hasil = await kerja(db);
    await db.query("COMMIT");
    return hasil;
  } catch (error) {
    await db.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    db.release();
    hapusCacheAturan();
  }
}

function daftarRuteMasterMenu(app, pool, wajibLogin) {
  const wajibAdmin = (req, res, next) => adminMenu(req.session?.user)
    ? next()
    : res.status(403).json({ error: "Hanya admin yang dapat mengelola Master Menu." });

  const tangani = (label, kerja) => async (req, res) => {
    try {
      await kerja(req, res);
    } catch (asli) {
      const error = pesanDatabase(asli);
      if (error.status) return res.status(error.status).json({ error: error.message });
      console.error(`ERROR ${label} MASTER MENU:`, asli);
      return res.status(500).json({ error: `Gagal ${label.toLowerCase()} master menu.` });
    }
  };

  app.get("/api/master-menu", wajibLogin, tangani("MENGAMBIL", async (req, res) => {
    await siapkanTabelAkses(pool);
    const { rows } = await pool.query(
      `${pilihMenu}
        ORDER BY
          CASE WHEN m.group_menu = 'Overview' THEN 1 WHEN m.group_menu = 'Master Data' THEN 2 ELSE 99 END,
          COALESCE(m.group_menu, '') ASC, m.urutan ASC NULLS LAST, m.id ASC`
    );
    const data = rows.map(normalisasi);
    const bisaKelola = adminMenu(req.session.user);
    res.json({
      data,
      bisa_kelola: bisaKelola,
      status: STATUS_MENU,
      role: bisaKelola ? await daftarRole(pool, data) : []
    });
  }));

  app.post("/api/master-menu", wajibLogin, wajibAdmin, tangani("MENAMBAH", async (req, res) => {
    const menu = nilaiMenu(req.body);
    const data = await transaksi(pool, async db => {
      await cekKodeUnik(db, menu.kode_menu);
      await cekParent(db, menu.parent_id);
      if (menu.urutan === null) menu.urutan = await urutanBerikutnya(db, menu.group_menu);
      const { rows } = await db.query(
        `INSERT INTO public.master_menu
           (nama_menu, kode_menu, url, icon, parent_id, urutan, status, group_menu, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
         RETURNING id`,
        [menu.nama_menu, menu.kode_menu, menu.url, menu.icon, menu.parent_id, menu.urutan, menu.status, menu.group_menu]
      );
      const id = Number(rows[0].id);
      await simpanHakAkses(db, id, menu.hak_akses);
      return ambilMenu(db, id);
    });
    res.status(201).json({ message: "Menu berhasil ditambahkan.", data });
  }));

  app.put("/api/master-menu/:id", wajibLogin, wajibAdmin, tangani("MENGUBAH", async (req, res) => {
    const id = idDariParam(req.params.id);
    const menu = nilaiMenu(req.body);
    const data = await transaksi(pool, async db => {
      const lama = await db.query("SELECT urutan FROM public.master_menu WHERE id = $1 FOR UPDATE", [id]);
      if (!lama.rows.length) throw gagal("Menu tidak ditemukan.", 404);
      await cekKodeUnik(db, menu.kode_menu, id);
      await cekParent(db, menu.parent_id, id);
      if (menu.urutan === null) menu.urutan = lama.rows[0].urutan;
      await db.query(
        `UPDATE public.master_menu
            SET nama_menu = $1, kode_menu = $2, url = $3, icon = $4, parent_id = $5,
                urutan = $6, status = $7, group_menu = $8, updated_at = NOW()
          WHERE id = $9`,
        [menu.nama_menu, menu.kode_menu, menu.url, menu.icon, menu.parent_id, menu.urutan, menu.status, menu.group_menu, id]
      );
      await simpanHakAkses(db, id, menu.hak_akses);
      return ambilMenu(db, id);
    });
    res.json({ message: "Menu berhasil diperbarui.", data });
  }));

  app.delete("/api/master-menu/:id", wajibLogin, wajibAdmin, tangani("MENGHAPUS", async (req, res) => {
    const id = idDariParam(req.params.id);
    await transaksi(pool, async db => {
      const anak = await db.query(
        "SELECT nama_menu FROM public.master_menu WHERE parent_id = $1 ORDER BY urutan, id LIMIT 3",
        [id]
      );
      if (anak.rows.length) {
        throw gagal(`Menu masih menjadi parent dari: ${anak.rows.map(r => r.nama_menu).join(", ")}. Pindahkan atau hapus sub menu terlebih dahulu.`, 409);
      }
      await db.query("DELETE FROM public.master_menu_hak_akses WHERE menu_id = $1", [id]);
      const hapus = await db.query("DELETE FROM public.master_menu WHERE id = $1", [id]);
      if (!hapus.rowCount) throw gagal("Menu tidak ditemukan.", 404);
    });
    res.json({ message: "Menu berhasil dihapus." });
  }));
}

module.exports = daftarRuteMasterMenu;
module.exports.nilaiMenu = nilaiMenu;
module.exports.saringMenuSesuaiAkses = saringMenuSesuaiAkses;
module.exports.middlewareAksesHalaman = middlewareAksesHalaman;
module.exports.cekAksesHalaman = cekAksesHalaman;
