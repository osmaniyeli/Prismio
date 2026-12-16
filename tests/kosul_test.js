// Kullanim kosullari onayi (0.14): ilk acilis, kabul/ret, mevcut oyuncu, surum yukselmesi,
// Ayarlar satiri, yedek kodu ile cihaza ozel kalma, 13 dilde 360x640 sigma.
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const os = require('os');
const path = require('path');
const html = process.env.OYUN_HTML || process.argv[2] || 'D:/Prismio/Prismio.html';
const bekle = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const chk = (k, v) => { if (!v) bad++; console.log((v ? 'OK   ' : 'HATA ') + k); };
const DILLER = ['tr', 'en', 'es', 'pt', 'de', 'fr', 'ru', 'zhTW', 'zhCN', 'ja', 'ko', 'it', 'az'];
const SITE = 'https://prismio.aigents.website';
const MEVCUT = { _v: 2, level: 5, enYuksek: 5, toplamCozulen: 4, coins: 50, lives: 5, nasilGordu: 1, ogreticiBitti: 1 };

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });

  // seed: localStorage kaydi (nesne ya da null), opt: {dil, w, h, kopru, dosya}
  // Tohum yalnizca ilk yuklemede yazilir; yeniden yuklemede oyunun kendi kaydi kalir.
  async function yeni(seed, opt = {}) {
    const ctx = await b.createBrowserContext(); const p = await ctx.newPage(); p.ctx = ctx;
    await p.setViewport({ width: opt.w || 390, height: opt.h || 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    p.hata = []; p.on('pageerror', e => p.hata.push(e.message));
    await p.evaluateOnNewDocument((s, dil, kopru) => {
      if (!sessionStorage.getItem('_tohum')) {
        sessionStorage.setItem('_tohum', '1');
        if (s) localStorage.setItem('prismio_v2', s);
        localStorage.setItem('prismio_dil', dil);
      }
      if (kopru) window.PrismioNative = { uygulamaSurumu: () => '0', disariAc(a) { (window.__acilan = window.__acilan || []).push(a); }, cikis() { window.__cikti = true; } };
    }, seed ? JSON.stringify(seed) : '', opt.dil || 'tr', opt.kopru !== false);
    await p.goto('file:///' + (opt.dosya || html), { waitUntil: 'load' }); await bekle(opt.bekle || 900);
    return p;
  }
  const kayit = p => p.evaluate(() => JSON.parse(localStorage.getItem('prismio_v2') || 'null'));
  const acik = p => p.evaluate(() => { const e = document.getElementById('kosulKatman'); return !!e && e.classList.contains('acik'); });
  const sinemaVar = p => p.evaluate(() => !document.getElementById('sinema').hidden);
  const ekran = p => p.evaluate(() => document.querySelector('.ekran.acik').id);
  const tikla = (p, sel) => p.evaluate(s => document.querySelector(s).click(), sel);

  // 1) temiz kurulum: onay gorunur, oyun baslamaz
  let p = await yeni(null);
  chk('temiz durum: onay ekrani acik', await acik(p));
  chk('baslik/metin Turkce, 13 yas uyarisi var', await p.evaluate(() => /Kullanım koşulları/.test(document.getElementById('kosulBaslik').textContent) && /13/.test(document.querySelector('#kosulKatman .od-sheet-p').textContent)));
  chk('onay ekrani tum ekrani kapliyor (z-index sinemanin ustunde)', await p.evaluate(() => { const e = document.getElementById('kosulKatman'), r = e.getBoundingClientRect(); return r.width >= innerWidth && r.height >= innerHeight && +getComputedStyle(e).zIndex > 99999; }));
  await bekle(1500);
  chk('onay beklerken sinema/ogretici BASLAMADI', !(await sinemaVar(p)) && await p.evaluate(() => !document.documentElement.classList.contains('ogr') && document.querySelector('.ekran.acik').id !== 'ek-oyun'));
  chk('onay verilmeden kayda kosulSurum yazilmadi', await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('prismio_v2') || '{}'); return !s.kosulSurum; }));
  // baglantilar tarayicida acilir (Turkce sayfalar)
  await tikla(p, '[data-bag="kosul"]'); await tikla(p, '[data-bag="gizlilik"]');
  const ac1 = await p.evaluate(() => window.__acilan);
  chk('TR: kosul + gizlilik Turkce adreslerde acildi', ac1 && ac1[0] === SITE + '/kullanim-sartlari/' && ac1[1] === SITE + '/gizlilik/');
  chk('baglanti tiklamasi onayi vermedi', await acik(p));

  // 2) reddet: not gorunur, ekranda kalir, kayit yok, kopruyle cikar
  await tikla(p, '#kosulRet');
  chk('reddet: "oynayamazsin" notu gorunur', await p.evaluate(() => { const n = document.getElementById('kosulRetNot'); return !n.hidden && /kabul etmeden/.test(n.textContent); }));
  chk('reddet: onay ekrani hala acik, oyun baslamadi', (await acik(p)) && !(await sinemaVar(p)));
  chk('reddet: hemen cikmadi (not okunabilir)', await p.evaluate(() => !window.__cikti));
  await bekle(2800);
  chk('reddet: Android koprusuyle uygulama kapatildi', await p.evaluate(() => window.__cikti === true));
  chk('reddet: kayda onay yazilmadi', await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('prismio_v2') || '{}'); return !s.kosulSurum; }));
  await p.ctx.close();

  // 3) geri tusu onay ekraninda uygulamadan cikar; kopru yoksa (tarayici) ekranda kalir
  p = await yeni(null);
  await p.evaluate(() => window.__geriTus());
  chk('geri tusu: onay ekraninda uygulamadan cikar', await p.evaluate(() => window.__cikti === true) && await acik(p));
  await p.ctx.close();
  p = await yeni(null, { kopru: false });
  await tikla(p, '#kosulRet'); await bekle(2800);
  chk('kopru yoksa reddet: yalnizca ekranda kalir', (await acik(p)) && !(await sinemaVar(p)) && p.hata.length === 0);
  await p.ctx.close();

  // 4) kabul: kayit yazilir, sinema/ogretici akisi surer; yeniden acilista sorulmaz
  p = await yeni(null);
  const t0 = Date.now();
  await tikla(p, '#kosulKabul'); await bekle(900);
  const k = await kayit(p);
  chk('kabul: kayda kosulSurum + kosulOnayTarih yazildi', k && k.kosulSurum === 1 && k.kosulOnayTarih >= t0 - 1000 && k.kosulOnayTarih <= Date.now());
  chk('kabul: onay ekrani kapandi, sinema basladi', !(await acik(p)) && await sinemaVar(p));
  await p.click('#snAtla'); await bekle(1400);
  chk('kabul: sinema sonrasi ogretici tahta', (await ekran(p)) === 'ek-oyun' && await p.evaluate(() => document.documentElement.classList.contains('ogr')));
  await p.reload({ waitUntil: 'load' }); await bekle(900);
  chk('yeniden acilista onay ekrani GELMEDI', !(await acik(p)) && p.hata.length === 0);
  await p.ctx.close();

  // 5) mevcut oyuncu (0.12/0.13'ten guncelleme): onay gorur, kabulden sonra menu, ilerleme bozulmaz
  p = await yeni(MEVCUT);
  chk('mevcut oyuncu: kabul etmemis -> onay ekrani acik', await acik(p));
  await tikla(p, '#kosulKabul'); await bekle(1200);
  const k5 = await kayit(p);
  chk('mevcut oyuncu: kabulden sonra menu, sinema yok', (await ekran(p)) === 'ek-menu' && !(await sinemaVar(p)));
  chk('mevcut oyuncu: ilerleme/kayit bozulmadi', k5.enYuksek === 5 && k5.toplamCozulen === 4 && k5.coins === 50 && k5.ogreticiBitti === 1 && k5.kosulSurum === 1);
  await p.ctx.close();

  // 6) kabul etmis oyuncu: sorulmaz; Ayarlar'daki satir adresi acar
  p = await yeni(Object.assign({}, MEVCUT, { kosulSurum: 1, kosulOnayTarih: 1 }));
  chk('kabul etmis oyuncu: onay ekrani YOK', !(await acik(p)) && (await ekran(p)) === 'ek-menu');
  await p.evaluate(() => window.pr_git('ayar')); await bekle(500);
  chk('Ayarlar: "Kullanim kosullari" satiri var', await p.evaluate(() => { const s = document.querySelector('#ayarAna [data-od="kosul"]'); return !!s && /Kullanım koşulları/.test(s.textContent) && s.getBoundingClientRect().height > 30; }));
  await tikla(p, '#ayarAna [data-od="kosul"]');
  chk('Ayarlar satiri kosul adresini acti', await p.evaluate(() => (window.__acilan || []).slice(-1)[0]) === SITE + '/kullanim-sartlari/');
  chk('Ayarlar: Gizlilik satiri yerinde', await p.evaluate(() => !!document.querySelector('#ayarAna [data-od="gizlilik"]')));
  chk('Ayarlar kosul satiri sinemayi/onayi acmadi', !(await acik(p)) && p.hata.length === 0);

  // 7) yedek kodu onayi tasimaz, eski yedek onayi sifirlamaz
  const eskiYedek = Buffer.from(JSON.stringify({ _v: 2, _oyun: 'prismio', level: 9, enYuksek: 9, toplamCozulen: 8 })).toString('base64');
  await p.evaluate(() => window.pr_git('hesap')); await bekle(400);
  await p.evaluate(kod => { document.getElementById('hsGiriKod').value = kod; document.getElementById('hsYukle').click(); }, eskiYedek);
  await bekle(500);
  const k7 = await kayit(p);
  chk('eski yedek ice aktarildi (bolum 9) ve kosul onayi korundu', k7.enYuksek === 9 && k7.kosulSurum === 1 && k7.kosulOnayTarih === 1);
  const yeniYedek = Buffer.from(JSON.stringify({ _v: 2, _oyun: 'prismio', level: 12, enYuksek: 12, toplamCozulen: 11, kosulSurum: 0 })).toString('base64');
  await p.evaluate(kod => { document.getElementById('hsGiriKod').value = kod; document.getElementById('hsYukle').click(); }, yeniYedek);
  await bekle(500);
  chk('yedekteki kosulSurum bu cihazin onayini ezmedi', (await kayit(p)).kosulSurum === 1);
  chk('disa aktarilan kodda kosul alanlari var', await p.evaluate(() => { const d = JSON.parse(decodeURIComponent(escape(atob(document.getElementById('hsKod').value)))); return d.kosulSurum === 1; }));
  await p.ctx.close();

  // 8) KOSUL_SURUM yukselirse yeniden sorar (kaynak kopyada sabit 2'ye cekilir)
  const kaynak = fs.readFileSync(html, 'utf8');
  chk('KOSUL_SURUM sabiti kaynakta tek yerde', (kaynak.match(/var KOSUL_SURUM=1,/g) || []).length === 1);
  const yukseltik = path.join(os.tmpdir(), 'prismio_kosul_v2.html');
  fs.writeFileSync(yukseltik, kaynak.replace('var KOSUL_SURUM=1,', 'var KOSUL_SURUM=2,'));
  p = await yeni(Object.assign({}, MEVCUT, { kosulSurum: 1, kosulOnayTarih: 1 }), { dosya: yukseltik.replace(/\\/g, '/') });
  chk('surum yukselince: eski onayli oyuncuya yeniden sorulur', await acik(p));
  await tikla(p, '#kosulKabul'); await bekle(900);
  chk('yeni surum kabul edildi: kosulSurum=2', (await kayit(p)).kosulSurum === 2);
  await p.reload({ waitUntil: 'load' }); await bekle(700);
  chk('yeni surum kabulunden sonra yeniden sorulmaz', !(await acik(p)));
  await p.ctx.close(); fs.unlinkSync(yukseltik);

  // 9) 13 dilde 360x640: metinler cevrilmis, hicbir sey tasmaz, kart kaydirmadan sigar
  for (const dil of DILLER) {
    p = await yeni(null, { dil, w: 360, h: 640, bekle: 500 });
    await tikla(p, '#kosulRet');                     // not satiri da gorunsun
    const o = await p.evaluate(() => {
      const r = [], kart = document.querySelector('#kosulKatman .od-sheet-kart'), K = kart.getBoundingClientRect();
      const ogeler = [...kart.querySelectorAll('h2,.od-sheet-p,.od-link,.od-btn,.od-sheet-not')];
      if (ogeler.length !== 7) r.push('oge sayisi ' + ogeler.length);
      ogeler.forEach(e => {
        const R = e.getBoundingClientRect(), t = e.textContent.trim();
        if (!t || /^consent_/.test(t)) r.push('bos/anahtar sizdi: ' + e.className);
        if (e.scrollWidth > e.clientWidth + 1) r.push('yatay tasma: ' + t.slice(0, 20));
        if (R.left < K.left - 1 || R.right > K.right + 1) r.push('kartin disina tasti: ' + t.slice(0, 20));
        if (R.left < 0 || R.right > innerWidth) r.push('ekran disi: ' + t.slice(0, 20));
      });
      if (kart.scrollHeight > kart.clientHeight + 1) r.push('kart kayiyor (dikey tasma)');
      if (K.bottom > innerHeight || K.top < 0) r.push('kart ekrana sigmiyor');
      const kabul = document.getElementById('kosulKabul').getBoundingClientRect();
      if (kabul.height < 44) r.push('Kabul dugmesi kucuk');
      return r;
    });
    const metin = await p.evaluate(() => document.getElementById('kosulKabul').textContent);
    chk(dil + ' 360x640: sigiyor, cevrilmis ("' + metin + '")' + (o.length ? ' -> ' + o.join('; ') : ''), o.length === 0 && p.hata.length === 0);
    if (process.env.PNG && ['tr', 'de', 'ru', 'ja'].includes(dil)) await p.screenshot({ path: `${process.env.PNG}/kosul_${dil}_360.png` });
    await p.ctx.close();
  }
  // diger diller Ingilizce sayfada acilir
  p = await yeni(null, { dil: 'de' });
  await tikla(p, '[data-bag="kosul"]'); await tikla(p, '[data-bag="gizlilik"]');
  const ac2 = await p.evaluate(() => window.__acilan);
  chk('DE: kosul + gizlilik Ingilizce (/en/) adreslerde acildi', ac2 && ac2[0] === SITE + '/en/kullanim-sartlari/' && ac2[1] === SITE + '/en/gizlilik/');
  if (process.env.PNG) { await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); await p.screenshot({ path: `${process.env.PNG}/kosul_de_390.png` }); }
  await p.ctx.close();

  console.log('SONUC:', bad ? ('SORUN ' + bad) : 'HEPSI GECTI');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
