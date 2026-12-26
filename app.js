const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const THEMES=['Sabar','Syukur','Tawakal','Taubat','Doa','Rahmat','Iman','Akhlak','Akhirat','Harapan'];
const PER=20, KEY='tamanayat.v1';
let store={docs:{},dirty:{}};
try{const x=JSON.parse(localStorage.getItem(KEY));if(x&&x.docs)store=x}catch(e){}
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){}};
const get=id=>store.docs[id]||{};

/* ---------- simpan ---------- */
let col=null,synced=false,mode='wait';const timers={},busy={};
function save(id,data){
  if(data===null)delete store.docs[id];else store.docs[id]=data;
  store.dirty[id]=Date.now();persist();status();
  clearTimeout(timers[id]);timers[id]=setTimeout(()=>flush(id),900);
}
function patch(id,p){save(id,{...get(id),...p})}
async function flush(id){
  if(!col||!synced||busy[id]||!(id in store.dirty))return;
  busy[id]=1;const stamp=store.dirty[id];
  try{
    if(store.docs[id])await col.doc(id).set(store.docs[id]);else await col.doc(id).delete();
    if(store.dirty[id]===stamp){delete store.dirty[id];persist()}
    mode='cloud';
  }catch(e){mode='local';if(e.code==='quota_exceeded')toast('Penyimpanan penuh. Hapus beberapa catatan atau surat.')}
  busy[id]=0;status();
  if(id in store.dirty&&store.dirty[id]!==stamp)flush(id);
}
function status(){
  const el=$('#status');if(!el)return;
  el.textContent=mode==='wait'?'Menyambungkan penyimpanan…':mode==='local'?'Tersimpan di perangkat ini saja':Object.keys(store.dirty).length?'Menyimpan…':'Tersimpan di akunmu';
}
let unsub=null,linking=null;
function listen(c){
  col=c;synced=false;mode='wait';
  const slow=setTimeout(()=>{if(mode==='wait'){mode='local';status()}},10000);
  unsub=col.onSnapshot(snap=>{
    if(linking){if(snap.metadata.fromCache)return;link(snap)}
    let changed=false;const seen={};
    snap.docs.forEach(d=>{seen[d.id]=1;if(d.id in store.dirty)return;const v=JSON.stringify(d.data());if(v!==JSON.stringify(store.docs[d.id])){store.docs[d.id]=JSON.parse(v);changed=true}});
    if(!snap.metadata.fromCache){
      Object.keys(store.docs).forEach(id=>{if(!seen[id]&&!(id in store.dirty)){delete store.docs[id];changed=true}});
      clearTimeout(slow);synced=true;mode='cloud';Object.keys(store.dirty).forEach(flush);
    }
    if(changed){persist();if(!drag&&!/TEXTAREA|INPUT/.test(document.activeElement?.tagName))render(true)}
    status();
  },()=>{clearTimeout(slow);mode='local';status()});
}
// pertama kali masuk: gabungkan catatan di HP dengan yang sudah ada di akun
function merge(a,b){const out={...a,...b};
  for(const k of ['note','rangkuman','refleksi','sumber'])if(a[k]&&b[k]!=null){out[k]=a[k].includes(b[k])?a[k]:b[k].includes(a[k])?b[k]:a[k]+'\n'+b[k]}
  if(a.hl||b.hl)out.hl={...b.hl,...a.hl};if(a.tags||b.tags)out.tags=[...new Set([...(a.tags||[]),...(b.tags||[])])];return out}
function link(snap){
  const server={};snap.docs.forEach(d=>server[d.id]=d.data());
  store.dirty={};
  for(const id of Object.keys(store.docs)){if(server[id])store.docs[id]=merge(JSON.parse(JSON.stringify(server[id])),store.docs[id]);store.dirty[id]=Date.now()}
  store.owner=linking;linking=null;persist();render(true);
}
window.akun={
  masuk(c,uid){unsub?.();if(store.owner&&store.owner!==uid){store={docs:{},dirty:{}};persist()}linking=store.owner?null:uid;listen(c);render(true)},
  keluar(){if(Object.keys(store.dirty).length)return false;unsub?.();unsub=col=linking=null;synced=false;mode='local';store={docs:{},dirty:{}};persist();render();return true},
  belumTersimpan:()=>Object.keys(store.dirty).length,toast:m=>toast(m)
};
async function connect(){
  const slow=setTimeout(()=>{if(mode==='wait'){mode='local';status()}},10000);
  try{
    const c=window.claude;if(!c)throw 0;
    const [db,user]=await Promise.all([c.use('db'),c.use('user')]);
    const uid=user&&await user.id();if(!db||!uid)throw 0;
    clearTimeout(slow);listen(db.collection('data/users/'+uid));
  }catch(e){clearTimeout(slow);mode='local';status()}
}

