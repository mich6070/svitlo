// Exercise both Lampa transports with offline fixtures. No real player requests.
'use strict';
const assert = require('node:assert/strict');
const {JSDOM} = require('jsdom');
const {newApp,beta} = require('./test-speed.cjs');
const movies=JSON.parse(beta.match(/var filmIndex = (\[[\s\S]*?\n  \]);/)[1]);
const sample=t=>({id:+t.tmdb,source:'tmdb',media_type:'movie',title:t.label.split(' / ')[0],original_title:t.alt.split(' / ')[0],release_date:t.year+'-01-01'});
const wild=movies.find(t=>t.tmdb==='791523');
const media='https://media.example.org/';
const direct='file:"[1080p]'+media+'full.mp4,[720p]'+media+'low.mp4"';
function check(mode,name,test){
  try{test();console.log('PASS',mode,name);}
  catch(e){console.error('FAIL',mode,name,e);process.exitCode=1;}
}
function run(mode,t,scenario){
  const app=newApp(mode,'movie',o=>{
    if(o.host==='uafilm.online'){
      o.ok('<a href="/movie/sample"><h3>Диволіс</h3><span>Movie 2026</span></a>');return true;
    }
  },sample(t));
  const {$,prefs,enter,played,pick,pending}=app;
  prefs.svitlo_beta_us=false;
  prefs.svitlo_beta_uf=true;
  prefs.svitlo_beta_ua=true;
  prefs.svitlo_beta_titles=JSON.stringify([{key:'tmdb_movie_'+t.tmdb+'_2026',site:'ua'}]);
  prefs.svitlo_beta_last='ua';
  if(scenario==='instant')prefs.svitlo_beta_ask=false;
  try {
    app.open();
    const tiles=$('.sv-film-option');
    assert.equal(tiles.length,t.players.length,$('.sv-note').text());
    assert.equal(tiles[0],app.focus,'initial focus');
    assert.equal(tiles.first().find('.sv-name').text(),'Дивитися фільм');
    if(tiles.length===2){
      assert.match(tiles.last().text(),/субтитрами/);
      assert.equal(tiles.last().find('.sv-num').text(),'CC');
      app.move('right');assert.equal(app.focus,tiles[1]);
      app.move('left');assert.equal(app.focus,tiles[0]);
    }
    assert.equal($('iframe,.sv-watch,.sv-single').length,0);
    assert(!app.calls.some(o=>o.host==='zetvideo.net'||o.host==='uafix.net'));
    assert.equal(played.length,0);
    enter('.sv-film-option');
    const first=pending[0];
    assert(first&&first.host==='zetvideo.net'&&first.path==='/vod/'+t.players[0]);
    assert.equal(pending.length,1);
    if(scenario==='stop'){
      app.menu.onBack();first.ok(direct);assert.equal(played.length,0);assert.equal(app.focus,tiles[0]);return;
    }
    if(scenario==='exit'){
      app.back();first.ok(direct);assert.equal(played.length,0);return;
    }
    if(scenario==='player401'||scenario==='playerAuth'){
      if(scenario==='player401')first.fail(401);
      else first.ok('<div class="player-message">Для перегляду увійдіть в обліковий запис</div>');
      assert.match(app.menu.title,/Потрібна авторизація/);
      assert(app.menu.items.some(x=>x.title==='Відкрити UAFlix'));
      assert(!app.menu.items.some(x=>x.title.includes('Вбудований')));
      assert.equal(played.length,0);assert.equal(pending.length,1);return;
    }
    if(scenario==='denied'||scenario==='unsupported'||scenario==='trailer'){
      if(scenario==='denied')first.fail(403);
      else if(scenario==='unsupported')first.ok('<iframe src="https://example.org/watch"></iframe>');
      else first.ok('file:'+JSON.stringify([{title:'Трейлер',file:media+'preview.mp4'}]));
      assert.equal(played.length,0);assert.equal($('iframe').length,0);
      assert.match(app.menu.title,scenario==='denied'?/403/:/не надало потоку/);
      if(scenario!=='denied')return;
      assert.equal(pending.length,1);
      pick('субтитрами');
      assert.equal(pending[1].path,'/vod/'+t.players[1]);
      pending[1].ok('file:"'+media+'cc.mp4"');pick('▶');
      assert.equal(played[0].url,media+'cc.mp4');
    } else if(scenario==='hls'||scenario==='wideHls'){
      first.ok('file:"'+media+'master.m3u8"');
      assert.equal(pending[1].path,'/master.m3u8');
      const wide=scenario==='wideHls';
      pending[1].ok(('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080\nhi.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=1280x720\nmid.m3u8').replace('1920x1080',wide?'3840x1600':'1920x1080').replace('1280x720',wide?'1920x800':'1280x720'));
      pick(wide?'4K':'1080');assert.equal(played[0].url,media+'hi.m3u8');
      if(wide){
        assert.equal(played[0].quality['Якість 4K · 3840×1600'],media+'hi.m3u8');
        assert.equal(played[0].quality['Якість 1080p · 1920×800'],media+'mid.m3u8');
      }
    } else {
      first.ok(direct);
      if(scenario!=='instant'){pick('720');assert.equal(played[0].url,media+'low.mp4');}
      assert(Object.values(played[0].quality).includes(media+'full.mp4'));
    }
    assert.equal(played.length,1);assert.equal(app.playlist.length,1);
    assert.equal(played[0].episode,undefined);assert.equal(played[0].season,undefined);
    assert.equal(played[0].timeline.hash,'svitlo_beta__'+t.tmdb+'_2026-01-01_0_');
    assert.equal($('iframe').length,0);
    assert(!JSON.stringify(prefs).includes(media));
  } finally { app.close(); }
}
assert.equal(wild.players.length,2);
for(const mode of ['web','android']){
  for(const t of movies)check(mode,'movie '+t.tmdb,()=>run(mode,t,'quality'));
  for(const scenario of ['instant','denied','unsupported','trailer','exit','stop','hls','wideHls','player401','playerAuth']){
    check(mode,'movie '+scenario,()=>run(mode,wild,scenario));
  }
}

