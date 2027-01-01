// Catalogue and playback regressions. The markup below is synthetic. No real
// videos, accounts, test pages or remote servers are required.
'use strict';
const assert=require('node:assert/strict');
const {newApp}=require('./test-speed.cjs');
const media='https://media.example.org/',title='Тест швидкості';
const file=n=>'file:"'+media+n+'.mp4"';
const embed=n=>'<iframe src="https://zetvideo.net/vod/'+n+'"></iframe>';
const result=(cls,n,text,meta,attrs='')=>'<div><a class="'+cls+'" href="/'+n+'-demo.html" '+attrs+'>'+text+'</a><span>'+meta+'</span></div>';
const direct=n=>'<video src="/'+n+'.mp4"></video>';
const seasons=n=>'file:'+JSON.stringify(Array.from({length:n},(_,i)=>({title:'Сезон '+(i+1),folder:[{title:'Серія 1',file:media+(i+1)+'.mp4'}]})));
const provider=a=>a.$('.sv-source span').first().text();
function enable(a,...ids){
  for(const id of ids)a.prefs['svitlo_beta_'+id]=true;
  a.prefs.svitlo_beta_ku_auto=false;
}
function regression(mode,scenario){
  const known=scenario==='known'||scenario==='playerDenied',page=n=>'/serials/demo/season-01-episode-0'+n+'/';
  let failed=false;
  const a=newApp(mode,'ufRegression',o=>{
    if(o.q)return;
    if(o.path==='/serials/demo/'){o.ok([1,2].map(n=>'<a href="'+page(n)+'">Серія '+n+'</a>').join(''));return true;}
    if(o.path==='/serials/bandi-londona/'){o.ok('<p>Дані серіалу</p>');return true;}
    if(o.host==='zetvideo.net'){
      if(scenario==='playerDenied')o.fail(403);
      else o.ok(file('episode'));
      return true;
    }
    if(o.path.includes('episode-')){
      if(known||o.path===page(2)&&(!failed||scenario==='denied')){failed=true;o.fail(403);}
      else o.ok(embed(1));
      return true;
    }
  },known?{name:'Банди Лондона',original_name:'Gangs of London',first_air_date:'2020',id:85021}:null);
  try{
    // Explicitly exercise prefetch recovery when quiet playback is disabled.
    a.prefs.svitlo_beta_quiet_playback=false;
    a.prefs.svitlo_beta_ask=false;
    if(known)a.prefs.svitlo_beta_season_85021=3;
    a.open();
    if(known){
      a.enter('[data-episode="6"]');
      assert(!a.calls.some(o=>o.path.includes('episode-')),'do not refetch a known player page');
      assert.equal(a.calls.filter(o=>o.host==='zetvideo.net').length,1);
      if(scenario==='playerDenied'){assert(!a.played.length);assert.match(a.menu.title,/403/);return;}
      assert.equal(a.played[0].episode,6);assert.equal(a.played[0].season,3);return;
    }
    a.enter('[data-episode="1"]');assert.equal(a.played.length,1);assert(failed);
    a.enter('[data-episode="2"]');
    assert.equal(a.calls.filter(o=>o.path===page(2)).length,2);
    if(scenario==='denied'){assert.equal(a.played.length,1);assert.match(a.menu.title,/403/);return;}
    assert.equal(a.played[1].episode,2);
  }finally{a.close();}
}
function series(mode,scenario){
  const separate=scenario==='distinct',unknown=scenario==='players',index=scenario==='directory';
  const a=newApp(mode,'tvRanking',o=>{
    if(o.host==='uaserials.my'){
      if(o.q)o.ok(result('short-img',1,title,'2023 '+(unknown?'':separate?'5 сезон':'1–2 сезони')));
      else o.ok(unknown?embed(1):direct(1));return true;
    }
    if(o.host==='eneyida.tv'){
      if(o.q){
        if(separate)o.ok([1,2,2,4].map((n,i)=>result('short_title',10+i,title,'2023 · '+n+' сезон')).join(''));
        else o.ok(result('short_title',2,title,'2023 '+(unknown?'':scenario==='total'?'6 сезонів':'1-4 сезон')));
      }else o.ok(unknown?embed(2):direct(2));return true;
    }
    if(o.host==='kinotron.tv'){
      if(o.q)o.ok(result('th-in',3,title,'2023 1-7 сезон','data-tmdb-id="999"')+result('th-in',4,title,'1999 1-9 сезон'));
      else assert.fail('different movie or year');
      return true;
    }
    if(o.host==='uafix.net'){
      if(o.q)o.ok('<a class="sres-wrap" href="/serials/demo/"><span class="sres-text">'+title+'</span></a><b>2023</b>');
      else if(o.path==='/serials/demo/')o.ok([1,2,3,4,5].map(n=>'<a href="season-0'+n+'-episode-01/">Серія</a>').join(''));
      else if(o.path.includes('episode-'))o.fail(403);
      else return;
      return true;
    }
    if(o.host==='zetvideo.net'){o.ok(seasons(o.path==='/vod/1'?2:5));return true;}
  });
  try{
    enable(a,'en','kt');if(index)enable(a,'uf');
    a.prefs.svitlo_beta_last='us';
    a.open();
    const winner=index?'UAFlix':'Енеїда';
    assert.equal(provider(a),winner);
    a.enter('.sv-source');
    const rows=a.menu.items.filter(x=>x.title===title);
    assert.equal(rows.length,index?3:2);
    assert(rows[0].subtitle.startsWith(winner));
    assert.match(rows[0].subtitle,new RegExp((unknown||index?5:separate?3:scenario==='total'?6:4)+' сезон'));
    if(separate){
      assert.match(rows[1].subtitle,/Сезон 5/);assert(!rows[1].subtitle.includes('5 сезонів'));
      a.menu.onSelect(rows[0]);assert(a.menu.items.some(o=>o.title==='Сезон 4'));
    }
    if(index){
      assert.equal(a.calls.filter(o=>o.path==='/serials/demo/').length,1);
      a.menu.onBack();a.enter('[data-episode="1"]');
      assert.match(a.menu.title,/403/);a.pick('Перевірити · Енеїда');
      assert.equal(provider(a),'Енеїда');assert.equal(a.$(a.focus).attr('data-episode'),'1');
    }
  }finally{a.close();}
}
function movies(mode,scenario){
  const a=newApp(mode,'movie',o=>{
    const us=o.host==='uaserials.my',en=o.host==='eneyida.tv';
    if(us||en){
      const tag=scenario==='catalogue'?(us?'720p':'1080p'):'';
      if(o.q)o.ok(result(us?'short-img':'short_title',us?1:2,title,'2023 '+tag));
      else if(scenario==='late'&&en)return;
      else o.ok(embed(us?1:2));
      return true;
    }
    if(o.host==='zetvideo.net'){
      const one=o.path==='/vod/1';
      if(one&&scenario==='denied'){o.fail(403);return true;}
      const voice=one?(scenario==='audio'?'Original':scenario==='screen'?'HDCAM':'UA'):'UA';
      const quality=one?(scenario==='audio'||scenario==='screen'?2160:720):1080;
      o.ok('file:'+JSON.stringify([{title:voice,file:'['+quality+'p]'+media+(one?1:2)+'.mp4'}]));return true;
    }
  });
  try{
    enable(a,'en');a.prefs.svitlo_beta_last='us';
    a.open();
    if(scenario==='late'){
      assert.equal(a.pending.length,1);a.back();
      assert(a.pending[0].net.cancelled);a.pending[0].ok(embed(2));
      assert.equal(a.$('.sv-screen').length,0);assert(!a.played.length);return;
    }
    assert.equal(provider(a),'Енеїда');
    a.enter('.sv-source');
    const rows=a.menu.items.filter(r=>r.title===title);
    assert.match(rows[0].subtitle,/Енеїда.+Рекомендовано.+1080p/);
    if(scenario==='denied')assert.match(rows[1].subtitle,/403/);
    if(scenario==='catalogue')assert.equal(a.calls.filter(o=>o.path.endsWith('demo.html'))[0].host,'eneyida.tv');
    a.menu.onBack();a.enter('.sv-tile');a.pick('▶');
    assert.equal(a.played[0].url,media+'2.mp4');
  }finally{a.close();}
}
function identity(mode,scenario){
  const label='Аватар 3: Вогонь і Попіл',original='Avatar: Fire and Ash',slug='/123-avatar.html';
  const kt=scenario==='numbered',host=kt?'kinotron.tv':'uaserials.my';
  const a=newApp(mode,'movie',o=>{
    if(o.q){
      o.ok(kt?'<a class="th-in" href="'+slug+'"><div class="th-title">'+label+'</div><div class="th-subtitle">2025</div></a>':
        '<div><a class="short-img" href="'+slug+'"><img alt="'+label+'"></a><div class="th-title">'+label+'</div><div class="th-title-oname">'+original+'</div></div>');return true;
    }
    if(o.path===slug){
      const year=scenario==='remake'?2009:2025;
      o.ok('<link rel="canonical" href="https://'+host+(scenario==='other'?'/wrong.html':slug)+'"><title>'+label+' ('+year+')</title>'+
        '<div class="short-header"><h1><span itemprop="name">'+label+'</span></h1><div class="'+(kt?'foriginal':'oname')+'">'+(scenario==='mismatch'?'Other Film':original)+'</div>'+
        '<a data-text="imdb" href="https://imdb.com/title/'+(scenario==='wrongId'?'tt1111111':'tt1757678')+'/"></a></div>'+
        '<div class="short-list"><a href="/year/'+year+'/">'+year+'</a></div>'+embed(9));return true;
    }
    if(o.host==='zetvideo.net'){o.ok(file(9));return true;}
  },{title:'Аватар: Вогонь і Попіл',original_title:original,release_date:'2025',id:83533,imdb_id:scenario==='wrongId'?'tt1757678':''});
  try{
    if(kt){a.prefs.svitlo_beta_us=false;enable(a,'kt');}
    a.open();
    assert.equal(a.calls.filter(o=>o.path===slug).length,1);
    if(['remake','wrongId','mismatch','other'].includes(scenario)){
      assert(!a.calls.some(o=>o.host==='zetvideo.net'));assert.equal(a.$('.sv-tile').length,0);return;
    }
    assert.equal(provider(a),kt?'KinoTron':'UASerials');
    a.enter('.sv-tile');a.pick('▶');assert.equal(a.played[0].launch_player,'lampa');
  }finally{a.close();}
}
for(const mode of ['web','android']){
  for(const [test,cases] of [
    [regression,['prefetch','known','denied','playerDenied']],
    [series,['range','distinct','total','players','directory']],
    [movies,['height','audio','screen','denied','catalogue','late']],
    [identity,['missingYear','numbered','remake','mismatch','wrongId','other']]
  ])for(const scenario of cases){
    try{test(mode,scenario);console.log('PASS',mode,test.name,scenario);}
    catch(e){console.error('FAIL',mode,test.name,scenario,e);process.exitCode=1;}
  }
}

