'use strict';
const assert=require('node:assert/strict');
const {newApp}=require('./test-speed.cjs');
function openDiagnostics(a){
  a.enter('.sv-opts');a.pick('Джерела й діагностика');
}
function checkRow(a,name){
  return a.menu.items.find(x=>x.title.endsWith(name)).subtitle;
}
for(const [mode,marker,reason,fail] of [
  ['web','Catalogue HTTP 403','origin_blocked',1],
  ['web','Access limited','origin_blocked',1],
  ['web','<h1>Forbidden</h1>','gateway_403',0],
  ['web','','gateway_403',0],
  ['android','','origin_blocked',1]
]){
  const a=newApp(mode,'health',o=>{
    if(o.q){o.net.responseText=marker;o.fail(403);return true;}
  });
  try{
    a.open();openDiagnostics(a);
    assert.match(checkRow(a,'UASerials'),new RegExp(reason));
    a.pick('Перевірити каталоги');
    assert.equal(a.calls.length,1);
    assert.match(checkRow(a,'UASerials'),new RegExp('Пауза.*'+reason+'.*Відмов '+fail+' · Поспіль '+fail));
    assert(!checkRow(a,'UASerials').includes('<h1>'));
    console.log('PASS classification',mode,reason,fail);
  }finally{a.close();}
}
for(const mode of ['web','android']){
  let manual=false,requests=[];
  const a=newApp(mode,'health',o=>{
    if(manual){requests.push(o);return true;}
    if(o.q)return;
    if(o.host==='ashdi.vip')o.fail(403);else o.ok('<iframe src="https://ashdi.vip/vod/1"></iframe>');return true;
  });
  try{
    a.open();openDiagnostics(a);
    assert.match(checkRow(a,"UASerials"),/player_error/);
    a.prefs.svitlo_beta_en=a.prefs.svitlo_beta_kt=true;
    manual=true;
    const before=a.calls.length;
    a.pick('Перевірити каталоги');
    assert.equal(a.calls.length,before+2);
    requests[0].ok('<p>empty</p>');
    assert.equal(a.calls.length,before+3);
    a.pick('Скасувати');
    assert(requests.slice(1).every(o=>o.net.cancelled));
    requests[1].fail(403);
    assert.match(a.menu.title,/Джерела β/);
    assert(!a.played.length);
    console.log('PASS manual limit and cancellation',mode);
  }finally{a.close();}
}
{
  let checking=false, pending;
  const a=newApp('web','health',o=>{
    if(checking){pending=o;return true;}
    if(!o.q){o.ok('<video src="/demo.mp4"></video>');return true;}
  });
  try{
    a.open();openDiagnostics(a);
    checking=true;
    const n=a.calls.length;
    a.pick('Перевірити каталоги');
    assert.equal(a.calls.length,n+1);
    assert.equal(pending.net.timeout,8000);
    pending.net.ontimeout();
    assert.match(checkRow(a,'UASerials'),/Тайм-аут.*Успіхів 1 · Відмов 0/);
    assert(!a.played.length);
    console.log('PASS manual timeout is neutral');
  }finally{a.close();}
}