check('guard','movie identity and source preferences',()=>{
  const dom=new JSDOM('',{runScripts:'outside-only'}),w=dom.window,prefs={};
  try {
    w.Lampa={Storage:{get:(k,d)=>prefs[k]??d}};
    w.eval(beta.replace('  boot();','  Lampa=w.Lampa; w.audit={filmPage,filmTabs,sites};'));
    const c=sample(wild),{filmPage,filmTabs,sites}=w.audit,uf=sites.find(s=>s.id==='uf');
    const match=(patch={},q=c.title)=>filmPage(uf,{...c,...patch},q);
    const r=match();
    assert(r&&r.filmChoices.length===2);
    assert(match({},'Wildwood'));assert(match({},'Дика Пуща'));
    assert(match({id:undefined,imdb_id:wild.imdb}));
    for(const patch of [{id:99},{imdb_id:'tt1000000'},{id:undefined},{release_date:'1999'},{release_date:''},
      {media_type:'tv'},{source:'other'},{title:'Нова історія',original_title:'New Story'}])assert(!match(patch),JSON.stringify(patch));
    assert(!match({},'Інший фільм'));
    prefs.svitlo_beta_uf=false;assert(!match());
    prefs.svitlo_beta_uf=true;prefs.svitlo_beta_host_uf='custom.example.org';assert(!match());
    delete prefs.svitlo_beta_host_uf;
    const tabs=html=>filmTabs(r,html,c);
    const film='<title>Диволіс (2026)</title><link rel="canonical" href="'+r.href+'"><h1 id="ftitle">Диволіс</h1>'+
      '<div class="tabs-sel"><i class="tabs-link">Фільм</i><i class="tabs-link">Трейлер</i></div>'+
      '<div class="tabs-b video-box"><iframe data-src="https://zetvideo.net/vod/1"></iframe></div>'+
      '<div class="tabs-b video-box"><iframe src="https://zetvideo.net/vod/2"></iframe></div>'+
      '<aside><iframe src="https://zetvideo.net/vod/3"></iframe></aside>';
    assert.equal(tabs(film).length,1);assert(tabs(film)[0].link.endsWith('/1'));
    assert.equal(tabs(film.replace('2026','2003')).length,0);
    assert.equal(tabs(film.replace(r.href,'https://uafix.net/films/different/')).length,0);
    assert.equal(tabs(film.replace('zetvideo.net','unknown.example.org')).length,0);
    assert.equal(tabs(film.replaceAll('Диволіс','Інша казка')).length,0);
  } finally { w.close(); }
});