// A fourth catalogue can arrive after three player denials. No manual
// continuation or extra query should be needed, and Back must still win.
for(const mode of ['web','android'])for(const scenario of ['slowFourth','cancelFourth']){
  let late;
  const providers=['uaserials.my','eneyida.tv','klonua.com','kinotron.tv'];
  const classes=['short-img','short_title','card-link__style','th-in'];
  const a=newApp(mode,'movie',o=>{
    const i=providers.indexOf(o.host);
    if(i>=0){
      if(o.q&&i===3){late=o;return true;}
      if(o.q)o.ok(result(classes[i],i+1,title,'2023'));
      else o.ok(embed(i+1));return true;
    }
    if(o.host==='zetvideo.net'){
      if(o.path==='/vod/4')o.ok(file('winner'));else o.fail(403);
      return true;
    }
  });
  try{
    enable(a,'en','kl','kt');
    a.prefs.svitlo_beta_web_player=true;
    a.prefs.svitlo_beta_titles=JSON.stringify([{key:'tmdb_movie_553133_2023',site:'us'}]);
    a.open();
    assert.equal(a.calls.filter(o=>o.host==='zetvideo.net').length,3);
    assert(late);assert.equal(a.$('.sv-switch').length,0);
    if(scenario==='cancelFourth')a.back();
    late.ok(result(classes[3],4,title,'2023'));
    if(scenario==='cancelFourth'){
      assert(!a.$('.sv-screen').length);assert(!a.calls.some(o=>o.path==='/vod/4'));
    }else {
      assert.equal(provider(a),'KinoTron');a.enter('.sv-tile');a.pick('▶');
      assert.equal(a.played[0].url,media+'winner.mp4');
      assert.equal(a.calls.filter(o=>o.q).length,4);
    }
    console.log('PASS',mode,scenario);
  }catch(e){console.error('FAIL',mode,scenario,e);process.exitCode=1;}finally{a.close();}
}