/* ---------- data surah ---------- */
function stats(){
  const m={};
  for(const [id,d] of Object.entries(store.docs)){
    let k;if(k=id.match(/^v(\d+)_(\d+)$/)){const s=m[k[1]]||={notes:[],hl:0,sum:'',ref:''};if(d.note?.trim())s.notes.push(+k[2]);if(d.hl&&Object.keys(d.hl).length)s.hl++}
    else if(k=id.match(/^s(\d+)$/)){const s=m[k[1]]||={notes:[],hl:0,sum:'',ref:''};s.sum=d.rangkuman?.trim()||'';s.ref=d.refleksi?.trim()||''}
  }
  for(const k in m){const s=m[k];if(!s.notes.length&&!s.hl&&!s.sum&&!s.ref)delete m[k]}
  return m;
}
function plant(n,flower,fly,seed){
  const h=18+Math.min(n,14)*4.6, base=100, top=base-h, sway=(seed%5-2)*3;
  let g=`<path d="M50 ${base}Q${50+sway} ${base-h/2} 50 ${top}" stroke="#5f6f46" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  const L=Math.max(2,Math.min(n+1,12));
  for(let i=0;i<L;i++){const t=(i+1)/(L+1),y=base-h*t,x=50+sway*2*t*(1-t),d=i%2?1:-1;
    g+=`<path d="M${x} ${y}q${d*9} -10 ${d*18} -5q${-d*6} 11 ${-d*18} 5z" fill="${i%3?'#7d8f5a':'#96a56c'}"/>`}
  if(flower){const c=['#d9826b','#e0a84a','#c97b93','#8d86b5'][seed%4];
    for(let i=0;i<6;i++)g+=`<ellipse cx="50" cy="${top-9}" rx="5.5" ry="10" fill="${c}" transform="rotate(${i*60} 50 ${top})"/>`;
    g+=`<circle cx="50" cy="${top}" r="5.5" fill="#f6d365"/>`}
  if(fly)g+=`<g transform="translate(76 ${Math.max(top-4,12)})" fill="#a4603f"><ellipse cx="-5" cy="-3" rx="6" ry="4" transform="rotate(30 -5 -3)"/><ellipse cx="5" cy="-3" rx="6" ry="4" transform="rotate(-30 5 -3)"/><rect x="-1" y="-5" width="2" height="10" rx="1" fill="#382c22"/></g>`;
  return `<svg viewBox="0 -8 100 138" aria-hidden="true">${g}<path d="M30 ${base}h40l-6 27H36z" fill="#b97753"/><rect x="27" y="${base-3}" width="46" height="8" rx="3" fill="#a4603f"/></svg>`;
}

/* ---------- tampilan ---------- */
const view=$('#view');let cache={},cur=null,page=0,pen=null,openV=null,filter=null,jump=null;
const head=(t,sub)=>`<div class="status" id="status"></div><h1>${t}</h1>${sub?`<p class="muted">${sub}</p>`:''}`;
const go=h=>{if(location.hash===h)render();else location.hash=h};

/* ---------- perjalanan taman ---------- */
const JUZ={1:'1',2:'2–3',3:'4',4:'5–6',5:'7',6:'8',7:'9',8:'10',9:'11',11:'12',12:'13',15:'14',17:'15',18:'16',21:'17',23:'18',25:'19',27:'20',29:'21',33:'22',36:'23',39:'24',41:'25',46:'26',51:'27',58:'28',67:'29',78:'30'};
const STEP=124,TOPPAD=110,BOTPAD=150;
const svg=(vb,body)=>`<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;
const DECO=[
 // kurma
 svg('0 0 44 60','<path d="M22 58Q19 38 23 22" stroke="#8a6a48" stroke-width="4" fill="none"/><g fill="#6f8152"><path d="M23 22Q10 10 2 24Q14 17 23 24z"/><path d="M23 22Q34 8 43 22Q31 16 23 24z"/><path d="M23 22Q14 2 4 8Q17 10 22 24z"/><path d="M23 22Q30 1 41 7Q28 10 24 24z"/></g><g fill="#c99a45"><circle cx="20" cy="26" r="2.6"/><circle cx="26" cy="27" r="2.6"/></g>'),
 // semak
 svg('0 0 44 30','<g fill="#96a56c"><circle cx="12" cy="20" r="10"/><circle cx="32" cy="21" r="9"/></g><circle cx="22" cy="15" r="12" fill="#7d8f5a"/>'),
 // bulan sabit dan bintang
 svg('0 0 44 40','<path d="M24 6a15 15 0 1 0 12 24A17 17 0 0 1 24 6z" fill="#d8b566"/><path d="M36 6l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#d8b566"/>'),
 // lentera
 svg('0 0 30 52','<path d="M15 0v8" stroke="#8a6a48" stroke-width="2"/><path d="M8 14l7-7 7 7z" fill="#a4603f"/><path d="M8 14h14l4 14-6 14H10L4 28z" fill="#f2dca0" stroke="#a4603f" stroke-width="2"/><path d="M15 14v28M4 28h22" stroke="#a4603f"/><path d="M11 45h8" stroke="#a4603f" stroke-width="3"/>'),
 // bunga kecil
 svg('0 0 44 30','<path d="M10 29V17M24 29V11M36 29V20" stroke="#5f6f46" stroke-width="2"/><circle cx="10" cy="15" r="5" fill="#d9a08a"/><circle cx="24" cy="9" r="6" fill="#d8b566"/><circle cx="36" cy="18" r="4.5" fill="#d9a08a"/><g fill="#fcf8ee"><circle cx="10" cy="15" r="1.6"/><circle cx="24" cy="9" r="2"/><circle cx="36" cy="18" r="1.4"/></g>')];
const arch=svg('0 0 48 52','<path d="M5 50V24Q5 12 24 3Q43 12 43 24V50" fill="#fcf8ee" stroke="#c99a45" stroke-width="2.5"/><path d="M13 50V27Q13 19 24 13Q35 19 35 27V50" fill="#e9dfc8" stroke="#8a6a48" stroke-width="1.2"/><path d="M1 50h46" stroke="#8a6a48" stroke-width="3"/>');
const gate=svg('0 0 140 82','<g fill="#e9dfc8" stroke="#8a6a48" stroke-width="1.6"><path d="M16 80V30h14v50M110 80V30h14v50"/><path d="M14 30q9-18 18 0zM108 30q9-18 18 0z" fill="#c99a45"/><path d="M38 80V48h64v32"/><path d="M42 48Q42 26 70 14Q98 26 98 48z" fill="#96a56c"/><path d="M58 80V66q0-10 12-15q12 5 12 15v14" fill="#fcf8ee"/></g><path d="M70 14V6" stroke="#8a6a48" stroke-width="2"/><path d="M72 1a5 5 0 1 0 3 7a6 6 0 0 1-3-7z" fill="#c99a45"/><path d="M4 80h132" stroke="#8a6a48" stroke-width="3"/>');
const lockIcon=svg('0 0 16 16','<path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="7" width="10" height="7.5" rx="2" fill="currentColor"/>');
const stage=(x,n)=>x.ref?'Ada kupu-kupu':x.sum?'Berbunga':n>1?'Rimbun':'Tunas';
function progress(m){
  const done=k=>!!m[k]&&!!(m[k].notes.length||m[k].sum||m[k].ref);
  let active=1;while(active<=114&&done(active))active++;
  return {done,active:active>114?0:active};
}
function journey(m){
  const {done,active}=progress(m),H=TOPPAD+113*STEP+BOTPAD;
  const X=k=>k%2?28:72, Y=k=>H-BOTPAD-(k-1)*STEP;
  let road=`M50 ${H-78}C50 ${H-112} ${X(1)} ${Y(1)+54} ${X(1)} ${Y(1)}`,nodes='',deco='';
  for(let k=1;k<=114;k++){
    const x=X(k),y=Y(k),side=x<50?'kiri':'kanan',isDone=done(k),isActive=k===active,open=isDone||k===1||done(k-1);
    if(k<114)road+=`C${x} ${y-STEP/2} ${X(k+1)} ${Y(k+1)+STEP/2} ${X(k+1)} ${Y(k+1)}`;
    const s=m[k],n=s?s.notes.length:0;
    const cls=isDone?'selesai':isActive?'aktif':open?'terbuka':'kunci';
    const sub=isDone?`${stage(s,n)} · ${n}/${META[k-1][3]} ayat`:isActive?'Sedang dikerjakan':open?'Sudah terbuka':'';
    const growth=isDone?plant(n||1,s.sum||s.ref,s.ref,k):isActive?plant(0,false,false,k):'';
    const name=`${k}. ${META[k-1][0]}`;
    const tag=open?'a':'div';
    nodes+=`<${tag} class="node ${cls} ${side}" style="left:${x}%;top:${y}px" ${open?`href="#s-${k}" data-node="${k}" aria-label="${esc(name+(sub?', '+sub:''))}"`:`aria-label="${esc(name)}, terkunci"`}>
      ${growth?`<span class="tumbuh">${growth}</span>`:''}<span class="bulat">${k}</span>${isDone?'<span class="tanda cek">✓</span>':!open?`<span class="tanda">${lockIcon}</span>`:''}
      <span class="nama">${isActive?'<em>Kamu di sini</em>':''}<b>${esc(name)}</b>${sub?`<small>${sub}</small>`:''}</span></${tag}>`;
    const edge=x<50?'left':'right';
    if(JUZ[k])deco+=`<span class="juz" style="${edge}:4px;top:${y-30}px">${arch}<b>Juz ${JUZ[k]}</b></span>`;
    if(k<114)deco+=`<span class="hias" style="${k%4<2?'left':'right'}:6px;top:${y-STEP/2-24}px">${DECO[k%DECO.length]}</span>`;
  }
  return `<div id="jalur" tabindex="0" aria-label="Jalur perjalanan 114 surah"><div class="peta" style="height:${H}px">
    <svg class="jalan" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="tanah" d="${road}"/><path class="putus" d="${road}"/></svg>
    ${deco}<span class="gerbang" style="top:${H-92}px">${gate}</span>${nodes}</div></div>`;
}
function placeJourney(keepTop){
  const box=$('#jalur');if(!box)return;
  if(keepTop!=null){box.scrollTop=keepTop;return}
  const el=$('.node.aktif',box);
  box.scrollTop=el?el.offsetTop-box.clientHeight*.62:0;
}
function openNode(k){
  const nums=Object.keys(store.docs).map(x=>x.match(new RegExp(`^v${k}_(\\d+)$`))).filter(Boolean).map(x=>+x[1]).filter(a=>get(`v${k}_${a}`).note?.trim()).sort((a,b)=>a-b);
  cur=k;page=nums.length?Math.floor((nums[0]-1)/PER):0;jump=nums[0]||null;openV=null;pen=null;editF=null;
  history.pushState(null,'','#s-'+k);render();if(!jump)scrollTo(0,0);
}
function garden(){
  const m=stats(),ids=Object.keys(m),total=ids.reduce((a,k)=>a+m[k].notes.length,0);
  const last=get('meta').last;
  let h=head('AyatNote','Tiap ayat yang kamu pahami menumbuhkan sehelai daun.');
  h+='<button data-cover class="muted" style="text-decoration:underline;margin-top:4px;min-height:32px">Lihat sampul</button>';
  h+=`<p class="row" style="margin-top:14px"><a class="btn" style="text-decoration:none" href="#s-${last||1}">${last?'Lanjutkan '+esc(META[last-1][0]):'Mulai dari Al-Fatihah'}</a><a class="btn ghost" style="text-decoration:none" href="#quran">Pilih surah</a></p>`;
  h+=`<h2>Perjalanan Tamanmu</h2><p class="muted">Berjalanlah surah demi surah. Tiap catatanmu menumbuhkan tanaman di sepanjang jalan.</p>`;
  if(ids.length)h+=`<p class="stats">${total} ayat dipahami</p>`;
  h+=journey(m);
  h+=`<h2>Cadangan catatan</h2><p class="muted">Simpan salinan catatanmu sesekali, atau pindahkan ke perangkat lain.</p><p class="row" style="margin-top:10px"><button class="btn ghost" id="backup">Cadangkan</button><label class="btn ghost" for="restore" style="cursor:pointer">Pulihkan</label><input type="file" id="restore" accept=".json,application/json" hidden></p><div id="akun"></div>`;
  const keepTop=$('#jalur')?.scrollTop;
  view.innerHTML=h;
  placeJourney(keepTop);
  window.akunUI?.();$('#backup').onclick=backup;$('#restore').onchange=e=>restore(e.target.files[0]);
}
async function backup(){
  if(!Object.keys(store.docs).length)return toast('Belum ada catatan untuk dicadangkan.');
  const filename=`cadangan-ayatnote-${iso(new Date())}.json`,data=new Blob([JSON.stringify({app:'taman-ayat',docs:store.docs})],{type:'application/json'});
  try{
    if(window.claude){const d=await window.claude.use('downloads');if(!d)throw 0;await d.save({filename,data})}
    else saveFile(filename,data);
  }catch(e){toast('Cadangan belum tersimpan.')}
}
function saveFile(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
async function restore(file){
  if(!file)return;
  try{
    const x=JSON.parse(await file.text());if(x.app!=='taman-ayat'||!x.docs)throw 0;
    let n=0;for(const [id,d] of Object.entries(x.docs)){
      if(!/^(v\d+_\d+|s\d+|l\d+|meta)$/.test(id)||!d||typeof d!=='object')continue;
      if(id[0]==='l'&&!(typeof d.text==='string'&&/^\d{4}-\d\d-\d\d$/.test(d.open)&&/^\d{4}-\d\d-\d\d$/.test(d.made)))continue;
      if(d.hl)d.hl=Object.fromEntries(Object.entries(d.hl).filter(([k,c])=>/^[a-z]+\d+$/.test(k)&&/^[yrgb]$/.test(c)));
      if(d.tags&&!Array.isArray(d.tags))delete d.tags;
      if(['note','rangkuman','refleksi','sumber'].some(k=>d[k]!=null&&typeof d[k]!=='string'))continue;
      save(id,d);n++}
    render();toast(n?'Catatan berhasil dipulihkan.':'Tidak ada catatan di file itu.');
  }catch(e){toast('File itu bukan cadangan AyatNote.')}
}

function list(){
  const m=stats();
  view.innerHTML=head('Pilih surah')+`<input type="search" id="q" placeholder="Cari nama atau nomor surah" style="margin:14px 0" aria-label="Cari surah"><div class="list" id="ls"></div>`;
  const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
  const draw=()=>{const q=norm($('#q').value);$('#ls').innerHTML=META.map((s,i)=>({s,i})).filter(({s,i})=>!q||norm(s[0]).includes(q)||String(i+1)===q).map(({s,i})=>`<a href="#s-${i+1}"><span class="num">${i+1}</span><span class="name"><b>${esc(s[0])}</b><span class="muted">${esc(s[1])}, ${s[3]} ayat${m[i+1]?' · ada jurnal':''}</span></span><span class="ar" lang="ar">${esc(s[2])}</span></a>`).join('')||'<p class="muted">Surah tidak ditemukan. Coba ejaan lain atau nomornya.</p>'};
  $('#q').oninput=draw;draw();
}

const words=(text,key,hl)=>text.split(' ').map((w,i)=>`<span class="w ${hl[key+i]?'h-'+hl[key+i]:''}" data-k="${key+i}">${esc(w)}</span>`).join(' ');
function mine(text,pre,hl){let i=0;return String(text).split(/(\s+)/).map(w=>{if(!w||/^\s+$/.test(w))return esc(w);const k=pre+i++;return `<span class="w ${hl[k]?'h-'+hl[k]:''}" data-k="${k}">${esc(w)}</span>`}).join('')}
// jaga stabilo tetap di kata yang sama saat tulisan diubah
function remap(a,b,hl,pre){const A=(a||'').split(/\s+/).filter(Boolean),B=(b||'').split(/\s+/).filter(Boolean);let p=0,s=0;
  while(p<A.length&&p<B.length&&A[p]===B[p])p++;while(s<A.length-p&&s<B.length-p&&A[A.length-1-s]===B[B.length-1-s])s++;
  const out={};for(const [k,c] of Object.entries(hl||{})){const m=k.match(/^([a-z]+)(\d+)$/);if(!m||m[1]!==pre){out[k]=c;continue}const i=+m[2];if(i<p)out[k]=c;else if(i>=A.length-s)out[pre+(i+B.length-A.length)]=c}return out}
let editF=null;
function field(id,k,pre,label){const d=get('s'+cur),text=d[k]||'',hl=d.hl||{},marked=Object.keys(hl).some(x=>x.startsWith(pre));
  if(text.trim()&&(pen||(marked&&editF!==id)))return `<label class="f">${label}</label><div class="hlbox" data-hl="s${cur}">${mine(text,pre,hl)}</div>${pen?'':`<button class="chip" data-edit="${id}" style="margin-top:6px">Ubah tulisan</button>`}`;
  return `<label class="f" for="${id}">${label}</label><textarea id="${id}" data-s="${k}" data-pre="${pre}">${esc(text)}</textarea>`}
function verseHTML(n,a){
  const d=get(`v${cur}_${a}`),hl=d.hl||{},open=openV===a&&!pen,tags=d.tags||[];
  let h=`<div class="row" style="justify-content:space-between"><span class="num">${a}</span><span class="tag">${tags.map(esc).join(' · ')}</span></div><p class="arab" lang="ar" data-hl="v${cur}_${a}">${words(n[0],'a',hl)}</p><p class="tr" data-hl="v${cur}_${a}">${words(n[1],'t',hl)}</p>`;
  if(open){
    const all=[...new Set([...THEMES,...Object.values(store.docs).flatMap(x=>x.tags||[])])];
    h+=`<label class="f" for="n${a}">Yang aku pahami dari ayat ini</label><textarea id="n${a}" data-note="${a}">${esc(d.note)}</textarea><label class="f">Temanya tentang</label><div class="row">${all.map(t=>`<button class="chip ${tags.includes(t)?'on':''}" data-tag="${esc(t)}" aria-pressed="${tags.includes(t)}">${esc(t)}</button>`).join('')}</div><div class="row" style="margin-top:8px"><input type="text" id="nt${a}" maxlength="24" placeholder="Tema lain" style="flex:1;min-width:0;width:auto"><button class="btn ghost" data-act="addtag">Tambah</button></div><p style="margin-top:12px"><button class="btn" data-act="close">Selesai</button></p>`;
  }else h+=(d.note?.trim()?`<p class="note" data-hl="v${cur}_${a}">${mine(d.note,'n',hl)}</p>`:'')+`<p style="margin-top:12px"><button class="btn ghost" data-act="open">${d.note?.trim()?'Ubah catatan':'Tulis pemahamanku'}</button></p>`;
  return h;
}
function redrawVerse(a){const el=$(`[data-a="${a}"]`);if(el)el.innerHTML=verseHTML(cache[cur][a-1],a)}
async function surah(id){
  cur=id;const s=META[id-1];
  if(!cache[id]){
    view.innerHTML=head(esc(s[0]),'Memuat ayat…');status();
    try{const r=await fetch('quran.json');if(!r.ok)throw 0;(await r.json()).forEach((x,i)=>cache[i+1]=x)}
    catch(e){view.innerHTML=head(esc(s[0]))+'<p>Ayat belum berhasil dimuat. Cek koneksimu.</p><p><button class="btn" id="retry">Coba lagi</button></p>';$('#retry').onclick=()=>render();return}
    if(location.hash!=='#s-'+id)return;
  }
  const v=cache[id],pages=Math.ceil(v.length/PER),from=page*PER,d=get('s'+id);
  const pager=pages>1?`<div class="row" style="margin:12px 0"><select id="pg" aria-label="Bagian ayat" style="background:var(--sheet);border:1px solid var(--line);border-radius:999px;padding:10px 14px">${Array.from({length:pages},(_,i)=>`<option value="${i}" ${i===page?'selected':''}>Ayat ${i*PER+1}–${Math.min(v.length,(i+1)*PER)}</option>`).join('')}</select></div>`:'';
  const notes=Object.keys(store.docs).map(k=>k.match(new RegExp(`^v${id}_(\\d+)$`))).filter(Boolean).map(m=>+m[1]).filter(a=>get(`v${id}_${a}`).note?.trim()).sort((a,b)=>a-b);
  view.innerHTML=head(esc(s[0]),`${esc(s[1])}, ${s[3]} ayat. Terjemahan Kementerian Agama RI.`)+pager+
  (id!==1&&id!==9&&!page?'<p class="arab" lang="ar" style="text-align:center">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</p>':'')+
  `<div style="margin-top:12px">${v.slice(from,from+PER).map((n,i)=>`<article class="verse" data-a="${from+i+1}">${verseHTML(n,from+i+1)}</article>`).join('')}</div>`+
  (page<pages-1?'<p><button class="btn" data-act="next">Ayat berikutnya</button></p>':'')+
  `<section class="journal"><h2>Rangkuman dan refleksi</h2>
  <details><summary>Lihat lagi catatanku per ayat (${notes.length})</summary>${notes.map(a=>`<p class="note"><b>Ayat ${a}.</b> ${mine(get(`v${id}_${a}`).note,'n',get(`v${id}_${a}`).hl||{})}</p>`).join('')||'<p class="muted">Belum ada catatan di surah ini.</p>'}</details>
  <label class="f" for="src">Tafsir yang kubaca</label><input type="text" id="src" data-s="sumber" value="${esc(d.sumber)}" placeholder="Misalnya nama kitab atau kajian">
  ${field('rk','rangkuman','rk','Kalau semua ayatnya kusimpulkan…')}
  ${field('rf','refleksi','rf','Refleksiku: apa yang mau aku ubah atau jaga?')}
  <p class="row" style="margin-top:14px"><button class="btn" data-act="card">Jadikan kartu</button><button class="btn ghost" data-act="toletter">Simpan sebagai surat</button></p></section>`;
  const sel=$('#pg');if(sel)sel.onchange=()=>{page=+sel.value;openV=null;render();scrollTo(0,0)};
  if(jump){$(`[data-a="${jump}"]`)?.scrollIntoView();jump=null}
  drawPen();status();
}
function drawPen(){
  const el=$('#pen');el.hidden=!location.hash.startsWith('#s-');
  document.body.classList.toggle('pen-on',!!pen&&!el.hidden);
  el.innerHTML=!pen?'<button data-pen="y">✎ Stabilo</button>':[['y','kuning'],['r','merah muda'],['g','hijau'],['b','biru']].map(([c,n])=>`<button class="dot h-${c} ${pen===c?'on':''}" data-pen="${c}" aria-label="Stabilo ${n}"></button>`).join('')+`<button class="tool ${pen==='x'?'on':''}" data-pen="x">Hapus</button><button data-pen="">Selesai</button>`;
}

function map(){
  const items=[];
  for(const [id,d] of Object.entries(store.docs)){const m=id.match(/^v(\d+)_(\d+)$/);if(m&&d.tags?.length)items.push({s:+m[1],a:+m[2],tags:d.tags,note:d.note||''})}
  items.sort((x,y)=>x.s-y.s||x.a-y.a);
  let h=head('Peta tema','Ayat dengan tema yang sama saling terhubung. Ketuk sebuah tema.');
  if(!items.length){view.innerHTML=h+'<p style="margin-top:20px">Petamu masih kosong. Buka sebuah ayat, ketuk "Tulis pemahamanku", lalu pilih temanya.</p><p style="margin-top:14px"><a class="btn" style="text-decoration:none" href="#quran">Pilih surah</a></p>';return}
  const themes=[...new Set(items.flatMap(i=>i.tags))];if(!themes.includes(filter))filter=null;
  const C=180,pos={};themes.forEach((t,i)=>{const g=i/themes.length*6.283-1.571,r=themes.length===1?0:122;pos[t]=[C+Math.cos(g)*r,C+Math.sin(g)*r]});
  let lines='',dots='';
  items.forEach((it,i)=>{let x=it.tags.reduce((s,t)=>s+pos[t][0],0)/it.tags.length,y=it.tags.reduce((s,t)=>s+pos[t][1],0)/it.tags.length;
    x=C+(x-C)*.72+Math.cos(i*2.4)*(14+i%4*6);y=C+(y-C)*.72+Math.sin(i*2.4)*(14+i%4*6);
    const on=!filter||it.tags.includes(filter);
    it.tags.forEach(t=>lines+=`<line x1="${x}" y1="${y}" x2="${pos[t][0]}" y2="${pos[t][1]}" stroke="#a4603f" opacity="${filter?(t===filter?.7:.08):.28}"/>`);
    dots+=`<circle cx="${x}" cy="${y}" r="5" fill="#382c22" opacity="${on?1:.2}"/>`});
  const nodes=themes.map(t=>{const n=items.filter(i=>i.tags.includes(t)).length,[x,y]=pos[t];return `<g data-theme-node="${esc(t)}" style="cursor:pointer" tabindex="0" role="button"><circle cx="${x}" cy="${y}" r="${Math.min(30,18+n*2)}" fill="${filter===t?'#c3d79c':'#e9dfc8'}" stroke="#5f6f46"/><text x="${x}" y="${y+4}" text-anchor="middle">${esc(t.slice(0,10))}</text></g>`}).join('');
  h+=`<svg class="map" viewBox="0 0 360 360">${lines}${dots}${nodes}</svg><h2>${filter?'Tema '+esc(filter):'Semua ayat bertema'}</h2>`+
  items.filter(i=>!filter||i.tags.includes(filter)).map(i=>`<div class="letter"><button data-goto="${i.s}:${i.a}" style="text-align:left"><b>${esc(META[i.s-1][0])} ayat ${i.a}</b></button> <span class="tag">${i.tags.map(esc).join(' · ')}</span>${i.note?`<p class="note">${esc(i.note)}</p>`:''}</div>`).join('');
  view.innerHTML=h;
}

const iso=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const long=s=>new Date(s+'T00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'});
let draft='',confirmDel=null;
function letters(){
  const today=iso(new Date()),after=n=>iso(new Date(Date.now()+n*864e5));
  const ls=Object.entries(store.docs).filter(([k])=>k[0]==='l').sort((a,b)=>a[1].open.localeCompare(b[1].open));
  view.innerHTML=head('Surat untuk diri','Tulis hari ini, baca lagi nanti. Suratnya tersegel sampai tanggal yang kamu pilih.')+
  `<label class="f" for="lt">Untuk aku di masa depan</label><textarea id="lt" style="min-height:162px">${esc(draft)}</textarea>
  <label class="f" for="ld">Boleh dibuka tanggal</label><input type="date" id="ld" min="${after(1)}" value="${after(30)}">
  <div class="row" style="margin-top:8px"><button class="chip" data-date="${after(7)}">Seminggu lagi</button><button class="chip" data-date="${after(30)}">Sebulan lagi</button><button class="chip" data-date="${after(365)}">Setahun lagi</button></div>
  <p style="margin-top:14px"><button class="btn" data-act="seal">Segel surat</button></p><h2>Suratmu</h2>`+
  (ls.map(([k,l])=>`<div class="letter">${l.open<=today?`<b>Ditulis ${long(l.made)}</b><p class="note">${esc(l.text)}</p>`:`<b>✉ Tersegel</b><p class="muted">Terbuka ${long(l.open)}</p>`}<button class="muted" data-del="${k}" style="margin-top:8px;text-decoration:underline">${confirmDel===k?'Ketuk lagi untuk menghapus':'Hapus'}</button></div>`).join('')||'<p class="muted">Belum ada surat.</p>');
  $('#lt').oninput=e=>draft=e.target.value;status();
}

/* ---------- kartu refleksi ---------- */
const STYLES={Kertas:['#f5eee0','#382c22','#a4603f'],Daun:['#5f6f46','#fbf6e9','#e8d9a8'],Senja:['#8f4f38','#fdf3e4','#f6d37a']};
function wrap(x,text,max){const out=[];for(const p of text.split('\n')){let l='';for(let w of p.split(' ')){while(x.measureText(w).width>max){let i=w.length;while(i>1&&x.measureText(w.slice(0,i)).width>max)i--;if(l){out.push(l);l=''}out.push(w.slice(0,i));w=w.slice(i)}const t=l?l+' '+w:w;if(x.measureText(t).width>max){out.push(l);l=w}else l=t}out.push(l)}return out}
function paint(cv,style,text){
  const x=cv.getContext('2d'),[bg,fg,ac]=STYLES[style],W=1080,H=1350;
  x.fillStyle=bg;x.fillRect(0,0,W,H);x.strokeStyle=ac;x.lineWidth=3;x.strokeRect(56,56,W-112,H-112);
  x.save();x.translate(W/2,170);for(let i=0;i<2;i++){x.strokeRect(-28,-28,56,56);x.rotate(Math.PI/4)}x.restore();
  x.textAlign='center';x.textBaseline='middle';x.fillStyle=ac;x.font="500 30px Karla, sans-serif";x.fillText('Refleksiku',W/2,265);
  let size=58,lines;do{x.font=`italic ${size}px Newsreader, Georgia, serif`;lines=wrap(x,text,840);size-=2}while(lines.length*size*1.5>760&&size>18);
  const lh=(size+2)*1.45,max=Math.floor(800/lh);if(lines.length>max){lines=lines.slice(0,max);lines[max-1]+='…'}
  x.fillStyle=fg;lines.forEach((l,i)=>x.fillText(l,W/2,710-(lines.length-1)*lh/2+i*lh));
  x.fillStyle=ac;x.font="500 44px Newsreader, Georgia, serif";x.fillText('QS. '+META[cur-1][0],W/2,1185);
  x.font="400 28px Karla, sans-serif";x.fillText(long(iso(new Date())),W/2,1236);
}
async function card(){
  const text=(get('s'+cur).refleksi||'').trim();if(!text)return toast('Tulis refleksimu dulu, ya.');
  try{await Promise.all([document.fonts.load('italic 40px Newsreader'),document.fonts.load('40px Karla')])}catch(e){}
  const sh=$('#sheet');sh.hidden=false;
  sh.innerHTML=`<div class="in"><canvas width="1080" height="1350" aria-label="Pratinjau kartu refleksi"></canvas><div class="row">${Object.keys(STYLES).map((k,i)=>`<button class="chip ${i?'':'on'}" data-style="${k}">${k}</button>`).join('')}</div><p class="row" style="margin-top:12px"><button class="btn" id="dl" hidden>Simpan gambar</button><button class="btn ghost" id="x">Tutup</button></p><p class="muted" id="hint">Kamu juga bisa screenshot kartu ini.</p></div>`;
  const cv=$('canvas',sh);let st='Kertas';paint(cv,st,text);
  sh.onclick=e=>{const b=e.target.closest('[data-style]');if(b){st=b.dataset.style;paint(cv,st,text);sh.querySelectorAll('[data-style]').forEach(c=>c.classList.toggle('on',c===b))}if(e.target.id==='x')sh.hidden=true};
  const dl=window.claude?await window.claude.use('downloads'):{save:async({filename,data})=>saveFile(filename,data)};
  if(dl){const b=$('#dl',sh);b.hidden=false;b.onclick=()=>cv.toBlob(async blob=>{try{await dl.save({filename:`refleksi ${META[cur-1][0].replace(/[^A-Za-z ]/g,' ')}.png`,data:blob})}catch(e){toast('Gambar belum tersimpan. Kamu bisa screenshot kartunya.')}})}
}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),2600)}

