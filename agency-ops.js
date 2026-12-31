/* JOY KARYA MANDIRI - Alur Operasional Nyata
   Direktur (Gemini) menyusun usulan kerja -> Founder (Ade Kurnia Sandy) menyetujui/menolak -> agency mengeksekusi.
   Pasang dengan 1 baris sebelum </body>:  <script src="agency-ops.js"></script> */
(()=>{
const O=()=>{S.ops=S.ops||{q:[],brief:'',briefT:0,last:0};return S.ops};
const pend=()=>O().q.filter(x=>x.s==='pending');
const has=(ty,pid)=>O().q.some(x=>x.s==='pending'&&x.ty===ty&&x.pid===pid);
const add=(ty,pid,ag,title,why)=>{if(has(ty,pid))return 0;O().q.unshift({id:uid(),ty,pid,ag,title,why,s:'pending',t:Date.now()});return 1};
const hargaOf=p=>(p.price>p.cost*(1+RL().minMargin/100))?p.price:Math.ceil(p.cost*(1+Math.max(40,RL().minMargin)/100)/1000)*1000;
const machOK=()=>{const m=SY('Mesin Produksi');return m&&m.status==='OK'};

// ===== DIREKTUR MENYUSUN USULAN (otomatis, berdasarkan data kantor) =====
function plan(){
 const rl=RL();let n=0;
 inS('riset').map(p=>({p,sc:p.trend+p.turn})).filter(x=>x.sc>=12).sort((a,b)=>b.sc-a.sc).slice(0,3)
  .forEach(({p,sc})=>n+=add('dev',p.id,'Procurement','Kirim ke Product Dev: '+p.name,'Skor riset '+sc+' (layak jika 12 atau lebih)'));
 inS('dev').filter(p=>p.cost>0).slice(0,3)
  .forEach(p=>n+=add('harga',p.id,'Product Development','Kirim ke Finance: '+p.name,'HPP sudah terisi '+rp(p.cost)));
 inS('harga').slice(0,3)
  .forEach(p=>n+=add('prod',p.id,'Finance','Tetapkan harga '+rp(hargaOf(p))+' dan produksi '+(p.qty||20)+' unit: '+p.name,'HPP '+rp(p.cost)+', margin di atas batas '+rl.minMargin+'%'));
 if(machOK())inS('produksi').filter(p=>p.progress<100).slice(0,3)
  .forEach(p=>n+=add('step',p.id,'Produksi','Produksi penuh oleh AI lalu QC: '+p.name,'AI menulis seluruh isi produk, lalu QC AI memeriksa teliti'));
 inS('qc').slice(0,3)
  .forEach(p=>n+=add('qc',p.id,'Quality Control','Rilis ke Gudang setelah QC: '+p.name,'Pemeriksaan wajib lengkap '+p.qc.filter(x=>x).length+'/4'));
 inS('gudang').filter(p=>p.stock<rl.lowStock).slice(0,3)
  .forEach(p=>n+=add('restock',p.id,'Gudang','Produksi ulang (stok menipis): '+p.name,'Stok '+p.stock+', batas '+rl.lowStock));
 S.agents.filter(a=>a.status==='Sehat'&&a.energy<rl.lowEnergy&&a.div!=='Recovery'&&a.div!=='Founder')
  .forEach(a=>n+=add('rest',a.id,'Recovery','Istirahatkan '+a.name+' ('+a.div+')','Energi '+Math.round(a.energy)+', di bawah batas '+rl.lowEnergy));
 S.ideas.filter(i=>!i.done).slice(0,3)
  .forEach(i=>n+=add('idea',i.id,'Marketing','Jadikan riset: '+i.text,'Ide dari '+i.from));
 O().last=Date.now();
 return n;
}

// ===== EKSEKUSI SETELAH FOUNDER MENYETUJUI =====
function exec(x){
 const p=x.ty==='rest'?null:(x.ty==='idea'?null:P(x.pid));
 if(['dev','harga','prod','step','qc','restock'].includes(x.ty)&&!p)return 'Produk sudah tidak ada';
 switch(x.ty){
  case 'dev':if(p.stage!=='riset')return 'Tahap produk sudah berubah';p.stage='dev';log('Procurement',p.name+' dikirim ke Product Development (disetujui Founder)');return '';
  case 'harga':if(p.stage!=='dev')return 'Tahap produk sudah berubah';p.stage='harga';log('Product Development',p.name+' dikirim ke Finance (disetujui Founder)');return '';
  case 'prod':{if(p.stage!=='harga')return 'Tahap produk sudah berubah';const h=hargaOf(p),q=p.qty||20;
   if(kas()-p.cost*q<RL().reserve)return 'Kas tidak cukup. Biaya '+rp(p.cost*q)+', kas minimum dijaga '+rp(RL().reserve);
   p.price=h;p.qty=q;p.progress=0;p.stage='produksi';log('Finance',p.name+' harga '+rp(h)+', produksi '+q+' unit (disetujui Founder)');return ''}
  case 'step':if(!machOK())return 'Mesin produksi sedang gangguan';if(p.stage!=='produksi')return 'Tahap produk sudah berubah';step(p.id);return '';
  case 'qc':if(p.stage!=='qc')return 'Tahap produk sudah berubah';if(!p.qc.every(v=>v)){TAB='qc';return 'Pemeriksaan QC belum lengkap. Centang dulu di tab QC, lalu setujui lagi.'}release(p.id);return '';
  case 'restock':{const q=p.qty||20;if(kas()-p.cost*q<RL().reserve)return 'Kas tidak cukup untuk produksi ulang';p.qty=q;p.progress=0;p.stage='produksi';log('Gudang',p.name+' diproduksi ulang (disetujui Founder)');return ''}
  case 'rest':{const a=AG(x.pid);if(!a||a.status!=='Sehat')return 'Status agency sudah berubah';const r=S.agents.find(z=>z.div==='Recovery'&&z.status==='Sehat'&&!z.subFor);if(!r)return 'Tidak ada agency Recovery siaga';rest(a.id);return ''}
  case 'idea':{const i=S.ideas.find(z=>z.id==x.pid);if(!i||i.done)return 'Ide sudah diproses';ideaToRiset(i.id);return ''}
 }
 return 'Jenis usulan tidak dikenal';
}
function finish(x,ok,note,by){x.s=ok?'approved':'rejected';x.dt=Date.now();x.by=by||'Founder';if(note)x.note=note;
 const q=O().q;const open=q.filter(z=>z.s==='pending'),closed=q.filter(z=>z.s!=='pending').slice(0,60);O().q=open.concat(closed);
 log('Direktur',(ok?'DISETUJUI':'DITOLAK')+(by?' otomatis oleh '+by:' Founder')+': '+x.title)}

window.opsDecide=(id,ok)=>{const x=O().q.find(z=>z.id==id);if(!x||x.s!=='pending')return;
 if(!ok){finish(x,false);done();return}
 const err=exec(x);if(err){alert(err);done();return}finish(x,true);done()};
window.opsApproveAll=()=>{const list=pend().slice().reverse();if(!list.length)return;
 if(!confirm('Setujui semua '+list.length+' usulan Direktur sekarang?'))return;
 const errs=[];list.forEach(x=>{const err=exec(x);if(err)errs.push('- '+x.title+': '+err);else finish(x,true)});
 done();if(errs.length)alert('Sebagian tidak dijalankan:\n'+errs.join('\n'))};
window.opsPlan=()=>{const n=plan();done();if(!n)alert('Direktur: tidak ada usulan baru saat ini.')};
window.opsClear=()=>{if(!confirm('Hapus riwayat keputusan?'))return;O().q=pend();done()};
window.opsBrief=async()=>{const c=cfg();if(!c.url||!c.pass)return alert('Isi URL fungsi dan password di Pengaturan > Koneksi AI dulu.');
 const b=$('opsBtn');if(b)b.disabled=true;$('opsBrief').textContent='Gemini menyusun arahan...';
 const ctx={kas:kas(),usulanMenunggu:pend().map(x=>x.title),produk:S.products.map(p=>({nama:p.name,tahap:p.stage,hpp:p.cost,harga:p.price,stok:p.stock})),sistem:S.systems.map(s=>s.name+': '+s.status)};
 const task='Anda Direktur sekaligus Penanggung Jawab Operasional dan Asisten Founder Joy Karya Mandiri. Berdasarkan data kantor, tulis dalam bahasa Indonesia: (1) kondisi kantor singkat, (2) 3 prioritas hari ini, (3) risiko yang perlu diwaspadai. Jujur sesuai data, jangan menebak. Ini hanya usulan; keputusan akhir ada pada Founder.';
 try{const r=await fetch(c.url,{method:'POST',headers:{'Content-Type':'application/json','x-office-pass':c.pass},body:JSON.stringify({agent:'Gemini',division:'Direktur',provider:'auto',task,context:ctx})});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error((d.error||('HTTP '+r.status))+hintHttp(r.status));
  O().brief=d.reply;O().briefT=Date.now();log('Direktur','Gemini menyusun arahan harian');done()
 }catch(e){const el=$('opsBrief');if(el)el.textContent='Gagal: '+e.message;if(b)b.disabled=false}};

// ===== TAMPILAN =====
const tyTag={dev:'Procurement',harga:'Product Dev',prod:'Finance',step:'Produksi',qc:'QC',restock:'Gudang',rest:'Recovery',idea:'Marketing'};
V.persetujuan=()=>{const q=pend(),h=O().q.filter(x=>x.s!=='pending').slice(0,15);
 return `<h2>Persetujuan Founder</h2>
 <div class="card"><h3>Struktur wewenang</h3>
  <div class="row"><span><b>Ade Kurnia Sandy (Founder)</b><br><span class="mut">Otoritas tertinggi. Semua usulan baru berjalan setelah Anda setujui.</span></span><span class="tag ok">Putusan akhir</span></div>
  <div class="row"><span><b>Gemini (Direktur)</b><br><span class="mut">Penanggung jawab operasional dan asisten Founder: memantau semua divisi, menyusun usulan, melapor.</span></span><span class="tag warn">Mengusulkan</span></div>
  <div class="row"><span><b>Divisi (Procurement sampai Instalasi)</b><br><span class="mut">Mengerjakan tugas sesuai bagiannya setelah disetujui.</span></span><span class="tag warn">Melaksanakan</span></div></div>
 <div class="card"><button class="b" onclick="opsPlan()">Rapat Direktur: susun usulan</button><button class="b w" id="opsBtn" onclick="opsBrief()">Minta arahan Gemini</button>
  <div class="mut">Usulan juga disusun otomatis saat kantor dibuka dan tiap 30 menit.</div>
  <pre id="opsBrief" style="white-space:pre-wrap;font:inherit;margin:8px 0 0">${O().brief?esc(O().brief)+'\n\n['+fmt(O().briefT)+']':''}</pre></div>
 <div class="card"><h3>Menunggu keputusan Anda (${q.length})</h3>
  ${q.length?`<button class="b g" onclick="opsApproveAll()">Setujui semua</button>`:''}
  ${q.map(x=>`<div class="row"><span><span class="tag warn">${tyTag[x.ty]||x.ag}</span> <b>${esc(x.title)}</b><br><span class="mut">${esc(x.why)} · ${fmt(x.t)}</span></span>
   <span><button class="b g" onclick="opsDecide(${x.id},true)">Setujui</button><button class="b r" onclick="opsDecide(${x.id},false)">Tolak</button></span></div>`).join('')||empty('Tidak ada usulan. Tekan "Rapat Direktur" untuk memeriksa.')}</div>
 <div class="card"><h3>Riwayat keputusan</h3>${h.map(x=>`<div class="row"><span>${esc(x.title)}<br><span class="mut">${fmt(x.dt||x.t)}</span></span><span class="tag ${x.s==='approved'?'ok':'bad'}">${x.s==='approved'?'Disetujui':'Ditolak'}</span></div>`).join('')||empty('Belum ada keputusan.')}
  ${h.length?'<button class="b d" onclick="opsClear()">Hapus riwayat</button>':''}</div>`};

const ringk=V.ringkasan;
V.ringkasan=()=>`<div class="card" style="border-color:var(--pri)"><b>Menunggu persetujuan Founder: ${pend().length}</b> <button class="b" onclick="requestTab('persetujuan')">Buka</button></div>`+ringk();

if(!T.some(t=>t[0]==='persetujuan'))T.splice(2,0,['persetujuan','Persetujuan',()=>pend().length]);

// ===== JALAN OTOMATIS =====
const auto=()=>{const n=plan();if(n){save();pushCloud();draw()}};
setTimeout(()=>{auto();draw()},2500);
setInterval(auto,30*60000);
window.opsExec=exec;window.opsFinish=finish;window.opsAuto=auto;
})();