for(const mode of ['web','android']){
  let playing;
  const a=newApp(mode,'tvRecovery',o=>{
    if(o.host==='uaserials.my'){
      if(o.q)o.ok(result('short-img',1,title,'2023 1 сезон'));
      else o.ok(embed(3));return true;
    }
    if(o.host==='uafix.net'){
      if(o.q)o.ok('<a class="sres-wrap" href="/serials/demo/"><span class="sres-text">'+title+'</span></a><b>2023</b>');
      else if(o.path==='/serials/demo/')o.ok([1,2].map(n=>'<a href="season-01-episode-0'+n+'/">Серія</a>').join('')+'<a href="season-02-episode-01/">Серія</a>');
      else if(o.path.includes('episode-02'))o.fail(403);
      else o.ok(embed(1));return true;
    }
    if(o.host==='zetvideo.net'){
      if(o.path==='/vod/3')o.ok('file:'+JSON.stringify([{title:'Сезон 1',folder:[{title:'Серія 1',file:media+'one.mp4'},{title:'Серія 2',file:media+'two.mp4'}]}]));
      else o.ok(file('start'));return true;
    }
  });
  try{
    const P=a.w.Lampa.Player,listeners={};
    P.listener={follow:(k,f)=>(listeners[k]??=new Set()).add(f),remove:(k,f)=>listeners[k]?.delete(f)};
    const emit=(k,d)=>[...(listeners[k]||[])].forEach(f=>f(d));
    P.playdata=()=>playing;
    P.play=item=>{emit('create',{data:item});playing=item;emit('start',item);};
    P.close=()=>{playing=null;emit('close',{});};
    enable(a,'uf');a.prefs.svitlo_beta_ask=false;
    a.open();assert.equal(provider(a),'UAFlix');
    a.enter('[data-episode="1"]');assert.equal(playing.episode,1);
    a.playlist[1].url(()=>assert.fail('cannot resume a refused stream'));
    assert.equal(playing,null);assert.match(a.menu.title,/403/);
    a.pick('Перевірити · UASerials');assert.equal(provider(a),'UASerials');
    assert.equal(a.$(a.focus).attr('data-episode'),'2');
    a.enter('[data-episode="2"]');assert.equal(playing.url,media+'two.mp4');
    console.log('PASS',mode,'recover same episode on another source');
  }catch(e){console.error('FAIL',mode,'recover same episode',e);process.exitCode=1;}finally{a.close();}
}

