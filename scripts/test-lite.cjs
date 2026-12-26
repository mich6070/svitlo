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
    a.prefs.svitlo_beta_play_engine='android';
    a.open();a.enter('.sv-tile');a.pick('720');assert.equal(a.played[0].launch_player,'android');assert.equal(sticky,'');
    sticky='android';a.prefs.svitlo_beta_play_engine='lampa';
    a.enter('.sv-tile');a.pick('720');assert.equal(a.played[1].launch_player,'lampa');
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
