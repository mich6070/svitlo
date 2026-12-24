/* Svitlo Sport 0.1.0-beta.1 — independent calendar plugin. MIT.
 * Direct public calendar only; no stream discovery, no proxy, no source scripts.
 */
(function(w){
'use strict';
if(w.svitloSportLoaded)return;
w.svitloSportLoaded=true;
var Lampa,$,started=false,tries=0,version='0.1.0-beta.1';
var SOURCE='https://livetv.sx/',SNAPSHOT='https://mich6070.github.io/svitlo/sports-calendar.json';
var KEY='svitlo_sport_calendar_v1',FAV='svitlo_sport_favorites_v1';
/* CALENDAR_CORE */
var CSS='/* SPORT_STYLE */';
function safeGet(key,def){try{return Lampa.Storage.get(key,def);}catch(e){return def;}}
function safePut(key,value){try{Lampa.Storage.set(key,value);}catch(e){}}
function localDate(n){var d=new Date(n);return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate();}
function formatTime(n){var d=new Date(n);return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2);}
function dayLabel(e){if(e.start===null)return 'Час джерела: '+e.sourceTime;var now=new Date(),next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);return (localDate(e.start)===localDate(+now)?'Сьогодні':localDate(e.start)===localDate(+next)?'Завтра':new Date(e.start).toLocaleDateString('uk-UA'))+' · '+formatTime(e.start);}
function htmlDoc(html){if(typeof html!=='string'||html.length>1500000)return null;var t=w.document.createElement('template');if(!t.content)return null;t.innerHTML=html;return t.content;}
function android(){return !!(w.AndroidJS&&typeof w.AndroidJS.httpReq==='function')||!!(Lampa.Platform&&Lampa.Platform.is&&Lampa.Platform.is('android'));}
function request(url,ok,bad,preferNative){
  var done=false,net,timer;
  function finish(fn,arg){if(done)return;done=true;clearTimeout(timer);fn(arg);}
  timer=setTimeout(function(){finish(bad,'Тайм-аут');abort();},10000);
  function abort(){done=true;clearTimeout(timer);try{if(net&&net.clear)net.clear();else if(net&&net.abort)net.abort();}catch(e){}}
  try{
    if(preferNative&&android()&&Lampa.Reguest){
      net=new Lampa.Reguest();if(net.timeout)net.timeout(8500);
      net.native(url,function(data){finish(ok,data);},function(err){finish(bad,err&&err.status?'HTTP '+err.status:'Мережа недоступна');},null,{dataType:'text'});
    }else{
      net=new w.XMLHttpRequest();net.open('GET',url,true);
      net.onload=function(){if(net.status>=200&&net.status<300)finish(ok,net.responseText);else finish(bad,'HTTP '+net.status);};
      net.onerror=function(){finish(bad,'Мережа або політика браузера (CORS)');};net.send();
    }
  }catch(e){finish(bad,'Мережа недоступна');}
  return abort;
}
function safeStream(value){
  try{var u=new w.URL(String(value||'').trim());if(u.protocol!=='https:'||u.username||u.password||u.hash||!(/\.(?:m3u8|mp4|webm)$/i.test(u.pathname)))return '';return u.href;}catch(e){return '';}
}
function Screen(){
  var self=this,root=$('<div class="svsport"></div>'),active=false,alive=true,requestStop=null,staleTimer=null,seq=0,startedScreen=false,loaded=null,lastRequestAt=0;
  var sport='Усі види спорту',period='today',current=null,selectedId='',focused=null,detailsOpen=false,notice='Завантаження календаря…';
  var fav=safeGet(FAV,{});if(!fav||typeof fav!=='object'||Array.isArray(fav))fav={};
  var cache=validateCalendar(safeGet(KEY,null),Date.now());if(cache)loaded={data:cache,mode:'cache'};
  function statusLive(e){return loaded&&loaded.mode==='direct'&&Date.now()-loaded.data.fetchedAt<180000&&e.live;}
  function name(e){return e.title;}
  function currentTime(e){return e.start===null?e.sourceTime:formatTime(e.start);}
  function fresh(){return loaded&&loaded.mode==='direct'&&Date.now()-loaded.data.fetchedAt<180000;}
  function kind(e){return statusLive(e)?'НАЖИВО':e.live?'ЗБЕРЕЖЕНИЙ РАХУНОК':dayLabel(e).split(' · ')[0];}
  function button(label,cls,handler,id){var b=$('<div class="selector"></div>').addClass(cls).attr('tabindex','0').attr('role','button').attr('data-key',id||'').text(label);
    b.on('hover:enter',function(){if(alive&&active)handler();});b.on('hover:focus',function(){focused=b[0];});return b;}
  function baseTitle(e){return e.title.split(/\s*[–—]\s*/);}
  function initials(v){return v.split(/\s+/).filter(Boolean).map(function(p){return p.charAt(0);}).join('').slice(0,2).toUpperCase()||'—';}
  function colors(s){var p=['#315e99','#914732','#246b6c','#6d438b','#486649'];var n=0;for(var i=0;i<s.length;i++)n+=s.charCodeAt(i);return p[n%p.length];}
  function badge(name){return $('<span class="ssp-emblem"></span>').text(initials(name)).css('background',colors(name));}
  function matchup(e){var names=baseTitle(e),line=$('<div class="ssp-matchup"></div>');line.append(badge(names[0]||e.title),$('<span class="ssp-score"></span>').text(e.score||currentTime(e)),badge(names[1]||e.sport));return line;}
  var hero=$('<section class="ssp-hero"><div class="ssp-copy"><div class="ssp-kicker"></div><h2 class="ssp-title"></h2><div class="ssp-line"></div><div class="ssp-actions"></div></div><div class="ssp-hero-match"></div></section>').appendTo(root);
  var actions=hero.find('.ssp-actions'), filters=$('<div class="ssp-filters"></div>').appendTo(root),tray=$('<div class="ssp-tabs"></div>').appendTo(root),note=$('<div class="ssp-note"></div>').appendTo(root),grid=$('<div class="ssp-grid"></div>').appendTo(root),detail=$('<div class="ssp-detail"></div>').appendTo(root).hide();
  function setHero(e){
    current=e||null;hero.find('.ssp-kicker').text(e?kind(e)+'  ·  '+e.sport:'СПОРТ');
    hero.find('.ssp-title').text(e?name(e):'Світло Спорт');
    hero.find('.ssp-line').text(e?e.league+' · '+dayLabel(e):'Календар спортивних подій');
    var mh=hero.find('.ssp-hero-match').empty();if(e)mh.append(matchup(e),$('<div class="ssp-caption"></div>').text(statusLive(e)?'Рахунок зараз':e.score?'Збережений рахунок':'Початок матчу'));
    actions.find('.ssp-favorite').text(e?(fav[e.id]?'★ В обраному':'☆ До обраного'):'☆ До обраного').toggle(!!e);
    actions.find('.ssp-details').toggle(!!e);
  }
  function focus(el){if(!alive||!active)return;var list=root.find('.selector:visible');if(detailsOpen)list=detail.find('.selector:visible');else list=list.filter(function(){return !detail[0].contains(this);});
    if(!el||list.toArray().indexOf(el)<0)el=list[0];if(!el)return;
    focused=el;root.find('.focus').removeClass('focus');$(el).addClass('focus');try{Lampa.Controller.collectionSet(root);Lampa.Controller.collectionFocus(el,root);}catch(e){}$(el).trigger('hover:focus');
    if(el.scrollIntoView){try{el.scrollIntoView({block:'nearest',inline:'nearest'});}catch(e){}}
  }
  function nav(dir){var list=(detailsOpen?detail:root).find('.selector:visible').filter(function(){return detailsOpen||!detail[0].contains(this);}).toArray();
    if(!focused||list.indexOf(focused)<0){focus(list[0]);return;}
    var a=focused.getBoundingClientRect(),x=a.left+a.width/2,y=a.top+a.height/2,vertical=dir==='up'||dir==='down',sign=dir==='up'||dir==='left'?-1:1,best=null,min=Infinity;
    list.forEach(function(el){if(el===focused)return;var b=el.getBoundingClientRect(),dx=b.left+b.width/2-x,dy=b.top+b.height/2-y,along=(vertical?dy:dx)*sign,across=Math.abs(vertical?dx:dy),weight=along+3*across;if(along>5&&weight<min){best=el;min=weight;}});if(best)focus(best);
  }
  function getList(){
    var rows=loaded?loaded.data.events:[],tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
    return rows.filter(function(e){return (sport==='Усі види спорту'||e.sport===sport)&&(period==='all'||period==='live'&&statusLive(e)||period==='favorite'&&fav[e.id]||period==='today'&&e.start!==null&&localDate(e.start)===localDate(Date.now())||period==='tomorrow'&&e.start!==null&&localDate(e.start)===localDate(+tomorrow));});
  }
  function findKey(key){return root.find('.selector').filter(function(){return $(this).attr('data-key')===key;})[0];}
  function render(key){
    if(!alive)return;var list=getList(),all=loaded?loaded.data.events:[],selected=list.filter(function(e){return e.id===selectedId;})[0]||list[0]||null;
    filters.empty();tray.empty();grid.empty();
    var cats=['Усі види спорту'];all.forEach(function(e){if(cats.indexOf(e.sport)<0)cats.push(e.sport);});
    if(cats.indexOf(sport)<0){sport=cats[0];list=getList();selected=list[0]||null;}
    cats.forEach(function(c){filters.append(button(c,'ssp-btn ssp-filter'+(sport===c?' ssp-on':''),function(){sport=c;render('sport:'+c);},'sport:'+c));});
    [['live','Наживо'],['today','Сьогодні'],['tomorrow','Завтра'],['all','Усі'],['favorite','Обране']].forEach(function(t){tray.append(button(t[1],'ssp-tab'+(period===t[0]?' ssp-on':''),function(){period=t[0];render('day:'+t[0]);},'day:'+t[0]));});
    tray.append($('<span class="ssp-count"></span>').text('Матчів: '+list.length));
    note.text(notice+(loaded?' · Оновлено: '+new Date(loaded.data.fetchedAt).toLocaleString('uk-UA'):''));setHero(selected);
    list.forEach(function(e){var b=button('','ssp-tile',function(){selectedId=e.id;setHero(e);openDetails();},'event:'+e.id);var panel=$('<div class="ssp-cut"></div>');
      panel.append($('<div class="ssp-chip"></div>').toggleClass('ssp-live',!!statusLive(e)).text(statusLive(e)?'LIVE':e.live?'Знімок':e.start===null?'Час джерела':dayLabel(e).split(' · ')[0]),$('<div class="ssp-sport"></div>').text(e.sport),matchup(e),$('<div class="ssp-caption"></div>').text(e.league));b.append(panel,$('<div class="ssp-name"></div>').text(e.title+(fav[e.id]?' ★':'')),$('<div class="ssp-meta"></div>').text(dayLabel(e)));
      b.on('hover:focus',function(){selectedId=e.id;setHero(e);});grid.append(b);
    });
    if(!list.length)grid.append($('<div class="ssp-empty"></div>').text(loaded?'Немає подій за цим фільтром. Спробуй «Усі».':'Календар недоступний. Натисни «Оновити».'));
    if(active)focus(findKey(key||'')||grid.find('.selector')[0]||filters.find('.selector')[0]);
  }
  function clearStale(){if(staleTimer!==null){clearTimeout(staleTimer);staleTimer=null;}}
  function checkFreshness(){
    clearStale();if(!active||!loaded||loaded.mode!=='direct')return;
    var remaining=180000-(Date.now()-loaded.data.fetchedAt);
    if(remaining>0){staleTimer=setTimeout(checkFreshness,remaining);return;}
    var key=focused?$(focused).attr('data-key'):'';
    loaded.mode='cache';notice='Збережений календар · не прямий ефір · онови дані';
    if(detailsOpen)closeDetails();render(key);
  }
  function stopLoad(){seq++;if(requestStop)requestStop();requestStop=null;}
  function load(force){
    if(!alive||!active)return;
    if(lastRequestAt&&Date.now()-lastRequestAt<15000){if(force){notice='Зачекай кілька секунд перед оновленням';note.text(notice);}return;}
    lastRequestAt=Date.now();stopLoad();var id=seq;notice='Оновлення календаря…';render('refresh');
    function valid(){return alive&&active&&id===seq;}
    function apply(raw,mode){if(!valid())return false;var data=validateCalendar(raw,Date.now());if(!data)return false;loaded={data:data,mode:mode};if(mode==='direct')safePut(KEY,data);
      requestStop=null;notice=mode==='direct'?'LiveTV · дані календаря':'Резервний знімок календаря · не прямий ефір';render('day:'+period);checkFreshness();return true;}
    function failure(reason){if(!valid())return;requestStop=null;var saved=validateCalendar(safeGet(KEY,null),Date.now());if(saved)loaded={data:saved,mode:'cache'};else if(loaded){loaded.data=validateCalendar(loaded.data,Date.now());if(!loaded.data)loaded=null;else loaded.mode='cache';}
      notice=loaded?'Збережений календар · не прямий ефір · '+reason:'Не вдалося отримати календар · '+reason;render('refresh');}
    function fallback(reason){if(!valid())return;requestStop=request(SNAPSHOT,function(raw){var parsed=null;try{parsed=typeof raw==='string'?JSON.parse(raw):raw;}catch(e){}if(!apply(parsed,'snapshot'))failure(reason+' · знімок застарів');},function(){failure(reason);},true);}
    requestStop=request(SOURCE,function(data){if(!valid())return;var raw=null;try{var doc=htmlDoc(data);if(doc)raw=parseCalendar(doc,Date.now());}catch(e){}if(!apply(raw,'direct'))fallback('Структуру календаря не розпізнано');},fallback,true);
  }
  function selectedStream(){if(!current||!Lampa.Input||!Lampa.Input.edit||!Lampa.Player||!Lampa.Player.play)return;
    var eventTitle=current.title;Lampa.Input.edit({title:'Власний дозволений HTTPS-потік (m3u8 / mp4)',value:'',free:true,nosave:true,confirmOnly:true,onCancel:function(){if(active)focus(detail.find('.selector')[0]);}},function(value){
      var u=safeStream(value);if(!alive||!active)return;if(!u){if(Lampa.Noty)Lampa.Noty.show('Потрібна пряма HTTPS-адреса m3u8, mp4 або webm.');focus(detail.find('.selector')[0]);return;}
      // The explicit user input is the only source of playback URLs.
      closeDetails();Lampa.Player.play({url:u,title:eventTitle});
    });
  }
  function openDetails(){if(!current||detailsOpen)return;detailsOpen=true;var e=current;detail.empty().append($('<h2></h2>').text(e.title),$('<div class="ssp-kicker"></div>').text(kind(e)), $('<p></p>').text(e.sport+' · '+e.league+' · '+dayLabel(e)), $('<p></p>').text('Доступність трансляції не підтверджена. Можна відтворити власний дозволений прямий потік.'));
    if(Lampa.Input&&Lampa.Input.edit&&Lampa.Player&&Lampa.Player.play)detail.append(button('Власний потік','ssp-btn ssp-primary',selectedStream,'stream'));
    detail.append(button('Назад','ssp-btn',closeDetails,'close'));detail.show();focus(detail.find('.selector')[0]);}
  function closeDetails(){detailsOpen=false;detail.hide().empty();focus(findKey('event:'+selectedId)||grid.find('.selector')[0]);}
  actions.append(button('Деталі матчу','ssp-btn ssp-primary ssp-details',openDetails,'details'),button('☆ До обраного','ssp-btn ssp-favorite',function(){if(!current)return;if(fav[current.id])delete fav[current.id];else{var keys=Object.keys(fav);if(keys.length>=150)delete fav[keys[0]];fav[current.id]=true;}safePut(FAV,fav);render('favorite');},'favorite'),button('Оновити','ssp-btn',function(){load(true);},'refresh'));
  this.create=function(){if(self.activity&&self.activity.loader)self.activity.loader(false);return root;};
  this.render=function(js){return js?root[0]:root;};
  this.start=function(){active=true;Lampa.Controller.add('content',{link:self,toggle:function(){focus(focused);},up:function(){nav('up');},down:function(){nav('down');},left:function(){nav('left');},right:function(){nav('right');},back:function(){if(detailsOpen)closeDetails();else Lampa.Activity.backward();}});if(!startedScreen){startedScreen=true;load(false);}else{render();checkFreshness();}};
  this.pause=this.stop=function(){active=false;clearStale();stopLoad();};
  this.destroy=function(){alive=false;active=false;clearStale();stopLoad();root.remove();};
}
function start(){if(started)return;$=w.jQuery||w.$;if(!$||!Lampa.Component||!Lampa.Activity||!Lampa.Controller)return;started=true;
  $('<style id="svitlo-sport-style"></style>').text(CSS).appendTo('head');Lampa.Component.add('svitlo_sport_calendar',Screen);
  function open(){Lampa.Activity.push({title:'Світло Спорт β · '+version,component:'svitlo_sport_calendar',url:'',page:1});}
  var item=$('<li class="menu__item selector svitlo-sport-menu" data-action="svitlo_sport"><div class="menu__ico">●</div><div class="menu__text">Світло Спорт</div></li>');
  if(Lampa.Menu&&Lampa.Menu.addElement)Lampa.Menu.addElement(item,open);else{var m=$('.menu .menu__list').first();if(m.length){m.append(item);item.on('hover:enter',open);}else if(Lampa.Noty)Lampa.Noty.show('Світло Спорт: меню цієї версії Lampa недоступне');}
}
function boot(){Lampa=w.Lampa;if(!Lampa||!Lampa.Listener||!(w.jQuery||w.$)){if(++tries<120)setTimeout(boot,250);return;}if(w.appready)start();else Lampa.Listener.follow('app',function(e){if(e.type==='ready')start();});}
boot();
})(window);
