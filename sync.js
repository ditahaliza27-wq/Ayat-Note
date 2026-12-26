// Masuk dengan Google dan simpan catatan di Firestore
(()=>{
  const cfg=window.FIREBASE_CONFIG;
  if(!cfg||!window.firebase)return;
  firebase.initializeApp(cfg);
  const auth=firebase.auth(),db=firebase.firestore();
  let user=null,ready=false,yakin=false;
  window.akunUI=()=>{
    const el=document.getElementById('akun');if(!el||!ready)return;
    el.innerHTML='<h2>Akun</h2><p class="muted"></p><p style="margin-top:10px"><button class="btn"></button></p>';
    const info=el.querySelector('p'),btn=el.querySelector('button');
    info.textContent=user?'Masuk sebagai '+user.email+'. Catatanmu tersimpan online.':'Masuk supaya catatanmu ikut saat ganti HP.';
    btn.textContent=user?(yakin?'Ketuk lagi untuk keluar':'Keluar'):'Masuk dengan Google';
    btn.onclick=user?keluar:masuk;
  };
  async function masuk(){
    try{await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())}
    catch(e){
      if(e.code==='auth/popup-closed-by-user'||e.code==='auth/cancelled-popup-request')return;
      akun.toast(e.code==='auth/unauthorized-domain'?'Domain ini belum diizinkan di Firebase.':e.code==='auth/popup-blocked'?'Jendela login diblokir. Buka lewat Chrome.':'Belum berhasil masuk. Coba lagi.');
    }
  }
  async function keluar(){
    if(akun.belumTersimpan())return akun.toast('Masih ada catatan yang belum terunggah. Sambungkan internet dulu.');
    if(!yakin){yakin=true;return akunUI()}
    yakin=false;akun.keluar();await auth.signOut();
  }
  auth.onAuthStateChanged(u=>{
    user=u;ready=true;
    if(u){
      const ref=db.collection('users').doc(u.uid).collection('docs');
      akun.masuk({onSnapshot:(next,err)=>ref.onSnapshot({includeMetadataChanges:true},next,e=>{akun.toast('Penyimpanan online ditolak. Cek Rules di Firebase.');err(e)}),doc:id=>ref.doc(id)},u.uid);
    }
    akunUI();
  });
})();
