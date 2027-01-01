// Performance options: synthetic catalogue/player fixtures only.
'use strict';
const assert=require('node:assert/strict');
const {newApp}=require('./test-speed.cjs');
const media='https://media.example.org/',title='Тест швидкості';
const movie='file:"[1080p]'+media+'full.mp4,[720p]'+media+'low.mp4"';
const page='<iframe src="https://hdvbua.pro/embed/1"></iframe>';
function checkEngine(mode,choice,bridge,quiet=true,motion=true){
  const a=newApp(mode,'native',o=>{
    if(o.path.endsWith('demo.html')){o.ok(page);return true;}
    if(o.path==='/embed/1'){o.ok(movie);return true;}
  });
  try{
    if(mode==='android'&&bridge)a.w.AndroidJS.openPlayer=()=>{};
    if(choice)a.prefs.svitlo_beta_play_engine=choice;
    a.prefs.svitlo_beta_quiet_playback=quiet;
    a.prefs.svitlo_beta_no_motion=motion;
    const setting=k=>a.settings.find(x=>x.param.name==='svitlo_beta_'+k).param;
    assert.deepEqual(Object.keys(setting('play_engine').values),['lampa','android']);
    assert.equal(setting('play_engine').default,'lampa');
    assert.equal(setting('quiet_playback').default,true);
    assert.equal(setting('no_motion').default,true);
    a.open();assert.equal(a.$('.sv-screen').hasClass('sv-no-motion'),motion);
    assert.match(a.$('style').text(),/sv-no-motion.*animation:none!important/);
    a.enter('.sv-tile');a.pick('720');
    const expected=mode==='android'&&choice==='android'&&bridge?'android':'lampa';
    assert.equal(a.played[0].launch_player,expected);
    assert.equal(a.played[0].url,media+'low.mp4');
    assert.equal(a.played[0].quality['1080p'],media+'full.mp4');
    if(expected==='android'){
      assert.equal(a.playlist,undefined);
      assert(!a.prefs.svitlo_beta_last,'Native launch is not confirmed playback');
      a.enter('.sv-opts');a.pick('Джерела й діагностика');
      assert.match(a.menu.items.find(x=>x.title.endsWith('UASerials')).subtitle,/Android.*не підтверджено/);
    }else assert.equal(a.playlist[0],a.played[0]);
  }finally{a.close();}
}
function checkQuiet(mode,quiet){
  let late,catalogues=0;
  const a=newApp(mode,'native',o=>{
    if(o.host==='eneyida.tv'&&o.q){
      catalogues++;
      if(catalogues===1)late=o;
      else o.ok('<a class="short_title" href="/film/200-test.html">'+title+'</a><b>2023</b>');
      return true;
    }
    if(o.path.endsWith('demo.html')){o.ok(page);return true;}
    if(o.path==='/embed/1'){o.ok(movie);return true;}
  });
  try{
    a.prefs.svitlo_beta_en=true;
    a.prefs.svitlo_beta_web_player=true;
    a.prefs.svitlo_beta_titles=JSON.stringify([{key:'tmdb_movie_553133_2023',site:'us'}]);
    if(!quiet)a.prefs.svitlo_beta_quiet_playback=false;
    a.open();assert(late);assert(a.$('.sv-tile').length);
    a.enter('.sv-tile');a.pick('720');assert.equal(a.played.length,1);
    assert.equal(!!late.net.cancelled,quiet);
    const calls=a.calls.length;
    late.ok('<a class="short_title" href="/film/200-test.html">'+title+'</a><b>2023</b>');
    assert.equal(a.played.length,1);assert.equal(a.calls.length,calls);
    a.enter('.sv-source');
    if(quiet){
      assert(a.menu.items.some(x=>x.title==='Продовжити пошук'));
      a.pick('Продовжити пошук');assert.equal(catalogues,2);
    }else assert(!a.menu.items.some(x=>x.title==='Продовжити пошук'));
  }finally{a.close();}
}
function checkSwitch(){
  const a=newApp('android','native',o=>{
    if(o.path.endsWith('demo.html')){o.ok(page);return true;}
    if(o.path==='/embed/1'){o.ok(movie);return true;}
  });
  try{
    a.w.AndroidJS.openPlayer=()=>{};
    const player=a.w.Lampa.Player,play=player.play;
    let sticky='lampa';
    player.runas=mode=>{sticky=mode;};
    player.play=item=>{if(sticky)item.launch_player=sticky;play(item);};
    const progress=new Map();
    a.w.Lampa.Timeline.view=hash=>({hash,percent:progress.get(hash)||0,handler(p){progress.set(hash,p);}});
    a.prefs.svitlo_beta_play_engine='android';
    a.open();a.enter('.sv-tile');a.pick('720');assert.equal(a.played[0].launch_player,'android');assert.equal(sticky,'');
    // Simulate a position reported by the host app. No position is inferred on launch.
    assert.equal(a.played[0].timeline.percent,0);
    a.played[0].timeline.handler(37);
    sticky='android';a.prefs.svitlo_beta_play_engine='lampa';
    a.enter('.sv-tile');a.pick('720');assert.equal(a.played[1].launch_player,'lampa');
    assert.equal(a.played[1].timeline.hash,a.played[0].timeline.hash);
    assert.equal(a.played[1].timeline.percent,37);
  }finally{a.close();}
}
function checkLateProbe(mode){
  let late;
  const a=newApp(mode,'native',o=>{
    if(o.path.endsWith('demo.html')){o.ok(page+'<iframe src="https://hdvbua.pro/embed/2"></iframe>');return true;}
    if(o.path==='/embed/1'){o.ok(movie);return true;}
    if(o.path==='/embed/2'){late=o;return true;}
  });
  try{
    a.open();assert(late);assert(a.$('.sv-tile').length);
    a.enter('.sv-tile');a.pick('720');assert.equal(a.played.length,1);
    assert(late.net.cancelled);
    const calls=a.calls.length;late.ok(movie);
    assert.equal(a.calls.length,calls);assert.equal(a.played.length,1);
    assert.equal(a.$('.sv-voice').length,0);
  }finally{a.close();}
}
function checkNativePlaylist(){
  const a=newApp('android','tvNative',o=>{
    if(o.path.endsWith('demo.html')){o.ok(page);return true;}
    if(o.path==='/embed/1'){
      o.ok('file:'+JSON.stringify([{title:'Сезон 1',folder:[1,2].map(n=>({title:'Серія '+n,file:media+n+'.mp4'}))}]));return true;
    }
  });
  try{
    a.w.AndroidJS.openPlayer=()=>{};a.prefs.svitlo_beta_play_engine='android';
    a.open();a.enter('[data-episode="2"]');a.pick('▶');
    const item=a.played[0];assert.equal(item.url,media+'2.mp4');assert.equal(item.launch_player,'android');
    assert.equal(item.playlist.map(x=>x.episode).join(','),'1,2');
    assert.equal(new Set(item.playlist.map(x=>x.timeline.hash)).size,2);
    assert.notEqual(item.playlist[1],item);assert.doesNotThrow(()=>JSON.stringify(item));
    assert(item.playlist.every(x=>typeof x.url==='string'&&typeof x.error==='undefined'&&!x.playlist));
    assert.equal(a.playlist,undefined);
  }finally{a.close();}
}
const cases=[
  ['default internal',()=>checkEngine('android',undefined,true)],
  ['native Android',()=>checkEngine('android','android',true)],
  ['legacy bridge fallback',()=>checkEngine('android','android',false)],
  ['browser fallback',()=>checkEngine('web','android',false)],
  ['animation toggle off',()=>checkEngine('android','lampa',true,false,false)],
  ['resolved native playlist',checkNativePlaylist],
  ['switch Android back to Lampa',checkSwitch],
  ...['web','android'].map(mode=>[mode+' cancel late probe',()=>checkLateProbe(mode)]),
  ...['web','android'].flatMap(mode=>[true,false].map(q=>[mode+' quiet '+q,()=>checkQuiet(mode,q)]))
];
for(const [name,test] of cases){try{test();console.log('PASS lite',name);}catch(e){console.error('FAIL lite',name,e);process.exitCode=1;}}

