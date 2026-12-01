// Isin cizimi (0.12.6): isik gibi gorunmeli. Beyaz isin siyah cizilmez, tek filtre grubu, LOW'da filtre/hale kapali.
const puppeteer = require('puppeteer-core');
const html = process.env.OYUN_HTML || process.argv[2] || 'D:/Prismio/Prismio.html';
const bekle = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const chk = (k, v) => { if (!v) bad++; console.log((v ? 'OK   ' : 'HATA ') + k); };
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  for (const th of ['fildisi', 'murekkep', 'vitray']) {
    const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    const hata = []; p.on('pageerror', e => hata.push(e.message));
    await p.evaluateOnNewDocument(() => { localStorage.setItem('prismio_v2', JSON.stringify({ _v: 2, level: 31, enYuksek: 400, nasilGordu: 1, ogreticiBitti: 1, coins: 500, lives: 5, toplamCozulen: 30 })); localStorage.setItem('prismio_dil', 'tr'); window.PrismioNative = { uygulamaSurumu: () => '0', geriBildirimGonder() {}, playDegerlendir() {} }; });
    await p.goto('file:///' + html, { waitUntil: 'load' }); await bekle(900);
    await p.evaluate(() => pr_level(31)); await bekle(800);
    await p.evaluate(t => { pr_setTheme(t); const s = pr_state(); s.mirrors = JSON.parse(JSON.stringify(s.solution)); pr_setTheme(t); }, th); await bekle(900);
    const o = await p.evaluate(() => {
      const g = document.querySelector('#svg .isinGrup');
      const hale = g ? g.querySelectorAll('.isinHale line').length : 0;
      const cizgiler = g ? [...g.querySelectorAll('line')] : [];
      const kara = cizgiler.filter(l => /^#(0|1|2|3)[0-9a-f]{5}$/i.test(l.getAttribute('stroke') || '') && l.getAttribute('stroke-width') < 5).length;
      const filtre = g ? getComputedStyle(g).filter : '';
      const svgFiltre = document.querySelectorAll('#svg filter').length;
      return { var: !!g, adet: cizgiler.length, hale, kara, filtre, svgFiltre };
    });
    chk(th + ': isin grubu var ve 3 katman (' + o.adet + ' cizgi)', o.var && o.adet >= 3 && o.adet % 3 === 0);
    chk(th + ': cekirdek koyu/siyah degil (kara cekirdek ' + o.kara + ')', o.kara === 0);
    chk(th + ': SVG icinde cizgi-basina <filter> yok', o.svgFiltre === 0);
    chk(th + ': tek grupta drop-shadow var (' + o.filtre.slice(0, 40) + ')', /drop-shadow/.test(o.filtre));
    await p.evaluate(() => document.documentElement.setAttribute('data-kalite', 'LOW')); await bekle(200);
    const low = await p.evaluate(() => { const g = document.querySelector('#svg .isinGrup'); return { f: getComputedStyle(g).filter, h: getComputedStyle(g.querySelector('.isinHale')).display }; });
    chk(th + ': LOW kalitede filtre kapali', low.f === 'none');
    chk(th + ': LOW kalitede hale gizli', low.h === 'none');
    chk(th + ': sayfa hatasi yok', hata.length === 0);
    await ctx.close();
  }
  await b.close(); console.log(bad ? '\nHATA: ' + bad : '\nHepsi gecti'); process.exit(bad ? 1 : 0);
})();
