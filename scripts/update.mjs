// Harvests author affiliations from one or more OJS journals.
// For every journal in config.json "journals" it writes output/<id>.json and output/<id>.svg
// Runs in GitHub Actions (Node 20+, no dependencies).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfgFile = JSON.parse(await fs.readFile(path.join(ROOT, 'config.json'), 'utf8'));
const JOURNALS = (cfgFile.journals || [{ id: 'journal', name: cfgFile.journalName, url: cfgFile.journalUrl }]).filter(j => j && j.id && j.url);
// CONFIG is filled per journal in main(); shared corrections + per-journal corrections are merged
const CONFIG = { journalUrl: '', journalName: '', unknownLabel: 'Not specified', countryOverrides: {}, institutionAliases: {}, authorAffiliations: {}, concurrency: 4 };
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

/* ---------------- country detection & institution names (shared logic) ---------------- */
  // [name, iso2, lat, lng, ...aliases]   (aliases in ALL CAPS of 2-3 letters are matched case-sensitively)
  var COUNTRIES = [
    ['Indonesia','id',-2.5,118,'Republic of Indonesia','Republik Indonesia','INA'],
    ['Malaysia','my',4.2,102,'MY'],
    ['Singapore','sg',1.35,103.8,'Singapura'],
    ['Brunei','bn',4.5,114.7,'Brunei Darussalam'],
    ['Thailand','th',15.8,101,'Thai'],
    ['Philippines','ph',12.9,122,'Filipina','The Philippines'],
    ['Vietnam','vn',16,107.8,'Viet Nam'],
    ['Timor-Leste','tl',-8.8,125.7,'Timor Leste','East Timor'],
    ['Myanmar','mm',21.9,96,'Burma'],
    ['Cambodia','kh',12.6,105,'Kamboja'],
    ['Laos','la',19.9,102.5,'Lao PDR'],
    ['India','in',21,78],
    ['Pakistan','pk',30.4,69.3],
    ['Bangladesh','bd',23.7,90.4],
    ['Sri Lanka','lk',7.9,80.8],
    ['Nepal','np',28.4,84.1],
    ['Afghanistan','af',33.9,67.7],
    ['China','cn',35.9,104.2,'PR China','P.R. China','P. R. China','People\'s Republic of China','Tiongkok','PRC'],
    ['Hong Kong','hk',22.3,114.2,'Hongkong'],
    ['Taiwan','tw',23.7,121],
    ['Japan','jp',36.2,138.3,'Jepang'],
    ['South Korea','kr',35.9,127.8,'Korea','Republic of Korea','Korea Selatan'],
    ['Saudi Arabia','sa',23.9,45.1,'Arab Saudi','Kingdom of Saudi Arabia','KSA'],
    ['United Arab Emirates','ae',23.4,53.8,'Uni Emirat Arab','UAE'],
    ['Qatar','qa',25.3,51.2],
    ['Oman','om',21.5,55.9],
    ['Kuwait','kw',29.3,47.5],
    ['Bahrain','bh',26,50.5],
    ['Yemen','ye',15.6,48.5,'Yaman'],
    ['Jordan','jo',30.6,36.2,'Yordania'],
    ['Palestine','ps',31.9,35.2,'Palestina'],
    ['Lebanon','lb',33.9,35.9,'Lebanon'],
    ['Iraq','iq',33.2,43.7,'Irak'],
    ['Iran','ir',32.4,53.7,'Islamic Republic of Iran'],
    ['Turkey','tr',39,35.2,'Türkiye','Turkiye','Turki'],
    ['Kazakhstan','kz',48,66.9],
    ['Uzbekistan','uz',41.4,64.6],
    ['Egypt','eg',26.8,30.8,'Mesir'],
    ['Morocco','ma',31.8,-7.1,'Maroko'],
    ['Algeria','dz',28,1.7,'Aljazair'],
    ['Tunisia','tn',33.9,9.5],
    ['Libya','ly',26.3,17.2,'Libia'],
    ['Sudan','sd',12.9,30.2],
    ['Nigeria','ng',9.1,8.7],
    ['Ghana','gh',7.9,-1],
    ['Kenya','ke',-0.02,37.9],
    ['Ethiopia','et',9.1,40.5],
    ['Tanzania','tz',-6.4,34.9],
    ['Uganda','ug',1.4,32.3],
    ['South Africa','za',-30.6,22.9,'Afrika Selatan'],
    ['Russia','ru',61.5,105.3,'Russian Federation','Rusia'],
    ['Ukraine','ua',48.4,31.2],
    ['Poland','pl',51.9,19.1,'Polandia'],
    ['Germany','de',51.2,10.4,'Jerman','Deutschland'],
    ['France','fr',46.2,2.2,'Prancis','Perancis'],
    ['Netherlands','nl',52.1,5.3,'The Netherlands','Belanda','Holland'],
    ['Belgium','be',50.5,4.5,'Belgia'],
    ['United Kingdom','gb',54,-2,'England','Scotland','Wales','Northern Ireland','Great Britain','Inggris','UK','U.K.'],
    ['Ireland','ie',53.4,-8.2,'Irlandia'],
    ['Spain','es',40.5,-3.7,'Spanyol'],
    ['Portugal','pt',39.4,-8.2],
    ['Italy','it',41.9,12.6,'Italia'],
    ['Greece','gr',39.1,21.8,'Yunani'],
    ['Switzerland','ch',46.8,8.2,'Swiss'],
    ['Austria','at',47.5,14.6],
    ['Czech Republic','cz',49.8,15.5,'Czechia','Ceko'],
    ['Hungary','hu',47.2,19.5,'Hungaria'],
    ['Romania','ro',45.9,25,'Rumania'],
    ['Sweden','se',60.1,18.6,'Swedia'],
    ['Norway','no',60.5,8.5,'Norwegia'],
    ['Finland','fi',61.9,25.7,'Finlandia'],
    ['Denmark','dk',56.3,9.5,'Denmark'],
    ['United States','us',39.8,-98.6,'United States of America','Amerika Serikat','USA','U.S.A.','U.S.A','US'],
    ['Canada','ca',56.1,-106.3,'Kanada'],
    ['Mexico','mx',23.6,-102.6,'Meksiko'],
    ['Brazil','br',-14.2,-51.9,'Brasil'],
    ['Argentina','ar',-38.4,-63.6],
    ['Chile','cl',-35.7,-71.5,'Cile'],
    ['Colombia','co',4.6,-74.3,'Kolombia'],
    ['Peru','pe',-9.2,-75],
    ['Australia','au',-25.3,133.8],
    ['New Zealand','nz',-40.9,174.9,'Selandia Baru'],
    ['Papua New Guinea','pg',-6.3,143.9,'Papua Nugini','PNG'],
    ['Mongolia','mn',46.9,103.8],
    ['Bhutan','bt',27.5,90.4],
    ['Maldives','mv',3.2,73.2],
    ['North Korea','kp',40.3,127.5,'DPRK'],
    ['Macau','mo',22.2,113.5,'Macao'],
    ['Kyrgyzstan','kg',41.2,74.8],
    ['Tajikistan','tj',38.9,71.3],
    ['Turkmenistan','tm',38.97,59.6],
    ['Azerbaijan','az',40.1,47.6],
    ['Armenia','am',40.1,45],
    ['Israel','il',31,34.9],
    ['Syria','sy',34.8,39,'Syrian Arab Republic','Suriah'],
    ['Cyprus','cy',35.1,33.4],
    ['Somalia','so',5.2,46.2],
    ['Zimbabwe','zw',-19,29.2],
    ['Zambia','zm',-13.1,27.8],
    ['Malawi','mw',-13.3,34.3],
    ['Mozambique','mz',-18.7,35.5],
    ['Cameroon','cm',7.4,12.4,'Kamerun'],
    ['Senegal','sn',14.5,-14.5],
    ['Rwanda','rw',-1.9,29.9],
    ['Botswana','bw',-22.3,24.7],
    ['Namibia','na',-22.9,18.5],
    ['Ivory Coast','ci',7.5,-5.5,"Côte d'Ivoire","Cote d'Ivoire"],
    ['Benin','bj',9.3,2.3],
    ['Togo','tg',8.6,0.8],
    ['Mali','ml',17.6,-4],
    ['Burkina Faso','bf',12.2,-1.6],
    ['Sierra Leone','sl',8.5,-11.8],
    ['Liberia','lr',6.4,-9.4],
    ['Gambia','gm',13.4,-15.3,'The Gambia'],
    ['Chad','td',15.5,18.7],
    ['Madagascar','mg',-18.8,46.9],
    ['Mauritius','mu',-20.3,57.6],
    ['Eritrea','er',15.2,39.8],
    ['Djibouti','dj',11.8,42.6],
    ['South Sudan','ss',6.9,31.3],
    ['DR Congo','cd',-4,21.8,'Democratic Republic of the Congo','Democratic Republic of Congo','DRC'],
    ['Congo','cg',-0.2,15.8,'Republic of the Congo'],
    ['Angola','ao',-11.2,17.9],
    ['Lesotho','ls',-29.6,28.2],
    ['Eswatini','sz',-26.5,31.5,'Swaziland'],
    ['Ecuador','ec',-1.8,-78.2,'Ekuador'],
    ['Venezuela','ve',6.4,-66.6],
    ['Bolivia','bo',-16.3,-63.6],
    ['Uruguay','uy',-32.5,-55.8],
    ['Paraguay','py',-23.4,-58.4],
    ['Cuba','cu',21.5,-77.8,'Kuba'],
    ['Jamaica','jm',18.1,-77.3],
    ['Trinidad and Tobago','tt',10.7,-61.2,'Trinidad'],
    ['Dominican Republic','do',18.7,-70.2],
    ['Haiti','ht',19,-72.3],
    ['Puerto Rico','pr',18.2,-66.6],
    ['Costa Rica','cr',9.7,-83.8],
    ['Panama','pa',8.5,-80.8],
    ['Guatemala','gt',15.8,-90.2],
    ['Honduras','hn',15.2,-86.2],
    ['El Salvador','sv',13.8,-88.9],
    ['Nicaragua','ni',12.9,-85.2],
    ['Fiji','fj',-17.7,178.1],
    ['Solomon Islands','sb',-9.6,160.2],
    ['Samoa','ws',-13.8,-172.1],
    ['Serbia','rs',44,21,'Serbia'],
    ['Croatia','hr',45.1,15.2,'Kroasia'],
    ['Slovenia','si',46.2,14.9],
    ['Slovakia','sk',48.7,19.7],
    ['Bulgaria','bg',42.7,25.5],
    ['Lithuania','lt',55.2,23.9],
    ['Latvia','lv',56.9,24.6],
    ['Estonia','ee',58.6,25],
    ['Belarus','by',53.7,27.95],
    ['Moldova','md',47.4,28.4],
    ['Iceland','is',64.96,-19],
    ['Luxembourg','lu',49.8,6.1],
    ['Malta','mt',35.9,14.4],
    ['Bosnia and Herzegovina','ba',43.9,17.7,'Bosnia'],
    ['Albania','al',41.2,20.2],
    ['North Macedonia','mk',41.6,21.7,'Macedonia'],
    ['Montenegro','me',42.7,19.4],
    ['Kosovo','xk',42.6,20.9]
  ];

  // Hints used when the affiliation names no country
  var MY_HINT = /\bUniversiti\b|Kuala Lumpur|Selangor|Johor|Pulau Pinang|Penang|Sabah|Sarawak|Kedah|Kelantan|Terengganu|Pahang|Melaka|Negeri Sembilan|Perlis|Putrajaya|Shah Alam|Bangi|Serdang/i;
  var ID_HINT = /\b(Universitas|Institut|Politeknik|Sekolah Tinggi|STKIP|STAIN|STAI|IAIN|UIN|STIE|STIKES|STIKOM|STMIK|Akademi|Kementerian|Dinas|Balai|SMAN?|SMKN?|SMPN?|SDN?|MAN|MTsN?|Madrasah|Pesantren|Makassar|Jakarta|Bandung|Surabaya|Yogyakarta|Jogjakarta|Medan|Semarang|Malang|Padang|Palembang|Gorontalo|Kendari|Palu|Manado|Ambon|Jayapura|Mataram|Kupang|Denpasar|Banjarmasin|Pontianak|Samarinda|Balikpapan|Pekanbaru|Jambi|Bengkulu|Lampung|Banda Aceh|Aceh|Surakarta|Bogor|Depok|Tangerang|Bekasi|Parepare|Palopo|Gowa|Maros|Bone|Ternate|Sorong|Bali|Sulawesi|Kalimantan|Sumatera|Sumatra|Jawa|Papua|Maluku|Nusa Tenggara|Banten|Riau)\b/i;

  var INST_WORD = /(universit|institut|polytechnic|politeknik|college|school|sekolah|academy|akademi|stkip|stain|stai|iain|uin|stie|stikes|stmik|ministry|kementerian|dinas|centre|center|agency|badan|balai|hospital|rumah sakit|foundation|yayasan|madrasah|pesantren|\bsma|\bsmk|\bsmp)/i;
  var SUBUNIT = /^(faculty|fakultas|department|departement|departemen|dept\.?|jurusan|program|prodi|study program|graduate school|pascasarjana|postgraduate|laborator|division|unit|magister|master|doctoral|doktor|s[123]\b)/i;
  var NOISE = /^(jl\.?|jln\.?|jalan|street|st\.|road|rd\.|po box|p\.o\.|kampus|campus|email|e-mail|telp|phone|kode pos)\b|@|^\d[\d\s-]*$/i;

  /* ------------------------------ helpers ------------------------------ */
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function reEsc(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
  function clean(s){return (s||'').replace(/\s+/g,' ').replace(/^[\s,;.\-–]+|[\s,;.\-–]+$/g,'').trim();}
  function keyOf(s){return clean(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim();}

  var MATCHERS = COUNTRIES.map(function (c) {
    var terms = [c[0]].concat(c.slice(4));
    var codes = terms.filter(function(t){return /^[A-Z.]{2,6}$/.test(t);});
    var words = terms.filter(function(t){return codes.indexOf(t)<0;});
    return {
      name:c[0], iso:c[1], lat:c[2], lng:c[3],
      wordRe: new RegExp('(?:^|[^\\p{L}])(?:'+words.map(reEsc).join('|')+')(?=$|[^\\p{L}])','iu'),
      codeRe: codes.length ? new RegExp('(?:^|[^A-Za-z])(?:'+codes.map(reEsc).join('|')+')(?=$|[^A-Za-z])') : null,
      exact: terms.map(keyOf)
    };
  });
  var BY_NAME = {}; MATCHERS.forEach(function(m){BY_NAME[m.name]=m;});

  function isCountryOnly(seg){var k=keyOf(seg);return MATCHERS.some(function(m){return m.exact.indexOf(k)>=0;});}

  function detectCountry(aff){
    if(!aff) return null;
    var low = aff.toLowerCase();
    for (var k in CONFIG.countryOverrides) if (low.indexOf(k.toLowerCase())>=0) return CONFIG.countryOverrides[k];
    var parts = aff.split(/[,;\n()|\/]/).map(clean).filter(Boolean).reverse();   // country is usually last
    for (var i=0;i<parts.length;i++){
      for (var j=0;j<MATCHERS.length;j++){
        var m = MATCHERS[j];
        if (m.wordRe.test(parts[i]) || (m.codeRe && m.codeRe.test(parts[i]))) return m.name;
      }
    }
    if (MY_HINT.test(aff)) return 'Malaysia';
    if (ID_HINT.test(aff)) return 'Indonesia';
    return null;
  }

  var ALIAS = null;
  function aliasMap(){
    if(!ALIAS){ALIAS={};for(var k in CONFIG.institutionAliases) ALIAS[keyOf(k)]=CONFIG.institutionAliases[k];}
    return ALIAS;
  }

  function extractInstitution(aff){
    aff = clean(aff);
    if(!aff) return '';
    var al = aliasMap();
    if (al[keyOf(aff)]) return al[keyOf(aff)];
    var parts = aff.split(/[,;\n|]| - | – /).map(clean).filter(function(p){return p && !NOISE.test(p) && !isCountryOnly(p);});
    if(!parts.length) return '';
    var best =
      parts.filter(function(p){return /univ/i.test(p) && !SUBUNIT.test(p);})[0] ||
      parts.filter(function(p){return INST_WORD.test(p) && !SUBUNIT.test(p);})[0] ||
      parts.filter(function(p){return !SUBUNIT.test(p);})[0] ||
      parts[0];
    // "Fakultas Teknik Universitas X" (no comma) -> "Universitas X"
    if (SUBUNIT.test(best)) {
      var m = best.match(/\b(Universitas|Universiti|Institut|Politeknik|Sekolah Tinggi|University of|Institute of)\b.*$/i);
      if (m && m.index>0) best = m[0];
    }
    best = clean(best.replace(/\s*\(\s*\)\s*/g,' '));
    return al[keyOf(best)] || best;
  }



/* ------------------------------------ analysis ------------------------------------ */
  /* ------------------------------ analysis ------------------------------ */
  function analyse(articles){
    var countries = {}, insts = {}, total = 0, unknown = CONFIG.unknownLabel;
    // pass 1: learn each institution's country from affiliations that name it
    var known = {}, unresolved = {}, unresolvedAffs = {};
    articles.forEach(function(art){ art.authors.forEach(function(au){
      var aff = (au.aff||'').split(/\s*;\s*/).filter(Boolean)[0] || '';
      var c = detectCountry(aff), i = extractInstitution(aff);
      if (c && i) { var k = keyOf(i); known[k] = known[k] || {}; known[k][c] = (known[k][c]||0) + 1; }
    }); });
    function knownCountry(inst){
      var m = known[keyOf(inst)]; if (!m) return null;
      return Object.keys(m).sort(function(a,b){return m[b]-m[a];})[0];
    }
    articles.forEach(function(art, ai){
      art.authors.forEach(function(au){
        total++;
        var affs = (au.aff||'').split(/\s*;\s*/).filter(Boolean);
        var aff = affs[0] || '';
        var inst = extractInstitution(aff) || unknown;
        var country = detectCountry(aff) || detectCountry(au.aff) || knownCountry(inst) || unknown;
        if (country === unknown && clean(au.aff)) unresolvedAffs[clean(aff || au.aff)] = 1;
        if (country === unknown) unresolved[(clean(au.aff) || '(empty affiliation)') + '  ←  ' + au.name + '  |  ' + (art.title || '')] = 1;
        var c = countries[country] || (countries[country] = {name:country, count:0, arts:{}, insts:{}, m:BY_NAME[country]||null});
        c.count++; c.arts[ai]=1; c.insts[keyOf(inst)]=1;
        var ik = keyOf(inst)+'|'+country;
        var it = insts[ik] || (insts[ik] = {name:inst, country:country, count:0, arts:{}, variants:{}});
        it.count++; it.arts[ai]=1; if (aff) it.variants[aff]=1;
      });
    });
    var cl = Object.keys(countries).map(function(k){var c=countries[k];c.articles=Object.keys(c.arts).length;c.instCount=Object.keys(c.insts).length;return c;})
      .sort(function(a,b){return (a.name===unknown)-(b.name===unknown) || b.count-a.count || a.name.localeCompare(b.name);});
    var il = Object.keys(insts).map(function(k){var i=insts[k];i.articles=Object.keys(i.arts).length;return i;})
      .sort(function(a,b){return (a.name===unknown)-(b.name===unknown) || b.count-a.count || b.articles-a.articles || a.name.localeCompare(b.name);});
    return {
      articles: articles.length, total: total, countries: cl, institutions: il,
      countryCount: cl.filter(function(c){return c.name!==unknown;}).length,
      instCount: il.filter(function(i){return i.name!==unknown;}).length,
      unresolved: Object.keys(unresolved),
      unresolvedAffs: Object.keys(unresolvedAffs)
    };
  }

  

/* ------------------------------------ fetching ------------------------------------ */
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xml;q=0.9,*/*;q=0.8' } });
      if (r.ok) return await r.text();
      last = new Error(`HTTP ${r.status} for ${url}`);
      if (r.status === 404) break;
    } catch (e) { last = e; }
    await sleep(1500 * (i + 1));
  }
  throw last;
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decode(s) {
  return (s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) =>
      e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENT[e.toLowerCase()] ?? m));
}
function attr(tag, name) {
  const m = tag.match(new RegExp('\\b' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i'));
  return m ? decode(m[2] ?? m[3]) : '';
}

async function viaOAI() {
  const base = CONFIG.journalUrl + '/oai';
  let url = base + '?verb=ListRecords&metadataPrefix=marcxml';
  const articles = [];
  for (let page = 0; url && page < 500; page++) {
    const xml = await get(url);
    const err = xml.match(/<error\s+code="([^"]+)"[^>]*>([\s\S]*?)<\/error>/);
    if (err) { if (err[1] === 'noRecordsMatch') break; throw new Error('OAI error: ' + err[1] + ' ' + err[2]); }
    if (!/<ListRecords/.test(xml)) throw new Error('Not an OAI-PMH response');
    const chunks = xml.split(/<header\b/).slice(1);
    for (const ch of chunks) {
      if (/^[^>]*status="deleted"/.test(ch)) continue;
      let title = '', link = ''; const authors = [], seen = new Set();
      for (const f of ch.matchAll(/<(?:\w+:)?datafield\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?datafield>/g)) {
        const tag = attr(f[1], 'tag');
        const subs = {};
        for (const s of f[2].matchAll(/<(?:\w+:)?subfield\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?subfield>/g)) {
          const code = attr(s[1], 'code'); if (!(code in subs)) subs[code] = clean(decode(s[2]));
        }
        if (tag === '245' && !title) title = subs.a || '';
        else if (tag === '856' && !link) link = subs.u || '';
        else if (tag === '100' || tag === '720') {
          const role = subs['4'] || subs.e || '';
          if (!subs.a || (role && !/aut/i.test(role))) continue;
          const k = keyOf(subs.a); if (seen.has(k)) continue; seen.add(k);
          authors.push({ name: subs.a, aff: subs.u || '' });
        }
      }
      if (authors.length) articles.push({ title, url: link, authors });
    }
    const tok = xml.match(/<resumptionToken[^>]*>([^<]+)<\/resumptionToken>/);
    url = tok && tok[1].trim() ? base + '?verb=ListRecords&resumptionToken=' + encodeURIComponent(decode(tok[1].trim())) : null;
  }
  return articles;
}

async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  async function worker() { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { console.warn('  skip:', e.message); out[k] = null; } } }
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}

async function viaScrape() {
  const base = CONFIG.journalUrl;
  const ids = (html, pageUrl, re) => {
    const out = [];
    for (const m of html.matchAll(/href\s*=\s*"([^"]+)"/gi)) {
      let u; try { u = new URL(decode(m[1]), pageUrl).href; } catch { continue; }
      const x = u.match(re); if (x) out.push(x[1]);
    }
    return out;
  };
  const issueRe = /\/issue\/view\/(\d+)\/?(?:[?#].*)?$/, artRe = /\/article\/view\/(\d+)\/?(?:[?#].*)?$/;
  const issues = new Set();
  for (let p = 1; p < 60; p++) {
    const url = base + '/issue/archive' + (p > 1 ? '/' + p : '');
    const html = await get(url);
    const before = issues.size; ids(html, url, issueRe).forEach(x => issues.add(x));
    if (issues.size === before || !/class="[^"]*\bnext\b/.test(html)) break;
  }
  console.log(`  ${issues.size} issues`);
  const arts = new Set();
  await pool([...issues], CONFIG.concurrency, async id => {
    const url = base + '/issue/view/' + id; ids(await get(url), url, artRe).forEach(x => arts.add(x));
  });
  console.log(`  ${arts.size} articles`);
  const list = await pool([...arts], CONFIG.concurrency, async id => {
    const url = base + '/article/view/' + id;
    const html = await get(url);
    const authors = []; let title = '';
    for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
      const name = attr(m[0], 'name').toLowerCase(), c = clean(attr(m[0], 'content'));
      if (name === 'citation_title') title = c;
      else if (name === 'citation_author' && c) authors.push({ name: c, aff: '' });
      else if (name === 'citation_author_institution' && authors.length) {
        const a = authors[authors.length - 1]; a.aff = a.aff ? a.aff + '; ' + c : c;
      }
    }
    return authors.length ? { title, url, authors } : null;
  });
  return list.filter(Boolean);
}

async function harvest() {
  let oai = null;
  try {
    oai = await viaOAI();
    const withAff = oai.filter(x => x.authors.some(y => y.aff)).length;
    console.log(`OAI: ${oai.length} articles, ${withAff} with affiliations`);
    // OAI is used whenever it carries affiliations; empty ones are filled from article pages later
    if (oai.length && withAff) return { source: 'oai', articles: oai };
  } catch (e) { console.warn('OAI failed:', e.message); }
  console.log('Reading article pages instead…');
  try {
    const a = await viaScrape();
    if (a.length) return { source: 'pages', articles: a };
  } catch (e) { console.warn('Reading article pages failed:', e.message); }
  if (oai && oai.length) return { source: 'oai', articles: oai };
  throw new Error('No article data could be read from the journal');
}

/* ------------------------------------- SVG ------------------------------------- */
// Same font stack and colours as the journal's OJS theme
const DEFAULT_FONT = `"Noto Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif`;
let FONT = DEFAULT_FONT, HFONT = DEFAULT_FONT, WF = 0.56, FONT_CSS = '';
const COL = { ink: '#212121', muted: '#757575', faint: '#9e9e9e', line: '#e3e3e3', soft: '#f5f5f5', accent: '#1e6292', heading: '#16496d', tint: '#eef3f8',
  barFill: '#1e6292', mapFill: '#1e6292', land: '#e2e5e9', ocean: '#f5f8fb', barBg: '#ececec' };
function mixHex(a, b, t) {
  const h = c => { c = String(c).replace('#', ''); if (c.length === 3) c = c.replace(/./g, '$&$&'); return [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16)); };
  const x = h(a), y = h(b); if (x.some(isNaN) || y.some(isNaN)) return a;
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
// journal look: theme.primary = OJS header colour, theme.font = OJS font stack
// theme roles (config.json "theme"):
//   primary  = main brand colour (lines, borders, stat markers)   heading = titles & big numbers
//   bar      = bars and map bubbles                                map     = shading of contributing countries
//   tint     = light background of stat boxes (optional)
//   text     = body text colour   font / headingFont = font names   googleFonts = Google Fonts to embed
async function setTheme(t = {}) {
  const p = t.primary || '#1e6292';
  const solid = c => /^#[0-9a-f]{3,6}$/i.test(c || '') ? c : null;
  Object.assign(COL, {
    accent: p, heading: t.heading || mixHex(p, '#000000', 0.28), tint: t.tint || mixHex(p, '#ffffff', 0.91),
    barFill: t.bar || p, mapFill: t.map || p, ocean: mixHex(t.map || p, '#ffffff', 0.955),
    ink: solid(t.text) || '#212121', barBg: mixHex(t.bar || p, '#ffffff', 0.88)
  });
  const stack = f => f ? (/[,]/.test(f) ? f : `'${f}', ${DEFAULT_FONT}`) : DEFAULT_FONT;
  FONT = stack(t.font).replace(/"/g, "'");
  HFONT = stack(t.headingFont || t.font).replace(/"/g, "'");
  WF = /montserrat|poppins/i.test(t.font || '') ? 0.63 : 0.56;
  FONT_CSS = await embedFonts(t.googleFonts || []);
}
// Download Google Fonts (latin subset) and embed them in the SVG, because an SVG shown with <img> cannot load web fonts
const fontCache = {};
async function embedFonts(families) {
  if (!families.length) return '';
  const key = families.join('|'); if (key in fontCache) return fontCache[key];
  let css = '';
  try {
    const url = 'https://fonts.googleapis.com/css2?' + families.map(f => 'family=' + encodeURIComponent(f).replace(/%3A/g, ':').replace(/%40/g, '@').replace(/%3B/g, ';')).join('&') + '&display=swap';
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const txt = await r.text();
    const groups = {};
    for (const m of txt.matchAll(/\/\*\s*latin\s*\*\/\s*@font-face\s*\{([^}]*)\}/g)) {
      const b = m[1];
      const fam = (b.match(/font-family:\s*'([^']+)'/) || [])[1], w = +(b.match(/font-weight:\s*(\d+)/) || [])[1], src = (b.match(/url\(([^)]+\.woff2)\)/) || [])[1];
      if (!fam || !src) continue;
      const g = groups[fam + '|' + src] || (groups[fam + '|' + src] = { fam, src, w: [] }); g.w.push(w || 400);
    }
    for (const g of Object.values(groups)) {
      const fr = await fetch(g.src, { headers: { 'User-Agent': UA } }); if (!fr.ok) continue;
      const b64 = Buffer.from(await fr.arrayBuffer()).toString('base64');
      const lo = Math.min(...g.w), hi = Math.max(...g.w);
      css += `@font-face{font-family:'${g.fam}';font-style:normal;font-weight:${lo === hi ? lo : lo + ' ' + hi};src:url(data:font/woff2;base64,${b64}) format('woff2')}`;
    }
    console.log(`  fonts embedded: ${Object.values(groups).map(g => g.fam + ' ' + g.w.join('/')).join(', ') || 'none'}`);
  } catch (e) { console.warn('  fonts not embedded:', e.message); }
  return (fontCache[key] = css);
}
const xmlEsc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const flagCache = {};
async function flagData(iso) {
  if (!iso) return null;
  if (iso in flagCache) return flagCache[iso];
  try {
    const r = await fetch(`https://flagcdn.com/w80/${iso}.png`, { headers: { 'User-Agent': UA } });
    flagCache[iso] = r.ok ? 'data:image/png;base64,' + Buffer.from(await r.arrayBuffer()).toString('base64') : null;
  } catch { flagCache[iso] = null; }
  return flagCache[iso];
}
function fit(s, px, size = 13.5) { const max = Math.floor(px / (size * WF)); return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s; }
async function flagSvg(iso, x, y, w, h) {
  const d = await flagData(iso);
  if (d) return `<image href="${d}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="none" stroke="#00000026"/>`;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#e0e0e0" stroke="#00000022"/>` +
    (iso ? `<text x="${x + w / 2}" y="${y + h / 2 + 3.5}" font-size="9" font-weight="700" fill="#555" text-anchor="middle">${iso.toUpperCase()}</text>` : '');
}

// ---- world map (Natural Earth 110m via world-atlas, decoded without dependencies) ----
const GEO_NAME = {
  'United States': 'United States of America', 'DR Congo': 'Dem. Rep. Congo', 'Czech Republic': 'Czechia',
  'Bosnia and Herzegovina': 'Bosnia and Herz.', 'Dominican Republic': 'Dominican Rep.', 'Ivory Coast': "Côte d'Ivoire",
  'South Sudan': 'S. Sudan', 'Solomon Islands': 'Solomon Is.', 'Eswatini': 'eSwatini', 'North Macedonia': 'Macedonia'
};
let WORLD;
async function loadWorld() {
  if (WORLD !== undefined) return WORLD;
  return (WORLD = await loadWorldOnce());
}
async function loadWorldOnce() {
  try {
    const r = await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json', { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const topo = await r.json();
    const [sx, sy] = topo.transform ? topo.transform.scale : [1, 1], [tx, ty] = topo.transform ? topo.transform.translate : [0, 0];
    const arcs = topo.arcs.map(arc => { let x = 0, y = 0; return arc.map(([dx, dy]) => (topo.transform ? [(x += dx) * sx + tx, (y += dy) * sy + ty] : [dx, dy])); });
    const ring = idx => idx.flatMap((i, k) => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; return k ? a.slice(1) : a; });
    return topo.objects.countries.geometries.filter(g => g.arcs && g.properties && g.properties.name !== 'Antarctica').map(g => ({
      name: g.properties.name,
      polys: g.type === 'Polygon' ? [g.arcs.map(ring)] : g.arcs.map(p => p.map(ring))
    }));
  } catch (e) { console.warn('World map not available:', e.message); return null; }
}
function mapSvg(world, countries, x0, y0, W, H) {
  const LAT_N = 84, LAT_S = -57, k = Math.min(W / 360, H / (LAT_N - LAT_S));
  const ox = x0 + (W - 360 * k) / 2, oy = y0 + (H - (LAT_N - LAT_S) * k) / 2;
  const P = (lon, lat) => [ox + (lon + 180) * k, oy + (LAT_N - lat) * k];
  const max = countries.reduce((m, c) => Math.max(m, c.count), 1);
  const byGeo = {}; countries.forEach(c => { byGeo[GEO_NAME[c.name] || c.name] = c; });
  let s = `<rect x="${x0}" y="${y0}" width="${W}" height="${H}" rx="6" fill="${COL.ocean}"/>`;
  if (world) {
    s += `<g stroke="#ffffff" stroke-width="0.5" stroke-linejoin="round">`;
    for (const f of world) {
      const d = f.polys.map(poly => poly.map(r => 'M' + r.map(([lo, la]) => P(lo, Math.max(LAT_S, la)).map(v => v.toFixed(1)).join(',')).join('L') + 'Z').join('')).join('');
      const c = byGeo[f.name];
      s += c ? `<path d="${d}" fill="${COL.mapFill}" fill-opacity="${(0.22 + 0.5 * Math.sqrt(c.count / max)).toFixed(2)}"/>` : `<path d="${d}" fill="${COL.land}"/>`;
    }
    s += `</g>`;
  }
  // bubbles, largest first so small ones stay visible on top
  for (const c of countries.filter(c => c.lat != null).sort((a, b) => b.count - a.count)) {
    const [cx, cy] = P(c.lng, c.lat), r = 4 + 15 * Math.sqrt(c.count / max);
    s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${COL.barFill}" fill-opacity="0.85" stroke="#fff" stroke-width="1.5"/>`;
    if (r >= 9) s += `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" font-size="${r >= 14 ? 11.5 : 10}" font-weight="700" fill="#fff" text-anchor="middle">${c.count}</text>`;
  }
  return s;
}

async function buildSvg(d) {
  const W = 1000, G = 28;
  const C = d.countries.filter(c => c.name !== CONFIG.unknownLabel), I = d.institutions.filter(i => i.name !== CONFIG.unknownLabel);
  const world = await loadWorld();
  const date = new Date(d.generated).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Makassar' });
  const head = (x, y, w, t) => `<text x="${x}" y="${y}" font-family="${HFONT}" font-size="11.5" font-weight="700" fill="${COL.heading}" letter-spacing="0.8">${t}</text><line x1="${x}" x2="${x + w}" y1="${y + 8}" y2="${y + 8}" stroke="${COL.accent}" stroke-width="2"/>`;

  // layout
  const yStats = 0, hStats = 62;
  const yRow2 = hStats + 34, mapW = 580, mapH = 268, listX = mapW + G, listW = W - listX;
  const CROWS = 7, CRH = 36;
  const yRow3 = yRow2 + 18 + mapH + 40, IROWS = Math.min(10, I.length), perCol = Math.ceil(IROWS / 2), IRH = 34, colW = (W - G) / 2;
  const H = yRow3 + 18 + Math.max(1, perCol) * IRH + 34;

  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${FONT}">`;
  if (FONT_CSS) s += `<defs><style>${FONT_CSS}</style></defs>`;
  s += `<rect width="${W}" height="${H}" fill="#fff"/>`;

  // stats
  const stats = [[d.articles, 'Articles'], [d.total, 'Author contributions'], [d.countryCount, 'Countries'], [d.instCount, 'Institutions']];
  const sw = (W - 3 * 12) / 4;
  stats.forEach(([v, l], i) => {
    const x = i * (sw + 12);
    s += `<rect x="${x}" y="${yStats}" width="${sw}" height="${hStats}" rx="6" fill="${COL.tint}"/><rect x="${x}" y="${yStats}" width="4" height="${hStats}" fill="${COL.accent}"/>`;
    s += `<text x="${x + 18}" y="${yStats + 39}" font-size="13" fill="${COL.muted}"><tspan font-family="${HFONT}" font-size="26" font-weight="700" fill="${COL.heading}">${v}</tspan><tspan dx="8">${xmlEsc(l)}</tspan></text>`;
  });

  // map + countries
  s += head(0, yRow2, mapW, 'GEOGRAPHIC DISTRIBUTION');
  s += mapSvg(world, C, 0, yRow2 + 18, mapW, mapH);
  s += head(listX, yRow2, listW, 'AUTHORS BY COUNTRY');
  const max = C.length ? C[0].count : 1;
  for (let i = 0; i < Math.min(CROWS, C.length); i++) {
    const c = C[i], y = yRow2 + 26 + i * CRH, pct = d.total ? c.count / d.total * 100 : 0;
    s += await flagSvg(c.iso, listX, y, 30, 21);
    s += `<text x="${listX + 42}" y="${y + 12}" font-size="13.5" font-weight="700" fill="${COL.ink}">${xmlEsc(fit(c.name, listW - 140))}</text>`;
    s += `<text x="${W}" y="${y + 12}" font-size="12" text-anchor="end" fill="${COL.muted}"><tspan font-weight="700" font-size="13.5" fill="${COL.ink}">${c.count}</tspan> · ${pct.toFixed(pct < 10 ? 1 : 0)}%</text>`;
    s += `<rect x="${listX + 42}" y="${y + 19}" width="${listW - 42}" height="5" rx="2.5" fill="${COL.barBg}"/><rect x="${listX + 42}" y="${y + 19}" width="${Math.max(4, (listW - 42) * c.count / max).toFixed(1)}" height="5" rx="2.5" fill="${COL.barFill}"/>`;
  }
  if (C.length > CROWS) s += `<text x="${listX}" y="${yRow2 + 26 + CROWS * CRH + 8}" font-size="12" fill="${COL.muted}">+ ${C.length - CROWS} more ${C.length - CROWS === 1 ? 'country' : 'countries'}</text>`;

  // institutions in two columns
  s += head(0, yRow3, W, 'TOP INSTITUTIONS');
  for (let i = 0; i < IROWS; i++) {
    const it = I[i], col = i < perCol ? 0 : 1, row = col ? i - perCol : i;
    const x0 = col * (colW + G), y = yRow3 + 22 + row * IRH;
    s += `<text x="${x0 + 16}" y="${y + 14}" font-size="12" fill="${COL.faint}" text-anchor="end">${i + 1}</text>`;
    s += await flagSvg(it.iso, x0 + 26, y + 2, 22, 15);
    s += `<text x="${x0 + 58}" y="${y + 14}" font-size="13.5" font-weight="700" fill="${COL.ink}">${xmlEsc(fit(it.name, colW - 58 - 90))}</text>`;
    s += `<text x="${x0 + colW}" y="${y + 14}" font-size="12" text-anchor="end" fill="${COL.muted}"><tspan font-weight="700" font-size="13.5" fill="${COL.ink}">${it.count}</tspan> ${it.count === 1 ? 'author' : 'authors'}</text>`;
    if (row < perCol - 1) s += `<line x1="${x0}" x2="${x0 + colW}" y1="${y + IRH - 8}" y2="${y + IRH - 8}" stroke="${COL.line}"/>`;
  }
  const moreI = I.length - IROWS;
  s += `<text x="0" y="${H - 8}" font-size="11.5" fill="${COL.muted}">${moreI > 0 ? `+ ${moreI} more institutions · ` : ''}Click for the interactive map and full list</text>`;
  s += `<text x="${W}" y="${H - 8}" font-size="11" fill="${COL.faint}" text-anchor="end">Counted per author per article · updated ${xmlEsc(date)}</text>`;
  return s + '</svg>';
}

/* ------------------------------ enrichment (fill gaps) ------------------------------ */
// (a) read the article page for authors whose affiliation is empty in OAI
async function fillFromArticlePages(articles) {
  const todo = articles.filter(a => a.url && /\/article\/view\//.test(a.url) && a.authors.some(x => !clean(x.aff)));
  await pool(todo, CONFIG.concurrency, async art => {
    const html = await get(art.url);
    const found = []; let cur = null;
    for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
      const n = attr(m[0], 'name').toLowerCase(), c = clean(attr(m[0], 'content'));
      if (n === 'citation_author') { cur = { name: c, aff: '' }; found.push(cur); }
      else if (n === 'citation_author_institution' && cur) cur.aff = cur.aff ? cur.aff + '; ' + c : c;
    }
    const byName = {}; found.forEach(f => { if (f.aff) byName[keyOf(f.name)] = f.aff; });
    art.authors.forEach(au => { if (!clean(au.aff) && byName[keyOf(au.name)]) { au.aff = byName[keyOf(au.name)]; au.filled = 'article page'; } });
  });
}
// (b) same author name with an affiliation elsewhere (any journal in this repo)
function authorDirectory(allArticles) {
  const dir = {};
  for (const art of allArticles) for (const au of art.authors) {
    const aff = clean(au.aff); if (!aff) continue;
    const k = keyOf(au.name); (dir[k] = dir[k] || {})[aff] = (dir[k][aff] || 0) + 1;
  }
  const out = {}; for (const k in dir) out[k] = Object.keys(dir[k]).sort((x, y) => dir[k][y] - dir[k][x])[0];
  return out;
}
// (c) all co-authors of the same article share one institution
function fillFromCoAuthors(art) {
  const known = art.authors.map(x => clean(x.aff)).filter(Boolean);
  if (!known.length) return;
  const insts = new Set(known.map(x => keyOf(extractInstitution(x))));
  if (insts.size !== 1) return;
  art.authors.forEach(au => { if (!clean(au.aff)) { au.aff = known[0]; au.filled = 'co-authors'; } });
}

// (d) Research Organization Registry lookup for affiliations without a recognisable country
const ROR_FILE = path.join(ROOT, 'output', 'ror-cache.json');
let RORC = null;
async function rorCache() { if (!RORC) { try { RORC = JSON.parse(await fs.readFile(ROR_FILE, 'utf8')); } catch { RORC = {}; } } return RORC; }
async function rorLookup(aff) {
  const cache = await rorCache(), key = keyOf(aff);
  const hit = cache[key];
  if (hit && (hit.country || Date.now() - hit.t < 30 * 864e5)) return hit.country ? hit : null;
  let res = { t: Date.now(), country: null };
  try {
    const h = { 'User-Agent': UA, 'Accept': 'application/json' };
    if (process.env.ROR_CLIENT_ID) h['Client-Id'] = process.env.ROR_CLIENT_ID;
    const r = await fetch('https://api.ror.org/v2/organizations?affiliation=' + encodeURIComponent(aff), { headers: h });
    if (r.ok) {
      const j = await r.json();
      const best = (j.items || []).find(i => i.chosen) || (j.items || []).find(i => i.score >= 0.95 && i.matching_type === 'EXACT');
      const org = best && best.organization;
      const loc = org && org.locations && org.locations[0] && org.locations[0].geonames_details;
      if (loc && loc.country_code) {
        const nm = (org.names || []).find(n => (n.types || []).includes('ror_display')) || (org.names || [])[0] || {};
        res = { t: Date.now(), country: loc.country_name, iso: loc.country_code.toLowerCase(), lat: loc.lat, lng: loc.lng, org: nm.value || '', ror: org.id };
      }
    } else console.warn(`  ROR HTTP ${r.status} for "${aff}"`);
  } catch (e) { console.warn('  ROR lookup failed:', e.message); }
  cache[key] = res;
  await sleep(400);
  return res.country ? res : null;
}
function registerCountry(name, iso, lat, lng) {
  const known = MATCHERS.find(m => m.iso === iso);
  if (known) return known.name;
  const m = { name, iso, lat: lat ?? null, lng: lng ?? null, wordRe: /(?!)/, codeRe: null, exact: [keyOf(name)] };
  MATCHERS.push(m); BY_NAME[name] = m;
  return name;
}

/* ------------------------------------- main ------------------------------------- */
async function runJournal(j, pre) {
  const merge = k => Object.assign({}, cfgFile[k] || {}, j[k] || {});
  CONFIG.journalUrl = (process.env.JOURNAL_URL || j.url).replace(/\/+$/, '').replace(/\/index$/, '');
  CONFIG.journalName = j.name || j.id.toUpperCase();
  CONFIG.countryOverrides = merge('countryOverrides');
  CONFIG.institutionAliases = merge('institutionAliases');
  CONFIG.authorAffiliations = merge('authorAffiliations');
  ALIAS = null;                                   // rebuild alias table for this journal
  await setTheme(Object.assign({}, cfgFile.theme || {}, j.theme || {}));

  const { source, articles } = pre;
  // fill in missing affiliations ("Author name": "Institution, Country")
  const AFF = {}; for (const [k, v] of Object.entries(CONFIG.authorAffiliations)) AFF[keyOf(k)] = v;
  for (const art of articles) for (const au of art.authors) if (!clean(au.aff) && AFF[keyOf(au.name)]) { au.aff = AFF[keyOf(au.name)]; au.filled = 'config'; }
  if (!articles.length) throw new Error('No articles with authors found');
  // automatic gap filling
  for (const art of articles) for (const au of art.authors) if (!clean(au.aff) && AUTHOR_DIR[keyOf(au.name)]) { au.aff = AUTHOR_DIR[keyOf(au.name)]; au.filled = 'same author elsewhere'; }
  for (const art of articles) fillFromCoAuthors(art);
  let a = analyse(articles);
  if (a.unresolvedAffs.length) {
    let added = 0;
    for (const aff of a.unresolvedAffs) {
      const hit = await rorLookup(aff);
      if (hit) { CONFIG.countryOverrides[aff] = registerCountry(hit.country, hit.iso, hit.lat, hit.lng); added++; console.log(`  ROR: "${aff}" -> ${hit.country} (${hit.org})`); }
    }
    if (added) a = analyse(articles);
  }
  const filled = articles.flatMap(x => x.authors.filter(y => y.filled).map(y => `${y.name} -> ${y.aff} [${y.filled}]`));
  const out = {
    id: j.id, theme: Object.assign({}, cfgFile.theme || {}, j.theme || {}), journal: CONFIG.journalName, fullName: j.fullName || '', journalUrl: CONFIG.journalUrl, generated: new Date().toISOString(), source,
    articles: a.articles, total: a.total, countryCount: a.countryCount, instCount: a.instCount,
    countries: a.countries.map(c => ({ name: c.name, iso: c.m ? c.m.iso : '', lat: c.m ? c.m.lat : null, lng: c.m ? c.m.lng : null, count: c.count, articles: c.articles, institutions: c.instCount })),
    institutions: a.institutions.map(i => ({ name: i.name, country: i.country, iso: BY_NAME[i.country] ? BY_NAME[i.country].iso : '', count: i.count, articles: i.articles, variants: Object.keys(i.variants) })),
    // affiliations whose country could not be detected; fix them in config.json
    unresolved: a.unresolved,
    // affiliations that were empty in OJS and filled in automatically (check these)
    filled
  };
  const svg = await buildSvg(out);
  await fs.writeFile(path.join(ROOT, 'output', j.id + '.json'), JSON.stringify(out, null, 1));
  await fs.writeFile(path.join(ROOT, 'output', j.id + '.svg'), svg);
  if (j === JOURNALS[0]) {                        // keep the original file names working for the first journal
    await fs.writeFile(path.join(ROOT, 'data.json'), JSON.stringify(out, null, 1));
    await fs.writeFile(path.join(ROOT, 'contributions.svg'), svg);
  }
  console.log(`  ${out.articles} articles, ${out.total} contributions, ${out.countryCount} countries, ${out.instCount} institutions (${source})`);
  if (filled.length) console.log('  Filled automatically:\n    ' + filled.join('\n    '));
  if (out.unresolved.length) console.log('  Unresolved affiliations:\n    ' + out.unresolved.join('\n    '));
}

await fs.mkdir(path.join(ROOT, 'output'), { recursive: true });
const only = process.env.JOURNAL_ID;              // optional: update just one journal
// 1) harvest every journal first (so authors can be matched across journals)
const HARVEST = {};
for (const j of JOURNALS) {
  if (only && j.id !== only) continue;
  console.log(`\n=== harvest ${j.name || j.id} (${j.url}) ===`);
  CONFIG.journalUrl = (process.env.JOURNAL_URL || j.url).replace(/\/+$/, '').replace(/\/index$/, '');
  try { const h = await harvest(); await fillFromArticlePages(h.articles); HARVEST[j.id] = h; }
  catch (e) { console.error(`  FAILED: ${e.message} (previous data kept)`); }
}
const AUTHOR_DIR = authorDirectory(Object.values(HARVEST).flatMap(h => h.articles));
// 2) analyse and write each journal
let ok = 0;
for (const j of JOURNALS) {
  if (!HARVEST[j.id]) continue;
  console.log(`\n=== ${j.name || j.id} ===`);
  try { await runJournal(j, HARVEST[j.id]); ok++; } catch (e) { console.error(`  FAILED: ${e.message} (previous data kept)`); }
}
if (RORC) await fs.writeFile(ROR_FILE, JSON.stringify(RORC, null, 1));
await fs.writeFile(path.join(ROOT, 'output', 'journals.json'),
  JSON.stringify(JOURNALS.map(j => ({ id: j.id, name: j.name || j.id.toUpperCase(), fullName: j.fullName || '', url: j.url })), null, 1));
if (!ok) process.exit(1);