// A user may choose a different playback engine for just this launch without
// changing the saved default. Only devices with the native bridge offer Android.
function perLaunchEngine(mode,bridge,desired){
  const a=newApp(mode,'native',o=>{
    if(o.path.endsWith('demo.html')){o.ok(page);return true;}
    if(o.path==='/embed/1'){o.ok(movie);return true;}
  });
  try{
    if(mode==='android'&&bridge)a.w.AndroidJS.openPlayer=()=>{};
    a.prefs.svitlo_beta_play_engine='lampa';
    a.open();a.enter('.sv-tile');
    const row=a.menu.items.find(i=>i.title.startsWith('Плеєр ·'));
    assert.equal(!!row,mode==='android'&&bridge);
    if(row){
      const calls=a.calls.length;
      a.pick('Плеєр ·');a.pick(desired==='android'?'Android':'Lampa');
      assert.equal(a.calls.length,calls,'switching engine must not cause more network requests');
    }
    a.pick('720');
    assert.equal(a.played[0].launch_player,mode==='android'&&bridge?desired:'lampa');
    assert.equal(a.prefs.svitlo_beta_play_engine,'lampa');
    assert.equal(a.played[0].url,media+'low.mp4');
  }finally{a.close();}
}
function distinctPlayers(mode){
  const a=newApp(mode,'native',o=>{
    if(o.path.endsWith('demo.html')){o.ok(page+'<iframe src="https://hdvbua.pro/embed/2"></iframe>');return true;}
    if(o.path==='/embed/1'||o.path==='/embed/2'){
      const id=o.path.endsWith('/1')?1:2;
      o.ok('file:'+JSON.stringify([{title:'Українська',folder:[{title:'Фільм',file:media+'voice'+id+'.mp4'}]}]));return true;
    }
  });
  try{
    a.open();a.enter('.sv-tile');
    const calls=a.calls.length;
    a.pick('Інші плеєри та озвучення');
    const choices=a.menu.items;
    assert(choices.some(i=>i.title.includes('Плеєр 1')));
    assert(choices.some(i=>i.title.includes('Плеєр 2')));
    assert.equal(new Set(choices.map(i=>i.title)).size,choices.length);
    a.pick('Плеєр 2');
    assert.equal(a.calls.length,calls);
    a.enter('.sv-tile');a.pick('▶');
    assert.equal(a.played[0].url,media+'voice2.mp4');
  }finally{a.close();}
}
for(const [name,test] of [
  ['per-launch android',()=>perLaunchEngine('android',true,'android')],
  ['per-launch lampa',()=>perLaunchEngine('android',true,'lampa')],
  ['per-launch legacy',()=>perLaunchEngine('android',false,'lampa')],
  ['per-launch web',()=>perLaunchEngine('web',false,'lampa')],
  ['distinct players web',()=>distinctPlayers('web')],
  ['distinct players android',()=>distinctPlayers('android')]
]){
  try{test();console.log('PASS lite',name);}catch(e){console.error('FAIL lite',name,e);process.exitCode=1;}
}