for(const mode of ['web','android'])for(const scenario of ['valid','remake','ambiguous','denied','locked','noMedia','navLogin']){
  check(mode,'catalogue '+scenario,()=>{
    const title='Тестова стрічка',href='/films/sample-film-2025/';
    const entry='<a class="vi-img" href="'+href+'"><div class="vi-title">'+title+'</div></a>';
    const app=newApp(mode,'movie',o=>{
      if(o.q){o.ok(entry+(scenario==='ambiguous'?entry.replace('sample-film','other') : ''));return true;}
      if(o.path===href){
        if(scenario==='denied'){o.fail(403);return true;}
        o.ok('<title>'+title+' (фільм '+(scenario==='remake'?'2001':'2025')+')</title>'+
          '<link rel="canonical" href="https://uafix.net'+href+'"><h1 id="ftitle">'+title+'</h1>'+
          '<div class="tabs-sel"><b class="tabs-link">Дивитись онлайн</b></div>'+
          '<div class="tabs-b video-box">'+(scenario==='locked'?'Для перегляду потрібна реєстрація. Увійдіть до облікового запису.':scenario==='noMedia'?'Відео відсутнє':(scenario==='navLogin'?'Для перегляду реєстрація не потрібна. ':'')+'<iframe src="https://zetvideo.net/vod/1"></iframe>')+'</div>'+
          (scenario==='navLogin'?'<nav>Увійти або зареєструватися</nav>':''));
        return true;
      }
    },{id:521241,title,release_date:'2025',media_type:'movie'});
    try{
      app.prefs.svitlo_beta_us=false;app.prefs.svitlo_beta_uf=true;
      app.open();
      assert.equal(app.calls.filter(x=>x.host==='zetvideo.net').length,0);
      assert.equal(app.calls.filter(x=>x.path===href).length,scenario==='ambiguous'?0:1);
      assert.equal(app.$('.sv-film-option').length,['valid','navLogin'].includes(scenario)?1:0);
      if(scenario==='locked'||scenario==='noMedia'){
        assert.match(app.$('.sv-note').text(),/UAFlix.*1 з 1/);
        if(scenario==='locked'){
          assert.match(app.$('.sv-note').text(),/Потрібна авторизація/);
          assert.equal(app.$('.sv-switch').text(),'Відкрити UAFlix');
          assert.match(app.$('.sv-note').text(),/Сесія браузера не передається/);
        }else{
          assert.doesNotMatch(app.$('.sv-note').text(),/Потрібна авторизація/);
          assert.equal(app.$('.sv-switch').text(),'Джерела й діагностика');
        }
        assert.equal(app.played.length,0);assert.equal(app.$('iframe').length,0);return;
      }
      if(['valid','navLogin'].includes(scenario)){
        app.enter('.sv-film-option');app.pending[0].ok(direct);app.pick('720');
        assert.equal(app.played[0].url,media+'low.mp4');
      }
    }finally{app.close();}
  });
}