// The same session can contain a blocked catalogue, an unavailable route
// and a failed player. A cooldown never counts as another request.
for(const mode of ['web','android']){
  let phase='open';
  const a=newApp(mode,'health',o=>{
    if(o.host==='ashdi.vip'){o.fail(403);return true;}
    if(!o.q){o.ok('<iframe src="https://ashdi.vip/vod/1"></iframe>');return true;}
    if(phase==='open')return;
    if(phase==='ok'||o.host==='uaserials.my')o.ok('<p>empty</p>');
    else if(o.host==='uafix.net'){o.net.responseText='Catalogue HTTP 403';o.fail(403);}
    else if(o.host==='uakino.best'){
      if(phase==='marked')o.net.responseText='Catalogue HTTP 503';
      o.fail(phase==='marked'?503:502);
    }else throw Error(o.host);
    return true;
  });
  try{
    let now=a.w.Date.now();a.w.Date.now=()=>now;
    a.open();openDiagnostics(a);
    assert.match(checkRow(a,'UASerials'),/403.*player_error/);
    a.prefs.svitlo_beta_uf=a.prefs.svitlo_beta_uk=true;
    const check=()=>a.pick('Перевірити каталоги');
    const again=()=>{a.pick('UASerials');check();};
    phase='manual';const count=a.calls.length;
    check();
    assert.match(checkRow(a,'UAFlix'),/403.*origin_blocked.*Відмов 1 · Поспіль 1/);
    assert.match(checkRow(a,'UAKino'),mode==='web'?/502.*gateway_502.*Відмов 0.*Шлюз 1 · Поспіль 1/:/502.*origin_5xx.*Відмов 1 · Поспіль 1/);
    assert.match(checkRow(a,'UASerials'),/HTTP 200.*Відмов 0/);
    again();
    assert.equal(a.calls.length,count+4);
    assert.match(checkRow(a,'UAFlix'),/Пауза 300 с.*Відмов 1/);
    assert.match(checkRow(a,'UAKino'),/Пауза 30 с/);
    now+=30000;phase='marked';again();
    assert.match(checkRow(a,'UAKino'),new RegExp('503.*origin_5xx.*Відмов '+(mode==='web'?1:2)));
    assert.match(checkRow(a,'UAFlix'),/Пауза 270 с/);
    now+=270000;phase='ok';again();
    for(const name of ['UAFlix','UAKino'])assert.match(checkRow(a,name),/HTTP 200.*Поспіль 0$/);
    assert(a.calls.slice(count).every(o=>o.q));assert(!a.played.length);
    console.log('PASS UAFlix 403, UAKino 502/503 and Ashdi player isolation',mode);
  }finally{a.close();}
}
{
  const a=newApp('web','health',o=>{o.fail(403);return true;});
  try{
    assert(a.settings.some(x=>x.component==='svitlo_beta'&&x.param.name==='svitlo_beta_gateway_host'));
    a.open();assert.equal(a.calls.length,1);a.back();
    a.prefs.svitlo_beta_gateway_host='https://catalog.example.org/';
    a.open();assert.equal(a.calls.length,2);
    assert.equal(new URL(a.calls[1].net.url).origin,'https://catalog.example.org');
    assert.equal(new URL(a.calls[1].net.url).pathname,'/v1/catalog');
    assert.equal(a.calls[1].net.withCredentials,false);a.back();
    for(const host of ['http://catalog.example.org','host.example.org/v2','a@host.example.org','127.0.0.1','localhost']){
      a.prefs.svitlo_beta_gateway_host=host;a.open();assert.equal(a.calls.length,2);a.back();
    }
    a.prefs.svitlo_beta_gateway_host='';a.open();assert.equal(a.calls.length,2);
    console.log('PASS web gateway validation and isolated cooldowns');
  }finally{a.close();}
}

// Several homonyms, no dates in the list. A URL is only a hint for one lookup.
for(const mode of ['web','android'])for(const scenario of ['match','wrongYear','wrongOriginal','wrongCanonical','twoHints']){
  const card={title:'Одіссея',original_title:'The Odyssey',release_date:'2026-07-01'};
  const path='/123-odisseia-2026.html';
  const row=(u,alt)=>'<div><a class="short-img" href="'+u+'"><img alt="Одіссея"></a>'+
    '<div class="th-title">Одіссея</div><div class="th-title-oname">'+alt+'</div></div>';
  const results=row('/111-odisseia.html','The Odyssey')+row(path,'The Odyssey')+
    row('/456-odisseya.html',"L'odyssée")+(scenario==='twoHints'?row('/456-odisseia-2026.html','The Odyssey'):'');
  const detail='<link rel="canonical" href="https://uaserials.my'+(scenario==='wrongCanonical'?'/999-other.html':path)+'">'+
    '<h1><span itemprop="name">Одіссея</span></h1><div class="short-header"><div class="oname">'+
    (scenario==='wrongOriginal'?'Other':'The Odyssey')+'</div></div><div class="short-list"><a href="/year/">'+
    (scenario==='wrongYear'?'2016':'2026')+'</a></div><video src="/demo.mp4"></video>';
  const a=newApp(mode,'health',o=>{o.ok(o.q?results:detail);return true;},card);
  try{
    a.open();
    assert.deepEqual(a.calls.filter(o=>!o.q).map(o=>o.path),scenario==='twoHints'?[]:[path]);
    assert.equal(a.$('.sv-tile').length,scenario==='match'?1:0,a.$('.sv-note').text());
    if(scenario==='wrongYear'){
      a.enter('.sv-btn:contains("Усі збіги")');
      assert(a.menu.items.some(x=>x.subtitle.includes('Інший рік (2016 ≠ 2026)')));
    }
    console.log('PASS UASerials film verification',mode,scenario);
  }finally{a.close();}
}
for(const mode of ['web','android'])for(const scenario of ['duplicateYear','duplicateHint','uniqueId','oneYear']){
  const item=(path,attrs='')=>'<div><a class="short-img" href="/'+path+'.html" '+attrs+'>'+
    '<img alt="Одіссея"></a><div class="th-title">Одіссея</div><div class="th-title-oname">The Odyssey</div></div>';
  const date=scenario==='duplicateHint'?'':'data-year="2026"';
  const list=item('100-old','data-year="2016"')+item('101-first-2026',date)+
    (scenario==='oneYear'?'':item('102-second-2026',date+(scenario==='uniqueId'?' data-tmdb-id="553133"':'')));
  const a=newApp(mode,'health',o=>{
    o.ok(o.q?list:'<video src="/demo.mp4"></video>');return true;
  },{title:'Одіссея',original_title:'The Odyssey',release_date:'2026-07-01'});
  const pages=()=>a.calls.filter(o=>!o.q).map(o=>o.path);
  try{
    a.open();
    if(scenario==='uniqueId'||scenario==='oneYear'){
      assert.deepEqual(pages(),[scenario==='uniqueId'?'/102-second-2026.html':'/101-first-2026.html']);
      a.enter('.sv-source');a.pick('Інші збіги');
      assert(a.menu.items.some(x=>x.subtitle.includes('Інший рік (2016 ≠ 2026)')));
    }else{
      assert.deepEqual(pages(),[]);assert.equal(a.played.length,0);
      assert.match(a.$('.sv-note').text(),/Кілька збігів/);
      a.enter('.sv-btn:contains("Усі збіги")');
      const variants=a.menu.items.slice(0,2);
      for(const x of variants){
        assert.match(x.subtitle,/2026.*The Odyssey.*вибери картку/);
        assert.equal(x.subtitle.includes('не підтверджено'),scenario==='duplicateHint');
      }
      assert.match(a.menu.items[2].subtitle,/Інший рік \(2016 ≠ 2026\)/);
      a.pick('Варіант 2');assert.deepEqual(pages(),['/102-second-2026.html']);
    }
    console.log('PASS UASerials manual alternatives',mode,scenario);
  }finally{a.close();}
}

