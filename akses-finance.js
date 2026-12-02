"use strict";

const halamanPendapatan2 = "/pendapatan2.html";
const halamanInvoice = "/invoice.html";
const menuFinance = [
  { nama_menu: "Pendapatan 2", kode_menu: "pendapatan2", url: halamanPendapatan2, group_menu: "Keuangan" },
  { nama_menu: "Request Invoice", kode_menu: "invoice", url: halamanInvoice, group_menu: "Keuangan" }
];
const halamanFinance = new Set(menuFinance.map(menu => menu.url));

const aksesBacaFinance = new Set([
  ...halamanFinance, "/sidebar.html", "/style.css", "/layout.js", "/sidebar.js", "/images/favicon.png",
  "/pendapatan.js", "/pendapatan2.css", "/proyeksi-pendapatan.css", "/invoice.js", "/invoice.css",
  "/api/me", "/api/menu", "/api/pendapatan/detail", "/api/pendapatan/sewa/detail", "/api/invoice"
]);
const tambahTermin = /^\/api\/pendapatan\/proyek\/[1-9]\d*\/klien\/[1-9]\d*\/termin$/;
const editTermin = /^\/api\/pendapatan\/proyek\/[1-9]\d*\/(?:reguler|sewa)\/[1-9]\d*\/termin$/;
const editSyarat = /^\/api\/pendapatan\/proyek\/[1-9]\d*\/(?:reguler|sewa)\/[1-9]\d*\/syarat-pembayaran$/;
const fileInvoice = /^\/api\/invoice\/termin\/[1-9]\d*\/file$/;
const tanggalInvoice = /^\/api\/invoice\/termin\/[1-9]\d*\/tanggal$/;
const dokumenInvoice = /^\/api\/invoice\/dokumen\/[1-9]\d*\/file$/;

function userAdalahFinance(user) {
  return String(user?.role ?? "").trim().toLowerCase() === "finance";
}

function batasiAksesFinance(req, res, next) {
  if (!userAdalahFinance(req.session?.user)) return next();

  res.setHeader("Cache-Control", "no-store");
  const { method, path } = req;
  const baca = method === "GET" || method === "HEAD";

  if (baca) {
    if (aksesBacaFinance.has(path) || tambahTermin.test(path) || fileInvoice.test(path) || dokumenInvoice.test(path)) {
      return next();
    }
    if (path === "/" || /\.html\/?$/i.test(path)) return res.redirect(halamanPendapatan2);
  }

  if (method === "POST" && (path === "/api/logout" || path === "/api/pendapatan/bulanan/export" ||
    tambahTermin.test(path) || fileInvoice.test(path))) return next();
  if (method === "PUT" && (editTermin.test(path) || tanggalInvoice.test(path))) return next();
  if (method === "PATCH" && (editTermin.test(path) || editSyarat.test(path))) return next();
  if (method === "DELETE" && fileInvoice.test(path)) return next();

  return res.status(403).json({ error: "Role Finance hanya dapat mengakses Pendapatan 2 dan Request Invoice." });
}

module.exports = { halamanPendapatan2, halamanFinance, menuFinance, userAdalahFinance, batasiAksesFinance };