/* ---------- stabilo geser ---------- */
let drag=null;
const paintW=(el,c)=>el.className='w '+(c?'h-'+c:'');
document.addEventListener('pointerdown',e=>{
  const w=e.target.closest?.('[data-hl] .w');if(!pen||!w||!e.isPrimary)return;
  const box=w.closest('[data-hl]'),els=[...box.querySelectorAll('.w')],id=box.dataset.hl;
  drag={id,els,from:els.indexOf(w),to:els.indexOf(w),old:{...get(id).hl},moved:false};preview();
});
function preview(){const {els,from,to,old,moved}=drag,lo=Math.min(from,to),hi=Math.max(from,to);
  const erase=pen==='x'||(!moved&&old[els[from].dataset.k]===pen);
  els.forEach((el,i)=>paintW(el,i>=lo&&i<=hi?(erase?null:pen):old[el.dataset.k]))}
document.addEventListener('pointermove',e=>{if(!drag)return;const w=document.elementFromPoint(e.clientX,e.clientY)?.closest('.w'),i=drag.els.indexOf(w);
  if(i<0||i===drag.to)return;drag.to=i;drag.moved=true;preview()});
document.addEventListener('pointerup',()=>{if(!drag)return;const {id,els,old}=drag,hl={...old};
  els.forEach(el=>{const c=el.className.match(/h-(\w)/)?.[1];if(c)hl[el.dataset.k]=c;else delete hl[el.dataset.k]});drag=null;patch(id,{hl})});