// A numbered localized title is eligible only after independent page identity
// confirmation. Fixture contains no embedded player or media URL.
function numberedUAFlix(mode,scenario){
  const title='Мандрівники: Велика пригода',numbered='Мандрівники 3: Велика пригода',
    original='Travellers: Great Adventure',slug='/films/fixture-numbered/';
  const a=newApp(mode,'movie',o=>{
    if(o.host!=='uafix.net')return;
    if(o.q){
      if(scenario==='denied')o.fail(403);
      else if(scenario==='empty')o.ok('<div id="dle-content"></div>');
      else o.ok('<a class="sres-wrap" href="'+slug+'"><span class="sres-text">'+numbered+'</span></a><b>2026</b>');
      return true;
    }
    if(o.path===slug){
      o.ok('<link rel="canonical" href="https://uafix.net'+(scenario==='wrongCanonical'?'/films/other/':slug)+'">'+
        '<title>'+numbered+' ('+(scenario==='wrongYear'?'2025':'2026')+')</title>'+
        '<h1 id="ftitle">'+numbered+' дивитись онлайн</h1><div class="eng-rus">'+
        (scenario==='wrongOriginal'?'Different Film':original)+'</div><p>Прем’єра</p>');
      return true;
    }
    assert.fail('unexpected non-catalogue request');
  },{title,original_title:original,release_date:'2026',id:555555});
  try{
    a.prefs.svitlo_beta_us=false;enable(a,'uf');a.open();
    a.enter('.sv-source');
    const diag=a.menu.items.find(x=>x.title==='Джерела й діагностика');
    assert(diag);
    if(scenario==='valid'){
      assert.equal(provider(a),'UAFlix');
      assert(a.menu.items.some(x=>x.title===numbered&&x.subtitle.includes('UAFlix')));
      assert.equal(a.calls.filter(o=>o.path===slug).length,1);
    }else{
      assert.match(diag.subtitle,/UAFlix:/);
      if(scenario==='denied')assert.match(diag.subtitle,/403/);
      if(scenario==='empty')assert.match(diag.subtitle,/Точних збігів 0/);
      assert.equal(a.$('.sv-tile').length,0);
      assert(!a.played.length);
    }
  }finally{a.close();}
}
for(const mode of ['web','android'])for(const scenario of ['valid','wrongOriginal','wrongYear','wrongCanonical','denied','empty']){
  try{numberedUAFlix(mode,scenario);console.log('PASS',mode,'numbered UAFlix',scenario);}
  catch(e){console.error('FAIL',mode,'numbered UAFlix',scenario,e);process.exitCode=1;}
}

