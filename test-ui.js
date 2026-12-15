/* Uji antarmuka V3 di browser tiruan (jsdom). Pasang dulu: npm install jsdom
 * Jalankan: node test-ui.js
 * fetch DIGANTI data tiruan (hanya untuk uji alur UI); tidak menguji server asli. */
const { JSDOM } = require('jsdom');
const fs = require('fs');
const assert = require('assert');
const dir = __dirname + '/';

const html = fs.readFileSync(dir + 'index.html', 'utf8').replace(/<script src="[^"]+"><\/script>/g, '');
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/' });
const w = dom.window;
const errors = [];
w.addEventListener('error', e => errors.push(e.message));
w.confirm = () => true;
w.open = () => null;
w.URL.createObjectURL = () => 'blob:x';
w.URL.revokeObjectURL = () => {};
w.HTMLAnchorElement.prototype.click = function () { w.__clicked = (w.__clicked || 0) + 1; };

let mode = 'generic';
let fetchCount = 0;
const page = (id, title) => ({ pageid: id, index: id, title: 'File:' + title, imageinfo: [{ url: 'https://u/' + encodeURIComponent(title), descriptionurl: 'https://c/' + encodeURIComponent(title), mime: 'video/webm', size: 2097152, duration: 10, extmetadata: { LicenseShortName: { value: 'CC BY 4.0' }, LicenseUrl: { value: 'https://creativecommons.org/licenses/by/4.0' }, Artist: { value: 'Ani' }, Categories: { value: '' } } }] });
w.fetch = async url => {
  fetchCount++;
  if (!url.includes('commons.wikimedia.org')) return { ok: false, status: 403, json: async () => ({}) };
  const q = decodeURIComponent(new URL(url).searchParams.get('gsrsearch')).replace(' filetype:video', '');
  if (mode === 'error') return { ok: false, status: 503, json: async () => ({}) };
  let pages = [];
  if (mode === 'generic') pages = 'ABCDEF'.split('').map((c, i) => page(i + 1, q + ' clip ' + c + '.webm'));
  else if (mode === 'same') pages = [page(1, 'Same video.webm')];
  else if (mode === 'unrelated') pages = [page(1, 'Cat sleeping on sofa.webm'), page(2, 'Random thing.webm')];
  return { ok: true, status: 200, json: async () => ({ query: { pages } }) };
};
w.eval(fs.readFileSync(dir + 'core.js', 'utf8'));
w.eval(fs.readFileSync(dir + 'intel.js', 'utf8'));
w.eval(fs.readFileSync(dir + 'app.js', 'utf8'));

const $ = s => w.document.querySelector(s);
const $$ = s => Array.from(w.document.querySelectorAll(s));
const wait = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, ms = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return; await wait(40); }
  throw new Error('waitFor timeout. Status: ' + $('#status').textContent);
}
const btn = (root, text) => Array.from(root.querySelectorAll('button')).find(b => b.textContent.startsWith(text));
const script = fs.readFileSync(dir + 'sample-naskah.txt', 'utf8');
let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log('ok  -', name); };
const reset = () => { $('#btnClear').click(); };
const idle = () => !$('#btnSearch').disabled;

