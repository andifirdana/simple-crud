"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const el = {
    tambah: $("mmTambah"), cari: $("mmCari"), group: $("mmFilterGroup"), status: $("mmFilterStatus"), role: $("mmFilterRole"),
    aksesList: $("mmAksesList"), aksesRingkas: $("mmAksesRingkas"), aksesSemua: $("mmAksesSemua"), aksesKosong: $("mmAksesKosong"),
    reset: $("mmReset"), error: $("mmError"), notice: $("mmNotice"), info: $("mmInfoAkses"),
    body: $("mmBody"), jumlah: $("mmJumlah"), kolomAksi: $("mmKolomAksi"),
    dialog: $("mmDialog"), form: $("mmForm"), judul: $("mmDialogJudul"), sub: $("mmDialogSub"),
    formError: $("mmFormError"), simpan: $("mmSimpan"), datalist: $("mmDaftarGroup"),
    meta: $("mmMeta"), metaId: $("mmMetaId"), metaDibuat: $("mmMetaDibuat"), metaDiubah: $("mmMetaDiubah"),
    hapusDialog: $("mmHapusDialog"), hapusTeks: $("mmHapusTeks"), hapusError: $("mmHapusError"), hapusYa: $("mmHapusYa")
  };

  let menus = [];
  let roles = [];
  let bisaKelola = false;
  let idEdit = null;
  let idHapus = null;
  let sibuk = false;
  let timerNotice;

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmtTanggal = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const tanggal = value => {
    if (!value) return "-";
    const date = new Date(String(value).replace(" ", "T"));
    return Number.isNaN(date.getTime()) ? String(value) : fmtTanggal.format(date);
  };
  const normal = value => String(value ?? "").toLocaleLowerCase("id-ID");

  function tampilkan(elemen, pesan) {
    elemen.textContent = pesan || "";
    elemen.hidden = !pesan;
  }

  function beriNotice(pesan) {
    clearTimeout(timerNotice);
    tampilkan(el.notice, pesan);
    timerNotice = setTimeout(() => tampilkan(el.notice, ""), 4000);
  }

  async function api(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: options.body ? { "Content-Type": "application/json" } : undefined
    });
    const hasil = await response.json().catch(() => null);
    if (response.status === 401) {
      window.location.href = "/login.html";
      throw new Error("Sesi berakhir. Silakan login kembali.");
    }
    if (!response.ok) throw new Error(hasil?.error || `Permintaan gagal (${response.status}).`);
    return hasil;
  }

  // ---------------- Data ----------------

  async function muat() {
    tampilkan(el.error, "");
    try {
      const hasil = await api("/api/master-menu");
      menus = Array.isArray(hasil?.data) ? hasil.data : [];
      bisaKelola = hasil?.bisa_kelola === true;
      roles = (Array.isArray(hasil?.role) ? hasil.role : [])
        .map(r => typeof r === "string" ? { role: r, terkunci: null } : r)
        .filter(r => r && typeof r.role === "string");
      el.tambah.hidden = el.kolomAksi.hidden = !bisaKelola;
      el.info.hidden = bisaKelola;
      isiPilihanGroup();
      render();
    } catch (error) {
      menus = [];
      render();
      tampilkan(el.error, error.message || "Gagal memuat master menu.");
    }
  }

  function daftarGroup() {
    return [...new Set(menus.map(m => String(m.group_menu || "").trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "id"));
  }

  function isiPilihanGroup() {
    const groups = daftarGroup();
    const dipilih = el.group.value;
    el.group.innerHTML = `<option value="">Semua Group</option>` +
      groups.map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join("") +
      (menus.some(m => !String(m.group_menu || "").trim()) ? `<option value="__kosong__">Tanpa Group</option>` : "");
    el.group.value = [...el.group.options].some(o => o.value === dipilih) ? dipilih : "";
    el.datalist.innerHTML = groups.map(g => `<option value="${escapeHtml(g)}"></option>`).join("");

    const roleDipilih = el.role.value;
    const daftarRoleFilter = [...new Map(menus.flatMap(m => m.hak_akses || []).map(r => [normal(r), r])).values()]
      .sort((a, b) => a.localeCompare(b, "id"));
    el.role.innerHTML = `<option value="">Semua Hak Akses</option><option value="__semua__">Semua role (tanpa batasan)</option>` +
      daftarRoleFilter.map(r => `<option value="${escapeHtml(normal(r))}">${escapeHtml(r)}</option>`).join("");
    el.role.value = [...el.role.options].some(o => o.value === roleDipilih) ? roleDipilih : "";
  }

  function terfilter() {
    const kata = normal(el.cari.value.trim());
    const group = el.group.value;
    const status = el.status.value;
    const role = el.role.value;
    return menus.filter(m => {
      const akses = m.hak_akses || [];
      if (role === "__semua__" && akses.length) return false;
      if (role && role !== "__semua__" && !akses.some(r => normal(r) === role)) return false;
      if (status && m.status !== status) return false;
      if (group === "__kosong__" && String(m.group_menu || "").trim()) return false;
      if (group && group !== "__kosong__" && String(m.group_menu || "").trim() !== group) return false;
      if (!kata) return true;
      return [m.nama_menu, m.kode_menu, m.url, m.icon, m.nama_parent, m.group_menu, m.id, ...akses]
        .some(v => normal(v).includes(kata));
    });
  }

  // ---------------- Render ----------------

  function render() {
    const total = menus.length;
    const aktif = menus.filter(m => m.status === "Aktif").length;
    $("mmTotal").textContent = total;
    $("mmAktif").textContent = aktif;
    $("mmNonaktif").textContent = total - aktif;
    $("mmGroup").textContent = daftarGroup().length;

    const data = terfilter();
    el.jumlah.textContent = data.length === total ? `${total} menu` : `${data.length} dari ${total} menu`;
    const kolom = bisaKelola ? 11 : 10;

    if (!data.length) {
      el.body.innerHTML = `<tr><td colspan="${kolom}" class="mm-empty">${
        total ? "Tidak ada menu yang cocok dengan filter." : "Belum ada data menu."}</td></tr>`;
      return;
    }

    el.body.innerHTML = data.map(m => {
      const status = m.status === "Aktif" ? "aktif" : "nonaktif";
      return `<tr data-id="${m.id}">
        <td class="mm-col-id" data-label="ID">${m.id}</td>
        <td data-label="Nama Menu" class="mm-nama">
          <strong>${escapeHtml(m.nama_menu)}</strong>
          <code>${escapeHtml(m.kode_menu)}</code>
        </td>
        <td data-label="URL">${m.url ? `<code class="mm-url">${escapeHtml(m.url)}</code>` : `<span class="mm-dash">—</span>`}</td>
        <td data-label="Icon">${m.icon ? `<span class="mm-chip">${escapeHtml(m.icon)}</span>` : `<span class="mm-dash">—</span>`}</td>
        <td data-label="Parent">${m.parent_id ? escapeHtml(m.nama_parent || `#${m.parent_id}`) : `<span class="mm-dash">—</span>`}</td>
        <td data-label="Urutan" class="mm-col-num">${m.urutan ?? "—"}</td>
        <td data-label="Status"><span class="mm-badge mm-badge-${status}">${escapeHtml(m.status || "-")}</span></td>
        <td data-label="Hak Akses" class="mm-akses-cell">${(m.hak_akses || []).length
          ? m.hak_akses.map(r => `<span class="mm-role">${escapeHtml(r)}</span>`).join("")
          : `<span class="mm-role mm-role-semua">Semua role</span>`}</td>
        <td data-label="Group Menu">${m.group_menu ? escapeHtml(m.group_menu) : `<span class="mm-dash">—</span>`}</td>
        <td data-label="Diperbarui" class="mm-tanggal">${escapeHtml(tanggal(m.updated_at))}</td>
        ${bisaKelola ? `<td data-label="Aksi" class="mm-col-aksi">
          <div class="mm-aksi">
            <button type="button" class="mm-btn mm-btn-soft mm-btn-sm" data-edit="${m.id}" aria-label="Edit ${escapeHtml(m.nama_menu)}">Edit</button>
            <button type="button" class="mm-btn mm-btn-danger-soft mm-btn-sm" data-hapus="${m.id}" aria-label="Hapus ${escapeHtml(m.nama_menu)}">Hapus</button>
          </div>
        </td>` : ""}
      </tr>`;
    }).join("");
  }

  // ---------------- Form ----------------

  function keturunan(id) {
    const hasil = new Set([id]);
    let bertambah = true;
    while (bertambah) {
      bertambah = false;
      for (const m of menus) {
        if (m.parent_id && hasil.has(m.parent_id) && !hasil.has(m.id)) {
          hasil.add(m.id);
          bertambah = true;
        }
      }
    }
    return hasil;
  }

  function isiPilihanParent(menu) {
    const dilarang = menu ? keturunan(menu.id) : new Set();
    const select = el.form.elements.parent_id;
    select.innerHTML = `<option value="">Tanpa parent</option>` + menus
      .filter(m => !dilarang.has(m.id))
      .sort((a, b) => String(a.group_menu || "").localeCompare(String(b.group_menu || ""), "id") ||
        (a.urutan ?? 0) - (b.urutan ?? 0) || a.id - b.id)
      .map(m => `<option value="${m.id}">${escapeHtml(m.nama_menu)}${m.group_menu ? ` — ${escapeHtml(m.group_menu)}` : ""}</option>`)
      .join("");
    select.value = menu?.parent_id && !dilarang.has(menu.parent_id) ? String(menu.parent_id) : "";
  }

  function renderPilihanAkses(dipilih = []) {
    const kunciDipilih = new Set(dipilih.map(normal));
    const semua = new Map(roles.map(r => [normal(r.role), r]));
    dipilih.forEach(r => { if (!semua.has(normal(r))) semua.set(normal(r), { role: r, terkunci: null }); });
    const daftar = [...semua.values()].sort((a, b) => a.role.localeCompare(b.role, "id"));
    const keterangan = {
      admin: "Selalu bisa membuka semua menu",
      legal: "Diatur khusus: hanya menu Kontrak",
      finance: "Diatur khusus: Pendapatan 2 dan Request Invoice"
    };

    el.aksesList.innerHTML = daftar.length
      ? daftar.map(({ role, terkunci }) => terkunci
        ? `<label class="mm-akses-opsi is-terkunci" title="${escapeHtml(keterangan[terkunci])}">
            <input type="checkbox" value="${escapeHtml(role)}" ${terkunci === "admin" ? "checked" : ""} disabled>
            <span>${escapeHtml(role)}<em>${terkunci === "admin" ? "selalu" : "khusus"}</em></span>
          </label>`
        : `<label class="mm-akses-opsi">
            <input type="checkbox" name="hak_akses" value="${escapeHtml(role)}" ${kunciDipilih.has(normal(role)) ? "checked" : ""}>
            <span>${escapeHtml(role)}</span>
          </label>`).join("")
      : `<span class="mm-dash">Belum ada role PIC yang bisa dipilih.</span>`;
    perbaruiRingkasAkses();
  }

  function aksesDipilih() {
    return [...el.aksesList.querySelectorAll('input[name="hak_akses"]:checked')].map(i => i.value);
  }

  function perbaruiRingkasAkses() {
    const n = aksesDipilih().length;
    el.aksesRingkas.textContent = n ? `${n} role dipilih — hanya role ini (dan admin) yang dapat membuka` : "Semua role dapat membuka menu ini";
    el.aksesRingkas.classList.toggle("is-terbatas", n > 0);
  }

  function bukaForm(menu = null) {
    idEdit = menu ? menu.id : null;
    el.form.reset();
    tampilkan(el.formError, "");
    el.form.querySelectorAll("[aria-invalid]").forEach(i => i.removeAttribute("aria-invalid"));
    el.judul.textContent = menu ? "Edit Menu" : "Tambah Menu";
    el.sub.textContent = menu ? `Ubah data menu "${menu.nama_menu}".` : "Lengkapi data menu sidebar.";
    el.simpan.textContent = menu ? "Simpan Perubahan" : "Simpan Menu";
    isiPilihanParent(menu);

    const f = el.form.elements;
    f.nama_menu.value = menu?.nama_menu || "";
    f.kode_menu.value = menu?.kode_menu || "";
    f.url.value = menu?.url || "";
    f.icon.value = menu?.icon || "";
    f.group_menu.value = menu?.group_menu || (el.group.value && el.group.value !== "__kosong__" ? el.group.value : "");
    f.urutan.value = menu?.urutan ?? "";
    f.urutan.placeholder = menu ? "" : "Otomatis";
    f.status.value = menu?.status === "Nonaktif" ? "Nonaktif" : "Aktif";
    renderPilihanAkses(menu?.hak_akses || []);

    el.meta.hidden = !menu;
    if (menu) {
      el.metaId.textContent = menu.id;
      el.metaDibuat.textContent = tanggal(menu.created_at);
      el.metaDiubah.textContent = tanggal(menu.updated_at);
    }
    el.dialog.showModal();
    f.nama_menu.focus();
  }

  function validasiForm() {
    const f = el.form.elements;
    const salah = (input, pesan) => {
      input.setAttribute("aria-invalid", "true");
      input.focus();
      tampilkan(el.formError, pesan);
      return false;
    };
    el.form.querySelectorAll("[aria-invalid]").forEach(i => i.removeAttribute("aria-invalid"));
    const nama = f.nama_menu.value.trim();
    const kode = f.kode_menu.value.trim();
    const url = f.url.value.trim();
    const urutan = f.urutan.value.trim();

    if (!nama) return salah(f.nama_menu, "Nama Menu wajib diisi.");
    if (!kode) return salah(f.kode_menu, "Kode Menu wajib diisi.");
    if (!/^[A-Za-z0-9_.-]+$/.test(kode)) return salah(f.kode_menu, "Kode Menu hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung tanpa spasi.");
    if (menus.some(m => m.id !== idEdit && normal(m.kode_menu).trim() === normal(kode))) {
      return salah(f.kode_menu, `Kode Menu "${kode}" sudah dipakai menu lain.`);
    }
    if (url && !/^\/(?!\/)\S*$/.test(url)) return salah(f.url, "URL harus diawali \"/\", contoh /dashboard.html.");
    if (urutan && !/^\d{1,4}$/.test(urutan)) return salah(f.urutan, "Urutan harus bilangan bulat 0–9999.");
    return true;
  }

  el.form.addEventListener("submit", async event => {
    event.preventDefault();
    if (sibuk || !validasiForm()) return;
    const f = el.form.elements;
    const payload = {
      nama_menu: f.nama_menu.value.trim(),
      kode_menu: f.kode_menu.value.trim(),
      url: f.url.value.trim(),
      icon: f.icon.value.trim(),
      group_menu: f.group_menu.value.trim(),
      parent_id: f.parent_id.value ? Number(f.parent_id.value) : null,
      urutan: f.urutan.value.trim() === "" ? null : Number(f.urutan.value),
      status: f.status.value,
      hak_akses: aksesDipilih()
    };

    sibuk = el.simpan.disabled = true;
    const teksAwal = el.simpan.textContent;
    el.simpan.textContent = "Menyimpan…";
    tampilkan(el.formError, "");
    try {
      const hasil = await api(idEdit ? `/api/master-menu/${idEdit}` : "/api/master-menu", {
        method: idEdit ? "PUT" : "POST",
        body: JSON.stringify(payload)
      });
      el.dialog.close();
      await muat();
      beriNotice(hasil?.message || "Menu tersimpan.");
    } catch (error) {
      tampilkan(el.formError, error.message);
    } finally {
      sibuk = el.simpan.disabled = false;
      el.simpan.textContent = teksAwal;
    }
  });

  // ---------------- Hapus ----------------

  function bukaHapus(menu) {
    idHapus = menu.id;
    tampilkan(el.hapusError, "");
    const anak = menus.filter(m => m.parent_id === menu.id);
    el.hapusTeks.innerHTML = `Menu <strong>${escapeHtml(menu.nama_menu)}</strong> (<code>${escapeHtml(menu.kode_menu)}</code>) akan dihapus permanen dan hilang dari sidebar.` +
      (anak.length ? `<br><br>Menu ini masih memiliki ${anak.length} sub menu, sehingga belum bisa dihapus.` : "");
    el.hapusYa.disabled = anak.length > 0;
    el.hapusDialog.showModal();
  }

  el.hapusYa.addEventListener("click", async () => {
    if (sibuk || !idHapus) return;
    sibuk = el.hapusYa.disabled = true;
    el.hapusYa.textContent = "Menghapus…";
    try {
      const hasil = await api(`/api/master-menu/${idHapus}`, { method: "DELETE" });
      el.hapusDialog.close();
      await muat();
      beriNotice(hasil?.message || "Menu dihapus.");
    } catch (error) {
      tampilkan(el.hapusError, error.message);
    } finally {
      sibuk = el.hapusYa.disabled = false;
      el.hapusYa.textContent = "Hapus";
    }
  });

  // ---------------- Event ----------------

  el.tambah.addEventListener("click", () => bukaForm());
  el.body.addEventListener("click", event => {
    const edit = event.target.closest("[data-edit]");
    const hapus = event.target.closest("[data-hapus]");
    const id = Number((edit || hapus)?.dataset.edit || (edit || hapus)?.dataset.hapus);
    const menu = menus.find(m => m.id === id);
    if (!menu) return;
    if (edit) bukaForm(menu);
    else bukaHapus(menu);
  });
  [el.dialog, el.hapusDialog].forEach(dialog => {
    dialog.addEventListener("click", event => {
      if (event.target.closest("[data-tutup]") && !sibuk) dialog.close();
    });
    dialog.addEventListener("cancel", event => { if (sibuk) event.preventDefault(); });
  });
  el.cari.addEventListener("input", render);
  el.group.addEventListener("change", render);
  el.status.addEventListener("change", render);
  el.role.addEventListener("change", render);
  el.aksesList.addEventListener("change", perbaruiRingkasAkses);
  el.aksesSemua.addEventListener("click", () => {
    el.aksesList.querySelectorAll('input[name="hak_akses"]').forEach(i => { i.checked = true; });
    perbaruiRingkasAkses();
  });
  el.aksesKosong.addEventListener("click", () => {
    el.aksesList.querySelectorAll('input[name="hak_akses"]').forEach(i => { i.checked = false; });
    perbaruiRingkasAkses();
  });
  el.reset.addEventListener("click", () => {
    el.cari.value = "";
    el.group.value = "";
    el.status.value = "";
    el.role.value = "";
    render();
    el.cari.focus();
  });

  muat();
})();
