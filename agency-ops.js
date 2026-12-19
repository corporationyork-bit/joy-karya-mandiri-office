/* JOY KARYA MANDIRI - Alur Operasional Nyata
   Direktur (Gemini) menyusun usulan kerja -> Founder (Ade Kurnia Sandy) menyetujui/menolak -> agency mengeksekusi.
   Pasang dengan 1 baris sebelum </body>:  <script src="agency-ops.js"></script> */
(()=>{
const O=()=>{S.ops=S.ops||{q:[],brief:'',briefT:0,last:0};return S.ops};
const pend=()=>O().q.filter(x=>x.s==='pending');
const has=(ty,pid)=>O().q.some(x=>x.s==='pending'&&x.ty===ty&&x.pid===pid);
const add=(ty,pid,ag,title,why)=>{if(has(ty,pid))return 0;O().q.unshift({id:uid(),ty,pid,ag,title,why,s:'pending',t:Date.now()});return 1};
const hargaOf=p=>Math.ceil(p.cost*(1+Math.max(40,RL().minMargin)/100)/1000)*1000;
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
  .forEach(p=>n+=add('step',p.id,'Produksi','Lanjutkan produksi +25%: '+p.name,'Progres saat ini '+p.progress+'%'));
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
function finish(x,ok,note){x.s=ok?'approved':'rejected';x.dt=Date.now();x.by='Founder';if(note)x.note=note;
 const q=O().q;const open=q.filter(z=>z.s==='pending'),closed=q.filter(z=>z.s!=='pending').slice(0,60);O().q=open.concat(closed);
 log('Direktur',(ok?'DISETUJUI':'DITOLAK')+' Founder: '+x.title)}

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
})();