// A manual failure can offer another known catalogue for the same season,
// but never silently substitute a result for another season.
function seriesFailureAlternative(mode,sameSeason){
  const a=newApp(mode,'tvChoice',o=>{
    if(o.host==='uaserials.my'){
      if(o.q)o.ok(result('short-img',1,title,'2023 · '+(sameSeason?'7':'1')+' сезон'));
      else o.ok(direct(1));return true;
    }
    if(o.host==='kinotron.tv'){
      if(o.q)o.ok(result('th-in',2,title,'2023 · 7 сезон'));
      else o.fail(403);return true;
    }
  });
  try{
    enable(a,'kt');a.open();
    a.enter('.sv-source');
    const kt=a.menu.items.find(x=>x.subtitle.includes('KinoTron'));
    assert(kt);a.menu.onSelect(kt);
    assert.match(a.$('.sv-note').text(),/403/);
    const shortcut=a.$('.sv-switch').text();
    if(sameSeason){
      assert.match(shortcut,/Перевірити · UASerials/);
      a.enter('.sv-switch');
      assert.equal(provider(a),'UASerials');
    }else assert(!shortcut.includes('UASerials'));
    assert.equal(a.played.length,0);
  }finally{a.close();}
}
for(const mode of ['web','android'])for(const same of [true,false]){
  try{seriesFailureAlternative(mode,same);console.log('PASS',mode,'series alternate',same);}
  catch(e){console.error('FAIL',mode,'series alternate',same,e);process.exitCode=1;}
}

