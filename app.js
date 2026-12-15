/* ikoAS AI V3 - app.js : antarmuka.
 * Logika pencarian: core.js (IkoCore). Analisis naskah, kata kunci, skor, dedupe: intel.js (IkoIntel).
 * Fitur V1 dipertahankan: pilihan sumber, kandidat per adegan, lisensi komersial, preview, buka sumber,
 * unduh, ekspor kredit, tombol Auto Search dan Bersihkan. */
(function () {
  'use strict';
  const C = window.IkoCore;
  const I = window.IkoIntel;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  const ui = {
    narration: $('narration'), charCount: $('charCount'), btnSearch: $('btnSearch'), btnAnalyze: $('btnAnalyze'),
    btnSearchAll: $('btnSearchAll'), btnStop: $('btnStop'), btnClear: $('btnClear'), btnExport: $('btnExport'),
    btnExportScenes: $('btnExportScenes'), exportRow: $('exportRow'), status: $('status'), summary: $('summary'),
    results: $('results'), perScene: $('perScene'), minScore: $('minScore'), sceneSize: $('sceneSize'),
    maxScenes: $('maxScenes'), srcCommons: $('srcCommons'), srcArchive: $('srcArchive'),
    commercialOnly: $('commercialOnly'), customDict: $('customDict'), progress: $('progress'), bar: $('bar'),
    stages: [$('stage1'), $('stage2'), $('stage3')]
  };
  const SIZES = { short: { minWords: 12, maxWords: 45 }, medium: { minWords: 20, maxWords: 80 }, long: { minWords: 35, maxWords: 140 } };
  const STATUS_LABEL = { pending: 'Belum dicari', searching: 'Mencari...', found: 'Ditemukan', notfound: 'Tidak ditemukan', error: 'Error' };
  const state = { scenes: [], analysis: { lang: 'id', knownNames: new Set(), mode: 'narration' }, nextId: 1, running: false, stop: false };

  /* ---------- Util ---------- */
  function setStatus(msg, kind) {
    ui.status.textContent = msg || '';
    ui.status.className = 'status' + (kind ? ' ' + kind : '');
  }
  function setStage(n) { // 0 = kosong, 1..3 = aktif, 4 = semua selesai
    ui.stages.forEach((c, i) => { c.className = 'chip' + (n === 4 || i + 1 < n ? ' done' : (i + 1 === n ? ' active' : '')); });
  }
  function setBar(pct) {
    if (pct === null) { ui.progress.hidden = true; return; }
    ui.progress.hidden = false;
    ui.bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
  }
  function fmtSize(b) {
    if (!b) return '';
    if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GB';
    if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
    return Math.max(1, Math.round(b / 1024)) + ' KB';
  }
  function fmtDur(s) {
    if (!s) return '';
    s = Math.round(s);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function fileName(item) {
    const ext = /webm/.test(item.mime) ? 'webm' : /ogg/.test(item.mime) ? 'ogv' : 'mp4';
    const base = item.title.replace(/\.(mp4|webm|ogv)$/i, '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 80) || 'footage';
    return base + '.' + ext;
  }
  function readOpts() {
    const size = SIZES[ui.sceneSize.value] || SIZES.medium;
    const cd = I.parseCustomDict(ui.customDict.value);
    let ms = parseFloat(ui.minScore.value);
    if (isNaN(ms)) ms = 30;
    return {
      commons: ui.srcCommons.checked, archive: ui.srcArchive.checked, limit: Number(ui.perScene.value),
      commercialOnly: ui.commercialOnly.checked, minScore: Math.max(0, Math.min(100, ms)),
      minWords: size.minWords, maxWords: size.maxWords, maxScenes: Number(ui.maxScenes.value),
      customDict: cd.dict
    };
  }
  function parseKw(str) {
    const seen = new Set();
    const out = [];
    String(str || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).forEach(s => {
      const k = s.toLowerCase();
      if (!seen.has(k) && out.length < 8) { seen.add(k); out.push({ text: s, type: 'manual' }); }
    });
    return out;
  }
  const allItems = sc => sc.candidates.concat(sc.hidden);
  const selectedItem = sc => allItems(sc).find(x => x.id === sc.selectedId) || null;
  function selectedKeysExcept(sceneId) {
    const keys = new Set();
    state.scenes.forEach(sc => {
      if (sc.id === sceneId) return;
      const it = selectedItem(sc);
      if (it) I.dedupeKeys(it).forEach(k => keys.add(k));
    });
    return keys;
  }
  const nextFrame = () => new Promise(r => setTimeout(r, 0));

  /* ---------- Unduh (dari V1) ---------- */
  async function download(item, stateEl) {
    const openTab = () => window.open(item.downloadUrl, '_blank', 'noopener');
    if (item.size && item.size > 150 * 1048576) {
      openTab();
      stateEl.textContent = 'File besar (' + fmtSize(item.size) + '): dibuka di tab baru, simpan dari sana.';
      return;
    }
    try {
      stateEl.textContent = 'Mengunduh...';
      const res = await fetch(item.downloadUrl);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const total = Number(res.headers.get('content-length')) || item.size || 0;
      const reader = res.body.getReader();
      const parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); got += value.length;
        stateEl.textContent = total ? 'Mengunduh ' + Math.round(got / total * 100) + '%' : 'Mengunduh ' + fmtSize(got);
      }
      const blob = new Blob(parts, { type: item.mime || 'video/mp4' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName(item);
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      stateEl.textContent = 'Selesai: ' + fileName(item);
    } catch (e) {
      openTab();
      stateEl.textContent = 'Unduhan langsung diblokir browser; video dibuka di tab baru. Simpan lewat menu titik tiga pada video.';
    }
  }

  /* ---------- Kartu footage ---------- */
  function footageCard(item, opts) {
    const card = el('article', 'card' + (opts.selected ? ' selected' : ''));
    const v = document.createElement('video');
    v.controls = true; v.preload = 'none'; v.playsInline = true;
    if (item.thumb) v.poster = item.thumb;
    v.src = item.previewUrl;
    v.addEventListener('error', () => {
      if (!card.querySelector('.viderr')) {
        const m = el('div', 'meta viderr', 'Preview gagal dimuat di browser ini (format ' + (item.mime || '?') + '). Coba "Buka sumber".');
        m.style.padding = '8px 10px';
        card.insertBefore(m, v.nextSibling);
      }
    });
    card.appendChild(v);

    const body = el('div', 'body');
    body.appendChild(el('div', 'title', item.title));
    const badges = el('div', 'badges');
    if (opts.selected) badges.appendChild(el('span', 'badge pick', 'Terpilih'));
    badges.appendChild(el('span', 'badge src', item.source));
    const sc = el('span', 'badge score ' + (item.score >= 60 ? 'hi' : item.score >= 40 ? 'mid' : 'lo'), 'Skor ' + item.score + '/100');
    sc.title = 'Skor kecocokan kata kunci dengan judul/deskripsi/kategori video. Bukan verifikasi isi gambar.';
    badges.appendChild(sc);
    if (item.licenseUrl) {
      const a = el('a', 'badge lic', item.license);
      a.href = item.licenseUrl; a.target = '_blank'; a.rel = 'noopener';
      badges.appendChild(a);
    } else badges.appendChild(el('span', 'badge lic', item.license));
    body.appendChild(badges);
    const info = [fmtDur(item.duration), fmtSize(item.size)].filter(Boolean).join(' · ');
    if (info) body.appendChild(el('div', 'meta', info));
    body.appendChild(el('div', 'meta', 'Kreator: ' + item.author));
    const why = [];
    if (item.matched && item.matched.length) why.push('cocok: ' + item.matched.join(', '));
    if (item.missing && item.missing.length) why.push('tidak ada: ' + item.missing.join(', '));
    if (why.length) body.appendChild(el('div', 'scoreinfo', why.join(' · ')));

    const stateEl = el('div', 'dlstate');
    const btns = el('div', 'btns');
    const open = el('a', 'btnlink small', 'Buka sumber');
    open.href = item.pageUrl; open.target = '_blank'; open.rel = 'noopener'; open.setAttribute('role', 'button');
    btns.appendChild(open);
    const dl = el('button', 'small primary', 'Unduh'); dl.type = 'button';
    dl.addEventListener('click', async () => { dl.disabled = true; await download(item, stateEl); dl.disabled = false; });
    btns.appendChild(dl);
    if (!opts.selected && opts.onUse) {
      const use = el('button', 'small', 'Pakai ini'); use.type = 'button'; use.title = 'Replace Footage: ganti footage terpilih adegan ini';
      use.addEventListener('click', opts.onUse);
      btns.appendChild(use);
    }
    body.appendChild(btns); body.appendChild(stateEl);
    card.appendChild(body);
    return card;
  }

  /* ---------- Kartu adegan (Scene Editor) ---------- */
  function sceneBtn(label, title, fn) {
    const b = el('button', 'small', label); b.type = 'button'; if (title) b.title = title;
    b.addEventListener('click', fn);
    return b;
  }

  function buildSceneCard(sc) {
    const idx = state.scenes.indexOf(sc);
    const box = el('section', 'scene');
    box.dataset.sid = String(sc.id);

    const head = el('div', 'head');
    head.appendChild(el('h2', '', 'Adegan ' + (idx + 1)));
    head.appendChild(el('span', 'status-badge s-' + sc.status, STATUS_LABEL[sc.status] || sc.status));
    head.appendChild(el('span', 'meta', C.tokenize(sc.text).length + ' kata'));
    if (sc.why && sc.why.length) head.appendChild(el('span', 'why', 'Alasan pemisahan: ' + sc.why.join(', ')));
    box.appendChild(head);

    // Teks adegan
    box.appendChild(el('label', 'field', 'Teks adegan (bisa disunting)'));
    const ta = el('textarea'); ta.rows = 3; ta.value = sc.text;
    ta.addEventListener('input', () => { sc.text = ta.value; });
    box.appendChild(ta);

    // Deskripsi visual
    box.appendChild(el('label', 'field', 'Deskripsi visual (otomatis berbasis aturan, bisa disunting)'));
    const da = el('textarea'); da.rows = 2; da.value = sc.description;
    da.addEventListener('input', () => { sc.description = da.value; sc.descEdited = true; });
    box.appendChild(da);

    // Kata kunci
    box.appendChild(el('label', 'field', 'Kata kunci pencarian (English, pisahkan dengan koma)'));
    const kw = el('input', 'kw'); kw.type = 'text'; kw.value = sc.keywords.map(k => k.text).join(', ');
    kw.setAttribute('aria-label', 'Kata kunci adegan ' + (idx + 1));
    kw.addEventListener('change', () => { sc.keywords = parseKw(kw.value); sc.strategyName = 'manual'; });
    kw.addEventListener('keydown', e => { if (e.key === 'Enter') { sc.keywords = parseKw(kw.value); sc.strategyName = 'manual'; searchScene(sc); } });
    box.appendChild(kw);
    const chips = el('div', 'kwchips');
    sc.keywords.forEach(k => {
      const t = k.type === 'related' ? ' (turunan)' : k.type === 'year' ? ' (tahun)' : k.type === 'name' ? ' (nama)' : '';
      chips.appendChild(el('span', 'badge ' + k.type, k.text + t));
    });
    box.appendChild(chips);
    box.appendChild(el('p', 'kwmeta', 'Strategi: ' + (sc.strategyName || 'seimbang') +
      '. "Turunan" = kata terkait dari kamus, bukan dari teks adegan.'));
    if (state.analysis.lang === 'id' && sc.untranslated && sc.untranslated.length) {
      box.appendChild(el('p', 'kwmeta', 'Kata tanpa terjemahan di kamus: ' + sc.untranslated.slice(0, 8).join(', ') +
        (sc.untranslated.length > 8 ? ', ...' : '') + '. Tambahkan kata benda visual ke Kamus tambahan atau ketik kata kunci sendiri.'));
    }
    (sc.warnings || []).forEach(w => box.appendChild(el('p', 'notice', w)));

    // Toolbar
    const bar = el('div', 'toolbar');
    bar.appendChild(sceneBtn('Regenerate Keywords', 'Buat ulang kata kunci dari teks adegan dengan strategi berikutnya', () => regenKeywords(sc)));
    const again = sceneBtn('Search Scene Again', 'Cari ulang footage adegan ini dengan kata kunci di atas', () => {
      sc.keywords = parseKw(kw.value).length ? parseKw(kw.value) : sc.keywords;
      searchScene(sc);
    });
    again.classList.add('primary');
    bar.appendChild(again);
    bar.appendChild(sceneBtn('Gabung dengan berikutnya', 'Gabungkan adegan ini dengan adegan sesudahnya', () => mergeNext(sc)));
    bar.appendChild(sceneBtn('Pisah di kursor', 'Klik di dalam teks adegan lebih dulu untuk menentukan titik pisah', () => splitAtCursor(sc, ta)));
    bar.appendChild(sceneBtn('▲', 'Naikkan adegan', () => moveScene(sc, -1)));
    bar.appendChild(sceneBtn('▼', 'Turunkan adegan', () => moveScene(sc, 1)));
    bar.appendChild(sceneBtn('Hapus', 'Hapus adegan ini', () => deleteScene(sc)));
    box.appendChild(bar);
    if (sc.note) box.appendChild(el('p', 'notice', sc.note));

    // Hasil footage
    const area = el('div', 'footage');
    const opts = readOpts();
    if (sc.status === 'pending') {
      area.appendChild(el('p', 'scenemsg', 'Belum dicari.'));
    } else if (sc.status === 'searching') {
      area.appendChild(el('p', 'scenemsg', 'Mencari footage...'));
    } else if (sc.status === 'error') {
      area.appendChild(el('p', 'scenemsg err', 'Pencarian gagal: ' + sc.errors.join(' | ')));
    } else {
      const sel = selectedItem(sc);
      if (sc.status === 'notfound' && !sel) {
        area.appendChild(el('p', 'scenemsg warn', 'Tidak ditemukan footage yang cocok (skor minimum ' + opts.minScore + ') untuk: ' +
          (sc.usedQueries.length ? sc.usedQueries.join(' / ') : sc.keywords.map(k => k.text).join(', ')) +
          '. Tidak ada hasil yang dikarang. Ubah kata kunci (lebih umum, English) lalu klik Search Scene Again, atau turunkan skor minimum.'));
      }
      if (sc.errors.length) area.appendChild(el('p', 'scenemsg warn', 'Catatan sumber: ' + sc.errors.join(' | ')));
      if (sc.dupHidden) area.appendChild(el('p', 'scenemsg', sc.dupHidden + ' video duplikat disembunyikan (sudah terpilih di adegan lain atau berjudul sama).'));
      if (sel) {
        area.appendChild(el('div', 'sel-title', 'Footage terpilih'));
        const g = el('div', 'grid'); g.appendChild(footageCard(sel, { selected: true })); area.appendChild(g);
      }
      const alts = sc.candidates.filter(x => x.id !== sc.selectedId);
      const hiddenShown = sc.showHidden ? sc.hidden.filter(x => x.id !== sc.selectedId) : [];
      if (alts.length || hiddenShown.length) {
        area.appendChild(el('div', 'alt-title', 'Alternatif (' + (alts.length + hiddenShown.length) + ')'));
        const g = el('div', 'grid');
        alts.forEach(it => g.appendChild(footageCard(it, { onUse: () => useItem(sc, it) })));
        hiddenShown.forEach(it => g.appendChild(footageCard(it, { onUse: () => useItem(sc, it) })));
        area.appendChild(g);
      }
      if (sc.hidden.length) {
        const hb = el('button', 'small', sc.showHidden ? 'Sembunyikan hasil skor rendah' : 'Tampilkan ' + sc.hidden.length + ' hasil skor rendah (tidak disarankan)');
        hb.type = 'button'; hb.style.marginTop = '10px';
        hb.addEventListener('click', () => { sc.showHidden = !sc.showHidden; renderScene(sc); });
        area.appendChild(hb);
      }
    }
    box.appendChild(area);
    return box;
  }

  function renderScene(sc) {
    const old = ui.results.querySelector('[data-sid="' + sc.id + '"]');
    if (!old) { renderAll(); return; }
    old.replaceWith(buildSceneCard(sc));
    updateButtons();
  }
  function renderAll() {
    ui.results.textContent = '';
    state.scenes.forEach(sc => ui.results.appendChild(buildSceneCard(sc)));
    updateButtons();
  }
  function updateButtons() {
    const has = state.scenes.length > 0;
    ui.exportRow.hidden = !has;
    ui.btnExportScenes.disabled = !has;
    ui.btnExport.disabled = !state.scenes.some(s => selectedItem(s));
    ui.btnSearchAll.disabled = !has || state.running;
    ui.btnStop.disabled = !state.running;
    ui.btnSearch.disabled = state.running;
    ui.btnAnalyze.disabled = state.running;
  }

  /* ---------- Ringkasan analisis ---------- */
  function renderSummary(res) {
    const s = ui.summary;
    s.textContent = '';
    s.hidden = false;
    const line = (parts) => {
      const p = el('p'); p.style.margin = '2px 0';
      parts.forEach(x => { if (typeof x === 'string') p.appendChild(document.createTextNode(x)); else p.appendChild(x); });
      s.appendChild(p);
    };
    const b = t => el('b', '', t);
    const st = res.stats;
    line(['Bahasa terdeteksi: ', b(res.lang === 'en' ? 'English' : 'Indonesia'), ' · ', b(st.words.toLocaleString('id-ID')), ' kata · ',
      b(String(st.sentences)), ' kalimat · ', b(String(st.scenes)), ' adegan']);
    const integ = res.integrity.skipped ? el('span', '', 'tidak berlaku (mode kata kunci)')
      : el('span', res.integrity.ok ? 'okc' : 'warn', res.integrity.ok ? 'OK, seluruh naskah tercakup tanpa ada yang terpotong atau hilang' : 'GAGAL, periksa naskah');
    line(['Pemeriksaan integritas teks: ', integ]);
    if (st.forcedSplits) line([st.forcedSplits + ' adegan dipotong karena melebihi batas panjang (dipotong di batas kalimat).']);
    res.warnings.forEach(w => { const p = el('p', 'warn', w); p.style.margin = '2px 0'; s.appendChild(p); });
    if (res.frequentUnknown && res.frequentUnknown.length) {
      line(['Kata yang sering muncul tetapi tidak ada di kamus: ', res.frequentUnknown.join(', '),
        '. Jika ada kata benda visual, tambahkan ke Kamus tambahan agar kata kunci lebih akurat.']);
    }
    line(['Metode: berbasis aturan (paragraf, penanda waktu/tahun, nama tempat, pergeseran kosakata), bukan AI. Periksa setiap adegan di editor.']);
  }

  /* ---------- Analisis ---------- */
  async function analyze() {
    const text = ui.narration.value;
    if (!text.trim()) { setStatus('Isi naskah atau kata kunci dulu.', 'err'); return false; }
    setStage(1); setBar(null);
    setStatus('Tahap 1/3: menganalisis naskah...', 'busy');
    await nextFrame();
    const o = readOpts();
    let res;
    try {
      res = I.analyzeScript(text, { minWords: o.minWords, maxWords: o.maxWords, maxScenes: o.maxScenes, customDict: o.customDict });
    } catch (e) {
      setStage(0); setStatus(e.message, 'err');
      return false;
    }
    if (!res.scenes.length) { setStage(0); setStatus('Tidak ada adegan yang bisa dibuat dari teks ini.', 'err'); return false; }
    setStage(2);
    state.analysis = { lang: res.lang, knownNames: res.knownNames, mode: res.mode };
    state.scenes = res.scenes.map(a => ({
      id: state.nextId++, text: a.text, description: a.description, descEdited: false, keywords: a.keywords,
      strategy: a.strategy || 0, strategyName: a.strategyName, why: a.why || [], untranslated: a.untranslated || [],
      warnings: a.warnings || [], status: 'pending', candidates: [], hidden: [], selectedId: null, showHidden: false,
      dupHidden: 0, usedQueries: [], errors: [], note: '', req: 0
    }));
    renderAll();
    renderSummary(res);
    setStatus('Tahap 2/3: ' + res.scenes.length + ' adegan dibuat. Sunting bila perlu, lalu cari footage.', '');
    return true;
  }

  /* ---------- Pencarian ---------- */
  async function searchScene(sc) {
    const o = readOpts();
    sc.note = '';
    if (!o.commons && !o.archive) {
      sc.status = 'error'; sc.errors = ['Pilih minimal satu sumber.']; renderScene(sc); return;
    }
    if (!sc.keywords.length) {
      sc.status = 'notfound'; sc.candidates = []; sc.hidden = []; sc.selectedId = null; sc.usedQueries = []; sc.errors = [];
      sc.note = 'Adegan ini tidak punya kata kunci. Isi kata kunci (English) lalu klik Search Scene Again.';
      renderScene(sc); return;
    }
    const req = ++sc.req;
    sc.status = 'searching'; renderScene(sc);
    let res;
    try {
      res = await I.findFootage({
        keywords: sc.keywords, commons: o.commons, archive: o.archive, limit: o.limit, commercialOnly: o.commercialOnly,
        minScore: o.minScore, excludeKeys: selectedKeysExcept(sc.id), delayMs: 150,
        shouldStop: () => state.running && state.stop
      });
    } catch (e) {
      res = { status: 'error', candidates: [], hidden: [], errors: [e.message], usedQueries: [], dupHidden: 0 };
    }
    if (req !== sc.req || !state.scenes.includes(sc)) return; // hasil usang
    if (state.running && state.stop && res.status !== 'found') {
      sc.status = 'pending'; sc.note = 'Pencarian dihentikan sebelum selesai.'; renderScene(sc); return;
    }
    sc.status = res.status;
    sc.candidates = res.candidates; sc.hidden = res.hidden;
    sc.selectedId = res.candidates.length ? res.candidates[0].id : null;
    sc.showHidden = false; sc.dupHidden = res.dupHidden; sc.usedQueries = res.usedQueries; sc.errors = res.errors;
    renderScene(sc);
  }

  async function searchAll() {
    if (state.running) return;
    const todo = state.scenes.filter(s => s.status !== 'found');
    if (!todo.length) { setStatus('Semua adegan sudah punya footage.', ''); return; }
    state.running = true; state.stop = false; updateButtons();
    setStage(3);
    let done = 0;
    for (const sc of todo) {
      if (state.stop) break;
      if (!state.scenes.includes(sc)) { done++; continue; }
      setStatus('Tahap 3/3: mencari adegan ' + (state.scenes.indexOf(sc) + 1) + ' (' + (done + 1) + ' dari ' + todo.length + ')...', 'busy');
      setBar(done / todo.length * 100);
      await searchScene(sc);
      done++;
      setBar(done / todo.length * 100);
    }
    const stopped = state.stop;
    state.running = false; state.stop = false;
    const n = k => state.scenes.filter(s => s.status === k).length;
    setStage(stopped ? 3 : 4);
    setStatus((stopped ? 'Dihentikan. ' : 'Selesai. ') + n('found') + ' adegan ditemukan, ' + n('notfound') + ' tidak ditemukan, ' +
      n('error') + ' error, ' + n('pending') + ' belum dicari. ' +
      (n('notfound') || n('error') ? 'Pada adegan bermasalah, ubah kata kunci lalu klik Search Scene Again.' : ''), n('error') ? 'err' : '');
    updateButtons();
  }

  /* ---------- Aksi editor ---------- */
  function regenerate(sc, strategy, text) {
    const o = readOpts();
    const info = I.generateSceneInfo(text, { lang: state.analysis.lang, knownNames: state.analysis.knownNames, customDict: o.customDict, strategy });
    sc.keywords = info.keywords; sc.strategy = info.strategy; sc.strategyName = info.strategyName;
    sc.untranslated = info.untranslated; sc.warnings = info.warnings;
    if (!sc.descEdited) sc.description = info.description;
  }
  function regenKeywords(sc) {
    regenerate(sc, (sc.strategy || 0) + 1, sc.text);
    sc.note = 'Kata kunci dibuat ulang (strategi: ' + sc.strategyName + '). Klik Search Scene Again untuk mencari dengan kata kunci baru.';
    renderScene(sc);
  }
  function newSceneFrom(text, why) {
    const sc = {
      id: state.nextId++, text, description: '', descEdited: false, keywords: [], strategy: 0, strategyName: 'seimbang',
      why: why || [], untranslated: [], warnings: [], status: 'pending', candidates: [], hidden: [], selectedId: null,
      showHidden: false, dupHidden: 0, usedQueries: [], errors: [], note: '', req: 0
    };
    regenerate(sc, 0, text);
    return sc;
  }
  function mergeNext(sc) {
    const i = state.scenes.indexOf(sc);
    const next = state.scenes[i + 1];
    if (!next) { sc.note = 'Ini adegan terakhir, tidak ada adegan berikutnya untuk digabung.'; renderScene(sc); return; }
    const merged = newSceneFrom(sc.text.trim() + ' ' + next.text.trim(), sc.why.concat(['digabung manual']));
    state.scenes.splice(i, 2, merged);
    renderAll(); setStatus('Adegan digabung. Klik Search Scene Again pada adegan baru.', '');
  }
  function splitAtCursor(sc, ta) {
    const pos = ta.selectionStart || 0;
    const left = sc.text.slice(0, pos).trim(), right = sc.text.slice(pos).trim();
    if (left.length < 3 || right.length < 3) {
      sc.note = 'Klik di dalam teks adegan (di antara dua bagian) untuk menentukan titik pisah, lalu klik Pisah di kursor.';
      renderScene(sc); return;
    }
    const i = state.scenes.indexOf(sc);
    state.scenes.splice(i, 1, newSceneFrom(left, sc.why), newSceneFrom(right, ['dipisah manual']));
    renderAll(); setStatus('Adegan dipisah menjadi dua. Cari footage untuk keduanya.', '');
  }
  function deleteScene(sc) {
    if (!window.confirm('Hapus adegan ini beserta hasil footage-nya?')) return;
    sc.req++;
    state.scenes.splice(state.scenes.indexOf(sc), 1);
    renderAll();
    if (!state.scenes.length) { ui.summary.hidden = true; setStage(0); setBar(null); }
  }
  function moveScene(sc, dir) {
    const i = state.scenes.indexOf(sc), j = i + dir;
    if (j < 0 || j >= state.scenes.length) return;
    state.scenes.splice(i, 1); state.scenes.splice(j, 0, sc);
    renderAll();
  }
  function useItem(sc, item) {
    const others = selectedKeysExcept(sc.id);
    if (I.dedupeKeys(item).some(k => others.has(k))) {
      sc.note = 'Footage ini sudah dipakai di adegan lain, jadi tidak dipasang lagi (menghindari duplikat).';
      renderScene(sc); return;
    }
    sc.selectedId = item.id; sc.status = 'found'; sc.note = '';
    renderScene(sc);
  }

  /* ---------- Ekspor ---------- */
  function downloadBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  function exportCredits() {
    const data = [];
    state.scenes.forEach((sc, i) => {
      const it = selectedItem(sc);
      if (!it) return;
      data.push({
        scene: i + 1, query: it.query, sceneKeywords: sc.keywords.map(k => k.text), title: it.title, source: it.source,
        creator: it.author, license: it.license, licenseUrl: it.licenseUrl, sourcePage: it.pageUrl, fileUrl: it.downloadUrl,
        relevanceScore: it.score, selected: true
      });
    });
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'ikoas-kredit-footage.json');
  }
  function exportScenes() {
    const lines = [];
    state.scenes.forEach((sc, i) => {
      const it = selectedItem(sc);
      lines.push('ADEGAN ' + (i + 1), 'Teks: ' + sc.text, 'Deskripsi visual: ' + sc.description,
        'Kata kunci: ' + sc.keywords.map(k => k.text).join(', '),
        'Footage: ' + (it ? it.title + ' | ' + it.source + ' | ' + it.license + ' | kreator: ' + it.author + ' | ' + it.pageUrl + ' | skor ' + it.score
          : (sc.status === 'notfound' ? 'TIDAK DITEMUKAN' : sc.status === 'error' ? 'ERROR PENCARIAN' : 'BELUM DICARI')), '');
    });
    downloadBlob(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }), 'ikoas-adegan.txt');
  }

  /* ---------- Pasang event ---------- */
  ui.narration.addEventListener('input', () => { ui.charCount.textContent = ui.narration.value.length.toLocaleString('id-ID') + ' karakter'; });
  ui.btnAnalyze.addEventListener('click', async () => { await analyze(); updateButtons(); });
  ui.btnSearch.addEventListener('click', async () => { if (await analyze()) await searchAll(); updateButtons(); });
  ui.btnSearchAll.addEventListener('click', searchAll);
  ui.btnStop.addEventListener('click', () => { state.stop = true; setStatus('Menghentikan setelah pencarian adegan saat ini selesai...', 'busy'); });
  ui.btnClear.addEventListener('click', () => {
    if (state.scenes.length && !window.confirm('Bersihkan semua adegan dan hasil footage?')) return;
    state.scenes.forEach(s => { s.req++; });
    state.scenes = []; state.stop = state.running;
    ui.results.textContent = ''; ui.narration.value = ''; ui.charCount.textContent = '0 karakter';
    ui.summary.hidden = true; setStage(0); setBar(null); setStatus('');
    updateButtons();
  });
  ui.btnExport.addEventListener('click', exportCredits);
  ui.btnExportScenes.addEventListener('click', exportScenes);

  try {
    const saved = window.localStorage.getItem('ikoas_dict');
    if (saved) ui.customDict.value = saved;
  } catch (e) { /* penyimpanan tidak tersedia: abaikan */ }
  ui.customDict.addEventListener('input', () => {
    try { window.localStorage.setItem('ikoas_dict', ui.customDict.value); } catch (e) { /* abaikan */ }
  });
  updateButtons();
})();