for(const [status,body,reason] of [
  [403,'Catalogue HTTP 403','gateway_403'],[403,'Access limited','gateway_403'],
  [500,'Catalogue HTTP 500','gateway_500'],[503,'Catalogue HTTP 503','gateway_503'],
  [200,'<title>Access denied</title>','gateway_blocked']
]){
  const a=newApp('web','health',o=>{
    o.net.responseText=body;
    if(status===200)o.ok(body);else o.fail(status);
    return true;
  });
  try{
    a.prefs.svitlo_beta_gateway_host='custom.example.org';
    a.open();openDiagnostics(a);a.pick('Перевірити каталоги');
    assert.match(checkRow(a,'UASerials'),new RegExp(reason+'.*Відмов 0.*Шлюз '+(status===500?2:1)));
    console.log('PASS custom route does not assert upstream identity',status,reason);
  }finally{a.close();}
}
for(const mode of ['web','android']){
  const a=newApp(mode,'health',o=>{
    if(o.q)return;
    if(o.host==='ashdi.vip')o.fail(403);
    else o.ok('<iframe src="https://ashdi.vip/vod/1"></iframe>');
    return true;
  });
  try{
    a.open();openDiagnostics(a);
    assert.match(checkRow(a,'UASerials'),new RegExp('403.*player_error.*'+(mode==='web'?'gateway_403':'origin_blocked')));
    assert(!checkRow(a,'UASerials').includes('Пауза'));
    console.log('PASS Ashdi stage and transport',mode);
  }finally{a.close();}
}
for(const mode of ['web','android'])for(const which of ['list','page','datedPage']){
  const alt=which==='list'?'Other':'The Odyssey';
  const list='<div><a class="short-img" href="/11-demo.html" '+(which==='page'?'':'data-year="2026"')+'>'+
    '<img alt="Одіссея"></a><div class="th-title-oname">'+alt+'</div></div>';
  const detail='<link rel="canonical" href="https://uaserials.my/11-demo.html"><h1><span itemprop="name">Одіссея</span></h1>'+
    '<div class="short-header"><div class="oname">Other</div></div><div class="short-list"><a href="/year/2026/">2026</a></div>'+
    '<iframe src="https://hdvbua.pro/embed/1"></iframe>';
  const a=newApp(mode,'health',o=>{o.ok(o.q?list:detail);return true;},
    {title:'Одіссея',original_title:'The Odyssey',release_date:'2026'});
  try{
    a.open();
    assert.equal(a.calls.filter(o=>!o.q).length,which==='list'?0:1);
    assert(!a.calls.some(o=>o.host==='hdvbua.pro'));
    assert.equal(a.$('.sv-tile').length,0);
    console.log('PASS single film conflicting original',mode,which);
  }finally{a.close();}
}
