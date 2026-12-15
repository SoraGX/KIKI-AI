/* ikoAS AI V3 - intel.js : Long Script Intelligence
 *
 * PENTING: ini sistem BERBASIS ATURAN (heuristik, kamus, penanda bahasa), BUKAN model AI.
 * Ia tidak "memahami" cerita. Ia mendeteksi sinyal permukaan (paragraf, penanda waktu,
 * tahun, nama tempat, pergeseran kosakata) dan memakainya untuk membagi naskah.
 * Skor relevansi hanya mengukur tumpang-tindih kata kunci dengan teks metadata video
 * (judul, deskripsi, kategori); bukan verifikasi isi gambar.
 *
 * Bergantung pada core.js (IkoCore). Tidak memakai DOM. Tidak memakai API key. */
(function (root) {
  'use strict';
  const Core = (typeof module !== 'undefined' && module.exports) ? require('./core.js') : root.IkoCore;

  /* ================= Kamus dan daftar kata ================= */
  const ID_FUNC = new Set(('yang dan di ke dari untuk pada dengan ini itu adalah akan juga atau tidak ada dalam oleh ' +
    'sebagai karena saat ketika lalu kemudian sudah telah masih sangat para saya kami kita mereka dia nya').split(' '));
  const EN_FUNC = new Set(('the and of to in on at for with by from is are was were be this that it as into over under ' +
    'which their there said says would could when while where what who whom because about after before again other some ' +
    'such only still many much more most then than them they been being have having will just also even never ever upon ' +
    'around through during between against without within along among every another make made makes take took come came ' +
    'goes went gone back down away called known began become became however though although since until might must shall ' +
    'really almost quite year years day days week weeks month months later earlier ago today tomorrow yesterday time times ' +
    'first second third one two three four five six seven eight nine ten tahun hari minggu bulan kemudian kali pertama kedua ' +
    'dua tiga empat lima enam tujuh delapan sembilan sepuluh puluh ratus ribu').split(' '));
  const MONTHDAY = new Set(('januari februari maret april mei juni juli agustus september oktober november desember ' +
    'senin selasa rabu kamis jumat sabtu minggu january february march may june july august october december monday ' +
    'tuesday wednesday thursday friday saturday sunday').split(' '));

  const EXTRA = {
    'nelayan': 'fisherman', 'jaring': 'fishing net', 'pelaut': 'sailor', 'bendungan': 'dam', 'pegunungan': 'mountains',
    'perbukitan': 'hills', 'padang': 'field', 'ladang': 'farm', 'kebun': 'garden', 'toko': 'shop', 'restoran': 'restaurant',
    'dapur': 'kitchen', 'kantor': 'office', 'pekerja': 'workers', 'buruh': 'workers', 'demonstrasi': 'protest',
    'upacara': 'ceremony', 'pernikahan': 'wedding', 'festival': 'festival', 'konser': 'concert', 'tari': 'dance',
    'pasukan': 'troops', 'senjata': 'weapons', 'tank': 'tank', 'benteng': 'fort', 'kastil': 'castle', 'raja': 'king',
    'ratu': 'queen', 'presiden': 'president', 'pidato': 'speech', 'dokumen': 'documents', 'surat': 'letter',
    'koran': 'newspaper', 'radio': 'radio', 'televisi': 'television', 'telepon': 'telephone', 'mesin': 'machine',
    'baja': 'steel', 'kayu': 'wood', 'besi': 'iron', 'emas': 'gold', 'batubara': 'coal', 'kilang': 'refinery',
    'turbin': 'turbine', 'letusan': 'eruption', 'abu': 'ash', 'tsunami': 'tsunami', 'kebakaran': 'fire',
    'kekeringan': 'drought', 'hutan hujan': 'rainforest', 'mangrove': 'mangrove', 'kolam': 'pond', 'pulau': 'island',
    'teluk': 'bay', 'selat': 'strait', 'tebing': 'cliff', 'gua': 'cave', 'lembah': 'valley', 'padang rumput': 'grassland',
    'tebu': 'sugarcane', 'sawit': 'palm oil', 'karet': 'rubber', 'kapas': 'cotton', 'garam': 'salt', 'gula': 'sugar',
    'beras': 'rice', 'roti': 'bread', 'daging': 'meat', 'sayur': 'vegetables', 'buah': 'fruit', 'susu': 'milk',
    'rempah': 'spices', 'perahu layar': 'sailboat', 'kapal selam': 'submarine', 'helikopter': 'helicopter',
    'kereta api': 'train', 'jalan raya': 'highway', 'lalu lintas': 'traffic', 'bus': 'bus', 'truk': 'truck',
    'sungai': 'river', 'nelayan tradisional': 'fisherman', 'ombak besar': 'big waves', 'matahari terbenam': 'sunset',
    'matahari terbit': 'sunrise', 'fajar': 'dawn', 'bulan purnama': 'full moon', 'bayi': 'baby', 'ibu': 'mother',
    'ayah': 'father', 'guru': 'teacher', 'murid': 'students', 'siswa': 'students', 'mahasiswa': 'students',
    'universitas': 'university', 'laboratorium': 'laboratory', 'ilmuwan': 'scientist', 'peneliti': 'researcher',
    'kota tua': 'old town', 'perkotaan': 'urban', 'gedung pencakar langit': 'skyscraper', 'monumen': 'monument',
    'museum': 'museum', 'patung': 'statue', 'lukisan': 'painting', 'seniman': 'artist', 'pasar tradisional': 'market'
  };
  const DICT_BASE = Object.assign(Object.create(null), Core.ID_EN, EXTRA);

  const RELATED = {
    'sea': ['ocean', 'waves'], 'ocean': ['sea', 'waves'], 'beach': ['coast', 'sand'], 'waves': ['sea', 'coast'],
    'forest': ['trees', 'woods'], 'mountain': ['hills', 'landscape'], 'mountains': ['hills', 'landscape'],
    'city': ['street', 'urban'], 'village': ['rural', 'houses'], 'road': ['street', 'traffic'], 'river': ['stream', 'water'],
    'war': ['battle', 'military'], 'soldier': ['army', 'military'], 'troops': ['army', 'military'], 'fire': ['flames', 'burning'],
    'rain': ['storm', 'weather'], 'storm': ['clouds', 'weather'], 'fisherman': ['fishing', 'boat'], 'boat': ['sea', 'harbor'],
    'ship': ['sea', 'harbor'], 'harbor': ['ship', 'port'], 'market': ['street', 'vendors'], 'farmer': ['farm', 'agriculture'],
    'rice field': ['farm', 'agriculture'], 'farm': ['agriculture', 'field'], 'factory': ['industry', 'workers'],
    'airplane': ['aircraft', 'flight'], 'train': ['railway', 'station'], 'sunset': ['evening', 'sky'], 'sun': ['sky', 'sunrise'],
    'night': ['city lights', 'dark'], 'space': ['stars', 'planet'], 'stars': ['night sky', 'space'], 'robot': ['technology', 'machine'],
    'computer': ['technology', 'screen'], 'children': ['school', 'playing'], 'people': ['crowd', 'street'], 'flood': ['water', 'disaster'],
    'earthquake': ['disaster', 'ruins'], 'volcano': ['eruption', 'smoke'], 'smoke': ['fire', 'pollution'], 'desert': ['sand', 'dunes'],
    'snow': ['winter', 'ice'], 'bird': ['wildlife', 'flying'], 'temple': ['ancient', 'architecture'], 'flag': ['ceremony', 'crowd'],
    'hero': ['monument', 'ceremony'], 'history': ['archive', 'historical'], 'bridge': ['river', 'architecture'],
    'building': ['architecture', 'city'], 'house': ['village', 'architecture'], 'money': ['economy', 'coins'],
    'economy': ['money', 'market'], 'energy': ['power', 'electricity'], 'electricity': ['power', 'energy'], 'oil': ['refinery', 'industry'],
    'mining': ['industry', 'workers'], 'bomb': ['explosion', 'war'], 'hospital': ['doctor', 'medical'], 'doctor': ['hospital', 'medical'],
    'school': ['children', 'classroom'], 'students': ['school', 'classroom'], 'cooking': ['kitchen', 'food'], 'food': ['cooking', 'market'],
    'sports': ['stadium', 'athletes'], 'football': ['stadium', 'match'], 'music': ['concert', 'instrument'], 'dancing': ['dance', 'performance'],
    'flower': ['garden', 'nature'], 'tree': ['forest', 'leaves'], 'animal': ['wildlife', 'nature'], 'nature': ['landscape', 'forest'],
    'lake': ['water', 'landscape'], 'waterfall': ['river', 'nature'], 'clouds': ['sky', 'weather'], 'sky': ['clouds', 'sunset'],
    'island': ['sea', 'beach'], 'coral reef': ['underwater', 'fish'], 'whale': ['ocean', 'marine'], 'dolphin': ['ocean', 'marine'],
    'fish': ['underwater', 'sea'], 'ceremony': ['crowd', 'flag'], 'protest': ['crowd', 'street'], 'king': ['palace', 'history'],
    'castle': ['fort', 'history'], 'fort': ['castle', 'history'], 'cave': ['rocks', 'underground'], 'moon': ['night sky', 'stars']
  };

  const MOOD = {
    'war': 'tegang dan dramatis', 'battle': 'tegang dan dramatis', 'soldier': 'tegang', 'troops': 'tegang', 'bomb': 'tegang dan dramatis',
    'weapons': 'tegang', 'fire': 'dramatis', 'storm': 'suram dan dramatis', 'rain': 'muram', 'flood': 'genting', 'earthquake': 'genting',
    'sea': 'tenang', 'beach': 'tenang', 'sunset': 'hangat dan tenang', 'forest': 'sejuk dan tenang', 'mountain': 'megah',
    'city': 'ramai', 'market': 'ramai dan hidup', 'protest': 'ramai dan tegang', 'night': 'sunyi dan gelap', 'robot': 'modern dan futuristik',
    'technology': 'modern', 'space': 'luas dan megah', 'desert': 'gersang', 'snow': 'dingin', 'history': 'klasik/arsip'
  };
  const PEOPLE = new Set(['people', 'children', 'farmer', 'fisherman', 'woman', 'man', 'soldier', 'doctor', 'workers', 'sailor',
    'king', 'queen', 'president', 'students', 'teacher', 'scientist', 'mother', 'father', 'baby', 'troops']);
  const PLACE_NOUNS = new Set(('hutan laut pantai kota desa gunung sungai pelabuhan pasar sekolah rumah gurun danau pulau istana benteng ' +
    'candi masjid gereja pabrik stasiun bandara kantor toko kebun sawah ladang taman lembah gua kampung jalan forest sea beach city town ' +
    'village mountain river harbor harbour port market school house desert lake island palace fort temple mosque church factory station ' +
    'airport office shop farm field park valley cave street road').split(' '));
  const DAYPART = {
    malam: 'malam hari', night: 'malam hari', pagi: 'pagi hari', morning: 'pagi hari', siang: 'siang hari', afternoon: 'siang hari',
    sore: 'sore hari', evening: 'sore/malam hari', senja: 'senja', sunset: 'senja', subuh: 'subuh/fajar', dawn: 'fajar', sunrise: 'matahari terbit'
  };

  /* ================= Penanda alur (regex) ================= */
  const STRONG_TIME = [
    /^(?:keesokan\s+(?:harinya|paginya|malamnya|siangnya)|esok\s+(?:harinya|paginya)|paginya|malamnya|siangnya|sorenya|harinya)\b/i,
    /^(?:pagi|siang|sore|malam|senja|subuh)\s+(?:itu|harinya|hari|tiba|menjelang)\b/i,
    /^(?:(?:beberapa|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|puluh|belas|ratus|ribu|puluhan|\d+)\s+){1,3}(?:hari|minggu|bulan|tahun|jam|menit|abad|dekade)\s+(?:kemudian|setelah|sebelum|lalu|berselang|berikutnya)\b/i,
    /^(?:setelah|sesudah|sebelum|selama|sejak|menjelang)\s+(?:itu|waktu|beberapa|tahun|hari|minggu|bulan|perang)\b/i,
    /^(?:pada|di)\s+(?:tahun|abad|bulan|tanggal|hari|malam|pagi|sore|siang|akhir|awal|pertengahan|dekade)\b/i,
    /^(?:pada|di)\s+(?:\d{1,2}\s+)?(?:januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\b/i,
    /^(?:dahulu|dulu|zaman dahulu|pada zaman)\b/i,
    /^(?:the next|that|later that|one|every|early|late)\s+(?:day|morning|night|evening|afternoon|week|month|year)\b/i,
    /^(?:\w+\s+){0,2}(?:days?|weeks?|months?|years?|decades?)\s+(?:later|earlier|before|after|ago)\b/i,
    /^(?:in|by|during|since|until|after|before)\s+(?:the\s+)?(?:year\s+)?(?:1[0-9]{3}|20[0-9]{2})\b/i,
    /^(?:in|during|after|before|by)\s+(?:the\s+)?(?:early|late|mid|middle|spring|summer|autumn|fall|winter|january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
    /^(?:\d{1,2}\s+)?(?:januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(?:1[0-9]{3}|20[0-9]{2})\b/i
  ];
  const WEAK_TIME = [
    /^(?:sementara itu|kini|sekarang|saat ini|hari ini|belakangan|akhirnya|kemudian|lalu|selanjutnya)\b/i,
    /^(?:meanwhile|today|now|nowadays|eventually|finally|afterwards?|later|then)\b/i
  ];
  const EVENT = [
    /^(?:tiba-tiba|mendadak|namun|tetapi|akan tetapi|sayangnya|di sisi lain|ternyata)\b/i,
    /^(?:suddenly|however|but|unfortunately|on the other hand|yet)\b/i
  ];
  const TOPIC = [
    /^(?:pertama|kedua|ketiga|keempat|kelima|terakhir|yang terakhir|bab|bagian|berikutnya)\b/i,
    /^(?:first(?:ly)?|second(?:ly)?|third(?:ly)?|next|lastly|chapter|part)\b/i
  ];
  const CUT_THRESHOLD = 3;
  const ABBR = new Set(['dr', 'prof', 'ir', 'drs', 'hj', 'h', 'mr', 'mrs', 'ms', 'st', 'no', 'vs', 'dll', 'dsb', 'dst', 'yg', 'dgn',
    'tgl', 'sd', 'jl', 'rp', 'sdr', 'bpk', 'ibu', 'kol', 'jend', 'let', 'mayjen', 'etc', 'inc', 'jr', 'sr', 'dkk']);

  /* ================= Util dasar ================= */
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  const isStopish = w => Core.STOP.has(w) || ID_FUNC.has(w) || EN_FUNC.has(w);
  const TOKEN_SRC = "[\\p{L}\\p{N}][\\p{L}\\p{N}'’-]*";

  function tokensWithPos(text) {
    const re = new RegExp(TOKEN_SRC, 'gu');
    const out = [];
    let m;
    while ((m = re.exec(text))) out.push({ t: m[0], i: m.index, e: m.index + m[0].length });
    return out;
  }
  function wordCount(text) { return Core.tokenize(text).length; }

  function detectLanguage(text) {
    let idN = 0, enN = 0;
    Core.tokenize(text).forEach(t => { if (ID_FUNC.has(t)) idN++; if (EN_FUNC.has(t)) enN++; });
    return (enN >= 3 && enN > idN * 1.2) ? 'en' : 'id';
  }

  function parseCustomDict(text) {
    const dict = {};
    let bad = 0;
    String(text || '').split(/\n+/).forEach(line => {
      const l = line.trim();
      if (!l) return;
      const m = l.match(/^(.+?)\s*[=:]\s*(.+)$/);
      if (!m) { bad++; return; }
      const k = m[1].trim().toLowerCase(), v = m[2].trim();
      if (k && v) dict[k] = v; else bad++;
    });
    return { dict, bad };
  }
  function buildDict(custom) {
    const d = Object.assign(Object.create(null), DICT_BASE);
    if (custom) Object.keys(custom).forEach(k => { d[k.toLowerCase()] = custom[k]; });
    return d;
  }

  function stemTok(t) {
    t = String(t).toLowerCase();
    if (t.length > 4 && t.endsWith('ies')) return t.slice(0, -3) + 'y';
    if (t.length > 4 && /(?:ch|sh|x|ss|z)es$/.test(t)) return t.slice(0, -2); // beaches -> beach
    if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) t = t.slice(0, -1);
    if (t.length > 5 && t.endsWith('ing')) t = t.slice(0, -3);
    return t;
  }
  function tokSet(s) {
    const m = String(s || '').toLowerCase().replace(/\.(mp4|webm|ogv|mov|mpg|avi)\b/g, ' ').match(/[\p{L}\p{N}]+/gu) || [];
    return new Set(m.map(stemTok));
  }

  /* ================= Pemecah kalimat ================= */
  function splitParagraph(par) {
    const out = [];
    let start = 0;
    const re = /([.!?…]+)(["”’')\]]*)(\s+)/g;
    let m;
    while ((m = re.exec(par))) {
      const end = m.index + m[1].length + m[2].length;
      const nextCh = par.charAt(m.index + m[0].length);
      if (!nextCh) continue;
      const before = par.slice(start, m.index);
      const lastWord = (before.match(/(\p{L}+)$/u) || [])[1] || '';
      if (m[1] === '.' && (ABBR.has(lastWord.toLowerCase()) || /^\p{Lu}$/u.test(lastWord))) continue;
      if (!/[\p{Lu}\p{N}"“‘'(\[]/u.test(nextCh)) continue;
      out.push(par.slice(start, end).trim());
      start = m.index + m[0].length;
    }
    const rest = par.slice(start).trim();
    if (rest) out.push(rest);
    return out;
  }

  function detectHardWrap(raw) {
    const lines = raw.split('\n').map(s => s.trim()).filter(Boolean);
    if (lines.length < 4) return false;
    let ended = 0, len = 0;
    lines.forEach(l => { len += l.length; if (/[.!?…"”)\]:;]$/.test(l)) ended++; });
    return (ended / lines.length) < 0.5 && (len / lines.length) > 35;
  }

  function splitSentences(text) {
    const raw = String(text || '').replace(/\r\n?/g, '\n');
    const blocks = raw.split(/\n[ \t]*\n+/);
    const hardWrap = detectHardWrap(raw);
    const sentences = [];
    blocks.forEach((block, bi) => {
      const lines = hardWrap ? [block.replace(/\n+/g, ' ')] : block.split(/\n+/);
      lines.forEach((line, li) => {
        const t = line.trim();
        if (!t) return;
        splitParagraph(t).forEach((p, pi) => {
          let br = null;
          if (pi === 0 && sentences.length > 0) br = (li === 0 && bi > 0) ? 'blank' : 'line';
          sentences.push({ text: p, breakBefore: br });
        });
      });
    });
    return sentences;
  }

  function splitLong(text, maxWords) {
    if (wordCount(text) <= maxWords * 1.5) return [text];
    const parts = text.split(/(?<=;)\s+|(?<=,)\s+(?=(?:lalu|kemudian|namun|tetapi|sedangkan|sementara|and then|but|while|then)\b)/i)
      .map(s => s.trim()).filter(Boolean);
    return parts.length > 1 ? parts : [text];
  }

  /* ================= Nama, lokasi, waktu ================= */
  function isSentenceInitial(text, idx) {
    if (/^\s*["“‘'(\[]?$/.test(text.slice(0, idx))) return true;
    const before = text.slice(Math.max(0, idx - 12), idx);
    const abbr = before.match(/(\p{L}+)\.\s+["“‘'(\[]?$/u);
    if (abbr && ABBR.has(abbr[1].toLowerCase())) return false; // "Dr. Budi": titik singkatan, bukan akhir kalimat
    return /(?:[.!?…]["”’')\]]*\s+|\n\s*)["“‘'(\[]?$/.test(before);
  }

  // known === null: mode pengumpulan (hanya nama yang muncul bukan di awal kalimat).
  function findNames(text, known, dict) {
    const toks = tokensWithPos(text);
    const isCap = t => (/^\p{Lu}/u.test(t) && /\p{Ll}/u.test(t)) || /^\p{Lu}{2,6}$/u.test(t);
    const runs = [];
    let cur = null;
    toks.forEach((tk, idx) => {
      if (isCap(tk.t)) {
        if (cur && /^[ \t]+$/.test(text.slice(cur[cur.length - 1].e, tk.i))) cur.push(tk);
        else { cur = [tk]; runs.push(cur); }
      } else cur = null;
    });
    const out = [];
    const seen = new Set();
    runs.forEach(run => {
      const initial = isSentenceInitial(text, run[0].i);
      let r = run.slice();
      while (r.length && (isStopish(r[0].t.toLowerCase()) || dict[r[0].t.toLowerCase()] !== undefined || MONTHDAY.has(r[0].t.toLowerCase()))) r.shift();
      if (!r.length) return;
      const keyOne = r[0].t.toLowerCase();
      if (r.length === 1) {
        if (isStopish(keyOne) || dict[keyOne] !== undefined || MONTHDAY.has(keyOne)) return;
        if (initial && r[0] === run[0] && !(known && known.has(keyOne))) return;
      }
      const name = r.map(x => x.t).join(' ');
      const key = name.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ name, key, start: r[0].i, end: r[r.length - 1].e });
    });
    return out;
  }

  const PREP = '(?:[Dd]i|[Kk]e|[Dd]ari|[Dd]alam|[Mm]enuju|[Ii]n|[Aa]t|[Tt]o|[Ff]rom|[Nn]ear|[Ii]nside|[Aa]cross)';
  // leadOnly: hanya lokasi yang disebut di awal kalimat (penanda pindah latar), bukan di anak kalimat belakang.
  function findLocations(sentence, leadOnly) {
    const out = new Set();
    let m;
    const lead = idx => !leadOnly || sentence.slice(0, idx).split(/\s+/).filter(Boolean).length <= 4;
    const nameRe = new RegExp(PREP + "\\s+((?:\\p{Lu}[\\p{L}'’-]+)(?:\\s+\\p{Lu}[\\p{L}'’-]+){0,2})", 'gu');
    while ((m = nameRe.exec(sentence))) {
      const k = m[1].toLowerCase();
      if (lead(m.index) && !isStopish(k) && !MONTHDAY.has(k)) out.add(k);
    }
    const nounRe = new RegExp(PREP + '\\s+(?:the\\s+|sebuah\\s+|suatu\\s+)?(\\p{L}+(?:\\s\\p{L}+)?)', 'gu');
    while ((m = nounRe.exec(sentence))) {
      if (!lead(m.index)) continue;
      const w = m[1].toLowerCase().split(' ');
      if (w.length > 1 && DICT_BASE[w[0] + ' ' + w[1]] !== undefined) out.add(w[0] + ' ' + w[1]); // frasa seperti "rumah sakit"
      else if (PLACE_NOUNS.has(w[0])) out.add(w[0]);
    }
    return Array.from(out);
  }

  function extractTimeHints(text) {
    const years = Array.from(new Set((text.match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g) || [])));
    const parts = [];
    (text.toLowerCase().match(/\b(malam|pagi|siang|sore|senja|subuh|night|morning|evening|afternoon|sunset|sunrise|dawn)\b/g) || [])
      .forEach(w => { const d = DAYPART[w]; if (d && parts.indexOf(d) < 0) parts.push(d); });
    return { years, dayparts: parts };
  }

  /* ================= Fitur kalimat dan skor batas ================= */
  function sentenceFeatures(s) {
    const lead = s.text.replace(/^[\s"“‘'(\[—–-]+/, '');
    s.tokens = Core.tokenize(s.text);
    s.words = s.tokens.length;
    s.stems = new Set(s.tokens.filter(t => t.length >= 3 && !isStopish(t) && !/^\d+$/.test(t)).map(stemTok));
    s.years = (s.text.match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g) || []);
    s.locs = findLocations(s.text);
    s.locsLead = findLocations(s.text, true);
    const test = list => list.some(re => re.test(lead));
    s.timeStrong = test(STRONG_TIME);
    s.timeWeak = test(WEAK_TIME);
    s.event = test(EVENT);
    s.topic = test(TOPIC);
  }

  function jaccard(a, b) {
    if (!a.size || !b.size) return null;
    let inter = 0;
    a.forEach(x => { if (b.has(x)) inter++; });
    return inter / (a.size + b.size - inter);
  }
  function union(sents) { const u = new Set(); sents.forEach(s => s.stems.forEach(x => u.add(x))); return u; }

  function boundary(S, i) {
    const prev = S[i - 1], cur = S[i];
    let score = 0;
    const reasons = [];
    if (cur.breakBefore === 'blank') { score += 3.5; reasons.push('paragraf baru'); }
    else if (cur.breakBefore === 'line') { score += 3; reasons.push('baris/paragraf baru'); }

    let time = 0;
    if (cur.timeStrong) time = 3;
    const prevYears = [];
    for (let k = i - 1; k >= Math.max(0, i - 4) && !prevYears.length; k--) S[k].years.forEach(y => prevYears.push(y));
    if (cur.years.length && prevYears.length && !cur.years.some(y => prevYears.indexOf(y) >= 0)) time = Math.max(time, 3);
    if (time) { score += time; reasons.push('perubahan waktu'); }
    else if (cur.timeWeak) { score += 1.5; reasons.push('transisi waktu'); }

    if (cur.locsLead.length) {
      const win = new Set();
      for (let k = Math.max(0, i - 3); k < i; k++) S[k].locs.forEach(x => win.add(x));
      if (win.size && !cur.locsLead.some(x => win.has(x))) { score += 2.5; reasons.push('perubahan lokasi'); }
    }
    if (cur.event) { score += 1.5; reasons.push('peristiwa/kontras baru'); }
    if (cur.topic) { score += 1.5; reasons.push('penanda topik'); }

    const A = union(S.slice(Math.max(0, i - 2), i));
    const B = union(S.slice(i, Math.min(S.length, i + 2)));
    if (A.size >= 3 && B.size >= 3) {
      const sim = jaccard(A, B);
      if (sim !== null && sim === 0 && A.size >= 4 && B.size >= 4) { score += 3; reasons.push('pergeseran topik (kosakata sama sekali berbeda)'); }
      else if (sim !== null && sim < 0.08) { score += 2; reasons.push('pergeseran topik'); }
      else if (sim !== null && sim < 0.18) { score += 1; reasons.push('pergeseran topik ringan'); }
    }
    return { score, reasons };
  }

  /* ================= Penyusun adegan ================= */
  function assemble(S, B, o) {
    const n = S.length;
    const w = S.map(s => s.words);
    const sum = (a, b) => { let t = 0; for (let k = a; k < b; k++) t += w[k]; return t; };
    let starts = [0];
    const forced = new Set();

    // Tahap 1: potong di batas kuat, minimal minWords per adegan.
    // Jika batas yang layak ditemukan, lihat 2 kalimat berikutnya: bila ada batas yang lebih kuat, pakai itu
    // (mencegah batas lemah menghalangi batas kuat tepat sesudahnya karena syarat panjang minimum).
    let acc = w[0];
    let i = 1;
    while (i < n) {
      if (acc >= o.minWords && B[i].score >= CUT_THRESHOLD) {
        let best = i;
        for (let j = i + 1; j <= Math.min(n - 1, i + 2); j++) if (B[j].score > B[best].score + 0.01) best = j;
        starts.push(best);
        acc = w[best];
        i = best + 1;
        continue;
      }
      acc += w[i];
      i++;
    }
    const rangesOf = st => st.map((a, k) => [a, k + 1 < st.length ? st[k + 1] : n]);
    if (starts.length > 1) {
      const last = rangesOf(starts).pop();
      if (sum(last[0], last[1]) < o.minWords / 2) starts.pop();
    }

    // Tahap 2: adegan terlalu panjang dipotong di batas terkuat di dalamnya.
    for (let guard = 0; guard < 500; guard++) {
      let changed = false;
      const ranges = rangesOf(starts);
      for (const [a, b] of ranges) {
        const tot = sum(a, b);
        if (tot > o.maxWords && b - a >= 2) {
          const minSide = Math.min(o.minWords / 2, tot / 3);
          let best = -1, bestScore = -1;
          for (let j = a + 1; j < b; j++) {
            if (sum(a, j) < minSide || sum(j, b) < minSide) continue;
            if (B[j].score > bestScore) { bestScore = B[j].score; best = j; }
          }
          if (best < 0) { // fallback: titik terdekat ke tengah
            let acc2 = 0, half = tot / 2, bd = Infinity;
            for (let j = a + 1; j < b; j++) { acc2 = sum(a, j); if (Math.abs(acc2 - half) < bd) { bd = Math.abs(acc2 - half); best = j; } }
          }
          if (best > a) { starts.push(best); forced.add(best); starts.sort((x, y) => x - y); changed = true; break; }
        }
      }
      if (!changed) break;
    }

    // Tahap 3: batasi jumlah adegan dengan menggabung batas terlemah.
    let mergedCount = 0;
    while (starts.length > o.maxScenes) {
      let wi = 1;
      for (let k = 2; k < starts.length; k++) if (B[starts[k]].score < B[starts[wi]].score) wi = k;
      forced.delete(starts[wi]);
      starts.splice(wi, 1);
      mergedCount++;
    }
    return { ranges: rangesOf(starts), forced, mergedCount };
  }

  /* ================= Kata kunci dan deskripsi ================= */
  function generateSceneInfo(text, o) {
    o = o || {};
    const dict = o.dict || buildDict(o.customDict);
    const lang = o.lang || detectLanguage(text);
    const strategy = ((o.strategy || 0) % 4 + 4) % 4;
    const strategyNames = ['seimbang', 'luas (lebih umum)', 'spesifik (nama/tahun)', 'alternatif (turunan)'];

    const toks = tokensWithPos(text);
    const names = findNames(text, o.knownNames || null, dict);
    const inName = i => names.some(n => i >= n.start && i < n.end);
    const items = [];
    const untranslated = [];
    for (let k = 0; k < toks.length; k++) {
      if (inName(toks[k].i)) continue;
      const t = toks[k].t.toLowerCase();
      const bi = k + 1 < toks.length && !inName(toks[k + 1].i) ? t + ' ' + toks[k + 1].t.toLowerCase() : null;
      if (bi && dict[bi] !== undefined) { items.push({ orig: bi, en: dict[bi] }); k++; continue; }
      if (dict[t] !== undefined) { items.push({ orig: t, en: dict[t] }); continue; }
      if (isStopish(t) || t.length < 4 || /^\d+$/.test(t) || MONTHDAY.has(t)) continue;
      if (lang === 'en') items.push({ orig: t, en: t });
      else if (untranslated.indexOf(t) < 0) untranslated.push(t);
    }
    const dictItems = [];
    const seenEn = new Set();
    items.forEach(it => { const k = it.en.toLowerCase(); if (!seenEn.has(k)) { seenEn.add(k); dictItems.push(it); } });

    const related = en => RELATED[en.toLowerCase()] || RELATED[en.toLowerCase().split(' ').pop()] || [];
    const timeHints = extractTimeHints(text);

    const out = [];
    const seen = new Set();
    const add = (t, type) => {
      if (!t) return;
      const k = String(t).toLowerCase();
      if (seen.has(k) || out.length >= 5) return;
      seen.add(k); out.push({ text: t, type });
    };
    const addDict = list => list.forEach(it => add(it.en, 'text'));
    const addNames = list => list.forEach(n => add(n.name, 'name'));
    const addRel = list => list.forEach(it => related(it.en).forEach(r => add(r, 'related')));

    if (strategy === 0) {
      addDict(dictItems.slice(0, 3)); addNames(names.slice(0, 1)); addDict(dictItems.slice(3)); addNames(names.slice(1)); addRel(dictItems);
    } else if (strategy === 1) {
      addDict(dictItems.slice(0, 2)); addRel(dictItems.slice(0, 2)); addDict(dictItems.slice(2));
    } else if (strategy === 2) {
      addNames(names.slice(0, 2)); addDict(dictItems.slice(0, 3));
      if (timeHints.years[0]) add(timeHints.years[0], 'year');
      addRel(dictItems);
    } else {
      addRel(dictItems); addDict(dictItems.slice().reverse()); addNames(names);
    }
    // isi sampai minimal 3 bila memungkinkan
    if (out.length < 3) { addDict(dictItems); addNames(names); addRel(dictItems); }

    const warnings = [];
    if (out.length < 3) warnings.push('Hanya ' + out.length + ' kata kunci yang bisa dibuat otomatis (target 3-5). Isi/ubah manual atau tambah kata ke Kamus tambahan.');
    if (!out.length) warnings.push('Tidak ada kata kunci otomatis. Adegan ini tidak bisa dicari sebelum diisi manual.');

    // deskripsi visual (templat, bukan hasil pemahaman AI)
    const subjects = dictItems.slice(0, 4).map(it => lang === 'en' ? it.en : it.orig);
    const places = findLocations(text)
      .filter(p => !subjects.some(s => s.toLowerCase() === p.toLowerCase()))
      .map(p => p.replace(/\b\p{L}/gu, c => c.toUpperCase()));
    const timeTxt = [];
    if (timeHints.years.length) timeTxt.push('tahun ' + timeHints.years.slice(0, 2).join('/'));
    timeHints.dayparts.slice(0, 2).forEach(d => timeTxt.push(d));
    let mood = '';
    for (const it of dictItems) { if (MOOD[it.en.toLowerCase()]) { mood = MOOD[it.en.toLowerCase()]; break; } }
    const hasPeople = dictItems.some(it => PEOPLE.has(it.en.toLowerCase()));
    let shot = 'close-up/detail objek utama';
    if (places.length) shot = 'wide/establishing shot lokasi, lalu detail';
    else if (hasPeople) shot = 'medium shot subjek';
    else if (subjects.length >= 3) shot = 'wide shot lalu cut-away detail';
    let description;
    if (subjects.length) {
      description = 'Visual: ' + subjects.join(', ') + (places.length ? ' di ' + places.join(', ') : '') + '.';
    } else if (places.length || names.length) {
      description = 'Visual: lokasi/tokoh ' + (places.concat(names.map(n => n.name))).filter((v, i, a) => a.indexOf(v) === i).join(', ') + '.';
    } else {
      description = 'Visual: tidak ada objek visual yang terdeteksi otomatis; tulis deskripsi manual.';
    }
    if (timeTxt.length) description += ' Waktu: ' + timeTxt.join(', ') + '.';
    if (mood) description += ' Suasana: ' + mood + '.';
    description += ' Saran shot: ' + shot + '.';

    return {
      lang, strategy, strategyName: strategyNames[strategy], keywords: out, untranslated,
      warnings, description, names: names.map(n => n.name), places
    };
  }

  /* ================= Analisis naskah ================= */
  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  function verifyIntegrity(original, scenes, mode) {
    if (mode === 'keywords') return { ok: true, skipped: true };
    const a = norm(original), b = norm(scenes.map(s => s.text).join(' '));
    return { ok: a === b, originalChars: a.length, sceneChars: b.length };
  }

  function emptyResult() {
    return { mode: 'empty', lang: 'id', scenes: [], knownNames: new Set(), warnings: [], integrity: { ok: true },
      stats: { chars: 0, words: 0, sentences: 0, scenes: 0, forcedSplits: 0, mergedBoundaries: 0, longSentences: 0 }, frequentUnknown: [] };
  }

  function analyzeScript(text, opts) {
    const o = Object.assign({ minWords: 20, maxWords: 80, maxScenes: 60, maxChars: 100000, customDict: null }, opts || {});
    const clean = String(text || '').replace(/\r\n?/g, '\n').trim();
    if (!clean) return emptyResult();
    if (clean.length > o.maxChars) {
      throw new Error('Naskah terlalu panjang (' + clean.length.toLocaleString('id-ID') + ' karakter). Batas ' +
        o.maxChars.toLocaleString('id-ID') + ' karakter agar browser tetap stabil. Naskah tidak dipotong otomatis; bagi menjadi beberapa bagian lalu proses satu per satu.');
    }
    const dict = buildDict(o.customDict);
    const lang = detectLanguage(clean);
    const knownNames = new Set(findNames(clean, null, dict).map(n => n.key));
    const warnings = [];

    // Mode kata kunci (perilaku V1 dipertahankan)
    const parts = clean.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    if (!/[.!?…]/.test(clean) && parts.length > 1 && parts.every(p => wordCount(p) <= 4)) {
      const used = parts.slice(0, o.maxScenes);
      if (parts.length > o.maxScenes) warnings.push('Hanya ' + o.maxScenes + ' kata kunci pertama yang dipakai (batas maksimum adegan). ' + (parts.length - o.maxScenes) + ' sisanya tidak diproses.');
      const scenes = used.map(p => {
        const info = generateSceneInfo(p, { dict, lang, knownNames, strategy: 0 });
        info.description = 'Kata kunci dari pengguna: ' + p + '.';
        return Object.assign({ text: p, sentences: 1, words: wordCount(p), why: ['kata kunci dari pengguna'] }, info);
      });
      return finish(scenes, 'keywords', clean, lang, knownNames, warnings, { sentences: scenes.length, forced: 0, merged: 0, longS: 0, words: scenes.reduce((a, s) => a + s.words, 0) });
    }

    // Mode naskah
    let sents = [];
    splitSentences(clean).forEach(s => {
      const pieces = splitLong(s.text, o.maxWords);
      pieces.forEach((p, k) => sents.push({ text: p, breakBefore: k === 0 ? s.breakBefore : null }));
    });
    sents.forEach(sentenceFeatures);
    const B = [null];
    for (let i = 1; i < sents.length; i++) B.push(boundary(sents, i));
    const { ranges, forced, mergedCount } = assemble(sents, B, o);

    let longS = 0;
    const scenes = ranges.map(([a, b], idx) => {
      const textScene = sents.slice(a, b).map(s => s.text).join(' ');
      const words = sents.slice(a, b).reduce((t, s) => t + s.words, 0);
      let why;
      if (idx === 0) why = ['awal naskah'];
      else {
        why = B[a].reasons.slice();
        if (forced.has(a)) why.unshift('batas panjang adegan');
        if (!why.length) why = ['batas panjang adegan'];
      }
      if (b - a === 1 && words > o.maxWords) longS++;
      const info = generateSceneInfo(textScene, { dict, lang, knownNames, strategy: 0 });
      return Object.assign({ text: textScene, sentences: b - a, words, why }, info);
    });
    if (longS) warnings.push(longS + ' adegan berisi satu kalimat yang sangat panjang dan tidak bisa dipecah tanpa memotong kalimat.');
    if (mergedCount) warnings.push(mergedCount + ' batas adegan terlemah digabung karena melebihi batas maksimum ' + o.maxScenes + ' adegan.');
    return finish(scenes, 'narration', clean, lang, knownNames, warnings, {
      sentences: sents.length, forced: forced.size, merged: mergedCount, longS,
      words: sents.reduce((t, s) => t + s.words, 0)
    });
  }

  function finish(scenes, mode, clean, lang, knownNames, warnings, st) {
    scenes.forEach((s, i) => { s.index = i + 1; });
    // kata yang sering muncul tetapi tidak ada di kamus (untuk saran Kamus tambahan)
    const freq = new Map();
    if (lang === 'id') scenes.forEach(s => s.untranslated.forEach(w => freq.set(w, (freq.get(w) || 0) + 1)));
    const frequentUnknown = Array.from(freq.entries()).filter(e => e[1] >= 2 && e[0].length >= 5)
      .sort((a, b) => b[1] - a[1]).slice(0, 15).map(e => e[0]);
    const integrity = verifyIntegrity(clean, scenes, mode);
    if (!integrity.ok) warnings.push('PERINGATAN: pemeriksaan integritas gagal (teks adegan tidak sama dengan naskah asli).');
    return {
      mode, lang, scenes, knownNames, warnings, integrity, frequentUnknown,
      stats: { chars: clean.length, words: st.words, sentences: st.sentences, scenes: scenes.length, forcedSplits: st.forced, mergedBoundaries: st.merged, longSentences: st.longS }
    };
  }

  /* ================= Skor relevansi ================= */
  const REL_W = [1, 0.9, 0.8, 0.6, 0.5];
  const TYPE_W = { text: 1, name: 1, manual: 1, year: 0.6, related: 0.5 };

  function scoreRelevance(item, keywords) {
    const title = tokSet(item.title);
    const desc = tokSet([item.description, item.categories].join(' '));
    let num = 0, den = 0;
    const matched = [], missing = [];
    keywords.forEach((kw, r) => {
      const words = Array.from(tokSet(kw.text));
      if (!words.length) return;
      const w = REL_W[Math.min(r, REL_W.length - 1)] * (TYPE_W[kw.type] || 1);
      let f = 0;
      words.forEach(x => { if (title.has(x)) f += 1; else if (desc.has(x)) f += 0.6; });
      f /= words.length;
      num += w * f; den += w;
      (f > 0 ? matched : missing).push(kw.text);
    });
    return { score: den ? Math.round(100 * num / den) : 0, matched, missing };
  }

  /* ================= Dedupe dan pencarian per adegan ================= */
  function dedupeKeys(item) {
    const t = String(item.title || '').toLowerCase().replace(/\.(mp4|webm|ogv|mov|mpg|avi)$/i, '').replace(/[^\p{L}\p{N}]+/gu, '');
    const keys = ['u:' + item.previewUrl];
    if (t.length >= 4) keys.push('t:' + t);
    return keys;
  }

  function buildQueryLadder(keywords, maxQueries) {
    const k = keywords.map(x => x.text).filter(Boolean);
    const c = [];
    if (k.length >= 2) c.push(k[0] + ' ' + k[1]);
    if (k.length >= 3) c.push(k[0] + ' ' + k[2]);
    if (k.length >= 1) c.push(k[0]);
    if (k.length >= 3) c.push(k[1] + ' ' + k[2]);
    if (k.length >= 2) c.push(k[1]);
    if (k.length >= 3) c.push(k[2]);
    return Array.from(new Set(c)).slice(0, maxQueries || 4);
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function findFootage(o) {
    const keywords = (o.keywords || []).filter(k => k && k.text);
    const limit = o.limit || 6;
    const minScore = o.minScore === undefined ? 30 : o.minScore;
    const exclude = o.excludeKeys || new Set();
    const queries = buildQueryLadder(keywords, o.maxQueries || 4);
    const pool = new Map();
    const seenKeys = new Set();
    const errors = [];
    const usedQueries = [];
    let dupHidden = 0, anyOk = false, allFailed = false;
    const fetchLimit = Math.min(10, limit + 4);

    for (const q of queries) {
      if (o.shouldStop && o.shouldStop()) break;
      const jobs = [];
      if (o.commons) jobs.push(['Wikimedia Commons', Core.searchCommons(q, fetchLimit)]);
      if (o.archive) jobs.push(['Internet Archive', Core.searchArchive(q, fetchLimit, { commercialOnly: o.commercialOnly !== false })]);
      if (!jobs.length) break;
      const settled = await Promise.allSettled(jobs.map(j => j[1]));
      let failed = 0;
      settled.forEach((r, i) => {
        if (r.status === 'fulfilled') {
          anyOk = true;
          r.value.forEach(item => {
            const keys = dedupeKeys(item);
            if (keys.some(k => exclude.has(k))) { dupHidden++; return; }
            if (keys.some(k => seenKeys.has(k))) return;
            keys.forEach(k => seenKeys.add(k));
            const sc = scoreRelevance(item, keywords);
            pool.set(item.id, Object.assign({}, item, { score: sc.score, matched: sc.matched, missing: sc.missing, query: q }));
          });
        } else {
          failed++;
          const msg = jobs[i][0] + ': ' + String(r.reason && r.reason.message || r.reason).replace(/^[^:]+: /, '');
          if (errors.indexOf(msg) < 0) errors.push(msg);
        }
      });
      usedQueries.push(q);
      if (failed === jobs.length) { allFailed = true; break; }
      const good = Array.from(pool.values()).filter(x => x.score >= minScore).length;
      if (good >= limit) break;
      if (o.delayMs) await sleep(o.delayMs);
    }

    const all = Array.from(pool.values()).sort((a, b) => b.score - a.score);
    const candidates = all.filter(x => x.score >= minScore).slice(0, limit);
    const hidden = all.filter(x => x.score < minScore).slice(0, limit);
    let status;
    if (candidates.length) status = 'found';
    else if (!anyOk && errors.length) status = 'error';
    else status = 'notfound';
    return { status, candidates, hidden, dupHidden, usedQueries, errors, allFailed };
  }

  const api = {
    detectLanguage, splitSentences, analyzeScript, verifyIntegrity, generateSceneInfo, parseCustomDict,
    scoreRelevance, dedupeKeys, buildQueryLadder, findFootage, findNames, findLocations, extractTimeHints,
    DICT_SIZE: Object.keys(DICT_BASE).length, CUT_THRESHOLD
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.IkoIntel = api;
})(typeof window !== 'undefined' ? window : globalThis);