/* ===== TAHAP 2-4: AUTOPILOT. PRODUKSI PENUH AI -> QC AI TELITI -> RILIS OTOMATIS -> KOMPLAIN FOUNDER KE QC ===== */
(()=>{
const SEC=['Kerangka dan daftar isi','Isi bagian utama 1','Isi bagian utama 2 beserta contoh praktis','Penutup, checklist, bonus, dan deskripsi jual'];
const BUYER_GUIDE=[
 'Petakan siapa pembeli yang paling terbantu, masalah yang diselesaikan, hasil kerja yang realistis, prasyarat, dan daftar isi. Gunakan nama serta catatan produk; jangan mengarang kutipan keluhan atau data pelanggan.',
 'Ajarkan solusi inti secara berurutan. Untuk setiap langkah sebutkan tujuan, tindakan konkret, alat atau input, contoh hasil, dan tanda bahwa langkah selesai.',
 'Tunjukkan satu contoh penerapan lengkap yang diberi label ilustrasi, variasi untuk kondisi berbeda, serta cara mendiagnosis dan mengatasi kendala umum.',
 'Sediakan checklist siap pakai, template atau contoh yang bisa disalin, FAQ yang menjawab keraguan pembeli, cara memeriksa hasil, batasan, dan langkah berikutnya.'
];
const BUSY={},PROD={},QCB={},REV={};let chain=Promise.resolve();
const ops=()=>{S.ops=S.ops||{q:[],brief:'',briefT:0,last:0};return S.ops};
const lang=()=>ops().lang||'id';
const AUTO=()=>ops().autopilot!==false;
const CAP=()=>+ops().cap||3;
const okSec=s=>!!(s&&s.length>80);
const nOk=p=>(p.content||[]).filter(okSec).length;
const needDraw=()=>['ringkasan','produksi','qc','gudang','persetujuan'].includes(TAB);
const redraw=()=>{if(needDraw())draw()};
const docText=p=>(p.content||[]).map((s,i)=>okSec(s)?'## '+SEC[i].toUpperCase()+'\n\n'+s:'').filter(Boolean).join('\n\n');
const cfgOK=()=>{const c=cfg();return !!(c.url&&c.pass)};
const machOK=()=>{const m=SY('Mesin Produksi');return m&&m.status==='OK'};
const anyBusy=()=>Object.keys(BUSY).length+Object.keys(PROD).length+Object.keys(QCB).length+Object.keys(REV).length>0;
const cool=()=>{ops().cool=Date.now()+10*60000};
const NOCFG='Isi URL fungsi dan password dulu di Pengaturan, bagian Koneksi AI.';
async function ask(agent,division,task,ctx){
 const c=cfg();
 const r=await fetch(c.url,{method:'POST',headers:{'Content-Type':'application/json','x-office-pass':c.pass},body:JSON.stringify({agent,division,provider:'auto',task,context:ctx||{}})});
 const d=await r.json().catch(()=>({}));
 if(!r.ok||!d.reply)throw new Error((d.error||('HTTP '+r.status))+hintHttp(r.status));
 return d.reply;
}
function writeTask(p,i){
 const prev=(p.content||[]).slice(0,i).filter(okSec).join('\n\n').slice(-3500);
 const bhs=lang()==='en'
  ?'Tulis isi produk dalam bahasa Inggris yang natural untuk pasar global. Setelah selesai, beri garis pemisah "--- TERJEMAHAN INDONESIA ---" lalu tulis terjemahan lengkapnya dalam bahasa Indonesia.'
  :'Tulis dalam bahasa Indonesia yang jelas.';
 const fb=(p.qcFeed&&p.qcFeed[i])?'\n\nCATATAN KELUHAN PEMBELI / QC YANG WAJIB DITANGANI: '+p.qcFeed[i]:'';
 return 'Anda tim Produksi Joy Karya Mandiri. Buat materi yang membantu pembeli menyelesaikan masalah nyata, bukan promosi kosong. Produk digital: "'+p.name+'". Catatan produk: '+(p.notes||'tidak ada')+'\nTulis BAGIAN '+(i+1)+' dari 4: '+SEC[i]+'. '+bhs+'\nFokus bagian ini: '+BUYER_GUIDE[i]+'\nSyarat: hubungkan tiap saran dengan masalah dan kebutuhan pembeli yang masuk akal dari nama serta catatan produk; berikan tindakan rinci, urutan, contoh, dan hasil yang bisa diperiksa. Sesuaikan bentuk solusi dengan jenis produknya (panduan, template, data, kode, atau aset). Jika konteks tidak cukup, nyatakan asumsi dan batasannya; jangan mengklaim sebagai keluhan pelanggan nyata, mengarang fakta/data, atau menjanjikan hasil pasti. Isi harus langsung bisa dipakai pembeli, bukan sekadar rencana; tanpa basa-basi pembuka atau sapaan; minimal 400 kata.'+fb+(prev?'\n\nBagian sebelumnya (jaga konsistensi, jangan diulang):\n'+prev:'');
}
// Menulis bagian kosong sampai bagian ke-upto. Mengembalikan Promise<true jika lengkap>
function genUpTo(id,upto){
 const p0=P(id);if(!p0)return Promise.resolve(false);
 if(!cfgOK()){alert(NOCFG);return Promise.resolve(false)}
 p0.content=p0.content||['','','',''];
 const todo=[];for(let i=0;i<=upto;i++)if(!okSec(p0.content[i]))todo.push(i);
 if(!todo.length)return Promise.resolve(true);
 if(BUSY[id])return Promise.resolve(false);
 BUSY[id]=1;redraw();
 const job=chain.then(async()=>{
  let ok=true;
  for(const i of todo){
   try{
    const t=await ask('Produksi','Produksi',writeTask(P(id)||p0,i),{produk:p0.name});
    const c=P(id);if(!c){ok=false;break}
    c.content=c.content||['','','',''];c.content[i]=t;
    if(c.stage==='produksi')c.progress=Math.max(c.progress,Math.min(75,(i+1)*25));
    log('Produksi',c.name+': bagian '+(i+1)+' selesai ditulis');save();pushCloud();
   }catch(e){log('Produksi',p0.name+': bagian '+(i+1)+' gagal ('+e.message+')');save();ok=false;break}
  }
  delete BUSY[id];save();pushCloud();redraw();return ok;
 });
 chain=job.catch(()=>{});return job;
}
window.genUpTo=genUpTo;
window.genAll=id=>genUpTo(id,3);
window.opsLang=v=>{ops().lang=v;save();pushCloud()};

// ===== PRODUKSI PENUH =====
function fullProduce(id){
 const p=P(id);if(!p||p.stage!=='produksi')return;
 if(!machOK())return alert('Mesin produksi gangguan');
 if(!cfgOK())return alert(NOCFG);
 if(PROD[id])return;PROD[id]=1;
 p.progress=Math.max(p.progress,10);log('Produksi',p.name+': produksi penuh dimulai');done();
 genUpTo(id,3).then(ok=>{
  delete PROD[id];const q=P(id);if(!q)return;
  if(!ok||nOk(q)<4){q.gagal=(q.gagal||0)+1;cool();log('Produksi',q.name+': produksi terhenti, akan dicoba lagi nanti');done();return}
  q.gagal=0;q.progress=100;
  if(!q.rework)money('out','Biaya produksi '+q.name+' ×'+q.qty,q.cost*q.qty);
  q.rework=false;q.stage='qc';q.qc=[0,0,0,0];q.qcReport=null;q.qcTry=0;
  log('Produksi',q.name+' selesai diproduksi penuh, dikirim ke QC');done();
  runQC(id);
 });
}
window.step=id=>fullProduce(id);
window.fullProduce=fullProduce;
const origReject=window.reject;
window.reject=id=>{const p=P(id);if(p)p.rework=true;origReject(id)};

// ===== QC AI TELITI =====
function autoCheck(p){
 const out=[],c=p.content||[];
 const meta=/(sebagai (model )?(ai|asisten)|as an ai|tentu[,!]? (berikut|saya)|berikut (adalah|ini) (bagian|isi)|lorem ipsum|todo|\[(isi|nama|tulis|insert|your)[^\]]*\])/i;
 for(let i=0;i<4;i++){
  const s=(c[i]||'').trim();
  if(!okSec(s)){out.push({i,msg:'Bagian kosong'});continue}
  if(s.length<1200)out.push({i,msg:'Terlalu pendek ('+s.length+' karakter)'});
  if(!/[.!?)”"\]:*]$/.test(s))out.push({i,msg:'Tampak terpotong di akhir'});
  if(meta.test(s))out.push({i,msg:'Mengandung sapaan AI atau placeholder yang bukan isi produk'});
  for(let j=0;j<i;j++)if(okSec(c[j])&&c[j].trim().slice(0,150)===s.slice(0,150))out.push({i,msg:'Awal bagian sama dengan bagian '+(j+1)+' (duplikat)'});
 }
 return out;
}
function qcTask(p,i){
 const kr=(p.content[0]||'').slice(0,1200);
 return 'Anda Vina, Quality Control Joy Karya Mandiri. Periksa BAGIAN '+(i+1)+' ("'+SEC[i]+'") produk digital "'+p.name+'" dengan teliti. Catatan produk: '+(p.notes||'tidak ada')+'\nNilai apakah bagian memenuhi tujuan ini: '+BUYER_GUIDE[i]+'\nKriteria wajib: sesuai kebutuhan pembeli yang tersirat dari produk; memberi langkah spesifik dan hasil yang bisa diperiksa; menyertakan contoh atau bahan siap pakai saat relevan; membantu pembeli mengatasi kendala, bukan hanya menjelaskan teori; konsisten dengan isi lain. Tolak isi generik, tidak relevan, tidak lengkap, atau yang mengarang keluhan pelanggan/fakta. Periksa juga keterbacaan, kelengkapan, tidak terpotong, bebas sapaan AI/placeholder, dan tanpa klaim menyesatkan atau janji hasil pasti.'+(p.qcFeed&&p.qcFeed[i]?'\nKeluhan/catatan yang harus dijawab: '+p.qcFeed[i]:'')+'\nBalas HANYA JSON valid tanpa teks lain: {"lulus":true atau false,"catatan":"1-2 kalimat","temuan":["masalah spesifik beserta kutipan singkat"]}. Jika ragu, lulus=false.'+(i>0?'\n\nKERANGKA PRODUK (konteks):\n'+kr:'')+'\n\nISI BAGIAN '+(i+1)+':\n'+(p.content[i]||'').slice(0,6500);
}
const failedSecs=p=>{const r=p.qcReport;if(!r||!r.secs||!r.secs.length)return [];return [0,1,2,3].filter(i=>!r.secs[i].lulus||r.auto.some(a=>a.i===i))};
function setFeed(p,bad){p.qcFeed=p.qcFeed||['','','',''];const r=p.qcReport;
 bad.forEach(i=>{p.qcFeed[i]=(r.secs[i].catatan+' '+r.secs[i].temuan.join('; ')+' '+r.auto.filter(a=>a.i===i).map(a=>a.msg).join('; ')).slice(0,800)})}
function runQC(id,manual){
 const p=P(id);if(!p||!['qc','gudang'].includes(p.stage))return;
 if(nOk(p)<4){if(manual)alert('Isi produk belum lengkap.');return}
 if(!cfgOK()){if(manual)alert(NOCFG);return}
 if(QCB[id])return;QCB[id]=1;redraw();
 const job=chain.then(async()=>{
  const secs=[];let rep=null;
  try{
   const q0=P(id);if(!q0)throw new Error('Produk tidak ditemukan');
   for(let i=0;i<4;i++){
    const t=await ask('Vina','Quality Control',qcTask(P(id)||q0,i),{produk:q0.name});
    const m=t.match(/\{[\s\S]*\}/);let j=null;try{j=JSON.parse(m[0])}catch(e){}
    if(!j)throw new Error('Jawaban QC bagian '+(i+1)+' tidak terbaca');
    secs.push({lulus:j.lulus===true,catatan:String(j.catatan||''),temuan:(Array.isArray(j.temuan)?j.temuan:[]).map(String).slice(0,6)});
   }
   const q=P(id);if(!q)throw new Error('Produk tidak ditemukan');
   const auto=autoCheck(q);
   const fail=i=>!secs[i].lulus||auto.some(a=>a.i===i);
   const items=[!fail(0),!fail(1)&&!fail(2),!fail(3),[0,1,2,3].every(i=>!fail(i))];
   q.qc=items.map(x=>x?1:0);
   q.qcReport=rep={t:Date.now(),secs,auto,kesimpulan:items.every(x=>x)?'LAYAK':'PERBAIKI'};
   log('Quality Control',q.name+': QC AI selesai, '+rep.kesimpulan);
  }catch(e){
   const q=P(id);if(q){q.qcReport={t:Date.now(),error:e.message,secs:[],auto:[],kesimpulan:'GAGAL'};log('Quality Control',q.name+': QC AI gagal ('+e.message+')')}
   cool();
  }
  delete QCB[id];
  const q=P(id);
  if(q&&q.qcReport){
   const k=q.qcReport.kesimpulan;
   if(k==='LAYAK'){q.qcTry=0;q.perhatian=false;q.revisi=null;q.isiBaru=false;
    if(q.stage==='qc'&&AUTO())release(id)}
   else if(k==='PERBAIKI'&&(AUTO()||q.revisi||q.isiBaru)){
    if((q.qcTry||0)<2){q.qcTry=(q.qcTry||0)+1;const bad=failedSecs(q);setFeed(q,bad);setTimeout(()=>reviseSections(id,bad),50)}
    else{q.perhatian=true;q.revisi=null;log('Quality Control',q.name+': belum lulus setelah 2 kali revisi, butuh perhatian Founder')}
   }
  }
  save();pushCloud();redraw();
 });
 chain=job.catch(()=>{});
}
window.runQC=id=>runQC(id,true);

// Revisi bagian tertentu di tempat (stok dan tahap tidak berubah)
function reviseSections(id,idx){
 const p0=P(id);if(!p0||!cfgOK()||REV[id])return;
 REV[id]=1;p0.revisi='proses';save();redraw();
 const job=chain.then(async()=>{
  let ok=true;
  for(const i of idx){
   try{
    const cur=P(id);if(!cur){ok=false;break}
    const t=await ask('Produksi','Produksi',writeTask(cur,i)+'\n\nTEKS LAMA (tulis ulang utuh dan perbaiki sesuai catatan):\n'+(cur.content[i]||'').slice(0,3500),{produk:cur.name});
    const c=P(id);if(!c){ok=false;break}
    c.content[i]=t;log('Quality Control',c.name+': bagian '+(i+1)+' direvisi');save();pushCloud();
   }catch(e){log('Quality Control',p0.name+': revisi bagian '+(i+1)+' gagal ('+e.message+')');ok=false;break}
  }
  delete REV[id];
  const q=P(id);
  if(!ok){if(q){q.revisi=null;q.gagal=(q.gagal||0)+1}cool();save();pushCloud();redraw();return}
  if(q)q.qcReport=null;
  save();pushCloud();redraw();
  setTimeout(()=>runQC(id),50);
 });
 chain=job.catch(()=>{});
}
window.qcFix=id=>{const p=P(id);if(!p)return;const bad=failedSecs(p);if(!bad.length)return alert('Semua bagian lulus.');setFeed(p,bad);p.qcTry=0;reviseSections(id,bad)};
window.opsImprove=id=>{
 const p=P(id);if(!p||p.stage!=='gudang')return;
 if(nOk(p)<4)return alert('Isi produk belum lengkap.');
 if(!cfgOK())return alert(NOCFG);
 if(p.revisi||REV[id])return alert('Produk ini sedang direvisi QC.');
 if(!confirm('Tulis ulang keempat bagian "'+p.name+'" agar lebih berfokus pada masalah dan solusi pembeli? Stok dan harga tidak berubah.'))return;
 p.qcFeed=BUYER_GUIDE.map(()=> 'Tulis ulang bagian ini agar menjawab kebutuhan pembeli dengan solusi spesifik, langkah berurutan, contoh yang bisa diterapkan, bahan siap pakai, dan cara mengatasi kendala. Jangan mengarang keluhan atau fakta pelanggan.');
 p.qcTry=0;p.perhatian=false;reviseSections(id,[0,1,2,3]);
};

// Komplain Founder -> QC menentukan bagian yang direvisi -> revisi otomatis -> QC periksa ulang
function complain(id,text){
 const p=P(id);if(!p||p.stage!=='gudang'||nOk(p)<4)return;
 if(!cfgOK())return alert(NOCFG);
 if(p.revisi||REV[id])return alert('Produk ini sedang direvisi QC.');
 p.keluhan=p.keluhan||[];p.keluhan.unshift({t:Date.now(),text});p.revisi='proses';p.perhatian=false;p.qcTry=0;p.gagal=0;
 log('Quality Control','Keluhan Founder untuk '+p.name+': '+text.slice(0,80));done();
 const job=chain.then(async()=>{
  const q=P(id);if(!q)return [];
  const ringkas=SEC.map((s,i)=>'Bagian '+(i+1)+' ('+s+'): '+(q.content[i]||'').slice(0,500)).join('\n');
  const task='Anda Vina, Quality Control. Founder mengeluh tentang produk "'+q.name+'": "'+text+'".\nBerikut judul dan awal tiap bagian:\n'+ringkas+'\nTentukan bagian (angka 1-4) yang harus direvisi dan instruksi revisi yang spesifik. Balas HANYA JSON valid: {"bagian":[angka],"instruksi":"..."}';
  let idx=[0,1,2,3],ins='';
  try{const t=await ask('Vina','Quality Control',task,{produk:q.name});const j=JSON.parse(t.match(/\{[\s\S]*\}/)[0]);
   const b=(Array.isArray(j.bagian)?j.bagian:[]).map(n=>+n-1).filter(n=>n>=0&&n<4);if(b.length)idx=[...new Set(b)];ins=String(j.instruksi||'')}catch(e){}
  q.qcFeed=q.qcFeed||['','','',''];
  idx.forEach(i=>{q.qcFeed[i]=('Keluhan Founder: '+text+'. Instruksi QC: '+ins).slice(0,800)});
  return idx;
 });
 chain=job.catch(()=>{});
 job.then(idx=>reviseSections(id,idx)).catch(()=>{const q=P(id);if(q)q.revisi=null;redraw()});
}
window.opsComplain=id=>{const t=prompt('Tulis keluhan Anda untuk divisi QC (apa yang kurang atau salah):');if(t&&t.trim())complain(id,t.trim())};
window.opsRandom=()=>{const pool=inS('gudang').filter(p=>nOk(p)===4&&!p.revisi);if(!pool.length)return alert('Belum ada produk dengan isi lengkap di Gudang.');opsDoc(pool[Math.floor(Math.random()*pool.length)].id)};

const origQc=window.qcTog;
window.qcTog=function(id,i,v){const p=P(id);if(v&&p&&nOk(p)<4){alert('Isi produk belum lengkap ('+nOk(p)+'/4 bagian).');draw();return}origQc(id,i,v)};

// ===== AUTOPILOT =====
let tickBusy=false;
function tick(){
 if(tickBusy||!AUTO()||!cfgOK()||Date.now()<(ops().cool||0))return;
 tickBusy=true;
 try{
  if(window.opsAuto)window.opsAuto();
  const o=ops();o.st=(o.st||[]).filter(t=>Date.now()-t<864e5);
  const q=o.q.filter(x=>x.s==='pending').slice().reverse();
  for(const x of q){
   const p=(x.ty==='rest'||x.ty==='idea')?null:P(x.pid);
   if(x.ty==='qc'){if(!p||p.stage!=='qc')window.opsFinish(x,false,'Sudah diproses otomatis','Autopilot');continue}
   if(x.ty==='step'&&(anyBusy()||(p&&(p.gagal||0)>=3)))continue;
   if(x.ty==='dev'&&o.st.length>=CAP())continue;
   const err=window.opsExec(x);
   if(!err){window.opsFinish(x,true,'','Autopilot (Direktur Gemini)');if(x.ty==='dev')o.st.push(Date.now())}
   else if(/sudah/.test(err))window.opsFinish(x,false,err,'Autopilot');
  }
  if(!anyBusy()){
   const g=inS('gudang').find(p=>nOk(p)<4&&!p.perhatian&&(p.gagal||0)<3);
   if(g){g.isiBaru=true;genUpTo(g.id,3).then(ok=>{const c=P(g.id);if(!c)return;if(ok)runQC(g.id);else{c.gagal=(c.gagal||0)+1;cool();done()}})}
   else{
    const c=inS('qc').find(p=>nOk(p)>=4&&!p.qcReport&&!p.perhatian);
    if(c)runQC(c.id);
    else{const u=inS('gudang').find(p=>nOk(p)>=4&&p.isiBaru&&!p.qcReport&&!p.perhatian&&!p.revisi);if(u)runQC(u.id)}
   }
  }
  save();pushCloud();
 }finally{tickBusy=false}
}
setTimeout(tick,5000);setInterval(tick,60000);
window.opsAutoToggle=()=>{ops().autopilot=!AUTO();log('Direktur','Autopilot '+(AUTO()?'DIAKTIFKAN':'DIMATIKAN')+' oleh Founder');done();if(AUTO())setTimeout(tick,500)};
window.opsCap=v=>{ops().cap=+v;save();pushCloud()};

// ===== PENAMPIL ISI + DOWNLOAD =====
function showDoc(title,text,id){
 const old=$('opsViewer');if(old)old.remove();
 const d=document.createElement('div');d.id='opsViewer';
 d.style.cssText='position:fixed;inset:0;z-index:95;background:#fffdf8;overflow:auto;padding:14px';
 const h=document.createElement('div');h.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;position:sticky;top:0;background:#fffdf8;padding:6px 0;margin-bottom:8px';
 const t=document.createElement('b');t.textContent=title;t.style.flex='1';
 const b1=document.createElement('button');b1.className='b g';b1.textContent='Salin';b1.onclick=()=>copyText(text,'Isi produk disalin');
 const b2=document.createElement('button');b2.className='b d';b2.textContent='Tutup';b2.onclick=()=>d.remove();
 h.append(t,b1);
 const pp=id&&P(id);
 if(pp&&pp.stage==='gudang'){const b3=document.createElement('button');b3.className='b r';b3.textContent='Komplain ke QC';b3.onclick=()=>{d.remove();opsComplain(id)};h.append(b3)}
 h.append(b2);
 const pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;font:inherit;line-height:1.5;margin:0';pre.textContent=text;
 d.append(h,pre);document.body.append(d);
}
window.opsDoc=id=>{const p=P(id);if(p)showDoc(p.name,docText(p)||'Belum ada isi.',id)};
const origView=window.viewProd,origDl=window.dlProd;
window.viewProd=id=>{if(RL().warehouseOn===false)return alert('Kelola Gudang sedang OFF');const p=P(id);if(!p)return;nOk(p)?window.opsDoc(id):origView(id)};
window.dlProd=id=>{if(RL().warehouseOn===false)return alert('Kelola Gudang sedang OFF');const p=P(id);if(!p)return;if(!nOk(p))return origDl(id);
 const b=new Blob([p.name+'\n\n'+docText(p)],{type:'text/plain;charset=utf-8'}),u=URL.createObjectURL(b),a=document.createElement('a');
 a.href=u;a.download='produk-'+p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
 log('Gudang','Download isi produk: '+p.name);save();pushCloud()};

// ===== TAMPILAN =====
const vr=V.ringkasan;
V.ringkasan=()=>{
 const g=inS('gudang'),siap=g.filter(p=>nOk(p)===4&&!p.revisi).length,proses=S.products.filter(p=>['riset','dev','harga','produksi','qc'].includes(p.stage)&&(p.stage!=='riset')).length,att=S.products.filter(p=>p.perhatian).length;
 return `<div class="card" style="border-color:${AUTO()?'#0f9d6b':'#d64545'}"><h3>Autopilot Direktur (Gemini)</h3>
 <span class="tag ${AUTO()?'ok':'bad'}">${AUTO()?'MENYALA':'MATI'}</span>
 <button class="b ${AUTO()?'r':'g'}" onclick="opsAutoToggle()">${AUTO()?'Matikan':'Nyalakan'}</button>
 <div class="mut" style="margin-top:6px">Siap dilihat di Gudang: <b>${siap}</b> · Sedang diproses: <b>${proses}</b> · Butuh perhatian: <b>${att}</b></div>
 <label class="mut">Produk baru yang dimulai per hari</label><select onchange="opsCap(this.value)">${[1,2,3,5,10].map(n=>`<option value="${n}" ${CAP()===n?'selected':''}>${n} produk</option>`).join('')}</select>
 <div class="mut">Berjalan otomatis selama aplikasi terbuka di HP. Kas minimum, margin, dan mesin produksi tetap dijaga.</div></div>`+vr()};

const vp=V.produksi;
V.produksi=()=>`<div class="card"><h3>Bahasa isi produk</h3><select onchange="opsLang(this.value)"><option value="id" ${lang()==='id'?'selected':''}>Indonesia</option><option value="en" ${lang()==='en'?'selected':''}>Inggris + terjemahan Indonesia</option></select></div>`
 +vp().replace(/(Mulai|Lanjutkan) produksi \+25%/g,'Produksi penuh (AI)')
 +`<div class="card"><h3>Status penulisan</h3>${inS('produksi').map(p=>`<div class="row"><span><b>${esc(p.name)}</b><br><span class="mut">${nOk(p)}/4 bagian tertulis</span> ${(BUSY[p.id]||PROD[p.id])?'<span class="tag warn">AI sedang menulis...</span>':''}</span></div>`).join('')||empty('Tidak ada produk dalam produksi.')}</div>`;

const vq=V.qc;
V.qc=()=>vq()+`<div class="card"><h3>Hasil QC AI (Vina)</h3>${inS('qc').map(p=>{
 const r=p.qcReport,ik=r&&r.secs&&r.secs.length,fails=ik?failedSecs(p):[];
 return `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${esc(p.name)}</b> <span class="mut">${nOk(p)}/4 bagian</span>
 ${QCB[p.id]?'<span class="tag warn">QC AI memeriksa...</span>':REV[p.id]?'<span class="tag warn">Direvisi...</span>':p.perhatian?'<span class="tag bad">Butuh perhatian</span>':r?`<span class="tag ${r.kesimpulan==='LAYAK'?'ok':'bad'}">${r.kesimpulan==='LAYAK'?'Layak rilis':r.kesimpulan==='GAGAL'?'QC gagal dijalankan':'Perlu perbaikan'}</span>`:'<span class="tag warn">Belum diperiksa</span>'}
 ${r&&r.error?`<div class="mut" style="color:#d64545">${esc(r.error)}</div>`:''}
 ${ik?[0,1,2,3].map(i=>`<div style="margin-top:6px"><span class="tag ${fails.includes(i)?'bad':'ok'}">${fails.includes(i)?'Perbaiki':'Lulus'}</span> <b>Bagian ${i+1}</b> <span class="mut">${esc(SEC[i])}</span>
  <div class="mut">${esc(r.secs[i].catatan)}</div>${r.secs[i].temuan.map(t=>`<div class="mut">• ${esc(t)}</div>`).join('')}${r.auto.filter(a=>a.i===i).map(a=>`<div class="mut">• [Otomatis] ${esc(a.msg)}</div>`).join('')}</div>`).join(''):''}
 <div style="margin-top:6px">${nOk(p)?`<button class="b d" onclick="opsDoc(${p.id})">Baca isi</button>`:''}${nOk(p)<4&&!BUSY[p.id]?`<button class="b w" onclick="genAll(${p.id})">Lengkapi</button>`:''}${nOk(p)>=4&&!QCB[p.id]&&!REV[p.id]?`<button class="b" onclick="runQC(${p.id})">Periksa dengan QC AI</button>`:''}${fails.length&&!QCB[p.id]&&!REV[p.id]?`<button class="b r" onclick="qcFix(${p.id})">Perbaiki bagian yang gagal</button>`:''}</div></div>`}).join('')||empty('Tidak ada produk menunggu QC.')}</div>`;

const vg=V.gudang;
V.gudang=()=>vg()+`<div class="card"><h3>Jelajah Produk</h3><button class="b g" onclick="opsRandom()">Lihat produk acak</button>
 <div class="mut">Baca hasilnya. Kalau tidak sesuai, tekan <b>Komplain QC</b> dan tulis keluhan Anda. QC merevisi otomatis, lalu memeriksa ulang.</div>
 ${inS('gudang').map(p=>{const bz=BUSY[p.id]||REV[p.id]||p.revisi;return `<div class="row"><span><b>${esc(p.name)}</b><br><span class="mut">${nOk(p)}/4 bagian</span>
  ${bz?'<span class="tag warn">Sedang direvisi / ditulis AI</span>':p.perhatian?'<span class="tag bad">Butuh perhatian</span>':(p.qcReport&&p.qcReport.kesimpulan==='LAYAK')?'<span class="tag ok">Lulus QC AI</span>':''}</span>
 <span>${nOk(p)?`<button class="b d" onclick="opsDoc(${p.id})">Baca</button>`:''}${nOk(p)>=4&&!bz?`<button class="b w" onclick="opsImprove(${p.id})">Tulis ulang untuk pembeli</button><button class="b r" onclick="opsComplain(${p.id})">Komplain QC</button>`:''}${nOk(p)<4&&!bz?`<button class="b g" onclick="genAll(${p.id})">Buat isi</button>`:''}</span></div>`}).join('')||empty('Gudang kosong.')}</div>`;
})();

