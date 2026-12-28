const extList = () => [['head.js', window.HEAD_EXT], ['qc.js', window.QC_EXT], ['admin', window.ADM_EXT]].filter(x=>x[1]);
const extViews = () => extList().flatMap(([,x])=>x.views || []);
const canView = v => { const vv = v==='docs' ? 'dash' : v; return myRole().views.includes(vv) || extViews().some(x=>x.id===vv && x.roles.includes(myRole().id)); };
function initExt(){
  for (const x of extViews()){
    const a = document.createElement('a'); a.dataset.go = x.id;
    a.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${x.icon||'<circle cx="12" cy="12" r="8"/>'}</svg><span>${esc(x.label)}</span>`;
    a.onclick = ()=>setView(x.id); document.querySelector('.nav').appendChild(a);
    const pg = document.createElement('div'); pg.className = 'page hide'; pg.id = 'v-'+x.id; document.querySelector('.main').appendChild(pg);
  }
  for (const [nm, x] of extList()){ try { x.init && x.init(); } catch(e){ console.error(nm+' init', e); } }
}
/* พนักงาน · หัวหน้างาน: sh = กะที่กำลังทำอยู่ตอนนี้ (กะประจำ · กะที่ควบ · กะ 4-5) คิดจากเวลาทุกครั้ง · กะประจำอยู่ใน USERS */
const me = () => { const u = USERS.find(x=>x.id===store.user) || USERS[0]; if (!['op','sh'].includes(u.r) || !u.sh || typeof actSh!=='function') return u; const s = actSh(u); return s===u.sh ? u : { ...u, sh:s }; };
const S = () => store.settings;
function getDoc(date){ if (!store.docs[date]) store.docs[date] = { date, rows:{} }; return store.docs[date]; }

