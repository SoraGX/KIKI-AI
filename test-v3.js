/* Uji V3 (node test-v3.js). fetch DIGANTI data tiruan, hanya untuk pengujian logika.
 * Tidak menguji koneksi nyata ke Wikimedia/Internet Archive dan TIDAK membuktikan akurasi
 * pada naskah sungguhan: naskah berlabel di bawah ditulis sendiri oleh pembuat sistem. */
const assert = require('assert');
const fs = require('fs');
const S = require('./intel.js');
let n = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log('ok  -', name); });

/* ---------- Naskah berlabel (satu elemen array = satu adegan yang diharapkan) ---------- */
const SCRIPT_ID = [
  'Pagi itu, kabut tipis menyelimuti pelabuhan Paotere di Makassar. Para nelayan menurunkan hasil tangkapan dari perahu kayu mereka. Bau ikan dan suara tawar-menawar memenuhi dermaga yang ramai.',
  'Pada tahun 1950, pelabuhan ini masih menjadi pusat perdagangan rempah. Kapal layar berlabuh berdampingan di tepi dermaga. Para pedagang mencatat muatan di atas lembaran kertas tua.',
  'Beberapa tahun kemudian, pemerintah membangun jalan raya menuju kota Parepare. Truk-truk besar mulai membawa hasil laut ke pasar. Lalu lintas di jalan itu semakin padat setiap hari.',
  'Sementara itu, di Jakarta, para ilmuwan sedang menguji mesin penyulingan air laut di laboratorium. Mereka mencatat setiap perubahan pada layar komputer. Hasil percobaan itu akan dipakai di desa-desa pesisir.',
  'Kini, anak-anak nelayan belajar di sekolah baru dekat pantai. Mereka bermain bola di halaman sambil menunggu ombak surut. Matahari terbenam mewarnai langit dengan warna jingga.'
];
const SCRIPT_EN = [
  'In the early morning, fishermen pushed their wooden boats into the calm sea. Seagulls circled above the harbor. The water was quiet and the sky turned orange.',
  'In 1962, a new railway reached the town of Kirkby. Steam trains carried coal from the mines to the coast. Workers loaded the wagons by hand under the grey sky.',
  'Meanwhile, in London, engineers were testing a new radio transmitter in a small laboratory. They recorded each result on paper. The experiment would change how ships communicated at sea.',
  'Today, tourists walk along the old harbor wall. They take photographs of the lighthouse and buy fish in the market. Children play football on the sand near the water.'
];
// Tanpa penanda eksplisit: hanya pergeseran topik
const SCRIPT_TOPIC = [
  'Gajah adalah hewan darat terbesar di dunia. Hewan ini hidup berkelompok dan memakan dedaunan serta rumput sepanjang hari. Kelompok gajah dipimpin oleh seekor induk betina yang paling tua.',
  'Komputer modern bekerja dengan memproses data menjadi angka biner. Teknologi ini dipakai pada telepon, mobil, dan mesin pabrik. Para ilmuwan terus mengembangkan komputer yang lebih cepat.',
  'Gunung berapi terbentuk ketika magma naik dari dalam bumi. Letusan melempar abu dan batu ke udara. Lava mengalir menuruni lereng dan membakar hutan di sekitarnya.'
];
// Satu adegan yang berkelanjutan: seharusnya TIDAK dipecah
const SCRIPT_ONE = [
  'Ombak menghantam pantai dengan suara yang keras. Para nelayan menarik jaring ke atas perahu kecil. Burung camar terbang rendah mengikuti perahu. Air laut berkilau di bawah matahari. Seorang nelayan tua tersenyum sambil merapikan jaring.'
];

function sentenceStarts(scenesText) { // indeks kalimat tempat tiap adegan dimulai
  const starts = []; let idx = 0;
  scenesText.forEach(t => { starts.push(idx); idx += S.splitSentences(t).length; });
  return starts;
}
function evaluate(scenesText, joiner) {
  const text = scenesText.join(joiner);
  const r = S.analyzeScript(text);
  const expected = new Set(sentenceStarts(scenesText));
  const found = new Set(); let idx = 0;
  r.scenes.forEach(s => { found.add(idx); idx += s.sentences; });
  let tp = 0; found.forEach(x => { if (expected.has(x)) tp++; });
  return { r, precision: tp / found.size, recall: tp / expected.size, expected: expected.size, found: found.size, tp };
}

