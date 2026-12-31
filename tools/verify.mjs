import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';

const { messages, detectLanguage } = createRequire(import.meta.url)('../locales.js');
const calc = createRequire(import.meta.url)('../calc.js');
const read = file => readFileSync(file,'utf8').replaceAll('\r\n','\n');

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('(A)-class AE region-locked ar + en languages, complete labels and primary language fallback', () => {
  assert.deepEqual(Object.keys(messages).sort(), ['ar', 'en']);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages.en)) assert.ok(t[field]?.trim(), lang + ' ' + field);
    for (const [, field] of read('index.html').matchAll(/data-text(?:-[a-z]+)?="([^"]+)"/g)) {
      assert.ok(t[field], lang + ' missing ' + field);
    }
  }
  assert.equal(detectLanguage(['ar-AE', 'en-US']), 'ar');
  assert.equal(detectLanguage(['en-GB', 'ar']), 'en');
  assert.equal(detectLanguage(['pl-PL', 'ar-AE']), 'en');
  assert.equal(detectLanguage(['zh-TW', 'ar']), 'en');
  assert.equal(detectLanguage([], 'ar-SA'), 'ar');
});

test('LAW_META, reviewDue banner trigger, and UAE Decree-Law 33/2021 calculation accuracy', () => {
  assert.equal(calc.LAW_META.region, 'AE');
  assert.equal(calc.LAW_META.effectiveFrom, '2022-02-02');
  assert.equal(calc.LAW_META.effectiveTo, '2026-12-31');
  assert.equal(calc.LAW_META.reviewDue, '2027-01-15');
  assert.equal(calc.LAW_META.timeZone, 'Asia/Dubai');
  assert.ok(calc.LAW_META.taxYear && calc.LAW_META.effectiveFrom && calc.LAW_META.reviewDue);
  assert.ok(calc.LAW_META.authority && calc.LAW_META.officialUrl.startsWith('https://'));
  assert.equal(calc.isLawReviewDue(new Date('2026-12-28T00:00:00Z')), false);
  // Asia/Dubai (UTC+4): 2027-01-15 19:00Z = 2027-01-15 23:00 GST; 20:00Z = 2027-01-16 00:00 GST
  assert.equal(calc.isLawReviewDue(new Date('2027-01-15T19:00:00Z')), false);
  assert.equal(calc.isLawReviewDue(new Date('2027-01-15T20:00:00Z')), true);
  assert.equal(calc.isLawReviewDue(new Date('2028-01-01T00:00:00Z')), true);

  const page = read('index.html');
  assert.match(page, /data-region="AE"/);
  assert.match(page, /id="lawReviewWarn"/);
  assert.doesNotMatch(page.match(/<header\b[\s\S]*?<\/header>/)[0], /id="language"/);

  // Under 1 year (364 net days): ineligible
  const under1 = calc.calculateEos({
    basicSalaryAed: 12000,
    allowancesAed: 0,
    startDate: '2025-01-01',
    endDate: '2025-12-30',
    unpaidLeaveDays: 0
  });
  assert.equal(under1.grossDays, 364);
  assert.equal(under1.eligible, false);
  assert.equal(under1.netPayableFils, 0);

  // Unpaid leave reduces net days below 365 -> ineligible
  const unpaidDrop = calc.calculateEos({
    basicSalaryAed: 12000,
    allowancesAed: 0,
    startDate: '2025-01-01',
    endDate: '2025-12-31',
    unpaidLeaveDays: 5
  });
  assert.equal(unpaidDrop.grossDays, 365);
  assert.equal(unpaidDrop.netDays, 360);
  assert.equal(unpaidDrop.eligible, false);
  assert.equal(unpaidDrop.netPayableFils, 0);

  // Exact 1 year (365 days) -> 21 days basic salary
  const exact1 = calc.calculateEos({
    basicSalaryAed: 15000,
    allowancesAed: 0,
    startDate: '2025-01-01',
    endDate: '2025-12-31',
    unpaidLeaveDays: 0
  });
  assert.equal(exact1.eligible, true);
  assert.equal(exact1.netDays, 365);
  assert.equal(exact1.tier1GratuityDays, 21);
  assert.equal(exact1.tier2GratuityDays, 0);
  assert.equal(exact1.netPayableFils, 1_050_000); // 15000 * 21 / 30 = 10,500 AED

  // Exact 7 years (7 * 365 = 2555 days) -> 5*21 + 2*30 = 165 days; tier1 + tier2 === uncappedFils
  const start7 = '2019-01-01';
  const end7 = calc.addDaysUtcIso(start7, 7 * 365 - 1);
  const res7 = calc.calculateEos({
    basicSalaryAed: 9000,
    allowancesAed: 3000,
    startDate: start7,
    endDate: end7,
    unpaidLeaveDays: 0
  });
  assert.equal(res7.netDays, 2555);
  assert.equal(res7.tier1Fils + res7.tier2Fils, res7.uncappedFils);
  assert.equal(res7.netPayableFils, 4_950_000); // 9000 * 165 / 30 = 49,500 AED

  // Zero-drift integer fils conservation on irregular days & 2-year cap + Art. 51(7) deductions
  const resCap = calc.calculateEos({
    basicSalaryAed: 20000,
    allowancesAed: 0,
    startDate: '1995-01-01',
    endDate: '2025-06-15',
    unpaidLeaveDays: 13,
    deductionsAed: 5000
  });
  assert.equal(resCap.tier1Fils + resCap.tier2Fils, resCap.uncappedFils);
  assert.equal(resCap.capped, true);
  assert.equal(resCap.capFils, 48_000_000); // 20,000 * 24 = 480,000 AED
  assert.equal(resCap.cappedFils, 48_000_000);
  assert.equal(resCap.netPayableFils, 47_500_000); // minus 5,000 AED deduction

  // Invalid date order & non-numeric boundaries
  const invalid = calc.calculateEos({
    basicSalaryAed: 10000,
    startDate: '2026-05-01',
    endDate: '2026-04-01'
  });
  assert.equal(invalid.eligible, false);
  assert.equal(invalid.status, 'invalid_dates');
  assert.equal(calc.parseIsoDateUtc('2025-02-30'), null);
});

