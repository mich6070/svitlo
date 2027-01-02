/* Світло UA β 2.9.0-beta.39 – незалежний мультиплагін для Lampa / Android TV.
 * MIT License. Copyright (c) 2026 Svitlo UA contributors.
 * Only public HTML and plain media metadata. Never execute source scripts.
 */
(function (w) {
  'use strict';
  var Lampa, $, tries = 0, started = false, prefix = 'svitlo_beta_', version = '2.9.0-beta.39';
  // An earlier installation can win the race when two URLs are enabled.
  if (w.svitloUaBetaBoot) {
    if(w.svitloUaBetaBuild!==version && !w.svitloUaBetaWarned && w.Lampa && w.Lampa.Noty && w.Lampa.Noty.show){
      w.svitloUaBetaWarned=true;
      w.Lampa.Noty.show('Світло UA β · активна інша версія. Залиш одну адресу в розширеннях і перезапусти Lampa.');
    }
    return;
  }
  var bootOwner={},bootTimer=null,readySeen=false,readyListener=null,readyCallback=null;
  var fullBus=null,fullCallback=null;
  function detachListener(bus,type,cb){
    if(bus&&cb&&typeof bus.remove==='function')try{bus.remove(type,cb);}catch(ignore){}
  }
  function clearReadyListener(){
    var bus=readyListener,cb=readyCallback;
    readyListener=null;readyCallback=null;
    detachListener(bus,'app',cb);
  }
  w.svitloUaBetaBoot = true;
  w.svitloUaBetaBootOwner=bootOwner;
  w.svitloUaBetaBuild = version;
  // Festive identity: original vector artwork, with no images, timers or network requests.
  var icon = [
    '<svg class="sv-holiday-icon" viewBox="0 0 32 32" width="32" height="32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">',
    '<circle cx="16" cy="16" r="14.7" fill="#101d36" stroke="#f2c969" stroke-width="1.15"/>',
    '<path d="M5.9 25.6Q16 28.2 26.1 25.6" fill="none" stroke="#c4e8fd" stroke-width="1.2" stroke-linecap="round"/>',
    '<path d="M14.5 22.7h3v3.1h-3z" fill="#f0bd68"/>',
    '<path d="M16 6.9l5.7 8h-2.8l5.6 8.3H7.5l5.6-8.3h-2.8z" fill="#1ba47c" stroke="#75e2b1" stroke-width=".75" stroke-linejoin="round"/>',
    '<path d="M16 7.4l-4.9 7.1h3.1l-5.5 8h7.3z" fill="#40c394"/>',
    '<path class="sv-holiday-star" d="M16 1.9l1.25 2.55 2.8.4-2.02 1.97.48 2.78L16 8.3l-2.51 1.3.48-2.78-2.02-1.97 2.8-.4z" fill="#ffe395" stroke="#f5ba58" stroke-width=".4" stroke-linejoin="round"/>',
    '<path d="M14.3 14.8v6l4.9-3z" fill="#fff8de"/>',
    '<circle cx="11.3" cy="19.9" r=".96" fill="#f76d78"/><circle cx="20.9" cy="20.5" r=".9" fill="#f5d67b"/>',
    '<circle class="sv-holiday-snow-a" cx="6.2" cy="12.2" r=".92" fill="#e7f7ff"/>',
    '<circle class="sv-holiday-snow-b" cx="25.6" cy="11.8" r=".83" fill="#e7f7ff"/>',
    '<circle cx="6.9" cy="21.1" r=".52" fill="#e7f7ff"/><circle cx="24.6" cy="7.3" r=".55" fill="#e7f7ff"/>',
    '</svg>'
  ].join('');
  var holidayStyle=[
    '@keyframes svHolidaySnow{0%{transform:translateY(-2px);opacity:.35}35%,65%{opacity:1}100%{transform:translateY(5px);opacity:.08}}',
    '@keyframes svHolidayStar{0%,100%{opacity:.78}50%{opacity:1}}',
    'html.sv-holiday-animate .sv-holiday-icon .sv-holiday-snow-a{animation:svHolidaySnow 3.8s ease-in-out infinite}',
    'html.sv-holiday-animate .sv-holiday-icon .sv-holiday-snow-b{animation:svHolidaySnow 4.6s ease-in-out -1.9s infinite}',
    'html.sv-holiday-animate .sv-holiday-icon .sv-holiday-star{animation:svHolidayStar 3.2s ease-in-out infinite}',
    '@media(prefers-reduced-motion:reduce){html.sv-holiday-animate .sv-holiday-icon .sv-holiday-snow-a,html.sv-holiday-animate .sv-holiday-icon .sv-holiday-snow-b,html.sv-holiday-animate .sv-holiday-icon .sv-holiday-star{animation:none!important}}'
  ].join('\n');
  function syncHolidayMotion(){
    // Keep the small festive icon independent of larger card transitions.
    $(w.document.documentElement).toggleClass('sv-holiday-animate',!liteMode()&&isOn('holiday_motion',inBrowser()));
  }
  var defaultGateway='svua.tiledpond32.chatgpt.site';
  var sites = [
    ['us','UASerials','uaserials.my','a.short-img, a.short-item, a.short-link'],
    ['en','Енеїда','eneyida.tv','a.short_title, .short_title a'],
    ['kl','Klon UA','klonua.com','a.card-link__style, a.short-title'],
    ['kt','KinoTron','kinotron.tv','a.th-in, .th-title a'],
    ['au','AnimeUA','animeua.club','a.info, .info-title a'],
    ['uf','UAFlix','uafix.net','a.sres-wrap, .sres-text a, a.vi-img[href]',true],
    ['at','AniTube','anitube.in.ua','.title2 a, .news_title a',false],
    ['uk','UAKino','uakino.best','a.item__title, a.movie-title, .movie-title a, a.movie-img, .movie-item a[href]',false],
    ['ua','UAFilm','uafilm.online','a[href^="/movie/"]',true],
    ['fm','Filmix','filmix.gg','article.shortstory h2.name a',true],
    ['ku','KinoUkr','kinoukr.tv','a.short-title',true],
    ['eu','UAKino.eu','uakino.eu','a.movie-title',true]
  ].map(function (a,i) { return {id:a[0],name:a[1],domain:a[2],selector:a[3],initial:a[4]!==false,order:i}; });
  function get(k,d) {return Lampa.Storage.get(prefix+k,d);}
  function put(k,v) {Lampa.Storage.set(prefix+k,v);}
  function isOn(k,d) {return !/^(false|0|off|no)$/i.test(String(get(k,d?'true':'false')));}
  function webPlayerAllowed(){return isOn('web_player',false);}
  function liteMode(){return isOn('lite_mode',false);}
  function quietPlayback(){return liteMode()||isOn('quiet_playback',true);}
  function noMotion(){return liteMode()||isOn('no_motion',true);}
  // Prefer a verified rendition in the chosen quality class, not just height.
  // Keep actual rendition keys; dimensions are metadata, never URL templates.
  function formatTier(k,sizes){
    return (sizes&&sizes[k]?qualityClass(sizes[k]):0)||resolution(k);
  }
  function liteCap(){return String(get('lite_height','1080'))==='720'?720:1080;}
  function preferMaxQuality(){return !liteMode()&&get('quality_policy','max')!=='adaptive';}
  function bestFormat(formats,sizes,cap){
    return Object.keys(formats||{}).filter(function(k){
      var tier=formatTier(k,sizes);return !!formats[k]&&tier>0&&(!cap||tier<=cap);
    }).sort(function(a,b){
      return formatTier(b,sizes)-formatTier(a,sizes)||parseInt(b,10)-parseInt(a,10);
    })[0]||'';
  }
  function liteFormat(formats,sizes){
    return liteMode()?bestFormat(formats,sizes,liteCap()):'';
  }
  function androidPlayerAvailable(){
    return !inBrowser() && !!(w.AndroidJS && typeof w.AndroidJS.openPlayer==='function');
  }
  function chosenPlayer(){return get('play_engine','lampa')==='android' && androidPlayerAvailable()?'android':'lampa';}
  function playVia(item,engine){
    var player=Lampa.Player,runas=typeof player.runas==='function';
    // Some releases retain the previous launch mode and override item.launch_player.
    if(runas)player.runas(engine);
    try{player.play(item);}finally{
      // External Android playback has no JS close event on some builds.
      if(runas&&engine==='android')player.runas('');
    }
  }
  function clean(s) {return String(s||'').replace(/<[^>]*>/g,' ').replace(/[<>\x00-\x1f\x7f{}]/g,' ').replace(/\s+/g,' ').trim().slice(0,180);}
  // Keep saved voice identifiers and non-title flags compatible with beta.26.
  function legacyNorm(s){return clean(s).toLowerCase().replace(/[’‘'ʼ]/g,'').replace(/[^a-zа-яёіїєґ0-9]+/gi,' ').trim();}
  // Preserve letters and marks in original titles. Old WebViews that do not
  // support Unicode properties retain non-ASCII characters conservatively.
  var titleSeparators;
  try{titleSeparators=new RegExp('[^\\p{L}\\p{M}\\p{N}]+','gu');}
  catch(ignore){titleSeparators=/[\s\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e\u00a1-\u00a9\u00ab-\u00b1\u00b4\u00b6-\u00b8\u00bb\u00bf\u00d7\u00f7\u2000-\u206f\u3000-\u303f]+/g;}
  function norm(s) {
    var v=clean(s);
    if(typeof v.normalize==='function')v=v.normalize('NFC');
    return v.toLowerCase().replace(/[’‘'ʼ]/g,'').replace(titleSeparators,' ').trim();
  }
  // Accent-insensitive hints only: never use these keys as identity proof.
  function accentHint(s){
    var v=norm(s);
    return typeof v.normalize==='function'?v.replace(/[a-z\u00c0-\u024f]+/g,function(t){
      return t.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    }):v;
  }
  // Cross-script spelling is a manual hint, never identity proof. Keep
  // words/digits intact; do not collapse unrelated titles into a skeleton.
  var translitLetters={'а':'a','б':'b','в':'v','г':'h','ґ':'g','д':'d','е':'e','є':'ye','ё':'yo','ж':'zh','з':'z','и':'y','і':'i','ї':'yi','й':'i','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f','х':'kh','ц':'ts','ч':'ch','ш':'sh','щ':'shch','ь':'','ъ':'','ы':'y','э':'e','ю':'yu','я':'ya'};
  function spellingHint(value){
    var v=accentHint(value),script=/^[a-z0-9 ]+$/.test(v)&&/[a-z]/.test(v)?'latin':
      /^[а-яёіїєґ0-9 ]+$/.test(v)&&/[а-яёіїєґ]/.test(v)?'cyrillic':'';
    if(!script||v.replace(/[^a-zа-яёіїєґ]/g,'').length<5)return null;
    if(script==='cyrillic')v=v.replace(/[а-яёіїєґ]/g,function(c){return translitLetters[c];});
    return {script:script,key:v.replace(/kh/g,'h')};
  }
  function sameSpelling(a,b){return !!(a&&b&&a.script!==b.script&&a.key===b.key);}
  function find(re,s) {var m=re.exec(s||'');return m ? m[1] : '';}
  function year(s) {return find(/(?:^|\D)((?:19|20)\d{2})(?!\d)/,s);}
  // A number embedded in a title or URL is not release metadata. Reject
  // ambiguous fields rather than picking the first of several possible years.
  function metadataYear(value){
    var text=String(value||'').replace(/\b\d{3,5}\s*[x×]\s*\d{3,4}\b/gi,' '),
      re=/(?:^|[^0-9])((?:19|20)\d{2})(?![0-9a-z])/gi,m,found='';
    while((m=re.exec(text))){
      if(found&&found!==m[1])return '';
      found=m[1];
    }
    return found;
  }
  function withoutTitles(value,labels){
    var text=String(value||'');
    labels.filter(Boolean).sort(function(a,b){return b.length-a.length;}).forEach(function(label){
      var at=0,pos;
      while((pos=text.indexOf(label,at))!==-1){
        var end=pos+label.length;
        // Do not remove a numeric title from inside a separate release year.
        if((/^\d/.test(label)&&/\d/.test(text.charAt(pos-1)))||
           (/\d$/.test(label)&&/\d/.test(text.charAt(end)))){at=end;continue;}
        text=text.slice(0,pos)+' '+text.slice(end);at=pos+1;
      }
    });
    return text;
  }
  function bracketYear(label){return find(/\s*[(\[]((?:19|20)\d{2})[)\]]\s*$/,label);}
  function pageYear(explicit,title,heading,original){
    if(explicit)return metadataYear(explicit);
    // Page headings are removed before reading the remaining year. Do not
    // derive a release date from the title alone when the heading is absent.
    if(heading&&title.indexOf(heading)!==-1)return metadataYear(withoutTitles(title,[heading,original]));
    return bracketYear(title);
  }
  // Reject obvious local/reserved names and invalid DNS labels. This is a
  // lexical guard, not a DNS/IP/redirect security policy.
  function publicHost(d){
    return typeof d==='string'&&d.length<=253&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i.test(d)&&
      !/(?:^|\.)(?:localhost|local|internal|onion|invalid|test|example|lan|home|home\.arpa)$/i.test(d);
  }
  function host(s) {
    var d=String(get('host_'+s.id,'')||s.domain).trim().toLowerCase().replace(/^https:\/\//,'').replace(/\/+$/,'');
    return publicHost(d) ? d : '';
  }
  function url(raw,base) {
    if (!raw || typeof raw!=='string' || raw.length>4096) return '';
    var v=raw.trim().replace(/&amp;/g,'&');
    if (!v || /[\s<>"'\\\x00-\x1f]/.test(v)) return '';
    try {
      var u=new w.URL(v,base);
      if (u.protocol!=='https:' || u.username || u.password || u.port || !publicHost(u.hostname)) return '';
      return u.href;
    } catch(e) {return '';}
  }
  function domain(u) {
    var d=find(/^https:\/\/([a-z0-9.-]+)(?:[/?#]|$)/i,u).toLowerCase();
    return publicHost(d)?d.replace(/^www\./,''):'';
  }
  function allowed(u,base) {var d=domain(u);return !!d&&d===domain(base);}
  function cardPath(href){
    try{var u=new w.URL(href);return /[?#]/.test(u.href)?'':u.pathname;}catch(e){return '';}
  }
  // Accept only the www spelling of a built-in catalogue's exact same path.
  // Custom domains retain strict canonical equality. Do not follow redirects.
  function sameCanonical(raw,expected,site){
    var actual=url(raw,expected);
    if(!actual||url(expected)!==expected)return false;
    if(actual===expected)return true;
    return !!site&&domain(expected)===site.domain&&domain(actual)===site.domain&&
      actual.replace(/^https:\/\/www\./,'https://')===expected.replace(/^https:\/\/www\./,'https://')&&
      !!cardPath(expected)&&cardPath(actual)===cardPath(expected);
  }
  function doc(text) {
    // Detached inert fragment: never adopt, append or render remote nodes.
    // Consumers read only attributes/text; request() caps incoming HTML.
    if(typeof text!=='string'||text.length>3500000)throw new Error('HTML size or type');
    var t=document.createElement('template');
    t.innerHTML=text;
    return t.content;
  }
  function each(node,selector,cb) {Array.prototype.forEach.call(node.querySelectorAll(selector),cb);}
  function txt(node,sel) {var x=sel?node.querySelector(sel):node;return x?clean(x.textContent):'';}
  function searchPage(s,base,title) {
    var q=encodeURIComponent(title);
    if(s.id==='ua')return base+'search?q='+q;
    if(s.id==='fm')return base+'search/'+q;
    return base+'index.php?do=search&subaction=search&story='+q;
  }
  function resolution(text){
    var size=/\b(\d{3,5})\s*[x×]\s*(\d{3,4})(?!\d)/i.exec(text);
    if(size&&+size[2]>=144&&+size[2]<=4320)return +size[2];
    var exact=Number(find(/(?:^|\D)(\d{3,4})p(?![0-9a-z])/i,text));
    if(exact>=144&&exact<=4320)return exact;
    if(/(?:^|\W)(?:4k|uhd|2160)(?:\W|$)/i.test(text))return 2160;
    var height=Number(find(/(?:^|\D)(1440|1080|720|576|480|360)(?![0-9a-z])/i,text));
    return height||(/(?:^|\W)(?:full\s*hd|fhd)(?:\W|$)/i.test(text)?1080:0);
  }
  function qualityClass(value){
    var h=resolution(value),size=/\b(\d{3,5})\s*[x×]\s*(\d{3,4})(?!\d)/i.exec(value);
    if(!size||!h)return h;
    var width=+size[1],height=+size[2];
    // Letterboxed/cropped landscape frames can have fewer encoded lines.
    // Never infer a higher tier from an implausibly thin frame or width alone.
    if(height!==h||width<height||width>8192||width>height*3)return h;
    var tier=width>=7680&&height>=2560?4320:width>=3840&&height>=1280?2160:
      width>=2560&&height>=854?1440:width>=1920&&height>=640?1080:width>=1280&&height>=427?720:0;
    return Math.max(h,tier);
  }
  function qualityLabel(h){return h===2160?'4K':h===4320?'8K':h?h+'p':'';}
  // Keep explicit catalogue facts separate from metadata confirmed by a player.
  // A page for season 5 by itself establishes only one available season.
  function catalogueFacts(row,info,el){
    var attr=function(k){return el&&el.getAttribute(k)||'';};
    var text=clean((info||'')+' '+row.label).replace(/[–—−]/g,'-');
    // UASerials puts the season and episode in adjacent badges. Do not
    // interpret "1 сезон" + "7 серія" as a combined "сезон 7".
    if(row.site.id==='us'&&el){
      var badge=txt(el,'.short-label-level-1')||txt(el,'.short-label');
      if(/(?:сезон|season)/i.test(badge))text=badge.replace(/[–—−]/g,'-');
    }
    var range=/(?:^|\D)(\d{1,3})\s*-\s*(\d{1,3})\s*(?:сезон|season)/i.exec(text)||
      /(?:сезон[иы]?|seasons?)\s*[:№]?\s*(\d{1,3})\s*-\s*(\d{1,3})(?!\d)/i.exec(text);
    var total=attr('data-season-count')||attr('data-seasons')||
      find(/(?:^|\D)(\d{1,3})\s*(?:сезонів|сезон[иы]|сезонов|seasons)(?![a-zа-яіїєґ])/i,text)||
      find(/(?:сезонів|сезонов|seasons)\s*:\s*(\d{1,3})(?!\d)/i,text);
    if(range&&+range[1]>0&&+range[2]>=+range[1]){
      row.range=+range[1]+'–'+(+range[2]);row.season='';
    }else if(/^[1-9]\d{0,2}$/.test(total)){
      // A count is not a season number. Preserve an explicit season in the path.
      row.total=+total;
    }else if(!row.season){
      row.season=String(seasonNo(text)||'')||find(/(?:^|\D)(\d{1,3})\s*(?:сезон|season)/i,text)||
        find(/(?:сезон|season)\s*[:№]?\s*(\d{1,3})(?!\d)/i,text);
    }
    var quality=attr('data-quality')+' '+(info||'');
    row.height=resolution(quality);row.classHeight=qualityClass(quality);row.bad=lowQuality(quality);
    row.audio=uaAudio(attr('data-audio')+' '+quality);
    // Only explicit, card-local availability markers. Do not infer from a
    // release year, a title containing “трейлер”, or an adjacent recommendation.
    var flag=legacyNorm(attr('data-availability'));
    var marker=el&&el.querySelector('.th-soon,[data-availability="announcement"],[data-availability="trailer"]');
    if(marker)flag=legacyNorm(marker.getAttribute('data-availability')||txt(marker));
    row.announcement=/^(?:анонс|announcement|trailer|трейлер|скоро|coming soon)$/.test(flag);
    return row;
  }
  function uaResults(site,base,body){
    var list=[],seen={};
    each(doc(body),'a[href^="/movie/"]',function(a){
      var path=a.getAttribute('href');
      if(!/^\/movie\/[a-z0-9-]{1,180}$/.test(path)||seen[path]||list.length>=24)return;
      var label=txt(a,'h3')||clean((a.querySelector('img')||{}).title);
      if(!label)return;
      seen[path]=true;
      var meta=txt(a).replace(label,''),kind=/серіал|series|tv show/i.test(meta)?'series':/фільм|movie/i.test(meta)?'movie':'';
      var yr=metadataYear(meta);
      list.push(catalogueFacts({site:site,ids:catalogIds(a),label:label,alt:'',kind:kind,href:base+path.slice(1),year:yr,ambiguousYear:!yr&&!!year(meta),season:''},meta,a));
    });
    return list;
  }
  // A title page includes recommendations. Limit the player to the current title.
  function uaEmbed(body,href){
    var slug=find(/\/movie\/([a-z0-9-]+)$/,href);
    if(!slug)return '';
    var text=body.replace(/\\"/g,'"'),tag='"slug":"'+slug+'"',start=text.indexOf(tag);
    if(start<0)return '';
    var item=text.slice(start+tag.length,start+tag.length+30000).split('"slug":')[0];
    return find(/"player(?:1|2)?Url":"(https:\/\/ashdi\.vip\/(?:serial|vod)\/\d{1,12})"/,item);
  }
  function filmixPlayPath(path){return /^\/play\/[1-9]\d{0,11}$/.test(path);}
  function filmixResults(site,base,body){
    var posts=JSON.parse(body).posts,seen={},list=[];
    if(!Array.isArray(posts))throw new Error('format');
    function label(v){return typeof v==='string'?clean(v):'';}
    posts.slice(0,20).forEach(function(x){
      if(!x||typeof x!=='object'||Array.isArray(x))return;
      // Catalogue responses use several names for the original title. Only
      // accept explicit card links, never infer a playback URL from an ID.
      var original=label(x.original_name)||label(x.original_title)||label(x.orig_title);
      var raw=typeof x.link==='string'?x.link:typeof x.url==='string'?x.url:'';
      var link=url(raw,base),title=label(x.title)||original;
      var path=cardPath(link);
      if(!title||!allowed(link,base)||(!filmixPlayPath(path)&&!/^\/(?:[a-z0-9-]+\/){0,3}\d+-[a-z0-9_-]+\.html$/i.test(path))||seen[link])return;
      seen[link]=true;
      list.push(catalogueFacts({site:site,ids:{imdb:typeof x.imdb_id==='string'?x.imdb_id:undefined,tmdb:typeof x.tmdb_id==='string'||typeof x.tmdb_id==='number'?x.tmdb_id:undefined},href:link,label:title,year:typeof x.year==='string'||typeof x.year==='number'?year(x.year):'',alt:original,season:''},label(x.quality)));
    });
    return list;
  }
  // The catalogue marks some films as Series. Require the same IMDb ID, year,
  // title and a film entry on that title's own page before correcting its type.
  function uaMovieId(body,href){
    var tag=find(/<iframe\s+src="https:\/\/ashdi\.vip\/vod\/\d{1,12}" data-sv-imdb="(tt\d{5,12})"/i,body);
    if(tag)return tag;
    if(!/^https:\/\/ashdi\.vip\/vod\/\d{1,12}$/.test(uaEmbed(body,href)))return '';
    var slug=find(/\/movie\/([a-z0-9-]+)$/,href),text=body.replace(/\\"/g,'"');
    var pos=text.indexOf('"slug":"'+slug+'"');
    if(!slug||pos<0)return '';
    var part=text.slice(pos+slug.length+9,pos+30000).split('"slug":')[0].split('}}],["$"')[0];
    return find(/"imdbId":"(tt\d{5,12})"/,part);
  }
  function euCardPath(path){
    return /^\/(?:filmy|seriesss|multfilmy|cartoon|anime)\/\d{1,12}-[a-z0-9_-]{1,180}\.html$/i.test(path);
  }
  function euResults(site,base,body){
    var root=doc(body),list=[],seen={};
    each(root.querySelector('#dle-content')||root,'a.movie-title[href]',function(a){
      var href=url(a.getAttribute('href'),base);
      if(!allowed(href,base)||seen[href]||list.length>=24)return;
      var path=cardPath(href);
      if(!euCardPath(path))return;
      var label=txt(a),box=a.nextElementSibling;
      if(!label||!box||!box.classList.contains('movie-desc'))return;
      var yr=year(txt(box,'a[href*="/xfsearch/year/"]'));
      var sn=find(/(?:^|\s)(\d{1,3})\s*(?:сезон|season)\s*$/i,label);
      seen[href]=true;
      list.push(catalogueFacts({site:site,href:href,ids:catalogIds(a),label:label,year:yr,alt:'',season:sn,
        kind:sn||/^\/seriesss\//i.test(path)?'series':/^\/(?:filmy|cartoon)\//i.test(path)?'movie':''},txt(box),a));
    });
    return list;
  }
  function euPlayers(root){
    var list=[];
    each(root,'[data-player-panel="ashdi"] [data-kind="player"] textarea.uakino-embed__source',function(el){
      var link=txt(el);
      if(isFilmEmbed(link)&&list.indexOf(link)===-1&&list.length<3)list.push(link);
    });
    return list;
  }
  function searchSection(text) {
    // Slice only an unambiguous search container. Unknown markup keeps the full response.
    if(text.length<4096)return text;
    var start=/<div\s+id=(?:"dle-content"|'dle-content')\s*>/ig;
    var match=start.exec(text),pos=start.lastIndex;
    if(!match||start.test(text))return text;
    var before=text.slice(0,match.index);
    if(before.lastIndexOf('<!--')>before.lastIndexOf('-->'))return text;
    var lower=before.toLowerCase();
    if(['script','template','textarea','style','noscript'].some(function(t){
      return lower.lastIndexOf('<'+t)>lower.lastIndexOf('</'+t+'>');
    }))return text;
    var tags=/<\/?(?:div|script|style|template|textarea|noscript)(?=[\s>])|<!--/ig,depth=1,tag;
    tags.lastIndex=pos;
    while((tag=tags.exec(text))){
      if(!/^<\/?div$/i.test(tag[0]))return text;
      var end=text.indexOf('>',tags.lastIndex);
      if(end<0||end-tags.lastIndex>2048||/[<>]/.test(text.slice(tags.lastIndex,end)))return text;
      tags.lastIndex=end+1;
      depth+=tag[0].charAt(1)==='/'?-1:1;
      if(!depth)return text.slice(match.index,end+1);
      if(depth>180)return text;
    }
    return text;
  }
  function parseResults(s,base,text) {
    if(/^(?:us|en|kt|eu)$/.test(s.id)&&base==='https://'+s.domain+'/')text=searchSection(text);
    if(s.id==='eu')return euResults(s,base,text);
    if(s.id==='ua')return uaResults(s,base,text);
    var root=doc(text), block=root.querySelector('#dle-content')||root, out=[], seen={};
    function read(a) {
      var href=url(a.getAttribute('href'),base);
      if (!allowed(href,base) || !/(?:\/\d+-[^/?#]+\.html|\/[a-z-]+\/[a-z0-9-]+\/)$/i.test(href) ||
          /\/(?:page|xfsearch|tags|user|year|genre|category)\//i.test(href) || seen[href] || out.length>=24) return;
      var img=a.querySelector('img'), par=a.parentNode, next=a.nextElementSibling;
      if(s.id==='uk' && !a.classList.contains('item__title')){
        var wrap=a.closest&&a.closest('.item,.movie-item');
        if(wrap&&wrap.querySelector('a.item__title'))return;
      }
      var label=txt(a,'.vi-title,.th-title,.info-title,.card-link__text,h2,h3,.movie-title') ||
          (img && clean(img.getAttribute('alt'))) || txt(a) || clean(a.getAttribute('title'));
      label=label.replace(/^(?:постер до|дивитися)\s+/i,'').replace(/\s+онлайн.*$/i,'');
      if (!label || label.length>155 || /^(?:додано|дивитися|докладніше|детальніше)$/i.test(label)) return;
      var info=txt(a,'.th-subtitle,.short-label,.short_subtitle,.info-original.--opacity,.th-episode')+' '+(next?txt(next):'');
      if(s.id==='kl' && par && par.nextElementSibling)info+=' '+txt(par.nextElementSibling);
      if(s.id==='uk'&&a.classList.contains('item__title')){
        var box=a.closest&&a.closest('.item');
        info=box?txt(box,'.item__year,[itemprop="datePublished"],.item__meta'):'';
      }
      var facts=[];
      each(a,'.short-label,.th-quality,.quality,.season,.audio,.vi-quality,.item__quality',function(node){
        if(facts.length<8)facts.push(txt(node).slice(0,80));
      });
      if(s.id==='en'&&par&&par.querySelector)facts.push(txt(par,'.label_quel-hd,.label_quel'));
      var alt=par && par.querySelector ? txt(par,'.th-title-oname,.short_subtitle') : '',explicitOriginal=false;
      // Read the original only from this card, never the first sibling
      // result in a shared list. A generic subtitle may hold other facts.
      if(s.id==='us'&&par&&par.querySelector('.th-title-oname')){
        var boxUs=a.closest&&a.closest('.short-item,.short-cols')||par;
        alt=boxUs&&boxUs.querySelectorAll('a.short-img').length<=1?txt(boxUs,'.th-title-oname'):'';
        explicitOriginal=!!alt;
      }
      if(s.id==='uf'&&a.classList.contains('vi-img')&&img)alt=clean(img.getAttribute('alt'));
      var explicit=a.getAttribute('data-year')||txt(a,'[itemprop="datePublished"],.item__year,.th-year,.year');
      var dateInfo=explicit||withoutTitles(info,[label,alt]),yr=metadataYear(dateInfo);
      if(!yr&&!explicit&&!year(dateInfo))yr=bracketYear(label);
      // A formerly inferred year must not turn into an automatic match
      // merely because we now correctly report that year as unknown.
      var ambiguousYear=!yr&&!!(year(info)||year(label)||year(alt)||year(href.replace(/^.*?\/\d+-/,'')));
      var sn=find(/(?:sezon|season)[- ]?(\d{1,3})(?!\d)/i,href);
      seen[href]=true;
      out.push(catalogueFacts({site:s,ids:catalogIds(a),href:href,label:label,year:yr,ambiguousYear:ambiguousYear,season:sn,alt:alt,explicitOriginal:explicitOriginal},info+' '+facts.join(' '),a));
    }
    function scan(selector){
      var links=block.querySelectorAll(selector);
      for(var i=0;i<links.length&&out.length<24;i++)read(links[i]);
    }
    scan(s.selector);
    if(!out.length && block!==root)scan('a[href]');
    return out;
  }
  // Compare only IDs explicitly attributed to this search result, never adjacent recommendations.
  function catalogIds(a){
    return {imdb:a.getAttribute('data-imdb-id')||a.getAttribute('data-imdb'),
      tmdb:a.getAttribute('data-tmdb-id')||a.getAttribute('data-tmdb')};
  }
  function idMatch(r,card){
    var other=r.ids||{},our=card.external_ids||{},found=false;
    var imdb=card.imdb_id||our.imdb_id;
    var tmdb=card.tmdb_id||(card.source==='tmdb'?card.id:null);
    if(/^tt\d{5,12}$/.test(imdb)&&/^tt\d{5,12}$/.test(other.imdb)){
      if(imdb!==other.imdb)return -1;
      found=true;
    }
    if(/^[1-9]\d{0,11}$/.test(tmdb)&&/^[1-9]\d{0,11}$/.test(other.tmdb)){
      if(String(tmdb)!==String(other.tmdb))return -1;
      found=true;
    }
    return found?1:0;
  }
  function isSeries(card){
    return !!(card.first_air_date||card.original_name||card.seasons||card.media_type==='tv');
  }
  // Partial matches are useful in the manual picker, never for unattended selection.
  function matchTitle(value,series){
    var text=String(value||'').replace(/\s*[(\[]((?:19|20)\d{2})[)\]]\s*$/,'')
      .replace(/\s+[(\[]?\d{1,3}(?:\s*[-–—]\s*\d{1,3})?\s*(?:сезон(?:и|ів|ы|ов)?|seasons?)[)\]]?\s*$/i,'')
      .replace(/\s+[(\[]?(?:сезон[иы]?|seasons?)\s*[:№]?\s*\d{1,3}(?:\s*[-–—]\s*\d{1,3})?[)\]]?\s*$/i,'');
    // Keep catalogue title suffixes consistent with seasonNo(), but only
    // for series identity. Don't broaden film-title matching.
    if(series)text=text.replace(/\s+[(\[]?\d{1,3}(?:\s*[-‑–—]?\s*(?:ий|ій|й))?\s*[-‑–—._]?\s*(?:сезон|season)[)\]]?\s*$/i,'')
      .replace(/\s+[(\[]?(?:сезон|season)\s*[:№#._\-‑–—]?\s*\d{1,3}[)\]]?\s*$/i,'');
    return norm(text);
  }
  // Use the alternatives already supplied by Lampa. No extra TMDB credentials.
  function titleSet(card){
    var list=[],known={},local=[],preferred=[],rest=[];
    function add(v,alias){
      if(typeof v!=='string')return;
      var label=clean(v),key=norm(label);
      // Edition labels can appear in the alternative-title array. They are not
      // film names and would make catalogue searches return unrelated movies.
      if(alias&&/^(?:режисерська версія|режисерська редакція|режиссерская версия|режиссёрская версия|розширена версія|театральна версія|directors cut|director s cut|extended edition|extended cut|theatrical cut|theatrical version)$/.test(key))return;
      if(!key||known[':'+key])return;
      known[':'+key]=true;list.push(label);
    }
    [card.title,card.name,card.original_title,card.original_name].forEach(function(v){add(v,false);});
    var alt=card.alternative_titles||{};
    [alt,alt.titles,alt.results,card.alternative_names,card.aliases].forEach(function(rows){
      if(!Array.isArray(rows))return;
      rows.slice(0,150).forEach(function(row){
        if(!row)return;
        var title=typeof row==='string'?row:row.title||row.name;
        if(!title)return;
        if(/^UA$/i.test(row.iso_3166_1||'')||/[іїєґ]/i.test(title))local.push(title);
        else if(/^(US|GB|CA|AU)$/i.test(row.iso_3166_1||''))preferred.push(title);
        else rest.push(title);
      });
    });
    local.concat(preferred,rest).forEach(function(v){add(v,true);});
    return list;
  }
  function titleKeys(value,series){
    var text=clean(value).replace(/\s+(?:дивитись|дивитися|переглянути)(?:\s+онлайн)?\s*$/i,'');
    var key=matchTitle(text,series),joined=matchTitle(text.replace(/([a-zа-яіїєґ])[-\u2010\u2011](?=[a-zа-яіїєґ])/ig,'$1'),series);
    return key!==joined?[key,joined]:[key];
  }
  function titleMeta(card){
    var labels=titleSet(card),keys=[],normalized=labels.map(norm).filter(Boolean);
    labels.forEach(function(label){keys=keys.concat(titleKeys(label,isSeries(card)));});
    return {labels:labels,keys:keys,normalized:normalized,hints:normalized.map(accentHint),spellings:normalized.map(spellingHint)};
  }
  function named(r,card,meta){
    var keys=(meta||titleMeta(card)).keys;
    return [r.label,r.alt].some(function(v){
      return String(v||'').split(/\s+\/\s+|•/).some(function(t){
        return titleKeys(t,isSeries(card)).some(function(k){return k&&keys.indexOf(k)!==-1;});
      });
    });
  }
  // Catalogue labels can be useful search hints, but are not proof of identity.
  // Only suggest localized alternatives from an independently matched row with
  // a matching year or explicit ID. Never add them to trusted titleSet(card).
  function catalogueAliases(rows,card,meta){
    meta=meta||titleMeta(card);
    var known=meta.normalized,seen={},out=[],cy=year(card.release_date||card.first_air_date||card.year);
    rows.forEach(function(r){
      if(r.guide||r.indexed||r.announcement||!trusted(r,card,meta)||(!(cy&&r.year===cy)&&idMatch(r,card)!==1))return;
      [r.label,r.alt].forEach(function(v){
        String(v||'').split(/\s+\/\s+|•/).forEach(function(part){
          var label=clean(part),key=matchTitle(label,isSeries(card));
          if(!key||label.length>100||label.length<3||
            !/[а-яіїєґ]/i.test(label)||/https?:|[<>]|\bwww\.|[\/\\]|(?:дивитись|дивитися|онлайн|режисерськ|режиссерск|розширена версія|сезон|серія)/i.test(label)||
            known.indexOf(key)!==-1||seen[':'+key])return;
          // Match normalization must not be weaker for a search hint.
          var keys=titleKeys(label,isSeries(card));
          if(known.some(function(k){return keys.indexOf(k)!==-1;}))return;
          seen[':'+key]=true;
          if(out.length<6)out.push({title:label,source:r.site.name});
        });
      });
    });
    return out;
  }
  // Use one conservative season parser for coverage, tiles and playback.
  // Short S07 and flat S07E03 labels are explicit; bare numbers are not.
  function seasonNo(label){
    var text=clean(label);
    var pair=find(/(?:^|\s)(\d{1,3})\s*(?:сезон|season)\s+\d{1,4}\s*(?:серія|серия|епізод|episode)/i,text);
    if(pair)return Number(pair);
    return Number(find(/(?:^|[\s[(·:])(?:сезон|season)\s*[:№#._\-‑–—]?\s*(\d{1,3})(?!\d)/i,text)||
      find(/(?:^|[\s[(·:])(\d{1,3})(?:\s*[-‑–—]?\s*(?:ий|ій|й))?\s*[-‑–—._]?\s*(?:сезон|season)(?=$|[\s\])·:–—._-])/i,text)||
      find(/^s(\d{1,3})(?=$|e\d{1,4}(?:$|[\s:·–—.-])|[\s:·–—.-])/i,text))||0;
  }
  function seasonNumbers(row){
    var numbers={},pair=/^(\d{1,3})\s*[-–—]\s*(\d{1,3})$/.exec(row.range||'');
    if(+row.season>0)numbers[+row.season]=true;
    if(pair&&+pair[1]>0)for(var n=+pair[1];n<=+pair[2];n++)numbers[n]=true;
    Object.keys(row.guide||row.seenSeasons||{}).forEach(function(k){if(+k>0)numbers[k]=true;});
    return numbers;
  }
  function seasonCountLabel(n){
    var t=n%100,d=n%10;
    return n+' '+(t>=11&&t<=14?'сезонів':d===1?'сезон':d>=2&&d<=4?'сезони':'сезонів');
  }
  // Only playable leaves contribute. Do not add a voice, a mirror or an
  // episode twice, and do not combine quality from one voice with another.
  function lowQuality(text){
    return /(?:^|[^a-zа-яіїєґ])(?:camrip|hdcam|telesync|hdts|tsrip|екранка)(?:$|[^a-zа-яіїєґ])/i.test(text);
  }
  function betterMedia(a,b){
    return Number(!!a.bad)-Number(!!b.bad)||Number(!!b.audio)-Number(!!a.audio)||(b.classHeight||b.height||0)-(a.classHeight||a.height||0)||(b.height||0)-(a.height||0);
  }
  function playerFacts(p){
    var best=null,seasons={};
    function walk(list,sn,audio,poor){
      list.forEach(function(n){
        var label=n.label||'',ua=audio||uaAudio(label);
        var number=n.nodes?(seasonNo(label)||sn):(sn||seasonNo(label));
        var bad=poor||lowQuality(label);
        if(n.nodes)return walk(n.nodes,number,ua,bad);
        if(!n.url)return;
        if(number)seasons[number]=true;
        var height=resolution(topFormat(n.formats))||resolution(label);
        var item={height:height,classHeight:resolution(topFormat(n.formats))||qualityClass(label),audio:ua,bad:bad};
        if(!best||betterMedia(item,best)<0)best=item;
      });
    }
    walk(p.nodes,0,false,false);
    best=best||{height:0,audio:false};
    best.seasons=seasons;
    return best;
  }
  function notePlayer(row,p){
    var facts=p.facts=playerFacts(p);
    row.seenSeasons=row.seenSeasons||{};
    Object.keys(facts.seasons).forEach(function(k){row.seenSeasons[k]=true;});
    var prev=row.nativeInfo;
    if(!prev||betterMedia(facts,prev)<0)row.nativeInfo=facts;
  }
  // An extra part number is only a reason to check a page. It never proves
  // a match on its own. Avoid confusing a sequel with its original film.
  function numberedTitle(row,card){
    var stripped=String(row.label||'').replace(/\s+\d{1,2}\s*:\s*(?=\S)/,': ');
    return stripped!==row.label&&norm(stripped)===norm(card.title);
  }
  // Ignore the catalogue ID and nonterminal digits. Conflicting hints
  // cannot break a tie. Never write a hint to row.year or to the cache.
  function filmHint(row){
    var slug=find(/\/\d{1,12}-([a-z0-9_-]+)\.html$/i,row.href);
    var suffix=find(/[-_]((?:19|20)\d{2})$/,slug);
    var label=find(/(?:\s|\(|\[)((?:19|20)\d{2})[)\]]?$/,row.label);
    return suffix&&label&&suffix!==label?'':suffix||label;
  }
  function verifyFilm(row,html,card,strictOriginal){
    var us=row.site.id==='us',root=doc(html),canonical=root.querySelector('link[rel="canonical"]');
    if(!canonical||!sameCanonical(canonical.getAttribute('href'),row.href,row.site))return false;
    var title=txt(root,'title'),heading=txt(root,us?'h1 [itemprop="name"]':'h1');
    var original=txt(root,us?'.short-header .oname':'.foriginal');
    var y=pageYear(txt(root,us?'.short-list a[href*="/year/"]':'.fsubtitle'),title,heading,original);
    if(!heading||!y||conflict(row,card))return false;
    if(/серіал|(?:\d+)\s*сезон/i.test(title)||matchTitle(heading.replace(/\s+дивит(?:ись|ися)\s+онлайн.*$/i,''))!==matchTitle(row.label))return false;
    if(y!==year(card.release_date||card.year)){
      // A confirmed mismatch belongs in the manual list, even if the slug
      // suggested the requested year. Never promote this page to a match.
      if(us&&!row.year)row.otherYear=y;
      return false;
    }
    var ref=root.querySelector('.short-header a[data-text="imdb"],a.fimdb[href]'),imdb=ref&&find(/^https:\/\/(?:www\.)?imdb\.com\/title\/(tt\d{5,12})\/?$/i,ref.getAttribute('href'));
    var ids={imdb:imdb||(row.ids||{}).imdb,tmdb:(row.ids||{}).tmdb};
    var proof={ids:ids,alt:original,label:row.label,year:y,kind:'movie',href:row.href};
    if(!trusted(proof,card))return false;
    if(us&&original&&card.original_title&&idMatch(proof,card)!==1&&
        matchTitle(original)!==matchTitle(card.original_title))return false;
    if((strictOriginal||numberedTitle(row,card))&&idMatch(proof,card)!==1&&(!card.original_title||norm(original)!==norm(card.original_title)))return false;
    row.year=y;row.ambiguousYear=false;row.alt=original||row.alt;row.ids=ids;row.kind='movie';row.checkedPage=html;row.verified=true;
    var quality=txt(root,'.fquality');
    if(resolution(quality)){row.height=resolution(quality);row.classHeight=qualityClass(quality);}
    return true;
  }
  // A dated list entry can skip verifyFilm(). Veto contradictory detail
  // metadata before reading any player, including a cached preview.
  function filmPageConflict(root,row,card){
    var link=root.querySelector('link[rel="canonical"]');
    var ref=root.querySelector('.short-header a[data-text="imdb"]');
    var imdb=ref&&find(/^https:\/\/(?:www\.)?imdb\.com\/title\/(tt\d{5,12})\/?$/i,ref.getAttribute('href'));
    var y=metadataYear(txt(root,'.short-list a[href*="/year/"]')),wanted=year(card.release_date||card.year);
    var original=txt(root,'.short-header .oname'),heading=txt(root,'h1 [itemprop="name"]');
    if(link&&!sameCanonical(link.getAttribute('href'),row.href,row.site))return true;
    if(y&&wanted&&y!==wanted||idMatch({ids:{imdb:imdb}},card)<0)return true;
    if(/серіал|\d+\s*сезон/i.test(txt(root,'title')))return true;
    if(idMatch(row,card)===1||idMatch({ids:{imdb:imdb}},card)===1)return false;
    if(heading&&matchTitle(heading)!==matchTitle(row.label)&&!named({label:heading},card))return true;
    return !!(original&&card.original_title&&matchTitle(original)!==matchTitle(card.original_title));
  }
  function recentFilm(card){
    var yyyy=Number(year(card.release_date||card.year)),now=new Date().getFullYear();
    return !isSeries(card)&&yyyy>=now-1&&yyyy<=now+1;
  }
  function seasonLimit(card){
    var n=Number(card.number_of_seasons);
    if(n>0&&n<=999&&n===Math.floor(n))return n;
    // A partial list of seasons does not establish the last season.
    return 0;
  }
  function outsideSeasons(row,card){
    var max=seasonLimit(card);
    return !!max&&(+row.season>max||+row.total>max||+find(/(\d+)$/,row.range)>max);
  }
  // Homonyms with different originals may belong to different years.
  // Verify the one remaining in-range candidate before trusting its title.
  function verifySeriesYear(row,body,card){
    if(outsideSeasons(row,card)||idMatch(row,card)<0)return false;
    var root=doc(body),link=root.querySelector('link[rel="canonical"]');
    if(!link||!sameCanonical(link.getAttribute('href'),row.href,row.site))return false;
    var heading=txt(root,'h1 [itemprop="name"]'),original=txt(root,'.short-header .oname');
    if(!/серіал/i.test(txt(root,'title'))||!heading||matchTitle(heading,true)!==matchTitle(row.label,true)||
        !original||matchTitle(original,true)!==matchTitle(row.alt,true))return false;
    var pageInfo=catalogueFacts({site:row.site,label:'',season:''},txt(root,'title'));
    if(outsideSeasons(pageInfo,card)||pageInfo.season&&row.season&&+row.season!==+pageInfo.season)return false;
    var y=metadataYear(txt(root,'.short-list a[href*="/year/"]'));
    if(!y||y!==year(card.first_air_date||card.year))return false;
    var ref=root.querySelector('.short-header a[data-text="imdb"]');
    var imdb=ref&&find(/^https:\/\/(?:www\.)?imdb\.com\/title\/(tt\d{5,12})\/?$/i,ref.getAttribute('href'));
    var ids={imdb:imdb||(row.ids||{}).imdb,tmdb:(row.ids||{}).tmdb};
    if(idMatch({ids:ids},card)<0)return false;
    row.ids=ids;row.year=y;row.seriesYearVerified=true;row.checkedPage=body;
    return true;
  }
  function conflict(r,card){
    var y=year(card.release_date||card.first_air_date||card.year),tv=isSeries(card);
    if(idMatch(r,card)<0)return 'Інший ідентифікатор';
    if(y&&r.year&&y!==r.year)return 'Інший рік';
    if(!tv&&r.explicitOriginal&&card.original_title&&idMatch(r,card)!==1&&
        matchTitle(r.alt)!==matchTitle(card.original_title))return 'Інша оригінальна назва';
    if(tv&&outsideSeasons(r,card))return 'Сезон поза межами картки';
    if(tv&&!r.seriesYearVerified&&r.site&&r.site.id==='us'&&r.alt&&card.original_name&&idMatch(r,card)!==1&&
        matchTitle(r.alt,true)!==matchTitle(card.original_name,true)&&
        !named({label:r.alt},card))return 'Інша оригінальна назва';
    if((r.kind==='movie'&&tv)||(r.kind==='series'&&!tv))return 'Інший тип контенту';
    if(!tv&&(r.season||r.range||r.total||/\/(serialy|serials|seriesss|tv-series|series|multserialy|tv-shows)\//i.test(r.href)))return 'У каталозі серіал';
    if(tv&&!r.season&&!r.range&&!r.total&&/\/(films|filmy|movies)\//i.test(r.href))return 'У каталозі фільм';
    return '';
  }
  function trusted(r,card,meta){
    if(r.indexed)return true;
    if(conflict(r,card))return false;
    return idMatch(r,card)>0||(!r.ambiguousYear&&named(r,card,meta));
  }
  // Some catalogues discard every word shorter than three characters.
  // These are public title references, never episode or playback addresses.
  var shortSeriesIndex = [
    {tmdb:'254630',imdb:'tt32375763',name:'12 12 12',year:'2026',season:1,
      us:'13498-12-12-12.html',kt:'11188-12-12-12.html',uf:'serials/12-12-12/',episodes:8}
  ];
  function checkSeriesPage(r,html){
    var root=doc(html),us=r.site.id==='us';
    var canonical=root.querySelector('link[rel="canonical"]');
    if(!canonical||!sameCanonical(canonical.getAttribute('href'),r.href,r.site))return false;
    var title=txt(root,'title'),subtitle=txt(root,'.fsubtitle');
    if(!/серіал/i.test(title))return false;
    var heading=txt(root,us?'h1 [itemprop="name"]':'h1').replace(/\s+дивит(?:ись|ися)\s+онлайн.*$/i,'');
    var sn=find(/(?:^|\s)(\d{1,3})\s+сезон/i,us?title:subtitle);
    var yr=us?year(txt(root,'.short-list a[href*="/year/"]')):find(/\(((?:19|20)\d{2})\)/,subtitle);
    if(!yr||yr!==r.year||+sn!==+r.season||norm(heading)!==norm(r.label))return false;
    if(us){
      var id=root.querySelector('.short-header a[data-text="imdb"]');
      if(!id||find(/^https:\/\/(?:www\.)?imdb\.com\/title\/(tt\d{5,12})\/?$/i,id.getAttribute('href'))!==r.ids.imdb)return false;
    }
    return true;
  }
  function lookupShortSeries(site,card,q,target,request,finish){
    if((site.id!=='us'&&site.id!=='kt'&&site.id!=='uf')||host(site)!==site.domain)return false;
    if(card.media_type==='movie'||!(card.media_type==='tv'||card.original_name||card.first_air_date))return false;
    var label=clean(card.name||card.title||card.original_name),key=norm(q);
    if(!key||key!==norm(label)||key.split(' ').some(function(t){return t.length>=3;}))return false;
    var season=Number(target.season||1),yr=year(card.first_air_date||card.year||card.release_date);
    if(season!==1||!yr)return false;
    var imdb=card.imdb_id||(card.external_ids||{}).imdb_id||'';
    var tmdb=String(card.tmdb_id||((!card.source||card.source==='tmdb')&&card.id)||'');
    if(shortSeriesIndex.some(function(h){
      return (h.tmdb===tmdb&&imdb&&imdb!==h.imdb)||(h.imdb===imdb&&tmdb&&tmdb!==h.tmdb);
    }))return false;
    var hint=shortSeriesIndex.filter(function(h){
      return h.name===key&&h.year===yr&&h.season===season&&(tmdb===h.tmdb||imdb===h.imdb)&&
        (!tmdb||tmdb===h.tmdb)&&(!imdb||imdb===h.imdb);
    })[0];
    var byId=site.id==='us'&&/^tt\d{5,12}$/.test(imdb);
    if(!hint&&!byId)return false;
    var base='https://'+site.domain+'/',known=hint&&hint[site.id]?base+hint[site.id]:'';
    // A directory of public episode pages, not a claim that video is available.
    if(site.id==='uf'){
      if(!known||!hint.episodes)return false;
      var guide={},seasonPart=season<10?'0'+season:season;
      guide[season]={};
      for(var i=1;i<=hint.episodes;i++){
        guide[season][i]=[known+'season-'+seasonPart+'-episode-'+(i<10?'0':'')+i+'/',''];
      }
      finish(site,'',[{site:site,label:label,alt:'',href:known,year:yr,season:String(season),kind:'series',
        ids:{imdb:hint.imdb,tmdb:hint.tmdb},guide:guide}]);
      return true;
    }
    function readPage(href){
      if(!href||href.indexOf(base)!==0||!/^\d{1,12}-[a-z0-9_-]{1,180}\.html$/i.test(href.slice(base.length))){
        return finish(site,'',[]);
      }
      var row={site:site,label:label,alt:'',href:href,year:yr,season:String(season),kind:'series',
        ids:{imdb:imdb||hint.imdb,tmdb:hint?hint.tmdb:''},shortSeries:true};
      request(href,base,function(err,body){
        if(err)return finish(site,err,[],false,'Картка');
        var ok=false;
        try{ok=checkSeriesPage(row,body);}catch(ignore){}
        if(!ok)return finish(site,'Не підтверджено назву, рік або сезон',[]);
        row.checkedPage=body;
        finish(site,'',[row]);
      });
    }
    // Use a known, validated series page directly. Other short titles still need IMDb search.
    if(known){readPage(known);return true;}
    request(searchPage(site,base,imdb),base,function(err,body){
      if(err)return finish(site,err,[]);
      var matches=[];
      try{
        matches=parseResults(site,base,body).filter(function(r){
          return norm(r.label)===key&&(!r.year||r.year===yr)&&Number(r.season)===season;
        });
      }catch(ignore){}
      readPage(matches.length===1?matches[0].href:'');
    });
    return true;
  }
  function seriesShortcut(results,current,failed,open){
    var next=results.filter(function(v){
      return v.shortSeries&&v.site.id!==current.site.id&&isOn(v.site.id,v.site.initial)&&
        (!failed||!failed[v.site.id])&&norm(v.label)===norm(current.label)&&
        (!current.year||v.year===current.year)&&(!current.season||+current.season===+v.season);
    })[0];
    if(next)return entry('Інше джерело · '+next.site.name,next.label+' · Сезон '+next.season,function(){open(next);});
  }
  function rank(r,q,card,meta) {
    meta=meta||titleMeta(card);
    var query=norm(q),names=query?[query].concat(meta.normalized):meta.normalized;
    var hints=(query?[accentHint(query)]:[]).concat(meta.hints||meta.normalized.map(accentHint));
    var spellings=(query?[spellingHint(query)]:[]).concat(meta.spellings||meta.normalized.map(spellingHint));
    var score=0, cy=year(card.release_date||card.first_air_date||card.year);
    (r.label+' / '+r.alt).split(/\s+\/\s+|•/).forEach(function(part) {
      var key=norm(part),hint=accentHint(key),spelling=spellingHint(key);
      names.forEach(function(n,i) {
        if(key===n) score=Math.max(score,100);
        else if(hint===hints[i]&&key&&n)score=Math.max(score,70);
        else if(sameSpelling(spelling,spellings[i]))score=Math.max(score,60);
        else if(key.indexOf(n+' ')===0) score=Math.max(score,65);
        // Match complete normalized words only; e.g. Ліс must not match Лісник.
        else if((' '+key+' ').indexOf(' '+n+' ')!==-1) score=Math.max(score,45);
      });
    });
    if(!trusted(r,card,meta))return Math.min(74,score);
    return (idMatch(r,card)>0?150:cy && r.year===cy?125:100)+(r.season?3:0);
  }
  // Restrict embedded players to known HTTPS hosts. Do not load ads, scripts or arbitrary iframes.
  var players=['hdvbua.pro','ashdi.vip','zetvideo.net','tortuga.wtf','ashdi.com','hdvbua.com'];
  function frames(root,base,direct) {
    var list=[];
    each(root,'iframe,video,video source,[data-player],[data-video]',function(el) {
      if(direct&&el.nodeName==='SOURCE')return;
      if(direct&&el.nodeName==='VIDEO'){
        var leaf=videoElement(el,base,true);
        if(leaf&&list.length<8&&list.indexOf(leaf.url)<0){
          direct[leaf.url]=leaf;list.push(leaf.url);
        }
        if(leaf||!el.getAttribute('data-player')||el.getAttribute('src')||el.getAttribute('data-src'))return;
      }
      var u=url(el.getAttribute('data-src')||el.getAttribute('src')||el.getAttribute('data-player')||el.getAttribute('data-video'),base);
      if (!u || (!allowed(u,base) && players.indexOf(domain(u))<0) || /trailer|[?&]tr=1|трейлер/i.test(u+' '+el.title) || list.indexOf(u)>=0) return;
      if (list.length<8) list.push(u);
    });
    return list;
  }
  // Only read a quoted string or a JSON array. Never run code from the page.
  function fileData(text) {
    var re=/(?:^|[\s,{])["']?file["']?\s*:\s*/gi,m,i,c,j,quote,depth,raw,value,ans=[],attempts=0;
    while ((m=re.exec(text)) && ++attempts<=24) {
      i=re.lastIndex; c=text.charAt(i);
      if (c==='"'||c==="'") {
        for(j=i+1;j<text.length;j++) {
          if(text.charAt(j)==='\\') j++;
          else if(text.charAt(j)===c) break;
        }
        if(j>=text.length) continue;
        raw=text.slice(i+1,j); re.lastIndex=j+1;
        value=raw.replace(/\\(['"\\/])/g,'$1').replace(/\\u0026/g,'&').trim();
        if(value.charAt(0)==='[') {
          try{value=JSON.parse(value);}catch(e){try{value=JSON.parse(raw);}catch(ignore){}}
        }
        ans.push(value);
      } else if(c==='[') {
        depth=0;quote=false;
        for(j=i;j<text.length;j++) {
          c=text.charAt(j);
          if(quote && c==='\\'){j++;continue;}
          if(c==='"') quote=!quote;
          if(!quote && c==='[') depth++;
          if(!quote && c===']' && --depth===0) break;
        }
        try{ans.push(JSON.parse(text.slice(i,j+1)));re.lastIndex=j+1;}catch(ignore2){}
      }
    }
    return ans;
  }
  function mediaUrl(raw,base) {
    var u=url(raw,base);
    return u && /\.(?:m3u8|mp4|webm)$/i.test(u.split(/[?#]/)[0]) ? u : '';
  }
  // Accept explicit captions attached to the same video. Never fetch them here.
  function captionList(value,base,leaf){
    var rows=[],seen={};
    if(!value)return rows;
    (Array.isArray(value)?value:[value]).slice(0,16).forEach(function(item){
      if(!item||rows.length>=8)return;
      var line=typeof item==='string'?item:'',name=line?find(/^\s*\[([^\]]+)\]/,line):item.label||item.title||item.language;
      var path=line?line.replace(/^\s*\[[^\]]+\]/,''):item.url||item.file||item.src;
      var link=url(path,base);
      if(!link||seen[link]||!/\.(?:srt|vtt)$/i.test(link.split(/[?#]/)[0]))return;
      if(!allowed(link,base)&&!allowed(link,leaf.url))return;
      seen[link]=true;
      rows.push({url:link,label:clean(name).slice(0,60)||'Субтитри '+(rows.length+1)});
    });
    return rows;
  }
  function tree(data,base) {
    var count=0,truncated=false;
    function walk(v,level) {
      if(!v)return [];
      if(level>7||++count>2500){truncated=true;return [];}
      if(Array.isArray(v)) {
        var out=[],end=Math.min(v.length,750);
        if(end<v.length)truncated=true;
        for(var i=0;i<end;i++){
          if(count>=2500){truncated=true;break;}
          var group=walk(v[i],level+1);
          for(var k=0;k<group.length;k++)out.push(group[k]);
        }
        return out;
      }
      if(typeof v==='object') {
        var label=clean(v.title||v.name), inner=walk(v.folder||v.file||v.url,level+1);
        if(!inner.length) return [];
        if(v.folder || inner.length>1) return [{label:label||'Варіанти',nodes:inner}];
        if(label) inner[0].label=label;
        if(inner[0].url && (v.subtitles||v.subtitle)){
          var tracks=captionList(v.subtitles||v.subtitle,base,inner[0]);
          if(tracks.length)inner[0].subtitles=tracks;
        }
        if(typeof v.poster==='string'){var poster=url(v.poster,base);if(poster&&(/(^|\.)(ashdi\.vip|hdvbua\.pro|zetvideo\.net)$/.test(domain(poster))||allowed(poster,base)))inner[0].poster=poster;}
        return inner;
      }
      if(typeof v!=='string')return [];
      if(v.length>131072){truncated=true;return [];}
      var formats={},backups={},first='',chunks=v.split(/,(?=\s*\[)/,65);
      if(chunks.length>64){chunks.length=64;truncated=true;}
      chunks.forEach(function(x) {
        var format=find(/^\s*\[([^\]]+)\]/,x);
        var addresses=[];
        x.replace(/^\s*\[[^\]]+\]/,'').trim().split(/\s+or\s+/i,4).forEach(function(part){
          var alt=mediaUrl(part,base);
          if(alt&&addresses.indexOf(alt)<0)addresses.push(alt);
        });
        if(!addresses.length)return;
        var u=addresses.shift();
        if(addresses.length)backups[u]=addresses;
        if(!first)first=u;
        if(/^\d{3,4}p?$/i.test(format))formats[parseInt(format,10)+'p']=u;
      });
      return first?[{label:'Відтворити',url:first,formats:formats,backups:backups}]:[];
    }
    var result=walk(data,0);
    if(truncated)result.truncated=true;
    return result;
  }
  // Parse an inert HTML5 element. Keep sources and captions scoped to one video.
  // On catalogue pages retain the existing frame host restrictions.
  function videoElement(el,base,catalogue){
    var leaf={label:'Відтворити',url:'',formats:{},backups:{}},captions=[],seen={},count=0;
    var skip=/trailer|трейлер|тизер|teaser|preview|preroll|(?:^|[\s_/-])(?:ads?|promo)(?:[\s_.\/-]|$)|[?&]tr=1/i;
    function label(node){return ['id','class','title','aria-label','label'].map(function(k){return node.getAttribute(k)||'';}).join(' ');}
    if(skip.test(label(el))||el.hasAttribute('data-drm'))return;
    function add(node){
      if(count>=16||node.hasAttribute('data-drm')||skip.test(label(node)))return;
      var link=mediaUrl(node.getAttribute('src')||node.getAttribute('data-src')||node.getAttribute('data-video')||node.getAttribute('data-player'),base);
      if(!link||seen[link]||skip.test(link.split('?')[0])||/[?&]tr=1\b/i.test(link))return;
      if(catalogue&&!allowed(link,base)&&players.indexOf(domain(link))<0)return;
      seen[link]=true;count++;
      if(!leaf.url)leaf.url=link;
      var q=node.getAttribute('size')||node.getAttribute('data-quality')||node.getAttribute('label')||node.getAttribute('res')||'';
      if(/^\d{3,4}p?$/i.test(q)&&parseInt(q,10)<=4320){
        var key=parseInt(q,10)+'p';
        if(!leaf.formats[key])leaf.formats[key]=link;
      }
    }
    add(el);
    each(el,'source',add);
    if(!leaf.url)return;
    each(el,'track[src]',function(track){
      if(captions.length<16&&/^(?:subtitles|captions)$/i.test(track.getAttribute('kind')||'subtitles'))
        captions.push({src:track.getAttribute('src'),label:track.getAttribute('label')||track.getAttribute('srclang')});
    });
    leaf.subtitles=captionList(captions,base,leaf);
    return leaf;
  }
  function readPlayer(html,base) {
    var candidates=fileData(html),nodes=[],i;
    for(i=0;i<candidates.length;i++) {
      nodes=tree(candidates[i],base);
      if(nodes.length)return nodes;
    }
    if(!/<video[\s>]/i.test(html))return nodes;
    var root=doc(html);
    if(uaAuth('',html,root))return nodes;
    each(root,'video',function(el){
      if(nodes.length>1)return;
      var leaf=videoElement(el,base,players.indexOf(domain(base))<0);
      if(leaf)nodes.push(leaf);
    });
    // Multiple independent elements do not establish which film/episode was requested.
    return nodes.length===1?nodes:[];
  }
  // A recovery callback belongs to exactly one leaf (episode and audio choice).
  // Only Lampa calls it on a fatal video error. No probes or additional sessions.
  function fallbackFor(item,leaf,formats,keepAudio,sizes,liteAuto,maxAuto){
    if(!isOn('reserve',true))return;
    var backups=leaf.backups||{},keys=Object.keys(formats||{}),used={},attempts=0;
    if(!Object.keys(backups).length&&!keys.length)return;
    item.error=function(current,resume){
      if(!current||typeof resume!=='function'||attempts>=2||!isOn('reserve',true))return;
      var active=current.url,origin=current.url,queue=[],height=0,master=/\.m3u8(?:[?#]|$)/i.test(leaf.url)&&!Object.keys(leaf.formats||{}).length;
      if(active!==leaf.url&&!backups[active]&&!keys.some(function(k){return formats[k]===active;})&&!used[active])return;
      used[active]=true;
      Object.keys(backups).some(function(u){
        if(backups[u].indexOf(active)<0)return false;
        origin=u;return true;
      });
      keys.forEach(function(k){if(formats[k]===origin)height=liteAuto||maxAuto?formatTier(k,sizes):parseInt(k,10);});
      // Do not silently climb above the Lite cap after choosing a known rendition.
      var limited=liteAuto&&height>0&&height<=liteCap();
      function add(u){
        if(u&&!used[u]&&queue.indexOf(u)<0&&mediaUrl(u,u)===u)queue.push(u);
      }
      (backups[origin]||[]).forEach(add);
      // For a separate audio group, a bare video rendition may be silent.
      if(master&&!limited&&!maxAuto)add(leaf.url);
      if(!keepAudio){
        keys.sort(function(a,b){
          return limited||maxAuto?formatTier(b,sizes)-formatTier(a,sizes)||parseInt(b,10)-parseInt(a,10):parseInt(b,10)-parseInt(a,10);
        }).forEach(function(k){
          var tier=limited||maxAuto?formatTier(k,sizes):parseInt(k,10);
          if(limited||maxAuto?(tier>0&&tier<=height&&(!limited||tier<=liteCap())):(!height||tier<height))add(formats[k]);
        });
      }
      // In Max mode try the best remaining known variant before adaptive HLS.
      if(master&&maxAuto&&!limited)add(leaf.url);
      if(!queue.length)return;
      attempts++;
      var next=queue[0],name=keys.filter(function(k){return formats[k]===next;})[0];
      used[next]=true;
      current.url=next;
      var shown=Object.keys(current.quality||{}).filter(function(k){return current.quality[k]===next;})[0];
      current.quality_switched=shown||name||'';
      notify('Резервне відтворення'+(name?' · '+name:''));
      resume(next);
    };
  }
  function qualityMenu(formats,chosen,explicit,sizes,protectChoice){
    if(!formats||Object.keys(formats).length<2)return;
    var keys=Object.keys(formats),cropped=keys.some(function(k){
      return sizes&&sizes[k]&&formatTier(k,sizes)!==resolution(k);
    }),forced='';
    // Some Lampa builds replace the chosen URL using numeric quality keys.
    // Keep the user-visible menu, but use unique nonnumeric labels if needed.
    if(explicit&&Lampa.Player&&typeof Lampa.Player.getUrlQuality==='function'){
      try{forced=Lampa.Player.getUrlQuality(formats,false);}catch(ignore){}
    }
    if(cropped||protectChoice||(forced&&forced!==chosen)){
      var labelled={};
      keys.forEach(function(k){
        var size=sizes&&sizes[k],tier=formatTier(k,sizes),label='Якість '+k;
        if(size&&tier!==resolution(k))label='Якість '+qualityLabel(tier)+' · '+size.replace('x','×');
        labelled[label]=formats[k];
      });
      return labelled;
    }
    return formats;
  }
  function isHls(u){return /\.m3u8$/i.test(u.split(/[?#]/)[0]);}
  // Bound the scan without allocating one array element per input line.
  // This checks the manifest we received, not nested resources or playback.
  function scanHls(body,base){
    if(typeof body!=='string'||body.length>3500000||!/^\uFEFF?#EXTM3U[ \t]*\r?\n/.test(body))return null;
    var out={formats:{},sizes:{},audio:false,subs:false},pos=0,count=0,kind='',need=false,dim='',pairs=0;
    while(pos<body.length){
      var end=body.indexOf('\n',pos);
      if(end<0)end=body.length;
      if(++count>32768||end-pos>8192)return null;
      var line=body.slice(pos,end).trim();
      pos=end+1;
      if(!line)continue;
      if(line.charAt(0)==='#'){
        if(/^#EXT-X-STREAM-INF:/i.test(line)){
          if(need||kind==='media')return null;
          kind='master';need=true;
          dim=find(/RESOLUTION=(\d{3,5}x\d{3,4})(?!\d)/i,line);
        }else if(/^#EXTINF:/i.test(line)){
          if(need||kind==='master'||!/^#EXTINF:\s*\d+(?:\.\d+)?\s*(?:,|$)/i.test(line))return null;
          kind='media';need=true;
        }else if(/^#EXT-X-/i.test(line)&&/\bURI\s*=/i.test(line)){
          var attr=/\bURI\s*=\s*"([^"]*)"/ig,m,found=false;
          while((m=attr.exec(line))){
            if(!url(m[1],base))return null;
            found=true;
          }
          if(!found)return null;
          if(/^#EXT-X-MEDIA:/i.test(line)){
            if(/\bTYPE=AUDIO\b/i.test(line))out.audio=true;
            if(/\bTYPE=SUBTITLES\b/i.test(line))out.subs=true;
          }
        }
        continue;
      }
      if(!need||!url(line,base))return null;
      need=false;pairs++;
      if(kind==='master'){
        if(pairs>128)return null;
        var res=dim&&resolution(dim),u=mediaUrl(line,base);
        if(res&&u){out.formats[res+'p']=u;out.sizes[res+'p']=dim;}
      }
    }
    return pairs&&!need?out:null;
  }
  function inspectHls(err,body,base){
    var parsed=!err&&scanHls(body,base),ok=!!parsed,issue='';
    if(accessDenied(err))issue='Джерело обмежило доступ до відео · '+err;
    else if(/^(?:HTTP (?:404|410)|Плеєр повернув 404|Порожня відповідь|Завелика відповідь|Неприпустиме перенаправлення)$/.test(err||'')||(!err&&!ok))
      issue='Недійсний плейлист HLS'+(err?' · '+err:'');
    var audio=ok&&parsed.audio,subs=ok&&parsed.subs,split=ok&&!audio&&!subs;
    return {issue:issue,audio:audio,ua:ok&&uaPlaylist(body),formats:split?parsed.formats:{},sizes:split?parsed.sizes:{},
      note:audio?'Авто · окрема звукова доріжка':subs?'Авто · збережено субтитри':ok?'':'Плейлист не підтверджено · '+(err||'спробувати напряму')};
  }
  function entry(title,subtitle,run) {return {title:clean(title),subtitle:clean(subtitle),run:run};}
  function menu(title,items,back) {
    Lampa.Select.show({title:clean(title),items:items,onBack:back,onSelect:function(it){if(it && it.run)it.run();}});
  }
  function notify(t) {if(Lampa.Noty)Lampa.Noty.show(clean(t));}
  // A launch request and the 'ready' event do not prove that video is playing.
  // Keep one observer at a time. Only act on our own playlist items.
  var stopPlaybackWatch=null;
  function watchPlayback(items,change,view){
    if(stopPlaybackWatch)stopPlaybackWatch();
    var player=Lampa.Player,video=Lampa.PlayerVideo,bus=player&&player.listener,vbus=video&&video.listener;
    if(!bus||!vbus||typeof bus.follow!=='function'||typeof bus.remove!=='function'||
       typeof vbus.follow!=='function'||typeof vbus.remove!=='function'||typeof player.playdata!=='function')return null;
    var active=true,current=null,position=null,confirmed=false,lastUrl='',timer;
    function owns(item){return items.indexOf(item)!==-1;}
    function playing(){try{return player.playdata();}catch(ignore){return null;}}
    function update(state){if(active)try{change(state);}catch(ignore){}}
    function start(item){
      if(!active)return;
      if(!owns(item))return stop();
      current=item;position=null;confirmed=false;lastUrl=item.url;
      clearTimeout(timer);
      timer=setTimeout(function(){update('unknown');},30000);
      update('pending');
    }
    function time(e){
      if(!active||!current||playing()!==current||!e)return;
      var now=Number(e.current),duration=Number(e.duration);
      if(e.current==null||!isFinite(now)||now<0||!isFinite(duration)||duration<=0)return;
      if(typeof video.video==='function'){
        try{
          var el=video.video();
          if(el&&(el.paused||el.seeking)){position=null;return;}
        }catch(ignore){}
      }
      if(!confirmed&&position!==null&&now-position>=.12&&now-position<=5){
        confirmed=true;clearTimeout(timer);update('playing');
      }
      position=now;lastUrl=current.url;
    }
    function error(e){
      if(!current||playing()!==current||!e||!e.fatal)return;
      clearTimeout(timer);position=null;confirmed=false;
      // Lampa calls the item's recovery handler before this listener.
      // A changed URL means an existing declared reserve is being tried.
      if(current.url!==lastUrl){
        lastUrl=current.url;update('reserve');
        timer=setTimeout(function(){update('unknown');},30000);
      }else update('error');
    }
    function create(e){if(e&&!owns(e.data))stop();}
    function close(){stop();}
    function stop(){
      if(!active)return;
      active=false;clearTimeout(timer);
      bus.remove('create',create);bus.remove('start',start);bus.remove('close',close);
      vbus.remove('timeupdate',time);vbus.remove('error',error);
      if(stopPlaybackWatch===stop)stopPlaybackWatch=null;
      if(view&&view.stopWatch===stop)view.stopWatch=null;
    }
    stopPlaybackWatch=stop;
    if(view)view.stopWatch=stop;
    bus.follow('create',create);bus.follow('start',start);bus.follow('close',close);
    vbus.follow('timeupdate',time);vbus.follow('error',error);
    timer=setTimeout(function(){update('unknown');if(!current)stop();},30000);
    return stop;
  }
  function openPage(u) {
    if(Lampa.Android && Lampa.Android.openBrowser && w.AndroidJS && w.AndroidJS.openBrowser) Lampa.Android.openBrowser(u);
    else w.open(u,'_blank','noopener,noreferrer');
  }
  // Own a single loading menu. Back invalidates every outstanding callback.
  function inBrowser(){
    return !(w.AndroidJS && typeof w.AndroidJS.httpReq==='function' && (!Lampa.Platform || !Lampa.Platform.is || Lampa.Platform.is('android')));
  }
  function gatewayHost(){
    var raw=String(get('gateway_host','')||'').trim().toLowerCase();
    if(!raw)return defaultGateway;
    var d=raw.replace(/^https:\/\//,'').replace(/\/$/,'');
    return publicHost(d)?d:'';
  }
  function catalogRequest(u,ref) {
    u=url(u);
    if(!u)return '';
    var h=domain(u),catalog=sites.some(function(s){return h===s.domain;});
    if(!catalog && players.indexOf(h)<0)return u;
    var parsed=new w.URL(u),path=parsed.pathname+parsed.search,params=[['site',h]];
    function route(){
      var gateway=gatewayHost();
      if(!gateway)return '';
      return 'https://'+gateway+'/v1/catalog?'+params.map(function(pair){
        return encodeURIComponent(pair[0])+'='+encodeURIComponent(pair[1]);
      }).join('&');
    }
    function searchTitle(key,expected){
      // Parse the fixed search shape, reject duplicates and unexpected fields.
      // Decode exactly once; route() encodes each value independently.
      var fields=parsed.search.slice(1).split('&'),values=Object.create(null);
      if(fields.length!==expected.length)return null;
      for(var i=0;i<fields.length;i++){
        var at=fields[i].indexOf('=');
        if(at<0)return null;
        try{
          var k=decodeURIComponent(fields[i].slice(0,at).replace(/\+/g,' '));
          if(expected.indexOf(k)<0||Object.prototype.hasOwnProperty.call(values,k))return null;
          values[k]=decodeURIComponent(fields[i].slice(at+1).replace(/\+/g,' '));
        }catch(e){return null;}
      }
      if(key==='story'&&(values.do!=='search'||values.subaction!=='search'))return null;
      return values[key]||null;
    }
    if(parsed.hash)return '';
    if(h==='ashdi.vip' && /^https:\/\/uafilm\.online\/movie\/[a-z0-9-]+$/.test(ref)){
      var parent=url(ref);
      if(!parent)return '';
      params=[['site','uafilm.online'],['path',new w.URL(parent).pathname],['identity','1'],['embed',u]];
      return route();
    }
    var key='',expected=[];
    if(h==='uafilm.online'&&parsed.pathname==='/search'){key='q';expected=['q'];}
    else if(h==='filmix.gg'&&parsed.pathname==='/api/v2/suggestions'){key='search_word';expected=['search_word'];}
    else if(catalog&&parsed.pathname==='/index.php'&&/[?&](?:do=search(?:&|$)|subaction=search(?:&|$)|story=)/.test(parsed.search)){key='story';expected=['do','subaction','story'];}
    if(key){
      var title=searchTitle(key,expected);
      if(title===null)return '';
      params.push(['title',title]);
      if(key==='story'&&/^(?:uaserials\.my|eneyida\.tv|kinotron\.tv|uakino\.eu)$/.test(h))params.push(['section','1']);
      return route();
    }
    params.push(['path',path]);
    if(h==='uafilm.online')params.push(['identity','1']);
    return route();
  }
  // Search, card, embed and HLS jobs may overlap across busy() owners.
  // Count only plugin transport requests, not Lampa's playback traffic.
  var networkQueue=[],networkActive=0;
  function drainNetwork(){
    while(networkQueue.length&&networkActive<(liteMode()?2:3)){
      var job=networkQueue.shift();
      job.running=true;networkActive++;job.start();
    }
  }
  function releaseNetwork(job){
    if(job.running){job.running=false;networkActive--;}
    else{
      var i=networkQueue.indexOf(job);
      if(i>=0)networkQueue.splice(i,1);
    }
  }
  function busy(title,back,task,view,owner,instant) {
    var active=true,pending=[],onStop=[],button=entry('Скасувати','Повернутися назад',cancel);
    function stop() {
      if(!active)return;
      active=false;
      if(view && view.busyStop===stop)view.busyStop=null;
      if(owner && owner.menuStop===stop)owner.menuStop=null;
      // A broken cleanup callback must not prevent cancellation of requests.
      onStop.splice(0).forEach(function(cb){try{cb();}catch(ignore){}});
      pending.forEach(function(x){
        clearTimeout(x.timer);
        if(x.running)abort(x.net);
        releaseNetwork(x);
      });
      pending=[];drainNetwork();
    }
    function abort(net){
      try{if(net.clear)net.clear();else if(net.abort && net.readyState!==4)net.abort();}catch(ignore){}
    }
    function cancel(){if(active){stop();back();}}
    function finish(cb) {
      if(!active)return;
      stop();
      if(view){if(view.available())cb();return;}
      if(Lampa.Select.opened && !Lampa.Select.opened())return;
      Lampa.Select.hide();cb();
    }
    function request(u,ref,cb,limit) {
      if(!active)return;
      if(!url(u))return cb('Неприпустима адреса','');
      var web=inBrowser(),net=web ? new w.XMLHttpRequest() : new Lampa.Reguest(),sent=false,token={net:net},ms=(domain(u)==='zetvideo.net'||domain(u)==='ashdi.vip')?18000:(web?12000:8500);
      if(limit)ms=Math.min(ms,limit);
      var reqURL=web&&!mediaUrl(u,u)?catalogRequest(u,ref):u,relay=reqURL!==u;
      if(!reqURL)return cb(gatewayHost()?'Неприпустимі параметри запиту':'Перевір домен шлюзу','');
      var builtin=relay&&new w.URL(reqURL).hostname===defaultGateway;
      pending.push(token);
      function httpError(status,body){
        var reason='',upstream=!relay||(builtin&&body==='Catalogue HTTP '+status);
        if(status===403)reason=upstream||(builtin&&body==='Access limited')?'origin_blocked':'gateway_403';
        if(status>=500&&status<600)reason=upstream?'origin_5xx':'gateway_'+status;
        done(status===422&&web?'Інший формат плеєра':'HTTP '+status,'',reason);
      }
      function done(err,raw,reason) {
        if(!active||sent)return;
        sent=true; clearTimeout(token.timer);
        var at=pending.indexOf(token);
        if(at>=0)pending.splice(at,1);
        if(token.running&&(err==='Тайм-аут'||err==='Завелика відповідь'))abort(net);
        releaseNetwork(token);
        if(typeof raw!=='string')raw='';
        if(raw.length>3500000)err='Завелика відповідь';
        if(!err && /<title>\s*404 Not Found/i.test(raw))err='Плеєр повернув 404';
        if(!err && /<title>\s*(Just a moment|Access denied|Attention Required|403 Forbidden)/i.test(raw))err='Сайт обмежив доступ';
        if(!err && !raw.trim())err='Порожня відповідь';
        if(err==='Сайт обмежив доступ')reason=relay?'gateway_blocked':'origin_blocked';
        try{cb(err,err?'':raw,reason||'');}finally{drainNetwork();}
      }
      token.timer=setTimeout(function(){done('Тайм-аут');},ms+400);
      token.start=function(){
        try{
          if(web){
            net.open('GET',reqURL,true);
            net.timeout=ms;
            net.withCredentials=false;
            net.onprogress=function(e){
              if(e.loaded>3500000)done('Завелика відповідь');
            };
            net.onload=function(){
              if(net.responseURL){
                var finalUrl=url(net.responseURL);
                if(!finalUrl||(relay?finalUrl!==reqURL:new w.URL(finalUrl).hostname!==new w.URL(u).hostname))
                  return done('Неприпустиме перенаправлення');
              }
              if(net.status===200)done('',net.responseText);
              else httpError(net.status,net.responseText);
            };
            net.onerror=function(){done('Мережева помилка браузера');};
            net.ontimeout=function(){done('Тайм-аут');};
            net.send(null);
            return;
          }
          net.timeout(ms);
          var headers={'Accept-Language':'uk-UA,uk;q=0.9,en;q=0.7'};
          if(ref&&url(ref))headers.Referer=ref.split(/[?#]/)[0];
          net[typeof net['native']==='function'?'native':'silent'](u,function(x){done('',x);},function(e){
            if(e&&Number(e.status))httpError(Number(e.status),'');
            else done('Мережа або обмеження сайту');
          },false,{dataType:'text',headers:headers});
        }catch(e){if(sent)throw e;done('Помилка запиту');}
      };
      networkQueue.push(token);drainNetwork();
    }
    if(view){if(view.busyStop)view.busyStop();view.busyStop=stop;view.loading(title,cancel,instant);}
    else{
      if(owner){
        if(owner.menuStop)owner.menuStop();
        if(!owner.available())return;
        owner.menuStop=stop;
      }
      var buttons=[button];
      if(instant)buttons.unshift(entry('▶  Відтворити одразу','Автоматична якість',function(){
        if(!active || (owner&&!owner.available()))return;
        stop();instant();
      }));
      menu(title,buttons,cancel);
    }
    task(request,finish,function(cb){onStop.push(cb);});
    return stop;
  }
  var screenStyle=[
    ".sv-screen.sv27{box-sizing:border-box;position:relative;width:100%;height:90vh;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;background:#090d13;color:#f7f9fc;padding:0 3.6vw 4vw;font-size:1.26vw;line-height:1.28;touch-action:pan-y}",
    ".sv-screen.sv27 *{box-sizing:border-box}",
    ".sv-screen.sv27::-webkit-scrollbar,.sv-screen.sv27 .sv-tabs::-webkit-scrollbar{display:none}",
    ".sv-screen.sv27 .sv-banner{position:relative;display:flex;align-items:center;margin:0 -3.6vw;padding:1.78em 3.6vw 1.18em;min-height:12.75em;background:radial-gradient(ellipse at 79% 28%,#354656,transparent 58%),#0b1019}",
    ".sv-screen.sv27 .sv-banner:after{display:none}",
    ".sv-screen.sv27 .sv-art,.sv-screen.sv27 .sv-shade{position:absolute;right:0;top:0;height:calc(100% + 4.2em);width:100%;object-fit:cover;object-position:50% 35%;pointer-events:none}",
    ".sv-screen.sv27 .sv-art{width:72%;opacity:1}",
    ".sv-screen.sv27 .sv-shade{background:linear-gradient(90deg,#090d13 0%,#090d13 28%,rgba(9,13,19,.90) 41%,rgba(9,13,19,.27) 68%,rgba(9,13,19,.05)),linear-gradient(0deg,#090d13 0%,rgba(9,13,19,.72) 14%,rgba(9,13,19,0) 57%)}",
    ".sv-screen.sv27 .sv-poster{position:relative;width:6.4em;height:9.6em;flex-shrink:0;border-radius:.45em;object-fit:cover;box-shadow:0 .35em 1em rgba(0,0,0,.35);margin-right:1.4em}",
    ".sv-screen.sv27 .sv-copy{position:relative;z-index:1;max-width:59%;min-width:0;text-shadow:0 1px 5px rgba(0,0,0,.4)}",
    ".sv-screen.sv27 .sv-eyebrow{display:flex;align-items:center;color:#ffd054;line-height:1.24;margin-bottom:.48em}",
    ".sv-screen.sv27 .sv-eyebrow svg{height:.91em;width:1.06em;margin-right:.49em;flex-shrink:0}",
    ".sv-screen.sv27 .sv-kind{font-size:.76em;font-weight:750;letter-spacing:.15em;text-transform:uppercase}",
    ".sv-screen.sv27 .sv-original{font-size:.91em;color:#c0c8d5;border-left:1px solid #77818c;margin-left:.94em;padding-left:.94em;line-height:1.05}",
    ".sv-screen.sv27 .sv-original:empty,.sv-screen.sv27 .sv-summary:empty,.sv-screen.sv27 .sv-line:empty,.sv-screen.sv27 .sv-note:empty,.sv-screen.sv27 .sv-badges:empty{display:none}",
    ".sv-screen.sv27 .sv-line,.sv-screen.sv27 .sv-meta,.sv-screen.sv27 .sv-name,.sv-screen.sv27 .sv-btn span,.sv-screen.sv27 .sv-sound span,.sv-screen.sv27 .sv-original{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}",
    ".sv-screen.sv27 .sv-title{font-size:2.72em;display:-webkit-box;white-space:normal;-webkit-line-clamp:2;-webkit-box-orient:vertical;max-height:2.18em;line-height:1.09;font-weight:780;letter-spacing:-.035em;overflow:hidden;overflow-wrap:anywhere}",
    ".sv-screen.sv27 .sv-line{color:#dae0e9;font-size:.96em;font-weight:500;margin:.48em 0 .62em}",
    ".sv-screen.sv27 .sv-rating{color:#ffd054;font-weight:700;margin-right:.94em}",
    ".sv-screen.sv27 .sv-summary{font-size:.97em;line-height:1.4;color:#c7cfda;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-height:2.8em;max-width:42em}",
    ".sv-screen.sv27 .sv-row{display:flex;align-items:center}",
    ".sv-screen.sv27 .sv-actions{position:relative;z-index:1;padding:.28em 0 .51em;flex-wrap:wrap}",
    ".sv-screen.sv27 .sv-btn,.sv-screen.sv27 .sv-sound{display:inline-flex;align-items:center;justify-content:center;min-height:2.53em;line-height:1.15;letter-spacing:0;padding:.48em 1.04em;margin:0 .62em .38em 0;border-radius:.68em;font-size:.98em;font-weight:600;cursor:pointer;background:rgba(46,55,67,.86);color:#f4f7fc;max-width:100%}",
    ".sv-screen.sv27 .sv-actions .sv-btn{max-width:30%}",
    ".sv-screen.sv27 .sv-btn svg,.sv-screen.sv27 .sv-sound svg{width:1.22em;height:1.22em;margin-right:.48em;flex-shrink:0}",
    ".sv-screen.sv27 .sv-sound{max-width:28%;padding:0 .55em;font-weight:500;color:#d0d8e3;background:none;cursor:default}",
    ".sv-screen.sv27 .sv-btn .sv-arrow{width:1em;height:1em;margin:0 -.15em 0 .52em}",
    ".sv-screen.sv27 .sv-source{padding-left:.58em}",
    ".sv-screen.sv27 .sv-mark{display:inline-flex;align-items:center;justify-content:center;width:2.08em;height:2.08em;margin-right:.76em;flex-shrink:0;letter-spacing:-.03em;font-style:normal;border-radius:.56em;font-size:.69em;line-height:1;color:#12171c;font-weight:800}",
    ".sv-screen.sv27 .sv-btn.sv-collection-open{color:#ffda7b;background:rgba(67,54,31,.88)}",
    ".sv-screen.sv27 .sv-btn.sv-opts{margin-left:auto;margin-right:0;color:#e1e6ef;background:rgba(33,40,51,.89)}",
    ".sv-screen.sv27 .sv-btn.sv-resume{background:#ffd054;color:#11151b;font-weight:720}",
    ".sv-screen.sv27 .sv-btn.focus,.sv-screen.sv27 .sv-btn:hover{background:#fff;color:#0b1017;box-shadow:0 0 0 .1em #fff}",
    ".sv-screen.sv27 .sv-btn.sv-resume.focus{box-shadow:0 0 0 .12em #090d13,0 0 0 .24em #ffd054}",
    ".sv-screen.sv27 .sv-btn.focus .sv-mark{box-shadow:0 0 0 .08em rgba(0,0,0,.1)}",
    ".sv-screen.sv27 .sv-seasons{display:flex;align-items:center;position:relative;margin-bottom:1.03em;border-bottom:1px solid rgba(178,193,219,.17)}",
    ".sv-screen.sv27 .sv-tabs{display:flex;min-width:0;overflow-x:auto;scrollbar-width:none;flex:1}",
    ".sv-screen.sv27.sv-series .sv-season-bar{position:sticky;top:0;z-index:3;display:flex;background:#090d13}",
    ".sv-screen.sv27.sv-series .sv-season-bar .sv-tabs{flex:1 1 0;min-width:0;overflow-x:auto;overflow-y:hidden;touch-action:pan-x}",
    ".sv-screen.sv27.sv-series .sv-season-bar .sv-tabs .sv-btn{flex:0 0 auto;max-width:none}",
    ".sv-screen.sv27 .sv-tabs .sv-season-unknown:not(.focus):not(:hover){opacity:.6}",
    ".sv-screen.sv27 .sv-tabs .sv-btn{position:relative;flex-shrink:0;background:none;border-radius:.43em .43em 0 0;font-size:1.06em;min-height:2.46em;font-weight:600;padding:.48em .78em .57em;margin:0 .38em 0 0;color:#9aa8b9;white-space:nowrap}",
    ".sv-screen.sv27 .sv-tabs .sv-btn.sv-on{color:#ffd054}",
    ".sv-screen.sv27 .sv-tabs .sv-btn.sv-on:after{content:\"\";position:absolute;bottom:0;left:.45em;right:.45em;height:.15em;border-radius:.15em;background:#ffd054}",
    ".sv-screen.sv27 .sv-tabs .sv-btn.focus,.sv-screen.sv27 .sv-tabs .sv-btn:hover{box-shadow:none;background:#fff;color:#090d13}",
    ".sv-screen.sv27 .sv-count{font-size:.89em;font-weight:500;flex-shrink:0;padding:0 0 .15em 1.2em;color:#aebacc}",
    ".sv-screen.sv27 .sv-grid{position:relative;display:flex;flex-wrap:wrap;margin:0 -.76vw}",
    ".sv-screen.sv27 .sv-tile{display:block;position:relative;width:25%;padding:.42vw .76vw 1.18vw;cursor:pointer;color:#f4f6fb}",
    ".sv-screen.sv27 .sv-cut{position:relative;overflow:hidden;padding-bottom:56.25%;background:linear-gradient(135deg,#35465a,#192231 72%);border-radius:.68em;transition:transform .13s ease}",
    ".sv-screen.sv27 .sv-cut img,.sv-screen.sv27 .sv-fade{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover}",
    ".sv-screen.sv27 .sv-fade{background:linear-gradient(16deg,rgba(4,7,13,.87) 0%,rgba(5,9,14,.28) 30%,transparent 54%)}",
    ".sv-screen.sv27 .sv-tile.focus .sv-cut,.sv-screen.sv27 .sv-tile:hover .sv-cut{box-shadow:0 0 0 .19em #fff,0 .45em 1em rgba(0,0,0,.4);transform:scale(1.027);z-index:1}",
    ".sv-screen.sv27 .sv-num{position:absolute;bottom:.29em;left:.45em;font-size:1.98em;font-weight:750;line-height:1.08;text-shadow:0 1px 5px rgba(0,0,0,.5)}",
    ".sv-screen.sv27 .sv-play,.sv-screen.sv27 .sv-done{position:absolute;border-radius:50%;display:flex;align-items:center;justify-content:center}",
    ".sv-screen.sv27 .sv-play{right:.82em;bottom:.75em;background:#ffd054;color:#0b1019;width:2.14em;height:2.14em;display:none}",
    ".sv-screen.sv27 .sv-play svg{width:1.09em;height:1.09em;margin-left:.09em}",
    ".sv-screen.sv27 .sv-tile.focus .sv-play,.sv-screen.sv27 .sv-tile:hover .sv-play,.sv-screen.sv27.sv-movie .sv-play{display:flex}",
    ".sv-screen.sv27 .sv-done{top:.61em;right:.61em;width:1.66em;height:1.66em;background:rgba(10,17,24,.82);color:white}",
    ".sv-screen.sv27 .sv-done svg{width:1.1em;height:1.1em}",
    ".sv-screen.sv27 .sv-badges{position:absolute;display:flex;align-items:center;left:.73em;top:.68em}",
    ".sv-screen.sv27 .sv-badges span{font-size:.73em;font-weight:700;line-height:1.2;border-radius:.33em;background:rgba(5,9,14,.85);color:white;padding:.28em .53em;margin-right:.35em}",
    ".sv-screen.sv27 .sv-badges .sv-audio{color:#13171e;background:#ffd054}",
    ".sv-screen.sv27 .sv-name{margin-top:.64em;font-size:1.05em;font-weight:650;line-height:1.22}",
    ".sv-screen.sv27 .sv-meta{margin-top:.19em;font-size:.86em;color:#a7b4c6}",
    ".sv-screen.sv27 .sv-progress{position:absolute;height:.23em;bottom:0;left:0;width:100%;background:rgba(255,255,255,.35)}",
    ".sv-screen.sv27 .sv-read{height:100%;background:#ffd054}",
    ".sv-screen.sv27 .sv-collection{position:relative;margin:1.1em 0 0;padding-top:1.05em;border-top:1px solid rgba(178,193,219,.19)}",
    ".sv-screen.sv27 .sv-collection-head{display:flex;align-items:center;justify-content:space-between;gap:.65em;margin-bottom:.72em}",
    ".sv-screen.sv27 .sv-collection-title{font-size:1.23em;font-weight:700;min-width:0;overflow:hidden;text-overflow:ellipsis}",
    ".sv-screen.sv27 .sv-collection-toggle{flex-shrink:0;margin:0;max-width:50%;font-size:.88em}",
    ".sv-screen.sv27 .sv-collection-hint{font-size:.87em;color:#a7b4c6;margin:0 0 .4em}",
    ".sv-screen.sv27 .sv-collection-hint:empty{display:none}",
    ".sv-screen.sv27 .sv-collection-rail{display:flex;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;padding:.25em .2em .55em;touch-action:pan-x}",
    ".sv-screen.sv27 .sv-collection-rail::-webkit-scrollbar{display:none}",
    ".sv-screen.sv27 .sv-collection-item{flex:0 0 18%;min-width:0;padding:.25em .42em .4em;cursor:pointer}",
    ".sv-screen.sv27 .sv-collection-item .sv-cut{padding-bottom:150%}",
    ".sv-screen.sv27 .sv-collection-item.focus .sv-cut,.sv-screen.sv27 .sv-collection-item:hover .sv-cut{box-shadow:0 0 0 .17em #fff}",
    ".sv-screen.sv27 .sv-collection-item.sv-current .sv-cut{box-shadow:0 0 0 .12em #ffd054}",
    ".sv-screen.sv27 .sv-collection-item.sv-current.focus .sv-cut,.sv-screen.sv27 .sv-collection-item.sv-current:hover .sv-cut{box-shadow:0 0 0 .19em #fff}",
    ".sv-screen.sv27 .sv-collection-label{position:absolute;left:.44em;bottom:.5em;padding:.3em .5em;border-radius:.32em;background:#10151d;color:#fff;font-size:.72em;font-weight:700}",
    ".sv-screen.sv27 .sv-current .sv-collection-label{background:#ffd054;color:#131720}",
    ".sv-screen.sv27 .sv-collection-item .sv-name{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;max-height:2.44em;overflow:hidden}",
    ".sv-screen.sv27 .sv-collection-item .sv-meta{white-space:normal}",
    "@media(max-aspect-ratio:6/5){.sv-screen.sv27 .sv-collection-item{flex-basis:34%}}",
    ".sv-screen.sv27 .sv-note{position:relative;margin:.4em 0 1em;color:#c5d1e0;font-size:1em}",
    ".sv-screen.sv27.sv-loading .sv-note:before{content:\"\";display:inline-block;width:.54em;height:.54em;border-radius:50%;background:#ffd054;vertical-align:.08em;margin-right:.6em}",
    ".sv-screen.sv27.sv-problem .sv-seasons{border:0;padding:0;margin-bottom:.7em}",
    ".sv-screen.sv27.sv-problem .sv-tabs .sv-btn{font-size:.95em;border-radius:.59em;color:#e9eff9;background:#27303d;max-width:none}",
    ".sv-screen.sv27.sv-problem .sv-tabs .sv-btn.focus,.sv-screen.sv27.sv-problem .sv-tabs .sv-btn:hover{background:#fff;color:#090d13}",
    ".sv-screen.sv27.sv-problem .sv-tabs .sv-btn.sv-watch{background:#ffd054;color:#10151e;font-weight:700;padding:.56em 1.04em;display:flex;align-items:center}",
    ".sv-screen.sv27.sv-problem .sv-tabs .sv-watch svg{width:1.1em;height:1.1em;margin-right:.45em;flex-shrink:0}",
    ".sv-screen.sv27.sv-problem .sv-tabs .sv-btn.sv-watch.focus,.sv-screen.sv27.sv-problem .sv-tabs .sv-btn.sv-watch:hover{background:#fff;color:#090d13;box-shadow:inset 0 0 0 .15em #ffd054}",
    ".sv-screen.sv27.sv-movie .sv-banner{min-height:19em;padding-top:3.6em;padding-bottom:2em}",
    ".sv-screen.sv27.sv-movie .sv-summary{-webkit-line-clamp:4;max-height:5.6em}",
    ".sv-screen.sv27.sv-movie .sv-art,.sv-screen.sv27.sv-movie .sv-shade{height:calc(100% + 11em)}",
    ".sv-screen.sv27.sv-movie .sv-shade{background:linear-gradient(90deg,#090d13 28%,rgba(9,13,19,.87) 41%,rgba(9,13,19,.06) 88%),linear-gradient(0deg,#090d13 0%,rgba(9,13,19,.4) 20%,rgba(9,13,19,0) 48%)}",
    ".sv-screen.sv27 .sv-film-option .sv-num:not(:empty){bottom:1em;left:1em;font-size:.86em;font-weight:700;letter-spacing:.04em;border:.1em solid currentColor;border-radius:.25em;padding:.08em .28em;background:rgba(5,9,14,.6)}",
    ".sv-screen.sv27 .sv-film-alt .sv-cut img{transform:scale(1.26);transform-origin:right center}",
    "@media(max-aspect-ratio:6/5){",
    ".sv-screen.sv27{font-size:2.2vw;padding-bottom:10vw}",
    ".sv-screen.sv27 .sv-tile{width:50%;padding:1.15vw 1vw 2vw}",
    ".sv-screen.sv27 .sv-copy{max-width:78%}",
    ".sv-screen.sv27 .sv-actions .sv-btn,.sv-screen.sv27 .sv-sound{max-width:53%;margin-bottom:.52em}",
    ".sv-screen.sv27 .sv-art{opacity:.72}",
    ".sv-screen.sv27 .sv-count{padding-left:.5em}",
    ".sv-screen.sv27 .sv-tabs .sv-btn{padding-left:.6em;padding-right:.6em}",
    ".sv-screen.sv27 .sv-grid{margin:0 -1vw}",
    "}",
    "@media(max-width:650px) and (orientation:portrait){",
    ".sv-screen.sv27{font-size:3.65vw}",
    ".sv-screen.sv27 .sv-banner,.sv-screen.sv27.sv-movie .sv-banner{min-height:10em;padding:1.5em 3.6vw 1.12em}",
    ".sv-screen.sv27 .sv-poster{width:4.6em;height:6.9em;margin-right:.86em}",
    ".sv-screen.sv27 .sv-title{font-size:1.84em}",
    ".sv-screen.sv27 .sv-eyebrow{font-size:.89em}",
    ".sv-screen.sv27 .sv-copy{max-width:96%}",
    ".sv-screen.sv27 .sv-shade,.sv-screen.sv27.sv-movie .sv-shade{background:linear-gradient(90deg,#090d13 7%,rgba(9,13,19,.73) 60%,rgba(9,13,19,.34)),linear-gradient(0deg,#090d13,rgba(9,13,19,.43) 48%,rgba(9,13,19,.05))}",
    ".sv-screen.sv27 .sv-summary,.sv-screen.sv27.sv-movie .sv-summary{font-size:.95em;-webkit-line-clamp:3;max-height:4.2em}",
    ".sv-screen.sv27 .sv-line{font-size:.9em}",
    ".sv-screen.sv27 .sv-actions .sv-btn,.sv-screen.sv27 .sv-sound{font-size:.94em;max-width:61%;margin-right:.46em}",
    ".sv-screen.sv27 .sv-sound,.sv-screen.sv27 .sv-actions .sv-voice{max-width:49%}",
    ".sv-screen.sv27 .sv-actions .sv-btn.sv-resume{max-width:75%}",
    ".sv-screen.sv27 .sv-tabs .sv-btn{font-size:.97em}",
    ".sv-screen.sv27 .sv-meta{font-size:.84em}",
    ".sv-screen.sv27 .sv-name{font-size:.98em}",
    ".sv-screen.sv27 .sv-count{font-size:.81em;max-width:34%;text-align:right}",
    ".sv-screen.sv27 .sv-num{font-size:1.5em}",
    ".sv-screen.sv27 .sv-play,.sv-screen.sv27 .sv-badges,.sv-screen.sv27 .sv-done{font-size:.8em}",
    "}",
    ".sv-screen.sv27.sv-no-motion,.sv-screen.sv27.sv-no-motion *,.sv-screen.sv27.sv-no-motion *:before,.sv-screen.sv27.sv-no-motion *:after{animation:none!important;transition:none!important;scroll-behavior:auto!important}",
    ".sv-screen.sv27.sv-no-motion .sv-tile.focus .sv-cut,.sv-screen.sv27.sv-no-motion .sv-tile:hover .sv-cut{transform:none;box-shadow:0 0 0 .19em #fff}",
    "@media(prefers-reduced-motion:reduce){",
    ".sv-screen.sv27 .sv-cut{transition:none}",
    "}"
  ].join('\n');
  // Public episode pages indexed from the three UAFlix season listings on 2026-12-23.
  // Page, thumbnail and publisher iframe. Resolve playback only after explicit episode selection.
  var publicIndex={'85021':{"1":{"8":["https://uafix.net/serials/bandi-londona/season-01-episode-08/","/uploads/posts/2025-02/1738664874_633209.jpg","https://zetvideo.net/vod/11560"],"7":["https://uafix.net/serials/bandi-londona/season-01-episode-07/","/uploads/posts/2025-02/1738664795_633208.jpg","https://zetvideo.net/vod/11559"],"6":["https://uafix.net/serials/bandi-londona/season-01-episode-06/","/uploads/posts/2025-02/1738664803_633205.jpg","https://zetvideo.net/vod/11558"],"5":["https://uafix.net/serials/bandi-londona/season-01-episode-05/","/uploads/posts/2025-02/1738664823_633203.jpg","https://zetvideo.net/vod/11557"],"4":["https://uafix.net/serials/bandi-londona/season-01-episode-04/","/uploads/posts/2025-02/1738664762_633198.jpg","https://zetvideo.net/vod/11556"],"3":["https://uafix.net/serials/bandi-londona/season-01-episode-03/","/uploads/posts/2025-02/1738664788_633195.jpg","https://zetvideo.net/vod/11555"],"2":["https://uafix.net/serials/bandi-londona/season-01-episode-02/","/uploads/posts/2025-02/1738664686_633192.jpg","https://zetvideo.net/vod/11554"],"1":["https://uafix.net/serials/bandi-londona/season-01-episode-01/","/uploads/posts/2025-02/1738664446_633190.jpg","https://zetvideo.net/vod/11553"]},"2":{"8":["https://uafix.net/serials/bandi-londona/season-02-episode-08/","/uploads/posts/2025-02/1738665270_1068245.jpg","https://zetvideo.net/vod/12148"],"7":["https://uafix.net/serials/bandi-londona/season-02-episode-07/","/uploads/posts/2025-02/1738665255_1068244.jpg","https://zetvideo.net/vod/12147"],"6":["https://uafix.net/serials/bandi-londona/season-02-episode-06/","/uploads/posts/2025-02/1738665196_1068243.jpg","https://zetvideo.net/vod/12139"],"5":["https://uafix.net/serials/bandi-londona/season-02-episode-05/","/uploads/posts/2025-02/1738665213_1068242.jpg","https://zetvideo.net/vod/12138"],"4":["https://uafix.net/serials/bandi-londona/season-02-episode-04/","/uploads/posts/2025-02/1738665171_1068241.jpg","https://zetvideo.net/vod/11564"],"3":["https://uafix.net/serials/bandi-londona/season-02-episode-03/","/uploads/posts/2025-02/1738665187_1068240.jpg","https://zetvideo.net/vod/11563"],"2":["https://uafix.net/serials/bandi-londona/season-02-episode-02/","/uploads/posts/2025-02/1738665135_1068239.jpg","https://zetvideo.net/vod/11562"],"1":["https://uafix.net/serials/bandi-londona/season-02-episode-01/","/uploads/posts/2025-02/1738665123_633210.jpg","https://zetvideo.net/vod/11561"]},"3":{"8":["https://uafix.net/serials/bandi-londona/season-03-episode-08/","/uploads/posts/2025-03/1742916946_bandi-londona-3-sezon-8-serija.jpg","https://zetvideo.net/vod/13210"],"7":["https://uafix.net/serials/bandi-londona/season-03-episode-07/","/uploads/posts/2025-03/1742916888_bandi-londona-3-sezon-7-serija.jpg","https://zetvideo.net/vod/13209"],"6":["https://uafix.net/serials/bandi-londona/season-03-episode-06/","/uploads/posts/2025-03/1742916863_bandi-londona-3-sezon-6-serija.jpg","https://zetvideo.net/vod/13208"],"5":["https://uafix.net/serials/bandi-londona/season-03-episode-05/","/uploads/posts/2025-03/1742916815_bandi-londona-3-sezon-5-serija.jpg","https://zetvideo.net/vod/13207"],"4":["https://uafix.net/serials/bandi-londona/season-03-episode-04/","/uploads/posts/2025-03/1742808137_bandi-londona-3-sezon-4-serija.jpg","https://zetvideo.net/vod/13206"],"3":["https://uafix.net/serials/bandi-londona/season-03-episode-03/","/uploads/posts/2025-03/1742724666_bandi-londona-3-sezon-3-serija.jpg","https://zetvideo.net/vod/13099"],"2":["https://uafix.net/serials/bandi-londona/season-03-episode-02/","/uploads/posts/2025-03/1742677936_bandi-londona-3-sezon-2-serija.jpg","https://zetvideo.net/vod/13098"],"1":["https://uafix.net/serials/bandi-londona/season-03-episode-01/","/uploads/posts/2025-03/1742677734_bandi-londona-3-sezon-1-serija.jpg","https://zetvideo.net/vod/13095"]}}};
  // Public UAFlix title cards verified on 2026-12-24. Identifiers point to the
  // publisher's displayed options, not stream URLs. Only OK resolves a choice.
  var filmIndex = [
    {"tmdb":"791523","imdb":"tt2056785","label":"Диволіс / Дика Пуща / Вайлдвуд","alt":"Wildwood","year":"2026","path":"/cartoons/duvolis/","players":["77685","76730"]},
    {"tmdb":"1117898","imdb":"tt2321555","label":"Кіт у капелюсі","alt":"The Cat in the Hat","year":"2026","path":"/cartoons/kyt-kapeljux/","players":["77786"]},
    {"tmdb":"1457866","imdb":"tt36408401","label":"Нові злощасні пригоди Кліффа Бута","alt":"The Adventures of Cliff Booth / The Further Mis-Adventures of Cliff Booth","year":"2026","path":"/films/prugodu-kliffa-buta/","players":["77977","77978"]},
    {"tmdb":"1623160","imdb":"tt38973703","label":"Від чужого імені","alt":"En nombre de otro / Proxies","year":"2026","path":"/films/wyd-chyjoho-imeny1/","players":["77073","77074"]}
  ];
  function filmPage(s,card,q){
    if(s.id!=='uf'||host(s)!==s.domain||isSeries(card)||!isOn('uf',true))return;
    var tmdb=String(card.tmdb_id||((!card.source||card.source==='tmdb')&&card.id)||'');
    var imdb=String(card.imdb_id||(card.external_ids||{}).imdb_id||'');
    var y=year(card.release_date||card.year);
    var item=filmIndex.filter(function(t){
      if(t.year!==y||(tmdb&&tmdb!==t.tmdb)||(imdb&&imdb!==t.imdb))return false;
      if(tmdb!==t.tmdb&&imdb!==t.imdb)return false;
      // An edited query must not silently reopen a different title.
      return named(t,{title:card.title,original_title:card.original_title})&&named(t,{title:q});
    })[0];
    if(!item)return;
    return {site:s,label:item.label,alt:item.alt,kind:'movie',year:y,href:'https://'+s.domain+item.path,
      ids:{tmdb:item.tmdb,imdb:item.imdb},filmChoices:item.players.map(function(id,i){
        return {link:'https://zetvideo.net/vod/'+id,label:i?'Версія із субтитрами':'Дивитися фільм'};
      }).filter(function(option){return isUaPlayer(option.link);})};
  }
  // Validate the catalogue identity independently of playback availability.
  // An authenticated or upcoming movie can have a real title card but no video.
  function uaFilmCard(r,body,card){
    if(r.site.id!=='uf'||host(r.site)!==r.site.domain||isSeries(card)||conflict(r,card)||
       !/^https:\/\/uafix\.net\/(?:cartoons|films)\/[a-z0-9-]+\/$/.test(r.href))return null;
    var el=doc(body),canonical=el.querySelector('link[rel="canonical"]');
    var label=txt(el,'h1#ftitle'),alt=txt(el,'.eng-rus'),y=pageYear('',txt(el,'title'),label,alt);
    if(!canonical||!sameCanonical(canonical.getAttribute('href'),r.href,r.site)||
       !label||!y||y!==year(card.release_date||card.year)||!named({label:label,alt:alt},card))return null;
    return el;
  }
  // Only report an explicit sign-in requirement or HTTP 401. A navigation bar
  // with a login link or a generic HTTP 403 does not establish an auth gate.
  var uaAuthMessage='Потрібна авторизація у джерелі';
  function uaAuth(err,body,root){
    if(err)return err==='HTTP 401'?uaAuthMessage+' (HTTP 401)':'';
    if(!body&&!root)return '';
    var el=root||doc(body),required=false;
    each(el,'.video-box,.fplayer,.player-notice,.player-message,.auth-required,.login-required,title',function(node){
      var t=String(node.textContent||'').slice(0,4000).replace(/\s+/g,' ').toLowerCase();
      if(/(?:без (?:реєстрац|авторизац)|(?:реєстрац\S*|авторизац\S*) не (?:потріб|необхід)|(?:no (?:login|registration) required))/.test(t))return;
      if((/перегляд|дивит|просмотр|смотрет|watch|viewing|playback/.test(t)&&
          /авториз|реєстрац|зареєстру|увій|увійдіть|увійти|вход|войти|регистр|sign in|log in|login|register/.test(t)&&
          /потріб|необхід|необходим|требу|щоб|для |увійдіть|зареєструйте|авторизуйте|войдите|required|please|must|to watch|to view/.test(t)))required=true;
    });
    return required?uaAuthMessage:'';
  }
  // Recognize the same layout on other public UAFlix title cards. Restrict
  // the lookup to the main film tabs, excluding trailers and recommendations.
  function filmTabs(r,body,card,root){
    var el=root||uaFilmCard(r,body,card);
    if(!el||uaAuth('',body,el))return [];
    var tabs=el.querySelectorAll('.tabs-sel .tabs-link'),out=[],seen={};
    each(el,'.tabs-b.video-box',function(box,i){
      var iframe=box.querySelector('iframe'),tab=tabs[i];
      if(!iframe||!tab||out.length>=4)return;
      var link=url(iframe.getAttribute('data-src')||iframe.getAttribute('src'),r.href);
      var name=clean(tab.textContent);
      if(!isUaPlayer(link)||seen[link]||!name||/трейлер|trailer|тизер/i.test(name))return;
      seen[link]=true;
      out.push({link:link,label:/субтитр/i.test(name)?'Версія із субтитрами':i?name:'Дивитися фільм'});
    });
    return out;
  }
  function episodeIndex(card){
    if(String(card.id)!=='85021'||!(norm(card.original_name)==='gangs of london'||norm(card.name)==='банди лондона'))return null;
    return publicIndex[String(card.id)];
  }
  function publicEpisodes(body,base) {
    var catalog={};
    each(doc(body),'a[href*="episode-"]',function(a){
      var link=url(a.getAttribute('href'),base);
      if(!allowed(link,base)||link.indexOf(base)!==0)return;
      var m=/\/season-(\d+)-episode-(\d+)\/$/.exec(link);
      if(!m)return;
      var s=+m[1],i=+m[2],img=a.querySelector('img'),photo=img&&img.getAttribute('data-src');
      if(s && i){if(!catalog[s])catalog[s]={};catalog[s][i]=[link,photo||''];}
    });
    return catalog;
  }
  function safeImage(raw){
    var u=url(raw);
    if(!u)return '';
    var parsed=new w.URL(u),h=parsed.hostname;
    // TMDB and the explicitly supported image mirrors in Lampa.
    // Never accept a catalogue-supplied arbitrary absolute image origin.
    if(h==='image.tmdb.org'||h==='imagetmdb.com'||/^(?:nl|de|pl)\.imagetmdb\.com$/.test(h)||
      h==='imagetmdb.cub.red'||h==='imagetmdb.cub.watch'){
      return /^\/t\/p\//.test(parsed.pathname)?u:'';
    }
    return h==='lampa.byskaz.ru'&&/^\/tmdb\/img\/t\/p\//.test(parsed.pathname)?u:'';
  }
  function imagePath(path,size){
    if(!path||typeof path!=='string')return '';
    if(/^https?:\/\//i.test(path))return safeImage(path);
    if(!/^\/(?!\/)[\w.\/-]+$/.test(path)||/\/(?:\.|\.\.)(?:\/|$)/.test(path))return '';
    try{
      if(Lampa.TMDB&&Lampa.TMDB.image){
        var image=safeImage(Lampa.TMDB.image('t/p/'+size+path));
        if(image)return image;
      }
    }catch(ignore){}
    return safeImage('https://image.tmdb.org/t/p/'+size+path);
  }
  function picture(el,paths){
    var n=0;
    function next(){
      var u;
      while(n<paths.length && !u)u=paths[n++];
      if(!u){el.hide();return;}
      el.show().attr('src',u);
    }
    el.off('error').on('error',next);next();
  }
  // Keep publisher embeds isolated from Lampa. Never frame an arbitrary catalogue page.
  function isUaPlayer(u) {
    return typeof u==='string' && /^https:\/\/zetvideo\.net\/vod\/\d{1,12}$/.test(u);
  }
  function isKlonEmbed(u){
    return typeof u==='string' && /^https:\/\/ashdi\.vip\/(?:serial|vod)\/\d{1,12}(?:\?multivoice)?$/.test(u);
  }
  function isFilmEmbed(u){
    return typeof u==='string' && /^https:\/\/ashdi\.vip\/(serial|vod)\/\d{1,12}$/.test(u);
  }
  // Only group the two known display modes after a denial on the same movie.
  // Season-specific URLs, unrelated players and different film IDs stay distinct.
  function moviePlayerKey(u){
    return /^https:\/\/ashdi\.vip\/vod\/\d{1,12}(?:\?multivoice)?$/.test(u)?u.split('?')[0]:'';
  }
  function playerWindow(view,u,label,back){
    if(!webPlayerAllowed())return back();
    if(!view.available() || !(isUaPlayer(u)||isKlonEmbed(u)))return back();
    var closed=false;
    var wrap=$('<div class="sv-overlay" role="dialog" aria-modal="true"></div>').css({
      position:'fixed',top:0,left:0,bottom:0,right:0,zIndex:100000,background:'#090d13',
      color:'#f4f6fa',display:'flex',flexDirection:'column',fontSize:'max(15px,1.15vw)'
    });
    var row=$('<div></div>').css({display:'flex',alignItems:'center',padding:'.55em 1em',flexShrink:0}).appendTo(wrap);
    var close=$('<div class="sv-btn selector">‹ Назад</div>').css('margin-bottom',0).appendTo(row);
    $('<div></div>').text(label).css({overflow:'hidden',whiteSpace:'nowrap',textOverflow:'ellipsis'}).appendTo(row);
    var focus=$('<div class="sv-btn selector">До плеєра</div>').css({marginLeft:'auto',marginBottom:0}).appendTo(row);
    var frame=$('<iframe title="Плеєр джерела" sandbox="allow-scripts allow-same-origin" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>')
      .attr('referrerpolicy','strict-origin-when-cross-origin')
      .css({border:0,width:'100%',height:'100%',minHeight:0,flex:'1 1 auto',background:'#000'}).appendTo(wrap);
    function leaveWindow(silent){
      if(closed)return;
      closed=true;view.closeFrame=null;
      w.removeEventListener('keydown',exitKey,true);
      frame.attr('src','about:blank');wrap.remove();
      if(!silent && view.available())back();
    }
    function exitKey(e){
      if(e.keyCode===27 || e.keyCode===8 || e.keyCode===10009 || e.keyCode===461){
        e.preventDefault();e.stopImmediatePropagation();leaveWindow(false);
      }
    }
    function enter(){if(!closed)frame[0].focus();}
    close.on('hover:enter',function(){leaveWindow(false);});
    focus.on('hover:enter',enter);
    view.closeFrame=leaveWindow;
    $('body').append(wrap);w.addEventListener('keydown',exitKey,true);
    Lampa.Controller.add('svitlo_beta_frame',{
      toggle:function(){Lampa.Controller.collectionSet(wrap);Lampa.Controller.collectionFocus(close[0],wrap);},
      left:function(){Lampa.Controller.collectionFocus(close[0],wrap);},
      right:function(){Lampa.Controller.collectionFocus(focus[0],wrap);},
      down:enter,back:function(){leaveWindow(false);}
    });
    Lampa.Controller.toggle('svitlo_beta_frame');
    frame.attr('src',u);
  }
  // One public episode page per screen, only after an explicit Lampa start.
  // No player requests, media playlists, segments, or persistent entries.
  function dropNext(view){
    var slot=view.upcoming;
    view.upcoming=null;
    if(slot){
      slot.waiter=null;
      if(slot.busyStop)slot.busyStop();
    }
  }
  function episodeRoot(x,sn){
    var m=x&&/^(https:\/\/uafix\.net\/serials\/[a-z0-9-]+\/)season-(\d{1,3})-episode-(\d{1,4})\/$/.exec(x.web);
    return m&&+m[2]===sn&&+m[3]===x.num?m[1]:'';
  }
  // Only a contiguous section of this season, from the same UAFlix title.
  function episodeChain(items,i,sn){
    var root=episodeRoot(items[i],sn),start=i,end=i;
    if(root){
      while(start>0&&items[start-1].num===items[start].num-1&&episodeRoot(items[start-1],sn)===root)start--;
      while(end+1<items.length&&items[end+1].num===items[end].num+1&&episodeRoot(items[end+1],sn)===root)end++;
    }
    return items.slice(start,end+1);
  }
  function accessDenied(err){return /^(?:HTTP (?:401|403|451)|Сайт обмежив доступ)$/.test(err||'');}
  function episodePage(body,href,err){
    var embed='';
    if(!err)try{
      var root=doc(body);
      err=uaAuth('',body,root);
      if(!err)embed=frames(root,href).filter(isUaPlayer)[0]||'';
    }catch(ignore){}
    return {embed:embed,err:err};
  }
  function prepareNext(view,x,next,sn){
    if(!view||!view.available())return;
    dropNext(view);
    if(!next||quietPlayback()||!isOn('prepare',true)||!isOn('uf',true)||host(sites[5])!=='uafix.net')return;
    if(isUaPlayer(next.embed))return;
    var root=episodeRoot(x,sn);
    if(!root||episodeRoot(next,sn)!==root||next.num!==x.num+1)return;
    var slot={href:next.web,until:Date.now()+120000,loading:function(){},
      available:function(){return view.available()&&view.upcoming===slot;}};
    view.upcoming=slot;
    busy('',function(){},function(request,finish){
      request(next.web,'',function(err,body){
        var page=episodePage(body,next.web,err);
        finish(function(){
          if(slot.waiter){
            var waiter=slot.waiter;
            slot.waiter=null;view.upcoming=null;
            waiter(page.embed,page.err);
          }else if(page.embed)slot.embed=page.embed;
          else view.upcoming=null;
        });
      },4000);
    },slot);
  }
  // One resolver for both tile selection and Lampa's next/previous commands.
  function resolveEpisode(view,x,request,cleanup,result){
    var known=isUaPlayer(x.embed)?x.embed:'';
    function read(src,err){
      if(accessDenied(err)||err===uaAuthMessage)return result(err);
      var u=src;
      if(!isUaPlayer(u))return result(err||'немає плеєра');
      request(u,'https://uafix.net/',function(error,body){
        var nodes=[];
        if(!error)try{
          error=uaAuth('',body);
          if(!error)nodes=readPlayer(body,u);
        }catch(ignore){error='Невідомий формат плеєра';}
        result(error||(!nodes.length?'немає прямого потоку':''),u,nodes);
      });
    }
    function regular(){
      if(known)return read(known);
      request(x.web,'',function(err,body){
        var page=episodePage(body,x.web,err);
        read(page.embed,page.err);
      });
    }
    var slot=view.upcoming;
    if(slot&&slot.href===x.web&&slot.until>Date.now()&&isOn('prepare',true)&&isOn('uf',true)){
      if(slot.embed){dropNext(view);return read(slot.embed);}
      var waiting=true,waiter=function(src,err){
        if(!waiting)return;
        waiting=false;
        // Only an already requested episode may fall back to its normal
        // foreground request, once. Never repeat an access denial or rate limit.
        if(err==='Тайм-аут'){
          if(view.upcoming===slot)dropNext(view);
          return regular();
        }
        read(src,err);
      };
      slot.waiter=waiter;
      cleanup(function(){waiting=false;if(view.upcoming===slot&&slot.waiter===waiter)dropNext(view);});
      return;
    }
    dropNext(view);
    // The index already associates this player with the title and episode.
    // Fetch a public episode page only when its player is unknown.
    return regular();
  }
  function episodeChoices(nodes,sn,num){
    var items=[];
    function scan(list,voice){
      list.forEach(function(n){
        var label=n.label||'',season=seasonNo(label);
        var ep=/серія|серiя|серия|епізод|episode|\bep\.?\s*\d|\bs\d+e\d/i.test(label)||/^\d{1,4}$/.test(label)?episodeNo(label):0;
        if((season&&+season!==sn)||(ep&&ep!==num)||/трейлер|trailer|тизер|teaser/i.test(label+' '+(n.url||'')))return;
        var path=voice.concat(label);
        if(n.nodes)scan(n.nodes,path);
        else if(n.url){
          var text=path.join(' · ');
          // Compare normalized names, never the position in a list of voices.
          var key=legacyNorm(path.map(function(part){
            if(seasonNo(part))part=part.replace(/(?:сезон|season)\s*[:№#._\-‑–—]?\s*\d+|\d+(?:\s*[-‑–—]?\s*(?:ий|ій|й))?\s*[-‑–—._]?\s*(?:сезон|season)|\bs\d{1,3}(?:e\d{1,4})?\b/gi,' ');
            return part.replace(/\bs\d+e\d+\b|(?:серія|серiя|серия|епізод|episode|\bep\.?)\s*[№#]?\s*\d+|\d+\s*(?:серія|серiя|серия|епізод|episode)|^\d+$|^Відтворити$/gi,' ');
          }).join(' '));
          items.push({n:n,voice:text,key:key});
        }
      });
    }
    scan(nodes,[]);
    return items;
  }
  function episodeLeaf(it,x){
    return {url:it.n.url,formats:it.n.formats||{},sizes:it.n.sizes||{},subtitles:it.n.subtitles,backups:it.n.backups,label:'Серія '+x.num};
  }
  // Lampa calls item.url(resume) only when the viewer switches episodes.
  // Mutate the live item before resume. A failed callback must never play a page
  // or leave the player waiting for a URL after the user has closed it.
  function attachEpisodes(view,q,playlist,video,explicit){
    var player=Lampa.Player,bus=player.listener,first=playlist[0],active=true,job=null;
    if(q.items.length<2||typeof player.playlist!=='function'||typeof player.playdata!=='function'||
       typeof player.close!=='function'||!bus||typeof bus.follow!=='function'||typeof bus.remove!=='function')return;
    function stop(){
      if(!active)return;
      active=false;
      if(job&&job.busyStop)job.busyStop();
      job=null;
      bus.remove('create',create);bus.remove('close',stop);bus.remove('start',start);
      if(view.stopEpisodes===stop){view.stopEpisodes=null;dropNext(view);}
    }
    function create(e){
      if(e&&playlist.indexOf(e.data)<0)return stop();
      // Selecting an already loaded item cancels a pending switch, even when
      // the user has selected the same item that is currently playing.
      if(job&&job.busyStop)job.busyStop();
      job=null;
    }
    function start(item){
      var i=playlist.indexOf(item);
      if(!active||i<0)return stop();
      view.markEpisode(q.season,item.episode);
      if(item!==first||item.continue_play){
        var next=playlist[i+1];
        prepareNext(view,q.items[i],next&&typeof next.url==='function'?q.items[i+1]:null,q.season);
      }
    }
    function resolve(cell,x,resume){
      if(!active||job||!view.available()||typeof resume!=='function')return;
      var owner=player.playdata();
      if(playlist.indexOf(owner)<0)return stop();
      function current(){return active&&view.available()&&player.playdata()===owner;}
      function fail(reason){
        if(!current())return stop();
        view.markEpisode(q.season,x.num);
        stop();
        player.close();
        var msg='UAFlix · серія '+x.num+' · '+reason;
        var other=view.available()&&/403|401|451|обмежено|обмежив|авторизац/i.test(reason)&&
          view.episodeReplacement&&view.episodeReplacement(q.season,x.num,reason);
        if(other)return menu(msg,[other,entry('Інші джерела','',view.choose),entry('Назад до серій','',view.restore)],view.restore);
        notify(msg+'. Вибери серію або інше джерело.');
      }
      if(!isOn('uf',true)||host(sites[5])!=='uafix.net')return fail('джерело змінено');
      job={available:current,loading:function(){}};
      busy('',function(){},function(request,finish,cleanup){
        function done(err,base,nodes){
          if(!current())return stop();
          if(err)return fail(err);
          var choices=episodeChoices(nodes,q.season,x.num);
          var matching=choices.filter(function(it){return it.key===q.voice;});
          if(matching.length!==1)return fail(choices.length?'перевір озвучення':'серію не знайдено');
          var leaf=episodeLeaf(matching[0],x);
          function ready(){
            finish(function(){
              job=null;
              var item=video(leaf);
              Object.keys(item).forEach(function(k){cell[k]=item[k];});
              resume();
            });
          }
          if((!explicit&&!liteMode())||!isHls(leaf.url)||Object.keys(leaf.formats).length)return ready();
          request(leaf.url,base,function(error,body){
            var hls=inspectHls(error,body,leaf.url);
            if(hls.issue)return fail(hls.issue);
            leaf.formats=hls.formats;leaf.sizes=hls.sizes;
            ready();
          },4500);
        }
        resolveEpisode(view,x,request,cleanup,done);
      },job);
    }
    playlist.length=0;
    q.items.forEach(function(x){
      if(x===q.selected)return playlist.push(first);
      var cell={season:q.season,episode:x.num,launch_player:'lampa',title:q.title+' · Сезон '+q.season+' · Серія '+x.num};
      cell.url=function(resume){resolve(cell,x,resume);};
      playlist.push(cell);
    });
    view.stopEpisodes=stop;
    bus.follow('create',create);bus.follow('close',stop);bus.follow('start',start);
    return stop;
  }
  function episodePlayer(view,x,sn,restore,cardName,send,token,chain){
    var label=cardName+' · Сезон '+sn+' · Серія '+x.num;
    var player=isUaPlayer(x.embed)?x.embed:'';
    function alternatives(reason){
      if(!view.available())return;
      var opts=[];
      var replacement=view.episodeReplacement&&view.episodeReplacement(sn,x.num,reason);
      if(replacement)opts.push(replacement);
      if(player&&webPlayerAllowed())opts.push(entry('Спробувати плеєр тут','ZetVideo · усередині Lampa. Доступ залежить від джерела.',function(){
        playerWindow(view,player,label,function(){restore();});
      }));
      opts.push(entry('Інші джерела','Повернутися до вибору джерела',view.choose));
      if(webPlayerAllowed())opts.push(entry('Відкрити сторінку серії','UAFlix · окремо в браузері',function(){restore();openPage(x.web);}));
      opts.push(entry('Назад до серій','',restore));
      var message=reason==='Тайм-аут'?'UAFlix · серія '+x.num+' · час очікування вичерпано':
        reason==='HTTP 403'?'UAFlix · серія '+x.num+' · доступ обмежено (HTTP 403)':
        reason==='HTTP 404'?'UAFlix · серія '+x.num+' · сторінку не знайдено (HTTP 404)':'Немає прямого потоку · '+reason;
      menu(message,opts,restore);
    }
    busy('UAFlix · перевіряю серію '+x.num,restore,function(request,finish,cleanup){
      function publish(err,u,nodes){
        if(!view.available())return;
        if(u)player=u;
        if(err)return alternatives(err);
        var items=episodeChoices(nodes,sn,x.num);
        if(!items.length)return alternatives('серія відсутня');
        function run(it){
          var leaf=episodeLeaf(it,x),queue={items:chain,selected:x,season:sn,title:cardName,voice:it.key};
          send({base:u},leaf,[leaf],['Сезон '+sn],restore,{site:sites[5],href:x.web,label:cardName,season:sn},token,uaAudio(it.voice),queue,alternatives);
        }
        if(items.length===1)return run(items[0]);
        menu(label,items.map(function(it){return entry(it.voice,'UAFlix',function(){run(it);});}),restore);
      }
      resolveEpisode(view,x,request,cleanup,function(err,u,nodes){
        finish(function(){publish(err,u,nodes);});
      });
    },null,view);
  }
  // Remember a small, local list of choices. Never keep URLs or raw voice labels.
  function choiceKey(card) {
    var id=String(card.id||card.imdb_id||'');
    if(!/^(?:tt)?[0-9]{1,16}$/.test(id))return '';
    return [clean(card.source||'tmdb').slice(0,16),isSeries(card)?'tv':'movie',id,year(card.release_date||card.first_air_date||card.year)].join('_');
  }
  function choicesForTitle(card,site,voice,player){
    var key=choiceKey(card),list=[],hit=null;
    if(!key)return {};
    try{
      var stored=get('titles','[]');
      if(typeof stored==='string')stored=JSON.parse(stored);
      if(Array.isArray(stored))list=stored.filter(function(row){
        if(!row||typeof row.key!=='string'||!sites.some(function(s){return s.id===row.site;}))return false;
        if(row.key!==key)return true;
        hit=row;return false;
      });
    }catch(ignore){}
    if(site!==undefined){
      if(site){
        var choice={key:key,site:site,voice:voice||''};
        if(players.indexOf(player)>=0)choice.player=player;
        list.unshift(choice);
      }
      try{put('titles',JSON.stringify(list.slice(0,80)));}catch(ignore){}
    }
    return hit||{};
  }
  function voiceKey(label){
    // A local identifier for matching labels, independent of array order.
    var text=legacyNorm(label),sum=0;
    for(var i=0;i<text.length;i++)sum=(sum*31+text.charCodeAt(i))|0;
    return text?String(sum):'';
  }
  // Match a named audio track across seasons and reordered player lists.
  // Old saved hashes remain readable; new ones use the actual voice label.
  function groupVoiceKey(g){return g?voiceKey(g.voice||g.title):'';}
  function preferredGroup(choices,preference){
    if(!preference||!preference.voice)return null;
    var matches=choices.filter(function(g){
      return groupVoiceKey(g)===preference.voice||voiceKey(g.title)===preference.voice||
        voiceKey(g.title.replace(/ · Плеєр \d+$/,''))===preference.voice;
    });
    var sameHost=preference.player?matches.filter(function(g){return g.host===preference.player;}):[];
    var pool=sameHost.length?sameHost:matches;
    return pool.filter(function(g){return g.title===preference.title;})[0]||pool[0]||null;
  }
  // Keep the saved or explicitly selected voice. For a series prefer
  // distinct episode coverage; equal coverage preserves the original order.
  function completeGroup(choices){
    var best=null,bestCount=-1;
    choices.forEach(function(g){
      var seen={},count=0;
      g.items.forEach(function(x){if(x.num>0&&!seen[x.num]){seen[x.num]=true;count++;}});
      if(count>bestCount){best=g;bestCount=count;}
    });
    return best;
  }
  function uaAudio(label){
    var text=clean(label).toLowerCase();
    // The site name and subtitle labels do not identify the selected audio track.
    text=text.replace(/klon\s+ua|(?:субтитри|subtitles?|subs?)[\s:.-]+(?:ukr|ua|укр\.?|українськ[іа]|ukrainian)|(?:ukr|ua|укр\.?|українськ[іа]|ukrainian)[\s:.-]+(?:субтитри|subtitles?|subs?)/g,' ');
    if(/(?:^|\s)(?:без|no|non|немає|нема|відсутн[ія])[\s-]+(?:ua|ukr|укр|ukrainian)/.test(text))return false;
    return /(?:^|[\s,;|+(\[/·-])(?:ua|ukr|ukrainian|укр\.?|українськ(?:а|ий|ою|е|і|ого))(?:$|[\s,;|+)\]/·:.-])/.test(text);
  }
  function uaPlaylist(text){
    return /^#EXT-X-MEDIA:(?=[^\r\n]*\bTYPE=AUDIO(?:,|\s|$))(?=[^\r\n]*(?:[:,])\s*LANGUAGE="(?:uk|ukr)(?:-UA)?")/im.test(text);
  }
  function topFormat(formats,sizes){
    var top=0;
    Object.keys(formats||{}).forEach(function(key){
      if(/^\d{3,4}p$/i.test(key)&&formats[key]&&parseInt(key,10)<=4320){
        var h=parseInt(key,10);
        top=Math.max(top,sizes&&sizes[key]?qualityClass(sizes[key])||h:h);
      }
    });
    // Preserve the old numeric label for 8K in callers using resolution().
    return top===2160?'4K':top?top+'p':'';
  }
  function explicitEpisodeNo(label){
    var value=clean(label);
    return Number(find(/(?:серія|серiя|серия|епізод|episode|\bep\.?)\s*[№#]?\s*(\d{1,4})\b/i,value) ||
      find(/\bs\d{1,3}e(\d{1,4})\b/i,value) ||
      find(/(\d{1,4})\s*(?:серія|серiя|серия|епізод|episode)/i,value))||0;
  }
  function episodeNo(label){
    return explicitEpisodeNo(label)||Number(find(/^(\d{1,4})(?!\d|p)/i,clean(label)))||0;
  }
  // Keep per-edition resume positions unchanged. For collection summaries
  // remember only hashes of actual movie timeline updates, not video URLs,
  // titles, timecodes or percentages. Timeline itself remains profile-scoped.
  function movieHistoryKey(card){
    var id=tmdbId(card.id),y=year(card.release_date||card.year);
    return !isSeries(card)&&id&&y&&(!card.source||/^(tmdb|cub)$/.test(card.source))?id+'_'+y:'';
  }
  function movieHistory(){
    var rows=get('film_timeline_keys','[]'),out=[],seen={};
    if(typeof rows==='string')try{rows=JSON.parse(rows);}catch(ignore){return out;}
    if(!Array.isArray(rows))return out;
    rows.slice(0,80).forEach(function(row){
      if(!row||!/^([1-9]\d{0,10})_(?:19|20)\d{2}$/.test(row.key)||seen[row.key]||!Array.isArray(row.hashes))return;
      var hashes=[];
      row.hashes.slice(0,6).forEach(function(h){
        if(typeof h==='string'&&/^[1-9]\d{0,9}$/.test(h)&&hashes.indexOf(h)===-1)hashes.push(h);
      });
      if(hashes.length){seen[row.key]=true;out.push({key:row.key,hashes:hashes});}
    });
    return out;
  }
  function rememberMovieTimeline(key,hash){
    hash=String(hash);
    if(!key||!/^[1-9]\d{0,9}$/.test(hash))return;
    var list=movieHistory(),hashes=[hash];
    list=list.filter(function(row){
      if(row.key!==key)return true;
      hashes=hashes.concat(row.hashes.filter(function(h){return h!==hash;}));return false;
    });
    list.unshift({key:key,hashes:hashes.slice(0,6)});
    put('film_timeline_keys',JSON.stringify(list.slice(0,80)));
  }
  function timelineFor(card,season,ep,label,track){
    var id=[prefix,card.id||clean(card.title||card.name||card.original_title||card.original_name),card.first_air_date||card.release_date||'',season||0,ep||label||''].join('_');
    var meta=Lampa.Timeline.link?Lampa.Timeline.link(card,season||undefined,ep):null;
    var hash=Lampa.Utils.hash(id),record=Lampa.Timeline.view(hash,meta),key=track&&movieHistoryKey(card);
    if(key&&record&&typeof record.handler==='function'){
      var handler=record.handler,registered=false;
      record.handler=function(percent){
        var result=handler.apply(this,arguments);
        if(!registered&&Number(percent)>0)try{rememberMovieTimeline(key,hash);registered=true;}catch(ignore){}
        return result;
      };
    }
    return record;
  }
  function collectionTimeline(card,history){
    var record=timelineFor(card,0,0,'')||{},percent=Number(record.percent)||0;
    var key=movieHistoryKey(card),row=key&&history.filter(function(r){return r.key===key;})[0];
    if(row)row.hashes.forEach(function(h){
      if(String(record.hash)===h)return;
      // Do not use a linked fallback for individual hashes. Read only the
      // existing position in the active Timeline profile.
      try{var value=Lampa.Timeline.view(h);
        percent=Math.max(percent,Number(value&&value.percent)||0);
      }catch(ignore){}
    });
    return Math.max(0,Math.min(100,percent));
  }
  // Collections are catalogue metadata only. Prefer the already filtered results
  // from Lampa's full-card event; never guess a collection by title or fetch its videos.
  function tmdbId(value){return /^[1-9]\d{0,10}$/.test(String(value||''))?String(value):'';}
  function collectionRef(card){return tmdbId(card.belongs_to_collection&&card.belongs_to_collection.id);}
  function collectionAllowed(card){
    if(isSeries(card)||!tmdbId(card.id)||card.adult||card.softcore||!isOn('collections',true)||
      (card.source&&card.source!=='tmdb'&&card.source!=='cub'))return false;
    try{if(Lampa.ParentalControl&&Lampa.ParentalControl.enabled&&Lampa.ParentalControl.enabled())return false;
      if(Lampa.Storage&&/^(true|1|on)$/i.test(String(Lampa.Storage.get('parental_control',false))))return false;}catch(ignore){return false;}
    return true;
  }
  function collectionApi(){
    var api=Lampa.Api&&Lampa.Api.sources&&Lampa.Api.sources.tmdb;
    return api&&typeof api.get==='function'?api:null;
  }
  var translationCache=[];
  function translationKey(card){
    if(!card||card.source!=='tmdb'||!tmdbId(card.id)||card.adult||card.softcore||
      (card.media_type&&card.media_type!=='movie'&&card.media_type!=='tv'))return '';
    try{if(Lampa.ParentalControl&&Lampa.ParentalControl.enabled&&Lampa.ParentalControl.enabled())return '';
      if(Lampa.Storage&&/^(true|1|on)$/i.test(String(Lampa.Storage.get('parental_control',false))))return '';}catch(ignore){return '';}
    return (isSeries(card)?'tv/':'movie/')+tmdbId(card.id);
  }
  function translationTitles(card,data){
    var key=translationKey(card);
    if(!key||!data||tmdbId(data.id)!==tmdbId(card.id)||!Array.isArray(data.translations))return [];
    var field=key.indexOf('tv/')===0?'name':'title',out=[],seen={},official=[];
    data.translations.slice(0,200).forEach(function(row){
      if(!row||!row.data||!/^(uk|en)$/.test(row.iso_639_1||''))return;
      var label=row.data[field];
      if(typeof label!=='string'||label.length>180||/[<>\x00-\x1f\x7f]|https?:|^www\./i.test(label))return;
      var key=norm(label);
      if(!key)return;
      official.push({title:clean(label),key:key,priority:row.iso_639_1==='uk'?0:/^(US|GB)$/.test(row.iso_3166_1||'')?1:2});
    });
    official.sort(function(a,b){return a.priority-b.priority;});
    official.forEach(function(row){
      if(out.length>=6||seen[':'+row.key])return;
      seen[':'+row.key]=true;out.push(row.title);
    });
    return out;
  }
  // Explicit action only. Cache successful metadata (not DOM, tokens or
  // failures). The API may not expose abort; discard late callbacks instead.
  function loadTranslations(card,done,cleanup){
    var key=translationKey(card),api=collectionApi(),active=true,timer,now=Date.now();
    function cancel(){active=false;clearTimeout(timer);}
    function finish(titles,error){
      if(!active)return;
      cancel();done(titles,error);
    }
    cleanup(cancel);
    if(!key||!api)return finish([],'Метадані TMDB недоступні');
    translationCache=translationCache.filter(function(row){return row.until>now;});
    var cached=translationCache.filter(function(row){return row.key===key;})[0];
    if(cached)return finish(cached.titles.slice(),'');
    timer=setTimeout(function(){finish([],'Тайм-аут TMDB');},6000);
    try{api.get(key+'/translations',{},function(data){
      if(!active)return;
      var titles=translationTitles(card,data);
      if(!titles.length)return finish([],'TMDB не повернув підтверджених назв');
      translationCache.unshift({key:key,titles:titles.slice(),until:Date.now()+600000});
      translationCache=translationCache.slice(0,liteMode()?16:40);
      finish(titles,'');
    },function(){finish([],'Не вдалося отримати назви TMDB');});}
    catch(ignore){finish([],'Не вдалося отримати назви TMDB');}
  }
  // Work with the current season only, and never skip an absent episode.
  // Existing timeline keys/percentages remain unchanged.
  function resumeEpisode(records){
    var seen={},latest=null,partial=null,completed=null,ambiguous=false;
    records.forEach(function(r){
      if(!r||r.num<1||r.num%1!==0)return;
      if(seen[r.num])ambiguous=true;
      seen[r.num]=r;
      if(r.percent<=0)return;
      if(!latest||r.updated>latest.updated)latest=r;
      if(r.percent<90){
        if(!partial||r.updated>partial.updated)partial=r;
      }else if(!completed||r.num>completed.num)completed=r;
    });
    if(ambiguous)return null;
    if(!latest)return null;
    if(!latest.updated)latest=partial||completed;
    if(latest.percent<90)return latest;
    var next=seen[latest.num+1];
    return next&&next.percent<90?next:partial;
  }
  function collectionData(card,raw,knownRef){
    if(!collectionAllowed(card)||!raw||typeof raw!=='object')return null;
    var ref=knownRef||collectionRef(card),id=raw.id==null?ref:tmdbId(raw.id);
    if(!id||ref&&id!==ref)return null;
    var list=Array.isArray(raw.results)?raw.results:raw.parts;
    if(!Array.isArray(list))return null;
    var seen={},parts=[],name=clean(raw.name||(card.belongs_to_collection||{}).name);
    function img(p){return typeof p==='string'&&/^\/[\w.\/-]+$/.test(p)?p:'';}
    list.forEach(function(v){
      if(!v||typeof v!=='object'||v.adult||v.softcore||isSeries(v)||(v.media_type&&v.media_type!=='movie'))return;
      var key=tmdbId(v.id),title=clean(v.title||v.original_title);
      if(!key||!title||seen[key])return;
      seen[key]=true;
      var item={id:Number(key),title:title,original_title:clean(v.original_title),source:'tmdb',media_type:'movie',
        release_date:/^\d{4}(?:-\d{2}-\d{2})?$/.test(String(v.release_date||''))?String(v.release_date):'',
        overview:clean(v.overview),poster_path:img(v.poster_path),backdrop_path:img(v.backdrop_path),
        vote_average:Math.max(0,Math.min(10,Number(v.vote_average)||0)),belongs_to_collection:{id:Number(id),name:name}};
      parts.push(item);
    });
    parts.sort(function(a,b){
      var x=a.release_date||'9999',y=b.release_date||'9999';
      return x<y?-1:x>y?1:a.id-b.id;
    });
    var index=-1;parts.some(function(p,i){if(String(p.id)!==String(card.id))return false;index=i;return true;});
    if(index<0||parts.length<2)return null;
    // Bound thumbnail/DOM work on large catalogues; retain the current title.
    var start=Math.max(0,index-23),total=parts.length;
    if(total>24)parts=parts.slice(start,start+24);
    return {id:Number(id),name:name,results:parts,total:total};
  }
  function Screen(obj){
    var self=this,card=obj.movie||{},alive=true,running=false,initiated=false,last=null;
    var root=$('<div class="sv-screen sv27"></div>'),refreshProgress=false;
    var hero=$('<div class="sv-banner"><img class="sv-art" alt=""><div class="sv-shade"></div><img class="sv-poster" alt="">'+
      '<div class="sv-copy"><div class="sv-eyebrow"><svg viewBox="0 0 28 24" aria-hidden="true"><path fill="currentColor" d="M0 3l6-3v24l-6-3zM10 1l6 3v16l-6 3zM20 6l8 6-8 6z"/></svg>'+
      '<span class="sv-kind"></span><span class="sv-original"></span></div><div class="sv-title"></div><div class="sv-line"></div><div class="sv-summary"></div></div></div>').appendTo(root);
    var actions=$('<div class="sv-row sv-actions"></div>').appendTo(root);
    var tray=$('<div class="sv-seasons"></div>').appendTo(root).hide();
    var tabs=$('<div class="sv-row sv-tabs"></div>').appendTo(tray);
    var count=$('<div class="sv-count"></div>').appendTo(tray);
    var note=$('<div class="sv-note" role="status"></div>').appendTo(root),grid=$('<div class="sv-grid"></div>').appendTo(root);
    var collection=$('<section class="sv-collection" aria-label="Фільмова колекція"></section>').appendTo(root).hide();
    var collHead=$('<div class="sv-collection-head"><div class="sv-collection-title"></div></div>').appendTo(collection);
    var collHint=$('<div class="sv-collection-hint"></div>').appendTo(collection);
    var collRail=$('<div class="sv-collection-rail"></div>').appendTo(collection);
    var coll=collectionData(card,obj.svCollection),collReady=false,collExpanded=!liteMode(),collBuilt=false,collTried=!!obj.svCollection,collPending=false,collToken=0;
    var collRef=collectionRef(card),collReveal=false,collMessage=obj.svCollection&&!coll?'У даних Lampa немає підтвердженої колекції':'';
    var selected=Number(obj.svSeason)||Number(get('season_'+card.id,0))||1,chosen=null,wanted=Number(obj.svEpisode)||0;
    var groups={},info={},metaTasks={},series=isSeries(card);
    // Metadata seasons are navigation hints, never proof of playable episodes.
    var cardSeasons={};
    if(series){
      (Array.isArray(card.seasons)?card.seasons:[]).forEach(function(item){
        var n=item&&Number(item.season_number);
        if(n>0&&n<=999&&n===Math.floor(n))cardSeasons[n]=true;
      });
      var total=Number(card.number_of_seasons);
      if(!Object.keys(cardSeasons).length&&total>0&&total<=100&&total===Math.floor(total)){
        for(var n=1;n<=total;n++)cardSeasons[n]=true;
      }
    }
    var seasonIntent=!!(obj.svSeason||get('season_'+card.id,0));
    var pendingEpisode=0,pendingSeason=0;
    var page=null,channel=null,returnTile=null,backdrop=imagePath(card.backdrop_path,liteMode()?'w780':'w1280');
    var external=episodeIndex(card),extEnabled=function(){return !!external && isOn('uf',true) && (page && page.site.id==='uf'||host(sites[5])==='uafix.net');};
    var key='season_'+card.id;
    root.addClass(series?'sv-series':'sv-movie').toggleClass('sv-no-motion',noMotion());
    function timelineUpdate(e){
      if(!alive||!e||!e.data)return;
      refreshProgress=true;
    }
    this.busyStop=null;this.searchStop=null;this.menuStop=null;this.seasonStop=null;
    this.selectEpisode=function(sn,num){
      selected=sn;wanted=num;seasonIntent=true;pendingSeason=0;pendingEpisode=0;
    };
    this.markEpisode=function(sn,num){
      if(!alive||selected!==sn)return;
      var tile=grid.children('[data-episode="'+num+'"]')[0];
      if(tile){last=returnTile=tile;refreshProgress=true;}
    };
    this.clearExtras=function(){
      if(self.stopComparison)self.stopComparison();
      if(self.stopEpisodes)self.stopEpisodes();
      if(self.menuStop)self.menuStop();
      if(self.seasonStop)self.seasonStop();
      dropNext(self);
    };
    // Before handing off video, invalidate all optional background work. A
    // native Lampa build may not physically abort an HTTP request already sent.
    this.quietForPlayback=function(){
      if(self.searchStop)self.searchStop('playback');
      if(self.busyStop)self.busyStop();
      self.clearExtras();
      metaTasks={};collToken++;if(collPending){collTried=false;collMessage='';}collPending=false;collReveal=false;
    };
    this.available=function(){return alive;};
    function fit(){
      if(!alive)return;
      var top=root[0].getBoundingClientRect().top;
      root.css('height',Math.max(180,w.innerHeight-Math.max(0,top))+'px');
    }
    function focus(el){
      if(!running||!alive)return;
      last=el&&root[0].contains(el)?el:null;
      Lampa.Controller.collectionSet(root);
      Lampa.Controller.collectionFocus(last||false,root);
    }
    function reveal(el){
      last=el;
      if(series&&grid[0].contains(el)){
        returnTile=el;pendingEpisode=0;pendingSeason=0;
      }
      var box=root[0].getBoundingClientRect(),item=el.getBoundingClientRect(),pad=w.innerWidth*.018;
      if(collection[0].contains(el)){
        if(collRail[0].contains(el)){
          var rail=collRail[0].getBoundingClientRect();
          if(item.right>rail.right)collRail[0].scrollLeft+=item.right-rail.right+8;
          if(item.left<rail.left)collRail[0].scrollLeft-=rail.left-item.left+8;
        }
        if(item.bottom>box.bottom-pad)root[0].scrollTop+=item.bottom-box.bottom+pad;
        else if(item.top<box.top+pad)root[0].scrollTop-=box.top-item.top+pad;
        return;
      }
      if($(el).hasClass('sv-btn')){
        root[0].scrollTop=0;
        if(el.parentNode===tabs[0]){
          var bounds=tabs[0].getBoundingClientRect();
          if(item.right>bounds.right)tabs[0].scrollLeft+=item.right-bounds.right+8;
          if(item.left<bounds.left)tabs[0].scrollLeft-=bounds.left-item.left+8;
        }
      }
      else if(item.bottom-box.top+root[0].scrollTop<box.height-pad)root[0].scrollTop=0;
      else if(item.bottom>box.bottom-pad)root[0].scrollTop+=item.bottom-box.bottom+pad;
      else{
        var top=box.top;
        // A pinned season bar must not cover the focused episode on a TV.
        if(series&&tray.hasClass('sv-season-bar')){
          var strip=tray[0].getBoundingClientRect();
          if(strip.top<=box.top+1&&strip.bottom>box.top)top=strip.bottom;
        }
        if(item.top<top+pad)root[0].scrollTop-=top-item.top+pad;
      }
    }
    function bind(el,run){
      return el.addClass('selector').on('hover:focus',function(){reveal(this);}).on('hover:enter',function(){
        if(alive){last=this;if(el.hasClass('sv-tile'))refreshProgress=true;run();}
      });
    }
    function pill(place,title,run,cl){
      return bind($('<div class="sv-btn"></div>').addClass(cl||'').text(title).appendTo(place),run);
    }
    function restore(){
      if(alive&&running)Lampa.Controller.toggle('content');
    }
    this.restore=restore;
    function glyph(id){
      var paths={stack:'M3 7l9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4',voice:'M4 10v4 M8 6v12 M12 3v18 M16 7v10 M20 10v4',check:'M5 12l5 5 9-10',more:'M4 12h.5m7.2 0h.5m7.2 0h.5',play:'M7 4.7v14.6L19 12Z'};
      return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(id==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(id==='more'?3.7:2)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>';
    }
    function action(text,iconName,cl,run){
      var el=pill(actions,'',run,cl);
      el.html(glyph(iconName)).attr('title',text);
      $('<span></span>').text(text).appendTo(el);
      return el;
    }
    function collectionFirst(){
      return collReady&&collection.css('display')!=='none'&&(collHead.find('.selector')[0]||collRail.find('.selector')[0])||null;
    }
    function collectionProgress(){
      if(!collBuilt||!coll||!Lampa.Timeline||!Lampa.Timeline.view||!Lampa.Utils||!Lampa.Utils.hash)return;
      var earlierUnknown=false,current=false,currentDone=false,nextPart=null,history=[];
      try{history=movieHistory();}catch(ignore){}
      collRail.children().each(function(i){
        var part=coll.results[i],tile=$(this),percent=0,known=false;
        if(!part)return;
        try{
          percent=collectionTimeline(part,history);known=true;
        }catch(ignore){}
        tile.find('.sv-progress,.sv-done').remove();
        if(percent>=90)$('<div class="sv-done" title="Переглянуто"></div>').html(glyph('check')).appendTo(tile.find('.sv-cut'));
        else if(percent>0)$('<div class="sv-progress"><div class="sv-read"></div></div>').appendTo(tile.find('.sv-cut')).find('.sv-read').css('width',percent+'%');
        var isCurrent=String(part.id)===String(card.id);
        if(isCurrent){current=true;currentDone=percent>=90;}
        else if(!current&&known&&!percent)earlierUnknown=true;
        else if(current&&!nextPart)nextPart=part;
        tile.find('.sv-collection-status').text(percent>=90?'Переглянуто':percent>0?'Прогрес '+Math.floor(percent)+'%':known?'Немає історії':'');
      });
      collHint.text(currentDone&&nextPart?'Наступна частина: '+nextPart.title:earlierUnknown?'Є попередні частини без збереженого прогресу. Переглянь їх, якщо ще не бачив.':'');
    }
    function openPart(part,el){
      if(!alive||!running||!collReady||!collectionAllowed(card))return;
      if(String(part.id)===String(card.id))return focus(grid.find('.selector')[0]||tabs.find('.selector')[0]||actions.find('.selector')[0]||el);
      last=el;
      // Stop optional work on the previous card before opening the chosen title.
      self.quietForPlayback();
      try{Lampa.Activity.push({title:'Світло UA β · '+version,component:'svitlo_beta_play',movie:part,
        svCollection:coll,url:'',page:1});}catch(ignore){notify('Не вдалося відкрити частину колекції');restore();}
    }
    function buildCollection(){
      if(!coll||collBuilt)return;
      collBuilt=true;
      coll.results.forEach(function(part){
        var current=String(part.id)===String(card.id);
        var el=$('<div class="sv-collection-item"><div class="sv-cut"><img alt="" loading="lazy"><div class="sv-fade"></div></div><div class="sv-name"></div><div class="sv-meta sv-collection-year"></div><div class="sv-meta sv-collection-status"></div></div>').appendTo(collRail);
        el.attr('data-movie',part.id).toggleClass('sv-current',current);
        el.find('.sv-name').text(part.title);el.find('.sv-collection-year').text(year(part.release_date));
        if(current)$('<div class="sv-collection-label"></div>').text('Поточний').appendTo(el.find('.sv-cut'));
        var img=el.find('img');
        if(liteMode())img.attr('decoding','async');
        picture(img,[imagePath(part.poster_path,liteMode()?'w185':'w342'),imagePath(part.backdrop_path,liteMode()?'w300':'w500')]);
        bind(el,function(){openPart(part,el[0]);});
      });
    }
    function collectionFeedback(message){
      collMessage=message||'';
      actions.find('.sv-collection-open').attr('title',collMessage||'Фільмова колекція');
      if(collMessage)notify(collMessage);
    }
    function revealCollection(){
      var el=collRail.find('.selector')[0]||collectionFirst();
      if(!el||!alive||!running)return;
      focus(el);
      var box=root[0].getBoundingClientRect(),section=collection[0].getBoundingClientRect();
      root[0].scrollTop=Math.max(0,root[0].scrollTop+section.top-box.top-8);
    }
    function openCollection(){
      if(!alive||!running||!collReady||!collectionAllowed(card))return;
      collExpanded=true;
      if(coll){syncCollection();revealCollection();return;}
      if(collPending){collReveal=true;notify('Завантажую метадані колекції…');return;}
      if(collTried){collectionFeedback(collMessage||'Фільмова колекція недоступна');return;}
      if(!collectionApi()){collectionFeedback('Ця версія Lampa не надає API метаданих TMDB');return;}
      fetchCollection(true);
    }
    function fetchCollection(explicit){
      var api=collectionApi(),id=collRef;
      if(!api||collTried||collPending||!running||!collReady||(!id&&!explicit))return;
      collTried=true;collPending=true;collReveal=!!explicit;collMessage='';
      var token=++collToken;
      function valid(){return alive&&token===collToken&&collPending;}
      function finish(raw,message){
        if(!valid())return;
        collPending=false;coll=collectionData(card,raw,collRef);
        collMessage=coll?'':message||'TMDB не повернув підтвердженої колекції';
        var show=collReveal;collReveal=false;
        if(!running||!collReady)return;
        if(show&&coll)collExpanded=true;
        syncCollection();
        if(show&&coll)revealCollection();
        else if(show)collectionFeedback(collMessage);
      }
      function load(ref){
        if(!valid())return;
        collRef=ref;
        try{api.get('collection/'+ref,{},function(raw){finish(raw);},function(){finish(null,'Не вдалося отримати колекцію TMDB');});}
        catch(ignore){finish(null,'Не вдалося отримати колекцію TMDB');}
      }
      // Metadata only: discover missing membership on explicit request using Lampa.
      if(id)load(id);
      else try{api.get('movie/'+tmdbId(card.id),{},function(movie){
        if(!valid())return;
        if(!movie||tmdbId(movie.id)!==tmdbId(card.id)||movie.adult||movie.softcore){finish(null,'Не вдалося підтвердити картку TMDB');return;}
        var ref=collectionRef(movie);
        if(!ref){finish(null,'Цей фільм не належить до колекції TMDB');return;}
        load(ref);
      },function(){finish(null,'Не вдалося отримати метадані TMDB');});}
      catch(ignore){finish(null,'Не вдалося отримати метадані TMDB');}
      syncCollection();
    }
    function syncCollection(){
      if(!collReady||!collectionAllowed(card)){
        collection.hide();return;
      }
      actions.find('.sv-collection-open span').text(collPending?'Колекція…':'Колекція'+(coll?' · '+coll.results.length:''));
      actions.find('.sv-collection-open').attr('title',collMessage||'Фільмова колекція');
      var canFetch=!collTried&&!!collRef&&!!collectionApi();
      if(!coll&&!canFetch&&!collPending){collection.hide();return;}
      if(!coll&&!liteMode()&&!collPending){collection.hide();fetchCollection(false);return;}
      if(!coll&&!liteMode()){collection.hide();return;}
      collection.show();
      collHead.find('.sv-collection-title').text('Фільмова колекція'+(coll&&coll.name?' · '+coll.name:''));
      if(liteMode()){
        var toggle=collHead.find('.sv-collection-toggle');
        if(!toggle.length)toggle=pill(collHead,'',function(){
          collExpanded=!collExpanded;
          if(collExpanded&&!coll)openCollection();
          if(!collExpanded){collReveal=false;collRail.empty();collBuilt=false;collHint.empty();}
          syncCollection();
        },'sv-collection-toggle');
        toggle.text(collPending?'Завантаження…':collExpanded?'Згорнути':'Показати'+(coll?' · '+coll.results.length:'')).attr('aria-expanded',collExpanded?'true':'false');
      }
      collRail.toggle(!!coll&&collExpanded);
      if(coll&&collExpanded){buildCollection();collectionProgress();}
      else collHint.empty();
    }
    function infoLine(){
      var line=hero.find('.sv-line').empty(),rating=Number(card.vote_average);
      var original=clean(card.original_name||card.original_title),title=clean(card.name||card.title);
      hero.find('.sv-kind').text(series?'Серіал':'Фільм');
      hero.find('.sv-original').text(norm(original)===norm(title)?'':original);
      if(rating>0 && rating<=10)$('<span class="sv-rating"></span>').text('★ '+rating.toFixed(1)).appendTo(line);
      var genres=card.genres||[],fields=[year(card.first_air_date||card.release_date||card.year)];
      if(!series && +card.runtime>0)fields.push(Number(card.runtime)+' хв');
      if(Array.isArray(genres))genres.slice(0,2).forEach(function(g){if(g&&g.name)fields.push(clean(g.name));});
      $('<span></span>').text(fields.filter(Boolean).join('  ·  ')).appendTo(line);
    }
    function sourceMark(el,name){
      var marks={'UASerials':['US','#abe2ff'],'Енеїда':['Е','#b6f3dd'],'Klon UA':['K','#cdbeff'],'KinoTron':['КТ','#ffcb8e'],'AnimeUA':['A','#ffb9d4'],'UAFlix':['UF','#ffc096'],'AniTube':['AT','#efaebb'],'UAKino':['UK','#c0d5ff'],'UAFilm':['UA','#89dcff'],'Filmix':['F','#c7f896'],'KinoUkr':['КУ','#fdde87'],'UAKino.eu':['EU','#b7dfff']};
      var item=marks[name];
      if(item){
        el.find('svg').remove();
        $('<i class="sv-mark" aria-hidden="true"></i>').text(item[0]).css('background-color',item[1]).prependTo(el);
      }
    }
    function drop(el){
      el.append('<svg class="sv-arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      return el;
    }
    function keepEpisode(){
      if(!series||wanted)return;
      if(pendingSeason)selected=pendingSeason;
      wanted=pendingEpisode||Number($(returnTile).attr('data-episode'))||0;
    }
    function chooseVoice(voices,back){
      menu('Плеєри й озвучення',voices.map(function(g){
        var o=entry(g.title,[g.host,g.items.length+(series?' сер.':' вар.')].filter(Boolean).join(' · '),function(){
          keepEpisode();
          chosen={title:g.title,voice:groupVoiceKey(g),player:g.host};
          if(page && trusted(page,card))choicesForTitle(card,page.site.id,chosen.voice,g.host);
          draw();
        });
        o.selected=g===channel;return o;
      }),back||restore);
    }
    function voiceButton(voices){
      return drop(action(channel.title,'voice','sv-voice',function(){chooseVoice(voices,restore);}))
        .attr('aria-label','Плеєри й озвучення · '+voices.length);
    }
    this.otherPlayers=function(back){
      var voices=groups[selected]||[];
      if(voices.length<2)return false;
      if(typeof back==='function')chooseVoice(voices,back);
      return true;
    };
    function controls(sourceName,voices,externalLink){
      root.removeClass('sv-loading');actions.empty();infoLine();
      var src=drop(action(sourceName||'Вибрати джерело','stack','sv-source',function(){
        if(series&&tray.hasClass('sv-season-bar')&&!channel&&!linked(selected).length&&self.chooseSeason)self.chooseSeason(selected);
        else if(self.choose)self.choose();
      }));
      src.attr('aria-label','Джерело · '+(sourceName||'Вибрати')).attr('title','Змінити джерело');
      sourceMark(src,sourceName);
      if(voices&&voices.length>1){
        voiceButton(voices);
      }else if(channel&&channel.voice){
        var v=$('<div class="sv-sound"></div>').html(glyph('voice')).appendTo(actions);
        $('<span></span>').text(channel.voice).appendTo(v);
      }
      if(collectionAllowed(card))action('Колекція','stack','sv-collection-open',openCollection);
      action('Ще','more','sv-opts',function(){
        var opts=[],href=externalLink||(page&&page.href);
        if(self.retry)opts.push(entry('Оновити джерела','Повторити пошук',self.retry));
        if(self.settings)opts.push(entry('Джерела й діагностика','Світло UA β '+version,self.settings));
        var defaults=self.sourceDefaults&&self.sourceDefaults();
        if(defaults)opts.push(defaults);
        if(choicesForTitle(card).site)opts.push(entry('Забути вибір для цієї картки','Джерело та озвучення',function(){
          choicesForTitle(card,'');chosen=null;notify('Вибір для цієї картки видалено');restore();
        }));
        if(collectionAllowed(card))opts.push(entry('Фільмова колекція',coll?coll.results.length+' част.':collMessage||'Перевірити метадані TMDB',function(){restore();openCollection();}));
        if(series&&self.chooseSeason){
          var missing=Object.keys(cardSeasons).filter(function(k){return !hasSeason(k);}).sort(numbered);
          if(missing.length)opts.push(entry('Сезони з картки','Наявність серій не підтверджено',function(){
            menu('Сезони з картки',missing.map(function(k){
              return entry('Сезон '+k,'Перевірити джерела',function(){self.chooseSeason(+k);});
            }),restore);
          }));
        }
        if(self.edit)opts.push(entry('Змінити запит','Пошук за іншою назвою',self.edit));
        if(href)opts.push(entry('Відкрити сайт',domain(href),function(){restore();openPage(href);}));
        menu('Ще',opts,restore);
      });
    }
    function badges(el,format,ua){
      var rail=el.find('.sv-badges').empty();
      if(format)$('<span></span>').text(format).appendTo(rail);
      if(ua)$('<span class="sv-audio" title="Українська аудіодоріжка">UA</span>').appendTo(rail);
    }
    // Only the selected item can be enriched after reading its HLS master.
    // Its token is the actual tile, so a late response cannot tag the next source.
    this.details=function(token,formats,ua,sizes){
      if(!alive||!token||!grid[0].contains(token))return;
      var el=$(token);
      badges(el,topFormat(formats,sizes)||el.find('.sv-badges span:not(.sv-audio)').text(),ua||!!el.find('.sv-audio').length);
    };
    this.remember=function(src){
      if(!alive||!src||!src.site||!page||!isOn(src.site.id,src.site.initial))return;
      if(page!==src && !(src.site.id==='uf'&&extEnabled()))return;
      if(!trusted(src,card)&&!(src.site.id==='uf' && extEnabled()))return;
      choicesForTitle(card,src.site.id,page===src&&channel?groupVoiceKey(channel):'',page===src&&channel?channel.host:'');
    };
    function episodeCount(n){
      var t=n%100,d=n%10;
      return n+' '+(t>=11&&t<=14?'серій':d===1?'серія':d>=2&&d<=4?'серії':'серій');
    }
    function progress(){
      refreshProgress=false;
      if(alive)collectionProgress();
      if(!alive||!card.id||!grid.children().length)return;
      var next=null,old=actions.find('.sv-resume'),previous=last,done=0,tiles=grid.find('.sv-tile'),records=[];
      if(!Lampa.Timeline||!Lampa.Timeline.view||!Lampa.Utils||!Lampa.Utils.hash)return;
      tiles.each(function(){
        var t=$(this),ep=Number(t.attr('data-episode')),cut=t.find('.sv-cut');
        var record;
        try{
          record=timelineFor(card,series?selected:0,series?ep:0,t.data('sv-label'))||{};
        }catch(ignore){return;}
        var percent=Math.max(0,Math.min(100,Number(record.percent)||0));
        if(series)records.push({el:t,num:ep,percent:percent,updated:Number(record.updated)||0});
        cut.find('.sv-progress,.sv-done').remove();
        if(!series&&tiles.length===1){
          t.find('.sv-name').text(percent>=90?'Переглянути ще раз':percent>0?'Продовжити · '+Math.floor(percent)+'%':'Дивитися фільм');
        }
        if(percent>=90){
          done++;
          $('<div class="sv-done" title="Переглянуто"></div>').html(glyph('check')).appendTo(cut);
        }else if(percent>0){
          $('<div class="sv-progress"><div class="sv-read"></div></div>').appendTo(cut).find('.sv-read').css('width',percent+'%');
        }
      });
      if(!series)return;
      next=resumeEpisode(records);
      count.text(done?'Переглянуто '+done+' із '+tiles.length:episodeCount(tiles.length));
      if(old.length&&next&&old.data('sv-resume-tile')===next.el[0])return;
      old.remove();
      var resume=next?action('Продовжити · Серія '+next.num,'play','sv-resume',function(){
        focus(next.el[0]);next.el.trigger('hover:enter');
      }).attr('data-episode',next.num).data('sv-resume-tile',next.el[0]).insertBefore(actions.find('.sv-opts')):null;
      if(old.length&&previous===old[0])last=resume?resume[0]:actions.find('.selector')[0];
    }
    function numbered(a,b){return +a- +b;}
    function showMeta(s,tiles) {
      function apply(d){
        if(!alive||s!==selected||!d)return;
        var byNumber={};
        d.episodes.forEach(function(e){
          var i=e&&Number(e.episode_number);
          if(i>0&&!byNumber[i])byNumber[i]=e;
        });
        tiles.forEach(function(v){
          if(!root[0].contains(v.el[0]))return;
          var ep=byNumber[v.num];
          if(!ep)return;
          var label=clean(ep.name);
          if(label&&!/^(серія|епізод|episode)\s*\d+$/i.test(label))v.el.find('.sv-name').text('Серія '+v.num+' · '+label);
          var mins=Number(ep.runtime);
          if(mins>0)v.el.find('.sv-meta').text(v.meta+' · '+mins+' хв');
          var img=imagePath(ep.still_path,liteMode()?'w300':'w500');
          if(img)picture(v.el.find('img'),[img,v.fallback,backdrop]);
        });
      }
      if(info[s])return apply(info[s]);
      if(!card.id||!Lampa.Api||!Lampa.Api.seasons)return;
      // Changing the voice can rebuild a season before its labels arrive.
      // Reuse the lookup, but send the result only to the current set of tiles.
      var current=metaTasks[s];
      if(current && current.until>Date.now()){current.apply=apply;return;}
      var job=metaTasks[s]={until:Date.now()+12000,apply:apply};
      try{
        Lampa.Api.seasons(card,[Number(s)],function(data){
          if(!alive||metaTasks[s]!==job)return;
          delete metaTasks[s];
          var meta=data&&(data[s]||data);
          if(meta&&Array.isArray(meta.episodes)){info[s]=meta;job.apply(meta);}
        });
      }catch(ignore){delete metaTasks[s];}
    }
    function linked(s){
      if(!extEnabled()||!external[s])return [];
      return Object.keys(external[s]).sort(numbered).map(function(k){
        var pair=external[s][k];
        var saved=episodeIndex(card),cached=saved && saved[s] && saved[s][k];
        var embed=pair[2] || (cached && cached[0]===pair[0] ? cached[2] : '');
        return {num:+k,web:pair[0],embed:embed,still:url(pair[1],pair[0]),label:'Серія '+k};
      });
    }
    // Keep the confirmed season strip separate from retry controls and movie tiles.
    function trayMode(mode){
      var seasons=mode==='seasons';
      tray.toggleClass('sv-season-bar',seasons).css('display',mode==='hidden'?'none':'flex');
      if(seasons)tabs.attr({'role':'tablist','aria-label':'Сезони'});
      else tabs.removeAttr('role aria-label');
    }
    function hasSeason(k){
      return !!((groups[k]&&groups[k].length)||(extEnabled()&&Object.prototype.hasOwnProperty.call(external,k)));
    }
    function seasonButton(k){
      var b=pill(tabs,'Сезон '+k,function(){
        // Keep the current confirmed episodes and focus instead of replacing
        // them with an empty metadata-only view. Open the existing choice
        // menu only on explicit selection; do not launch background players.
        if(!hasSeason(k)){
          if(self.chooseSeason)self.chooseSeason(+k);
          else notify('Сезон '+k+' · серії не підтверджено');
          return;
        }
        dropNext(self);if(self.seasonStop)self.seasonStop();selected=+k;seasonIntent=true;
        if(self.seasonTarget)self.seasonTarget(selected);
        wanted=0;pendingSeason=0;pendingEpisode=0;
        if(card.id&&(groups[k]||linked(k).length))put(key,selected);
        draw();
      },+k===selected?'sv-on':'');
      b.attr({'data-season':k,'role':'tab','aria-selected':+k===selected?'true':'false'});
      updateSeasonButton(b,k);
      return b;
    }
    function updateSeasonButton(b,k){
      b.toggleClass('sv-season-unknown',!hasSeason(k));
      if(groups[k]&&groups[k].length)b.removeAttr('title').attr('aria-label','Сезон '+k);
      else if(hasSeason(k))b.attr({'title':'Серії UAFlix','aria-label':'Сезон '+k});
      else b.attr({'title':'Серії не підтверджено · вибрати джерело','aria-label':'Сезон '+k+' · серії не підтверджено'});
    }
    function navigationSeasons(){
      var known={};
      Object.keys(groups).forEach(function(k){known[k]=true;});
      if(extEnabled())Object.keys(external).forEach(function(k){known[k]=true;});
      if(series&&self.catalogueSeasons)Object.keys(self.catalogueSeasons(page)).forEach(function(k){known[k]=true;});
      return Object.keys(known).sort(numbered);
    }
    this.refreshSeasonTabs=function(){
      if(!alive||!series||!tray.hasClass('sv-season-bar')||root.hasClass('sv-problem')||root.hasClass('sv-loading'))return;
      navigationSeasons().forEach(function(k){
        var b=tabs.children('[data-season="'+k+'"]');
        if(b.length){updateSeasonButton(b,k);return;}
        var next=tabs.children().filter(function(){return +$(this).attr('data-season')>+k;}).first();
        b=seasonButton(k);
        if(next.length)b.insertBefore(next);
      });
    };
    function draw(){
      if(!alive)return;
      var nums=Object.keys(groups);
      if(extEnabled())Object.keys(external).forEach(function(k){if(nums.indexOf(k)<0)nums.push(k);});
      nums.sort(numbered);
      if(!nums.length)return self.problem('Джерело не повернуло списку серій.');
      // A lazy directory can be opened explicitly, but it has no episode yet.
      var playable=nums,ready=nums.filter(function(k){
        return groups[k]&&groups[k].length||extEnabled()&&external[k]&&Object.keys(external[k]).length;
      });
      if(!seasonIntent&&!wanted&&ready.length)playable=ready;
      nums=navigationSeasons();
      var missingSeason=series&&(wanted||seasonIntent)&&playable.indexOf(String(selected))<0?selected:0;
      // A stored/explicit request may no longer exist in this response.
      // Do not persist an unavailable season or silently show an empty page.
      if(playable.indexOf(String(selected))<0)selected=Number(playable[0]);
      var choices=groups[selected]||[],extras=linked(selected);
      var saved=choicesForTitle(card);
      if(!chosen&&saved.site===page.site.id&&saved.voice)chosen=saved;
      // A season without the preferred voice may use the fullest available
      // variant temporarily. Do not overwrite the in-screen preference.
      channel=preferredGroup(choices,chosen)||(series?completeGroup(choices):choices[0])||null;
      var items=channel?channel.items.slice():[],directByNum={},linkedByNum={};
      items.forEach(function(x){directByNum[x.num]=true;});
      extras.forEach(function(v){
        linkedByNum[v.num]=v;
        if(!directByNum[v.num])items.push(v);
      });
      items.sort(function(a,b){return a.num-b.num;});
      var single=!series&&!page.filmChoices&&items.length===1;
      root.removeClass('sv-problem');
      var name=channel||!extras.length?page.site.name:'UAFlix';
      controls(name,choices,!channel && extras.length?extras[0].web.replace(/season-\d+-episode-\d+\/$/,'sezon-'+selected+'/'):'');
      tabs.empty();grid.empty();note.empty();root[0].scrollTop=0;
      trayMode(series?'seasons':'hidden');count.text(series?episodeCount(items.length):'');
      if(series)nums.forEach(function(k){
        seasonButton(k);
      });
      var activeTab=tabs.find('.sv-on')[0];
      if(activeTab)tabs[0].scrollLeft=Math.max(0,activeTab.offsetLeft-tabs[0].offsetLeft-(tabs[0].clientWidth-activeTab.offsetWidth)/2);
      var tiles=[],preferred=null;
      items.forEach(function(x,i){
        var el=$('<div class="sv-tile"><div class="sv-cut"><img alt="" loading="lazy"><div class="sv-fade"></div><div class="sv-badges"></div><div class="sv-num"></div></div><div class="sv-name"></div><div class="sv-meta"></div></div>').appendTo(grid);
        el.attr('data-episode',x.num).find('.sv-num').text(series?x.num:'');
        $('<div class="sv-play"></div>').html(glyph('play')).appendTo(el.find('.sv-cut'));
        var title=series?'Серія '+x.num:single?'Дивитися фільм':x.label;
        el.data('sv-label',page.filmChoices||x.label==='Відтворити'?'':x.label);
        badges(el,topFormat(x.formats),x.ua);
        el.find('.sv-name').text(title);
        var src=x.web?'UAFlix':name,meta=[series?'Сезон '+selected:'',src,!series&&card.runtime?card.runtime+' хв':''].filter(Boolean).join(' · ');
        el.find('.sv-meta').text(meta);
        var linkedItem=linkedByNum[x.num];
        var thumb=x.still||(linkedItem&&linkedItem.still)||'';
        if(page.filmChoices){
          el.addClass('sv-film-option').attr('aria-label',title+' · UAFlix · Lampa');
          el.find('.sv-meta').text(meta+' · Lampa');
          if(/субтитр/i.test(title))el.find('.sv-num').text('CC').attr('aria-hidden','true');
          if(tiles.length)el.addClass('sv-film-alt').find('.sv-cut img').css('object-position','78% 45%');
          meta+=' · Lampa';
        }
        var art=el.find('img');
        if(liteMode())art.attr('loading','lazy').attr('decoding','async');
        picture(art,[thumb,backdrop,imagePath(card.poster_path,liteMode()?'w342':'w500')]);
        tiles.push({num:x.num,el:el,meta:meta,fallback:thumb});
        if(!missingSeason&&x.num===wanted)preferred=el[0];
        bind(el,function(){
          returnTile=el[0];pendingSeason=0;pendingEpisode=0;
          if(card.id&&series)put(key,selected);
          if(x.web){
            self.openEpisode(x,selected,restore,el[0],episodeChain(items,i,selected));
            return;
          }
          x.play(restore,el[0]);
        });
      });
      if(series&&tiles.length)showMeta(selected,tiles);
      progress();
      pendingEpisode=series&&wanted&&!preferred?wanted:0;
      pendingSeason=pendingEpisode?missingSeason||selected:0;
      if(missingSeason)note.text('Сезон '+missingSeason+' не підтверджено в цьому джерелі. Показано сезон '+selected+'.');
      else if(!items.length)note.text('Завантажую серії…');
      else if(pendingEpisode)note.text('Серії '+wanted+' немає. Зміни озвучення або джерело.');
      else if(series&&channel&&channel.truncated)note.text('Список обмежено для захисту пам’яті. Частина серій може бути відсутня.');
      if(page && page.guide && !note.text()){
        note.text('Список UAFlix. Доступ до відео перевіряється після вибору серії.'+(self.issues?self.issues():''));
      }
      returnTile=preferred||grid.find('.selector')[0]||null;
      last=pendingEpisode?actions.find('.sv-source')[0]:preferred||actions.find('.sv-resume')[0]||returnTile||activeTab;
      wanted=0;
      collReady=true;syncCollection();
      if(running)restore();
      if(self.loadSeason)self.loadSeason(selected);
    }
    this.filmOptions=function(r,select){
      self.loadSeason=null;external=null;page=r;chosen=null;selected=1;
      var items=r.filmChoices.map(function(option,i){
        return {num:i+1,label:option.label,play:function(back,token){select(option,back,token);}};
      });
      groups={1:[{title:'UAFlix',voice:'',host:'zetvideo.net',items:items}]};
      draw();
    };
    this.display=function(r,found,quality,manual,multiple){
      if(page&&page!==r)keepEpisode();
      self.loadSeason=null;external=r.score>=75?episodeIndex(card):null;page=r;groups={};chosen=null;
      var maxSeason=series&&!manual?seasonLimit(card):0;
      multiple=multiple||found.length>1;
      function addPlayer(p){
        function collect(list,path,s,voice){
          var bySeason={};
          list.forEach(function(n){
            if(!n.url)return;
            // An explicit containing season is authoritative over a leaf's
            // reused episode label. Flat records use their own explicit tag.
            var sn=series?(s||seasonNo(n.label)||Number(r.season)||1):1;
            if(maxSeason&&sn>maxSeason)return;
            (bySeason[sn]||(bySeason[sn]=[])).push(n);
          });
          Object.keys(bySeason).forEach(function(sn){
            var leaves=bySeason[sn],title=voice.join(' · ')||(multiple?'Плеєр '+(p.index+1):'Основне');
            if(multiple&&voice.length)title+=' · '+domain(p.base)+' · Плеєр '+(p.index+1);
            var group={title:title,voice:voice.join(' · '),host:domain(p.base),items:[],truncated:!!p.nodes.truncated};
            (groups[sn]||(groups[sn]=[])).push(group);
            // The chosen group supplies the canonical season for the player.
            // Never carry episodes from a different season into its playlist.
            var groupPath=series?path.concat('Сезон '+sn):path;
            leaves.forEach(function(n,i){
              var num=series?(episodeNo(n.label)||i+1):i+1;
              var audio=uaAudio(group.voice)||(!series&&norm(n.label)!==norm(card.title)&&norm(n.label)!==norm(card.original_title)&&uaAudio(n.label));
              group.items.push({num:num,label:n.label,still:n.poster,formats:n.formats,ua:audio,
                play:function(back,token){quality(p,n,leaves,groupPath,back,null,token,audio);}});
            });
          });
          // Alternate playlist layout: season -> explicit episode -> voice.
          // Transpose only explicitly labelled episode folders; bare numbers
          // and quality labels are not evidence of an episode folder.
          var nested={};
          list.forEach(function(n){
            if(!n.nodes)return;
            var ep=series?explicitEpisodeNo(n.label):0;
            var sn=series?seasonNo(n.label):0;
            if(ep){
              sn=s||sn||Number(r.season)||1;
              var occurrences={};
              function variants(nodes,labels){
                nodes.forEach(function(v){
                  var label=clean(v.label),ownEp=explicitEpisodeNo(label),ownSeason=seasonNo(label);
                  if((ownEp&&ownEp!==ep)||(ownSeason&&ownSeason!==sn))return;
                  var keys=label&&!ownEp&&!ownSeason&&label!=='Відтворити'?labels.concat(label):labels;
                  if(v.nodes)return variants(v.nodes,keys);
                  if(!v.url)return;
                  var key=JSON.stringify(keys),ordinal=occurrences[key]||0;
                  occurrences[key]=ordinal+1;
                  var id=JSON.stringify([sn,keys,ordinal]);
                  if(!nested[id])nested[id]={season:sn,voice:keys,leaves:[]};
                  var leaf={};
                  Object.keys(v).forEach(function(k){leaf[k]=v[k];});
                  leaf.label='Серія '+ep;
                  nested[id].leaves.push(leaf);
                });
              }
              variants(n.nodes,[]);
              return;
            }
            collect(n.nodes,path.concat(n.label),sn||s,sn?voice:voice.concat(n.label));
          });
          Object.keys(nested).forEach(function(k){
            var item=nested[k];
            item.leaves.sort(function(a,b){return episodeNo(a.label)-episodeNo(b.label);});
            collect(item.leaves,path,item.season,voice.concat(item.voice));
          });
        }
        collect(p.nodes,[],0,[]);
      }
      found.forEach(addPlayer);
      draw();
      if(manual&&channel)self.remember(r);
      // Late replies only add choices. Keep the current tile, focus and open menus.
      return function(p){
        if(!alive||page!==r)return;
        addPlayer(p);
        var choices=groups[selected]||[];
        if(channel && choices.length>1 && !actions.find('.sv-voice').length){
          actions.find('.sv-sound').remove();
          voiceButton(choices).insertAfter(actions.find('.sv-source'));
        }
        if(series){
          self.refreshSeasonTabs();
          // If the viewer selected a metadata-only tab before the reply arrived,
          // populate it without disrupting an open menu or another episode.
          if(!channel&&choices.length&&!grid.children().length&&running&&
            !self.menuStop&&Lampa.Controller.enabled().name==='content')draw();
        }
      };
    };
    this.webIndex=function(r,data,refresh,manual){
      if(page&&page!==r)keepEpisode();
      external=data;groups={};page=r;chosen=null;
      if(manual){channel=null;self.remember(r);}
      var loaded={};
      self.loadSeason=function(sn){
        if(!refresh || refresh.indexOf(sn)<0 || loaded[sn] || page!==r || external!==data)return;
        if(self.seasonStop)self.seasonStop();
        loaded[sn]=true;
        var u=r.href+'sezon-'+sn+'/';
        var job={available:function(){return alive;},loading:function(){}};
        self.seasonStop=function(){
          if(job.busyStop)job.busyStop();
          delete loaded[sn];self.seasonStop=null;
        };
        busy('',function(){},function(request,finish){
          request(u,r.href,function(err,html){
            self.seasonStop=null;
            var fresh=err?null:publicEpisodes(html,r.href)[sn];
            finish(function(){
              if(!alive||page!==r||external!==data)return;
              if(fresh && Object.keys(fresh).length){
                data[sn]=fresh;
                if(selected===sn && running && !self.busyStop && Lampa.Controller.enabled().name==='content'){
                  if(pendingEpisode&&pendingSeason===selected)wanted=pendingEpisode;
                  else if(last&&$(last).hasClass('sv-tile'))wanted=Number($(last).attr('data-episode'))||0;
                  draw();
                }
              }else{
                // A failure is not a loaded season. Retry only on another
                // explicit tab selection; do not schedule a retry loop.
                delete loaded[sn];
                if(selected===sn&&!Object.keys(data[sn]||{}).length)note.text('Список серій недоступний. Вибери сезон ще раз.');
              }
            });
          });
        },job);
      };
      draw();
    };
    this.problem=function(msg,r,alternative,shortcut,summarized){
      root.addClass('sv-problem');
      page=r||null;channel=null;controls(r?r.site.name:'',[]);
      grid.empty();tabs.empty();trayMode('actions');count.empty();
      var klon=r&&r.site.id==='kl',embedded=webPlayerAllowed()&&(klon?isKlonEmbed(alternative):isFilmEmbed(alternative));
      function openEmbedded(){
        if(self.closeFrame||!alive)return;
        if(!series)self.remember(r);
        playerWindow(self,alternative,r.label,restore);
      }
      if(embedded && r && !isSeries(card)){
        // Keep the direct-player failure in diagnostics. The publisher's embedded
        // player is a separate, user-initiated option, never launched in the background.
        var watch=pill(tabs,'',openEmbedded,'sv-inline sv-watch');
        watch.html(glyph('play')).attr('aria-label','Дивитися тут · '+r.site.name);
        $('<span></span>').text('Дивитися тут').appendTo(watch);
        note.text('Вбудований плеєр '+r.site.name+' відкриється у цьому вікні.');
        if(shortcut)pill(tabs,shortcut.title,shortcut.run,'sv-switch');
      }else{
        note.text(msg+(!summarized&&r&&self.issues?self.issues(r):''));
        if(shortcut)pill(tabs,shortcut.title,shortcut.run,'sv-switch');
        if(embedded)pill(tabs,klon?'Плеєр Klon UA':'Спробувати плеєр тут',openEmbedded,'sv-inline');
      }
      if(self.retry)pill(tabs,'Повторити пошук',self.retry);
      if(self.edit)pill(tabs,'Змінити запит',self.edit);
      if(self.choose)pill(tabs,'Усі збіги',self.choose);
      collReady=true;syncCollection();
      last=tabs.find('.sv-switch,.sv-inline')[0]||tabs.find('.selector')[0]||actions.find('.selector')[0];restore();
      if(embedded&&r&&!series)return openEmbedded;
    };
    this.loading=function(text,cancel,watch){
      collReady=false;collection.hide();
      root.removeClass('sv-problem').addClass('sv-loading');grid.empty();tabs.empty();trayMode('hidden');actions.empty();note.text(text+'…');
      var quick=webPlayerAllowed()&&watch&&pill(actions,'Дивитися тут',watch,'sv-inline sv-watch');
      var exit=pill(actions,'Скасувати',cancel);
      last=(quick||exit)[0];restore();
    };
    function nav(dir){
      if(last&&collection[0].contains(last)){
        var row=collRail.children('.selector'),i=row.index(last);
        if(i>=0&&(dir==='left'||dir==='right'))return focus(row[Math.max(0,Math.min(i+(dir==='left'?-1:1),row.length-1))]);
        if(dir==='down'&&i<0&&row.length)return focus(row[0]);
        if(dir==='up'){
          if(i>=0&&collHead.find('.selector').length)return focus(collHead.find('.selector')[0]);
          return focus(returnTile&&grid[0].contains(returnTile)?returnTile:grid.children('.selector')[0]||tabs.find('.selector')[0]||actions.find('.selector')[0]);
        }
        return;
      }
      if(last && grid[0].contains(last)){
        returnTile=last;
        var cells=grid.children(),i=cells.index(last);
        var cols=w.innerWidth/w.innerHeight<=1.2?2:4;
        if(dir==='up' && i<cols)return focus(tabs.find('.sv-on')[0]||actions.find('.selector')[0]);
        if(dir==='down' && (Math.floor(i/cols)+1)*cols<cells.length)return focus(cells[Math.min(i+cols,cells.length-1)]);
        if(dir==='down'&&collectionFirst())return focus(collectionFirst());
        if(dir==='up' && i>=cols)return focus(cells[i-cols]);
        if(dir==='left'||dir==='right'){
          var j=i+(dir==='left'?-1:1);
          if(j>=0&&j<cells.length&&Math.floor(i/cols)===Math.floor(j/cols))focus(cells[j]);
          return;
        }
      }
      if(last && tabs[0].contains(last)){
        var buttons=tabs.children(),k=buttons.index(last);
        if(dir==='down'&&grid.children().length)return focus(returnTile||grid.children()[0]);
        if(dir==='down'&&collectionFirst())return focus(collectionFirst());
        if(dir==='up')return focus(actions.find('.sv-resume')[0]||actions.children()[0]);
        if(dir==='left'||dir==='right')return focus(buttons[Math.max(0,Math.min(k+(dir==='left'?-1:1),buttons.length-1))]);
      }
      if(last && actions[0].contains(last)){
        var controlsList=actions.children('.selector'),a=controlsList.index(last);
        if(dir==='down')return focus(tabs.find('.sv-on')[0]||tabs.children()[0]||grid.children()[0]||collectionFirst()||last);
        if(dir==='left'||dir==='right')return focus(controlsList[Math.max(0,Math.min(a+(dir==='left'?-1:1),controlsList.length-1))]);
      }
      if(w.Navigator && w.Navigator.canmove && w.Navigator.canmove(dir))w.Navigator.move(dir);
      else if(dir==='up')Lampa.Controller.toggle('head');
    }
    this.create=function(){
      hero.find('.sv-title').text(clean(card.title||card.name||card.original_name||card.original_title));
      hero.find('.sv-summary').text(String(card.overview||card.description||'').replace(/<[^>]*>/g,' ').slice(0,460));
      var poster=imagePath(card.poster_path,'w342');
      var fallback=function(){if(poster)picture(hero.find('.sv-poster'),[poster]);};
      hero.find('.sv-poster').hide();
      picture(hero.find('.sv-art'),[backdrop]);
      if(!backdrop)fallback();else hero.find('.sv-art').one('error',fallback);
      infoLine();note.text('Пошук джерел…');
      if(self.activity)self.activity.loader(false);
      w.addEventListener('resize',fit);
      var bus=Lampa.Timeline&&Lampa.Timeline.listener;
      if(bus&&bus.follow&&bus.remove)bus.follow('update',timelineUpdate);
      return root;
    };
    this.render=function(js){return js?root[0]:root;};
    this.start=function(){
      running=true;root.toggleClass('sv-no-motion',noMotion());fit();
      Lampa.Controller.add('content',{link:self,toggle:function(){if(refreshProgress)progress();focus(last);},
        up:function(){nav('up');},down:function(){nav('down');},left:function(){nav('left');},right:function(){nav('right');},
        back:function(){if(self.searchStop)self.searchStop();if(self.busyStop)self.busyStop();Lampa.Activity.backward();}});
      if(!initiated){initiated=true;launch(card,{season:obj.svSeason,episode:obj.svEpisode},self);}
      else{syncCollection();restore();}
    };
    this.pause=this.stop=function(){running=false;refreshProgress=true;if(self.closeFrame)self.closeFrame(true);};
    this.destroy=function(){
      if(!alive)return;
      alive=false;running=false;collToken++;metaTasks={};
      var bus=Lampa.Timeline&&Lampa.Timeline.listener;
      if(bus&&bus.follow&&bus.remove)bus.remove('update',timelineUpdate);
      if(self.stopWatch)self.stopWatch();
      self.clearExtras();if(self.searchStop)self.searchStop();if(self.closeFrame)self.closeFrame(true);if(self.busyStop)self.busyStop();
      w.removeEventListener('resize',fit);root.remove();
      // Release per-screen data even if the host still holds the screen object.
      groups={};info={};external=null;page=null;channel=null;chosen=null;coll=null;
      last=returnTile=null;self.loadSeason=null;
    };
  }
  // Session only. Store parsed catalogue fields, never HTML, player URLs or errors.
  var catalogueCache=[],catalogueHealth=[];
  // A bounded, session-only cooldown for the catalogue transport. Do not
  // generalize a title/player error to the whole provider or to another device.
  function healthKey(s){
    var h=host(s),via=inBrowser()&&(sites.some(function(v){return v.domain===h;})||players.indexOf(h)>=0);
    return JSON.stringify([inBrowser()?(via?gatewayHost():'direct:'):null,s.id,h]);
  }
  function healthSlot(key){
    var now=Date.now();
    catalogueHealth=catalogueHealth.filter(function(slot){return slot.until>now;});
    return catalogueHealth.filter(function(slot){return slot.key===key;})[0]||null;
  }
  function recordCatalogue(key,err){
    // Only explicit access/rate-limit and temporary upstream failure statuses.
    // Never cache a timeout, a cancelled request, parsing errors or no matches.
    var delay={'HTTP 401':300000,'HTTP 403':300000,'HTTP 451':600000,
      'Сайт обмежив доступ':300000,'HTTP 429':120000,
      'HTTP 502':30000,'HTTP 503':30000,'HTTP 504':30000}[err];
    if(err&&!delay)return;
    healthSlot(key);
    catalogueHealth=catalogueHealth.filter(function(slot){return slot.key!==key;});
    if(delay)catalogueHealth.unshift({key:key,err:err,until:Date.now()+delay});
    if(catalogueHealth.length>32)catalogueHealth.length=32;
  }
  function catalogueKey(s,title){
    return JSON.stringify([healthKey(s),title]);
  }
  function cachedRows(key,value,ttl){
    var now=Date.now(),cap=liteMode()?16:40,budget=cap===16?192000:480000,copy=function(r){
      return {site:r.site,ids:r.ids?{imdb:r.ids.imdb,tmdb:r.ids.tmdb}:r.ids,label:r.label,alt:r.alt,explicitOriginal:!!r.explicitOriginal,kind:r.kind,href:r.href,year:r.year,ambiguousYear:!!r.ambiguousYear,season:r.season,range:r.range,total:r.total,height:r.height,classHeight:r.classHeight,audio:r.audio,bad:r.bad,announcement:!!r.announcement};
    };
    // Budget is an estimate in UTF-16 units, not bytes or a JS heap limit.
    function scalarUnits(v){
      return typeof v==='string'?v.length: v==null||typeof v==='number'||typeof v==='boolean'?8:Infinity;
    }
    function rowUnits(r){
      var size=64;
      Object.keys(r).forEach(function(k){
        if(k==='site')return;
        size+=k==='ids'?(r.ids?scalarUnits(r.ids.imdb)+scalarUnits(r.ids.tmdb):8):scalarUnits(r[k]);
      });
      return size;
    }
    var hit=null;
    catalogueCache=catalogueCache.filter(function(slot){
      if(slot.until<=now)return false;
      if(slot.key!==key)return true;
      if(!value)hit=slot;
      return false;
    });
    if(value && value.length){
      var safe=value.filter(function(r){return r.href.length<=320&&!/[?#]/.test(r.href)&&(!r.alt||r.alt.length<256);});
      if(safe.length===value.length){
        var rows=safe.map(copy),units=key.length+64;
        rows.forEach(function(r){units+=rowUnits(r);});
        if(units<=budget)hit={key:key,until:now+(ttl||600000),rows:rows,units:units};
      }
    }
    if(hit&&hit.units<=budget)catalogueCache.unshift(hit);
    else hit=null;
    var retained=0;
    catalogueCache=catalogueCache.filter(function(slot,i){
      if(i>=cap||retained+slot.units>budget)return false;
      retained+=slot.units;return true;
    });
    return !value&&hit?hit.rows.map(copy):null;
  }
  // Session only. No raw URLs, responses, titles or credentials in diagnostics.
  var catalogueStats=Object.create(null),statOrder=[];
  function noteCatalogue(key,err,reason){
    var rec=catalogueStats[key];
    if(!rec){
      if(statOrder.length>=32)delete catalogueStats[statOrder.shift()];
      statOrder.push(key);
      rec=catalogueStats[key]={ok:0,fail:0,streak:0,gateway:0,gatewayStreak:0};
    }
    rec.err=err||'';
    rec.reason=reason||'';
    if(!err){rec.ok++;rec.streak=0;rec.gatewayStreak=0;}
    else if(rec.reason==='origin_blocked'||rec.reason==='origin_5xx'){
      rec.fail++;rec.streak++;rec.gatewayStreak=0;
    }else if(/^gateway_/.test(rec.reason)){
      rec.gateway++;rec.gatewayStreak++;
    }
    return rec;
  }
  function catalogueAddress(s,base,title){
    if(s.id==='ku')return base+'content/';
    if(s.id==='fm')return base+'api/v2/suggestions?search_word='+encodeURIComponent(title);
    return searchPage(s,base,title);
  }
  function catalogue(s,title,request,refresh,cb,ttl){
    var base='https://'+host(s)+'/',latest=s.id==='ku';
    var key=catalogueKey(s,latest?'':title)+(ttl===120000&&!latest?'#recent':'');
    var health=healthKey(s),paused=healthSlot(health);
    if(paused)return cb(paused.err,[],false);
    var cached=refresh?null:cachedRows(key);
    if(cached)return cb('',cached,true);
    request(catalogueAddress(s,base,title),base,function(err,body,reason){
      recordCatalogue(health,err);
      var items=[];
      if(!err)try{items=s.id==='fm'?filmixResults(s,base,body):parseResults(s,base,body);}catch(e){err='Формат змінено';}
      noteCatalogue(health,err,reason);
      cachedRows(key,err?[]:items,latest?120000:ttl);
      cb(err,items,false);
    });
  }
  function launch(card,context,view) {
    var name=clean(card.title||card.name||card.original_title||card.original_name),original=clean(card.original_title||card.original_name);
    var q=name, results=[],status=[],successful=0,prev=(Lampa.Controller.enabled()||{}).name||'full_start',last='';
    var target=context||{},cardMeta=titleMeta(card);
    function episodeDirectory(){
      return results.filter(function(row){
        return row.guide && isOn('uf',true) && host(row.site)===row.site.domain;
      })[0];
    }
    function episodeReplacement(sn,num,reason){
      progressState.uf='Сезон '+sn+' · Серія '+num+' · '+reason;
      order();
      var next=results.filter(function(r){
        if(!r.eligible||r.failed||r.site.id==='fm'||r.site.id==='uf')return false;
        var numbers=seasonNumbers(r);
        return (!r.total||r.total>=sn)&&(!Object.keys(numbers).length||numbers[sn]);
      })[0];
      if(!next)return;
      return entry('Перевірити · '+next.site.name,'Сезон '+sn+' · Серія '+num,function(){
        if(!view.available())return;
        view.selectEpisode(sn,num);loadItem(next);
      });
    }
    function guideAction(){
      var row=episodeDirectory();
      if(row)return entry('Серії · UAFlix','Перейти до списку серій',function(){loadItem(row);});
    }
    // Report only this search's failures. Do not store request URLs or visitor details.
    function issues(except){
      var list=[];
      results.forEach(function(row){
        if(!row.issue||!isOn(row.site.id,row.site.initial)||row===except)return;
        var text=row.site.name+' · '+row.issue;
        if(list.indexOf(text)<0 && list.length<3)list.push(text);
      });
      return list.length?'  '+list.join('   /   '):'';
    }
    if(view)view.issues=issues;
    function leave(){if(view)view.restore();else Lampa.Controller.toggle(prev);}
    function backToCard(){if(view&&view.searchStop)view.searchStop();if(view)Lampa.Activity.backward();else leave();}
    function taskStart(label,back,fn,quick){return busy(label,back,fn,view,null,quick);}
    var fm=sites.filter(function(s){return s.id==='fm';})[0];
    function queryText(value){
      var text=clean(value);
      if(/(?:[a-z]+:\/\/|(?:^|\s)(?:www\.|\/\/)|(?:^|\s)[a-z0-9.-]+\.[a-z]{2,24}\/)/i.test(text)){
        notify('Введи назву фільму або серіалу');return '';
      }
      return text;
    }
    function filmixTitle(){return q===name&&original?original:q;}
    function filmixMatch(){
      return results.filter(function(r){return r.site.id==='fm'&&automatic(r);})[0];
    }
    function filmixCatalogueIssue(){
      var state=progressState&&progressState.fm;
      return isOn('fm',true)&&/^HTTP (?:401|403|451)$/.test(state||'')?state:'';
    }
    function filmixSiteAction(r){
      return entry('Відкрити Filmix','Картка на сайті · відео в Lampa не підтверджено',function(){
        if(!isOn('fm',true)||!allowed(r.href,'https://'+host(fm)+'/'))return show();
        leave();openPage(r.href);
      });
    }
    function filmixCard(r){
      if(!isOn('fm',true)||!allowed(r.href,'https://'+host(fm)+'/'))return show();
      last=r.href;
      var action=filmixSiteAction(r);
      if(view)return view.problem('Картка Filmix знайдена. Відео для штатного плеєра Lampa не підтверджено.',r,'',action,true);
      menu(r.label,[action,entry('До джерел',name,show)],show);
    }
    function filmixLookup(custom){
      var d=host(fm),base='https://'+d+'/',title=typeof custom==='string'?custom:filmixTitle();
      if(!d||!title)return show();
      busy('Filmix · '+title,show,function(request,finish){
        catalogue(fm,title,request,true,function(err,items){
          finish(function(){
            progressState.fm=err||('Збігів: '+items.length);
            items=items.filter(function(r){return (r.score=rank(r,title,card,cardMeta))>0||idMatch(r,card)>0;});
            items.sort(function(a,b){return b.score-a.score;});
            var rows=items.map(function(r){
              return entry(r.label,[r.alt,r.year,'Filmix'].filter(Boolean).join(' · '),function(){loadItem(r);});
            });
            rows.push(entry('Пошук на сайті Filmix',title+' · у браузері',function(){leave();openPage(searchPage(fm,base,title));}));
            if(Lampa.Input&&Lampa.Input.edit)rows.push(entry('Змінити запит',title,function(){
              Lampa.Input.edit({title:'Пошук у Filmix',value:title,free:true,nosave:true,confirmOnly:true,onCancel:show},function(v){
                var title=queryText(v);
                if(!title)return show();
                filmixLookup(title);
              });
            }));
            rows.push(entry('До джерел','Світло UA β',show));
            menu('Filmix · '+(err||(items.length?title:'Немає збігів')),rows,show);
          });
        });
      });
    }
    // KinoUkr publishes a short list with no release years. Pick explicitly and
    // read the year from the detail page before opening a player.
    var ku=sites.filter(function(s){return s.id==='ku';})[0];
    function recent(force){
      if(!isOn('ku',true)||host(ku)!==ku.domain)return show();
      var base='https://'+ku.domain+'/';
      busy('KinoUkr · Новинки',show,function(request,finish){
        catalogue(ku,'',request,force===true,function(err,items,cached){
          var list=[];
          if(!err)try{
            list=items.filter(function(r){return cardLink(r.href,ku);});
            list.forEach(function(r){r.score=rank(r,q,card,cardMeta);});
            list.sort(function(a,b){return b.score-a.score;});
          }catch(ignore){err='Формат каталогу змінився';}
          finish(function(){
            progressState.ku=err||('Новинок · '+list.length);
            var rows=list.filter(function(r){return r.score>0;}).map(function(r){
              return entry(r.label,r.score>=75?'Назва збігається · перевірити рік':'Перевірити картку',function(){inspectCard(r.href,ku);});
            });
            if(!list.length)rows.push(entry('Повторити запит',err||'Немає карток',function(){recent(true);}));
            else if(!rows.length)rows.push(entry('Немає збігів серед новинок',name+' · перевірено карток '+list.length,show));
            if(list.length)rows.push(entry('Оновити новинки',cached?'Збережений список · до 2 хв':'Завантажити знову',function(){recent(true);}));
            rows.push(entry('До джерел',name,show));
            menu('KinoUkr · '+(err||'Новинки'),rows,show);
          });
        });
      });
    }
    // Only links returned by the KinoUkr catalogue can reach the recent list.
    function cardLink(href,site){
      return site===ku&&isOn('ku',true)&&host(ku)===ku.domain&&
        /^https:\/\/kinoukr\.tv\/\d{1,12}-[a-z0-9_-]{1,180}\.html$/i.test(href);
    }
    function describe(body){
      var root=doc(body),head=txt(root,'h1 [itemprop="name"]')||txt(root,'h1'),title=txt(root,'title');
      var yr=pageYear(txt(root,'[itemprop="datePublished"],.sd-line a[href*="/year/"]'),title,head,'');
      var kind=/^серіал/i.test(title)?'series':/^фільм/i.test(title)?'movie':'';
      return {label:head||title,year:yr,kind:kind};
    }
    // Bounded local lookup: one recent list, at most one matching detail per search.
    function lookupRecent(request,refresh,done){
      catalogue(ku,'',request,refresh,function(err,list,cached){
        if(err)return done(ku,err,[]);
        var choices=list.filter(function(r){return cardLink(r.href,ku)&&trusted(r,card,cardMeta);});
        if(choices.length!==1)return done(ku,'',[],cached);
        var r=choices[0];
        request(r.href,'https://'+ku.domain+'/',function(problem,body){
          if(problem)return done(ku,problem,[],false,'Картка');
          var detail;
          try{detail=describe(body);}catch(e){return done(ku,'Не вдалося прочитати картку',[]);}
          if(!detail.label||!detail.year||detail.year!==cardYear||detail.kind==='series')return done(ku,'',[],cached);
          var item={label:detail.label,year:detail.year,site:ku,href:r.href,kind:detail.kind,alt:''};
          if(!trusted(item,card,cardMeta))return done(ku,'',[],cached);
          // Pass the already checked page to this search only. Never place it in the cache.
          recentPage={href:r.href,body:body};
          done(ku,'',[item],cached);
        });
      });
    }
    function inspectCard(u,site){
      if(!cardLink(u,site))return show();
      busy('Картка · '+site.name,show,function(request,finish){
        request(u,'https://'+site.domain+'/',function(err,body){
          var heading='',yr='';
          if(!err)try{
            var detail=describe(body);
            heading=detail.label;yr=detail.year;
            if(!heading)err='Не вдалося визначити назву';
          }catch(e){err='Невідомий формат картки';}
          finish(function(){
            if(err){
              progressState[site.id]='Картка · '+err;
              return menu(site.name+' · '+err,[entry('Інші джерела',name,show),entry('Повторити запит',site.name,function(){inspectCard(u,site);})],show);
            }
            var row={label:heading,href:u,site:site,kind:detail.kind,year:yr,alt:'',score:0};
            row.score=rank(row,q,card,cardMeta);
            var match=automatic(row);
            var info=[site.name,yr||'Рік невідомий',match?'Збіг':'Перевір назву та рік'].join(' · ');
            var items=[entry('До джерел',name,show)];
            // Explicit confirmation keeps an unrelated new release out of the current card.
            if(match || (!yr && row.score>=75)){
              items.unshift(entry('Відкрити плеєри',info,function(){loadItem(row,false,body);}));
            }else items=[entry('Повернутися до джерел',info,show)];
            menu(row.label,items,show);
          });
        });
      });
    }
    function linkedRow(){
      if(!episodeIndex(card)||!isOn('uf',true)||host(sites[5])!=='uafix.net')return null;
      return {site:sites[5],href:'https://uafix.net/serials/bandi-londona/',year:'2020',label:name,range:'1–3',score:100,indexed:true};
    }
    var recentPage=null,confirmedPage=null,failedPlayers={},savedEmbed=null,enabledCount=0,waiting=null,remaining=0,history={},progressState={},progressStage={},queryHistory={},attempted={},triesAuto=0;
    function priorFailure(link){
      var key=moviePlayerKey(link);
      return failedPlayers[link]||(key&&failedPlayers['movie:'+key]);
    }
    function rememberFailure(link,site,err,cause){
      var code=find(/(HTTP \d{3})/,err);
      var reason=code||clean(err).slice(0,56)||'Немає даних для плеєра Lampa';
      var failure={site:site.name,reason:reason,cause:cause};
      failedPlayers[link]=failure;
      var key=moviePlayerKey(link);
      if(key&&code==='HTTP 403')failedPlayers['movie:'+key]=failure;
    }
    var cardYear=year(card.release_date||card.first_air_date||card.year);
    function automatic(r){
      if(r.pageMismatch||r.otherYear||r.manualOnly||r.score<75||!isOn(r.site.id,r.site.initial))return false;
      // Without an explicit ID, use the film year to distinguish remakes.
      if(!isSeries(card) && cardYear && r.year!==cardYear && idMatch(r,card)!==1)return false;
      if(isSeries(card)&&target.season){
        var known=seasonNumbers(r);
        if(Object.keys(known).length&&!known[+target.season])return false;
        if(r.total&&+target.season>r.total)return false;
      }
      return true;
    }
    // Report the actual rejection reason for each row rather than guessing
    // from the first result. A missing year alone does not reject a series.
    function rejection(r){
      var issue=conflict(r,card);
      if(issue==='Інший рік')return 'Інший рік ('+r.year+' ≠ '+cardYear+')';
      if(issue)return issue;
      if(r.otherYear)return 'Інший рік ('+r.otherYear+' ≠ '+cardYear+')';
      if(r.pageMismatch)return 'Дані картки суперечать збігу';
      if(r.manualVariant)return 'Кілька збігів · вибери картку';
      if(r.manualOnly&&r.year)return 'Є точніший збіг за ID';
      if(r.ambiguousYear&&idMatch(r,card)!==1)return 'Рік невідомий · цифри в назві або метаданих';
      if(r.score<75)return 'Інша назва / немає підтвердженого збігу';
      if(!isSeries(card)&&cardYear&&r.year!==cardYear&&idMatch(r,card)!==1)
        return r.year?'Інший рік ('+r.year+' ≠ '+cardYear+')':'Рік невідомий';
      if(isSeries(card)&&target.season){
        var known=seasonNumbers(r);
        if((Object.keys(known).length&&!known[+target.season])||(r.total&&+target.season>r.total))
          return 'Немає сезону '+target.season;
      }
      return 'Збіг не підтверджено';
    }
    function catalogueSummary(items,accepted){
      var counts={},reasons=[];
      items.forEach(function(r){
        if(automatic(r))return;
        var reason=rejection(r);
        if(!counts[reason]){counts[reason]=0;reasons.push(reason);}
        counts[reason]++;
      });
      reasons.sort(function(a,b){return counts[b]-counts[a];});
      var shown=reasons.slice(0,3).map(function(reason){return reason+' ×'+counts[reason];});
      if(reasons.length>3)shown.push('Інші причини ×'+reasons.slice(3).reduce(function(n,r){return n+counts[r];},0));
      return 'Точних збігів '+accepted+' з '+items.length+(shown.length?' · '+shown.join(' / '):'');
    }
    function relevant(r){return isOn(r.site.id,r.site.initial)&&(r.score>0||idMatch(r,card)>0||r.indexed||r.guide);}
    function seriesCandidate(r){
      // rank() already caps conflicting rows below 75. Avoid parsing the
      // title set again for every tab and every background response.
      return r.score>=75&&!r.announcement&&isOn(r.site.id,r.site.initial);
    }
    function seriesKey(r){
      // A weakly named row cannot increase a stronger neighbour's coverage.
      var key=r.site.id;
      if(idMatch(r,card)===1)return key+'|id';
      if(r.explicitOriginal)return key+'|original|'+matchTitle(r.alt,true);
      return key+'|title|'+matchTitle(r.label,true)+'|'+(r.year||'');
    }
    function order(){
      var prior=choicesForTitle(card),preferred=get('last',''),tv=isSeries(card),coverage={};
      // Merge separate season cards for the same matching series and provider.
      // The user's requested season filters the row, not the provider's total.
      if(tv)results.forEach(function(r){
        if(!seriesCandidate(r))return;
        var group=seriesKey(r);
        var info=coverage[group]||(coverage[group]={numbers:{},total:0});
        Object.keys(seasonNumbers(r)).forEach(function(n){info.numbers[n]=true;});
        info.total=Math.max(info.total,r.total||0);
      });
      results.forEach(function(r){
        var info=tv&&coverage[seriesKey(r)];
        r.seasonCount=info&&r.score>=75?Math.max(info.total,Object.keys(info.numbers).length):0;
        if(tv){
          // Rank identity before coverage, then the row's own seasons.
          // A single-season row must not inherit all seasons of its siblings.
          r.identity=idMatch(r,card)===1?2:
            (cardYear&&r.year===cardYear||card.original_name&&r.alt&&matchTitle(r.alt,true)===matchTitle(card.original_name,true)?1:0);
          var own=seasonNumbers(r);
          r.ownCount=Math.max(r.total||0,Object.keys(own).length);
          r.preferredSeason=!!(target.season?+r.season===+target.season:own[1]);
        }
        r.eligible=automatic(r);
        var key=r.site.id,facts=r.nativeInfo||r;
        r.failed=!!(r.issue||history[key]||r.announcement);
        r.priority=r.score+(prior.site===key?15:preferred===key?9:0)+(inBrowser()&&(key==='us'||key==='en')?5:0);
        r.media={audio:!!(facts.audio||r.audio),height:facts.height||r.height||0,classHeight:facts.height?(facts.classHeight||facts.height):(r.classHeight||r.height||0),bad:!!(facts.bad||r.bad)};
      });
      results.sort(function(a,b){
        var pre=Number(b.eligible)-Number(a.eligible);
        if(pre)return pre;
        if(!a.eligible)return Number(!!b.manualVariant)-Number(!!a.manualVariant)||b.score-a.score||a.site.order-b.site.order;
        var usable=Number(!!a.announcement)-Number(!!b.announcement)||Number(a.failed)-Number(b.failed)||Number(a.site.id==='fm')-Number(b.site.id==='fm')||Number(!!a.guide)-Number(!!b.guide);
        if(usable)return usable;
        var rank=tv?b.identity-a.identity||b.seasonCount-a.seasonCount||
          Number(b.preferredSeason)-Number(a.preferredSeason)||b.ownCount-a.ownCount:
          Number(!!b.nativeInfo)-Number(!!a.nativeInfo)||
          (!a.nativeInfo&&Number(!!b.verified)-Number(!!a.verified))||betterMedia(a.media,b.media);
        return rank||b.priority-a.priority||a.site.order-b.site.order||Number(a.season||0)-Number(b.season||0);
      });
    }
    function nextMatch(){
      return results.filter(function(r){return r.site.id!=='fm'&&!r.guide&&!r.issue&&!r.announcement&&automatic(r)&&!attempted[r.site.id];})[0];
    }
    // A known embed can be opened by OK while other players are pending.
    // Later replies may populate the source list but must not replace that choice.
    function quickWatch(){
      if(!webPlayerAllowed()||!view||!savedEmbed||isSeries(card))return;
      var pick=savedEmbed;
      return function(){
        if(!view.available()||savedEmbed!==pick)return;
        waiting=null;
        if(view.busyStop)view.busyStop();
        var open=pick();
        if(open)open();
      };
    }
    function advance(onEmpty){
      if(!view||!view.available())return;
      order();
      var next=nextMatch();
      if(next){
        // The attempted set bounds the pass. A blocked player cannot prevent
        // another provider (including a slower catalogue) from being checked.
        attempted[next.site.id]=true;
        last=next.href;
        loadItem(next,true);
        return;
      }
      if(remaining){
        waiting=function(){advance(onEmpty);};
        view.loading('Перевіряю інші джерела',backToCard,quickWatch());
        return;
      }
      // The local directory remains available when no direct candidate works.
      var guide=episodeDirectory();
      if(guide)return loadItem(guide,true);
      onEmpty();
    }
    function initial(){
      if(!view)return show();
      advance(function(){
        var fmRow=filmixMatch();
        if(fmRow)return filmixCard(fmRow);
        var announced=results.filter(function(r){return r.announcement&&automatic(r);})[0];
        if(announced)return view.problem('Знайдено точний збіг · лише анонс. Наявність відео не підтверджено.',announced,'',null,true);
        var any=results.some(relevant),issue=filmixCatalogueIssue();
        var message=results.length?'Немає точного збігу. '+(any?'Перевір схожі назви в меню «Усі збіги».':'Сторонні результати приховано.'):successful?'Немає збігів. Спробуй іншу назву.':status.length?'Каталоги недоступні. Перевір джерела.':'Увімкни джерела в налаштуваннях.';
        if(results.some(function(r){return r.manualVariant;}))message='Кілька збігів UASerials. Вибери картку в меню «Усі збіги».';
        if(issue)message+=' Filmix · каталог недоступний ('+issue+').';
        view.problem(message,null,'',null,true);
      });
    }
    function edit(){
      if(!Lampa.Input || !Lampa.Input.edit){notify('Немає клавіатури Lampa');return show();}
      Lampa.Input.edit({title:'Пошук у Світло UA β',value:q,free:true,nosave:true,confirmOnly:true,onCancel:show},function(v){
        var title=queryText(v);
        if(!title)return show();
        q=title;search();
      });
    }
    // Old beta releases did not mark the origin of a disabled flag. Keep it until
    // the user chooses to enable it. Never enable a custom host in a group action.
    function sourceDefaults(){
      var missing=sites.filter(function(s){
        return s.initial && !isOn(s.id,s.initial) && host(s)===s.domain;
      });
      if(!missing.length)return null;
      return entry('Увімкнути типові джерела β',missing.map(function(s){return s.name;}).join(', '),function(){
        missing.forEach(function(s){
          if(host(s)===s.domain && !isOn(s.id,s.initial))put(s.id,true);
        });
        search();
      });
    }
    var sourcesChanged=false,searchInterrupted=false;
    function checkCatalogues(){
      // Never run a second pool alongside the main search.
      if(remaining||view&&(view.searchStop||view.busyStop)){
        notify('Зачекай завершення пошуку');return sources();
      }
      var list=sites.filter(function(s){return isOn(s.id,s.initial)&&host(s);});
      if(!list.length){notify('Немає ввімкнених каталогів');return sources();}
      busy('Перевірка каталогів',sources,function(request,finish,cleanup){
        var next=0,active=0,ended=false,rows=[],pumping=false;
        cleanup(function(){ended=true;});
        function result(s,detail){
          var rec=catalogueStats[healthKey(s)];
          if(rec){
            if(rec.reason)detail+=' · '+rec.reason;
            if(rec.reason==='gateway_403')detail+=' · Через шлюз, причина невідома';
            detail+=' · Успіхів '+rec.ok+' · Відмов '+rec.fail+' · Поспіль '+rec.streak;
            if(rec.gateway)detail+=' · Шлюз '+rec.gateway+' · Поспіль '+rec.gatewayStreak;
          }
          rows[s.order]=entry(s.name,detail,sources);
        }
        function run(s){
          var key=healthKey(s),paused=healthSlot(key),base='https://'+host(s)+'/';
          if(paused){
            result(s,paused.err+' · Пауза '+Math.max(1,Math.ceil((paused.until-Date.now())/1000))+' с');
            return;
          }
          var start=Date.now();
          active++;
          request(catalogueAddress(s,base,q||name),base,function(err,body,reason){
            if(ended)return;
            var count=0;
            recordCatalogue(key,err);
            if(!err)try{
              count=(s.id==='fm'?filmixResults(s,base,body):parseResults(s,base,body)).length;
            }catch(e){err='Формат змінено';}
            noteCatalogue(key,err,reason);
            result(s,(err||'HTTP 200 · Карток '+count)+' · '+Math.max(0,Date.now()-start)+' мс');
            active--;pump();
          },8000);
        }
        function pump(){
          if(ended||pumping)return;
          pumping=true;
          while(!ended&&active<2&&next<list.length)run(list[next++]);
          pumping=false;
          if(!ended&&!active&&next===list.length)finish(function(){
            menu('Каталоги · цей сеанс',rows.filter(Boolean),sources);
          });
        }
        pump();
      },null,view);
    }
    function sources() {
      order();
      var count=0,sorted=[];
      results.filter(automatic).forEach(function(r){if(sorted.indexOf(r.site)<0)sorted.push(r.site);});
      sites.forEach(function(s){if(sorted.indexOf(s)<0)sorted.push(s);});
      var rows=sorted.map(function(s) {
        var enabled=isOn(s.id,s.initial),address=host(s);
        if(enabled)count++;
        var status=!enabled?'Вимкнено':progressState[s.id]||
          (s.id==='ku'?'Новинки за запитом':s.id==='fm'?'Каталог · без запиту':'Без запиту');
        var code=find(/HTTP (\d{3})/,status);
        var hint=code==='403'?'Доступ відхилено':code==='401'?'Потрібен дозволений доступ':
          code==='429'?'Ліміт запитів':code==='404'?'Ресурс відсутній':/^5\d\d$/.test(code)?'Помилка сервера':'';
        // Keep the original code and stage visible; a 403 alone does not
        // establish the cause (authorization, policy, or server filtering).
        if(hint)status+=' · '+hint;
        var stat=enabled&&catalogueStats[healthKey(s)];
        if(stat&&stat.err===progressState[s.id]&&stat.reason==='gateway_403')status+=' · Через шлюз, причина невідома';
        if(stat&&stat.err===progressState[s.id]&&stat.reason)status+=' · '+stat.reason;
        var paused=enabled&&healthSlot(healthKey(s));
        if(paused)status+=' · Пауза '+Math.max(1,Math.ceil((paused.until-Date.now())/1000))+' с';
        if(code&&!/картка|плеєр|Lampa|Android|HLS|відео|Серія/i.test(status))status=(progressStage[s.id]||'Каталог')+' · '+status;
        var tried=queryHistory[s.id]||[];
        if(tried.length){
          status+=' · Назви ('+tried.length+'): '+tried.map(function(item){
            return item.title.slice(0,65)+(item.error?' ['+item.error+']':'');
          }).join(' / ');
        }
        return entry((enabled?'✓  ':'○  ')+s.name,(address||'Перевір адресу в налаштуваннях')+' · '+status,function(){
          put(s.id,!enabled);sourcesChanged=true;sources();
        });
      });
      var defaults=sourceDefaults();
      if(defaults)rows.unshift(defaults);
      rows.unshift(entry('Перевірити каталоги','Лише ввімкнені · по 2 запити · без запуску відео',checkCatalogues));
      rows.unshift(entry('Шукати знову','Застосувати вибір джерел',search));
      menu('Джерела β · '+version+' · '+(inBrowser()?'Веб':'Android')+' · Увімкнено '+count+' із '+sites.length,rows,function(){
        if(sourcesChanged){sourcesChanged=false;return search();}
        if(view)return view.restore();
        show();
      });
    }
    function show() {
      order();
      var rows=[],matches=results.filter(relevant).slice(0,80), top=matches.filter(automatic);
      // Show one source per provider, keeping separate cards for its seasons
      // or editions inside the source. Never lose an alternative movie card.
      var listed={};
      top=top.filter(function(item){
        var group=listed[item.site.id]||(listed[item.site.id]=[]);
        group.push(item);return group.length===1;
      });
      var other=matches.filter(function(x){return !automatic(x);});
      function row(r){
        var details=[r.site.name,r.year,r.season?'Сезон '+r.season:r.range?'Сезони '+r.range:''].filter(Boolean);
        if(r.seasonCount&&(!r.season||r.seasonCount>1))details.push(seasonCountLabel(r.seasonCount));
        if(!isSeries(card)&&r.eligible&&!r.failed&&r.site.id!=='fm'){
          if(r===top[0])details.push('Рекомендовано');
          if(r.nativeInfo)details.push('Дані плеєра Lampa');
          if(r.media.audio)details.push('UA');
          if(r.media.height)details.push(qualityLabel(r.media.classHeight||r.media.height));
        }
        if(r.yearHint)details.push(r.yearHint+' (не підтверджено)');
        if(r.site.id==='us'&&r.alt&&norm(r.alt)!==norm(r.label))details.push(r.alt.slice(0,48));
        if(r.announcement)details.push('Анонс · відео не підтверджено');
        if(r.guide)details.push('Список серій');
        if(r.filmChoices)details.push('Варіанти фільму · '+r.filmChoices.length);
        if(r.site.id==='fm')details.push('Картка · відео не підтверджено');
        if(r.issue)details.push(r.issue);
        if(history[r.site.id]&&!r.issue)details.push('Картку знайдено · відео недоступне');
        if(!automatic(r))details.push(rejection(r));
        else if(cardYear&&!r.year&&idMatch(r,card)!==1)details.push('Рік не зазначено в каталозі');
        var o=entry((r.manualVariant?'Варіант '+r.manualVariant+' · ':'')+r.label,details.join('  ·  '),function(){last=r.href;loadItem(r);});
        if(last===r.href)o.selected=true;
        return o;
      }
      rows=top.map(function(r){
        var group=listed[r.site.id];
        if(group.length===1)return row(r);
        var series=isSeries(card);
        var summary=series&&r.seasonCount?seasonCountLabel(r.seasonCount):'Варіантів · '+group.length;
        if(r.failed)summary+=' · '+(r.issue||'відео недоступне');
        var source=entry(name,r.site.name+' · '+summary,function(){
          menu(r.site.name+' · '+name,group.map(function(item,i){
            var option=row(item);
            if(item.season)option.title='Сезон '+item.season;
            else if(!series)option.title='Варіант '+(i+1)+' · '+item.label;
            return option;
          }),show);
        });
        if(group.some(function(item){return item.href===last;}))source.selected=true;
        return source;
      });
      if(!top.length)rows=other.splice(0,6).map(row);
      if(remaining)rows.push(entry('Оновити список','Триває пошук · '+remaining,show));
      else if(searchInterrupted)rows.push(entry('Продовжити пошук','Фонові запити зупинено перед відтворенням',function(){search(false);}));
      if(!remaining && !matches.length && status.length && !successful){
        rows.push(entry('Повторити запит',inBrowser()?'Не вдалося прочитати каталоги через сервер':'Перевір з’єднання телевізора',search));
      }
      var sourceSummary=enabledCount?'Відповіли '+successful+' з '+enabledCount:'Увімкни хоча б одне джерело';
      if(!top.some(function(r){return r.site.id==='uf';}))
        sourceSummary+=' · UAFlix: '+(!isOn('uf',true)?'Вимкнено':progressState.uf||'Без запиту');
      rows.push(entry('Джерела й діагностика',sourceSummary,sources));
      if(isOn(fm.id,true)&&host(fm))rows.push(entry('Filmix · пошук',filmixCatalogueIssue()?'Каталог недоступний · '+filmixCatalogueIssue():filmixTitle()+' · за запитом',filmixLookup));
      if(isOn('ku',true)&&host(ku)===ku.domain)rows.push(entry('KinoUkr · новинки','Перевірити назву в останніх надходженнях',recent));
      var aliases=cardMeta.labels.filter(function(t){return norm(t)!==norm(name)&&norm(t)!==norm(original);});
      var hints=catalogueAliases(results.filter(function(r){return isOn(r.site.id,r.site.initial);}),card,cardMeta);
      var tmdbTitles=!!translationKey(card)&&!!collectionApi();
      function alternativesMenu(){
        if(view&&!view.available())return;
        var titles=hints.map(function(h){return entry(h.title,'Варіант назви · '+h.source+' · перевірити збіги',function(){q=h.title;search();});});
        titles=titles.concat(aliases.map(function(t){return entry(t,'Шукати за цією назвою',function(){q=t;search();});}));
        if(tmdbTitles)titles.push(entry('Назви з TMDB','Українська та англійська · завантажити',function(){
          busy('Назви TMDB',alternativesMenu,function(request,finish,cleanup){
            loadTranslations(card,function(list,error){
              finish(function(){
                if(view&&!view.available())return;
                if(error){notify(error);alternativesMenu();return;}
                menu('Назви TMDB',list.map(function(t){
                  return entry(t,'Шукати за цією назвою',function(){q=t;search();});
                }),alternativesMenu);
              });
            },cleanup);
          },null,view);
        }));
        menu('Назви фільму або серіалу',titles,show);
      }
      if(aliases.length||hints.length||tmdbTitles)rows.push(entry('Альтернативні назви',tmdbTitles?'Назви з картки та TMDB':hints.length?'Назви з картки Lampa та каталогів':'Інші назви з картки Lampa',alternativesMenu));
      if(original && norm(q)!==norm(original))rows.push(entry('Шукати за оригіналом',original,function(){q=original;search();}));
      if(q!==name)rows.push(entry('Шукати за назвою картки',name,function(){q=name;search();}));
      rows.push(entry('Змінити запит',q,edit));
      if(other.length)rows.push(entry('Інші збіги ('+other.length+')','Переглянути всі варіанти',function(){menu(q,other.map(row),show);}));
      if(inBrowser() && status.length)rows.push(entry('Відкрити пошук на сайті','В окремій вкладці',function(){
        menu('Пошук · '+q,sites.filter(function(s){return s.id!=='ku'&&isOn(s.id,s.initial)&&host(s);}).map(function(s){
          return entry(s.name,host(s),function(){openPage(searchPage(s,'https://'+host(s)+'/',s.id==='fm'?filmixTitle():q));show();});
        }),show);
      }));
      if(successful)rows.push(entry('Оновити результати','Повторити запит',search));
      if(view && !matches.length)rows.push(entry('До картки',name,backToCard));
      menu((matches.length?'Світло UA β '+version:successful?'Немає збігів':status.length?'Каталоги недоступні':'Вибрати джерело')+' · '+q,rows,view?view.restore:leave);
    }
    // The search can outlive the first result. Keep its requests independent of the
    // foreground player, and never change focus or reopen a view after cancellation.
    function search(refresh){
      cardMeta=titleMeta(card);
      sourcesChanged=false;searchInterrupted=false;
      recentPage=null;confirmedPage=null;failedPlayers={};
      if(view){
        view.clearExtras();
        if(view.busyStop)view.busyStop();
        if(view.searchStop)view.searchStop();
      }
      results=[];status=[];successful=0;last='';attempted={};triesAuto=0;
      history={};progressState={};progressStage={};queryHistory={};waiting=null;savedEmbed=null;remaining=0;
      var enabled=sites.filter(function(s){return s.id!=='ku'&&isOn(s.id,s.initial);});
      if(isOn('ku_auto',recentFilm(card))&&isOn('ku',true)&&host(ku)===ku.domain&&cardYear&&!isSeries(card)&&(q===name||q===original))enabled.push(ku);
      enabledCount=enabled.length;
      if(!enabled.length)return show();
      if(!q)return edit();
      var indexedFilm=filmPage(sites[5],card,q);
      if(indexedFilm)enabled=[sites[5]].concat(enabled.filter(function(s){return s.id!=='uf';}));
      var priorSite=indexedFilm?'uf':choicesForTitle(card).site;
      // Start the known choice earlier; other enabled catalogues keep their order.
      // UI ranking is unchanged and never depends on the queue order.
      if(priorSite&&!indexedFilm)enabled.sort(function(a,b){
        return Number(b.id===priorSite)-Number(a.id===priorSite)||a.order-b.order;
      });
      var closed=false,opened=false,grace=null,seen={},responded={};
      var background=view?{loading:function(){},available:function(){return !closed && view.available();}}:null;
      function discard(reason){
        if(closed)return;
        if(reason==='playback'&&remaining){
          searchInterrupted=true;
          enabled.forEach(function(s){
            if(/^(?:У черзі|Пошук…|Альтернативна назва)/.test(progressState[s.id]||''))progressState[s.id]='Зупинено перед відтворенням';
          });
        }
        closed=true;clearTimeout(grace);waiting=null;remaining=0;
        if(view && view.searchStop===discard)view.searchStop=null;
        if(background && background.busyStop)background.busyStop();
      }
      if(view){
        view.searchStop=discard;
        view.loading('Пошук · '+q,backToCard);
      }
      function begin(){
        if(closed||opened)return;
        opened=true;clearTimeout(grace);
        initial();
      }
      function notifyReady(){
        if(!waiting || (remaining && !nextMatch()))return;
        var resume=waiting;waiting=null;resume();
      }
      function include(r){
        if(seen[r.href])return;
        seen[r.href]=true;
        r.score=rank(r,q,card,cardMeta);
        results.push(r);
      }
      busy('Пошук · '+q,backToCard,function(request,finish){
        var queue=[],inFlight=0,pumping=false,finishedSites={},limits=liteMode()?2:3;
        function pump(){
          if(closed||pumping)return;
          pumping=true;
          try{
            while(!closed&&inFlight<limits&&queue.length){
              var job=queue.shift();
              inFlight++;
              job();
            }
          }finally{pumping=false;}
        }
        function complete(s,err,items,cached,stage){
          if(closed||finishedSites[s.id])return;
          finishedSites[s.id]=true;
          inFlight--;
          items.forEach(include);
          // Resolve ties only within this film catalogue, after all aliases.
          // A unique matching ID outranks a title/year match. With equal proof
          // leave the choice to the viewer, regardless of catalogue order.
          if(s.id==='us'&&cardYear&&!isSeries(card)){
            var films=items.filter(function(row){
              if(row.otherYear||row.announcement||conflict(row,card))return false;
              if(!row.year&&named(row,card,cardMeta))row.yearHint=filmHint(row);
              return automatic(row)||row.yearHint===cardYear;
            });
            var strength=function(row){return idMatch(row,card)===1?3:row.year===cardYear?2:1;};
            var best=films.reduce(function(n,row){return Math.max(n,strength(row));},0);
            var tied=films.filter(function(row){return strength(row)===best;}).length>1;
            var variant=0;
            films.forEach(function(row){
              if(tied||strength(row)<best){
                row.manualOnly=true;
                if(tied&&strength(row)===best)row.manualVariant=++variant;
              }
            });
          }
          if(view&&view.refreshSeasonTabs)view.refreshSeasonTabs();
          if(!err && !responded[s.id]){successful++;responded[s.id]=true;}
          var accepted=items.filter(automatic).length,announced=items.filter(function(r){return r.announcement&&automatic(r);}).length;
          if(items[0]&&items[0].guide)progressState[s.id]='Збережений список серій';
          else if(!history[s.id]){
            progressStage[s.id]=stage||'Каталог';
            progressState[s.id]=err||((cached?'Кеш · ':'')+catalogueSummary(items,accepted)+(announced?' · Анонсів '+announced:''));
          }
          status[s.order]=s.name+' '+(err||items.length);
          remaining--;
          if(!remaining){
            order();
            var link=(q===name||q===original)?linkedRow():null;
            if(link&&!seen[link.href])results.push(link);
            else if(link)results.forEach(function(r){
              if(r.href===link.href&&r.score>=75)r.seenSeasons=episodeIndex(card);
            });
            order();
            status=status.filter(Boolean);
            finish(function(){
              if(view && view.searchStop===discard)view.searchStop=null;
              if(!opened)begin();else notifyReady();
            });
          }else if(opened)notifyReady();
          else if(view && !isSeries(card) && (indexedFilm||webPlayerAllowed()) && s.id===priorSite && items.some(function(r){
            return automatic(r)&&!r.guide&&(!cardYear||r.year===cardYear||idMatch(r,card)>0);
          }))begin();
          else if(view && !grace && results.some(function(r){return automatic(r)&&(!cardYear||r.year===cardYear);})){
            // Short grace interval to prefer the last player without waiting for timeouts.
            grace=setTimeout(begin,isSeries(card)?850:300);
          }
          pump();
        }
        // Each catalogue retries independently. Failed requests, 403 and timeouts
        // never trigger a second query against the same site.
        function round(title,list){
          remaining=list.length;
          var queries=[title];
          function add(v){
            if(v&&!queries.some(function(t){return norm(t)===norm(v);}))queries.push(v);
          }
          if(title===name){
            add(original);
            cardMeta.labels.forEach(add);
          }
          // Bound the number of background requests on low-memory devices.
          queries=queries.slice(0,3);
          list.forEach(function(s){
            progressState[s.id]='У черзі';
            queue.push(function(){startSite(s);});
          });
          pump();
          function startSite(s){
            if(!isOn(s.id,s.initial))return complete(s,'Вимкнено',[]);
            var d=host(s),all=[],visited={},allCached=true,checked=false,siteQueries=queries;
            // Filmix suggestions may index a short title before a subtitle.
            // Try it only within the same three-query budget, still requiring
            // the complete title/ID and year to confirm the result.
            if(s.id==='fm'&&queries.length<3){
              var short=find(/^([^.:!?]{4,60})[.:!?]\s+\S/,title);
              if(short&&!queries.some(function(v){return norm(v)===norm(short);}))siteQueries=queries.concat(clean(short));
            }
            if(!d)return complete(s,'хибна адреса',[]);
            progressState[s.id]='Пошук…';
            if(s.id==='uf'&&indexedFilm)return complete(s,'',[indexedFilm]);
            var paused=healthSlot(healthKey(s));
            if(paused)return complete(s,paused.err,[],false,'Каталог');
            if(s.id==='ku')return lookupRecent(request,refresh!==false,complete);
            if((view||s.id!=='uf')&&lookupShortSeries(s,card,title,target,request,complete))return;
            function exact(row){
              return trusted(row,card,cardMeta)&&(!cardYear||row.year===cardYear||idMatch(row,card)>0);
            }
            function collect(index){
              if(closed||!isOn(s.id,s.initial))return complete(s,'Вимкнено',all,allCached);
              var tried={title:siteQueries[index],error:''};
              (queryHistory[s.id]||(queryHistory[s.id]=[])).push(tried);
              catalogue(s,siteQueries[index],request,refresh!==false,function(err,items,cached){
                if(closed)return;
                tried.error=err?clean(err).slice(0,48):'';
                if(!cached)allCached=false;
                items.forEach(function(row){
                  if(visited[row.href])return;
                  visited[row.href]=true;
                  all.push(row);
                });
                function finishSite(){
                  if(closed)return;
                  // A name/year match is not the same as a confirmed ID.
                  // Also check the original title in a successful catalogue
                  // search, unless the identity was already confirmed by ID.
                  // Do not retry after an HTTP error or query a blocked site.
                  var originalNext=title===name&&index===0&&original&&
                    norm(original)!==norm(name)&&siteQueries[index+1]&&
                    norm(siteQueries[index+1])===norm(original)&&
                    !all.some(function(row){return exact(row)&&idMatch(row,card)===1;});
                  if(!err&&index+1<siteQueries.length&&(!all.some(exact)||originalNext)){
                    progressState[s.id]='Альтернативна назва · '+(index+2)+'/'+siteQueries.length;
                    return collect(index+1);
                  }
                  complete(s,err&&!all.length?err:'',all,allCached);
                }
                if(!err&&!checked&&s.id==='us'&&d===s.domain&&isSeries(card)&&cardYear&&seasonLimit(card)&&!all.some(exact)){
                  var sameName=all.filter(function(row){
                    return row.alt&&!row.announcement&&!row.year&&idMatch(row,card)===0&&
                      matchTitle(row.label,true)===matchTitle(card.name||card.title,true)&&
                      /^\/\d{1,12}-[a-z0-9_-]+\.html$/i.test(cardPath(row.href));
                  });
                  var fits=sameName.filter(function(row){return !outsideSeasons(row,card);});
                  if(fits.length===1&&sameName.length>1&&conflict(fits[0],card)==='Інша оригінальна назва'){
                    checked=true;
                    var candidateSeries=fits[0];
                    return request(candidateSeries.href,'https://'+d+'/',function(problem,html){
                      if(closed)return;
                      if(problem){candidateSeries.issue='Картка · '+problem;return complete(s,problem,all,false,'Картка');}
                      try{verifySeriesYear(candidateSeries,html,card);}catch(ignore){}
                      finishSite();
                    });
                  }
                }
                if(!err&&!checked&&view&&enabledCount>1&&s.id==='uf'&&d===s.domain&&isSeries(card)){
                  var serial=all.filter(function(row){
                    return /^https:\/\/uafix\.net\/serials\/[a-z0-9-]+\/$/.test(row.href)&&trusted(row,card,cardMeta)&&!row.season&&!row.range&&!row.total;
                  });
                  if(serial.length===1){
                    checked=true;
                    var seriesRow=serial[0];
                    return request(seriesRow.href,'https://'+d+'/',function(problem,html){
                      if(closed)return;
                      if(problem){
                        seriesRow.issue='Картка · '+problem;
                        return complete(s,problem,all,false,'Картка');
                      }
                      seriesRow.checkedPage=html;
                      try{
                        seriesRow.seenSeasons=publicEpisodes(html,seriesRow.href);
                        each(doc(html),'a[href*="sezon-"]',function(a){
                          var link=url(a.getAttribute('href'),seriesRow.href),sn=find(/\/sezon-(\d{1,3})\/$/,link);
                          if(link.indexOf(seriesRow.href)===0&&+sn>0)seriesRow.seenSeasons[+sn]=true;
                        });
                      }catch(ignore){}
                      finishSite();
                    });
                  }
                }
                // UASerials often omits the year, while KinoTron may include
                // a part number only in Ukrainian. Check one unambiguous card.
                if(!err&&!checked&&(s.id==='us'||s.id==='kt')&&d===s.domain&&cardYear&&!isSeries(card)&&!all.some(exact)){
                  var pending=all.filter(function(row){
                    if(row.announcement||conflict(row,card)||!/^\/(?:[a-z0-9-]+\/){0,3}\d{1,12}-[a-z0-9_-]+\.html$/i.test(row.href.slice(8+d.length)))return false;
                    return (!row.year&&named(row,card,cardMeta))||numberedTitle(row,card);
                  });
                  // A year suffix only selects a detail page to check. It is
                  // never release metadata, even for an exact title match.
                  var multiple=s.id==='us'&&pending.length>1;
                  if(multiple){
                    pending=pending.filter(function(row){
                      return !row.year&&named(row,card,cardMeta)&&filmHint(row)===cardYear;
                    });
                  }
                  if(pending.length===1){
                    checked=true;
                    var check=pending[0];
                    return request(check.href,'https://'+d+'/',function(problem,html){
                      if(closed)return;
                      if(problem){check.issue='Картка · '+problem;return complete(s,problem,all,false,'Картка');}
                      try{verifyFilm(check,html,card,multiple);}catch(ignore){}
                      finishSite();
                    });
                  }
                }
                // UAFlix lists some movies without the year. Only inspect a
                // single unambiguous title card, never a player during search.
                if(!err&&!checked&&s.id==='uf'&&d===s.domain&&cardYear&&!isSeries(card)&&!all.some(exact)){
                  var films=all.filter(function(row){
                    if(conflict(row,card)||!/^https:\/\/uafix\.net\/(?:cartoons|films)\/[a-z0-9-]+\/$/.test(row.href))return false;
                    // A part number in the catalogue title is a candidate, not proof.
                    // Keep the single-card verification budget and respect edited queries.
                    return (!row.year&&named(row,card,cardMeta)&&named(row,{title:q}))||
                      (numberedTitle(row,card)&&card.original_title&&(norm(q)===norm(name)||norm(q)===norm(original)));
                  });
                  if(films.length===1){
                    checked=true;
                    var film=films[0];
                    return request(film.href,'https://'+d+'/',function(problem,body){
                      if(closed)return;
                      if(problem)return complete(s,problem,all,false,'Картка');
                      var verified=null,variants=[];
                      try{
                        verified=uaFilmCard(film,body,card);
                        if(verified&&numberedTitle(film,card)){
                          var heading=txt(verified,'h1#ftitle').replace(/\s+дивит(?:ись|ися)\s+онлайн.*$/i,'');
                          var originalName=txt(verified,'.eng-rus');
                          // Never infer identity solely from the shared subtitle.
                          if(matchTitle(heading)!==matchTitle(film.label)||!originalName||
                              norm(originalName)!==norm(card.original_title))verified=null;
                          else film.alt=originalName;
                        }
                        if(verified&&!numberedTitle(film,card))variants=filmTabs(film,body,card,verified);
                      }catch(ignore){verified=null;}
                      if(verified){
                        film.year=cardYear;film.ambiguousYear=false;film.kind='movie';
                        if(variants.length)film.filmChoices=variants;
                        else film.checkedPage=body;
                      }
                      finishSite();
                    });
                  }
                }
                var imdb=card.imdb_id||(card.external_ids||{}).imdb_id;
                if(!err&&!checked&&s.id==='ua'&&d===s.domain&&cardYear&&!isSeries(card)&&
                    /^tt\d{5,12}$/.test(imdb)&&!all.some(exact)){
                  var candidates=all.filter(function(row){
                    return row.kind==='series'&&row.year===cardYear&&idMatch(row,card)>=0&&named(row,card,cardMeta);
                  });
                  if(candidates.length===1){
                    checked=true;
                    var candidate=candidates[0];
                    return request(candidate.href,'https://'+d+'/',function(problem,body){
                      if(closed)return;
                      if(!problem&&uaMovieId(body,candidate.href)===imdb){
                        candidate.ids={imdb:imdb,tmdb:(candidate.ids||{}).tmdb};
                        candidate.kind='movie';
                        confirmedPage={href:candidate.href,body:body};
                      }
                      if(problem)return complete(s,problem,all,false,'Картка');
                      finishSite();
                    });
                  }
                }
                finishSite();
              },recentFilm(card)?120000:600000);
            }
            collect(0);
          }
        }
        round(q,enabled);
      },background);
    }
    // Only suggest the same film. Never silently substitute a series, a remake or a disabled source.
    function sameFilm(r){
      var y=year(card.release_date||card.year||r.year);
      if(!y||!trusted(r,card,cardMeta)||r.season||r.range||card.original_name||card.first_air_date||card.seasons||card.media_type==='tv')return [];
      if(r.year&&r.year!==y)return [];
      var title=norm(r.label.split(/\s+\/\s+/)[0]);
      if(!title||(title!==norm(name)&&title!==norm(original)))return [];
      var filtered=results.filter(function(v){
        return !v.announcement && trusted(v,card,cardMeta) && v.site.id!==r.site.id && v.year===y && !v.season && !v.range &&
          isOn(v.site.id,v.site.initial) && norm(v.label.split(/\s+\/\s+/)[0])===title &&
          !/\/(serialy|serials|tv-series|series|multserialy)\//i.test(v.href);
      });
      return filtered.filter(function(v){return v.site.id==='us';}).concat(filtered.filter(function(v){return v.site.id!=='us';}));
    }
    // One extra title/player metadata comparison at most. When a candidate
    // stalls, the first usable list wins within 800 ms. Never fetch video here.
    function recommend(first,players,display){
      order();
      var tv=isSeries(card),other=results.filter(function(row){
        return row.eligible&&!row.failed&&row.site.id!==first.site.id&&!attempted[row.site.id]&&
          row.site.id!=='fm'&&!row.guide&&!row.indexed&&!row.filmChoices&&row.site.id!=='uf'&&!row.shortSeries;
      })[0];
      if(liteMode()||!other||first.shortSeries||first.verified||!isOn('reserve',true)||
          (tv&&first.seasonCount&&other.seasonCount)||(!tv&&first.media.audio&&(first.media.classHeight||first.media.height)>=2160&&!first.media.bad))return display();
      var alive=true,timer;
      var probe={loading:function(){},available:function(){return alive&&view.available();},
        seen:players.map(function(p){return p.base;}),done:done};
      function cancel(){
        alive=false;clearTimeout(timer);
        if(probe.busyStop)probe.busyStop();
        if(view.stopComparison===cancel)view.stopComparison=null;
      }
      function done(second){
        if(!probe.available())return cancel();
        cancel();
        order();
        if(second&&results.indexOf(other)<results.indexOf(first)){
          last=other.href;attempted[other.site.id]=true;delete attempted[first.site.id];
          second();
        }else{
          last=first.href;
          if(other.issue)attempted[other.site.id]=true;
          display();
        }
      }
      view.stopComparison=cancel;
      timer=setTimeout(function(){done();},800);
      loadItem(other,true,null,probe);
    }
    function loadItem(r,auto,preview,probe) {
      if(!isOn(r.site.id,r.site.initial))return show();
      if(r.announcement){
        last=r.href;
        if(view)return view.problem('У каталозі лише анонс. Наявність відео не підтверджено.',r,'',null,true);
        return menu(r.label,[entry('Анонс','Наявність відео не підтверджено',show)],show);
      }
      if(r.site.id==='fm'&&filmixPlayPath(r.href.replace(/^https:\/\/[^/]+/i,'')))return filmixCard(r);
      function bindEpisode(){
        view.openEpisode=function(x,sn,restore,token,chain){episodePlayer(view,x,sn,restore,name,quality,token,chain);};
      }
      if(view&&!probe){
        view.clearExtras();
        if(view.busyStop)view.busyStop();
        bindEpisode();
      }
      if(r.filmChoices&&r.filmChoices.length){
        last=r.href;
        return movieOptions();
      }
      if(view && r.guide){
        if(host(r.site)!==r.site.domain)return search();
        last=r.href;return view.webIndex(r,r.guide,null,!auto);
      }
      if(view && r.indexed && inBrowser())return view.webIndex(r,episodeIndex(card),null,!auto);
      if(!probe)last=r.href;
      function page(){leave();openPage(r.href);}
      function fallback(msg,shared,cause) {
        var code=find(/(HTTP \d{3})/,msg);
        r.loginRequired=r.site.id==='uf'&&msg.indexOf(uaAuthMessage)===0;
        r.issue=shared?'Спільний плеєр із '+shared.site+' · '+shared.reason:
          stage+' '+(r.loginRequired?msg:code||clean(msg).replace(/^UAFilm · /,'').slice(0,56));
        history[r.site.id]=true;
        cause=cause||shared&&shared.cause;
        progressState[r.site.id]=r.issue+(shared||stage==='плеєр'?' · player_error':'')+(cause?' · '+cause:'');
        if(probe)return probe.done();
        if(auto && view && isOn('reserve',true)){
          // A provider may publish both an aggregate and a dedicated season.
          // Try one distinct sibling on a missing player, never on a denial.
          if(isSeries(card)&&r.site.id==='us'&&stage==='плеєр'&&code==='HTTP 404'&&
              !shared&&!r.siblingAttempt&&r.alt&&card.original_name&&
              matchTitle(r.alt,true)===matchTitle(card.original_name,true)){
            var requestedSeason=Number(target.season)||Number(get('season_'+card.id,0))||Number(r.season);
            var siblings=results.filter(function(v){
              if(v===r||v.site.id!=='us'||v.issue||!v.alt||!seriesCandidate(v)||!automatic(v)||
                  matchTitle(v.alt,true)!==matchTitle(r.alt,true))return false;
              var available=seasonNumbers(v);
              return requestedSeason?!!available[requestedSeason]:!!(v.season&&seasonNumbers(r)[+v.season]);
            });
            if(siblings.length===1){
              var sibling=siblings[0];
              sibling.siblingAttempt=true;last=sibling.href;
              return loadItem(sibling,true);
            }
          }
          if(webPlayerAllowed()&&alternative && (!savedEmbed||choicesForTitle(card).site===r.site.id)){
            savedEmbed=function(){return failed(msg);};
          }
          return advance(function(){
            if(webPlayerAllowed()&&savedEmbed)return savedEmbed();
            failed(msg);
          });
        }
        failed(msg);
      }
      // A catalogue match does not establish that video is available. When the
      // native-only search ends, distinguish a failed player from a missing
      // title. A manually selected result can still have untried alternatives.
      function nativeFilmFailure(msg){
        attempted[r.site.id]=true;
        order();
        var candidates={},checked=0,total=0;
        results.filter(automatic).forEach(function(row){
          var id=row.site.id;
          if(id==='fm')return;
          if(candidates[id])return;
          candidates[id]=true;total++;
          if(history[id])checked++;
        });
        var next=nextMatch(),shortcut,fmRow=filmixMatch(),auth=results.filter(function(row){
          return row.loginRequired&&automatic(row)&&row.site.id==='uf'&&host(row.site)===row.site.domain;
        })[0];
        if(!auth&&r.loginRequired&&host(r.site)===r.site.domain)auth=r;
        if(next||remaining){
          shortcut=entry(next?'Перевірити · '+next.site.name:'Перевірити решту джерел',
            'Продовжити поточний пошук',function(){
              if(!view.available())return;
              triesAuto=0;
              advance(function(){nativeFilmFailure(msg);});
            });
        }else if(auth){
          shortcut=entry('Відкрити UAFlix','Авторизація лише на сайті',function(){leave();openPage(auth.href);});
        }else if(fmRow){
          shortcut=filmixSiteAction(fmRow);
        }else{
          shortcut=entry('Джерела й діагностика','Результати перевірки каталогів і плеєрів',sources);
        }
        var reason=stage==='картка'&&!r.loginRequired?'Не вдалося прочитати картку.':'Потік для Lampa не отримано.';
        var detail=msg==='Немає відкритого відео'?'Картка не містить даних підтримуваного відеоплеєра.':msg;
        var summary=r.site.name+' · '+reason+' '+detail;
        if(total)summary+=' Перевірено джерел із точним збігом: '+checked+' з '+total+'.';
        if(remaining)summary+=' Пошук ще триває: '+remaining+'.';
        else if(!next)summary+=' Іншого доступного потоку не знайдено.';
        if(fmRow)summary+=' Filmix · картка знайдена, відео для Lampa не підтверджено.';
        else if(filmixCatalogueIssue())summary+=' Filmix · каталог недоступний ('+filmixCatalogueIssue()+').';
        if(auth){
          if(auth!==r)summary+=' UAFlix · '+uaAuthMessage+'.';
          summary+=' Вхід виконується на сайті. Сесія браузера не передається плагіну.';
        }
        return view.problem(summary,r,'',shortcut,true);
      }
      function failed(msg) {
        if(view&&!isSeries(card)&&(!webPlayerAllowed()||r.loginRequired))return nativeFilmFailure(msg);
        // Film-only suggestions must not swallow the series failure path.
        // For a series use the exact-title/season candidate logic below.
        if(r.site.id==='kl'&&!isSeries(card)){
          var other=sameFilm(r).filter(function(v){return !history[v.site.id];}),pick=other[0],shortcut=null;
          if(pick)shortcut=entry('Дивитися · '+pick.site.name,pick.label+' · '+pick.year,function(){
            loadItem(pick);
          });
          var why=alternative?'Klon UA не надав прямого відео для плеєра Lampa. '+msg:'Klon UA · '+msg;
          if(view)return view.problem(why,r,alternative,shortcut);
          var opts=shortcut?[shortcut]:[];
          opts.push(entry('Інші джерела','Повернутися до збігів',show),entry('Повторити спробу',r.label,function(){loadItem(r);}),entry('Відкрити сайт у браузері',domain(r.href),page));
          return menu(why,opts,show);
        }
        if(r.site.id==='fm'){
          return menu(msg.indexOf('Filmix')===0?msg:'Filmix · '+msg,[entry('Інші джерела',r.label,show),entry('Відкрити сторінку Filmix','У браузері',page)],show);
        }
        if(view){
          if(r.site.id==='uf' && linkedRow() && r.href===linkedRow().href)return view.webIndex(r,episodeIndex(card),null,!auto);
          var more=(!auto&&r.site.id==='ua'?seriesShortcut(results,r,history,loadItem):null)||guideAction();
          if(!more && isSeries(card)){
            var requested=Number(target.season)||Number(r.season);
            var candidate=results.filter(function(v){
              if(v.site.id===r.site.id||v.site.id==='fm'||v.issue||!automatic(v)||history[v.site.id])return false;
              var coverage=seasonNumbers(v);
              return !requested||(coverage[requested]&&(!v.total||v.total>=requested));
            })[0];
            if(candidate)more=entry('Перевірити · '+candidate.site.name,
              candidate.label+(requested?' · Сезон '+requested:''),function(){
                if(requested)view.selectEpisode(requested,Number(target.episode)||0);
                loadItem(candidate);
              });
          }
          if(!more && !isSeries(card)){
            var next=sameFilm(r).filter(function(v){return !history[v.site.id]&&!attempted[v.site.id];})[0];
            if(next)more=entry('Перевірити · '+next.site.name,next.label,function(){loadItem(next);});
          }
          return view.problem('Картку знайдено. '+msg+(webPlayerAllowed()&&alternative?'. Можна спробувати плеєр '+r.site.name+' у цьому вікні.':'. Вибери інше джерело або відкрий сторінку сайту.'),r,alternative,more);
        }
        menu(r.site.name+' · '+msg,[
          entry('Інші джерела','Повернутися до збігів',show),
          entry('Відкрити сайт у браузері',domain(r.href),page),
          entry('Повторити спробу',r.label,function(){loadItem(r);})
        ],show);
      }
      var stage='картка';
      var alternative='',begin=probe?function(label,back,fn){busy('',back,fn,probe);}:r.site.id==='fm'?busy:taskStart;
      begin('Плеєри · '+r.site.name,view&&r.site.id!=='fm'?backToCard:show,function(request,finish,cleanup){
        function getPage(cb){
          if(preview)return cb('',preview);
          if(r.checkedPage){var html=r.checkedPage;r.checkedPage=null;return cb('',html,true);}
          if(confirmedPage&&confirmedPage.href===r.href){
            var saved=confirmedPage.body;confirmedPage=null;return cb('',saved);
          }
          if(auto&&r.site.id==='ku'&&recentPage&&recentPage.href===r.href){
            var checked=recentPage.body;
            recentPage=null;
            return cb('',checked);
          }
          request(r.href,'https://'+host(r.site)+'/',function(err,body,cause){cb(err,body,false,cause);});
        }
        getPage(function(err,body,alreadyChecked,cause) {
          var auth=r.site.id==='uf'&&uaAuth(err,body);
          if(auth||err)return finish(function(){fallback(auth||err,null,cause);});
          if(r.shortSeries&&!alreadyChecked){
            var verified=false;
            try{verified=checkSeriesPage(r,body);}catch(ignore){}
            if(!verified)return finish(function(){fallback('Картка серіалу змінилася');});
          }
          if(r.site.id==='uf' && !isSeries(card)){
            var options=[];
            try{options=filmTabs(r,body,card);}catch(ignore){}
            if(options.length){
              r.filmChoices=options;
              return finish(movieOptions);
            }
          }
          if(view && r.site.id==='uf' && /\/serials\//.test(r.href)){
            var web=publicEpisodes(body,r.href),stored=linkedRow();
            if(stored && stored.href===r.href){
              var archive=episodeIndex(card);
              Object.keys(archive).forEach(function(season){
                web[season]=web[season]||{};
                Object.keys(archive[season]).forEach(function(ep){
                  if(!web[season][ep])web[season][ep]=archive[season][ep];
                });
              });
            }
            var ceiling=auto&&seasonLimit(card);
            if(ceiling)Object.keys(web).forEach(function(k){if(+k>ceiling)delete web[k];});
            var extraSeasons=[];
            each(doc(body),'a[href*="sezon-"]',function(a){
              var link=url(a.getAttribute('href'),r.href),sn=Number(find(/\/sezon-(\d+)\/$/,link));
              if(link.indexOf(r.href)===0&&sn&&sn<=(ceiling||999)&&extraSeasons.indexOf(sn)<0)extraSeasons.push(sn);
            });
            if(Object.keys(web).length || extraSeasons.length){
              extraSeasons.forEach(function(sn){web[sn]=web[sn]||{};});
              r.seenSeasons={};
              Object.keys(web).forEach(function(k){r.seenSeasons[k]=true;});
              return finish(function(){view.webIndex(r,web,extraSeasons,!auto);});
            }
          }
          var list;
          try{
            var parsed=doc(body),direct={};
            if(auto&&r.site.id==='us'&&!isSeries(card)&&filmPageConflict(parsed,r,card)){
              r.pageMismatch=true;
              list=[];
            }else{
              list=r.site.id==='eu'?euPlayers(parsed):frames(r.site.id==='ku'?(parsed.querySelector('.fplayer')||doc('')):parsed,r.href,direct);
              if(r.site.id==='ku'||r.site.id==='eu')alternative=list.filter(isFilmEmbed)[0]||'';
              if(r.site.id==='kl' && host(r.site)==='klonua.com')alternative=list.filter(isKlonEmbed)[0]||'';
              if(r.site.id==='fm')list=list.filter(function(link){
                return !!mediaUrl(link,r.href)||players.indexOf(domain(link))>=0;
              });
              if(r.site.id==='ua'){
                var published=uaEmbed(body,r.href);
                if(published)list=[published];
                alternative=list.filter(isFilmEmbed)[0]||'';
              }
            }
          }catch(e){list=[];}
          if(auto&&r.pageMismatch)return finish(function(){fallback('Картка не відповідає фільму');});
          stage='плеєр';
          if(!list.length)return finish(function(){fallback(r.site.id==='fm'?'Filmix не надав прямого відео':'Немає відкритого відео');});
          if(probe){
            list=list.filter(function(link){return probe.seen.indexOf(link)<0;});
            if(!list.length)return finish(function(){probe.done();});
          }
          if(auto){
            var shared=null;
            list=list.filter(function(link){
              var prev=priorFailure(link);
              if(prev&&!shared)shared=prev;
              return !prev;
            });
            if(!list.length)return finish(function(){
              fallback('Спільний плеєр із '+shared.site+' · '+shared.reason,shared);
            });
            if(!probe)triesAuto++;
          }
          var found=[],left=list.length,failure='',failureCause='',nextIndex=0,shown=false,extend=null,timer=null,stopped=false;
          var preference=choicesForTitle(card),priority=preference.site===r.site.id?preference.player:'';
          var queue=list.map(function(u,i){return {url:u,index:i};});
          function rankPlayer(job){
            if(priority && domain(job.url)===priority)return 2;
            return mediaUrl(job.url,r.href)?1:0;
          }
          queue.sort(function(a,b){return rankPlayer(b)-rankPlayer(a)||a.index-b.index;});
          cleanup(function(){stopped=true;clearTimeout(timer);});
          function ready(){
            if(shown || !view.available())return;
            var usable=found.filter(Boolean);
            if(!usable.length)return;
            shown=true;clearTimeout(timer);
            delete r.issue;delete history[r.site.id];
            progressState[r.site.id]='Плеєр · отримано дані';
            extend=view.display(r,usable,quality,!auto,list.length>1);
          }
          function launchNext(){
            if(stopped||nextIndex>=queue.length)return;
            var job=queue[nextIndex++],u=job.url,i=job.index;
            if(mediaUrl(u,r.href))return done(i,u,direct[u]?[direct[u]]:tree(u,r.href));
            request(u,r.site.id==='ua'&&!inBrowser()?'https://'+host(r.site)+'/':r.href,function(err,text,reason){
              var nodes=[];
              if(r.site.id==='uf')err=uaAuth(err,text)||err;
              if(!err)try{nodes=readPlayer(text,u);}catch(e){err='Інший формат плеєра';}
              done(i,u,nodes,err,reason);
            });
          }
          function done(i,u,nodes,err,reason) {
            if(r.site.id==='ua'&&(err==='Сайт обмежив доступ'||err==='HTTP 403')){
              err='UAFilm · доступ до даних плеєра обмежено'+(err==='HTTP 403'?' (HTTP 403)':'');
            }
            if(nodes.length){
              found[i]={nodes:nodes,base:u,index:i};
              notePlayer(r,found[i]);
              if(auto&&isSeries(card)&&seasonLimit(card)){
                var tagged=Object.keys(found[i].facts.seasons);
                if(tagged.length&&tagged.every(function(k){return +k>seasonLimit(card);})){
                  found[i]=null;nodes=[];err='Сезон поза межами картки';
                }
              }
            }
            else if(auto)rememberFailure(u,r.site,err,reason);
            // A slower 404 must never override an explicit denial.
            if(err&&!accessDenied(failure)&&!/HTTP 403/.test(failure)){
              failure=err;failureCause=reason;
            }
            left--;
            if(view && !probe && r.site.id!=='fm' && nodes.length){
              if(shown){if(extend)extend(found[i]);}
              else if(left){
                // Briefly allow a saved voice or a requested season to arrive first.
                if((priority && priority!==domain(u))||isSeries(card)||
                   (preference.site===r.site.id && preference.voice && preference.voice!==voiceKey('Плеєр '+(i+1)))){
                  if(!timer)timer=setTimeout(ready,220);
                }else ready();
              }
            }
            if(left)return launchNext();
            finish(function(){
              if(shown)return;
              found=found.filter(Boolean);
              if(!found.length)return fallback(failure||'Потрібен плеєр сайту',null,failureCause);
              delete r.issue;
              delete history[r.site.id];
              progressState[r.site.id]='Плеєр · отримано дані';
              if(view){
                var display=function(){
                  bindEpisode();
                  if(!isSeries(card))found.sort(function(a,b){return betterMedia(a.facts,b.facts)||a.index-b.index;});
                  view.display(r,found,quality,!auto,list.length>1);
                };
                if(probe)return probe.done(display);
                if(auto&&triesAuto===1&&Object.keys(attempted).length===1)return recommend(r,found,display);
                return display();
              }
              function choose(){
                var rows=found.map(function(p){
                  return entry('Плеєр '+(p.index+1)+' · '+domain(p.base),p.nodes.length>1?'Варіантів у меню: '+p.nodes.length:r.label,function(){browse(p,p.nodes,[],choose);});
                });
                rows.push(entry('Відкрити сайт у браузері',r.site.name,page));
                menu(r.label,rows,show);
              }
              if(found.length===1)browse(found[0],found[0].nodes,[],show);
              else choose();
            });
          }
          // At most two lookups at a time on the same title, even on slow TV devices.
          launchNext();launchNext();
        });
      },auto&&view?quickWatch():null);
      function movieOptions(){
        progressState.uf='Картка UAFlix · варіантів '+r.filmChoices.length;
        if(view)return view.filmOptions(r,openMovie);
        menu(r.label,r.filmChoices.map(function(option){
          return entry(option.label,'UAFlix · Lampa',function(){openMovie(option,movieOptions);});
        }),show);
      }
      function otherNativeFilm(src){
        if(!view||isSeries(card))return;
        var next=results.filter(function(row){
          var id=row.site.id;
          return id!==src.site.id&&id!=='fm'&&automatic(row)&&!history[id]&&!attempted[id];
        })[0];
        if(!next)return;
        return entry('Перевірити · '+next.site.name,next.label+' · '+next.year,function(){
          if(!view.available()||!automatic(next))return show();
          attempted[src.site.id]=true;attempted[next.site.id]=true;
          triesAuto=0;loadItem(next,true);
        });
      }
      function openMovie(option,back,token){
        function current(){
          return isOn('uf',true)&&host(r.site)===r.site.domain&&isUaPlayer(option.link)&&
            (!view||(view.available()&&view.render(true).contains(token)));
        }
        if(!current())return show();
        function unavailable(error){
          if(!current())return;
          var message=error||'Джерело не надало потоку для Lampa';
          r.issue='UAFlix · '+message;
          r.loginRequired=message.indexOf(uaAuthMessage)===0;
          history.uf=true;progressState.uf='Плеєр · '+message+' · player_error';
          if(auto&&view&&isOn('reserve',true)&&r.filmChoices.length===1&&!r.loginRequired){
            attempted.uf=true;
            if(nextMatch()||remaining)return advance(function(){nativeFilmFailure(message);});
          }
          var rows=[];
          if(r.loginRequired)rows.push(entry('Відкрити UAFlix','Вхід лише на сайті. Сесія браузера не передається плагіну.',page));
          r.filmChoices.forEach(function(other,i){
            if(other===option)return;
            rows.push(entry(other.label,'UAFlix · інший варіант фільму',function(){
              if(view){
                var tile=$(view.render(true)).find('.sv-film-option').eq(i);
                if(tile.length)tile.trigger('hover:enter');
              }else openMovie(other,back);
            }));
          });
          var next=otherNativeFilm(r);
          if(next)rows.push(next);
          rows.push(entry('Інші джерела','Перевірити збіги для цього фільму',show));
          if(view&&webPlayerAllowed()&&!r.loginRequired)rows.push(entry('Вбудований плеєр UAFlix','Керування плеєром джерела',function(){
            if(current())playerWindow(view,option.link,r.label,back);
          }));
          rows.push(entry('Назад до фільму','',back));
          menu('UAFlix · '+message,rows,back);
        }
        busy('UAFlix · перевіряю відео для Lampa',back,function(request,finish){
          request(option.link,'https://uafix.net/',function(err,text){
            var nodes=[];
            err=uaAuth(err,text)||err;
            if(!err)try{nodes=readPlayer(text,option.link);}catch(ignore){}
            finish(function(){
              if(!current())return;
              var picks=[];
              function scan(items,path){
                items.forEach(function(n){
                  if(/трейлер|trailer|тизер|teaser|серія|episode|сезон|season/i.test(n.label+' '+(n.url||'')))return;
                  if(n.nodes)scan(n.nodes,path.concat(n.label));
                  else if(n.url)picks.push({node:n,path:path});
                });
              }
              scan(nodes,[]);
              if(!picks.length)return unavailable(err);
              notePlayer(r,{nodes:nodes});
              delete r.issue;delete r.loginRequired;delete history.uf;progressState.uf='Дані для плеєра Lampa отримано';
              function select(it){
                if(!current())return;
                var n=it.node,leaf={url:n.url,formats:n.formats,backups:n.backups,subtitles:n.subtitles,label:'Відтворити'};
                var audio=uaAudio(it.path.concat(n.label).join(' '));
                quality({base:option.link},leaf,[leaf],[],back,null,token,audio,null,unavailable);
              }
              if(picks.length===1)return select(picks[0]);
              menu('Вибери озвучення',picks.map(function(it){
                return entry(it.path.concat(it.node.label).join(' · '),'UAFlix',function(){select(it);});
              }),back);
            });
          });
        },null,view);
      }
      function browse(p,nodes,path,back) {
        var here=function(){browse(p,nodes,path,back);};
        var rows=nodes.map(function(n) {
          var o=entry(n.label,n.nodes?'Варіантів: '+n.nodes.length:domain(p.base),function(){
            if(n.nodes)browse(p,n.nodes,path.concat(n.label),here);
            else quality(p,n,nodes,path,here);
          });
          var num=find(/(\d+)/,n.label);
          if(num && ((/сезон|season/i.test(n.label) && Number(num)===Number(target.season)) ||
             (/серія|episode/i.test(n.label) && Number(num)===Number(target.episode))))o.selected=true;
          return o;
        });
        if(nodes.length===1 && !nodes[0].nodes && nodes[0].label==='Відтворити')return quality(p,nodes[0],nodes,path,back);
        menu([r.site.name].concat(path.slice(-2)).join(' · '),rows,back);
      }
      function quality(p,n,nodes,path,back,override,token,ua,queue,unavailable) {
        var src=override||r,available=n.formats||{},ask=isOn('ask',true),separateAudio=false,engineChoice=chosenPlayer(),sizes=n.sizes||{};
        function openSource(){leave();openPage(src.href);}
        function options(formats,warning) {
          available=formats||{};
          if(view&&token)view.details(token,available,ua,sizes);
          var lite=liteMode(),max=preferMaxQuality();
          var preferred=lite?liteFormat(available,sizes):max?bestFormat(available,sizes):'';
          // Retain the master when there is no confirmed standalone rendition
          // (including HLS with separate audio or subtitles).
          function playDefault(){
            play(preferred?available[preferred]:n.url,preferred||undefined,lite,max);
          }
          if(!ask)return playDefault();
          var keys=Object.keys(available).sort(function(a,b){return formatTier(b,sizes)-formatTier(a,sizes)||parseInt(b,10)-parseInt(a,10);});
          var rows=[entry('▶  Відтворити',preferred?(lite?'Lite':'Максимальна')+' · '+qualityLabel(formatTier(preferred,sizes)):(warning||(lite&&keys.length?'Lite · немає якості в межах '+liteCap()+'p · Авто':'Авто · '+domain(p.base))),playDefault)];
          keys.forEach(function(k){
            var size=sizes[k],tier=size&&qualityClass(size),actual=parseInt(k,10);
            var label=tier&&tier!==actual?qualityLabel(tier):k;
            rows.push(entry(label,size&&tier!==actual?size.replace('x','×')+' · Вибрати якість':'Вибрати якість',function(){play(formats[k],k);}));
          });
          if(androidPlayerAvailable())rows.push(entry('Плеєр · '+(engineChoice==='android'?'Android':'Lampa'),
            'Вибрати лише для цього запуску',function(){
              var engines=[['lampa','Lampa'],['android','Android']].map(function(pair){
                var o=entry(pair[1],pair[0]==='lampa'?'Штатний плеєр':'Системний відеоплеєр',function(){
                  engineChoice=pair[0];options(available,warning);
                });
                o.selected=pair[0]===engineChoice;return o;
              });
              menu('Вибери плеєр',engines,function(){options(available,warning);});
            }));
          if(view&&view.otherPlayers&&view.otherPlayers())rows.push(entry('Інші плеєри та озвучення',
            'Варіанти поточного джерела',function(){
              if(!view.otherPlayers(function(){options(available,warning);}))options(available,warning);
            }));
          rows.push(entry('Інші джерела',src.site.name,show));
          if(webPlayerAllowed())rows.push(entry('Відкрити сайт у браузері',domain(src.href),openSource));
          menu(src.label+(n.label!=='Відтворити'?' · '+n.label:''),rows,back);
        }
        var startedPlayback=false;
        function play(selected,explicit,liteAuto,maxAuto) {
          if(startedPlayback || (view&&(!view.available()||(token&&!view.render(true).contains(token)))))return;
          startedPlayback=true;
          var engine=engineChoice==='android'&&androidPlayerAvailable()?'android':'lampa',externalPlayer=engine==='android';
          var season=Number(src.season)||0;
          path.forEach(function(label){season=seasonNo(label)||season;});
          function video(x) {
            var ep=isSeries(card)?(episodeNo(x.label)||nodes.indexOf(x)+1):0;
            var label=x.label==='Відтворити'?'':x.label;
            var item={title:[src.label,season?'Сезон '+season:'',label].filter(Boolean).join(' · '),url:x===n?selected:x.url,launch_player:engine};
            if(x.subtitles&&x.subtitles.length)item.subtitles=x.subtitles;
            var qualities=x===n?available:x.formats,dimensions=x===n?sizes:x.sizes,auto=!!liteAuto,selectedKey=x===n?explicit:'';
            if(x!==n){
              if(maxAuto)selectedKey=bestFormat(qualities,dimensions);
              else if(!auto&&explicit&&qualities&&qualities[explicit])selectedKey=explicit;
              else if(liteMode()){
                selectedKey=liteFormat(qualities,dimensions);
                if(selectedKey)auto=true;
              }
              if(selectedKey)item.url=qualities[selectedKey];
            }
            // A numeric global Lampa preference must not replace a chosen
            // maximum rendition. Preserve the manually selectable variants.
            var menuFormats=qualityMenu(qualities,item.url,selectedKey&&qualities&&qualities[selectedKey],dimensions,auto||!!(maxAuto&&selectedKey));
            if(menuFormats)item.quality=menuFormats;
            fallbackFor(item,x,qualities,x===n&&separateAudio,dimensions,auto,!!(maxAuto&&selectedKey));
            if(ep){item.season=season||1;item.episode=ep;}
            if(Lampa.Timeline && Lampa.Timeline.view && Lampa.Utils && Lampa.Utils.hash){
              try{item.timeline=timelineFor(card,item.season,ep,label,true);}catch(ignore){}
            }
            return item;
          }
          var group=nodes.filter(function(x){return !!x.url;});
          if(!isSeries(card)||!group.every(function(x){return !!episodeNo(x.label);}))group=[n];
          // Source order is not always numeric. Preserve the requested episode
          // and keep different editions of one episode out of autoplay.
          if(group.length>1){
            group.sort(function(a,b){return episodeNo(a.label)-episodeNo(b.label);});
            if(group.some(function(v,i){return i>0&&episodeNo(v.label)===episodeNo(group[i-1].label);}))group=[n];
          }
          var playlist=group.map(video),first=playlist[group.indexOf(n)];
          // Keep one live list. A detached data.playlist can replace it on a delayed start.
          function remember(){
            try{put('last',src.site.id);if(view)view.remember(src);}catch(ignore){}
          }
          function state(value){
            var msg={pending:'Lampa · завантаження відео',playing:'Lampa · відтворення підтверджено',
              reserve:'Lampa · резервна адреса',unknown:'Lampa · немає підтвердження відтворення',error:'Lampa · помилка відтворення'}[value];
            progressState[src.site.id]=msg+(value==='error'?' · player_error':'');
            if(value==='playing'){
              delete history[src.site.id];delete src.issue;remember();
            }else if(value==='error'){
              history[src.site.id]=true;src.issue=msg;
              notify('Світло UA · помилка відтворення. Після повернення вибери інше джерело.');
            }
          }
          if(quietPlayback()&&view&&view.quietForPlayback)view.quietForPlayback();
          leave();
          var stop=null,detach=null;
          try{
            if(view&&view.stopEpisodes)view.stopEpisodes();
            if(externalPlayer){
              if(view&&view.stopWatch)view.stopWatch();
              // Android serializes its input over the native bridge. Only send
              // already resolved items; lazy JS callbacks cannot cross it.
              if(playlist.length>1)first.playlist=playlist.map(function(item){
                var copy={};
                Object.keys(item).forEach(function(k){if(typeof item[k]!=='function'&&k!=='playlist')copy[k]=item[k];});
                return copy;
              });
              progressState[src.site.id]='Android · передано плеєру (відтворення не підтверджено)';
              playVia(first,engine);
              if(queue&&queue.items.length>1)notify('Android · наступну серію вибери в картці Світло UA');
              return;
            }
            if(queue)detach=attachEpisodes(view,queue,playlist,video,explicit||maxAuto);
            state('pending');
            stop=watchPlayback(playlist,state,view);
            playVia(first,engine);
            // On legacy builds without these events, store only the user's
            // selection. Never report playback as confirmed in diagnostics.
            if(!stop){state('unknown');remember();}
          }catch(e){
            if(stop)stop();
            if(detach)detach();
            history[src.site.id]=true;
            progressState[src.site.id]=(externalPlayer?'Android':'Lampa')+' · помилка запуску · player_error';
            notify('Не вдалося запустити плеєр. Вибери інше джерело.');
            return show();
          }
          if(queue&&(!detach||view.stopEpisodes===detach))try{
            prepareNext(view,queue.selected,queue.items[queue.items.indexOf(queue.selected)+1],queue.season);
          }catch(ignore){}
          // A playlist failure must not interrupt a video that has already started.
          if(Lampa.Player.playlist)try{Lampa.Player.playlist(playlist);}catch(ignore){
            if(detach)detach();
            if(playlist.length>1)notify('Автоперехід між серіями недоступний');
          }
        }
        if((!ask&&!liteMode()&&!preferMaxQuality())||!isHls(n.url)||Object.keys(available).length)return options(available);
        busy('Перевіряю якість',back,function(request,finish){
          request(n.url,p.base,function(err,body,cause) {
            var hls=inspectHls(err,body,n.url),msg=hls.issue;
            if(msg){
              return finish(function(){
                history[src.site.id]=true;progressState[src.site.id]=msg+' · player_error'+(cause?' · '+cause:'');src.issue=msg;
                if(unavailable)return unavailable(msg);
                if(auto&&view&&!isSeries(card)&&isOn('reserve',true)){
                  attempted[src.site.id]=true;
                  if(nextMatch()||remaining)return advance(function(){nativeFilmFailure(msg);});
                }
                var actions=[entry('Інші джерела',src.site.name,show),entry('Назад','До вибраної картки',back)];
                var next=otherNativeFilm(src);
                if(next)actions.unshift(next);
                menu(msg,actions,back);
              });
            }
            if(hls.ua)ua=true;
            if(!isSeries(card)&&src.nativeInfo){
              src.nativeInfo.audio=!!(src.nativeInfo.audio||ua);
              src.nativeInfo.height=Math.max(src.nativeInfo.height,resolution(topFormat(hls.formats)));
              src.nativeInfo.classHeight=Math.max(src.nativeInfo.classHeight||src.nativeInfo.height,resolution(topFormat(hls.formats,hls.sizes)));
            }
            separateAudio=hls.audio;sizes=hls.sizes;
            finish(function(){options(hls.formats,hls.note);});
          },4500);
        },null,view,function(){play(n.url);});
      }
    }
    if(view){
      view.choose=show;view.edit=edit;view.retry=search;
      view.episodeReplacement=episodeReplacement;
      view.catalogueSeasons=function(current){
        var numbers={};
        if(!isSeries(card)||current&&!seriesCandidate(current))return numbers;
        results.forEach(function(r){
          if(!seriesCandidate(r)||r.issue)return;
          // Counts are ranking hints only. A range does not establish a
          // missing leading season once the player returned only later ones.
          var limit=seasonLimit(card),seen=Object.keys(r.seenSeasons||{}).map(Number);
          var first=seen.length?Math.min.apply(null,seen):0;
          if(current&&r!==current&&idMatch(r,card)!==1){
            if(current.year&&r.year&&current.year!==r.year)return;
            if(current.explicitOriginal&&r.explicitOriginal&&matchTitle(current.alt,true)!==matchTitle(r.alt,true))return;
            var sameOriginal=r.explicitOriginal&&card.original_name&&matchTitle(r.alt,true)===matchTitle(card.original_name,true);
            if(!first&&!r.guide&&!sameOriginal&&!(r.year&&r.year===cardYear)&&
                !(r.season&&current.site.id===r.site.id&&seriesKey(r)===seriesKey(current)))return;
          }
          Object.keys(seasonNumbers(r)).forEach(function(k){
            if(+k>0&&+k<=(limit||999)&&(!first||+k>=first))numbers[k]=true;
          });
        });
        return numbers;
      };
      view.seasonTarget=function(sn){target.season=sn;target.episode=0;};
      view.chooseSeason=function(sn){
        order();
        var rows=results.filter(seriesCandidate).filter(function(r){
          var known=seasonNumbers(r);
          return !!known[sn]||(!Object.keys(known).length&&(!r.total||sn<=r.total));
        }).slice(0,24).map(function(r){
          var known=seasonNumbers(r),declared=known[sn];
          return entry(r.site.name+' · '+r.label,declared?'Сезон '+sn+' · заявлено в каталозі':'Сезон '+sn+' · наявність не підтверджено',function(){
            view.selectEpisode(sn,0);target.season=sn;target.episode=0;loadItem(r);
          });
        });
        rows.push(entry('Усі збіги','Переглянути джерела',show));
        menu(name+' · Сезон '+sn,rows,view.restore);
      };
      view.settings=sources;view.sourceDefaults=sourceDefaults;
    }
    search(false);
  }
  function settings() {
    if(!Lampa.SettingsApi)return;
    var api=Lampa.SettingsApi,componentId='svitlo_beta';
    api.addComponent({component:componentId,name:'Світло UA β',icon:icon});
    function add(param,name,description){api.addParam({component:componentId,param:param,field:{name:name,description:description}});}
    add({name:prefix+'ku_auto',type:'trigger',default:true},'Новинки KinoUkr в автопошуку','Для новинок увімкнено типово. Назву й рік перевіряємо за карткою. Потрібно увімкнути джерело KinoUkr.');
    add({name:prefix+'reserve',type:'trigger',default:true},'Автоматичний резерв','Усі ввімкнені джерела з точним збігом. Дублікати не витрачають спробу. При помилці штатного плеєра до двох запасних адрес того самого відео.');
    add({name:prefix+'play_engine',type:'select',values:{lampa:'Вбудований Lampa',android:'Android'},default:'lampa'},'Плеєр Світло UA',androidPlayerAvailable()?'Android використовує штатний механізм застосунку. Відкладені серії вибирай у картці.':'Android доступний лише в сумісному застосунку Android TV. Тут використовується Lampa.');
    add({name:prefix+'lite_mode',type:'trigger',default:false},'Lite · слабкий телевізор','Два пошукові завдання, менший кеш і зображення, без анімацій, фонових запитів під час перегляду та додаткового порівняння джерел.');
    add({name:prefix+'lite_height',type:'select',values:{'720':'До 720p','1080':'До 1080p'},default:'1080'},'Lite · бажана якість','Вибирає найкращий підтверджений клас якості у цих межах, враховуючи ширину й висоту. Якщо відповідних варіантів немає, збережено Авто. Не є жорстким обмеженням плеєра.');
    add({name:prefix+'quiet_playback',type:'trigger',default:true},'Зупиняти фоновий пошук при перегляді','Не запускати нові фонові запити й підготовку серій після запуску відео. Пошук можна продовжити вручну.');
    add({name:prefix+'no_motion',type:'trigger',default:true},'Вимкнути анімації карток','Без анімацій і збільшення карток при фокусі. Білу рамку збережено.');
    add({name:prefix+'holiday_motion',type:'trigger',default:inBrowser()},'Анімована новорічна іконка','Сніг і м’яке мерехтіння зірки. На Android типово вимкнено; у Lite завжди статична.');
    add({name:prefix+'prepare',type:'trigger',default:true},'Готувати наступну серію UAFlix','Діє лише коли зупинку фонового пошуку вимкнено. Відео завантажується після вибору.');
    add({name:prefix+'web_player',type:'trigger',default:false},'Дозволити вбудований плеєр сайту','Вимкнено типово. У цьому режимі доступні лише штатний плеєр Lampa та вибір іншого джерела.');
    add({name:prefix+'quality_policy',type:'select',values:{max:'Максимальна доступна',adaptive:'Автоматична плеєра'},default:'max'},'Автоматична якість','У звичайному режимі вибирає найвищу підтверджену якість або залишає автоматичний вибір плеєру. Lite має власну межу; обмеження джерела не змінюються.');
    add({name:prefix+'ask',type:'trigger',default:true},'Запитувати якість','Світло UA β '+version+' · Ручний вибір або автоматична якість за налаштуванням.');
    add({name:prefix+'info',type:'button'},'Режим · '+(inBrowser()?'Браузер':'Android TV'),inBrowser()?'Пошукові запити та сторінки обробляє сервер Світло UA β. Відео йде безпосередньо з джерела.':'Прямі запити з пристрою до джерел.');
    if(inBrowser())add({name:prefix+'gateway_host',type:'input',values:'',default:'',placeholder:defaultGateway},'Шлюз вебверсії · домен','Лише власний довірений HTTPS-домен із /v1/catalog. Шлюз отримує назви пошуку та адреси сторінок. Порожнє поле повертає '+defaultGateway);
    add({name:prefix+'collections',type:'trigger',default:true},'Фільмові колекції','Попередні та наступні частини за даними TMDB. У Lite відкриваються за натисканням.');
    add({name:prefix+'tiles',type:'trigger',default:true},'Картки серій','Вимкни, щоб повернути попереднє меню списком.');
    sites.forEach(function(s) {
      add({name:prefix+s.id,type:'trigger',default:s.initial},s.name,s.id==='ku'?'Новинки · kinoukr.tv':s.id==='fm'?'Автопошук карток · '+s.domain:s.id==='kl'?'UAFilm у UAFresh · '+s.domain:'Шукати на '+s.domain);
    });
    sites.forEach(function(s) {
      if(s.id==='ku')return;
      add({name:prefix+'host_'+s.id,type:'input',values:'',default:'',placeholder:s.domain},'Домен · '+s.name,'Лише довірений домен без шляху. Порожнє поле відновить '+s.domain);
    });
  }
  function start() {
    if(started)return;
    $=w.jQuery||w.$;
    if(!$)return;
    function style(id,css){
      var el=$('#'+id);
      if(!el.length)el=$('<style></style>').attr('id',id).appendTo('head');
      el.text(css);
    }
    style('svitlo-holiday-style',holidayStyle);
    syncHolidayMotion();
    // Source choices belong to this channel. Defaults are applied by isOn, never copied at boot.
    var supportsScreen=!!(Lampa.Component && Lampa.Component.add && Lampa.Activity && Lampa.Activity.push);
    if(supportsScreen){
      try{
        style('svitlo-beta-screen-style',screenStyle);
        Lampa.Component.add('svitlo_beta_play',Screen);
      }catch(ignore){supportsScreen=false;}
    }
    fullBus=Lampa.Listener;
    fullCallback=function(e){
      if(!started||w.svitloUaBetaBootOwner!==bootOwner)return;
      if(!e || (e.type!=='complite' && e.type!=='complete') || !e.data || !e.data.movie)return;
      syncHolidayMotion();
      var a=e.object && e.object.activity, root=a && a.render ? $(a.render()):$(document);
      var existing=root.find('.view--svitlo-beta');
      if(existing.length){
        existing.each(function(){
          var el=$(this),prev=el.data('sv-full');
          var data=e.data;
          if(prev&&prev.movie&&String(prev.movie.id)===String(data.movie.id)&&prev.collection&&!data.collection){
            data=$.extend({},data,{collection:prev.collection});
          }
          el.data('sv-full',data);
        });
        return;
      }
      var btn=$('<div class="full-start__button selector view--svitlo-beta">'+icon+'<span>Світло UA β</span></div>');
      btn.data('sv-full',e.data).on('hover:enter',function(ev,ctx){
        ctx=ctx||{};
        var full=btn.data('sv-full')||e.data;
        if(supportsScreen && isOn('tiles',true)){
          Lampa.Activity.push({title:'Світло UA β · '+version,component:'svitlo_beta_play',movie:full.movie,svCollection:full.collection||null,url:'',page:1,svSeason:ctx.season,svEpisode:ctx.episode});
        }else launch(full.movie,ctx);
      });
      var target=root.find('.view--torrent').first();
      if(target.length)target.before(btn);
      else root.find('.buttons--container, .full-start-new__buttons, .full-start__buttons').first().append(btn);
      if((Lampa.Controller.enabled()||{}).name==='full_start')Lampa.Controller.toggle('full_start');
    };
    fullBus.follow('full',fullCallback);
    started=true;
    clearReadyListener();
    // Optional subscriptions and settings must not disable an installed button.
    var storageBus=null,storageCallback=function(e){
      if(started&&w.svitloUaBetaBootOwner===bootOwner&&storageCallback&&e&&(e.name===prefix+'lite_mode'||e.name===prefix+'holiday_motion'))syncHolidayMotion();
    };
    try{
      storageBus=Lampa.Storage&&Lampa.Storage.listener;
      if(storageBus&&typeof storageBus.follow==='function')storageBus.follow('change',storageCallback);
    }catch(ignore){
      detachListener(storageBus,'change',storageCallback);
      storageCallback=null;
    }
    try{settings();}catch(ignore){bootNotice('Не всі налаштування Світло UA β доступні у цій збірці Lampa');}
  }
  function bootNotice(message){
    try{if(Lampa&&Lampa.Noty&&Lampa.Noty.show)Lampa.Noty.show(message);}catch(ignore){}
  }
  function releaseBoot(){
    clearTimeout(bootTimer);bootTimer=null;
    clearReadyListener();
    detachListener(fullBus,'full',fullCallback);fullBus=null;fullCallback=null;
    if(w.svitloUaBetaBootOwner===bootOwner){
      w.svitloUaBetaBoot=false;
      w.svitloUaBetaBootOwner=null;
      w.svitloUaBetaBuild='';
    }
  }
  function boot() {
    if(started||w.svitloUaBetaBootOwner!==bootOwner)return;
    clearTimeout(bootTimer);bootTimer=null;
    Lampa=w.Lampa;
    var listener=Lampa&&Lampa.Listener;
    try{
      if(listener&&typeof listener.follow==='function'&&readyListener!==listener&&!w.appready){
        clearReadyListener();
        readyListener=listener;readySeen=false;
        readyCallback=function onReady(e){
          if(readyCallback===onReady&&e&&e.type==='ready'&&w.svitloUaBetaBootOwner===bootOwner&&w.Lampa&&w.Lampa.Listener===listener){
            readySeen=true;boot();
          }
        };
        listener.follow('app',readyCallback);
      }
      var ready=listener&&typeof listener.follow==='function'&&Lampa.Storage&&
        typeof Lampa.Storage.get==='function'&&Lampa.Controller&&
        typeof Lampa.Controller.enabled==='function'&&typeof (w.jQuery||w.$)==='function';
      if(ready&&(w.appready||readySeen)){start();if(started)return;}
    }catch(ignore){
      // Remove a partially registered listener where supported. Ownership
      // still makes legacy callbacks inert if remove() is unavailable.
      releaseBoot();
      bootNotice('Світло UA β не вдалося ініціалізувати. Перезапусти застосунок або повторно завантаж плагін.');
      return;
    }
    if(++tries<120){bootTimer=setTimeout(boot,250);return;}
    releaseBoot();
    bootNotice('Світло UA β: Lampa не завершила ініціалізацію. Повторно завантаж плагін після запуску.');
  }
  boot();
})(window);
