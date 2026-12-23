if (store.login && USERS.some(u=>u.id===store.user)) applyRole(); else showLogin();
tick();
/* แถบเมนูย่อ/ขยายอัตโนมัติแทนปุ่มย่อของ head.js */addEventListener('load',()=>setTimeout(()=>document.documentElement.classList.remove('hv-mini'),0));