// Diagnostic regression: aggregate the catalogue rows, not the first one.
// Do not change accepted candidates or retry failed resources.
function diagnosticRows(mode,kind){
  const a=newApp(mode,kind==='movieUnknown'?'movieDiagnostic':'tvDiagnostic',o=>{
    if(o.host==='uaserials.my'){
      if(o.q){
        if(kind==='movieUnknown')o.ok(result('short-img',1,title,''));
        else if(kind==='seriesUnknown')o.ok(result('short-img',1,title,''));
        else o.ok(result('short-img',1,'Інший твір','')+
          result('short-img',2,title,'2018 · 2 сезон')+
          result('short-img',3,title,'2019 · 3 сезон','data-tmdb-id="999"'));
      }else{
        if(kind==='movieUnknown')o.ok('<h1>'+title+'</h1>');
        else{assert.equal(kind,'seriesUnknown','do not request rejected catalogue rows');o.fail(404);}
      }
      return true;
    }
    if(o.host==='eneyida.tv'){
      if(o.q)o.ok(result('short_title',4,title,'2016'));
      else o.fail(404);
      return true;
    }
    assert.fail('unexpected request');
  },kind==='movieUnknown'?{title,release_date:'2016'}:{name:title,first_air_date:'2016'});
  try{
    if(kind==='mixed')enable(a,'en');
    a.open();a.enter('.sv-opts');a.pick('Джерела й діагностика');
    const us=a.menu.items.find(x=>x.title.includes('UASerials'));
    assert(us);
    if(kind==='mixed'){
      assert.match(us.subtitle,/Точних збігів 0 з 3/);
      assert.match(us.subtitle,/Інша назва/);
      assert.match(us.subtitle,/Інший рік \(2018 ≠ 2016\)/);
      assert.match(us.subtitle,/Інший ідентифікатор/);
      assert.doesNotMatch(us.subtitle,/Рік невідомий/);
      const en=a.menu.items.find(x=>x.title.includes('Енеїда'));
      assert.match(en.subtitle,/HTTP 404.*Ресурс відсутній/);
    }else if(kind==='seriesUnknown'){
      assert.match(us.subtitle,/HTTP 404/);
      assert.doesNotMatch(us.subtitle,/Рік невідомий/);
    }else{
      assert.match(us.subtitle,/Точних збігів 0 з 1.*Рік невідомий/);
    }
    assert.equal(a.played.length,0);
  }finally{a.close();}
}
for(const mode of ['web','android'])for(const kind of ['mixed','seriesUnknown','movieUnknown']){
  try{diagnosticRows(mode,kind);console.log('PASS',mode,'catalogue diagnostic',kind);}
  catch(e){console.error('FAIL',mode,'catalogue diagnostic',kind,e);process.exitCode=1;}
}