document.addEventListener('pointercancel',()=>{if(!drag)return;drag.els.forEach(el=>paintW(el,drag.old[el.dataset.k]));drag=null});

/* ---------- aksi ---------- */
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.note){const k=`v${cur}_${t.dataset.note}`,d=get(k);patch(k,{note:t.value,hl:remap(d.note,t.value,d.hl,'n')})}
  if(t.dataset.s){const d=get('s'+cur),pre=t.dataset.pre;patch('s'+cur,{[t.dataset.s]:t.value,...(pre&&{hl:remap(d[t.dataset.s],t.value,d.hl,pre)})});if(pre)editF=t.id}
  if((t.dataset.note||t.dataset.s)&&get('meta').last!==cur)patch('meta',{last:cur});
});
document.addEventListener('click',e=>{
  const t=e.target,q=s=>t.closest(s);let el;
  if(el=q('[data-pen]')){const was=!!pen;pen=el.dataset.pen||null;editF=null;if(was!==!!pen){openV=null;render(true);if(pen)toast('Geser ke samping di atas kata untuk menandai.')}else drawPen();return}
  if(el=q('[data-edit]')){editF=el.dataset.edit;render(true);return}
  const art=q('.verse'),a=art&&+art.dataset.a,key=`v${cur}_${a}`;
  if(el=q('[data-tag]')){const s=new Set(get(key).tags),v=el.dataset.tag;s.has(v)?s.delete(v):s.add(v);patch(key,{tags:[...s]});redrawVerse(a);return}
  if(el=q('[data-theme-node]')){filter=filter===el.dataset.themeNode?null:el.dataset.themeNode;map();status();return}
  if(el=q('[data-goto]')){const [s,n]=el.dataset.goto.split(':').map(Number);cur=s;page=Math.floor((n-1)/PER);jump=n;openV=null;history.replaceState(null,'','#s-'+s);render(true);return}
  if(el=q('[data-date]')){$('#ld').value=el.dataset.date;return}
  if(el=q('[data-del]')){const k=el.dataset.del;if(confirmDel===k){confirmDel=null;save(k,null)}else confirmDel=k;letters();return}
  if(el=q('[data-node]')){e.preventDefault();openNode(+el.dataset.node);return}
  const act=q('[data-act]')?.dataset.act;if(!act)return;
  if(act==='open'){const p=openV;openV=a;if(p)redrawVerse(p);redrawVerse(a);$('#n'+a).focus({preventScroll:true})}
  if(act==='close'){openV=null;redrawVerse(a)}
  if(act==='addtag'){const v=$('#nt'+a).value.trim();if(v){patch(key,{tags:[...new Set([...(get(key).tags||[]),v])]});redrawVerse(a)}}
  if(act==='next'){page++;openV=null;render();scrollTo(0,0)}
  if(act==='card')card();
  if(act==='toletter'){const r=(get('s'+cur).refleksi||'').trim();if(!r)return toast('Tulis refleksimu dulu, ya.');draft=`Refleksiku setelah membaca ${META[cur-1][0]}:\n\n${r}`;go('#surat')}
  if(act==='seal'){const text=$('#lt').value.trim(),open=$('#ld').value,today=iso(new Date());
    if(!text)return toast('Suratnya masih kosong.');if(!open||open<=today)return toast('Pilih tanggal setelah hari ini.');
    draft='';save('l'+Date.now(),{text,open,made:today});letters();toast('Surat tersegel.')}
});
document.addEventListener('keydown',e=>{const n=e.target.closest?.('[data-theme-node]');if(n&&(e.key==='Enter'||e.key===' ')){e.preventDefault();n.dispatchEvent(new MouseEvent('click',{bubbles:true}))}});

