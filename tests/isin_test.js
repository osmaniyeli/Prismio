// Isin: isik gibi (bant+govde+cekirdek, tek filtre grubu), oyun ekrani ve tahta temanin KENDI renkleri (aydinlik temalar aydinlik kalir),
// menu/harita eski haline doner, LOW kalitede filtre/bant kapali, prizma cikis animasyonu var.
const puppeteer = require('puppeteer-core');
const html = process.env.OYUN_HTML || process.argv[2] || 'D:/Prismio/Prismio.html';
const bekle = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const chk = (k, v) => { if (!v) bad++; console.log((v ? 'OK   ' : 'HATA ') + k); };
const TEMALAR = ['fildisi', 'pirinc', 'murekkep', 'vitray', 'kagit'];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  for (const th of TEMALAR) {
    const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    const hata = []; p.on('pageerror', e => hata.push(e.message));
    await p.evaluateOnNewDocument(() => { localStorage.setItem('prismio_v2', JSON.stringify({ _v: 2, level: 31, enYuksek: 400, nasilGordu: 1, kosulSurum: 1, ogreticiBitti: 1, coins: 500, lives: 5, toplamCozulen: 30 })); localStorage.setItem('prismio_dil', 'tr'); window.PrismioNative = { uygulamaSurumu: () => '0', geriBildirimGonder() {}, playDegerlendir() {} }; });
    await p.goto('file:///' + html, { waitUntil: 'load' }); await bekle(900);
    await p.evaluate(t => pr_setTheme(t), th);
    const menuZemin = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--zemin').trim());
    await p.evaluate(() => pr_level(31)); await bekle(800);
    await p.evaluate(t => { pr_setTheme(t); const s = pr_state(); s.mirrors = JSON.parse(JSON.stringify(s.solution)); pr_setTheme(t); }, th); await bekle(900);
    const o = await p.evaluate(() => {
      const lum = h => { const m = /^#([0-9a-f]{6})$/i.exec((h || '').trim()); if (!m) return -1; const n = parseInt(m[1], 16); return (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; };
      const cs = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
      const g = document.querySelector('#svg .isinGrup');
      const cizgiler = g ? [...g.querySelectorAll('line')] : [];
      const bant = g ? g.querySelectorAll('.isinHale rect').length : 0;
      const kara = cizgiler.filter(l => /^#(0|1|2|3)[0-9a-f]{5}$/i.test(l.getAttribute('stroke') || '') && +l.getAttribute('stroke-width') < 5).length;
      return { zemin: cs('--zemin'), zeminLum: lum(cs('--zemin')), hucre: cs('--tahta-cell'), hucreLum: lum(cs('--tahta-cell')),
        grup: !!g, bant, cizgi: cizgiler.length, kara, filtre: g ? getComputedStyle(g).filter : '', svgFiltre: document.querySelectorAll('#svg filter').length,
        prKirin: document.querySelectorAll('#svg .prKirin').length, prSim: document.querySelectorAll('#svg .prSim').length };
    });
    chk(th + ': oyun ekrani temanin kendi rengi, koyulastirilmaz (zemin ' + o.zemin + ' = menu ' + menuZemin + ')', o.zemin === menuZemin);
    const koyuTema = th === 'murekkep';   // yalniz tasarimi geregi koyu olan tema koyu kalir; digerleri aydinlik
    chk(th + ': tahta hucresi ' + (koyuTema ? 'koyu' : 'AYDINLIK') + ' (' + o.hucre + ')', koyuTema ? (o.hucreLum >= 0 && o.hucreLum < 0.35) : o.hucreLum >= 0.6);
    chk(th + ': isin grubu var, her parcada bant + 2 cizgi (' + o.bant + ' bant, ' + o.cizgi + ' cizgi)', o.grup && o.bant >= 1 && o.cizgi === o.bant * 2);
    chk(th + ': cekirdek siyah/koyu degil (' + o.kara + ')', o.kara === 0);
    chk(th + ': SVG icinde cizgi-basina <filter> yok', o.svgFiltre === 0);
    chk(th + ': tek grupta drop-shadow var', /drop-shadow/.test(o.filtre));
    chk(th + ': prizmadan cikan isinlarda animasyonlu isima var (' + o.prKirin + '/' + o.prSim + ')', o.prKirin >= 1 && o.prSim >= 1);
    await p.evaluate(() => document.documentElement.setAttribute('data-kalite', 'LOW')); await bekle(200);
    const low = await p.evaluate(() => { const g = document.querySelector('#svg .isinGrup'); return { f: getComputedStyle(g).filter, h: getComputedStyle(g.querySelector('.isinHale')).display }; });
    chk(th + ': LOW kalitede filtre kapali', low.f === 'none');
    chk(th + ': LOW kalitede bant gizli', low.h === 'none');
    await p.evaluate(() => { document.documentElement.removeAttribute('data-kalite'); window.pr_git('menu'); }); await bekle(500);
    const menu = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--zemin').trim());
    chk(th + ': menuye donunce tema paleti geri geldi (' + menuZemin + ' = ' + menu + ')', menu === menuZemin);
    chk(th + ': sayfa hatasi yok', hata.length === 0);
    await ctx.close();
  }
  await b.close(); console.log(bad ? '\nHATA: ' + bad : '\nHepsi gecti'); process.exit(bad ? 1 : 0);
})();