// Filmix is a catalogue source: no playback URL is inferred or fetched from /play/.
for(const mode of ['web','android'])for(const scenario of ['match','alias','short','wrongYear','blocked','noPaste','fallback','legacy','unsafe']){
  check(mode,'filmix '+scenario,()=>{
    const title='Довженко. Перший погляд',original='Dovzhenko: First Look',href='https://filmix.gg/play/188149';
    const queries=[],opened=[];
    const app=newApp(mode,'movie',o=>{
      if(o.host==='filmix.gg'){
        if(o.q){
          queries.push(o.q);
          if(scenario==='blocked'||scenario==='noPaste'){o.fail(403);return true;}
          const row={title:scenario==='alias'?original:title,year:scenario==='wrongYear'?2001:2026,link:scenario==='legacy'?'/filmy/188149-example.html':scenario==='unsafe'?'https://other.example.org/play/188149':href};
          o.ok(JSON.stringify({posts:(scenario==='alias'&&o.q===title)||(scenario==='short'&&o.q!=='Довженко')?[]:[row]}));return true;
        }
        assert.fail('Filmix detail/player requested during catalogue search');
      }
      if(o.host==='kinotron.tv'&&scenario==='fallback'){
        if(o.q)o.ok('<a class="th-in" href="/filmy/1-test.html">'+title+'</a><span>2026</span>');
        else o.ok('<h1>'+title+'</h1><p>Відео відсутнє</p>');
        return true;
      }
      assert.fail('unexpected request '+o.host+' '+o.path);
    },{id:1483101,title,original_title:original,release_date:'2026',media_type:'movie'});
    try{
      app.prefs.svitlo_beta_us=false;app.prefs.svitlo_beta_fm=true;
      app.prefs.svitlo_beta_kt=scenario==='fallback';
      let paste;
      app.w.Lampa.Input={edit:(options,cb)=>paste=cb};
      app.w.open=url=>opened.push(url);
      app.open();
      assert.equal(queries[0],title);
      assert.equal(app.played.length,0);assert.equal(app.$('iframe,.sv-tile').length,0);
      if(scenario==='alias')assert.deepEqual(queries,[title,original]);
      if(scenario==='short')assert.deepEqual(queries,[title,original,'Довженко']);
      if(['match','alias','short','legacy','fallback'].includes(scenario)){
        assert.match(app.$('.sv-note').text(),/Filmix.*(картка|Картка|знайдена)/);
        assert.equal(app.$('.sv-switch').text(),'Відкрити Filmix');
        assert.deepEqual(opened,[]);
        app.enter('.sv-switch');assert.deepEqual(opened,[scenario==='legacy'?'https://filmix.gg/filmy/188149-example.html':href]);
      }else if(scenario==='noPaste'){
        app.enter('.sv-source');
        assert(!app.menu.items.some(x=>/Вставити|адресу картки/i.test(x.title)));
        app.pick('Filmix · пошук');
        assert(!app.menu.items.some(x=>/Вставити|адресу картки/i.test(x.title)));
        const before=queries.length;
        app.pick('Змінити запит');assert(typeof paste==='function');paste(href);
        assert.equal(queries.length,before);assert.deepEqual(opened,[]);
      }else if(scenario==='wrongYear'||scenario==='unsafe'||scenario==='blocked'){
        assert.equal(app.$('.sv-switch').length,0);
        assert(!app.$('.sv-note').text().includes('Картка Filmix знайдена'));
        if(scenario==='blocked'){
          assert.match(app.$('.sv-note').text(),/Filmix · каталог недоступний \(HTTP 403\)/);
          app.enter('.sv-opts');app.pick('Джерела й діагностика');
          assert.match(app.menu.items.find(x=>x.title.endsWith('Filmix')).subtitle,/403/);
          assert.equal(queries.length,1);
        }
      }
      assert.equal(app.played.length,0);
    }finally{app.close();}
  });
}

// Report the catalogue denial and suppress unrelated edition-labelled movies.
for(const mode of ['web','android'])check(mode,'filmix catalogue denial with noise',()=>{
  const title='Довженко. Перший погляд',original='Dovzhenko: First Look',queries=[],open=[];
  const app=newApp(mode,'movie',o=>{
    assert(o.q,'detail requests must not run on unrelated results');
    queries.push([o.host,o.q]);
    if(o.host==='filmix.gg'){o.fail(403);return true;}
    if(o.host==='kinotron.tv'){
      o.ok('<a class="th-in" href="/filmy/100-example.html">Чорна Діра [Режисерська версія]</a><span>2000</span>');return true;
    }
    assert.fail('unexpected request '+o.host);
  },{id:1483101,title,original_title:original,release_date:'2026',media_type:'movie',alternative_titles:{titles:[{title:'Режисерська версія',iso_3166_1:'UA'}]}});
  try{
    app.prefs.svitlo_beta_us=false;app.prefs.svitlo_beta_fm=true;app.prefs.svitlo_beta_kt=true;
    let paste;app.w.Lampa.Input={edit:(opts,cb)=>paste=cb};app.w.open=u=>open.push(u);
    app.open();
    assert.match(app.$('.sv-note').text(),/Сторонні результати приховано.*Filmix.*403/);
    assert.equal(app.$('.sv-tile').length,0);assert.equal(app.played.length,0);
    assert(!queries.some(x=>x[1]==='Режисерська версія'));
    assert.equal(queries.filter(x=>x[0]==='filmix.gg').length,1);
    app.enter('.sv-source');assert(!app.menu.items.some(x=>/Чорна Діра|Інші збіги/.test(x.title)));
    assert.match(app.menu.items.find(x=>x.title==='Filmix · пошук').subtitle,/403/);
    assert(!app.menu.items.some(x=>/Вставити|адресу картки/i.test(x.title)));
    app.menu.onBack();assert.equal(app.$('.sv-switch').length,0);
    assert.equal(paste,undefined);assert.deepEqual(open,[]);
    assert.equal(app.played.length,0);
  }finally{app.close();}
});