/* ===== TAHAP 5: PRODUK DALAM BENTUK PDF PROFESIONAL + PEMBACA DALAM APLIKASI ===== */
(()=>{
const SEC=['Kerangka dan daftar isi','Isi bagian utama 1','Isi bagian utama 2 beserta contoh praktis','Penutup, checklist, bonus, dan deskripsi jual'];
const okSec=s=>!!(s&&s.length>80);
const nOk=p=>(p.content||[]).filter(okSec).length;
const docText=p=>(p.content||[]).map((s,i)=>okSec(s)?'## '+SEC[i].toUpperCase()+'\n\n'+s:'').filter(Boolean).join('\n\n');
const NOISI='Isi produk ini belum ditulis AI. Autopilot akan mengisinya otomatis, atau tekan "Buat isi" di bagian Jelajah Produk (Gudang).';

// ---- pustaka PDF (dimuat dari internet, sekali) ----
let libP=null,fontP=null;
function loadPdf(){
 if(window.jspdf)return Promise.resolve();
 if(libP)return libP;
 libP=new Promise((res,rej)=>{const s=document.createElement('script');
  s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  s.onload=res;s.onerror=()=>{libP=null;rej(new Error('Pustaka PDF tidak bisa dimuat. Cek internet lalu coba lagi.'))};
  document.head.appendChild(s)});
 return libP;
}
async function loadPdfFonts(doc){
 if(!fontP)fontP=Promise.all(['DejaVuSans.ttf','DejaVuSans-Bold.ttf'].map(async name=>{
  const r=await fetch('assets/fonts/'+name);
  if(!r.ok)throw new Error('Font PDF tidak bisa dimuat: '+name);
  const bytes=new Uint8Array(await r.arrayBuffer());let binary='';
  for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return {name,data:btoa(binary)};
 })).catch(e=>{fontP=null;throw e});
 const [normal,bold]=await fontP;
 doc.addFileToVFS(normal.name,normal.data);doc.addFont(normal.name,'DejaVuSans','normal');
 doc.addFileToVFS(bold.name,bold.data);doc.addFont(bold.name,'DejaVuSans','bold');
}
setTimeout(()=>loadPdf().catch(()=>{}),3000);

// ---- normalisasi teks untuk font Unicode PDF ----
const MAP={'→':'->','←':'<-','✓':'v','✔':'v','✅':'[v]','❌':'[x]','⚠':'!','★':'*','►':'>','▶':'>'};
function clean(t){
 t=String(t==null?'':t).replace(/\r/g,'').replace(/\t/g,'    ');
 t=t.replace(/[→←✓✔✅❌⚠★►▶]/g,m=>MAP[m]||'').replace(/[\u2010\u2011]/g,'-').replace(/[\u00A0\u202F]/g,' ');
 return t.normalize('NFC');
}
const inline=s=>s.replace(/\*\*(.+?)\*\*/g,'$1').replace(/__(.+?)__/g,'$1').replace(/`([^`]+)`/g,'$1').replace(/(^|\s)\*(?!\s)([^*\n]+?)\*(?=\s|$|[.,;:!?])/g,'$1$2');

// ---- pembuat PDF ----
async function buildPdf(p){
 await loadPdf();
 const {jsPDF}=window.jspdf;
 const doc=new jsPDF({unit:'mm',format:'a4'});
 await loadPdfFonts(doc);
 const W=210,H=297,M=20,CW=W-2*M,GOLD=[166,124,31],INK=[43,42,40],MUT=[125,118,104];
 const title=clean(p.name.replace(/^\[\d+\]\s*/,''));
 const grup=clean((p.notes||'').replace(/\s*\|\s*Paket:.*$/,'').replace(/^Kelompok:\s*/,''));
 const tgl=new Date().toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'});
 let y=M;
 const font=(st,sz,col)=>{doc.setFont('DejaVuSans',st==='bold'?'bold':'normal');doc.setFontSize(sz);doc.setTextColor(...(col||INK))};
 const room=h=>{if(y+h>H-M-6){doc.addPage();y=M}};
 const rule=(yy,col,w)=>{doc.setDrawColor(...(col||GOLD));doc.setLineWidth(w||0.6);doc.line(M,yy,W-M,yy)};

 // Sampul
 doc.setFillColor(...GOLD);doc.rect(0,0,W,14,'F');
 doc.setFillColor(43,42,40);doc.rect(0,H-14,W,14,'F');
 font('bold',11,GOLD);doc.text('JOY KARYA MANDIRI',M,48);
 font('normal',9,MUT);doc.text('Usaha Jasa Digital',M,54);
 font('bold',30,INK);const tl=doc.splitTextToSize(title,CW);doc.text(tl,M,105);
 let cy=105+tl.length*13;
 rule(cy,GOLD,1.2);cy+=10;
 if(grup){font('normal',13,MUT);doc.text(doc.splitTextToSize(grup,CW),M,cy);cy+=14}
 font('normal',11,MUT);doc.text('Edisi Digital  |  '+tgl,M,cy);
 font('normal',8.5,[255,255,255]);doc.text('Dokumen ini adalah produk digital Joy Karya Mandiri. Dilarang menyalin atau menjual ulang tanpa izin.',M,H-5.5);

 // Halaman daftar isi (diisi setelah isi selesai)
 doc.addPage();

 // Isi per bagian
 const start=[];
 const bodyW=(ind)=>CW-ind;
 const para=(txt,ind,size,style,col,gap)=>{
  font(style||'normal',size||11,col);const lh=(size||11)*0.52;
  const lines=doc.splitTextToSize(txt,bodyW(ind||0));
  lines.forEach(l=>{room(lh);doc.text(l,M+(ind||0),y+lh*0.8);y+=lh});
  y+=(gap==null?2:gap);
 };
 for(let i=0;i<4;i++){
  doc.addPage();start[i]=doc.getNumberOfPages();y=M+4;
  font('bold',9,GOLD);doc.text('BAGIAN '+(i+1),M,y);y+=7;
  font('bold',20,INK);const hl=doc.splitTextToSize(clean(SEC[i]),CW);doc.text(hl,M,y+6);y+=6+hl.length*9;
  rule(y,GOLD,0.8);y+=8;
  const text=clean(p.content[i]||'');
  for(const raw of text.split('\n')){
   const s=raw.replace(/\s+$/,'');
   if(!s.trim()){y+=2.5;continue}
   const t=s.trim();
   if(/^-{2,}\s*TERJEMAHAN INDONESIA\s*-{2,}$/i.test(t)){
    room(16);y+=3;doc.setFillColor(246,239,222);doc.rect(M,y,CW,10,'F');
    font('bold',11,GOLD);doc.text('TERJEMAHAN INDONESIA',M+4,y+6.8);y+=16;continue}
   if(/^(-{3,}|\*{3,}|_{3,})$/.test(t)){room(6);rule(y+2,[220,212,196],0.3);y+=6;continue}
   const h=t.match(/^(#{1,4})\s+(.*)$/);
   if(h){const lv=h[1].length,sz=[17,14.5,12.5,11.5][lv-1];room(sz*0.6+10);y+=4;
    para(inline(h[2]),0,sz,'bold',lv<=2?INK:GOLD,2);if(lv<=2){rule(y-1,[232,224,209],0.3);y+=2}continue}
   const bl=s.match(/^(\s*)([-*•])\s+(.*)$/);
   if(bl){const ind=bl[1].length>=2?11:6;room(6);font('normal',11);doc.setTextColor(...GOLD);doc.text('•',M+ind-4,y+4.6);
    para(inline(bl[3]),ind,11,'normal',INK,1);continue}
   const nm=s.match(/^(\s*)(\d+)[.)]\s+(.*)$/);
   if(nm){room(6);font('bold',11,GOLD);doc.text(nm[2]+'.',M+0.5,y+4.6);para(inline(nm[3]),7,11,'normal',INK,1);continue}
   if(/^\|.*\|$/.test(t)){if(/^\|[\s:|-]+\|$/.test(t))continue;
    para(inline(t.replace(/^\||\|$/g,'').split('|').map(c=>c.trim()).join('   |   ')),0,10,'normal',INK,1);continue}
   if(/^>\s?/.test(t)){const q=inline(t.replace(/^>\s?/,''));const y0=y;para(q,6,11,'italic',MUT,2);doc.setDrawColor(...GOLD);doc.setLineWidth(0.8);doc.line(M+1.5,y0,M+1.5,y-2);continue}
   para(inline(s),0,11,'normal',INK,2);
  }
 }
 // Halaman penutup kecil
 room(40);y+=10;rule(y,GOLD,0.8);y+=8;
 font('bold',11,GOLD);doc.text('Terima kasih',M,y);y+=6;
 font('normal',9.5,MUT);
 doc.text(doc.splitTextToSize('Joy Karya Mandiri · Rawa Buaya, Jakarta Barat · WhatsApp 081818120071 · joykaryamandiri@gmail.com',CW),M,y);

 // Daftar isi (halaman 2)
 doc.setPage(2);y=M+4;
 font('bold',9,GOLD);doc.text('DAFTAR ISI',M,y);y+=8;
 font('bold',20,INK);doc.text('Isi Produk',M,y+6);y+=14;rule(y,GOLD,0.8);y+=10;
 for(let i=0;i<4;i++){
  font('bold',12,INK);doc.text('Bagian '+(i+1),M,y);
  font('normal',12,INK);doc.text(clean(SEC[i]),M+24,y);
  font('bold',12,GOLD);doc.text(String(start[i]),W-M,y,{align:'right'});
  y+=4;rule(y,[232,224,209],0.3);y+=9;
 }
 y+=6;font('italic',10,MUT);
 doc.text(doc.splitTextToSize('Cara membaca: mulai dari Bagian 1 untuk memahami gambaran besar, lalu lanjutkan berurutan. Bagian terakhir berisi checklist dan bonus untuk langsung dipraktikkan.',CW),M,y);

 // Footer halaman
 const N=doc.getNumberOfPages();
 for(let n=2;n<=N;n++){
  doc.setPage(n);doc.setDrawColor(220,212,196);doc.setLineWidth(0.3);doc.line(M,H-14,W-M,H-14);
  font('normal',8.5,MUT);
  const ft=doc.splitTextToSize(title,CW-30)[0];
  doc.text(ft,M,H-9);doc.text('Halaman '+n+' dari '+N,W-M,H-9,{align:'right'});
 }
 return doc;
}
window.opsPdf=async id=>{
 if(RL().warehouseOn===false)return alert('Kelola Gudang sedang OFF');
 const p=P(id);if(!p)return;
 if(nOk(p)<4)return alert(NOISI);
 try{
  const doc=await buildPdf(p);
  doc.save('produk-'+p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.pdf');
  log('Gudang','Unduh PDF produk: '+p.name);save();pushCloud();
 }catch(e){alert('Gagal membuat PDF: '+e.message)}
};

// ---- pembaca dalam aplikasi (tertata) ----
function mdHtml(text){
 const out=[];let ul=false;
 const inl=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'$1');
 for(const raw of text.split('\n')){
  const s=raw.trimEnd(),b=s.match(/^\s*[-*•]\s+(.*)$/),n=s.match(/^\s*\d+[.)]\s+(.*)$/);
  if(b||n){if(!ul){out.push('<ul style="padding-left:20px;margin:6px 0">');ul=true}out.push('<li style="margin:3px 0">'+inl((b||n)[1])+'</li>');continue}
  if(ul){out.push('</ul>');ul=false}
  const h=s.match(/^(#{1,4})\s+(.*)$/);
  if(h){const big=h[1].length<=2;out.push(`<h3 style="margin:${big?22:14}px 0 6px;font-family:Georgia,serif;font-size:${big?19:16}px;color:${big?'#2b2a28':'#a67c1f'}">${inl(h[2])}</h3>`);continue}
  if(/^-{3,}$/.test(s.trim())){out.push('<hr style="border:0;border-top:1px solid #e8e0d1;margin:14px 0">');continue}
  if(!s.trim())continue;
  out.push('<p style="margin:7px 0">'+inl(s)+'</p>');
 }
 if(ul)out.push('</ul>');
 return out.join('');
}
window.opsDoc=id=>{
 const p=P(id);if(!p)return;
 const text=docText(p);if(!text)return alert(NOISI);
 const old=$('opsViewer');if(old)old.remove();
 const d=document.createElement('div');d.id='opsViewer';
 d.style.cssText='position:fixed;inset:0;z-index:95;background:#fffdf8;overflow:auto;padding:14px';
 const h=document.createElement('div');h.style.cssText='display:flex;gap:6px;align-items:center;flex-wrap:wrap;position:sticky;top:0;background:#fffdf8;padding:6px 0 10px;border-bottom:1px solid #e8e0d1';
 const t=document.createElement('b');t.textContent=p.name;t.style.cssText='flex:1 1 100%;font-family:Georgia,serif;font-size:16px';
 const mk=(cls,txt,fn)=>{const b=document.createElement('button');b.className='b '+cls;b.textContent=txt;b.onclick=fn;return b};
 h.append(t,mk('g','Unduh PDF',()=>opsPdf(id)),mk('d','Salin',()=>copyText(text,'Isi produk disalin')));
 if(p.stage==='gudang')h.append(mk('w','Tulis ulang untuk pembeli',()=>{d.remove();opsImprove(id)}),mk('r','Komplain ke QC',()=>{d.remove();opsComplain(id)}));
 h.append(mk('d','Tutup',()=>d.remove()));
 const body=document.createElement('div');body.style.cssText='max-width:720px;margin:12px auto 40px;line-height:1.65;font-size:15px';
 body.innerHTML=mdHtml(text);
 d.append(h,body);document.body.append(d);
};
window.viewProd=id=>{if(RL().warehouseOn===false)return alert('Kelola Gudang sedang OFF');const p=P(id);if(!p)return;nOk(p)<4?alert(NOISI):opsDoc(id)};
window.dlProd=id=>opsPdf(id);

// ---- tombol di Gudang: Download -> Unduh PDF, Lihat -> Baca ----
const vg=V.gudang;
V.gudang=()=>vg().replace(/>Download<\/button>/g,'>Unduh PDF</button>').replace(/>Lihat<\/button>/g,'>Baca</button>')
 .replace(/(<h3>Jelajah Produk<\/h3>)/,'$1<div class="mut">Gunakan <b>Tulis ulang untuk pembeli</b> pada produk lama untuk memperbarui seluruh isi dengan solusi konkret dan contoh praktis; harga dan stok tetap. Perlu koneksi AI. Unduh PDF menyimpan isi lengkap dengan font Unicode. Untuk menjual di Gumroad, lampirkan PDF manual melalui Products → pilih produk → Content → Upload new file; API Gumroad belum mendukung upload file produk.</div>');

// ---- produk tanpa isi lengkap tidak boleh dijual ----
const origSell=window.sell;
window.sell=function(){const sel=$('sp'),p=sel&&P(sel.value);if(p&&nOk(p)<4)return alert('Produk ini belum punya isi lengkap, belum bisa dijual. Tunggu Autopilot mengisinya atau tekan "Buat isi" di Gudang.');origSell()};
})();

/* ===== TAHAP 6: RAPIKAN TAMPILAN TAB RECOVERY ===== */
(()=>{
const st=document.createElement('style');
st.textContent=`
.rec .row{flex-direction:column;align-items:stretch;gap:6px;padding:12px 0}
.rec .row>span:first-child{display:block;width:100%}
.rec .row .bar{width:100%!important;margin:8px 0 4px}
.rec .row>span:last-child{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%}
.rec .row>span:last-child .b{margin:0;padding:9px 14px}
.rec .row br{display:none}
.rec .row .tag{margin-top:4px}
`;
document.head.appendChild(st);
const vr=V.recovery;
V.recovery=()=>'<div class="rec">'+vr()+'</div>';
})();
