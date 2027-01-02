// Shared film/episode tile rendering on both transports, offline fixtures only.
'use strict';
const assert=require('node:assert/strict');
const {newApp,beta}=require('./test-speed.cjs');
const media='https://media.example.org/';
const image='https://image.tmdb.org/t/p/';
const base={backdrop_path:'/landscape.jpg',poster_path:'/poster.jpg',runtime:102};
const stream='file:"[1080p]'+media+'high.mp4,[720p]'+media+'low.mp4"';
function fixture(mode,scenario,card){
  return newApp(mode,scenario,o=>{
    if(o.path.endsWith('demo.html')){o.ok('<iframe src="https://hdvbua.pro/embed/1"></iframe>');return true;}
    if(o.path==='/embed/1'){
      o.ok(scenario.startsWith('tv')?'file:'+JSON.stringify([{title:'Сезон 1',folder:[1,2].map(n=>({title:'Серія '+n,file:media+n+'.mp4'}))}]):stream);
      return true;
    }
  },card);
}
function movie(mode,variant){
  const app=fixture(mode,'movieLayout',variant==='missing'?{runtime:102}:base);
  const {$,w,prefs,enter,pick,played}=app;
  try {
    if(variant==='lite')prefs.svitlo_beta_lite_mode=true;
    w.Lampa.Timeline.view=hash=>({hash,percent:variant==='resume'?42:variant==='done'?100:0});
    app.open();
    const tile=$('.sv-tile'),cut=tile.find('.sv-cut'),img=cut.find('img');
    assert.equal(tile.length,1);assert.equal($('.sv-single').length,0);
    assert.equal($('.sv-seasons').css('display'),'none');
    assert.equal($('.sv-season-bar,[role=tablist],[role=tab]').length,0);
    assert.equal($('.sv-num').text(),'');
    assert.equal(tile.css('display'),'block');
    assert.equal(cut.find('.sv-play').css('display'),'flex');
    assert.equal(tile.find('.sv-meta').text(),'UASerials · 102 хв');
    assert.equal(tile.find('.sv-badges').text(),'1080p');
    if(variant==='missing'){
      assert(!img.attr('src'));assert.equal(img.css('display'),'none');
    }else{
      assert.equal(img.attr('src'),image+(variant==='lite'?'w780':'w1280')+'/landscape.jpg');
      assert.equal(img.attr('src'),$('.sv-art').attr('src'));
      assert.equal(img.attr('loading'),'lazy');
      if(variant==='lite'){
        assert.equal(img.attr('decoding'),'async');assert($('.sv-screen').hasClass('sv-no-motion'));
      }
      img.trigger('error');
      assert.equal(img.attr('src'),image+(variant==='lite'?'w342':'w500')+'/poster.jpg');
      img.trigger('error');assert.equal(img.css('display'),'none');
    }
    assert.equal(tile.find('.sv-name').text(),variant==='resume'?'Продовжити · 42%':variant==='done'?'Переглянути ще раз':'Дивитися фільм');
    if(variant==='resume')assert.equal(cut.find('.sv-read').css('width'),'42%');
    if(variant==='done')assert.equal(cut.find('.sv-done').length,1);
    assert.equal(played.length,0);assert.equal(app.focus,tile[0]);
    enter('.sv-tile');pick('720p');assert.equal(played[0].url,media+'low.mp4');
    assert.equal(played[0].episode,undefined);assert.equal(played[0].season,undefined);
  }finally{app.close();}
}
function series(mode){
  const app=fixture(mode,'tvLayout',base);
  try{
    const {$,enter,pick,played}=app;
    app.open();
    assert.equal($('.sv-tile').length,2);
    assert.notEqual($('.sv-seasons').css('display'),'none');
    assert.equal($('.sv-tabs .sv-btn').length,1);
    assert.equal($('.sv-season-bar').length,1);
    assert.equal($('.sv-tabs [role=tab][aria-selected=true]').text(),'Сезон 1');
    assert.deepEqual($('.sv-num').toArray().map(e=>$(e).text()),['1','2']);
    assert.equal($('.sv-cut img').first().attr('src'),image+'w1280/landscape.jpg');
    enter('[data-episode="2"]');pick('▶');
    assert.equal(played[0].url,media+'2.mp4');assert.equal(played[0].episode,2);assert.equal(played[0].season,1);
  }finally{app.close();}
}
function seasonTabs(mode,lite){
  const app=newApp(mode,'tvTabs',o=>{
    // Season 2 is backed by a catalogue range, not by TMDB alone.
    if(o.q){
      o.ok('<div><a class="short-img" href="/100-demo.html">'+o.q+'</a><b>2023 · 1-3 сезон</b></div>');
      return true;
    }
    if(o.path.endsWith('demo.html')){o.ok('<iframe src="https://hdvbua.pro/embed/1"></iframe>');return true;}
    if(o.path==='/embed/1'){
      o.ok('file:'+JSON.stringify([7,1,3].map(s=>({title:'Сезон '+s,folder:[1,2].map(n=>({title:'Серія '+n,file:media+s+'-'+n+'.mp4'}))}))));
      return true;
    }
  },{...base,seasons:[{season_number:1},{season_number:2},{season_number:3},{season_number:7}]});
  const {$,w,prefs,enter,pick,played}=app;
  try{
    if(lite){
      prefs.svitlo_beta_lite_mode=true;
      Object.defineProperty(w,'innerWidth',{value:390});
      Object.defineProperty(w,'innerHeight',{value:844});
    }
    app.open();
    const check=n=>{
      assert.equal($('.sv-season-bar').css('display'),'flex');
      assert.equal($('.sv-season-bar .sv-tabs').attr('role'),'tablist');
      assert.deepEqual($('.sv-tabs [role=tab]').toArray().map(e=>$(e).text()),['Сезон 1','Сезон 2','Сезон 3','Сезон 7']);
      assert.equal($('.sv-tabs .sv-on').attr('data-season'),String(n));
      assert.equal($('.sv-tabs [aria-selected=true]').length,1);
      assert.equal($('.sv-tabs [aria-selected=true]').attr('data-season'),String(n));
      assert.equal($('.sv-tile').length,2);
      assert.match($('.sv-tile .sv-meta').first().text(),new RegExp('Сезон '+n+' ·'));
    };
    check(1);
    // Remote up/right, select and return down to the episode grid.
    app.move('up');
    assert.equal(app.focus.getAttribute('data-season'),'1');
    app.move('right');
    assert.equal(app.focus.getAttribute('data-season'),'2');
    const before=$('.sv-tile').first()[0],beforeCalls=app.calls.length;
    $(app.focus).trigger('hover:enter');
    assert.equal($('.sv-tile').length,2);
    assert.equal($('.sv-tile').first()[0],before);
    assert.equal($('.sv-tabs .sv-on').attr('data-season'),'1');
    assert($('.sv-tabs [data-season="2"]').hasClass('sv-season-unknown'));
    assert.match(app.menu.title,/Сезон 2$/);
    assert.equal(app.calls.length,beforeCalls);
    assert.equal(played.length,0);
    app.menu.onBack();
    assert.equal(app.focus.getAttribute('data-season'),'2');
    app.move('right');
    assert.equal(app.focus.getAttribute('data-season'),'3');
    $(app.focus).trigger('hover:enter');
    check(3);
    app.move('up');app.move('right');
    assert.equal(app.focus.getAttribute('data-season'),'7');
    $(app.focus).trigger('hover:enter');
    check(7);
    enter('[data-episode="2"]');pick('▶');
    assert.equal(played[0].season,7);assert.equal(played[0].episode,2);
    assert.equal(played[0].url,media+'7-2.mp4');
    assert.equal(prefs.svitlo_beta_season_553133,7);
  }finally{app.close();}
}
function problemTabs(mode){
  const app=newApp(mode,'tvTabs',o=>{
    if(o.path.endsWith('demo.html')){o.ok('<iframe src="https://hdvbua.pro/embed/1"></iframe>');return true;}
    if(o.path==='/embed/1'){o.fail(403);return true;}
  },base);
  try{
    app.open();
    assert.equal(app.$('.sv-season-bar,[role=tablist],[role=tab]').length,0);
    assert.equal(app.$('.sv-problem').length,1);
    assert.equal(app.$('.sv-seasons').css('display'),'flex');
  }finally{app.close();}
}
function resumeNext(mode){
  const app=fixture(mode,'tvLayout',base);
  try{
    const {$,w,enter,pick,played}=app;
    w.Lampa.Timeline.view=hash=>({hash,percent:hash.endsWith('_1_1')?95:0,updated:hash.endsWith('_1_1')?10:0});
    app.open();
    assert.equal($('.sv-resume').attr('data-episode'),'2');
    assert.equal($('.sv-tabs [role=tab][aria-selected=true]').text(),'Сезон 1');
    assert.equal($('.sv-tile').length,2);assert.equal(played.length,0);
    enter('.sv-resume');pick('▶');assert.equal(played[0].episode,2);
  }finally{app.close();}
}
function translationsMenu(mode){
  const app=fixture(mode,'tvLayout',base);
  try{
    const {w,enter,pick}=app,requests=[];
    w.Lampa.Api={sources:{tmdb:{get:(path,params,ok,fail)=>requests.push({path,ok,fail})}}};
    app.open();
    assert.equal(requests.length,0);
    enter('.sv-source');pick('Альтернативні назви');
    assert.equal(requests.length,0);
    pick('Назви з TMDB');
    assert.equal(requests.length,1);
    assert.equal(requests[0].path,'tv/553133/translations');
    requests[0].ok({id:553133,translations:[{iso_639_1:'en',data:{name:'Original fixture'}}]});
    assert.equal(app.menu.title,'Назви TMDB');assert.equal(app.menu.items[0].title,'Original fixture');
    app.menu.onBack();
    pick('Назви з TMDB');assert.equal(requests.length,1);
    assert.equal(app.menu.items[0].title,'Original fixture');
    assert.equal(app.played.length,0);
  }finally{app.close();}
}
assert(!beta.includes('sv-single'));
assert.match(beta,/\.sv-season-bar\{position:sticky;top:0;z-index:3;display:flex/);

assert.match(beta,/\.sv-cut\{position:relative;overflow:hidden;padding-bottom:56\.25%/);
assert.match(beta,/\.sv-tile\{display:block;position:relative;width:25%/);
assert.match(beta,/\.sv-tile\{width:50%/);
for(const mode of ['web','android']){
  for(const variant of ['normal','lite','resume','done','missing']){
    movie(mode,variant);console.log('PASS shared movie tile',mode,variant);
  }
  series(mode);console.log('PASS shared episode tile',mode);
  resumeNext(mode);console.log('PASS resume next episode',mode);
  translationsMenu(mode);console.log('PASS explicit TMDB titles menu',mode);
  for(const lite of [false,true]){seasonTabs(mode,lite);console.log('PASS season tabs and remote navigation',mode,lite?'lite portrait':'normal');}
  problemTabs(mode);console.log('PASS season tabs unavailable',mode);
}

// Separate catalogue rows can describe different seasons of the same series.
// Metadata-only season tabs must not manufacture a playable episode.
for(const mode of ['web','android'])for(const lite of [false,true]){
  const label='Тест швидкості';
  const app=newApp(mode,'tvSeparate',o=>{
    if(o.q){
      o.ok([1,2].map(n=>'<div><a class="short-img" href="/'+n+'-demo.html">'+label+'</a><span>2023 · '+n+' сезон</span></div>').join(''));
      return true;
    }
    const n=Number((o.path.match(/^\/(\d+)-demo\.html$/)||[])[1]);
    if(n){o.ok('<iframe src="https://hdvbua.pro/embed/'+n+'"></iframe>');return true;}
    const e=Number((o.path.match(/^\/embed\/(\d+)$/)||[])[1]);
    if(e){o.ok('file:"'+media+'season'+e+'.mp4"');return true;}
  },{...base,number_of_seasons:3});
  try{
    app.prefs.svitlo_beta_lite_mode=lite;
    app.open();
    const {$,enter,pick,played}=app;
    assert.deepEqual($('.sv-tabs [data-season]').toArray().map(e=>e.getAttribute('data-season')),['1','2'],$('.sv-note').text());
    assert.equal($('[data-season="3"]').length,0,'metadata alone must not add a tab');
    const calls=app.calls.length;
    enter('[data-season="2"]');assert.equal($('.sv-tile').length,1);
    assert.equal($('.sv-tabs [aria-selected=true]').attr('data-season'),'1');
    assert.equal(app.calls.length,calls,'metadata navigation is not a network request');
    assert.match(app.menu.title,/Сезон 2$/);
    assert.equal(app.menu.items.filter(r=>r.subtitle==='Сезон 2 · заявлено в каталозі').length,1);
    pick('UASerials');
    assert.equal($('.sv-tabs [aria-selected=true]').attr('data-season'),'2');
    assert.equal($('.sv-tile').length,1);
    enter('.sv-tile');pick('▶');
    assert.equal(played[0].season,2);
    assert.equal(played[0].url,media+'season2.mp4');
    assert(!app.calls.some(o=>o.path==='/3-demo.html'));
    console.log('PASS season-specific catalogue selection',mode,lite?'lite':'normal');
  }finally{app.close();}
}


// Synthetic, already-returned playlists: grouping and playback identify
// the same seasons for long, short and flat explicit labels. No live sites.
for(const mode of ['web','android'])for(const lite of [false,true]){
  for(const variant of ['short','flat','storedMissing','ordinal','dash','spacedDash','underscore','dot']){
    const seasons=variant==='storedMissing'?[1,3]:[1,7,9];
    const ep=(sn,n,flat)=>({title:flat?'S'+String(sn).padStart(2,'0')+'E0'+n:'Серія '+n,file:media+sn+'-'+n+'.mp4'});
    const data=variant==='flat'?seasons.flatMap(sn=>[1,2].map(n=>ep(sn,n,true))):
      seasons.map(sn=>({title:sn===1?'Season 1':sn===7?({ordinal:sn+'-й сезон',dash:'Сезон-'+sn,spacedDash:'Сезон - '+sn,underscore:'Сезон_'+sn,dot:'Сезон.'+sn}[variant]||'S07'):sn+' сезон',folder:[1,2].map(n=>ep(sn,n,false))}));
    const app=newApp(mode,'tvSeasonNotation',o=>{
      if(o.path.endsWith('demo.html')){o.ok('<iframe src="https://hdvbua.pro/embed/1"></iframe>');return true;}
      if(o.path==='/embed/1'){o.ok('file:'+JSON.stringify(data));return true;}
    },{...base,number_of_seasons:9});
    try{
      const {$,enter,pick,played,prefs}=app;
      prefs.svitlo_beta_lite_mode=lite;
      if(variant==='storedMissing')prefs.svitlo_beta_season_553133=7;
      app.open();
      if(variant==='storedMissing'){
        assert.equal($('.sv-tabs [aria-selected=true]').attr('data-season'),'1');
        assert.equal($('.sv-tile').length,2);
        assert.match($('.sv-note').text(),/Сезон 7 не підтверджено.*Показано сезон 1/);
        assert.equal(prefs.svitlo_beta_season_553133,7);
        assert.equal($('[data-season="7"]').length,0,'missing stored season stays out of playable tabs');
        enter('.sv-opts');pick('Сезони з картки');pick('Сезон 7');
        assert.equal($('.sv-tile').length,2);
        assert.match(app.menu.title,/Сезон 7$/);
        app.menu.onBack();
        enter('[data-season="3"]');
      }else{
        for(const sn of [1,7,9])assert(!$('[data-season="'+sn+'"]').hasClass('sv-season-unknown'));
        enter('[data-season="7"]');
      }
      const sn=variant==='storedMissing'?3:7;
      assert.equal($('.sv-tabs [aria-selected=true]').attr('data-season'),String(sn));
      assert.equal($('.sv-tile').length,2);
      enter('[data-episode="2"]');pick('▶');
      assert.equal(played[0].season,sn);
      assert.equal(played[0].episode,2);
      assert.equal(played[0].url,media+sn+'-2.mp4');
      assert.equal(app.playlist.length,2);
      assert(app.playlist.every(x=>x.season===sn),'never mix seasons in the episode playlist');
      console.log('PASS explicit season labels and no empty view',mode,lite?'lite':'normal',variant);
    }finally{app.close();}
  }
}


// Coverage picks the fullest default voice, while an explicit selection
// continues to take priority. Nested episode folders are transposed only
// when they have explicit episode labels.
for(const mode of ['web','android'])for(const layout of ['voice-first','episode-first']){
  const voice=['English','UA','Дубляж UA'];
  const file=(v,n)=>media+'track-'+v+'-'+n+'.mp4';
  const direct=(v,n)=>({title:'Серія '+n,file:file(v,n)});
  const data=layout==='voice-first'?voice.map((v,i)=>({title:v,folder:(i===0?[1,2]:i===1?[1]:[1,2,3]).map(n=>direct(i,n))})):
    [1,2,3].map(n=>({title:'Серія '+n,folder:voice.map((v,i)=>({title:v,file:file(i,n)})).filter((v,i)=>i===2||(i===0&&n<=2)||(i===1&&n===1))}));
  const app=newApp(mode,'tvVoiceCoverage',o=>{
    if(o.path.endsWith('demo.html')){o.ok('<iframe src="https://hdvbua.pro/embed/1"></iframe>');return true;}
    if(o.path==='/embed/1'){o.ok('file:'+JSON.stringify([{title:'Сезон-7',folder:data}]));return true;}
  },{...base,number_of_seasons:9});
  try{
    const {$,enter,pick,played}=app;app.open();
    assert.equal($('.sv-tabs [aria-selected=true]').attr('data-season'),'7');
    assert.equal($('.sv-tile').length,3);
    assert.match($('.sv-voice').text(),/Дубляж UA/);
    enter('.sv-voice');pick('UA'); // first matching row is the incomplete UA
    assert.equal($('.sv-tile').length,1);
    enter('.sv-voice');pick('Дубляж UA');
    assert.equal($('.sv-tile').length,3);
    enter('[data-episode="2"]');pick('▶');
    assert.equal(played[0].season,7);assert.equal(played[0].episode,2);
    assert.equal(played[0].url,file(2,2));assert.equal(app.playlist.length,3);
    assert(app.playlist.every(x=>x.season===7));
    console.log('PASS coverage and explicit voice selection',mode,layout);
  }finally{app.close();}
}

// Only existing, explicit season navigation is exercised. No live request.
for(const mode of ['web','android'])for(const failure of ['http','empty']){
  let attempts=0;
  const route='/serials/demo/sezon-2/';
  const app=newApp(mode,'ufSeasonRetry',o=>{
    if(o.path==='/serials/demo/'){
      o.ok('<a href="'+route+'">Сезон 2</a>');return true;
    }
    if(o.path===route){
      attempts++;
      if(attempts===1){
        if(failure==='http')o.fail(503);else o.ok('<p>Немає серій</p>');
      }else o.ok('<a href="/serials/demo/season-2-episode-1/">Серія 1</a>');
      return true;
    }
  },{...base,number_of_seasons:2});
  try{
    const {$,enter}=app;app.open();
    assert.equal(attempts,1);assert.equal($('.sv-tile').length,0);
    assert.match($('.sv-note').text(),/Вибери сезон ще раз/);
    enter('[data-season="2"]');
    assert.equal(attempts,2);assert.equal($('.sv-tile').length,1);
    assert.equal($('.sv-tabs [aria-selected=true]').attr('data-season'),'2');
    assert.equal($('.sv-note').text().includes('Завантажую серії'),false);
    console.log('PASS explicit retry after season failure',mode,failure);
  }finally{app.close();}
}


// Keep the 750-entry memory limit visible instead of silently truncating.
for(const mode of ['web','android']){
  const data=[{title:'Серія 1',file:media+'1.mp4'},...Array(749).fill(''),{title:'Серія 2',file:media+'2.mp4'}];
  const app=newApp(mode,'tvBoundedPlaylist',o=>{
    if(o.path.endsWith('demo.html')){o.ok('<iframe src="https://hdvbua.pro/embed/1"></iframe>');return true;}
    if(o.path==='/embed/1'){o.ok('file:'+JSON.stringify([{title:'Сезон 1',folder:data}]));return true;}
  },base);
  try{
    app.open();
    assert.equal(app.$('.sv-tile').length,1);
    assert.match(app.$('.sv-note').text(),/Список обмежено для захисту пам/);
    console.log('PASS visible bounded playlist warning',mode);
  }finally{app.close();}
}

// Separate badges, localized homonyms and aggregate/individual season pages.
for(const mode of ['web','android'])for(const variant of ['dark','nocturne','mob','stored','denied']){
  const mob=['mob','stored','denied'].includes(variant);
  const name=mob?'Земля Гангстерів':'Пітьма';
  const original=mob?'MobLand':variant==='nocturne'?'Nocturne':'Dark';
  const row=(n,label,alt,s,ep)=>'<div class="short-cols"><a class="short-img" href="/'+n+'-show.html">'+
    '<img alt="'+label+'"><div class="short-label short-label-level-1">'+s+' сезон</div>'+
    (ep?'<div class="short-label short-label-level-2">'+ep+' серія з 10</div>':'')+
    '</a><div class="th-title">'+label+'</div><div class="th-title-oname">'+alt+'</div></div>';
  const result=mob?row(2,'Гангстерленд 2',original,'2',10)+row(1,'Гангстерленд',original,'1-2',10):
    row(2,name,'Nocturne','1',7)+row(1,name,'Dark','1-3',0);
  const app=newApp(mode,'tvBadges',o=>{
    if(o.q)o.ok(result);
    else if(o.host==='uaserials.my')o.ok('<iframe src="https://hdvbua.pro/embed/'+o.path[1]+'"></iframe>');
    else if(mob&&o.path==='/embed/1')o.fail(variant==='denied'?403:404);
    else if(variant==='dark')o.ok('file:'+JSON.stringify([1,2,3].map(sn=>({title:'Сезон '+sn,folder:[
      {title:'Серія 1',file:media+sn+'-1.mp4'},{title:'Серія 2',file:media+sn+'-2.mp4'}]}))));
    else o.ok('file:'+JSON.stringify([{title:'Серія '+(mob?10:7),file:media+'episode.mp4'}]));
    return true;
  },{name,original_name:original,first_air_date:mob?'2025':variant==='nocturne'?'2026':'2017',number_of_seasons:mob?2:variant==='nocturne'?1:3});
  try{
    const {$,enter,pick,played}=app;
    if(variant==='stored')app.prefs.svitlo_beta_season_553133=1;
    app.open();
    const pages=app.calls.filter(o=>!o.q&&o.host==='uaserials.my').map(o=>o.path);
    assert.deepEqual(pages,variant==='mob'?['/1-show.html','/2-show.html']:variant==='nocturne'?['/2-show.html']:['/1-show.html']);
    if(['denied','stored'].includes(variant)){
      assert.equal($('.sv-tile').length,0);
      assert.match($('.sv-note').text(),variant==='denied'?/403/:/404/);
    }else{
      const sn=mob?2:variant==='dark'?3:1;
      const ep=mob?10:variant==='dark'?2:7;
      assert.deepEqual($('[data-season]').toArray().map(el=>Number(el.dataset.season)),variant==='dark'?[1,2,3]:[sn]);
      if(variant==='dark'){
        enter('.sv-source');pick('Інші збіги');
        assert(app.menu.items.some(x=>x.subtitle.includes('Nocturne')&&x.subtitle.includes('Інша оригінальна назва')));
        app.menu.onBack();app.menu.onBack();enter('[data-season="3"]');
      }
      enter('[data-episode="'+ep+'"]');pick('▶');
      assert.equal(played[0].season,sn);assert.equal(played[0].episode,ep);
      assert(app.playlist.every(x=>x.season===sn));
    }
    console.log('PASS separate original names and season/episode labels',mode,variant);
  }finally{app.close();}
}

// The local title can be correct even if Lampa's original points to
// a different production. Check the one matching season range on its page.
for(const mode of ['web','android'])for(const variant of ['match','wrongYear','wrongId','wrongPage','wrongRange']){
  const row=(id,alt,seasons)=>'<div><a class="short-img" href="/'+id+'-show.html"><img alt="Пітьма">'+
    '<span class="short-label short-label-level-1">'+seasons+' сезон</span></a><div class="th-title-oname">'+alt+'</div></div>';
  const html='<title>Серіал Пітьма'+(variant==='wrongRange'?' 1-3 сезон':'')+'</title><link rel="canonical" href="https://uaserials.my/'+(variant==='wrongPage'?1:2)+'-show.html">'+
    '<div class="short-header"><h1><span itemprop="name">Пітьма</span></h1><div class="oname">Nocturne</div>'+
    '<a data-text="imdb" href="https://imdb.com/title/tt1234567/"></a></div>'+
    '<div class="short-list"><a href="/year/">'+(variant==='wrongYear'?2017:2026)+'</a></div>'+
    '<iframe src="https://hdvbua.pro/embed/2"></iframe>';
  const app=newApp(mode,'tvSeriesYear',o=>{
    if(o.q)o.ok(row(1,'Dark','1-3')+row(2,'Nocturne','1'));
    else if(o.host==='uaserials.my')o.ok(html);
    else o.ok('file:'+JSON.stringify(Array.from({length:7},(_,n)=>({title:'Серія '+(n+1),file:media+(n+1)+'.mp4'}))));
    return true;
  },{name:'Пітьма',original_name:'Dark',first_air_date:'2026-11-01',number_of_seasons:1,number_of_episodes:10,
    imdb_id:variant==='wrongId'?'tt9876543':''});
  try{
    app.open();
    assert.deepEqual(app.calls.filter(o=>o.host==='uaserials.my'&&!o.q).map(o=>o.path),['/2-show.html']);
    if(variant==='match'){
      assert.deepEqual(app.$('[data-season]').toArray().map(e=>e.dataset.season),['1']);
      assert.equal(app.$('.sv-tile').length,7);
      app.enter('[data-episode="7"]');app.pick('▶');
      assert.equal(app.played[0].season,1);assert.equal(app.played[0].episode,7);
    }else{
      assert.equal(app.$('.sv-tile').length,0);
      assert(!app.calls.some(o=>o.host==='hdvbua.pro'));
    }
    console.log('PASS homonymous series and verified year',mode,variant);
  }finally{app.close();}
}

for(const mode of ['web','android'])for(const variant of ['total','range','path','overLimit']){
  const list='<div><a class="short-img" href="/100-'+(variant==='path'?'season-2':'demo')+'.html" data-year="2025" '+
    (variant==='range'?'':'data-seasons="2"')+'><img alt="Земля Гангстерів">'+
    (variant==='range'?'<span class="short-label">1–2 сезон</span>':'')+'</a><div class="th-title-oname">MobLand</div></div>';
  const app=newApp(mode,'tvCount',o=>{
    if(o.q)o.ok(list);
    else if(o.host==='uaserials.my')o.ok('<iframe src="https://hdvbua.pro/embed/1"></iframe>');
    else o.ok('file:'+JSON.stringify((variant==='overLimit'?[2,7]:[2]).map(sn=>({
      title:(variant==='path'?'':'S0'+sn+' ')+'Серія 1',file:media+sn+'.mp4'
    }))));
    return true;
  },{name:'Земля Гангстерів',original_name:'MobLand',first_air_date:'2025',number_of_seasons:2});
  try{
    app.open();
    assert.deepEqual(app.$('[data-season]').toArray().map(e=>e.dataset.season),['2'],app.$('.sv-note').text());
    app.enter('.sv-tile');app.pick('▶');
    assert.equal(app.played[0].season,2);
    assert.equal(app.played[0].url,media+'2.mp4');
    console.log('PASS no manufactured season 1 or out-of-range season',mode,variant);
  }finally{app.close();}
}
for(const mode of ['web','android']){
  const app=newApp(mode,'ufLazy',o=>{
    if(o.q)return;
    if(o.path==='/serials/demo/')o.ok('<a href="/serials/demo/sezon-1/">1</a><a href="/serials/demo/season-2-episode-1/">1</a>');
    else o.ok('<a href="/serials/demo/season-1-episode-3/">3</a>');
    return true;
  },{number_of_seasons:2});
  try{
    app.open();
    assert.equal(app.$('[aria-selected=true]').attr('data-season'),'2');
    assert.equal(app.$('.sv-tile').length,1);
    assert(!app.calls.some(o=>o.path.endsWith('/sezon-1/')));
    app.enter('[data-season="1"]');
    assert.equal(app.$('.sv-tile').attr('data-episode'),'3');
    console.log('PASS lazy season one stays selectable without blank initial grid',mode);
  }finally{app.close();}
}