// Partial title search must compare complete words, not fragments inside them.
// Retain plausible sequels in the manual picker, never select them automatically.
for(const mode of ['web','android'])check(mode,'whole-word catalogue matching',()=>{
  const app=newApp(mode,'movie',o=>{
    assert(o.q,'partial titles must not request a detail page');
    assert.equal(o.host,'kinotron.tv');
    const titles=['Лісник','Rainforest','Ліс 2','Темний ліс'];
    o.ok(titles.map((title,i)=>'<div><a class="th-in" href="/filmy/'+(900+i)+'-sample.html">'+title+'</a><span>2023</span></div>').join(''));
    return true;
  },{id:99999999,title:'Ліс',original_title:'Forest',release_date:'2023',media_type:'movie'});
  try{
    app.prefs.svitlo_beta_us=false;
    app.prefs.svitlo_beta_kt=true;
    app.open();
    assert.equal(app.played.length,0);
    assert.equal(app.$('.sv-tile').length,0);
    app.enter('.sv-source');
    const titles=Array.from(app.menu.items,x=>x.title);
    assert(!titles.includes('Лісник'),'substring in a longer Ukrainian word');
    assert(!titles.includes('Rainforest'),'substring in a longer English word');
    assert(titles.includes('Ліс 2'),'plausible sequel should remain manual');
    assert(titles.includes('Темний ліс'),'whole word match should remain manual');
  }finally{app.close();}
});