// Multilingual catalogue matching, with no player requests or real titles.
function multilingualCatalogue(mode,kind,tv){
  const source='uaserials.my',original='Test speed',alias='Тестова історія';
  const same=kind==='same',blocked=kind==='blocked',verified=kind==='verified',
    alternate=kind==='alternate',originalError=kind==='originalError';
  const card=tv?{name:title,original_name:same?title:original,first_air_date:'2023'}:
    {title,original_title:same?title:original,release_date:'2023'};
  card.alternative_titles={results:[{title:alias,iso_3166_1:'UA'}]};
  const requests=[],marker='data-availability="announcement"';
  const make=(n,label,attrs='')=>result('short-img',n,label,'2023',marker+' '+attrs);
  const a=newApp(mode,tv?'tvMultilingual':'movieMultilingual',o=>{
    assert.equal(o.host,source);
    assert(o.q,'catalogue test must not issue media or player requests');
    requests.push(o.q);
    if(blocked){o.fail(403);return true;}
    if(o.q===title){
      o.ok(alternate?'<p>Немає збігів</p>':make(1,title,verified?'data-tmdb-id="553133"':''));
    }else if(o.q===original){
      if(originalError)o.fail(403);
      else o.ok(alternate?'<p>Немає збігів</p>':make(1,original)+make(2,original));
    }else if(o.q===alias)o.ok(make(3,alias));
    else assert.fail('unexpected query '+o.q);
    return true;
  },card);
  try{
    if(kind==='lite')a.prefs.svitlo_beta_lite_mode=true;
    a.open();
    assert.deepEqual(requests,blocked||verified||same?[title]:alternate?[title,original,alias]:[title,original]);
    assert.equal(a.played.length,0);
    a.enter('.sv-opts');a.pick('Джерела й діагностика');
    const diag=a.menu.items.find(x=>x.title.includes('UASerials'));
    assert(diag);
    assert.match(diag.subtitle,new RegExp('Назви \\('+requests.length+'\\)'));
    if(requests.length>=2)assert(diag.subtitle.includes(original));
    if(blocked||originalError)assert.match(diag.subtitle,/HTTP 403/);
    if(['both','lite'].includes(kind))assert.match(diag.subtitle,/Точних збігів 2 з 2/);
  }finally{a.close();}
}
for(const mode of ['web','android'])for(const tv of [false,true])for(const kind of ['both','verified','same','blocked','originalError','alternate','lite']){
  try{multilingualCatalogue(mode,kind,tv);console.log('PASS',mode,tv?'series':'movie','multilingual',kind);}
  catch(e){console.error('FAIL',mode,tv?'series':'movie','multilingual',kind,e);process.exitCode=1;}
}

// A localized alias from a catalogue is a search hint, never an identity
// assertion. A known Ukrainian metadata alias outranks an English working title.
function localizedPriority(mode,tv){
  const original='Test speed',alias='Тестовий переклад',queries=[];
  const a=newApp(mode,tv?'tvAliasPriority':'movieAliasPriority',o=>{
    assert(o.q,'metadata-only check');queries.push(o.q);
    o.ok(o.q===alias?result('short-img',9,alias,'2023','data-availability="announcement"'):'<p>Немає збігів</p>');
    return true;
  },Object.assign(tv?{name:title,original_name:original}:{title,original_title:original},
    {alternative_titles:{results:[{title:'Working title',iso_3166_1:'US'},{title:alias,iso_3166_1:'UA'}]}}));
  try{
    a.open();assert.deepEqual(queries,[title,original,alias]);assert.equal(a.played.length,0);
  }finally{a.close();}
}
function catalogueHint(mode,scenario){
  const alias='Тестовий дубль',original='Test speed',queries=[];
  const a=newApp(mode,'tvHint',o=>{
    if(o.q){
      queries.push(o.q);
      if(o.q===alias){
        o.ok(result('short-img',2,alias,'2023'));return true;
      }
      const meta=scenario==='wrongYear'?'1999':scenario==='noYear'?'':'2023';
      const attr=scenario==='wrongId'?'data-tmdb-id="999"':'';
      const label=title+' / '+alias+' / режисерська версія / https://example.org';
      o.ok(result('short-img',1,label,meta,attr));return true;
    }
    assert.equal(o.path,'/1-demo.html','a search hint alone must not qualify for automatic playback');
    o.fail(404);return true;
  },{name:title,original_name:original});
  try{
    a.open();
    a.enter('.sv-source');
    const item=a.menu.items.find(x=>x.title==='Альтернативні назви');
    const good=scenario==='valid';
    assert.equal(!!item,good);
    if(good){
      a.menu.onSelect(item);
      assert.deepEqual(Array.from(a.menu.items,x=>x.title),[alias]);
      assert.match(a.menu.items[0].subtitle,/UASerials/);
      a.menu.onSelect(a.menu.items[0]);
      assert.equal(queries.at(-1),alias);
      assert(!a.calls.some(o=>o.path==='/2-demo.html'));
      assert.match(a.$('.sv-note').text(),/Немає точного збігу/);
      assert.equal(a.played.length,0);
    }
  }finally{a.close();}
}
for(const mode of ['web','android']){
  for(const tv of [true,false]){
    try{localizedPriority(mode,tv);console.log('PASS',mode,'localized alias priority',tv);}
    catch(e){console.error('FAIL',mode,'localized alias priority',tv,e);process.exitCode=1;}
  }
  for(const scenario of ['valid','wrongYear','wrongId','noYear']){
    try{catalogueHint(mode,scenario);console.log('PASS',mode,'catalogue hint',scenario);}
    catch(e){console.error('FAIL',mode,'catalogue hint',scenario,e);process.exitCode=1;}
  }
}