const NAV=[['taman','Taman','M12 21v-9M12 13C7 13 5 10 5 6c5 0 7 3 7 7zM12 11c0-4 2-7 7-7 0 5-3 7-7 7zM7 21h10'],['quran','Qur\'an','M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zv14'],['peta','Peta','M6 7a2.5 2.5 0 1 0 .1 0M18 5a2.5 2.5 0 1 0 .1 0M14 17a2.5 2.5 0 1 0 .1 0M8.4 9.3l5 7.8M17.3 7.5l-2.6 9.6M8.5 9l7-1.3'],['surat','Surat','M3 6h18v13H3zM3 7l9 7 9-7']];
function render(keep){
  const h=location.hash.slice(1)||'taman',y=scrollY,m=h.match(/^s-(\d+)$/),tab=m?'quran':h;
  $('#nav').innerHTML=NAV.map(([k,n,p])=>`<a href="#${k}" ${k===tab?'aria-current="page"':''}><svg viewBox="0 0 24 24"><path d="${p}"/></svg>${n}</a>`).join('');
  if(!keep)$('#sheet').hidden=true;
  let done;
  if(m&&META[m[1]-1])done=surah(+m[1]);else if(h==='quran')list();else if(h==='peta')map();else if(h==='surat')letters();else garden();
  drawPen();status();
  if(keep&&!jump)Promise.resolve(done).then(()=>scrollTo(0,y));
}
addEventListener('hashchange',()=>{const m=location.hash.match(/^#s-(\d+)$/);if(m&&+m[1]!==cur){page=0;openV=null;pen=null;editF=null}confirmDel=null;render();scrollTo(0,0)});
const cover=$('#cover');
$('.bg',cover).textContent=Array(40).fill('ٱقْرَأْ · نُور · هُدًى · رَحْمَة · صَبْر · شُكْر · سَكِينَة ·').join(' ');
const behind=on=>['#view','#nav','#pen'].forEach(s=>$(s).inert=on);
$('#openbook').onclick=()=>{cover.classList.add('open');behind(false);setTimeout(()=>cover.hidden=true,950)};
function showCover(){cover.hidden=false;behind(true);requestAnimationFrame(()=>cover.classList.remove('open'))}
if(location.hash&&location.hash!=='#taman'){cover.hidden=true;cover.classList.add('open')}else behind(true);
document.addEventListener('click',e=>{if(e.target.closest('[data-cover]'))showCover()});
render();connect();