// HTML5 markup on a supported player can provide the same native streams as
// the JSON file field. Nothing from a returned page is evaluated or embedded.
function htmlMovie(mode,scenario){
  const app=newApp(mode,'movie',()=>{},sample(wild));
  const {prefs,enter,played,pick,pending,$}=app;
  prefs.svitlo_beta_us=false;prefs.svitlo_beta_uf=true;
  try{
    app.open();enter('.sv-film-option');
    const first=pending[0];
    if(scenario.startsWith('invalid')){
      first.ok('<video src="'+media+'a.m3u8?token=A&amp;v=1"></video>');
      assert.equal(pending[1].path,'/a.m3u8');
      if(scenario==='invalidHTML')pending[1].ok('<html><form>Sign in</form></html>');
      else pending[1].fail(Number(scenario.slice(7)));
      assert.match(app.menu.title,scenario==='invalidHTML'?/плейлист/:new RegExp(scenario.slice(7)));
      assert(!played.length);assert(!app.menu.items.some(x=>/Відтворити|браузер|Вбудований/.test(x.title)));
      pick('субтитрами');pending[2].ok('<video src="'+media+'cc.webm"></video>');pick('▶');
      assert.equal(played[0].url,media+'cc.webm');return;
    }
    const ignored='<video title="Трейлер"><source src="'+media+'short.mp4"></video>'+
      '<video src="'+media+'preview.mp4"></video><video src="http://example.org/unsafe.mp4"></video>'+
      '<video src="https://example.org/watch?next=file.mp4"></video><video src="blob:example"></video>'+
      '<video data-drm="true" src="'+media+'locked.mp4"></video><script>window.untrusted=true</script>';
    const film='<video controls><source size="1080" src="'+media+'film.mp4?key=A&amp;v=1">'+
      '<source data-quality="720p" src="'+media+'small.mp4">'+
      '<track label="UK" src="'+media+'uk.vtt"><track kind="chapters" src="'+media+'notes.vtt">'+
      '<track label="Other" src="https://other.example.net/a.vtt"></video>';
    if(scenario==='bad'||scenario==='two'){
      first.ok(ignored+(scenario==='two'?film+film:''));
      assert.match(app.menu.title,/не надало потоку/);assert.equal(pending.length,1);assert(!played.length);return;
    }
    first.ok(ignored+film+(scenario==='preferJSON'?'<script>var cfg={'+direct+'};</script>':''));
    assert(!app.menu.items.some(row=>/браузер|плеєр тут/i.test(row.title)));
    pick('720');
    assert.equal(played.length,1);assert.equal(played[0].launch_player,'lampa');
    assert.equal(pending.length,1);assert.equal($('iframe,video').length,0);assert(!app.w.untrusted);
    if(scenario==='preferJSON'){assert.equal(played[0].url,media+'low.mp4');return;}
    assert.equal(played[0].url,media+'small.mp4');assert.equal(played[0].quality['1080p'],media+'film.mp4?key=A&v=1');
    assert.equal(played[0].subtitles.length,1);assert.equal(played[0].subtitles[0].label,'UK');
    assert.equal(played[0].subtitles[0].url,media+'uk.vtt');assert(!JSON.stringify(prefs).includes(media));
  }finally{app.close();}
}
for(const mode of ['web','android']){
  for(const scenario of ['video','bad','two','preferJSON','invalidHTML','invalid403','invalid404','invalid410']){
    check(mode,'HTML5 '+scenario,()=>htmlMovie(mode,scenario));
  }
  check(mode,'catalogue HTML5 sources',()=>{
    const app=newApp(mode,'movie',o=>{
      if(o.path.endsWith('demo.html')){
        o.ok('<video title="trailer"><source src="/bad.mp4"></video>'+
          '<video><source src="https://other.example.org/wrong.mp4" size="2160">'+
          '<source src="/good.mp4" label="1080p"><source src="/lite.mp4" label="720p">'+
          '<track src="/captions.vtt" srclang="uk"></video>');return true;
      }
    });
    try{
      app.open();app.enter('.sv-tile');app.pick('720');
      const item=app.played[0];
      assert.equal(item.url,'https://uaserials.my/lite.mp4');
      assert.equal(item.quality['1080p'],'https://uaserials.my/good.mp4');
      assert.equal(item.quality['2160p'],undefined);assert.equal(item.subtitles[0].label,'uk');
      assert(!app.pending.length);
    }finally{app.close();}
  });
}

for(const mode of ['web','android'])for(const scenario of ['blocked','brokenHls','remake','disabled']){
  check(mode,'next exact film '+scenario,()=>{
    const title=movies.find(t=>t.tmdb==='1117898');
    const app=newApp(mode,'movie',o=>{
      if(o.host==='ashdi.vip'||(o.net.url&&new URL(o.net.url).searchParams.has('embed'))){
        o.ok('<video src="'+media+'film.mp4"></video>');return true;
      }
      if(o.host==='uafilm.online'&&(o.q||o.path==='/search')){
        o.ok('<a href="/movie/sample"><h3>Кіт у капелюсі</h3><span>Movie '+(scenario==='remake'?'2003':'2026')+'</span></a>');return true;
      }
      if(o.host==='uafilm.online'){
        o.ok('<iframe src="https://ashdi.vip/vod/123"></iframe>');return true;
      }
    },sample(title));
    const {prefs,pending,enter,pick,played}=app;
    prefs.svitlo_beta_us=false;prefs.svitlo_beta_uf=true;prefs.svitlo_beta_ua=true;
    try{
      app.open();enter('.sv-film-option');
      if(scenario==='disabled')prefs.svitlo_beta_ua=false;
      if(scenario==='brokenHls'){
        pending[0].ok('file:"'+media+'failed.m3u8"');pending[1].ok('<html>not a playlist</html>');
      }else pending[0].fail(403);
      assert(!played.length);
      if(scenario==='disabled'||scenario==='remake'){
        assert(!app.calls.some(o=>o.host==='ashdi.vip'));
        assert(!app.menu.items.some(i=>i.title.includes('Перевірити · UAFilm')));return;
      }
      assert.equal(app.$('.sv-source span').text(),'UAFilm','continue to next exact source automatically');
      enter('.sv-tile');pick('▶');assert.equal(played[0].url,media+'film.mp4');
      assert.equal(played[0].launch_player,'lampa');assert(!app.$('iframe').length);
    }finally{app.close();}
  });
}