// A catalogue suffix is not part of the title for a clearly marked season.
// Bare numbers and mismatched years still cannot establish identity.
for(const mode of ['web','android'])for(const variant of ['ordinal','dash','spacedDash','underscore','dot','bare','wrongYear']){
  const suffix={ordinal:'7-й сезон',dash:'Сезон-7',spacedDash:'Сезон - 7',underscore:'Сезон_7',dot:'Сезон.7',bare:'7',wrongYear:'7-й сезон'}[variant];
  const a=newApp(mode,'tvCatalogueSeasonSuffix',o=>{
    if(o.q){o.ok(result('short-img',1,title+' '+suffix,variant==='wrongYear'?'2021':'2023'));return true;}
    o.ok(direct(1));return true;
  },{number_of_seasons:9});
  try{
    a.open();
    const ok=variant!=='bare'&&variant!=='wrongYear';
    assert.equal(a.$('.sv-tile').length,ok?1:0,a.$('.sv-note').text());
    if(ok){
      assert.equal(a.$('.sv-tabs [aria-selected=true]').attr('data-season'),'7');
      assert(!a.$('[data-season="7"]').hasClass('sv-season-unknown'));
      assert.equal(a.calls.filter(o=>!o.q).length,1);
    }else assert.equal(a.calls.filter(o=>!o.q).length,0);
    console.log('PASS catalogue season title suffix',mode,variant);
  }finally{a.close();}
}

// Klon series failures use the same exact-season recovery as other
// providers. An explicit 403 must be visible and never retried automatically.
for(const mode of ['web','android'])for(const same of [true,false]){
  const a=newApp(mode,'tvKlonDenied',o=>{
    if(o.host==='uaserials.my'){
      if(o.q)o.ok(result('short-img',1,title,'2023 · '+(same?'7':'1')+' сезон'));
      else o.ok(direct(1));return true;
    }
    if(o.host==='klonua.com'){
      if(o.q)o.ok(result('card-link__style',2,title,'2023 · 7 сезон'));
      else o.ok('<iframe src="https://ashdi.vip/serial/123"></iframe>');return true;
    }
    if(o.host==='ashdi.vip'){o.fail(403);return true;}
  });
  try{
    enable(a,'kl');a.open();
    a.enter('.sv-source');
    const row=a.menu.items.find(x=>x.subtitle.includes('Klon UA'));
    assert(row,'Klon catalogue match');a.menu.onSelect(row);
    assert.match(a.$('.sv-note').text(),/HTTP 403/);
    const count=()=>a.calls.filter(o=>o.host==='ashdi.vip').length;
    const before=count();assert(before>0);
    const shortcut=a.$('.sv-switch').text();
    if(same){
      assert.match(shortcut,/Перевірити · UASerials/);
      a.enter('.sv-switch');
      assert.equal(provider(a),'UASerials');
      assert.equal(a.$('.sv-tile').length,1);
      assert.equal(a.$('.sv-tabs [aria-selected=true]').attr('data-season'),'7');
    }else assert(!shortcut.includes('UASerials'));
    assert.equal(count(),before);assert.equal(a.played.length,0);
    console.log('PASS Klon series denied and distinct season recovery',mode,same);
  }finally{a.close();}
}
