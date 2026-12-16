// Bolum haritasi: oyuncu eski bolumlere kadar yukari kaydirabilmeli (0.12.5 duzeltmesi: eskiden yalniz son 12 bolum cizilirdi)
const puppeteer = require('puppeteer-core');
const html = process.env.OYUN_HTML || process.argv[2] || 'D:/Prismio/Prismio.html';
const bekle = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const chk = (k, v) => { if (!v) bad++; console.log((v ? 'OK   ' : 'HATA ') + k); };
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  async function harita(enYuksek) {
    const seed = { _v: 2, level: enYuksek, enYuksek, nasilGordu: 1, kosulSurum: 1, ogreticiBitti: 1, coins: 100, lives: 5, toplamCozulen: enYuksek - 1, ayar: { dil: '', animasyon: true, parcacik: false, otoGec: false } };
    const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    p.hata = []; p.on('pageerror', e => p.hata.push(e.message));
    await p.evaluateOnNewDocument(s => { localStorage.setItem('prismio_v2', s); window.PrismioNative = { uygulamaSurumu: () => '0', geriBildirimGonder() {}, playDegerlendir() {} }; }, JSON.stringify(seed));
    await p.goto('file:///' + html, { waitUntil: 'load' }); await bekle(1000);
    await p.evaluate(() => window.pr_git('harita')); await bekle(700);
    const o = await p.evaluate(() => {
      const kk = document.querySelector('#ek-harita .harita-kaydir'), yol = document.getElementById('yol');
      const no = [...yol.querySelectorAll('.hd-no')].map(x => +x.textContent);
      const merkez = kk.scrollTop; kk.scrollTop = 0;
      const ilk = [...yol.querySelectorAll('.hd-no')].filter(x => { const t = x.getBoundingClientRect().top; return t > 0; }).map(x => +x.textContent)[0];
      kk.scrollTop = 1e7; const alt = Math.round(kk.scrollTop);
      return { ilk: no[0], son: no[no.length - 1], adet: no.length, ustteIlk: ilk, merkez: Math.round(merkez), alt, oyunDugumuMerkezde: null };
    });
    o.hata = p.hata; await ctx.close(); return o;
  }
  for (const eh of [1, 12, 73, 300]) {
    const o = await harita(eh);
    chk('enYuksek ' + eh + ': harita 1. bolumden basliyor (ilk dugum ' + o.ilk + ')', o.ilk === 1);
    chk('enYuksek ' + eh + ': en uste kaydirinca 1. bolum gorunuyor (' + o.ustteIlk + ')', o.ustteIlk === 1);
    chk('enYuksek ' + eh + ': ileriye de cizili (son ' + o.son + ')', o.son >= eh + 10);
    chk('enYuksek ' + eh + ': tum dugumler cizili (' + o.adet + ')', o.adet === o.son);
    chk('enYuksek ' + eh + ': sayfa hatasi yok', o.hata.length === 0);
    if (eh >= 73) chk('enYuksek ' + eh + ': acilista mevcut bolume kaydirilmis (scrollTop ' + o.merkez + ')', o.merkez > 300);
  }
  await b.close(); console.log(bad ? '\nHATA: ' + bad : '\nHepsi gecti'); process.exit(bad ? 1 : 0);
})();
