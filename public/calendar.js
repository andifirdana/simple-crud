'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const monthInput = $('view-date');
  const statusFilter = $('status-filter');
  const projectFilter = $('project-filter');
  const search = $('search');
  const board = $('month-board');
  const detail = $('view-dialog');
  const MONTH_PATTERN = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/;
  const PAGE_SIZE = 100;
  const ITEMS_PER_DAY = 3;
  const monthFormatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC', month: 'long', year: 'numeric'
  });
  const dateFormatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric'
  });
  const jakartaFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const dayDate = key => new Date(`${key}T12:00:00Z`);
  const dateKey = date => date.toISOString().split('T')[0];

  let currentMonth = todayKey().slice(0, 7);
  let entries = new Map();
  let activeRequest;
  let loading = false;
  let loadError = '';

  function todayKey() {
    const parts = Object.fromEntries(jakartaFormatter.formatToParts(new Date()).map(({ type, value }) => [type, value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  function calendarRange() {
    const from = `${currentMonth}-01`;
    const lastDay = dayDate(from);
    lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
    return { from, to: dateKey(lastDay) };
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function getProject(entry) {
    const sewa = entry.sumber_timeline === 'Sewa';
    const id = sewa ? entry.proyek_sewa_id : entry.proyek_id;
    const page = sewa ? 'proyek-sewa-detail.html' : 'detail-proyek.html';
    // Sewa: pakai nama proyek asli (kategori berisi nama proyek pada respons lama), bukan Nomor PR.
    const name = sewa
      ? entry.nama_proyek_sewa || [entry.kategori].flat()[0] || entry.nomor_pr || entry.nama_proyek
      : entry.nama_proyek;
    return {
      name: name || 'Belum di-assign',
      key: id ? `${page}:${id}` : 'unassigned',
      url: /^[1-9]\d*$/.test(String(id)) ? `/${page}?id=${encodeURIComponent(id)}` : ''
    };
  }

  function refreshProjects() {
    const selected = projectFilter.value;
    const projects = new Map();
    for (const entry of entries.values()) {
      const { key, name } = getProject(entry);
      projects.set(key, name);
    }
    const options = [...projects].sort((a, b) => a[1].localeCompare(b[1], 'id'));
    projectFilter.replaceChildren(
      new Option('Semua proyek', ''),
      ...options.map(([key, name]) => new Option(name, key))
    );
    if (projects.has(selected)) projectFilter.value = selected;
  }

  // Nilai asli dipertahankan (termasuk nol di depan); hanya kosong/spasi yang diganti tanda pisah.
  const orDash = value => (value == null || String(value).trim() === '' ? '—' : String(value));

  // Respons lama tanpa sub_jenis_order tetap bisa dibaca.
  const sewaSubJenis = entry => Object.hasOwn(entry, 'sub_jenis_order') ? entry.sub_jenis_order : entry.sub_jenis_proyek;

  // Setiap entri Sewa mewakili satu order (timeline_key = sewa-<id order>).
  function cardLines(entry) {
    if (entry.sumber_timeline === 'Sewa') {
      return {
        title: `${orDash(entry.item_produk)} · No Req Klien: ${orDash(entry.no_req_klien)}`,
        detail: [orDash(sewaSubJenis(entry)), orDash(entry.nama_cabang), `Qty ${orDash(entry.quantity)}`].join(' · ')
      };
    }
    return { title: entry.deskripsi || getProject(entry).name, detail: getProject(entry).name };
  }

  function timelineCard(entry) {
    const status = String(entry.status ?? '').trim().toLowerCase();
    const theme = ['aktif', 'berakhir', 'diperpanjang', 'selesai'].includes(status) ? status : 'lain';
    const { title, detail } = cardLines(entry);
    return `
      <button type="button" class="event timeline-${theme}" data-timeline-key="${escapeHtml(entry.timeline_key)}">
        <span class="event-title">${escapeHtml(title)}</span>
        <span class="event-project">${escapeHtml(detail)}</span>
      </button>`;
  }

  function render() {
    const { from, to } = calendarRange();
    const offset = dayDate(from).getUTCDay();
    const dayCount = Number(to.slice(-2));
    const cellCount = Math.ceil((offset + dayCount) / 7) * 7;
    const days = Array.from({ length: dayCount }, () => []);
    const today = todayKey();
    const keyword = search.value.trim().toLocaleLowerCase('id');

    const visible = [...entries.values()].filter(entry =>
      (!statusFilter.value || entry.status === statusFilter.value) &&
      (!projectFilter.value || getProject(entry).key === projectFilter.value) &&
      (!keyword || [entry.deskripsi, getProject(entry).name, entry.nomor_pr, entry.no_req_klien,
        entry.item_produk, entry.nama_cabang, entry.sub_jenis_order, ...[entry.kategori].flat()].some(value =>
        String(value ?? '').toLocaleLowerCase('id').includes(keyword)
      ))
    );

    for (const entry of visible) {
      const day = Number(entry.tanggal_akhir.slice(-2));
      days[day - 1].push(entry);
    }

    $('date-title').textContent = monthFormatter.format(dayDate(from));
    $('status').textContent = loadError || (loading ? 'Memuat Timeline…' : `${visible.length} timeline pada bulan terpilih`);
    $('month-days').innerHTML = Array.from({ length: cellCount }, (_, index) => {
      const day = index - offset + 1;
      if (day < 1 || day > dayCount) {
        return '<div class="month-day month-blank" aria-hidden="true"></div>';
      }
      const date = `${currentMonth}-${String(day).padStart(2, '0')}`;
      const isToday = date === today;
      const weekend = index % 7 === 0 || index % 7 === 6;
      const cards = days[day - 1];
      return `
        <div class="month-day${weekend ? ' weekend' : ''}${isToday ? ' current' : ''}"
             role="group" aria-label="${dateFormatter.format(dayDate(date))}">
          <time class="date-number" datetime="${date}" ${isToday ? 'aria-current="date"' : ''}>${day}</time>
          <div class="month-events">
            ${cards.slice(0, ITEMS_PER_DAY).map(timelineCard).join('')}
            ${cards.length > ITEMS_PER_DAY ? `<details class="month-more">
              <summary>${cards.length - ITEMS_PER_DAY} lainnya</summary>
              <div class="month-events">${cards.slice(ITEMS_PER_DAY).map(timelineCard).join('')}</div>
            </details>` : ''}
          </div>
        </div>`;
    }).join('');
  }

  async function loadMonth() {
    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    const { from, to } = calendarRange();
    const query = new URLSearchParams({ from, to, akhir_saja: '1', limit: String(PAGE_SIZE) });
    const result = new Map();
    loading = true;
    loadError = '';
    entries.clear();
    render();
    try {
      let totalPages = 1;
      for (let page = 1; page <= totalPages; page++) {
        query.set('page', String(page));
        const response = await fetch(`/api/timeline?${query}`, {
          signal: request.signal, headers: { Accept: 'application/json' }, cache: 'no-store'
        });
        if (request.signal.aborted) return;
        if (response.status === 401) {
          window.location.href = '/login.html';
          return;
        }
        const payload = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(payload?.data)) {
          throw new Error(payload?.error || 'Gagal memuat Timeline.');
        }
        totalPages = Number(payload.pagination?.total_pages) || 1;
        for (const entry of payload.data) {
          if (entry.timeline_key && entry.tanggal_akhir >= from && entry.tanggal_akhir <= to) {
            result.set(entry.timeline_key, entry);
          }
        }
      }
      if (request.signal.aborted) return;
      entries = result;
      refreshProjects();
    } catch (error) {
      if (!request.signal.aborted) loadError = error instanceof TypeError ? 'Gagal menghubungi API Timeline.' : error.message;
    } finally {
      if (!request.signal.aborted) {
        loading = false;
        render();
      }
    }
  }

  function openDetail(entry) {
    const project = getProject(entry);
    $('view-title').textContent = entry.deskripsi || project.name;
    $('view-start').textContent = entry.tanggal_mulai ? dateFormatter.format(dayDate(entry.tanggal_mulai)) : '—';
    $('view-end').textContent = dateFormatter.format(dayDate(entry.tanggal_akhir));
    $('view-status').textContent = entry.status || '—';
    const subJenis = entry.sumber_timeline === 'Sewa' ? sewaSubJenis(entry) : entry.sub_jenis_proyek;
    $('view-type').textContent = [entry.jenis_proyek, subJenis]
      .filter((value, index, list) => value && list.indexOf(value) === index).join(' · ') || '—';
    const projectField = $('view-project');
    projectField.textContent = project.name;
    if (project.url) {
      const link = document.createElement('a');
      link.href = project.url;
      link.textContent = project.name;
      projectField.replaceChildren(link);
    }
    $('view-order').hidden = entry.sumber_timeline !== 'Sewa';
    $('view-req').textContent = entry.no_req_klien || '—';
    $('view-location').textContent = entry.nama_cabang || '—';
    detail.showModal();
  }

  function showMonth(month) {
    if (!MONTH_PATTERN.test(month)) return;
    currentMonth = month;
    monthInput.value = month;
    monthInput.setCustomValidity('');
    $('calendar-scroll').scrollTop = 0;
    return loadMonth();
  }

  function shiftMonth(amount) {
    const date = dayDate(`${currentMonth}-01`);
    date.setUTCMonth(date.getUTCMonth() + amount);
    return showMonth(dateKey(date).slice(0, 7));
  }

  $('prev').addEventListener('click', () => shiftMonth(-1));
  $('next').addEventListener('click', () => shiftMonth(1));
  $('today').addEventListener('click', () => showMonth(todayKey().slice(0, 7)));
  $('reload').addEventListener('click', loadMonth);
  $('view-close').addEventListener('click', () => detail.close());
  board.addEventListener('click', event => {
    const button = event.target.closest('[data-timeline-key]');
    const entry = button && entries.get(button.dataset.timelineKey);
    if (entry) openDetail(entry);
  });
  for (const filter of [statusFilter, projectFilter]) filter.addEventListener('change', render);
  search.addEventListener('input', render);
  monthInput.addEventListener('input', () => monthInput.setCustomValidity(''));
  monthInput.addEventListener('change', () => {
    monthInput.setCustomValidity(MONTH_PATTERN.test(monthInput.value) ? '' : 'Pilih bulan dan tahun yang valid.');
    if (monthInput.reportValidity()) showMonth(monthInput.value);
  });

  showMonth(currentMonth);
})();