// Catalogue queue: deferred responses reveal real concurrency and late callbacks.
function queueLimit(mode,lite,earlyCancel){
  const waiting=[];
  const a=newApp(mode,'native',o=>{
    if(o.q){waiting.push(o);return true;}
    assert.fail('An empty/denied catalogue must not start a player');
  },{original_title:'Alternative title'});
  try{
    for(const id of ['en','kl','kt','au','uf'])a.prefs['svitlo_beta_'+id]=true;
    a.prefs.svitlo_beta_lite_mode=lite;
    const limit=lite?2:3;
    a.open();
    assert.equal(waiting.length,limit,'catalogue concurrency');
    if(earlyCancel){
      a.back();
      waiting.slice().forEach(o=>{assert(o.net.cancelled);o.fail(403);});
      assert.equal(waiting.length,limit,'no queued requests after closing');
      return;
    }
    waiting[0].fail(403);
    assert.equal(waiting.length,limit+1,'release one slot after 403');
    waiting[1].fail(429);
    assert.equal(waiting.length,limit+2,'release one slot after 429');
    for(let i=2;i<waiting.length;i++)waiting[i].fail(503);
    assert.equal(waiting.length,6);
    assert.equal(new Set(waiting.map(o=>o.host)).size,6,'do not retry denied catalogues or rate limits');
    assert(!a.played.length);
    if(!a.menu)a.enter('.sv-opts');
    if(a.menu?.items.some(x=>x.title==='Джерела й діагностика'))a.pick('Джерела й діагностика');
    assert(a.menu.items.some(x=>/HTTP 403.*Доступ відхилено/.test(x.subtitle)));
    assert(a.menu.items.some(x=>/HTTP 429.*Ліміт запитів/.test(x.subtitle)));
  }finally{a.close();}
}
function liteQuality(mode,cap,ask){
  const a=newApp(mode,'native',o=>{
    if(o.path.endsWith('demo.html')){o.ok(page);return true;}
    if(o.path==='/embed/1'){
      o.ok('file:"[2160p]'+media+'4k.mp4,[1080p]'+media+'full.mp4,[720p]'+media+'low.mp4"');return true;
    }
  },{backdrop_path:'/example.jpg'});
  try{
    a.prefs.svitlo_beta_lite_mode=true;
    a.prefs.svitlo_beta_lite_height=cap;
    a.prefs.svitlo_beta_ask=ask;
    a.prefs.svitlo_beta_no_motion=false;
    a.prefs.svitlo_beta_quiet_playback=false;
    a.open();
    assert(a.$('.sv-screen').hasClass('sv-no-motion'));
    assert.match(a.$('.sv-art').attr('src'),/w780/);
    a.enter('.sv-tile');
    if(ask){
      assert.match(a.menu.items.find(x=>x.title.startsWith('▶')).subtitle,new RegExp('Lite · '+cap+'p'));
      a.pick('▶');
    }
    assert.equal(a.played[0].url,media+(cap==='720'?'low':'full')+'.mp4');
  }finally{a.close();}
}
for(const mode of ['web','android']){
  for(const lite of [false,true])for(const cancel of [false,true]){
    try{queueLimit(mode,lite,cancel);console.log('PASS queue',mode,lite,cancel);}
    catch(e){console.error('FAIL queue',mode,lite,cancel,e);process.exitCode=1;}
  }
  for(const cap of ['720','1080'])for(const ask of [false,true]){
    try{liteQuality(mode,cap,ask);console.log('PASS lite quality',mode,cap,ask);}
    catch(e){console.error('FAIL lite quality',mode,cap,ask,e);process.exitCode=1;}
  }
}
// Cropped HLS: the physical height is not the quality class. Simulate Lampa's
// numeric default overriding the chosen URL, and fatal recovery from a rendition.
function wideLite(mode,cap,ask){
  const a=newApp(mode,'native',o=>{
    if(o.path.endsWith('demo.html')){o.ok(page);return true;}
    if(o.path==='/embed/1'){o.ok('file:"'+media+'master.m3u8"');return true;}
    if(o.path==='/master.m3u8'){
      o.ok('#EXTM3U\n#EXT-X-STREAM-INF:RESOLUTION=2560x1072\nqhd.m3u8\n#EXT-X-STREAM-INF:RESOLUTION=1920x640\nfhd.m3u8\n#EXT-X-STREAM-INF:RESOLUTION=1280x534\nhd.m3u8\n#EXT-X-STREAM-INF:RESOLUTION=1024x432\nlow.m3u8');
      return true;
    }
  });
  try{
    const player=a.w.Lampa.Player,original=player.play;
    player.getUrlQuality=formats=>formats[Object.keys(formats).find(k=>parseInt(k,10)===1072)]||'';
    player.play=item=>{const forced=item.quality&&player.getUrlQuality(item.quality);if(forced)item.url=forced;original(item);};
    a.prefs.svitlo_beta_lite_mode=true;a.prefs.svitlo_beta_lite_height=cap;a.prefs.svitlo_beta_ask=ask;
    a.open();a.enter('.sv-tile');
    if(ask){
      assert.equal(a.menu.items.find(x=>x.title.startsWith('▶')).subtitle,'Lite · '+cap+'p');
      a.pick('▶');
    }
    const item=a.played[0];
    assert.equal(item.url,media+(cap==='720'?'hd':'fhd')+'.m3u8');
    assert.equal(item.quality['Якість 1440p · 2560×1072'],media+'qhd.m3u8');
    const changes=[];
    item.error(item,u=>changes.push(u));item.error(item,u=>changes.push(u));
    assert.deepEqual(changes,cap==='720'?[media+'low.m3u8']:[media+'hd.m3u8',media+'low.m3u8']);
  }finally{a.close();}
}
for(const mode of ['web','android'])for(const cap of ['720','1080'])for(const ask of [false,true]){
  try{wideLite(mode,cap,ask);console.log('PASS wide Lite',mode,cap,ask);}
  catch(e){console.error('FAIL wide Lite',mode,cap,ask,e);process.exitCode=1;}
}