(async () => {
  await ok('Analisis Saja: 5 adegan, integritas OK, ringkasan tampil, belum ada pencarian', async () => {
    $('#narration').value = script;
    const before = fetchCount;
    $('#btnAnalyze').click();
    await waitFor(() => $$('.scene').length > 0);
    assert.strictEqual($$('.scene').length, 5);
    assert.ok($('#summary').textContent.includes('OK, seluruh naskah tercakup'));
    assert.strictEqual(fetchCount, before, 'tidak boleh memanggil jaringan saat analisis saja');
    assert.ok($$('.status-badge').every(b => b.textContent === 'Belum dicari'));
    assert.ok($$('.scene textarea').length >= 10 && $$('.scene input.kw').length === 5);
    assert.ok(!$('#btnSearchAll').disabled);
  });

  await ok('Cari Semua Adegan: semua ditemukan, ada footage terpilih, tanpa judul ganda, progress selesai', async () => {
    mode = 'generic';
    $('#btnSearchAll').click();
    await waitFor(() => $$('.status-badge.s-found').length === 5);
    await waitFor(idle);
    const titles = $$('.card.selected .title').map(e => e.textContent);
    assert.strictEqual(titles.length, 5);
    assert.strictEqual(new Set(titles).size, 5, 'ada footage terpilih ganda: ' + titles.join(' | '));
    assert.ok($$('.card.selected .badge.score').length === 5);
    assert.ok($$('.card.selected .badge.lic').every(a => a.textContent === 'CC BY 4.0'));
    assert.ok($$('.card.selected').every(c => c.textContent.includes('Kreator: Ani')));
    assert.strictEqual($('#bar').style.width, '100%');
    assert.ok($('#stage3').className.includes('done'));
    assert.ok(!$('#btnExport').disabled);
  });

  await ok('Replace Footage: "Pakai ini" mengganti footage terpilih', async () => {
    const scene = $$('.scene')[0];
    const before = scene.querySelector('.card.selected .title').textContent;
    const use = btn(scene.querySelector('.footage'), 'Pakai ini');
    assert.ok(use, 'tombol Pakai ini tidak ada');
    use.click();
    const after = $$('.scene')[0].querySelector('.card.selected .title').textContent;
    assert.notStrictEqual(after, before);
  });

  await ok('Regenerate Keywords: kata kunci berubah, hasil lama tidak dihapus, ada catatan', async () => {
    const scene = $$('.scene')[1];
    const before = scene.querySelector('input.kw').value;
    btn(scene, 'Regenerate Keywords').click();
    const sc2 = $$('.scene')[1];
    assert.notStrictEqual(sc2.querySelector('input.kw').value, before);
    assert.ok(sc2.textContent.includes('Kata kunci dibuat ulang'));
    assert.strictEqual(sc2.querySelectorAll('.card.selected').length, 1);
  });

  await ok('Search Scene Again: mencari ulang dengan kata kunci hasil suntingan manual', async () => {
    const scene = $$('.scene')[2];
    const kw = scene.querySelector('input.kw');
    kw.value = 'harbor boat, fishing';
    btn(scene, 'Search Scene Again').click();
    await waitFor(() => $$('.scene')[2].querySelector('.status-badge').textContent === 'Ditemukan');
    assert.ok($$('.scene')[2].querySelector('.card.selected .title').textContent.includes('harbor boat'));
  });

  await ok('Scene Editor: gabung, pisah di kursor, hapus', async () => {
    assert.strictEqual($$('.scene').length, 5);
    btn($$('.scene')[0], 'Gabung dengan berikutnya').click();
    assert.strictEqual($$('.scene').length, 4);
    const ta = $$('.scene')[0].querySelector('textarea');
    const mid = ta.value.indexOf('. ', 100) + 2;
    ta.setSelectionRange(mid, mid);
    btn($$('.scene')[0], 'Pisah di kursor').click();
    assert.strictEqual($$('.scene').length, 5);
    btn($$('.scene')[4], 'Hapus').click();
    assert.strictEqual($$('.scene').length, 4);
  });

  await ok('Ekspor kredit dan ekspor adegan berjalan tanpa error', async () => {
    $('#btnSearchAll').click();
    await waitFor(() => $$('.status-badge.s-found').length === $$('.scene').length);
    await waitFor(idle);
    const c0 = w.__clicked || 0;
    $('#btnExport').click(); $('#btnExportScenes').click();
    assert.strictEqual((w.__clicked || 0) - c0, 2);
  });

  await ok('Duplikat: satu video yang sama hanya dipakai di satu adegan, sisanya "tidak ditemukan"', async () => {
    reset();
    mode = 'same';
    $('#minScore').value = '0'; // judul tiruan tidak memuat kata kunci; skor 0 harus lolos agar yang diuji adalah dedupe
    $('#narration').value = script;
    $('#btnSearch').click(); // Auto Search
    await waitFor(() => $$('.scene').length === 5 && !$('#btnSearch').disabled && $$('.status-badge').every(b => b.textContent !== 'Mencari...' && b.textContent !== 'Belum dicari'), 30000);
    assert.strictEqual($$('.card.selected').length, 1);
    assert.strictEqual($$('.status-badge.s-notfound').length, 4);
    assert.ok($('.scenes, #results').textContent.includes('duplikat disembunyikan'));
    assert.ok($('#results').textContent.includes('Tidak ada hasil yang dikarang'));
    $('#minScore').value = '30';
  });

  await ok('Tidak ditemukan: tidak ada kartu dan tidak ada hasil karangan', async () => {
    reset(); mode = 'generic';
    // mode kosong lewat sumber dimatikan? gunakan mode unrelated agar skor rendah
    mode = 'unrelated';
    $('#narration').value = script;
    $('#btnSearch').click();
    await waitFor(() => $$('.scene').length === 5 && !$('#btnSearch').disabled && $$('.status-badge').every(b => b.textContent === 'Tidak ditemukan'), 30000);
    assert.strictEqual($$('.card').length, 0);
    const hb = btn($('.scene'), 'Tampilkan');
    assert.ok(hb, 'tombol tampilkan hasil skor rendah tidak ada');
    hb.click();
    assert.ok($('.scene').querySelectorAll('.card').length >= 1);
    assert.ok($('.scene').querySelector('.badge.score.lo'));
  });

  await ok('Error server: status Error dengan pesan jelas, tidak ada kartu', async () => {
    reset(); mode = 'error';
    $('#narration').value = script;
    $('#btnSearch').click();
    await waitFor(() => $$('.scene').length === 5 && !$('#btnSearch').disabled && $$('.status-badge').every(b => b.textContent === 'Error'), 30000);
    assert.ok($('#results').textContent.includes('HTTP 503'));
    assert.strictEqual($$('.card').length, 0);
    assert.ok($('#status').className.includes('err'));
  });

  await ok('Mode kata kunci V1 dan Hentikan', async () => {
    reset(); mode = 'generic';
    $('#narration').value = 'laut, hutan, kereta api';
    $('#btnSearch').click();
    await waitFor(() => $$('.scene').length === 3 && !$('#btnSearch').disabled && $$('.status-badge.s-found').length === 3, 30000);
    assert.strictEqual($$('.card.selected').length, 3);
  });

  await ok('Validasi input: kosong dan terlalu panjang', async () => {
    reset();
    $('#narration').value = '   ';
    $('#btnAnalyze').click();
    await waitFor(() => $('#status').textContent.includes('Isi naskah'));
    $('#narration').value = 'a. '.repeat(40000);
    $('#btnAnalyze').click();
    await waitFor(() => $('#status').textContent.includes('terlalu panjang'));
    assert.strictEqual($$('.scene').length, 0);
  });

  console.log('\n' + n + ' pengujian UI lulus. Error JS: ' + (errors.length ? JSON.stringify(errors) : 'tidak ada'));
  if (errors.length) process.exit(1);
})().catch(e => { console.error('GAGAL:', e.message); console.error(e.stack.split('\n').slice(0, 4).join('\n')); process.exit(1); });
