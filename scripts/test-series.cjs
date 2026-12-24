// Offline UI smoke tests. Catalogue markup and player responses are synthetic.
// No browser network or remote scripts are allowed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const title='12 12 12';
const scenarios=['imdb','noId','other','manual','outage','disabled','wrongPage','wrongYear','wrongSeason','wrongImdb','wrongCard','wrongTmdb','film','s2','unavailable',
  'allBlocked','guide403','guideOK','guideOnly','guideManual','guideBeforeOther','duplicate','oldCopy','wrongShowId','wrongShowYear','wrongShowSeason','wrongShowType'];
function run(channel,mode,scenario){
  const script=fs.readFileSync(path.join(__dirname,'../docs',channel+'.js'),'utf8');
  const dom=new JSDOM('<div id="page"><div class="buttons--container"><div class="view--torrent"></div></div></div>',
    {url:'https://app.example.org/',runScripts:'outside-only'});
  const w=dom.window,$=w.$=require('jquery')(w);
  const prefix='svitlo_'+channel+'_',prefs={svitlo_beta_web_player:true};
  let Screen,view,follow,menu,keys,play,screenTitle,focused;
  let registered=0,late;
  const warnings=[];
  const wantGuide=scenario.startsWith('guide');
  const blocked=wantGuide||scenario==='allBlocked';
  const observed=[],unexpected=[],players=[];
  const isOther=scenario==='other';
  const name=isOther?'А Б':title,imdb=isOther?'tt1234567':'tt32375763';
  const card={name,original_name:name,first_air_date:'2026',id:isOther?987:254630,source:'tmdb',media_type:'tv'};
  if(scenario!=='noId')card.external_ids={imdb_id:imdb};
  if(scenario==='wrongTmdb'||scenario==='wrongShowId')card.id=1234;
  if(scenario==='wrongShowYear')card.first_air_date='2025';
  if(scenario==='wrongShowType')card.media_type='movie';
  if(scenario==='wrongCard'){card.external_ids.imdb_id='tt5555555';}
  if(scenario==='film'){delete card.original_name;delete card.first_air_date;card.media_type='movie';card.title=title;card.release_date='2026';}
  const negative=scenario.startsWith('wrong')||scenario==='film'||scenario==='s2';
  for(const key of ['kl','uf','au','en','uk','fm','at','eu','ku'])prefs[prefix+key]='false';
  if(negative||isOther)prefs[prefix+'ua']='false';
  if(negative||isOther||scenario==='unavailable')prefs[prefix+'kt']='false';
  if(scenario==='disabled'||scenario==='unavailable')prefs[prefix+'us']='false';
  if(wantGuide||scenario.startsWith('wrongShow'))delete prefs[prefix+'uf'];
  if(scenario==='guideOnly')for(const id of ['us','kt','ua'])prefs[prefix+id]='false';
  const usPath=isOther?'/34-demo.html':'/13498-12-12-12.html',ktPath='/11188-12-12-12.html';
  const embed='<iframe src="https://hdvbua.pro/embed/555"></iframe>';
  const playback='file:'+JSON.stringify([{title:'Сезон 1',folder:[{title:'Серія 1',file:'https://media.example.org/one.mp4'},
    {title:'Серія 2',file:'https://media.example.org/two.mp4'}]}]);
  function respond(raw,ok,bad){
    const u=new URL(raw),h=u.searchParams.get('site')||u.hostname;
    const t=u.searchParams.get('title')||u.searchParams.get('q')||u.searchParams.get('story');
    const p=u.searchParams.get('path')||u.pathname;
    observed.push([h,t||p]);
    if(h==='uafix.net'&&t&&scenario.startsWith('wrongShow'))return ok('<div>empty</div>');
    if(h==='uafix.net'&&p==='/serials/12-12-12/season-01-episode-06/'){
      if(scenario==='guideOK')return ok('<iframe data-src="https://zetvideo.net/vod/123"></iframe>');
      return bad(403);
    }
    if(h==='zetvideo.net'&&scenario==='guideOK'&&p==='/vod/123')
      return ok('file:"https://media.example.org/s01e06.mp4"');
    if(h==='ashdi.vip'||u.searchParams.has('embed')){players.push('ua');return bad(403);}
    if(h==='uafilm.online'){
      if(t)return ok('<a href="/movie/test"><h3>'+name+'</h3><span>Series 2026</span></a>');
      return mode==='web'?ok('<iframe src="https://ashdi.vip/serial/99"></iframe>'):
        ok('{"slug":"test","playerUrl":"https://ashdi.vip/serial/99"}');
    }
    if(h==='uaserials.my'){
      if(t===imdb)return ok('<a class="short-img" href="'+usPath+'"><img alt="'+name+'"><span class="short-label">1 сезон</span></a>');
      if(t)return ok('<p>Пошукові слова закороткі</p>');
      if(p===usPath){
        const label=scenario==='wrongPage'?'Інша назва':name;
        const season=scenario==='wrongSeason'?2:1;
        return ok('<link rel="canonical" href="https://uaserials.my'+usPath+'"><title>Серіал '+label+' '+season+' сезон</title>'+
        '<div class="short-header"><h1><span itemprop="name">'+label+'</span></h1><a data-text="imdb" href="https://imdb.com/title/'+
        (scenario==='wrongImdb'?'tt5555555':imdb)+'/"></a></div><div class="short-list"><a href="/year/2026/">'+
        (scenario==='wrongYear'?'1998':'2026')+'</a></div>'+embed);
      }
    }
    if(h==='kinotron.tv'&&p===ktPath)return ok('<link rel="canonical" href="https://kinotron.tv'+ktPath+'">'+
      '<title>'+name+' 2026 дивитися серіал</title><h1>'+name+' дивитись онлайн</h1>'+
      '<div class="fsubtitle">Серіал '+name+' (2026) 1 Сезон</div><iframe src="https://hdvbua.pro/embed/999"></iframe>');
    if(h==='hdvbua.pro'){
      players.push(p.endsWith('999')?'kt':'us');
      if(scenario==='outage'&&players.at(-1)==='us')return bad(403);
      if(blocked){
        if(scenario==='guideBeforeOther'&&players.at(-1)==='us'){
          late=()=>ok(playback);return;
        }
        return bad(players.at(-1)==='us'?404:403);
      }
      return ok(playback);
    }
    unexpected.push(h+p);
    return bad(404);
  }
  w.appready=true;
  w.Lampa={
    Noty:{show:m=>warnings.push(m)},
    Listener:{follow:(k,c)=>follow=c},Storage:{get:(k,d)=>prefs[k]??d,set:(k,v)=>prefs[k]=v},
    Select:{show:m=>menu=m,opened:()=>!!menu,hide:()=>menu=null},
    Player:{play:item=>play=item,playlist(){}},
    Component:{add:(k,c)=>{registered++;Screen=c;}},
    Activity:{push:o=>{screenTitle=o.title;view=new Screen(o);view.activity={loader(){}};view.create();$('body').append(view.render(true));view.start();},backward:()=>view.destroy()},
    Controller:{add:(_,c)=>keys=c,enabled:()=>({name:'content'}),collectionSet(){},collectionFocus:e=>{focused=e;$(e).trigger('hover:focus');},toggle:()=>keys.toggle()},
    Reguest:function(){this.clear=this.timeout=()=>{};this.native=(u,ok,bad)=>respond(u,ok,status=>bad({status}));}
  };
  if(mode==='android')w.AndroidJS={httpReq(){}};
  else w.XMLHttpRequest=function(){
    this.open=(_,u)=>this.u=u;this.abort=()=>{};
    this.send=()=>respond(this.u,x=>{this.responseText=x;this.status=200;this.onload();},s=>{this.status=s;this.onload();});
  };
  try{
    if(scenario==='oldCopy'){
      w[channel==='ua'?'svitloUaBoot':'svitloUaBetaBoot']=true;
      w.eval(script);w.eval(script);
      assert.equal(registered,0);assert.equal(warnings.length,1);assert.match(warnings[0],/одну адресу/);return;
    }
    w.eval(script);
    if(scenario==='duplicate'){
      w.eval(script);assert.equal(registered,1);assert.deepEqual(warnings,[]);return;
    }
    follow({type:'complite',object:{activity:{render:()=>$('#page')}},data:{movie:card}});
    $('.view--svitlo-'+channel).trigger('hover:enter',[{season:scenario==='s2'||scenario==='wrongShowSeason'?2:1}]);
    assert.deepEqual(unexpected,[]);
    assert(screenTitle.includes(script.split(' – ')[0].split(' ').at(-1)));
    if(scenario==='guideBeforeOther'){
      assert(late);assert.equal($('.sv-tile').length,0);late();
      assert.match($('.sv-source').text(),/UASerials/);assert.equal($('.sv-tile').length,2);return;
    }
    if(blocked){
      if(scenario!=='guideOnly'){
        const note=$('.sv-note').text();
        assert.match(note,/UASerials[^/]*404/);assert.match(note,/KinoTron[^/]*403/);
        assert.match(note,/UAFilm[^/]*403/);assert(!/https?:/.test(note));
        assert.deepEqual(players,['us','kt','ua']);
      }
      if(!wantGuide){
        assert(!$('.sv-tile').length);assert(!play);assert($('.sv-inline').length);return;
      }
      assert.equal($('.sv-tile').length,8);assert(!play);
      assert.match($('.sv-source').text(),/UAFlix/);
      assert.match($('.sv-note').text(),/після вибору/);
      assert(!observed.some(([h])=>h==='uafix.net'));
      if(scenario==='guideOnly'){assert.deepEqual(observed,[]);return;}
      if(scenario==='guideManual'){
        $('.sv-source').trigger('hover:enter');
        const source=menu.items.find(row=>row.subtitle.includes('UAFilm')&&row.title===title);
        menu.onSelect(source);
        assert.match($('.sv-switch').text(),/UAFlix|UASerials/);
        $('.sv-source').trigger('hover:enter');
        const guide=menu.items.find(row=>row.subtitle.includes('UAFlix')&&row.title===title);
        menu.onSelect(guide);assert.equal($('.sv-tile').length,8);return;
      }
      keys.down();keys.right();
      assert.equal($(focused).find('.sv-num').text(),'6');
      $(focused).trigger('hover:enter');
      assert.deepEqual(unexpected,[]);
      assert.equal(observed.filter(([h])=>h==='uafix.net').length,1);
      if(scenario==='guide403'){
        assert.match(menu.title,/UAFlix.*6.*HTTP 403/);assert(!play);
        menu.onBack();
        assert.equal($(focused).find('.sv-num').text(),'6');assert.equal($('.sv-tile').length,8);
      }else{
        if(!play)menu.onSelect(menu.items[0]);
        assert.equal(play?.url,'https://media.example.org/s01e06.mp4');
        assert.equal(play?.episode,6);assert.equal(play?.season,1);
      }
      return;
    }
    if(negative){
      assert.deepEqual(players,[]);assert.equal($('.sv-tile').length,0);assert(!play);return;
    }
    if(scenario==='unavailable'){
      assert.match($('.sv-note').text(),/UAFilm .*403/);
      assert.deepEqual(players,['ua']);assert(!play);return;
    }
    if(scenario==='disabled')assert(!observed.some(([h])=>h==='uaserials.my'));
    if(scenario==='outage')assert.deepEqual(players,['us','kt']);
    if(isOther)assert(observed.some(([h,q])=>h==='uaserials.my'&&q===imdb));
    if(scenario==='noId'||scenario==='imdb')assert.equal(observed.filter(([h])=>h==='uaserials.my').length,1);
    if(scenario==='manual'){
      $('.sv-source').trigger('hover:enter');
      const target=menu.items.find(row=>row.subtitle.includes('UAFilm')&&row.title===title);
      assert(target);menu.onSelect(target);
      assert.match($('.sv-note').text(),/403/);
      assert.match($('.sv-switch').text(),/UASerials/);
      $('.sv-switch').trigger('hover:enter');
    }
    assert.equal($('.sv-tile').length,2,$('.sv-note').text());
    assert($('.sv-source').text().includes(['disabled','outage'].includes(scenario)?'KinoTron':'UASerials'));
    $('.sv-tile').eq(1).trigger('hover:enter');menu.onSelect(menu.items[0]);
    assert.equal(play?.episode,2);assert.equal(play.season,1);
    assert.equal(play.url,'https://media.example.org/two.mp4');
    assert.deepEqual(unexpected,[]);
  } finally {w.close();}
}
for(const channel of ['ua','beta'])for(const mode of ['web','android'])for(const scenario of scenarios){
  try{run(channel,mode,scenario);console.log('PASS',channel,mode,scenario);}
  catch(e){console.error('FAIL',channel,mode,scenario,e);process.exitCode=1;}
}
