// Offline integration tests. Requires jsdom 24, jquery 3 and acorn 8.
// All catalogues, responses and Lampa interfaces are fixtures. No external calls.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const read=name=>fs.readFileSync(path.join(__dirname,'../docs',name),'utf8');
const beta=read('beta.js'), stable=read('ua.js');
require('acorn').parse(beta,{ecmaVersion:5});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const screens=['filmResume','filmDone','filmBadges','subtitles','hlsUk','hlsSubs','voiceMemory','voiceSeasonMemory','voiceReorder','voiceRecovery','voiceMissing','otherCard','remember','rememberDisabled','forget','seasonProgress'];
async function test(web,scenario){
  const dom=new JSDOM('<div id="page"><div class="buttons--container"><div class="view--torrent"></div></div></div>',{runScripts:'outside-only',url:'https://lampa.example.org/'});
  const w=dom.window, $=w.$=require('jquery')(w);
  w.appready=true;
  let menu,view,late,keys,play,opened;
  const events=[],components={},prefs={svitlo_beta_web_player:true},requests=[],pages=[];
  const card={title:'Фільм для тесту',original_title:'Test film',release_date:'2026-02-03'};
  card.source='tmdb';card.id=4321;card.imdb_id='tt1234567';
  const ui=screens.includes(scenario), series=/^voice|^season/.test(scenario);
  let rerun=false;
  if(series)Object.assign(card,{name:card.title,original_name:card.original_title,media_type:'tv',first_air_date:card.release_date});
  const ku=scenario.startsWith('ku');
  if(scenario==='fast'){prefs.svitlo_beta_ask='false';prefs.svitlo_beta_quality_policy='adaptive';}
  if(scenario==='kuDisabled')prefs.svitlo_beta_ku='false';
  const first='klonua.com',second='uaserials.my';
  for(const id of ['kt','ua','en','uf','uk','au','at','fm','eu'])prefs['svitlo_beta_'+id]='false';
  prefs.svitlo_beta_last='kl';
  if(scenario==='noReserve')prefs.svitlo_beta_reserve='false';
  if(scenario==='disabled')prefs.svitlo_beta_us='false';
  if(scenario==='legacyDisabled'){
    prefs.svitlo_ua_us='false';
    prefs.svitlo_ua_host_us='other.invalid';
  }
  const autoKu=scenario.startsWith('autoKu');
  if(!autoKu)prefs.svitlo_beta_ku_auto='false';
  if(autoKu){
    prefs.svitlo_beta_ku_auto='true';prefs.svitlo_beta_last='ku';
    if(scenario==='autoKuOff')prefs.svitlo_beta_ku='false';
    if(scenario==='autoKuTV'){card.media_type='tv';card.original_name=card.original_title;}
  }
  if(scenario==='uaExtra'||scenario==='uaError')prefs.svitlo_beta_ua='true';
  if(scenario==='ukShape'){prefs.svitlo_beta_uk='true';prefs.svitlo_beta_last='uk';}
  function respond(raw,ok,fail){
    const u=new URL(raw),h=u.searchParams.get('site')||u.hostname;
    const q=u.searchParams.get('title')||u.searchParams.get('story');
    requests.push([h,q]);
    if(h==='uafilm.online'){
      if(scenario==='uaError')return fail(403);
      const title=u.searchParams.get('q')||q;
      if(title===card.title)return ok('<p>None</p>');
      assert.equal(title,card.original_title);
      return ok('<a href="/movie/test-film"><h3>'+card.title+'</h3><span>2026</span></a>');
    }
    if(h==='uakino.best'){
      if(q)return ok('<div class="item expand-link grid-items__item"><a href="/film/33-item.html" class="item__title link">'+card.title+'</a><span class="item__year">2026</span></div>');
      return ok('<iframe src="https://hdvbua.pro/embed/1234"></iframe>');
    }
    if(h==='kinoukr.tv'){
      assert.equal(q,null);
      const uri=u.searchParams.get('path')||u.pathname;
      if(uri==='/content/')return ok('<a href="/42-test.html" class="short-title">'+card.title+'</a>');
      assert.equal(uri,'/42-test.html');
      return ok('<title>Фільм '+card.title+' 2026</title><h1>'+card.title+'</h1><div class="sd-line"><a href="/xfsearch/year/2026/">'+(scenario==='kuYear'||scenario==='autoKuYear'?2010:2026)+'</a></div><div class="fplayer"><iframe src="https://ashdi.vip/vod/1"></iframe></div>');
    }
    if(h==='ashdi.vip')return scenario==='kuFallback'||scenario==='reserveFrame'?fail(403):ok('file:"https://media.example.org/42.mp4"');
    if(q){
      assert([first,second].includes(h));
      if(scenario==='cacheFailure'&&h===first)return fail(403);
      if(scenario==='original' && q===card.title)return ok('<p>Nothing</p>');
      const label=scenario==='rightId'?'Назва іншою мовою':scenario==='partial'?card.title+' 2':q;
      const y=scenario==='remake'?2010:scenario==='unknown'?'':2026;
      const part=h===first?'card-link__style':'short-img';
      const attrs=scenario==='wrongId'?'data-tmdb-id="1234"':scenario==='wrongImdb'?'data-imdb-id="tt7654321"':scenario==='rightId'?'data-imdb-id="tt1234567"':'';
      const html='<a '+attrs+' class="'+part+'" href="/'+(series?'serialy':'filmy')+'/111-test.html">'+label+'</a><span>'+y+'</span>';
      if(['slow','back','cancel','late'].includes(scenario)&&h===(scenario==='slow'?first:second)&&q===card.title){
        late=()=>ok(html);return;
      }
      return ok(html);
    }
    if(h===first||h===second){
      pages.push(h);
      if(scenario==='reserveFrame')return h===first?ok('<iframe src="https://ashdi.vip/vod/1"></iframe>'):fail(403);
      if(h===first&&(!ui||!rerun))return fail(403);
      return ok('<iframe src="https://hdvbua.pro/embed/1234"></iframe>');
    }
    if(h==='hdvbua.pro'&&ui){
      const media='https://media.example.org/';
      const formats='[720p]'+media+'a.mp4,[2160p]'+media+'b.mp4,[1080p]'+media+'c.mp4';
      if(series){
        const folder=[{title:'Серія 1',file:media+'start.mp4'},{title:'S03E06',file:formats}];
        const voices=['Dual · Aquaman','Українська · Дубляж'].map(title=>({title,folder}));
        if(scenario==='voiceMissing')voices[1].folder=folder.slice(0,1);
        if(scenario==='voiceRecovery')voices[1].folder=[
          {title:'Серія 1',file:'[1080p]'+media+'ua1.mp4,[720p]'+media+'ua1lo.mp4'},
          {title:'S03E06',file:'[1080p]'+media+'ua6.mp4 or '+media+'ua6mirror.mp4,[720p]'+media+'ua6lo.mp4'}
        ];
        if(rerun&&scenario==='voiceReorder')voices.unshift({title:'Студія 2',folder});
        const seasons=[{title:'Сезон 3',folder:voices}];
        if(scenario==='voiceSeasonMemory')seasons.push(
          {title:'Сезон 4',folder:[voices[0]]},
          {title:'Сезон 5',folder:[voices[0],voices[1]]});
        return ok('file:'+JSON.stringify(seasons));
      }
      if(scenario.startsWith('hls'))return ok('file:"'+media+'master.m3u8"');
      if(scenario==='filmBadges'||scenario==='subtitles'){
        const title=scenario==='subtitles'?'Klon UA · Dual · Українські субтитри':'[UA] Дубляж';
        return ok('file:'+JSON.stringify([{title,file:formats}]));
      }
      return ok('file:"'+media+'film.mp4"');
    }
    if(h==='media.example.org'&&scenario.startsWith('hls')){
      const type=scenario==='hlsUk'?'AUDIO':'SUBTITLES';
      return ok('#EXTM3U\n#EXT-X-MEDIA:TYPE='+type+',GROUP-ID="demo",LANGUAGE="uk"\n#EXT-X-STREAM-INF:RESOLUTION=1920x1080\nhi.m3u8\n#EXT-X-STREAM-INF:RESOLUTION=1280x720\nlo.m3u8');
    }
    if(h==='hdvbua.pro'&&scenario==='fast')return ok('file:"https://media.example.org/master.m3u8"');
    if(h==='hdvbua.pro')return ok('file:"https://media.example.org/movie.mp4"');
    throw Error('unexpected request '+h);
  }
  w.open=()=>{opened=true;};
  w.Lampa={
    Input:{edit:(args,cb)=>cb(scenario==='kuLinkQuery'?'https://kinoukr.tv.example.org/1-test.html':'https://kinoukr.tv/42-test.html')},
    Listener:{follow:(k,f)=>events.push(f)},
    Storage:{get:(k,d)=>prefs[k]??d,set:(k,v)=>prefs[k]=v},
    Select:{show:m=>menu=m,hide:()=>menu=null,opened:()=>!!menu},
    Player:{play:v=>play=v,playlist:()=>{}},
    Utils:{hash:value=>value},
    Timeline:{view:key=>({hash:key,updated:2,percent:series?(key.endsWith('_3_6')?36:100):scenario==='filmResume'?48:scenario==='filmDone'?96:0})},
    Activity:{push:o=>{view=new components[o.component](o);view.activity={loader(){}};view.create();$('body').append(view.render(true));view.start();},backward:()=>view.destroy()},
    Component:{add:(id,c)=>components[id]=c},
    Controller:{add:(_,c)=>keys=c,collectionSet(){},collectionFocus:el=>{$('.focus').removeClass('focus');$(el).addClass('focus').trigger('hover:focus');},enabled:()=>({name:'content'}),toggle:()=>keys.toggle()},
    Reguest:function(){this.clear=this.timeout=()=>{};this.native=(u,ok,fail)=>respond(u,ok,status=>fail({status}));}
  };
  if(web)w.XMLHttpRequest=function(){
    this.open=(_,u)=>this.u=u;this.abort=()=>{};
    this.send=()=>respond(this.u,body=>{this.responseText=body;this.status=200;this.onload();},status=>{this.status=status;this.onload();});
  };
  else w.AndroidJS={httpReq(){}};
  try{
    for(const js of scenario==='coexist'?[beta,stable,beta]:[stable,beta,beta])w.eval(js);
    assert.equal(events.length,2);
    for(const cb of events)cb({type:'complite',object:{activity:{render:()=>$('#page')}},data:{movie:card}});
    assert.equal($('.view--svitlo-beta').length,1);
    assert.equal($('.view--svitlo-ua').length,1);
    $('.view--svitlo-beta').trigger('hover:enter');
    function pick(name){
      const row=menu.items.find(item=>item.title.startsWith(name));
      assert(row,'missing '+name+' in '+menu.items.map(i=>i.title));
      const m=menu;menu=null;m.onSelect(row);
    }
    const count=(host,queryOnly=false)=>requests.filter(([h,q])=>h===host&&(!queryOnly||q)).length;
    if(ui){
      assert.equal($('.sv27').length,1);
      assert.equal($('.sv-source .sv-mark').text(),'US');
      assert.equal(count('media.example.org'),0);
      assert.equal($('.sv-single').length,0);
      const enter=q=>$(q).first().trigger('hover:enter');
      const reopen=()=>{keys.back();rerun=true;prefs.svitlo_beta_last='kl';enter('.view--svitlo-beta');};
      if(series){
        assert.equal($('.sv-count').text(),'Переглянуто 1 із 2');
        assert.equal($('.sv-audio').length,0);
        assert.equal($('.sv-badges').eq(0).text(),'');
        assert.equal($('.sv-badges').eq(1).text(),'4K');
        assert.equal($('.sv-resume.focus').attr('data-episode'),'6');
        if(scenario==='voiceRecovery'||scenario==='voiceMissing'){
          keys.down();keys.down();keys.right();
          assert.equal($('.sv-tile.focus .sv-num').text(),'6');
          enter('.sv-voice');pick('Українська');
          if(scenario==='voiceMissing'){
            assert.equal($('.sv-source.focus').length,1);
            assert.match($('.sv-note').text(),/Серії 6 немає/);
            enter('.sv-voice');pick('Dual');
            assert.equal($('.sv-tile.focus .sv-num').text(),'6');
            assert(!play);return;
          }
          assert.equal($('.sv-tile.focus .sv-num').text(),'6');
          enter('.sv-tile.focus');pick('1080p');
          const retry=[];
          assert.equal(play.url,'https://media.example.org/ua6.mp4');
          for(let i=0;i<3;i++)play.error(play,url=>retry.push(url));
          assert.deepEqual(retry,['https://media.example.org/ua6mirror.mp4','https://media.example.org/ua6lo.mp4']);
          assert.equal(play.season,3);assert.equal(play.episode,6);
          assert(play.timeline.hash.endsWith('_3_6'));return;
        }
        if(scenario==='seasonProgress'){
          keys.down();assert.equal($('.sv-tabs .focus').text(),'Сезон 3');
          keys.down();keys.right();assert.equal($('.sv-tile.focus .sv-num').text(),'6');
          enter('.sv-resume');pick('1080p');
          assert.equal(play.season,3);assert.equal(play.episode,6);
          assert.equal(play.url,'https://media.example.org/c.mp4');
          assert(play.timeline.hash.endsWith('_3_6'));
          return;
        }
        enter('.sv-voice');pick('Українська');
        assert.equal($('.sv-audio').length,2);
        assert(!/example|Українська|https/.test(JSON.stringify(prefs.svitlo_beta_titles)));
        if(scenario==='voiceSeasonMemory'){
          enter('[data-season="4"]');assert.equal($('.sv-audio').length,0);
          enter('[data-season="5"]');assert.equal($('.sv-audio').length,2);
          assert($('.sv-voice').text().includes('Українська'));
          enter('[data-season="3"]');assert.equal($('.sv-audio').length,2);
          view.destroy();view.destroy();assert.equal($('.sv27').length,0);return;
        }
        reopen();
        assert($('.sv-voice').text().includes('Українська'));assert.equal($('.sv-audio').length,2);
        enter('.sv-voice');pick('Dual');assert.equal($('.sv-audio').length,0);
      }else if(scenario==='filmResume'||scenario==='filmDone'){
        assert.equal($('.sv-name').text(),scenario==='filmResume'?'Продовжити · 48%':'Переглянути ще раз');
        assert.equal($('.sv-progress').length,scenario==='filmResume'?1:0);
        enter('.sv-tile');pick('▶');
        assert.equal(play.timeline.hash,'svitlo_beta__4321_2026-02-03_0_');
      }else if(scenario==='filmBadges'||scenario==='subtitles'){
        assert.equal($('.sv-badges').text(),scenario==='filmBadges'?'4KUA':'4K');
        enter('.sv-tile');pick('720p');assert.equal(play.url,'https://media.example.org/a.mp4');
      }else if(scenario.startsWith('hls')){
        assert.equal($('.sv-badges').text(),'');
        enter('.sv-tile');
        assert.equal(count('media.example.org'),1);
        assert.equal($('.sv-badges').text(),scenario==='hlsUk'?'1080pUA':'1080p');
        pick('1080p');assert.equal(play.url,'https://media.example.org/hi.m3u8');
      }else{
        enter('.sv-tile');pick('▶');assert(prefs.svitlo_beta_titles);
        if(scenario==='rememberDisabled')prefs.svitlo_beta_us='false';
        if(scenario==='otherCard')card.id++;
        if(scenario==='forget'){enter('.sv-opts');pick('Забути вибір');assert.equal(prefs.svitlo_beta_titles,'[]');}
        reopen();assert.equal($('.sv-source .sv-mark').text(),scenario==='remember'?'US':'K');
      }
    }else if(autoKu){
      if(scenario==='autoKuOff'||scenario==='autoKuTV')assert.equal(count('kinoukr.tv'),0);
      else{
        assert.equal(count('kinoukr.tv'),2);
        if(scenario==='autoKuYear'){
          assert.equal(count('ashdi.vip'),0);
          assert($('.sv-source').text().includes('UASerials'));
        }else{
          assert.equal(count('ashdi.vip'),1);assert($('.sv-source').text().includes('KinoUkr'));
          keys.back();$('.view--svitlo-beta').trigger('hover:enter');
          assert.equal(count('kinoukr.tv'),3);assert.equal(count('ashdi.vip'),2);
        }
      }
    }else if(scenario==='uaExtra'||scenario==='uaError'){
      assert.equal(count('uafilm.online'),scenario==='uaExtra'?2:1);
      assert($('.sv-source').text().includes('UASerials'));
      $('.sv-source').trigger('hover:enter');
      assert.equal(menu.items.some(r=>r.subtitle.includes('UAFilm')&&r.title===card.title),scenario==='uaExtra');
    }else if(scenario==='ukShape'){
      assert.equal(count('uakino.best'),3);assert($('.sv-source').text().includes('UAKino'));
    }else if(scenario.startsWith('cache')){
      assert.equal(count(second,true),2);
      keys.back();
      if(scenario==='cacheExpired'){const then=w.Date.now();w.Date.now=()=>then+601000;}
      if(scenario==='cacheDisabled')prefs.svitlo_beta_us='false';
      if(scenario==='cacheYear')card.release_date='2023-01-01';
      $('.view--svitlo-beta').trigger('hover:enter');
      if(scenario==='cacheYear'){
        assert.equal(count('hdvbua.pro'),1);assert.equal($('.sv-tile').length,0);
      }else if(scenario==='cacheDisabled'){
        assert.equal(count(second),3);assert.equal(count('hdvbua.pro'),1);
      }else{
        assert.equal(count(second,true),scenario==='cacheExpired'?4:2);
        // A catalogue-level 403 is paused across new cards in this session.
        assert.equal(count(first,true),scenario==='cacheFailure'?1:scenario==='cacheExpired'?4:2);
        assert.equal(count('hdvbua.pro'),2);
        if(scenario==='cacheRefresh'){
          $('.sv-source').trigger('hover:enter');pick('Оновити результати');
          assert.equal(count(second,true),4);assert.equal(count('hdvbua.pro'),3);
        }
      }
    }else if(ku){
      assert(!requests.some(([h])=>h==='kinoukr.tv'));
      $('.sv-source').trigger('hover:enter');
      assert(!menu.items.some(it=>/Вставити|адресу картки/i.test(it.title)));
      if(scenario==='kuDisabled'){
        assert(!menu.items.some(it=>it.title.includes('KinoUkr')));return;
      }
      if(scenario==='kuLinkQuery'){
        const n=requests.length;
        pick('Змінити запит');assert.equal(requests.length,n);return;
      }
      pick('KinoUkr');
      assert(!menu.items.some(it=>/Вставити|адресу картки/i.test(it.title)));
      if(scenario==='kuNoPaste'){assert(!requests.some(([h])=>h==='ashdi.vip'));return;}
      pick(card.title);
      if(scenario==='kuYear'){
        assert(!menu.items.some(it=>it.title.startsWith('Відкрити плеєри')));
        assert(!requests.some(([h])=>h==='ashdi.vip'));return;
      }
      pick('Відкрити плеєри');
      assert($('.sv-source').text().includes('KinoUkr'));
      assert.equal(requests.filter(([h])=>h==='kinoukr.tv').length,2);
      if(scenario==='kuFallback')assert.equal($('.sv-inline').length,1);
      else{
        $('.sv-tile').first().trigger('hover:enter');
        pick('▶');assert.equal(play.url,'https://media.example.org/42.mp4');
      }
    }else if(scenario==='reserveFrame'){
      assert.deepEqual(pages,[first,second]);assert.equal($('.sv-inline').length,1);
      assert.equal($('.sv-switch').length,0);
    }else if(scenario==='fast'){
      $('.sv-tile').first().trigger('hover:enter');
      assert.equal(play.url,'https://media.example.org/master.m3u8');
      assert(!requests.some(([h])=>h==='media.example.org'));
    }else if(scenario==='cancel'){
      keys.back();late();await wait(350);
      assert.equal($('.sv-screen').length,0);assert.equal(pages.length,0);
    }else if(['remake','unknown','partial','wrongId','wrongImdb'].includes(scenario)){
      if(scenario==='unknown')assert.deepEqual(pages,[second],'only inspect the candidate missing its year');
      else assert.equal(pages.length,0);
      assert.equal(count('hdvbua.pro'),0,'a card without confirmed year must not load any player');
      $('.sv-source').trigger('hover:enter');
      assert(menu.items.some(v=>v.title.startsWith(card.title)));
    }else if(['disabled','noReserve'].includes(scenario)){
      assert.deepEqual(pages,[first]);
      if(scenario==='disabled')assert(!requests.some(([h])=>h===second));
    }else{
      if(late){
        await wait(365);
        if(scenario==='back'){
          keys.back();late();assert.deepEqual(pages,[first]);assert.equal($('.sv-screen').length,0);return;
        }
        if(scenario==='slow')assert($('.sv-source').text().includes('UASerials'));
        if(scenario==='late')assert.deepEqual(pages,[first]);
        late();
      }
      assert.deepEqual(pages,scenario==='slow'?[second]:[first,second]);
      assert($('.sv-source').text().includes('UASerials'));
      if(scenario==='original')assert.equal(requests.filter(([,q])=>q===card.original_title).length,2);
      $('.sv-tile').first().trigger('hover:enter');
      menu.onSelect(menu.items[0]);
      assert.equal(play.url,'https://media.example.org/movie.mp4');
      assert.equal(prefs.svitlo_beta_last,'us');
      assert.equal(prefs.svitlo_ua_last,undefined);
    }
    if(scenario==='legacyDisabled'){
      assert.equal(prefs.svitlo_ua_us,'false');
      assert.equal(prefs.svitlo_beta_us,undefined);
      assert.equal(prefs.svitlo_beta_host_us,undefined);
      assert(requests.some(([h])=>h===second));
    }
    assert(!opened);
  }finally{w.close();}
}
(async()=>{
  for(const web of [true,false])for(const scenario of [...screens,'autoKuOK','autoKuYear','autoKuTV','autoKuOff','uaExtra','uaError','ukShape','cacheRefresh','cacheExpired','cacheDisabled','cacheYear','cacheFailure','kuRecent','kuNoPaste','kuDisabled','kuFallback','kuYear','kuLinkQuery','fast','reserveFrame','coexist','wrongId','wrongImdb','rightId','original','remake','unknown','partial','disabled','legacyDisabled','noReserve','slow','late','back','cancel']){
    await test(web,scenario);console.log('PASS',web?'web':'android',scenario);
  }
})().catch(err=>{console.error(err);process.exitCode=1});
