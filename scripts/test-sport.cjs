'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{JSDOM}=require('jsdom');
const code=fs.readFileSync(path.join(__dirname,'../docs/sport.js'),'utf8');
const fixture='<span class="date">Час (UTC +3)</span><table><tbody><tr><td><span class="date">Топ матчи LIVE</span></td></tr><tr><td><span class="date">сегодня (24 декабря)</span></td></tr><tr><td><img alt="Футбол. Кубок"><a class="live" href="https://example.invalid/video">Альфа – Бета</a><span class="live">2:1</span><span class="evdesc">19:30 (Кубок)</span></td></tr><tr><td><img alt="Хоккей. Лига"><a href="https://example.invalid/other">Гамма – Дельта</a><span class="evdesc">21:00 (Ліга)</span></td></tr><tr><td><span class="date">завтра (25 декабря)</span></td></tr><tr><td><img alt="Теннис"><a>Епсилон – Омега</a><span class="evdesc">13:45 (Турнір)</span></td></tr></tbody></table><script>window.hacked=true</script>';
const {parseCalendar,validateCalendar}=require('../sports-draft/calendar-core.js');
const now=Date.now();
const doc=new JSDOM(fixture);
const snap=parseCalendar(doc.window.document,now);doc.window.close();
assert.equal(snap.events.length,3);
assert(!JSON.stringify(snap).includes('https:'));
assert.equal(snap.offsetMinutes,180);
assert.equal(snap.events[0].sport,'Футбол');
assert(snap.events[2].start>snap.events[1].start);
assert.equal(validateCalendar({...snap,fetchedAt:now-86400001},now),null);
const modes=['android','web'],scenarios=['success','snapshot','expired','denied','malformed','cancel','manualStream','streamRejected','favorite'];
function test(mode,scenario){
  const dom=new JSDOM('<main></main><ul class="menu__list"></ul>',{url:'https://lampa.example.org/',runScripts:'outside-only'});
  const w=dom.window,$=w.$=require('jquery')(w);
  $.expr.pseudos.visible=el=>$(el).css('display')!=='none'&&!$(el).parents().toArray().some(x=>$(x).css('display')==='none');
  w.appready=true;if(mode==='android')w.AndroidJS={httpReq(){}};
  let Screen,menuAction,view,controller,input,closed=false;
  const data={},requests=[],played=[],notified=[],pending=[];
  const prefs={};
  function respond(url,ok,bad){
    requests.push(url);
    if(url==='https://livetv.sx/'){
      if(scenario==='cancel'){pending.push(ok);return;}
      if(['snapshot','expired','denied'].includes(scenario)){bad(403);return;}
      if(scenario==='malformed'){ok('<p>blocked</p>');return;}
      return ok(fixture);
    }
    if(url==='https://mich6070.github.io/svitlo/sports-calendar.json'){
      if(scenario==='denied'||scenario==='malformed')return bad(503);
      return ok(JSON.stringify(scenario==='expired'?{...snap,fetchedAt:now-90000000}:snap));
    }
    assert.fail('unrecognized request '+url);
  }
  w.Lampa={Listener:{follow(){}},Storage:{get:(k,d)=>prefs[k]??d,set:(k,v)=>prefs[k]=v},
    Menu:{addElement:(el,cb)=>{$('.menu__list').append(el);menuAction=cb;}},
    Component:{add:(key,c)=>{assert.equal(key,'svitlo_sport_calendar');Screen=c;}},
    Activity:{push:o=>{assert.equal(o.component,'svitlo_sport_calendar');view=new Screen(o);view.activity={loader(){}};view.create();$('main').append(view.render());view.start();},backward:()=>{closed=true;view.destroy();}},
    Controller:{add:(key,c)=>controller=c,collectionSet(){},collectionFocus:e=>$(e).trigger('hover:focus')},
    Noty:{show:m=>notified.push(m)},Input:{edit:(o,cb)=>{input=cb;}},Player:{play:o=>played.push(o)},
    Reguest:function(){this.timeout=()=>{};this.clear=()=>{};this.native=(u,ok,bad)=>respond(u,ok,s=>bad({status:s}));}};
  w.XMLHttpRequest=function(){this.open=(_,u)=>this.url=u;this.abort=()=>{};this.send=()=>respond(this.url,s=>{this.responseText=s;this.status=200;this.onload();},n=>{this.status=n;this.onload();});};
  try{
    w.eval(code);w.eval(code);assert.equal($('.svitlo-sport-menu').length,1);menuAction();
    assert(!w.hacked);assert.equal($('.svsport').length,1);
    if(scenario==='cancel'){controller.back();assert(closed);pending[0](fixture);assert.equal($('.svsport').length,0);return;}
    if(['expired','denied','malformed'].includes(scenario)){assert.equal($('.ssp-tile').length,0);assert.match($('.ssp-note').text(),/Не вдалося/);return;}
    assert.equal($('.ssp-tile').length,2);assert.equal($('.ssp-title').text(),'Альфа – Бета');
    assert.equal($('[data-key="day:live"]').length,1);
    if(scenario==='snapshot'){assert.match($('.ssp-note').text(),/Резервний знімок/);assert.equal($('.ssp-chip.ssp-live').length,0);$('[data-key="day:live"]').trigger('hover:enter');assert.equal($('.ssp-tile').length,0);return;}
    assert.match($('.ssp-note').text(),/дані календаря/);assert.equal($('.ssp-chip.ssp-live').length,1);
    $('[data-key="day:tomorrow"]').trigger('hover:enter');assert.equal($('.ssp-tile').length,1);
    $('[data-key="day:today"]').trigger('hover:enter');assert.equal($('.ssp-tile').length,2);
    $('[data-key="sport:Хокей"]').trigger('hover:enter');assert.equal($('.ssp-tile').length,1);
    $('[data-key="sport:Усі види спорту"]').trigger('hover:enter');assert.equal($('.ssp-tile').length,2);
    assert.equal(played.length,0);
    if(scenario==='favorite'){$('.ssp-favorite').trigger('hover:enter');$('[data-key="day:favorite"]').trigger('hover:enter');assert.equal($('.ssp-tile').length,1);return;}
    $('.ssp-tile').first().trigger('hover:enter');assert.equal($('.ssp-detail').css('display')!=='none',true);
    assert.equal(played.length,0);
    if(scenario==='manualStream'||scenario==='streamRejected'){
      $('[data-key="stream"]').trigger('hover:enter');assert(input);
      input(scenario==='manualStream'?'https://media.example.org/my-own.m3u8':'https://example.org/watch');
      if(scenario==='manualStream'){assert.equal(played.length,1);assert.equal(played[0].url,'https://media.example.org/my-own.m3u8');}
      else{assert.equal(played.length,0);assert(notified.length);}
    }else controller.back();
    assert(requests.every(u=>u==='https://livetv.sx/'||u==='https://mich6070.github.io/svitlo/sports-calendar.json'));
  }finally{if(view&&!closed)view.destroy();w.close();}
}
for(const mode of modes)for(const scenario of scenarios){try{test(mode,scenario);console.log('PASS sport',mode,scenario);}catch(e){console.error('FAIL sport',mode,scenario,e.message);process.exitCode=1;}}
