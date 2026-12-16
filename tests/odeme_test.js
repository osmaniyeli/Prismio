// Satin alma teslimi (cift odul yok, eski kimlikler) + Plus geri yukleme / iade + banner + kimliksiz reklam testi
// Kosu: node tests/odeme_test.js [oyun.html]   (varsayilan: app/src/main/assets/index.html)
const puppeteer = require('puppeteer-core');
const path = require('path');
const html = (process.env.OYUN_HTML_ODEME || process.argv[2] || path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'index.html')).replace(/\\/g, '/');
const bekle = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const chk = (k, v) => { if (!v) bad++; console.log((v ? 'OK   ' : 'HATA ') + k); };
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  p.hata = []; p.on('pageerror', e => p.hata.push(e.message));
  await p.evaluateOnNewDocument(() => {
    localStorage.setItem('prismio_v2', JSON.stringify({ _v: 2, level: 8, enYuksek: 300, nasilGordu: 1, kosulSurum: 1, ogreticiBitti: 1, coins: 240, lives: 5, toplamCozulen: 200, ayar: { dil: '', animasyon: false, parcacik: false, otoGec: false } }));
    window.__log = [];
    // Reklam kimligi BOS kabuk: reklamHazir false, banner yok. Satin alma kopru cagrilari kaydedilir.
    window.PrismioNative = {
      uygulamaSurumu: () => '0.13 (1)', geriBildirimGonder() {}, playDegerlendir() {},
      reklamHazir: () => false, reklamGoster() { window.__log.push('reklamGoster'); }, bannerVar: () => false,
      gizlilikSecenekleriGerekli: () => false,
      plusDurum() { window.__log.push('plusDurum'); }, plusSatinAl() {}, urunSatinAl() {},
      teslimEdildi(a) { window.__log.push('teslimEdildi:' + a); },
      bannerGoster(g) { window.__log.push('banner:' + g); }, kayitYaz() {}
    };
  });
  await p.goto('file:///' + html, { waitUntil: 'load' }); await bekle(1500);
  const kayit = () => p.evaluate(() => JSON.parse(localStorage.getItem('prismio_v2')));
  const log = () => p.evaluate(() => window.__log.slice());

  // 1) Kimlik bos: reklam arayuzu hicbir ekranda yok
  const bos = await p.evaluate(() => {
    const t = [...document.querySelectorAll('.urun')].map(x => x.textContent).join('|');
    const kutular = ['bnMenu', 'bnHarita', 'bnMagaza', 'bnDunya', 'bnBasari', 'bnAyar'].map(i => document.getElementById(i)).filter(Boolean);
    return { gorunen: kutular.filter(k => k.offsetParent !== null).length, urunMetin: t };
  });
  chk('kimlik bos: eski HTML banner kutulari gorunmuyor', bos.gorunen === 0);
  await p.evaluate(() => { const e = [...document.querySelectorAll('button,a,[role=tab]')].find(x => /Mağaza|Shop/.test(x.textContent)); if (e) e.click(); });
  await bekle(500);
  const mg = await p.evaluate(() => document.body.innerText);
  chk('kimlik bos: "Reklam izle" hicbir yerde yok', !/Reklam izle|Watch an ad|Kısa reklam/i.test(mg));

  // 2) Teslim: ilk kez odul, ikinci kez (ayni siparis) odul yok ama tuketim yine istenir
  const c0 = (await kayit()).coins;
  await p.evaluate(() => window.__urunTeslim('isik_100', 'SIP-1'));
  const c1 = (await kayit()).coins;
  await p.evaluate(() => window.__urunTeslim('isik_100', 'SIP-1'));
  const c2 = (await kayit()).coins;
  chk('isik_100 ilk teslim: +100', c1 - c0 === 100);
  chk('ayni siparis ikinci kez: odul YOK', c2 === c1);
  chk('siparis anahtari kayda yazildi (kapanirsa kaybolmaz)', ((await kayit()).siparisler || []).includes('SIP-1'));
  const l = await log();
  chk('her iki teslimde de tuketim istendi (teslimEdildi x2)', l.filter(x => x === 'teslimEdildi:SIP-1').length === 2);
  // 3) Eski kimlikler teslim edilir
  const e0 = (await kayit()).coins;
  await p.evaluate(() => window.__urunTeslim('isik_500', 'SIP-2'));
  chk('eski kimlik isik_500: +500', (await kayit()).coins - e0 === 500);
  await p.evaluate(() => { window.__urunTeslim('isik_1500', 'SIP-3'); window.__urunTeslim('isik_4000', 'SIP-4'); });
  chk('eski isik_1500 + isik_4000 teslim edildi', (await kayit()).coins - e0 === 500 + 1500 + 4000);
  // 4) Plus geri yukleme -> banner kalkar; iade -> banner doner
  await p.evaluate(() => { window.__log.length = 0; window.__plusDurum(true, '₺99,99', true, true); });
  chk('Plus geri yuklendi: state.plus', (await kayit()).plus === true);
  chk('Plus geri yuklendi: banner kapatildi', (await log()).slice(-1)[0] === 'banner:false');
  await p.evaluate(() => window.__plusDurum(false, '₺99,99', true, true));
  chk('Plus iade (Play dogruladi): plus kalkti', (await kayit()).plus === false);
  chk('Plus iade: banner geri istendi', (await log()).slice(-1)[0] === 'banner:true');
  // sorgu dogrulanamadiysa (dogrulandi=false) Plus KAYBOLMAZ
  await p.evaluate(() => { window.__plusDurum(true, null, true, true); window.__plusDurum(false, null, false, false); });
  chk('Play sorgusu basarisiz: Plus silinmez', (await kayit()).plus === true);
  // 5) Satin alma sonrasi: banner hemen kalkar
  await p.evaluate(() => { window.__plusDurum(false, null, true, true); window.__log.length = 0; window.__plusSonuc(true, null); });
  chk('Plus satin alindi: banner hemen kapandi', (await log()).slice(-1)[0] === 'banner:false' && (await kayit()).plus === true);

  // 6) Geri yukle: Play "yok" derse mesaj; "var" derse tesekkur. Cevrimdisi mesaji. Dunyam sayaci kapiyla ayni.
  await p.evaluate(() => { window.__plusDurum(false, null, true, true); });   // Plus yok
  await p.evaluate(() => document.getElementById('rozParaMg').click()); await bekle(600);
  const gy = await p.$('#ikPlusGeri');
  chk('Isik ekraninda "geri yukle" dugmesi var', !!gy);
  if (gy) {
    await p.evaluate(() => document.getElementById('ikPlusGeri').click()); await bekle(200);
    await p.evaluate(() => window.__plusDurum(false, '₺99,99', true, true)); await bekle(200);
    const m1 = await p.evaluate(() => document.body.innerText);
    chk('geri yukle: bulunamadi mesaji gorundu', /bulunamad/.test(m1));
  }
  await p.evaluate(() => { window.__urunSonuc('isik_100', false, 'AG_YOK'); }); await bekle(200);
  chk('cevrimdisi satin alma: "Baglanilamadi" mesaji', /Bağlanılamadı/.test(await p.evaluate(() => document.body.innerText)));
  // 7) Dunyam tanitimi: sayac kapiyla ayni (gunluk sayac degil, toplam)
  const p2 = await (await b.createBrowserContext()).newPage();
  await p2.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p2.evaluateOnNewDocument(() => {
    localStorage.setItem('prismio_v2', JSON.stringify({ _v: 2, level: 8, enYuksek: 8, toplamCozulen: 7, sayac: { cozulen: 1 }, nasilGordu: 1, kosulSurum: 1, ogreticiBitti: 1, coins: 50, lives: 5, ayar: { dil: 'tr', animasyon: false, parcacik: false, otoGec: false } }));
  });
  await p2.goto('file:///' + html, { waitUntil: 'load' }); await bekle(1500);
  await p2.evaluate(() => { const e = document.getElementById('btnDunya'); e.hidden = false; e.click(); }); await bekle(700);
  const dt = await p2.evaluate(() => { const e = document.querySelector('#dunyaTanitim .dt-sayi'); return e ? e.textContent.trim() : null; });
  chk('Dunyam tanitim sayaci toplam cozulene gore (7 / 100): ' + dt, !!dt && /^7 \/ 100/.test(dt));
  chk('sayfa hatasi yok', p.hata.length === 0);
  if (p.hata.length) console.log(p.hata.join('\n'));
  await b.close();
  process.exit(bad ? 1 : 0);
})();
