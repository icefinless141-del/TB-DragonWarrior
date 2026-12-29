// ===== ธีมเกมมือถือ ใช้ร่วมกันทุกหน้า (ลบแท็ก script นี้เพื่อกลับหน้าตาเดิม) =====
(() => {
  if (document.getElementById('gameTheme')) return;
  const font = document.head.appendChild(document.createElement('link'));
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Mitr:wght@500;600&display=swap';
  const css = document.head.appendChild(document.createElement('style'));
  css.id = 'gameTheme';
  css.textContent = `
:root{--ki:#ff8a00;--gold:#ffd54a;--aura:#38bdf8}
body{
  background-color:#070b1f!important;
  background-image:
    radial-gradient(1.5px 1.5px at 20% 30%,#fff 50%,transparent 51%),
    radial-gradient(1px 1px at 70% 60%,#bae6fd 50%,transparent 51%),
    radial-gradient(1.5px 1.5px at 45% 85%,#fde68a 50%,transparent 51%),
    radial-gradient(ellipse at 50% -10%,rgba(56,189,248,.28),transparent 60%),
    radial-gradient(ellipse at 10% 110%,rgba(255,138,0,.24),transparent 55%),
    radial-gradient(ellipse at 95% 90%,rgba(168,85,247,.2),transparent 50%)!important;
  background-size:190px 190px,130px 130px,250px 250px,100% 100%,100% 100%,100% 100%!important;
  background-attachment:fixed!important;
  animation:gtStars 40s linear infinite,gtFade .35s ease-out}
@keyframes gtStars{to{background-position:190px 380px,-260px 260px,250px -500px,0 0,0 0,0 0}}
@keyframes gtFade{from{opacity:0}}
button:not(.tag-ready),a[class*="rounded"],a[style*="border-radius"]{
  font-family:'Mitr','Kanit',sans-serif!important;
  box-shadow:inset 0 2px 0 rgba(255,255,255,.35),inset 0 -4px 0 rgba(0,0,0,.28),0 4px 10px rgba(0,0,0,.4);
  text-shadow:0 1px 1px rgba(0,0,0,.35);
  transition:transform .08s,filter .15s,box-shadow .15s}
button:not(.tag-ready):not(:disabled):hover,a[class*="rounded"]:hover{filter:brightness(1.14) saturate(1.15)}
button:not(.tag-ready):not(:disabled):active,a[class*="rounded"]:active{
  transform:translateY(2px) scale(.96);box-shadow:inset 0 3px 6px rgba(0,0,0,.45)}
h1,h2,h3{font-family:'Mitr','Kanit',sans-serif!important;text-shadow:0 2px 0 rgba(0,0,0,.45),0 0 16px rgba(255,213,74,.45)}
.glass-panel,div[class*="rounded-2xl"],section[class*="rounded-2xl"],#rank,.card{
  box-shadow:inset 0 1px 0 rgba(255,255,255,.16),inset 0 0 24px rgba(56,189,248,.07),0 10px 26px rgba(0,0,0,.42)}
.ds-device{box-shadow:0 0 0 3px #24335f,0 0 0 5px var(--gold),0 0 46px rgba(56,189,248,.45)!important}
#fight{background:linear-gradient(#ffb02e,#f4511e)!important;animation:gtPulse 1.4s ease-in-out infinite}
@keyframes gtPulse{50%{filter:brightness(1.2) drop-shadow(0 0 14px var(--ki))}}
#rank{background:linear-gradient(160deg,#2a2150,#111a38)!important}
#battleBannerModal>div,#itemBagModal>div,#modeSelect>div{animation:gtPop .38s cubic-bezier(.2,1.5,.4,1)}
@keyframes gtPop{from{transform:scale(.6);opacity:0}}
#battleResultTitle{font-size:30px!important;text-shadow:0 3px 0 #7c2d12,0 0 22px var(--gold)}
input:focus,select:focus,textarea:focus{outline:2px solid var(--aura);outline-offset:1px}
*{scrollbar-width:thin;scrollbar-color:#4f68b8 transparent}
@media (prefers-reduced-motion:reduce){body,#fight,#modeSelect>div,#battleBannerModal>div,#itemBagModal>div{animation:none!important}}`;
})();