function quietQueue(mode){
  let blocked=[];
  const a=newApp(mode,'native',o=>{
    if(o.q&&o.host!=='uaserials.my'){blocked.push(o);return true;}
    if(o.path.endsWith('demo.html')){o.ok(page);return true;}
    if(o.path==='/embed/1'){o.ok(movie);return true;}
  });
  try{
    for(const id of ['en','kl','kt','au','uf'])a.prefs['svitlo_beta_'+id]=true;
    a.prefs.svitlo_beta_lite_mode=true;
    a.prefs.svitlo_beta_quiet_playback=false;
    a.prefs.svitlo_beta_web_player=true;
    a.prefs.svitlo_beta_titles=JSON.stringify([{key:'tmdb_movie_553133_2023',site:'us'}]);
    a.open();
    assert.equal(blocked.length,2);
    assert(a.$('.sv-tile').length);
    a.enter('.sv-tile');a.pick('▶');
    assert.equal(a.played.length,1);
    const count=a.calls.length;
    blocked.slice().forEach(o=>{assert(o.net.cancelled);o.fail(403);});
    assert.equal(a.calls.length,count,'late callback must not activate a queued catalogue');
    a.enter('.sv-opts');a.pick('Джерела й діагностика');
    assert(a.menu.items.filter(r=>/Зупинено перед відтворенням/.test(r.subtitle)).length>=4);
  }finally{a.close();}
}
for(const mode of ['web','android']){
  try{quietQueue(mode);console.log('PASS queue playback cancellation',mode);}
  catch(e){console.error('FAIL queue playback cancellation',mode,e);process.exitCode=1;}
}