(async () => {
  await ok('splitSentences: singkatan dan desimal tidak memecah', () => {
    const s = S.splitSentences('Dr. Budi tiba pukul 3.30 di Jl. Merdeka No. 5. Ia membawa Rp. 5 juta. Lalu pergi.');
    assert.strictEqual(s.length, 3, JSON.stringify(s.map(x => x.text)));
  });
  await ok('splitSentences: teks tanpa titik tetap satu kalimat (tidak hilang)', () => {
    assert.strictEqual(S.splitSentences('tanpa tanda baca sama sekali di sini').length, 1);
  });
  await ok('detectLanguage', () => {
    assert.strictEqual(S.detectLanguage('Para nelayan menarik jaring di atas perahu yang kecil'), 'id');
    assert.strictEqual(S.detectLanguage('The fishermen pulled the nets into the boat and went to the harbor'), 'en');
  });
  await ok('Integritas: teks adegan = naskah asli (tidak ada yang terpotong/hilang)', () => {
    [SCRIPT_ID, SCRIPT_EN, SCRIPT_TOPIC, SCRIPT_ONE].forEach(sc => {
      [' ', '\n\n', '\n'].forEach(j => {
        const r = S.analyzeScript(sc.join(j));
        assert.ok(r.integrity.ok, 'integritas gagal');
      });
    });
  });
  await ok('Naskah teks contoh (sample-naskah.txt) utuh dan 5 adegan', () => {
    const t = fs.readFileSync(__dirname + '/sample-naskah.txt', 'utf8');
    const r = S.analyzeScript(t);
    assert.ok(r.integrity.ok);
    assert.strictEqual(r.scenes.length, 5, 'adegan: ' + r.scenes.length);
  });

  const report = [];
  await ok('Deteksi batas adegan: naskah ID dengan penanda (laporan precision/recall)', () => {
    const a = evaluate(SCRIPT_ID, '\n\n'), b = evaluate(SCRIPT_ID, ' ');
    report.push(['ID + paragraf', a], ['ID satu paragraf', b]);
    assert.ok(a.recall >= 0.8 && a.precision >= 0.8, JSON.stringify([a.precision, a.recall]));
    assert.ok(b.recall >= 0.8 && b.precision >= 0.8, JSON.stringify([b.precision, b.recall]));
  });
  await ok('Deteksi batas adegan: naskah EN', () => {
    const a = evaluate(SCRIPT_EN, ' ');
    report.push(['EN satu paragraf', a]);
    assert.ok(a.recall >= 0.75 && a.precision >= 0.75, JSON.stringify([a.precision, a.recall]));
  });
  await ok('Deteksi batas adegan: hanya pergeseran topik (dicatat, tidak dijamin)', () => {
    const a = evaluate(SCRIPT_TOPIC, ' ');
    report.push(['topik saja', a]);
  });
  await ok('Tidak memecah adegan tunggal yang berkelanjutan', () => {
    const r = S.analyzeScript(SCRIPT_ONE[0]);
    report.push(['adegan tunggal (jumlah adegan)', { found: r.scenes.length, expected: 1, precision: NaN, recall: NaN }]);
    assert.strictEqual(r.scenes.length, 1);
  });
  await ok('Naskah panjang (~3500 kata) diproses cepat dan utuh, batas maxScenes dipatuhi', () => {
    const base = SCRIPT_ID.join(' ');
    const long = Array.from({ length: 15 }, () => base).join('\n\n');
    const t0 = Date.now();
    const r = S.analyzeScript(long, { maxScenes: 40 });
    const ms = Date.now() - t0;
    assert.ok(r.integrity.ok);
    assert.ok(r.scenes.length <= 40 && r.scenes.length >= 20, 'adegan ' + r.scenes.length);
    assert.ok(ms < 1500, 'terlalu lambat: ' + ms + ' ms');
    console.log('      (kata: ' + r.stats.words + ', adegan: ' + r.scenes.length + ', ' + ms + ' ms)');
  });
  await ok('Batas jumlah adegan menggabung batas terlemah, teks tetap utuh', () => {
    const long = Array.from({ length: 10 }, () => SCRIPT_ID.join('\n\n')).join('\n\n');
    const r = S.analyzeScript(long, { maxScenes: 10 });
    assert.ok(r.scenes.length <= 10 && r.integrity.ok && r.stats.mergedBoundaries > 0);
  });
  await ok('Naskah terlalu panjang ditolak dengan pesan jelas (tidak dipotong diam-diam)', () => {
    assert.throws(() => S.analyzeScript('a. '.repeat(40000)), /terlalu panjang/);
  });
  await ok('Teks hard-wrap (baris dipatahkan di tengah kalimat) tidak jadi banyak adegan', () => {
    const wrapped = 'Ombak menghantam pantai dengan suara yang keras dan para nelayan\nmenarik jaring ke atas perahu kecil sambil melihat burung camar\nyang terbang rendah mengikuti perahu mereka di atas air laut\nyang berkilau di bawah sinar matahari pagi yang hangat.';
    const r = S.analyzeScript(wrapped);
    assert.strictEqual(r.scenes.length, 1);
  });
  await ok('Mode kata kunci V1 tetap bekerja', () => {
    const r = S.analyzeScript('laut, hutan, kereta api');
    assert.strictEqual(r.mode, 'keywords');
    assert.deepStrictEqual(r.scenes.map(s => s.text), ['laut', 'hutan', 'kereta api']);
    assert.ok(r.scenes[0].keywords.some(k => k.text === 'sea'));
  });
  await ok('Kata kunci: 3-5 per adegan bila bahan cukup, bahasa Inggris', () => {
    const r = S.analyzeScript(SCRIPT_ID.join('\n\n'));
    r.scenes.forEach(s => {
      assert.ok(s.keywords.length >= 3 && s.keywords.length <= 5, 'adegan ' + s.index + ': ' + s.keywords.length);
      s.keywords.forEach(k => assert.ok(/^[\x00-\x7F]+$/.test(k.text), 'bukan ASCII/Inggris: ' + k.text));
    });
  });
  await ok('Kata kunci: nama tempat ikut dan tahun di strategi spesifik', () => {
    const info = S.generateSceneInfo('Pada tahun 1945, pecah perang di Surabaya. Tentara berlari melewati jalan yang penuh asap.', { strategy: 2, knownNames: new Set(['surabaya']) });
    assert.strictEqual(info.keywords[0].text, 'Surabaya');
    assert.ok(info.keywords.some(k => k.text === '1945' && k.type === 'year'));
  });
  await ok('Regenerate: strategi berbeda menghasilkan daftar berbeda', () => {
    const t = SCRIPT_ID[0];
    const sets = [0, 1, 2, 3].map(st => S.generateSceneInfo(t, { strategy: st, knownNames: new Set(['makassar', 'paotere']) }).keywords.map(k => k.text).join('|'));
    assert.ok(new Set(sets).size >= 3, sets.join(' // '));
  });
  await ok('Kata tidak dikenal: peringatan jujur, tidak mengarang kata kunci', () => {
    const info = S.generateSceneInfo('Sempoyongan menyusuri kegelapan berselimut kesunyian.', {});
    assert.ok(info.keywords.length < 3 && info.warnings.length >= 1);
    assert.ok(info.untranslated.length >= 2);
  });
  await ok('Kamus tambahan dipakai', () => {
    const { dict, bad } = S.parseCustomDict('sempoyongan = staggering\nrusak\nkesunyian: silence');
    assert.strictEqual(bad, 1);
    const info = S.generateSceneInfo('Sempoyongan menyusuri kesunyian.', { customDict: dict });
    assert.ok(info.keywords.some(k => k.text === 'staggering') && info.keywords.some(k => k.text === 'silence'));
  });
  await ok('scoreRelevance: cocok vs tidak cocok', () => {
    const kws = [{ text: 'waves', type: 'text' }, { text: 'beach', type: 'text' }, { text: 'sunset', type: 'text' }];
    const good = S.scoreRelevance({ title: 'Waves on a beach at sunset.webm', description: '', categories: '' }, kws);
    const meta = S.scoreRelevance({ title: 'VID_2020.webm', description: '', categories: 'Videos of beaches|Waves' }, kws);
    const bad = S.scoreRelevance({ title: 'Cat sleeping.webm', description: 'a cat', categories: '' }, kws);
    assert.strictEqual(good.score, 100);
    assert.ok(meta.score > 30 && meta.score < 100);
    assert.strictEqual(bad.score, 0);
  });

  /* ---------- findFootage dengan fetch tiruan ---------- */
  const mkPage = (id, title, cats) => ({ pageid: id, index: id, title: 'File:' + title, imageinfo: [{ url: 'https://u/' + title, descriptionurl: 'https://c/' + title, mime: 'video/webm', size: 1000, extmetadata: { LicenseShortName: { value: 'CC0' }, LicenseUrl: { value: 'https://creativecommons.org/publicdomain/zero/1.0/' }, Artist: { value: 'Ani' }, Categories: { value: cats || '' } } }] });
  function mockCommons(handler) {
    global.fetch = async url => {
      if (url.includes('commons.wikimedia.org')) {
        const q = decodeURIComponent(new URL(url).searchParams.get('gsrsearch')).replace(' filetype:video', '');
        const v = handler(q);
        if (v instanceof Error) throw v;
        if (v && v.status) return { ok: false, status: v.status, json: async () => ({}) };
        return { ok: true, status: 200, json: async () => ({ query: { pages: v || [] } }) };
      }
      throw new Error('host tak terduga');
    };
  }
  const KW = [{ text: 'waves', type: 'text' }, { text: 'beach', type: 'text' }, { text: 'sunset', type: 'text' }];

  await ok('findFootage: hasil bernilai, diurutkan skor, dengan metadata asli', async () => {
    mockCommons(() => [mkPage(1, 'Waves on beach at sunset.webm'), mkPage(2, 'Random clip.webm', 'Beach')]);
    const r = await S.findFootage({ keywords: KW, commons: true, archive: false, limit: 6, minScore: 30 });
    assert.strictEqual(r.status, 'found');
    assert.strictEqual(r.candidates[0].title, 'Waves on beach at sunset.webm');
    assert.strictEqual(r.candidates[0].author, 'Ani');
    assert.strictEqual(r.candidates[0].license, 'CC0');
    assert.ok(r.candidates[0].score > r.candidates[r.candidates.length - 1].score || r.candidates.length === 1);
  });
  await ok('findFootage: skor rendah disembunyikan, status notfound (tidak mengarang)', async () => {
    mockCommons(() => [mkPage(5, 'Cat sleeping.webm')]);
    const r = await S.findFootage({ keywords: KW, commons: true, archive: false, limit: 6, minScore: 30 });
    assert.strictEqual(r.status, 'notfound');
    assert.strictEqual(r.candidates.length, 0);
    assert.strictEqual(r.hidden.length, 1);
  });
  await ok('findFootage: hasil kosong -> notfound', async () => {
    mockCommons(() => []);
    const r = await S.findFootage({ keywords: KW, commons: true, archive: false, minScore: 30 });
    assert.strictEqual(r.status, 'notfound');
    assert.strictEqual(r.candidates.length + r.hidden.length, 0);
  });
  await ok('findFootage: semua sumber gagal -> status error + pesan', async () => {
    mockCommons(() => ({ status: 503 }));
    const r = await S.findFootage({ keywords: KW, commons: true, archive: false, minScore: 30 });
    assert.strictEqual(r.status, 'error');
    assert.ok(r.errors[0].includes('503'));
    assert.strictEqual(r.usedQueries.length, 1, 'tidak boleh mengulang query saat jaringan gagal');
  });
  await ok('findFootage: duplikat (id/judul sama, atau dipakai adegan lain) dibuang', async () => {
    mockCommons(() => [mkPage(1, 'Waves on beach at sunset.webm'), mkPage(2, 'Waves on beach at sunset.ogv'), mkPage(3, 'Beach waves golden sunset.webm')]);
    const exclude = new Set(S.dedupeKeys({ title: 'Beach waves golden sunset.webm', previewUrl: 'https://u/Beach waves golden sunset.webm' }));
    const r = await S.findFootage({ keywords: KW, commons: true, archive: false, limit: 6, minScore: 0, excludeKeys: exclude });
    const titles = r.candidates.map(c => c.title);
    assert.ok(!titles.includes('Beach waves golden sunset.webm'));
    assert.strictEqual(titles.filter(t => t.startsWith('Waves on beach')).length, 1, titles.join(' | '));
    assert.ok(r.dupHidden >= 1);
  });
  await ok('findFootage: tanpa kata kunci -> notfound tanpa memanggil jaringan', async () => {
    global.fetch = async () => { throw new Error('tidak boleh dipanggil'); };
    const r = await S.findFootage({ keywords: [], commons: true, archive: true });
    assert.strictEqual(r.status, 'notfound');
  });
  await ok('buildQueryLadder', () => {
    assert.deepStrictEqual(S.buildQueryLadder(KW, 4), ['waves beach', 'waves sunset', 'waves', 'beach sunset']);
  });

  console.log('\n--- Laporan deteksi batas adegan (naskah buatan sendiri, BUKAN bukti akurasi umum) ---');
  report.forEach(([name, e]) => console.log(name.padEnd(34), 'diharapkan:', e.expected, 'ditemukan:', e.found,
    isNaN(e.precision) ? '' : ('precision ' + e.precision.toFixed(2) + ' recall ' + e.recall.toFixed(2))));
  console.log('\n' + n + ' pengujian V3 lulus.');
})().catch(e => { console.error('GAGAL:', e); process.exit(1); });