test('one portable file with same version and full license', () => {
  const html = read('offline.html');
  assert.equal(html,offlineHTML(),'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  const release = read('version.js').trim().match(/^const RELEASE = '(v(?:\d{3}|[1-9]\d{3,}))';$/)?.[1];
  assert.ok(release, 'Unrecognized version.js');
  assert.ok(html.includes(read('version.js').trim()));
  // Tag-aware HTML attribute check (R136/R147): ignores JS comments, strings, variable names (src) & Blob a.href = url.
  const homeUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/?$/;
  const feedbackUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?/;
  const staticHtml = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, m => m.slice(0, m.indexOf('>') + 1))
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const badRefs = [];
  for (const m of staticHtml.matchAll(/<([a-zA-Z][\w:-]*)\b([^>]*)>/g)) {
    const tag = m[1].toLowerCase();
    for (const am of m[2].matchAll(/\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)) {
      const val = (am[2] ?? am[3] ?? am[4] ?? '').trim();
      if (!val || val.startsWith('#') || val.startsWith('data:') || val.startsWith('blob:')) continue;
      if (tag === 'a' && am[1].toLowerCase() === 'href' && (homeUrlRe.test(val) || feedbackUrlRe.test(val))) continue;
      badRefs.push(`${tag}[${am[1]}=${val}]`);
    }
  }
  assert.deepEqual(badRefs, [], 'Unexpected external/local href or src in offline.html');
  assert.doesNotMatch(staticHtml, /google-site-verification/i);
  assert.doesNotMatch(html, /goatcounter/i);
  assert.match(html, /id="moreApps" href="https:\/\/peterkuo\.github\.io\/webApps\/" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?app=[^"&]+&amp;lang=en"/);
  const indexHtml = read('index.html');
  const fbVerMatch = /https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?[^"'<>]*?(?:\?|&amp;|&)v=(v\d{3,})/.exec(indexHtml);
  if (fbVerMatch) assert.equal(fbVerMatch[1], release, 'feedback ?v= must match version.js (R142)');
  assert.match(indexHtml, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="moreApps"[\s\S]*?<\/dialog>/);
  assert.doesNotMatch(indexHtml.replace(/<dialog\b[\s\S]*?<\/dialog>/, ''), /id="moreApps"|https:\/\/peterkuo\.github\.io\/webApps\//);
  assert.doesNotMatch(read('style.css'),/@import\b|url\(/i);
  assert.match(indexHtml, /href="\.\/offline.html" download=/);
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown, calls = 0;
  runInNewContext(read('download.js'), {document:{
    addEventListener(type,fn) { if (type==='keydown') keydown=fn; },
    getElementById(id) { assert.equal(id,'offline');return {click(){calls++;}}; }
  }});
  for (const [ctrlKey,metaKey] of [[false,true],[true,false],[false,false]]) {
    keydown({ctrlKey,metaKey,key:'s',cancelable:true,preventDefault(){}});
  }
  assert.equal(calls,2);
});

test('cache and home screen assets are local', () => {
  const files = new Set();
  const self = {registration:{scope:'https://example.org/project/'},addEventListener(){}};
  runInNewContext(read('sw.js')+'\nfor (const f of files) seen.add(f);',
    { self, seen:files, importScripts(){}, RELEASE:'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [,url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url),url);
  const manifest=JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope,'./');
  assert.equal(manifest.start_url,'./');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking','latest','updated','updateFailed','checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.equal(messages.en.checkUpdate, 'Check for updates and install');
  assert.ok(messages.ar.checkUpdate.trim().length > 0);
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
  assert.match(messages.ar.fixedVersion, /HTML/);
});

test('a download keeps the blank HTML for the displayed release', async () => {
  const file = read('offline.html');
  for (const match of [true,false]) {
    const link = {href:'./offline.html'};
    const urls = [];
    runInNewContext(read('version.js')+'\n'+read('download.js'), {
      document:{getElementById:()=>link,addEventListener(){}},
      installedMode:true, window:{caches:{}}, navigator:{serviceWorker:{ready:Promise.resolve({scope:'https://example.org/app/'})}},
      caches:{match:async (url, options) => {
        assert.equal(options.cacheName, 'webapp:https://example.org/app/:manual');
        return new Response(match ? file : file.replace(read('version.js').trim(), "const RELEASE = 'other';"));
      }},
      URL:{createObjectURL(blob) { urls.push(blob); return 'blob:snapshot'; }}
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(link.href, match ? 'blob:snapshot' : './offline.html');
    if (match) assert.equal(await urls[0].text(), file);
  }
});

test('opening and worker replacement keep the installed release until a manual request', async () => {
  const events = {}, calls = [], replies = [];
  let online = 2, installed = 2;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const cache = {
    match:async () => version(installed),
    addAll:async requests => {
      calls.push('install');
      assert.ok(requests.length > 5);
      if (online === 4) throw Error('incomplete download');
      installed = online;
    }
  };
  const self = {registration:{scope:'https://example.org/app/'},
    addEventListener(type, fn) { events[type] = fn; }, skipWaiting(){}, clients:{claim(){}}};
  runInNewContext(read('sw.js'), {self, Request:class {},
    caches:{open:async () => cache, keys:async () => ['webapp:https://example.org/other/:manual']},
    fetch:async url => { calls.push(url); return version(online); }});
  let ready;
  const event = {waitUntil(p) { ready = p; }, ports:[{postMessage:n => replies.push(n)}]};
  for (const stage of ['install','activate']) {
    events[stage](event);
    await ready;
  }
  assert.deepEqual(calls, []);
  for (online of [2,3,4]) {
    events.message({...event, data:'check-and-update'});
    await ready;
  }
  assert.deepEqual(calls,['./version.js','./version.js','install','./version.js','install']);
  assert.deepEqual(replies,[2,3,null]);
  assert.equal(installed,3);
});

test('only a click checks for updates and work in progress prevents a reload', async () => {
  for (const busy of [false,true]) {
    let checks = 0, reloads = 0;
    const hint = {dataset:{text:"browserUpdates"}};
    const elements = {update:{}, updateStatus:{dataset:{}}, language:{addEventListener(){}},
      trash:{disabled:!busy}, undo:{disabled:true}};
    const document = {documentElement:{lang:'en'}, visibilityState:'visible',
      getElementById:id => elements[id], querySelector:q => q==='[data-text="browserUpdates"]' ? hint : q==='dialog' ? {open:true} : null};
    const active = {postMessage(message,[port]) {
      assert.equal(message,'check-and-update');
      checks++;
      port.postMessage(10);
    }};
    const navigator = {standalone:true,serviceWorker:{controller:active,register:async () => ({}), ready:Promise.resolve({active})}};
    runInNewContext(read('site.js'), {document, navigator, messages, RELEASE:'v009', count:busy ? 1 : 0,
      matchLanguage:() => null, URLSearchParams, MessageChannel, setTimeout, clearTimeout,
      location:{protocol:'https:', search:'', reload:() => reloads++}});
    assert.equal(hint.dataset.text,'updates');
    assert.equal(hint.textContent,messages.en.updates);
    assert.equal(checks,0);
    await elements.update.onclick();
    assert.equal(checks,1);
    assert.equal(reloads,busy ? 0 : 1);
    assert.equal(elements.updateStatus.textContent,messages.en.updated);
  }
});

test('reserve extra space below the top inset', () => {
  assert.match(read('index.html'), /viewport-fit=cover/);
  const css = read('style.css');
  assert.match(css, /calc\(env\(safe-area-inset-top,\s*0px\) \+ var\(--top-gap\)\)/);
  assert.match(css, /--top-gap:\s*[1-9]\d*px/);
});

test('localized public directory names', t => {
  const names = JSON.parse(read('tools/directory-names.json'));
  assert.equal(Object.keys(names).length, 18);
  validateDirectoryNames(names, 'ae-gratuity-eos');
});

test('browser launches advance independently from installed windows, including offline retries',async()=>{
  const scope='https://example.org/app/';
  const events={}, state={manual:1,browser:1};
  let online=2, checks=0, broken=false;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const mode = key => key.split(':').at(-1);
  const caches = {
    open: async key=>({
      match:async()=>version(state[mode(key)]),
      addAll:async()=>{if(broken)throw Error('offline');state[mode(key)]=online;}
    }),
    match:async(file,{cacheName})=>new Response('<head></head><script src="./app.js"></script>'+state[mode(cacheName)])
  };
  const self={registration:{scope},addEventListener(k,fn){events[k]=fn;}};
  runInNewContext(read('sw.js'),{self,caches,Request:class {}, Response,URL,setTimeout,clearTimeout,
    fetch:async()=>{checks++;return version(online);}});
  async function open(search){
    let result;
    events.fetch({request:{url:scope+search,mode:'navigate',method:'GET'},respondWith(p){result=p;}});
    return (await result).text();
  }
  assert.match(await open('?lang=ar'),/navigator.standalone/);
  assert.match(await open('?__launch=installed'),/__assets=installed.*1$/);
  assert.equal(checks,0);
  assert.match(await open('?__launch=browser'),/__assets=browser.*2$/);
  assert.equal(checks,1);
  online=3;broken=true;
  assert.match(await open('?__launch=browser'),/__assets=browser.*2$/);
  assert.equal(checks,2);
  broken=false;
  assert.match(await open('?__launch=installed'),/__assets=installed.*1$/);
  assert.equal(checks,2);
  assert.match(await open('?__launch=browser'),/__assets=browser.*3$/);
  assert.deepEqual(state,{manual:1,browser:3});
});

test('one public GoatCounter visit, isolated from private URLs and offline use', () => {
  const entry = 'https://peterkuo.github.io/ae-gratuity-eos/';
  const code = read('site.js').split('// Count public page visits only.')[1].split('// End page count.')[0];
  function simulate(url, online = true, frame = false) {
    const hits = [], handlers = new Set();
    const document = {
      visibilityState: 'hidden', title: 'private',
      addEventListener: (_, fn) => handlers.add(fn),
      removeEventListener: (_, fn) => handlers.delete(fn)
    };
    const self = {};
    runInNewContext(code.slice(code.indexOf('\n')), {
      location:new URL(url), navigator:{onLine:online}, window:{self,top:frame ? {} : self},
      document, fetch:(u,options) => { hits.push([new URL(u),options]); return Promise.reject(Error('blocked')); }
    });
    assert.equal(hits.length,0);
    document.visibilityState = 'visible';
    for (let i=0; i<2; i++) for (const fn of handlers) fn();
    return hits;
  }
  for (const suffix of ['?lang=ja&room=private#private','index.html']) {
    const hits = simulate(entry+suffix);
    assert.equal(hits.length,1);
    const [[u,options]] = hits;
    assert.equal(u.origin+u.pathname,'https://taione.goatcounter.com/count');
    assert.deepEqual([...u.searchParams.keys()],['p','t','rnd']);
    assert.equal(u.searchParams.get('p'),'/ae-gratuity-eos/');
    assert.equal(u.searchParams.get('t'),'ae-gratuity-eos');
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'origin');
  }
  for (const addr of ['file:///ae-gratuity-eos/index.html','http://localhost/ae-gratuity-eos/',
    'https://example.org/ae-gratuity-eos/',entry+'other.html',entry+'offline.html',entry+'nested/']) {
    assert.equal(simulate(addr).length,0);
  }
  assert.equal(simulate(entry,false).length,0);
  assert.equal(simulate(entry,true,true).length,0);
});

test('history stays on demand, separate from offline files and automatic upgrades', () => {
  const page = read('index.html'), worker = read('sw.js');
  assert.match(page, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="versions"[\s\S]*?<\/dialog>/);
  assert.match(page,/src="\.\/versions\.js"/);
  assert.ok(worker.includes("'./versions.js'"));
  assert.doesNotMatch(worker,/\.\/history\//);
  assert.doesNotMatch(read('offline.html'),/id="versions"|\.\/history\/|src="\.\/versions\.js"/);
  for (const t of Object.values(messages)) {
    for (const key of ['pastTitle','pastCurrent','pastHint','openPast','savePast','pastAll',
        'pastLoading','pastEmpty','pastUnavailable']) assert.ok(t[key]?.trim(),key);
  }
});

test('archive index is complete, newest first, with isolated, fixed, licensed copies', () => {
  const rows = JSON.parse(read('history/index.json'));
  const blocked = JSON.parse(read('tools/blocked-versions.json'));
  assert.ok(Array.isArray(rows) && Array.isArray(blocked));
  const files = ['index.json'];
  let previous = Infinity;
  for (const version of blocked) assert.match(version,/^v\d{3,}$/);
  for (const {version,date,commit} of rows) {
    assert.match(version,/^v\d{3,}$/);
    assert.ok(!blocked.includes(version),version+' is blocked');
    assert.match(date,/^\d{4}-\d{2}-\d{2}$/);
    assert.match(commit,/^[0-9a-f]{40}$/);
    const number = Number(version.slice(1));
    assert.ok(number>0 && number<previous);
    previous = number;
    const file = version+'.html';
    files.push(file);
    const html = read('history/'+file);
    assert.ok(html.includes("const RELEASE = '"+version+"';"));
    assert.match(html,/Content-Security-Policy.*default-src 'none'/);
    assert.match(html,/MIT License/);
    assert.doesNotMatch(html,/serviceWorker|goatcounter|sessionStorage|\bfetch\s*\(/i);
    for (const call of html.matchAll(/(?:localStorage\.\w+|indexedDB\.open)\((.*)/g)) {
      assert.ok(call[1].startsWith("'archive:ae-gratuity-eos:"+version+":' + "),file);
    }
  }
  assert.deepEqual(readdirSync('history').sort(),files.sort());
});

test('archive builder refuses networked, unlicensed or unsupported storage copies', () => {
  const html = read('offline.html'), license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html,version,license),/Content-Security-Policy/);
  assert.throws(()=>fixedHTML(html.replace('</body>','<script>fetch(url)</script></body>'),version,license));
  assert.throws(()=>fixedHTML(html,version,''));
  assert.throws(()=>fixedHTML(html.replace('</body>','<script>localStorage.clear()</script></body>'),version,license));
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = {registration:{scope:'https://example.org/project/'},addEventListener(){}};
  runInNewContext(read('sw.js')+'\nfor (const f of files) seen.add(f);',
    { self, seen:files, importScripts(){}, RELEASE:'test' });
  for (const [,url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const f of files) {
    if (f === './') continue;
    const rel = f.replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel), 'preview.mjs must allow ' + rel);
  }
});

test('qr.js helper must be called directly instead of QrEncode.encodeQR', () => {
  if (!existsSync('qr.js')) return;
  const targets = ['index.html', ...readdirSync('.').filter(f => f.endsWith('.js') && f !== 'qr.js')];
  for (const file of targets) {
    assert.doesNotMatch(read(file), /\bQrEncode\.encodeQR\b/, file + ' must call QrEncode(url, ...) directly');
  }
});

test('interactive controls with ids in index.html are wired in scripts', () => {
  const html = read('index.html');
  const scripts = readdirSync('.').filter(f => f.endsWith('.js') && f !== 'sw.js').map(read).join('\n');
  const dialogFormCloseIds = new Set(
    [...html.matchAll(/<form[^>]*method="dialog"[^>]*>[\s\S]*?<\/form>/gi)]
      .flatMap(m => [...m[0].matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(b => b[1]))
  );
  for (const [, tag, id] of html.matchAll(/<(button|select|input)\b[^>]*\bid="([^"]+)"/gi)) {
    if (dialogFormCloseIds.has(id)) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wired = new RegExp(`(['"\`#])${escaped}\\b`).test(scripts);
    assert.ok(wired, `Orphan <${tag} id="${id}"> in index.html is never referenced by any script`);
  }
});

test('calculator-kit independent Oracles pass 100% single-repo (R236)', () => {
  const kit = createRequire(import.meta.url)('../calc-kit.js');
  const descriptor = createRequire(import.meta.url)('../calc-descriptor.js');
  const oracleDoc = JSON.parse(read('tools/oracles/index.json'));
  const engine = kit.createCalculatorEngine(descriptor);
  assert.ok(oracleDoc.cases.length >= 10, 'Expected comprehensive independent Oracle suite');
  for (const oc of oracleDoc.cases) {
    const res = engine.evaluate(oc.input, oc.evaluationDate ? { evaluationDate: oc.evaluationDate } : {});
    assert.equal(res.actionsAllowed, true, `Oracle ${oc.id} rejected: ${res.reason}`);
    for (const [k, exp] of Object.entries(oc.expected)) {
      const got = typeof res.snapshot.outputs[k] === 'bigint'
        ? res.snapshot.outputs[k].toString()
        : res.snapshot.outputs[k];
      assert.deepEqual(got, exp, `Oracle ${oc.id}.${k} mismatch`);
    }
  }
});

test('legacy IEEE-754 half-fil regression (R-8085) stays exact HALF_UP', () => {
  // Exact rational: 5,015,611 * (1,825*21 + 3,495*30) / 10,950 = 65,580,831.5 fils -> HALF_UP 65,580,832
  const res = calc.calculateEosRaw({
    basicSalaryAed: '50156.11',
    allowancesAed: '7922.27',
    startDate: '2002-11-13',
    endDate: '2019-01-13',
    unpaidLeaveDays: '586',
    deductionsAed: '0.81'
  });
  assert.equal(res.actionsAllowed, true);
  assert.equal(res.grossDays, 5906);
  assert.equal(res.netDays, 5320);
  assert.equal(res.tier1Fils, 17_554_639);
  assert.equal(res.tier2Fils, 48_026_193);
  assert.equal(res.tier1Fils + res.tier2Fils, res.uncappedFils);
  assert.equal(res.uncappedFils, 65_580_832);
  assert.equal(res.netPayableFils, 65_580_751);
});

test('under-1-year display threshold (AE-GRATUITY-EOS-P2-001) covers 359/360/364/365/366 and unpaid leave', () => {
  for (const [endDate, unpaid, expectedDays, expectedEligible] of [
    ['2025-12-25', '0', 359, false],
    ['2025-12-26', '0', 360, false],
    ['2025-12-30', '0', 364, false],
    ['2025-12-31', '5', 360, false],
    ['2025-12-31', '0', 365, true],
    ['2026-01-01', '0', 366, true]
  ]) {
    const res = calc.calculateEosRaw({
      basicSalaryAed: '15000.00',
      allowancesAed: '0.00',
      startDate: '2025-01-01',
      endDate,
      unpaidLeaveDays: unpaid,
      deductionsAed: '0.00'
    });
    assert.equal(res.netDays, expectedDays);
    assert.equal(res.eligible, expectedEligible);
    if (!expectedEligible) assert.equal(res.netPayableFils, 0);
    else assert.ok(res.netPayableFils > 0);
  }
  const appCode = read('app.js');
  assert.match(appCode, /res\.netDays < DAYS_PER_YEAR/);
  assert.match(appCode, /DAYS_PER_YEAR - res\.netDays/);
  assert.match(appCode, /t\.daysUntilYear/);
});

test('invalid inputs retract derived actions and conservation invariants hold', () => {
  const invalidCases = [
    { basicSalaryAed: '', allowancesAed: '0', startDate: '2025-01-01', endDate: '2025-12-31', unpaidLeaveDays: '0', deductionsAed: '0' },
    { basicSalaryAed: '-1', allowancesAed: '0', startDate: '2025-01-01', endDate: '2025-12-31', unpaidLeaveDays: '0', deductionsAed: '0' },
    { basicSalaryAed: '1000.123', allowancesAed: '0', startDate: '2025-01-01', endDate: '2025-12-31', unpaidLeaveDays: '0', deductionsAed: '0' },
    { basicSalaryAed: '10000000.01', allowancesAed: '0', startDate: '2025-01-01', endDate: '2025-12-31', unpaidLeaveDays: '0', deductionsAed: '0' },
    { basicSalaryAed: '15000', allowancesAed: '0', startDate: '2025-12-31', endDate: '2025-01-01', unpaidLeaveDays: '0', deductionsAed: '0' },
    { basicSalaryAed: '15000', allowancesAed: '0', startDate: '2025-01-01', endDate: '2025-02-30', unpaidLeaveDays: '0', deductionsAed: '0' },
    { basicSalaryAed: '15000', allowancesAed: '0', startDate: '2025-01-01', endDate: '2025-12-31', unpaidLeaveDays: '-2', deductionsAed: '0' },
    { basicSalaryAed: '15000', allowancesAed: '0', startDate: '2025-01-01', endDate: '2025-12-31', unpaidLeaveDays: '0', deductionsAed: '-5' }
  ];
  for (const inp of invalidCases) {
    const r = calc.calculateEosRaw(inp);
    assert.equal(r.actionsAllowed, false, `Expected retraction for ${JSON.stringify(inp)}`);
    assert.equal(r.netPayableFils, 0);
  }
  // Conservation & metamorphic allowance monotonicity
  const base = calc.calculateEosRaw({ basicSalaryAed: '10000', allowancesAed: '0', startDate: '2000-01-01', endDate: '2025-12-31', unpaidLeaveDays: '0', deductionsAed: '1234.56' });
  const lifted = calc.calculateEosRaw({ basicSalaryAed: '10000', allowancesAed: '5000', startDate: '2000-01-01', endDate: '2025-12-31', unpaidLeaveDays: '0', deductionsAed: '1234.56' });
  for (const r of [base, lifted]) {
    assert.equal(r.tier1Fils + r.tier2Fils, r.uncappedFils);
    assert.equal(r.cappedFils + r.capTrimmedFils, r.uncappedFils);
    assert.equal(r.netPayableFils + r.deductionsAppliedFils, r.cappedFils);
  }
  assert.equal(lifted.uncappedFils, base.uncappedFils);
  assert.ok(lifted.netPayableFils > base.netPayableFils);
});

test('non-destructive storage migration v1 -> v2, corrupt/future guard, and rollback round-trip', () => {
  const kit = createRequire(import.meta.url)('../calc-kit.js');
  const map = new Map();
  const adapter = {
    get: k => (map.has(k) ? map.get(k) : null),
    set: (k, v) => { map.set(k, String(v)); return true; },
    remove: k => { map.delete(k); return true; }
  };
  const v1Key = 'ae-gratuity-eos.state.v1';
  const v2Key = 'ae-gratuity-eos.state.v2';
  const validateV2 = o => Boolean(
    o && o.schemaVersion === 2 &&
    typeof o.basicSalaryAed === 'number' && o.basicSalaryAed >= 0 &&
    typeof o.allowancesAed === 'number' && o.allowancesAed >= 0 &&
    typeof o.deductionsAed === 'number' && o.deductionsAed >= 0 &&
    Number.isInteger(o.unpaidLeaveDays) && o.unpaidLeaveDays >= 0 &&
    calc.parseIsoDateUtc(o.startDate) !== null && calc.parseIsoDateUtc(o.endDate) !== null
  );
  const transformV1ToV2 = v1 => {
    const n = calc.normalizeInput(v1);
    return { schemaVersion: 2, basicSalaryAed: n.basicSalaryAed, allowancesAed: n.allowancesAed, startDate: n.startDate, endDate: n.endDate, unpaidLeaveDays: n.unpaidLeaveDays, deductionsAed: n.deductionsAed };
  };
  const projectV2ToV1 = v2 => ({
    lossless: validateV2(v2),
    v1State: { basicSalaryAed: v2.basicSalaryAed, allowancesAed: v2.allowancesAed, startDate: v2.startDate, endDate: v2.endDate, unpaidLeaveDays: v2.unpaidLeaveDays, deductionsAed: v2.deductionsAed, schemaVersion: 1 }
  });
  const makeStore = () => kit.createRevisionSafeStorage({
    appId: 'ae-gratuity-eos', legacyKey: v1Key, v2Key, targetSchemaVersion: 2,
    defaultState: { schemaVersion: 2, ...calc.SAMPLE_INPUT },
    validateV2, transformV1ToV2, projectV2ToV1, adapter
  });

  // 1. Seed legacy v1 -> migrate to v2
  map.set(v1Key, JSON.stringify({ basicSalaryAed: 12000, allowancesAed: 2000, startDate: '2021-01-01', endDate: '2026-06-30', unpaidLeaveDays: 10, deductionsAed: 500, schemaVersion: 1 }));
  const s1 = makeStore();
  const r1 = s1.load();
  assert.equal(r1.status, 'migrated-v1-to-v2');
  assert.equal(r1.state.basicSalaryAed, 12000);
  assert.equal(r1.state.allowancesAed, 2000);

  // 2. Edit in v2 -> mirrors losslessly to v1
  const edited = { ...r1.state, basicSalaryAed: 18500, deductionsAed: 750 };
  const saveRes = s1.save(edited);
  assert.equal(saveRes.saved, true);
  assert.equal(JSON.parse(map.get(v1Key)).basicSalaryAed, 18500);

  // 3. Simulate rollback to v1 & user edits under v1 -> re-upgrade picks up v1 edit
  map.delete(v2Key);
  const rolledV1 = JSON.parse(map.get(v1Key));
  rolledV1.basicSalaryAed = 22000;
  map.set(v1Key, JSON.stringify(rolledV1));
  const r2 = makeStore().load();
  assert.equal(r2.status, 'migrated-v1-to-v2');
  assert.equal(r2.state.basicSalaryAed, 22000);
  assert.equal(r2.state.deductionsAed, 750);

  // 4. Corrupt v2 JSON is preserved, never overwritten by v1
  map.set(v2Key, '{corrupt');
  const sBad = makeStore();
  const rBad = sBad.load();
  assert.equal(rBad.status, 'corrupt-v2-preserved');
  assert.equal(map.get(v2Key), '{corrupt');
  assert.equal(sBad.save(edited).saved, false);

  // 5. Future schemaVersion v3 is preserved untouched
  map.set(v2Key, JSON.stringify({ schemaVersion: 3, basicSalaryAed: 99999 }));
  const sFuture = makeStore();
  const rFuture = sFuture.load();
  assert.equal(rFuture.status, 'unsupported-future-schema-preserved');
  assert.equal(JSON.parse(map.get(v2Key)).schemaVersion, 3);
  assert.equal(sFuture.save(edited).saved, false);
});