// Maximum-quality mode is independent of source order and global numeric
// player defaults. It only uses explicit returned renditions; HLS masters
// with separate audio must remain intact.
function fullQuality(mode,kind,ask){
  const a=newApp(mode,'native',o=>{
    if(o.path.endsWith('demo.html')){o.ok(page);return true;}
    if(o.path==='/embed/1'){
      o.ok(kind==='direct'||kind==='adaptive'?'file:"[480p]'+media+'low.mp4,[2160p]'+media+'4k.mp4,[720p]'+media+'hd.mp4"':'file:"'+media+'master.m3u8"');
      return true;
    }
    if(o.path==='/master.m3u8'){
      const separate=kind==='audio'?'#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="ua",LANGUAGE="uk",URI="ua.m3u8"\n':kind==='subtitles'?'#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="ua",LANGUAGE="uk",URI="ua.m3u8"\n':'';
      o.ok('#EXTM3U\n'+separate+'#EXT-X-STREAM-INF:RESOLUTION=1920x1080\nfull.m3u8\n#EXT-X-STREAM-INF:RESOLUTION=3840x1600\nwide4k.m3u8\n#EXT-X-STREAM-INF:RESOLUTION=1280x720\nhd.m3u8');
      return true;
    }
  });
  try{
    const player=a.w.Lampa.Player,original=player.play;
    player.getUrlQuality=formats=>formats[Object.keys(formats).find(k=>parseInt(k,10)===720)]||'';
    player.play=item=>{const forced=item.quality&&player.getUrlQuality(item.quality);if(forced)item.url=forced;original(item);};
    assert.equal(a.settings.find(x=>x.param.name==='svitlo_beta_quality_policy').param.default,'max');
    a.prefs.svitlo_beta_ask=ask;
    if(kind==='adaptive')a.prefs.svitlo_beta_quality_policy='adaptive';
    a.open();a.enter('.sv-tile');
    if(ask){
      const auto=a.menu.items.find(x=>x.title.startsWith('▶'));
      if(kind==='direct'||kind==='hls')assert.match(auto.subtitle,/Максимальна · 4K/);
      a.pick('▶');
    }
    const item=a.played[0];assert(item);
    const expected={direct:'4k.mp4',hls:'wide4k.m3u8',audio:'master.m3u8',subtitles:'master.m3u8',adaptive:'hd.mp4'}[kind];
    assert.equal(item.url,media+expected);
    if(kind==='audio'||kind==='subtitles')assert(!item.quality);
    if(kind==='direct'||kind==='hls'){
      assert(Object.values(item.quality).includes(media+expected));
      const changed=[];
      for(let i=0;i<3;i++)item.error(item,url=>changed.push(url));
      assert.deepEqual(changed,(kind==='direct'?['hd.mp4','low.mp4']:['full.m3u8','hd.m3u8']).map(x=>media+x));
    }
  }finally{a.close();}
}
function fullPlaylist(mode){
  const a=newApp(mode,'tvNative',o=>{
    if(o.path.endsWith('demo.html')){o.ok(page);return true;}
    if(o.path==='/embed/1'){
      o.ok('file:'+JSON.stringify([{title:'Сезон 1',folder:[
        {title:'Серія 1',file:'[480p]'+media+'1-low.mp4,[2160p]'+media+'1-4k.mp4'},
        {title:'Серія 2',file:'[720p]'+media+'2-low.mp4,[1080p]'+media+'2-full.mp4'}
      ]}]));return true;
    }
  });
  try{
    a.open();a.enter('[data-episode="1"]');a.pick('▶');
    assert.equal(a.played[0].url,media+'1-4k.mp4');
    assert.deepEqual(Array.from(a.playlist,x=>x.url),[media+'1-4k.mp4',media+'2-full.mp4']);
  }finally{a.close();}
}
for(const mode of ['web','android']){
  for(const kind of ['direct','hls','audio','subtitles','adaptive'])for(const ask of [false,true]){
    fullQuality(mode,kind,ask);console.log('PASS maximum quality',mode,kind,ask);
  }
  fullPlaylist(mode);console.log('PASS maximum playlist',mode);
}
