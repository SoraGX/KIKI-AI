/* Evaluasi deteksi batas adegan pada 2 naskah berlabel buatan sendiri (node test-eval.js). Bukan bukti akurasi umum. */
const S=require('./intel.js');
const X=[
'Kereta uap pertama tiba di stasiun Semarang dengan asap tebal yang membumbung ke langit. Ratusan warga berkumpul di peron untuk melihat mesin besi itu. Anak-anak berlari mengikuti gerbong sambil bersorak.',
'Dua puluh tahun kemudian, jalur rel sudah membentang hingga pedalaman Jawa. Kereta mengangkut gula dari pabrik ke pelabuhan. Para pekerja menimbang karung demi karung di gudang yang pengap.',
'Namun, perang mengubah segalanya. Tentara menguasai stasiun dan melarang warga mendekat. Rel-rel dibongkar untuk bahan senjata sementara kota diselimuti ketakutan.',
'Di Bandung, seorang insinyur muda merancang kereta listrik pertama di kampus teknik. Ia menggambar sketsa di papan tulis hingga larut malam. Mahasiswa lain membantunya menyusun kabel dan baterai.',
'Hari ini, kereta cepat melintasi sawah dan perkotaan dengan tenang. Penumpang duduk membaca di dekat jendela. Petugas memeriksa tiket sambil tersenyum kepada anak kecil.'];
const Y=[
'A lone lighthouse keeper climbed the spiral stairs every evening to light the great lamp. The wind howled against the stone tower. Below him, waves crashed on the black rocks.',
'Ten years later, the lamp was replaced by an automatic electric light. The keeper moved to a small cottage on the cliff. He spent his days repairing fishing nets for the village.',
'In Lisbon, a team of historians discovered the keeper\'s diary in an old archive. They read each page carefully under bright lamps. The notes described storms, shipwrecks and rescues.',
'Suddenly, the island became famous. Tourists arrived by boat every morning with cameras and backpacks. The old tower was painted white and opened as a museum.'];
function ev(sc,j){const exp=new Set();let k=0;sc.forEach(t=>{exp.add(k);k+=S.splitSentences(t).length});
 const r=S.analyzeScript(sc.join(j));const f=new Set();let i=0;r.scenes.forEach(s=>{f.add(i);i+=s.sentences});
 let tp=0;f.forEach(x=>{if(exp.has(x))tp++});
 console.log('exp',[...exp].join(','),'found',[...f].join(','),'| precision',(tp/f.size).toFixed(2),'recall',(tp/exp.size).toFixed(2));
 r.scenes.forEach(s=>console.log('   ',s.index,s.why.join('+'),'|',s.keywords.map(k=>k.text).join(', ')));}
console.log('ID baru');ev(X,' ');console.log('EN baru');ev(Y,' ');
