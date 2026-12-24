/* Світло UA 2.4.4 – незалежний мультиплагін для Lampa / Android TV.
 * MIT License. Copyright (c) 2026 Svitlo UA contributors.
 * Only public HTML and plain media metadata. Never execute source scripts.
 */
(function (w) {
  'use strict';
  var Lampa, $, tries = 0, started = false, prefix = 'svitlo_ua_', version = '2.4.4';
  // An earlier installation can win the race when two URLs are enabled.
  if (w.svitloUaBoot) {
    if(w.svitloUaBuild!==version && !w.svitloUaWarned && w.Lampa && w.Lampa.Noty && w.Lampa.Noty.show){
      w.svitloUaWarned=true;
      w.Lampa.Noty.show('Світло UA · активна інша версія. Залиш одну адресу в розширеннях і перезапусти Lampa.');
    }
    return;
  }
  w.svitloUaBoot = true;
  w.svitloUaBuild = version;
  var icon = '<svg viewBox="0 0 32 32" width="32" height="32" xmlns="http://www.w3.org/2000/svg"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="2.5"/><path fill="currentColor" d="M12 8.5v15l12-7.5z"/></svg>';
  var sites = [
    ['us','UASerials','uaserials.my','a.short-img, a.short-item, a.short-link'],
    ['en','Енеїда','eneyida.tv','a.short_title, .short_title a'],
    ['kl','Klon UA','klonua.com','a.card-link__style, a.short-title'],
    ['kt','KinoTron','kinotron.tv','a.th-in, .th-title a'],
    ['au','AnimeUA','animeua.club','a.info, .info-title a'],
    ['uf','UAFlix','uafix.net','a.sres-wrap, .sres-text a',true],
    ['at','AniTube','anitube.in.ua','.title2 a, .news_title a',false],
    ['uk','UAKino','uakino.best','a.movie-title, .movie-title a, a.movie-img, .movie-item a[href]',false],
    ['ua','UAFilm','uafilm.online','a[href^="/movie/"]',true],
    ['fm','Filmix','filmix.gg','article.shortstory h2.name a',true]
  ].map(function (a,i) { return {id:a[0],name:a[1],domain:a[2],selector:a[3],initial:a[4]!==false,order:i}; });
  function get(k,d) {return Lampa.Storage.get(prefix+k,d);}
  function put(k,v) {Lampa.Storage.set(prefix+k,v);}
  function isOn(k,d) {return !/^(false|0|off|no)$/i.test(String(get(k,d?'true':'false')));}
  function clean(s) {return String(s||'').replace(/<[^>]*>/g,' ').replace(/[<>\x00-\x1f\x7f{}]/g,' ').replace(/\s+/g,' ').trim().slice(0,180);}
  function norm(s) {return clean(s).toLowerCase().replace(/[’‘'ʼ]/g,'').replace(/[^a-zа-яёіїєґ0-9]+/gi,' ').trim();}
  function find(re,s) {var m=re.exec(s||'');return m ? m[1] : '';}
  function year(s) {return find(/(?:^|\D)((?:19|20)\d{2})(?!\d)/,s);}
  function host(s) {
    var d=String(get('host_'+s.id,'')||s.domain).trim().toLowerCase().replace(/^https:\/\//,'').replace(/\/+$/,'');
    return /^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,24}$/.test(d) ? d : '';
  }
  function url(raw,base) {
    if (!raw || typeof raw!=='string' || raw.length>4096) return '';
    var v=raw.trim().replace(/&amp;/g,'&');
    if (!v || /[\s<>"'\\\x00-\x1f]/.test(v)) return '';
    try {
      var u=new w.URL(v,base);
      if (u.protocol!=='https:' || u.username || u.password || u.port || !/^(?:[a-z0-9-]+\.)+[a-z]{2,24}$/i.test(u.hostname)) return '';
      return u.href;
    } catch(e) {return '';}
  }
  function domain(u) {return find(/^https:\/\/([^/]+)/i,u).replace(/^www\./,'');}
  function allowed(u,base) {return u && domain(u)===domain(base);}
  function doc(text) {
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
  function uaResults(site,base,body){
    var list=[],seen={};
    each(doc(body),'a[href^="/movie/"]',function(a){
      var path=a.getAttribute('href');
      if(!/^\/movie\/[a-z0-9-]{1,180}$/.test(path)||seen[path]||list.length>=24)return;
      var label=txt(a,'h3')||clean((a.querySelector('img')||{}).title);
      if(!label)return;
      seen[path]=true;
      list.push({site:site,label:label,alt:'',href:base+path.slice(1),year:year(txt(a).replace(label,'')),season:''});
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
  function filmixResults(site,base,body){
    var posts=JSON.parse(body).posts,seen={},list=[];
    if(!Array.isArray(posts))throw new Error('format');
    posts.slice(0,20).forEach(function(x){
      if(!x)return;
      var link=url(x.link,base),title=clean(x.title||x.original_name);
      if(!title||!allowed(link,base)||!/^https:\/\/[^/]+\/(?:[a-z0-9-]+\/){0,3}\d+-[a-z0-9_-]+\.html$/i.test(link)||seen[link])return;
      seen[link]=true;
      list.push({site:site,href:link,label:title,year:year(x.year),alt:clean(x.original_name),season:''});
    });
    return list;
  }
  function parseResults(s,base,text) {
    if(s.id==='ua')return uaResults(s,base,text);
    var root=doc(text), block=root.querySelector('#dle-content')||root, out=[], seen={};
    function read(a) {
      var href=url(a.getAttribute('href'),base);
      if (!allowed(href,base) || !/(?:\/\d+-[^/?#]+\.html|\/[a-z-]+\/[a-z0-9-]+\/)$/i.test(href) ||
          /\/(?:page|xfsearch|tags|user|year|genre|category)\//i.test(href) || seen[href] || out.length>=24) return;
      var img=a.querySelector('img'), par=a.parentNode, next=a.nextElementSibling;
      var label=txt(a,'.th-title,.info-title,.card-link__text,h2,h3,.movie-title') ||
          (img && clean(img.getAttribute('alt'))) || txt(a) || clean(a.getAttribute('title'));
      label=label.replace(/^(?:постер до|дивитися)\s+/i,'').replace(/\s+онлайн.*$/i,'');
      if (!label || label.length>155 || /^(?:додано|дивитися|докладніше|детальніше)$/i.test(label)) return;
      var info=txt(a,'.th-subtitle,.short-label,.short_subtitle,.info-original.--opacity,.th-episode')+' '+(next?txt(next):'');
      if(s.id==='kl' && par && par.nextElementSibling)info+=' '+txt(par.nextElementSibling);
      var yr=year(info)||year(label)||year(href.replace(/^.*?\/\d+-/,''));
      var range=find(/(\d{1,2}\s*[-–]\s*\d{1,2})\s*сезон/i,info+' '+label);
      var sn=find(/(?:sezon|season)[- ]?(\d{1,2})/i,href)||(range?'':find(/(\d{1,2})\s*сезон/i,info+' '+label));
      var alt=par && par.querySelector ? txt(par,'.th-title-oname,.short_subtitle') : '';
      seen[href]=true;
      out.push({site:s,href:href,label:label,year:yr,season:sn,range:sn?null:range,alt:alt});
    }
    each(block,s.selector,read);
    if(!out.length && block!==root) each(block,'a[href]',read);
    return out;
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
    if(!canonical||url(canonical.getAttribute('href'),r.href)!==r.href)return false;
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
        if(err)return finish(site,err,[]);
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
  function rank(r,q,card) {
    var names=[q,card.title,card.name,card.original_title,card.original_name].map(norm).filter(Boolean);
    var score=0, cy=year(card.release_date||card.first_air_date||card.year);
    (r.label+' / '+r.alt).split(/\s+\/\s+|•/).forEach(function(part) {
      var key=norm(part);
      names.forEach(function(n) {
        if(key===n) score=Math.max(score,100);
        else if(key.indexOf(n+' ')===0) score=Math.max(score,65);
        else if(key.indexOf(n)!==-1) score=Math.max(score,45);
      });
    });
    if(!score)return 0;
    if(cy && r.year) score+=r.year===cy?25:-16;
    if(r.season) score+=(card.first_air_date||card.original_name?5:-15);
    // Prefer catalogue providers with browser-compatible HLS for equally matched titles.
    if(inBrowser() && score>=75 && (r.site.id==='us' || r.site.id==='en'))score+=34;
    return score;
  }
  // Restrict embedded players to known HTTPS hosts. Do not load ads, scripts or arbitrary iframes.
  var players=['hdvbua.pro','ashdi.vip','zetvideo.net','tortuga.wtf','ashdi.com','hdvbua.com'];
  function frames(root,base) {
    var list=[];
    each(root,'iframe,video,video source,[data-player],[data-video]',function(el) {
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
    return u && /\.(?:m3u8|mp4|webm)(?:[?#]|$)/i.test(u) ? u : '';
  }
  function tree(data,base) {
    var count=0;
    function walk(v,level) {
      if(!v || level>7 || ++count>2500) return [];
      if(Array.isArray(v)) {
        var out=[];
        v.slice(0,750).forEach(function(x){var group=walk(x,level+1);if(group.length)out=out.concat(group);});
        return out;
      }
      if(typeof v==='object') {
        var label=clean(v.title||v.name), inner=walk(v.folder||v.file||v.url,level+1);
        if(!inner.length) return [];
        if(v.folder || inner.length>1) return [{label:label||'Варіанти',nodes:inner}];
        if(label) inner[0].label=label;
        if(typeof v.poster==='string'){var poster=url(v.poster,base);if(poster&&(/(^|\.)(ashdi\.vip|hdvbua\.pro|zetvideo\.net)$/.test(domain(poster))||allowed(poster,base)))inner[0].poster=poster;}
        return inner;
      }
      if(typeof v!=='string')return [];
      var formats={},first='',chunks=v.split(/,(?=\s*\[)/);
      chunks.forEach(function(x) {
        var format=find(/^\s*\[([^\]]+)\]/,x);
        var u=mediaUrl(x.replace(/^\s*\[[^\]]+\]/,'').trim().split(' or ')[0],base);
        if(!u)return;
        if(!first)first=u;
        if(/^\d{3,4}p?$/i.test(format))formats[parseInt(format,10)+'p']=u;
      });
      return first?[{label:'Відтворити',url:first,formats:formats}]:[];
    }
    return walk(data,0);
  }
  function readPlayer(html,base) {
    var candidates=fileData(html),nodes=[],i;
    for(i=0;i<candidates.length;i++) {
      nodes=tree(candidates[i],base);
      if(nodes.length)return nodes;
    }
    return nodes;
  }
  function variants(hls,base) {
    var rows=hls.split(/\r?\n/),out={},res='';
    rows.forEach(function(line){
      line=line.trim();
      if(/^#EXT-X-STREAM-INF:/i.test(line)) res=find(/RESOLUTION=\d+x(\d{3,4})/i,line);
      else if(res && line && line.charAt(0)!=='#') {
        var u=mediaUrl(line,base);
        if(u)out[res+'p']=u;
        res='';
      }
    });
    return out;
  }
  function entry(title,subtitle,run) {return {title:clean(title),subtitle:clean(subtitle),run:run};}
  function menu(title,items,back) {
    Lampa.Select.show({title:clean(title),items:items,onBack:back,onSelect:function(it){if(it && it.run)it.run();}});
  }
  function notify(t) {if(Lampa.Noty)Lampa.Noty.show(clean(t));}
  function openPage(u) {
    if(Lampa.Android && Lampa.Android.openBrowser && w.AndroidJS && w.AndroidJS.openBrowser) Lampa.Android.openBrowser(u);
    else w.open(u,'_blank','noopener,noreferrer');
  }
  // Own a single loading menu. Back invalidates every outstanding callback.
  function inBrowser(){
    return !(w.AndroidJS && typeof w.AndroidJS.httpReq==='function' && (!Lampa.Platform || !Lampa.Platform.is || Lampa.Platform.is('android')));
  }
  function catalogRequest(u,ref) {
    var h=domain(u),catalog=sites.some(function(s){return h===s.domain;});
    if(!catalog && players.indexOf(h)<0)return u;
    var path=u.replace(/^https:\/\/[^/]+/i,'');
    var route='https://svua.tiledpond32.chatgpt.site/v1/catalog?site='+encodeURIComponent(h);
    if(h==='ashdi.vip' && /^https:\/\/uafilm\.online\/movie\/[a-z0-9-]+$/.test(ref)){
      return catalogRequest(ref,'')+'&embed='+encodeURIComponent(u);
    }
    if(h==='uafilm.online' && path.indexOf('/search?q=')===0)return route+'&title='+path.slice(10);
    if(h==='filmix.gg' && path.indexOf('/api/v2/suggestions?search_word=')===0)return route+'&title='+path.split('search_word=')[1];
    if(catalog && path.indexOf('/index.php?do=search&subaction=search&story=')===0)return route+'&title='+path.split('story=')[1];
    return route+'&path='+encodeURIComponent(path);
  }
  function busy(title,back,task,view) {
    var active=true,pending=[],button=entry('Скасувати','Повернутися назад',cancel);
    function stop() {
      active=false;
      if(view && view.busyStop===stop)view.busyStop=null;
      pending.forEach(function(x){clearTimeout(x.timer);if(x.net.clear)x.net.clear();else if(x.net.abort && x.net.readyState!==4)x.net.abort();});
      pending=[];
    }
    function cancel(){if(active){stop();back();}}
    function finish(cb) {
      if(!active)return;
      stop();
      if(view){if(view.available())cb();return;}
      if(Lampa.Select.opened && !Lampa.Select.opened())return;
      Lampa.Select.hide();cb();
    }
    function request(u,ref,cb) {
      if(!active)return;
      var web=inBrowser(),net=web ? new w.XMLHttpRequest() : new Lampa.Reguest(),sent=false,token={net:net},ms=(domain(u)==='zetvideo.net'||domain(u)==='ashdi.vip')?18000:(web?12000:8500);
      pending.push(token);
      function done(err,raw) {
        if(!active||sent)return;
        sent=true; clearTimeout(token.timer);
        if(typeof raw!=='string')raw='';
        if(raw.length>3500000)err='Завелика відповідь';
        if(!err && /<title>\s*404 Not Found/i.test(raw))err='Плеєр повернув 404';
        if(!err && /<title>\s*(Just a moment|Access denied|Attention Required|403 Forbidden)/i.test(raw))err='Сайт обмежив доступ';
        if(!err && !raw.trim())err='Порожня відповідь';
        cb(err,err?'':raw);
      }
      token.timer=setTimeout(function(){done('Тайм-аут');},ms+400);
      try{
        if(web){
          // Media goes directly to the player host. Never forward account data or arbitrary URLs.
          var reqURL=mediaUrl(u,u)?u:catalogRequest(u,ref);
          net.open('GET',reqURL,true);
          net.timeout=ms;
          net.withCredentials=false;
          net.onload=function(){
            if(net.status===200)done('',net.responseText);
            else done(net.status===422?'Інший формат плеєра':'HTTP '+net.status);
          };
          net.onerror=function(){done('Мережева помилка браузера');};
          net.ontimeout=function(){done('Тайм-аут');};
          net.send(null);
          return;
        }
        net.timeout(ms);
        var headers={'Accept-Language':'uk-UA,uk;q=0.9,en;q=0.7'};
        if(ref)headers.Referer=ref;
        net[typeof net['native']==='function'?'native':'silent'](u,function(x){done('',x);},function(e){
          done(e&&Number(e.status)?'HTTP '+Number(e.status):'Мережа або обмеження сайту');
        },false,{dataType:'text',headers:headers});
      }catch(e){if(sent)throw e;done('Помилка запиту');}
    }
    if(view){if(view.busyStop)view.busyStop();view.busyStop=stop;view.loading(title,cancel);}
    else menu(title,[button],cancel);
    task(request,finish);
  }
  var screenStyle=".sv-screen{box-sizing:border-box;position:relative;width:100%;height:90vh;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;background:#0a0e14;color:#f8fafc;padding:0 3.15vw 5vw;font-size:1.17vw;line-height:1.28;touch-action:pan-y}\n.sv-screen *{box-sizing:border-box}\n.sv-screen::-webkit-scrollbar,.sv-tabs::-webkit-scrollbar{display:none}\n.sv-banner{position:relative;display:flex;align-items:center;margin:0 -3.15vw;padding:1.45em 3.15vw 1.05em;min-height:10.1em;background:linear-gradient(110deg,#141f2b,#243a4b)}\n.sv-art,.sv-shade{position:absolute;right:0;top:0;height:100%;width:100%;object-fit:cover;object-position:50% 34%}\n.sv-art{width:65%}\n.sv-shade{background:linear-gradient(90deg,#101722 0%,#101722 35%,rgba(16,23,34,.77) 53%,rgba(10,14,20,.04) 86%),linear-gradient(0deg,#0a0e14,rgba(10,14,20,0) 64%)}\n.sv-banner:after{content:\"\";position:absolute;left:0;right:0;bottom:0;height:38%;background:linear-gradient(0deg,#0a0e14,rgba(10,14,20,0));pointer-events:none}\n.sv-poster{width:5.28em;height:7.92em;flex-shrink:0;border-radius:.5em;object-fit:cover;box-shadow:0 .35em 1em #0006;margin-right:1.35em}\n.sv-poster,.sv-copy{position:relative;z-index:1}\n.sv-copy{max-width:58%;min-width:0}\n.sv-title,.sv-line,.sv-meta,.sv-name,.sv-btn span{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}\n.sv-title{font-size:2.12em;line-height:1.16;font-weight:750;letter-spacing:-.025em}\n.sv-line{color:#d1dbe7;font-size:1em;margin:.24em 0 .44em}\n.sv-rating{color:#ffcf60;font-weight:700;margin-right:.9em}\n.sv-summary{font-size:.95em;line-height:1.38;color:#b7c2d0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-height:2.76em}\n.sv-row{display:flex;align-items:center}\n.sv-actions{padding:.35em 0 .67em;flex-wrap:wrap}\n.sv-btn{display:inline-flex;align-items:center;justify-content:center;min-height:2.28em;line-height:1.18;padding:.46em 1em;margin:0 .62em .3em 0;border-radius:2em;font-weight:550;cursor:pointer;background:#222a36;color:#eef3fa;max-width:100%}\n.sv-actions .sv-btn{max-width:37%}\n.sv-btn svg{width:1.15em;height:1.15em;margin-right:.5em;flex-shrink:0}\n.sv-btn.sv-opts{margin-left:auto;margin-right:0;background:#19212c;color:#d6dfeb}\n.sv-btn.sv-resume{background:#ffcf60;color:#12171e;font-weight:700}\n.sv-btn.focus,.sv-btn:hover{background:#fff;color:#0c1118;box-shadow:0 0 0 .13em #fff}\n.sv-seasons{display:flex;align-items:center;margin-bottom:.73em;border-bottom:1px solid #ffffff21}\n.sv-seasons:empty{display:none}\n.sv-tabs{min-width:0;overflow-x:auto;scrollbar-width:none;flex:1}\n.sv-tabs .sv-btn{position:relative;flex-shrink:0;background:none;border-radius:.46em .46em 0 0;font-size:1.07em;font-weight:600;padding:.45em .86em .63em;margin:0 .26em 0 0;color:#adb9c9;white-space:nowrap}\n.sv-tabs .sv-btn.sv-on{color:#ffcf60}\n.sv-tabs .sv-btn.sv-on:after{content:\"\";position:absolute;bottom:0;left:.5em;right:.5em;height:.16em;border-radius:.18em;background:#ffcf60}\n.sv-tabs .sv-btn.focus,.sv-tabs .sv-btn:hover{box-shadow:none;background:#fff;color:#111923}\n.sv-count{font-size:.96em;flex-shrink:0;padding:0 0 .2em 1.2em;color:#bdc8d7}\n.sv-grid{display:flex;flex-wrap:wrap;margin:0 -.73vw}\n.sv-tile{display:block;position:relative;width:25%;padding:.56vw .73vw .98vw;cursor:pointer;color:#f7f9fd}\n.sv-cut{position:relative;overflow:hidden;padding-bottom:56.25%;background:linear-gradient(135deg,#314558,#17212e);border-radius:.78em;transition:transform .13s ease}\n.sv-cut img,.sv-fade{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover}\n.sv-fade{background:linear-gradient(15deg,rgba(0,0,0,.8),transparent 56%)}\n.sv-tile.focus .sv-cut,.sv-tile:hover .sv-cut{box-shadow:0 0 0 .21em #fff,0 .4em 1em #0006;transform:scale(1.035);z-index:1}\n.sv-num{position:absolute;bottom:.25em;left:.47em;font-size:1.96em;font-weight:750;line-height:1.1;text-shadow:0 1px 5px #0009}\n.sv-play,.sv-done{position:absolute;border-radius:50%;display:flex;align-items:center;justify-content:center}\n.sv-play{right:.84em;bottom:.84em;background:#ffcf60;color:#111820;width:2.14em;height:2.14em;display:none}\n.sv-play svg{width:1.2em;height:1.2em}\n.sv-tile.focus .sv-play,.sv-tile:hover .sv-play{display:flex}\n.sv-done{top:.7em;right:.7em;width:1.62em;height:1.62em;background:#10161fdb;color:#fff}\n.sv-done svg{width:1.1em;height:1.1em}\n.sv-name{margin-top:.66em;font-size:1.09em;font-weight:650;line-height:1.25}\n.sv-meta{margin-top:.15em;font-size:.91em;color:#acb9ca}\n.sv-progress{position:absolute;height:.21em;bottom:0;left:0;width:100%;background:#ffffff55}\n.sv-read{height:100%;background:#ffcf60}\n.sv-note{margin:.4em 0 1em;color:#bdcee2;font-size:1em}\n.sv-note:empty{display:none}\n.sv-screen.sv-loading .sv-note:before{content:\"\";display:inline-block;width:.54em;height:.54em;border-radius:50%;background:#ffcf60;vertical-align:.08em;margin-right:.6em}\n@media(max-aspect-ratio:6/5){.sv-screen{font-size:2.1vw;padding-bottom:10vw}.sv-tile{width:50%;padding:1.1vw .95vw 2vw}.sv-copy{max-width:75%}.sv-actions .sv-btn{max-width:65%}.sv-art{opacity:.5}.sv-count{padding-left:.5em}.sv-tabs .sv-btn{padding-left:.6em;padding-right:.6em}}\n@media(max-width:650px) and (orientation:portrait){.sv-screen{font-size:3.62vw}.sv-poster{width:4.5em;height:6.75em;margin-right:.9em}.sv-title{font-size:1.5em}.sv-banner{min-height:8em;padding-top:1em}.sv-actions .sv-btn{font-size:.92em;margin-bottom:.5em}.sv-tabs .sv-btn{font-size:1em}.sv-meta{font-size:.88em}.sv-actions .sv-btn.sv-opts{margin-left:0}.sv-num{font-size:1.6em}.sv-count{font-size:.86em}.sv-play{font-size:.82em}}\n@media(prefers-reduced-motion:reduce){.sv-cut{transition:none}}\n";
  // Public episode pages indexed from the three UAFlix season listings on 2026-12-23.
  // Page, thumbnail and publisher iframe. Resolve playback only after explicit episode selection.
  var publicIndex={'85021':{"1":{"8":["https://uafix.net/serials/bandi-londona/season-01-episode-08/","/uploads/posts/2025-02/1738664874_633209.jpg","https://zetvideo.net/vod/11560"],"7":["https://uafix.net/serials/bandi-londona/season-01-episode-07/","/uploads/posts/2025-02/1738664795_633208.jpg","https://zetvideo.net/vod/11559"],"6":["https://uafix.net/serials/bandi-londona/season-01-episode-06/","/uploads/posts/2025-02/1738664803_633205.jpg","https://zetvideo.net/vod/11558"],"5":["https://uafix.net/serials/bandi-londona/season-01-episode-05/","/uploads/posts/2025-02/1738664823_633203.jpg","https://zetvideo.net/vod/11557"],"4":["https://uafix.net/serials/bandi-londona/season-01-episode-04/","/uploads/posts/2025-02/1738664762_633198.jpg","https://zetvideo.net/vod/11556"],"3":["https://uafix.net/serials/bandi-londona/season-01-episode-03/","/uploads/posts/2025-02/1738664788_633195.jpg","https://zetvideo.net/vod/11555"],"2":["https://uafix.net/serials/bandi-londona/season-01-episode-02/","/uploads/posts/2025-02/1738664686_633192.jpg","https://zetvideo.net/vod/11554"],"1":["https://uafix.net/serials/bandi-londona/season-01-episode-01/","/uploads/posts/2025-02/1738664446_633190.jpg","https://zetvideo.net/vod/11553"]},"2":{"8":["https://uafix.net/serials/bandi-londona/season-02-episode-08/","/uploads/posts/2025-02/1738665270_1068245.jpg","https://zetvideo.net/vod/12148"],"7":["https://uafix.net/serials/bandi-londona/season-02-episode-07/","/uploads/posts/2025-02/1738665255_1068244.jpg","https://zetvideo.net/vod/12147"],"6":["https://uafix.net/serials/bandi-londona/season-02-episode-06/","/uploads/posts/2025-02/1738665196_1068243.jpg","https://zetvideo.net/vod/12139"],"5":["https://uafix.net/serials/bandi-londona/season-02-episode-05/","/uploads/posts/2025-02/1738665213_1068242.jpg","https://zetvideo.net/vod/12138"],"4":["https://uafix.net/serials/bandi-londona/season-02-episode-04/","/uploads/posts/2025-02/1738665171_1068241.jpg","https://zetvideo.net/vod/11564"],"3":["https://uafix.net/serials/bandi-londona/season-02-episode-03/","/uploads/posts/2025-02/1738665187_1068240.jpg","https://zetvideo.net/vod/11563"],"2":["https://uafix.net/serials/bandi-londona/season-02-episode-02/","/uploads/posts/2025-02/1738665135_1068239.jpg","https://zetvideo.net/vod/11562"],"1":["https://uafix.net/serials/bandi-londona/season-02-episode-01/","/uploads/posts/2025-02/1738665123_633210.jpg","https://zetvideo.net/vod/11561"]},"3":{"8":["https://uafix.net/serials/bandi-londona/season-03-episode-08/","/uploads/posts/2025-03/1742916946_bandi-londona-3-sezon-8-serija.jpg","https://zetvideo.net/vod/13210"],"7":["https://uafix.net/serials/bandi-londona/season-03-episode-07/","/uploads/posts/2025-03/1742916888_bandi-londona-3-sezon-7-serija.jpg","https://zetvideo.net/vod/13209"],"6":["https://uafix.net/serials/bandi-londona/season-03-episode-06/","/uploads/posts/2025-03/1742916863_bandi-londona-3-sezon-6-serija.jpg","https://zetvideo.net/vod/13208"],"5":["https://uafix.net/serials/bandi-londona/season-03-episode-05/","/uploads/posts/2025-03/1742916815_bandi-londona-3-sezon-5-serija.jpg","https://zetvideo.net/vod/13207"],"4":["https://uafix.net/serials/bandi-londona/season-03-episode-04/","/uploads/posts/2025-03/1742808137_bandi-londona-3-sezon-4-serija.jpg","https://zetvideo.net/vod/13206"],"3":["https://uafix.net/serials/bandi-londona/season-03-episode-03/","/uploads/posts/2025-03/1742724666_bandi-londona-3-sezon-3-serija.jpg","https://zetvideo.net/vod/13099"],"2":["https://uafix.net/serials/bandi-londona/season-03-episode-02/","/uploads/posts/2025-03/1742677936_bandi-londona-3-sezon-2-serija.jpg","https://zetvideo.net/vod/13098"],"1":["https://uafix.net/serials/bandi-londona/season-03-episode-01/","/uploads/posts/2025-03/1742677734_bandi-londona-3-sezon-1-serija.jpg","https://zetvideo.net/vod/13095"]}}};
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
  function imagePath(path,size){
    if(!path||typeof path!=='string')return '';
    if(/^https?:\/\//i.test(path))return path;
    if(!/^\/[\w.\/-]+$/.test(path))return '';
    try{if(Lampa.TMDB && Lampa.TMDB.image)return Lampa.TMDB.image('t/p/'+size+path);}catch(ignore){}
    return 'https://image.tmdb.org/t/p/'+size+path;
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
  function playerWindow(view,u,label,back){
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
    Lampa.Controller.add('svitlo_frame',{
      toggle:function(){Lampa.Controller.collectionSet(wrap);Lampa.Controller.collectionFocus(close[0],wrap);},
      left:function(){Lampa.Controller.collectionFocus(close[0],wrap);},
      right:function(){Lampa.Controller.collectionFocus(focus[0],wrap);},
      down:enter,back:function(){leaveWindow(false);}
    });
    Lampa.Controller.toggle('svitlo_frame');
    frame.attr('src',u);
  }
  function episodePlayer(view,x,sn,restore,cardName,send){
    var label=cardName+' · Сезон '+sn+' · Серія '+x.num;
    var player=isUaPlayer(x.embed)?x.embed:'';
    function alternatives(reason){
      if(!view.available())return;
      var opts=[];
      if(player)opts.push(entry('Спробувати плеєр тут','ZetVideo · усередині Lampa. Доступ залежить від джерела.',function(){
        playerWindow(view,player,label,function(){restore();});
      }));
      opts.push(entry('Інші джерела','Повернутися до вибору джерела',view.choose));
      opts.push(entry('Відкрити сторінку серії','UAFlix · окремо в браузері',function(){restore();openPage(x.web);}));
      opts.push(entry('Назад до серій','',restore));
      var message=reason==='HTTP 403'?'UAFlix · серія '+x.num+' · доступ обмежено (HTTP 403)':
        reason==='HTTP 404'?'UAFlix · серія '+x.num+' · сторінку не знайдено (HTTP 404)':'Немає прямого потоку · '+reason;
      menu(message,opts,restore);
    }
    function publish(u,nodes){
      var items=[];
      function scan(list,voice){
        list.forEach(function(n){
          if(n.nodes){
            if(/сезон|season/i.test(n.label) && +find(/(\d+)/,n.label)!==sn)return;
            scan(n.nodes,voice.concat(n.label));
          }else if(n.url){
            if(/серія|episode|серия/i.test(n.label) && +find(/(\d+)/,n.label)!==x.num)return;
            if(/трейлер|trailer/i.test(n.label+' '+n.url))return;
            items.push({n:n,voice:voice.concat(n.label).join(' · ')});
          }
        });
      }
      scan(nodes,[]);
      if(!items.length)return alternatives('UAFlix');
      function run(it){
        var leaf={url:it.n.url,formats:it.n.formats||{},label:'Серія '+x.num};
        send({base:u},leaf,[leaf],['Сезон '+sn],restore,{site:sites[5],href:x.web,label:cardName,season:sn});
      }
      if(items.length===1)return run(items[0]);
      menu(label,items.map(function(it){return entry(it.voice,'UAFlix',function(){run(it);});}),restore);
    }
    busy('UAFlix · перевіряю серію '+x.num,restore,function(request,finish){
      function read(u){
        if(!isUaPlayer(u))return finish(function(){alternatives('плеєр відсутній');});
        player=u;
        // Match the published cross-origin iframe navigation for this episode.
        var parent=/^https:\/\/uafix\.net\/serials\/[a-z0-9-]+\/season-\d+-episode-\d+\/$/.test(x.web)?'https://uafix.net/':'';
        request(u,parent,function(err,body){
          var nodes=[];
          if(!err)try{nodes=readPlayer(body,u);}catch(ignore){}
          finish(function(){
            if(!view.available())return;
            if(nodes.length)publish(u,nodes);
            else alternatives(err||'плеєр сайту');
          });
        });
      }
      if(player && inBrowser())return read(player);
      request(x.web,'',function(err,body){
        var src='';
        if(!err)try{src=frames(doc(body),x.web).filter(isUaPlayer)[0];}catch(ignore){}
        if(src||player)return read(src||player);
        finish(function(){alternatives(err||'немає плеєра');});
      });
    });
  }
  function Screen(obj){
    var self=this,card=obj.movie||{},alive=true,running=false,initiated=false,last=null;
    var root=$('<div class="sv-screen"></div>'),refreshProgress=false;
    var hero=$('<div class="sv-banner"><img class="sv-art" alt=""><div class="sv-shade"></div><img class="sv-poster" alt=""><div class="sv-copy"><div class="sv-title"></div><div class="sv-line"></div><div class="sv-summary"></div></div></div>').appendTo(root);
    var actions=$('<div class="sv-row sv-actions"></div>').appendTo(root);
    var tray=$('<div class="sv-seasons"></div>').appendTo(root).hide();
    var tabs=$('<div class="sv-row sv-tabs"></div>').appendTo(tray);
    var count=$('<div class="sv-count"></div>').appendTo(tray);
    var note=$('<div class="sv-note" role="status"></div>').appendTo(root),grid=$('<div class="sv-grid"></div>').appendTo(root);
    var selected=Number(obj.svSeason)||Number(get('season_'+card.id,0))||1,chosen='',wanted=Number(obj.svEpisode)||0;
    var groups={},info={},series=!!(card.original_name||card.first_air_date||card.seasons||card.media_type==='tv');
    var page=null,channel=null,returnTile=null,backdrop=imagePath(card.backdrop_path,'w1280');
    var external=episodeIndex(card),extEnabled=function(){return !!external && isOn('uf',true) && (page && page.site.id==='uf'||host(sites[5])==='uafix.net');};
    var key='season_'+card.id;
    function timelineUpdate(e){
      if(!alive||!series||!e||!e.data)return;
      refreshProgress=true;
    }
    this.busyStop=null;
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
      var box=root[0].getBoundingClientRect(),item=el.getBoundingClientRect(),pad=w.innerWidth*.018;
      if($(el).hasClass('sv-btn')){
        root[0].scrollTop=0;
        if(el.parentNode===tabs[0]){
          var bounds=tabs[0].getBoundingClientRect();
          if(item.right>bounds.right)tabs[0].scrollLeft+=item.right-bounds.right+8;
          if(item.left<bounds.left)tabs[0].scrollLeft-=bounds.left-item.left+8;
        }
      }
      else if(el.offsetTop+el.offsetHeight<box.height-pad)root[0].scrollTop=0;
      else if(item.bottom>box.bottom-pad)root[0].scrollTop+=item.bottom-box.bottom+pad;
      else if(item.top<box.top+pad)root[0].scrollTop-=box.top-item.top+pad;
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
    function infoLine(){
      var line=hero.find('.sv-line').empty(),rating=Number(card.vote_average);
      if(rating>0 && rating<=10)$('<span class="sv-rating"></span>').text('★ '+rating.toFixed(1)).appendTo(line);
      var title=card.original_name||card.original_title||'',genres=(card.genres||[]);
      var fields=[norm(title)===norm(card.name||card.title)?'':title,year(card.first_air_date||card.release_date||card.year)];
      if(Array.isArray(genres))genres.slice(0,2).forEach(function(g){if(g&&g.name)fields.push(clean(g.name));});
      $('<span></span>').text(fields.filter(Boolean).join('  ·  ')).appendTo(line);
    }
    function controls(sourceName,voices,externalLink){
      root.removeClass('sv-loading');actions.empty();infoLine();
      action('Джерело · '+(sourceName||'Вибрати'),'stack','sv-source',function(){if(self.choose)self.choose();});
      if(voices&&voices.length>1){
        action(channel.title,'voice','sv-voice',function(){
          menu('Озвучення та плеєри',voices.map(function(g){
            var o=entry(g.title,g.items.length+(series?' сер.':' вар.'),function(){chosen=g.title;draw();});
            o.selected=g===channel;return o;
          }),restore);
        });
      }
      action('Ще','more','sv-opts',function(){
        var opts=[],href=externalLink||(page&&page.href);
        if(self.retry)opts.push(entry('Оновити джерела','Повторити пошук',self.retry));
        if(self.settings)opts.push(entry('Джерела й діагностика','Світло UA '+version,self.settings));
        if(self.edit)opts.push(entry('Змінити запит','Пошук за іншою назвою',self.edit));
        if(href)opts.push(entry('Відкрити сайт',domain(href),function(){restore();openPage(href);}));
        menu('Ще',opts,restore);
      });
    }
    function episodeCount(n){
      var t=n%100,d=n%10;
      return n+' '+(t>=11&&t<=14?'серій':d===1?'серія':d>=2&&d<=4?'серії':'серій');
    }
    function progress(){
      refreshProgress=false;
      if(!alive||!series||!card.id||!grid.children().length)return;
      var next=null,old=actions.find('.sv-resume'),previous=last;
      if(!Lampa.Timeline||!Lampa.Timeline.view||!Lampa.Utils||!Lampa.Utils.hash)return;
      grid.find('.sv-tile').each(function(){
        var t=$(this),ep=Number(t.attr('data-episode')),cut=t.find('.sv-cut');
        var id=[prefix,card.id,card.first_air_date||card.release_date||'',selected,ep].join('_');
        var record;
        try{
          var meta=Lampa.Timeline.link?Lampa.Timeline.link(card,selected,ep):null;
          record=Lampa.Timeline.view(Lampa.Utils.hash(id),meta)||{};
        }catch(ignore){return;}
        var percent=Math.max(0,Math.min(100,Number(record.percent)||0));
        cut.find('.sv-progress,.sv-done').remove();
        if(percent>=90)$('<div class="sv-done" title="Переглянуто"></div>').html(glyph('check')).appendTo(cut);
        else if(percent>0){
          $('<div class="sv-progress"><div class="sv-read"></div></div>').appendTo(cut).find('.sv-read').css('width',percent+'%');
          if(!next||Number(record.updated)>next.updated)next={el:t,num:ep,updated:Number(record.updated)||0};
        }
      });
      if(old.length&&next&&+old.attr('data-episode')===next.num)return;
      old.remove();
      var resume=next?action('Продовжити · Серія '+next.num,'play','sv-resume',function(){
        focus(next.el[0]);next.el.trigger('hover:enter');
      }).attr('data-episode',next.num).insertBefore(actions.find('.sv-opts')):null;
      if(old.length&&previous===old[0])last=resume?resume[0]:actions.find('.selector')[0];
    }
    function numbered(a,b){return +a- +b;}
    function showMeta(s,tiles) {
      function apply(d){
        if(!alive||s!==selected||!d)return;
        var eps=d.episodes||[];
        tiles.forEach(function(v){
          if(!root[0].contains(v.el[0]))return;
          var ep=eps.filter(function(e){return Number(e.episode_number)===v.num;})[0];
          if(!ep)return;
          var label=clean(ep.name);
          if(label&&!/^(серія|епізод|episode)\s*\d+$/i.test(label))v.el.find('.sv-name').text('Серія '+v.num+' · '+label);
          var mins=Number(ep.runtime);
          if(mins>0)v.el.find('.sv-meta').text(v.meta+' · '+mins+' хв');
          var img=imagePath(ep.still_path,'w500');
          if(img)picture(v.el.find('img'),[img,v.fallback,backdrop]);
        });
      }
      if(info[s])return apply(info[s]);
      if(!card.id||!Lampa.Api||!Lampa.Api.seasons)return;
      try{
        Lampa.Api.seasons(card,[Number(s)],function(data){
          if(!alive||!data)return;
          var meta=data[s]||data;
          if(meta.episodes){info[s]=meta;apply(meta);}
        });
      }catch(ignore){}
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
    function draw(){
      if(!alive)return;
      var nums=Object.keys(groups);
      if(extEnabled())Object.keys(external).forEach(function(k){if(nums.indexOf(k)<0)nums.push(k);});
      nums.sort(numbered);
      if(!nums.length)return self.problem('Джерело не повернуло списку серій.');
      if(nums.indexOf(String(selected))<0)selected=Number(nums[0]);
      var choices=groups[selected]||[],extras=linked(selected);
      channel=choices.filter(function(g){return g.title===chosen;})[0]||choices[0]||null;
      var direct=channel?channel.items.slice():[],items=direct.slice();
      extras.forEach(function(v){if(!direct.some(function(x){return x.num===v.num;}))items.push(v);});
      items.sort(function(a,b){return a.num-b.num;});
      var name=channel?page.site.name:'UAFlix';
      controls(name,choices,!channel && extras.length?extras[0].web.replace(/season-\d+-episode-\d+\/$/,'sezon-'+selected+'/'):'');
      tabs.empty();grid.empty();note.empty();root[0].scrollTop=0;
      tray.toggle(series);count.text(series?episodeCount(items.length):'');
      if(series)nums.forEach(function(k){
        var b=pill(tabs,'Сезон '+k,function(){selected=+k;wanted=0;if(card.id)put(key,selected);draw();},+k===selected?'sv-on':'');
        if(!groups[k])b.attr('title','Серії UAFlix');
      });
      var activeTab=tabs.find('.sv-on')[0];
      if(activeTab)tabs[0].scrollLeft=Math.max(0,activeTab.offsetLeft-tabs[0].offsetLeft-(tabs[0].clientWidth-activeTab.offsetWidth)/2);
      var tiles=[],preferred=null;
      items.forEach(function(x,i){
        var el=$('<div class="sv-tile"><div class="sv-cut"><img alt="" loading="lazy"><div class="sv-fade"></div><div class="sv-num"></div></div><div class="sv-name"></div><div class="sv-meta"></div></div>').appendTo(grid);
        el.attr('data-episode',x.num).find('.sv-num').text(series?x.num:'');
        $('<div class="sv-play"></div>').html(glyph('play')).appendTo(el.find('.sv-cut'));
        var title=series?'Серія '+x.num:x.label==='Відтворити'?'Дивитися фільм':x.label;
        el.find('.sv-name').text(title);
        var src=x.web?'UAFlix':name,meta=[series?'Сезон '+selected:'',src,!series&&card.runtime?card.runtime+' хв':''].filter(Boolean).join(' · ');
        el.find('.sv-meta').text(meta);
        var linkedItem=extras.filter(function(v){return v.num===x.num;})[0];
        var thumb=x.still||(linkedItem&&linkedItem.still)||'';
        picture(el.find('img'),[thumb,backdrop,imagePath(card.poster_path,'w500')]);
        tiles.push({num:x.num,el:el,meta:meta,fallback:thumb});
        if(x.num===wanted)preferred=el[0];
        bind(el,function(){
          if(card.id&&series)put(key,selected);
          if(x.web){self.openEpisode(x,selected,restore);return;}
          x.play(restore);
        });
      });
      if(series){showMeta(selected,tiles);progress();}
      if(!items.length)note.text('Завантажую серії…');
      if(page && page.guide && !note.text()){
        note.text('Список UAFlix. Доступ до відео перевіряється після вибору серії.'+(self.issues?self.issues():''));
      }
      returnTile=preferred||grid.find('.selector')[0]||null;
      wanted=0;last=preferred||actions.find('.sv-resume')[0]||returnTile;
      if(running)restore();
      if(self.loadSeason)self.loadSeason(selected);
    }
    this.display=function(r,found,quality){
      self.loadSeason=null;external=r.score>=75?episodeIndex(card):null;page=r;groups={};chosen='';
      found.forEach(function(p,pi){
        function collect(list,path,s,voice){
          var leaves=list.filter(function(x){return !!x.url;});
          if(leaves.length){
            var sn=s||Number(r.season)||1;
            var title=voice.join(' · ')||(found.length>1?'Плеєр '+(pi+1):'Основне');
            if(found.length>1&&voice.length)title+=' · '+domain(p.base);
            var group={title:title,items:[]};
            (groups[sn]||(groups[sn]=[])).push(group);
            leaves.forEach(function(n,i){
              var num=Number(find(/(\d+)/,n.label))||i+1;
              group.items.push({num:num,label:n.label,still:n.poster,play:function(back){quality(p,n,leaves,path,back);}});
            });
          }
          list.forEach(function(n){
            if(!n.nodes)return;
            var isSeason=/сезон|season/i.test(n.label),num=Number(find(/(\d+)/,n.label));
            collect(n.nodes,path.concat(n.label),isSeason&&num?num:s,isSeason?voice:voice.concat(n.label));
          });
        }
        collect(p.nodes,[],0,[]);
      });
      draw();
    };
    this.webIndex=function(r,data,refresh){
      external=data;groups={};page=r;
      var loaded={};
      self.loadSeason=function(sn){
        if(!refresh || refresh.indexOf(sn)<0 || loaded[sn] || page!==r || external!==data)return;
        loaded[sn]=true;
        var u=r.href+'sezon-'+sn+'/';
        busy('',function(){},function(request,finish){
          request(u,r.href,function(err,html){
            var fresh=err?null:publicEpisodes(html,r.href)[sn];
            finish(function(){
              if(!alive||page!==r||external!==data)return;
              if(fresh && Object.keys(fresh).length){
                data[sn]=fresh;
                if(selected===sn && running && !self.busyStop && Lampa.Controller.enabled().name==='content'){
                  if(last && $(last).hasClass('sv-tile'))wanted=grid.find('.sv-tile').index(last)+1;
                  draw();
                }
              }else if(selected===sn&&!Object.keys(data[sn]).length)note.text('Список серій недоступний. Відкрий сезон на сайті.');
            });
          });
        },{available:function(){return alive;},loading:function(){}});
      };
      draw();
    };
    this.problem=function(msg,r,alternative,shortcut){
      page=r||null;channel=null;controls(r?r.site.name:'',[]);
      grid.empty();tabs.empty();tray.show();count.empty();note.text(msg+(r&&self.issues?self.issues(r):''));
      var klon=r&&r.site.id==='kl';
      if(shortcut)pill(tabs,shortcut.title,shortcut.run,'sv-switch');
      if(klon?isKlonEmbed(alternative):isFilmEmbed(alternative)){
        pill(tabs,klon?'Плеєр Klon UA':'Спробувати плеєр тут',function(){playerWindow(self,alternative,r.label,restore);},'sv-inline');
      }
      if(self.retry)pill(tabs,'Повторити пошук',self.retry);
      if(self.edit)pill(tabs,'Змінити запит',self.edit);
      if(self.choose)pill(tabs,'Усі збіги',self.choose);
      last=tabs.find('.sv-switch,.sv-inline')[0]||actions.find('.selector')[0];restore();
    };
    this.loading=function(text,cancel){
      root.addClass('sv-loading');grid.empty();tabs.empty();tray.hide();actions.empty();note.text(text+'…');
      last=pill(actions,'Скасувати',cancel)[0];restore();
    };
    function nav(dir){
      if(last && grid[0].contains(last)){
        returnTile=last;
        var cells=grid.children(),i=cells.index(last);
        var cols=w.innerWidth/w.innerHeight<=1.2?2:4;
        if(dir==='up' && i<cols)return focus(tabs.find('.sv-on')[0]||actions.find('.selector')[0]);
        if(dir==='down' && (Math.floor(i/cols)+1)*cols<cells.length)return focus(cells[Math.min(i+cols,cells.length-1)]);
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
        if(dir==='up')return focus(actions.find('.sv-resume')[0]||actions.children()[0]);
        if(dir==='left'||dir==='right')return focus(buttons[Math.max(0,Math.min(k+(dir==='left'?-1:1),buttons.length-1))]);
      }
      if(last && actions[0].contains(last)){
        var controlsList=actions.children(),a=controlsList.index(last);
        if(dir==='down')return focus(tabs.find('.sv-on')[0]||tabs.children()[0]||grid.children()[0]||last);
        if(dir==='left'||dir==='right')return focus(controlsList[Math.max(0,Math.min(a+(dir==='left'?-1:1),controlsList.length-1))]);
      }
      if(w.Navigator && w.Navigator.canmove && w.Navigator.canmove(dir))w.Navigator.move(dir);
      else if(dir==='up')Lampa.Controller.toggle('head');
    }
    this.create=function(){
      hero.find('.sv-title').text(clean(card.title||card.name||card.original_name||card.original_title));
      hero.find('.sv-summary').text(String(card.overview||card.description||'').replace(/<[^>]*>/g,' ').slice(0,460));
      picture(hero.find('.sv-art'),[backdrop]);picture(hero.find('.sv-poster'),[imagePath(card.poster_path,'w342')]);
      infoLine();note.text('Пошук джерел…');
      if(self.activity)self.activity.loader(false);
      w.addEventListener('resize',fit);
      var bus=Lampa.Timeline&&Lampa.Timeline.listener;
      if(bus&&bus.follow&&bus.remove)bus.follow('update',timelineUpdate);
      return root;
    };
    this.render=function(js){return js?root[0]:root;};
    this.start=function(){
      running=true;fit();
      Lampa.Controller.add('content',{link:self,toggle:function(){if(refreshProgress)progress();focus(last);},
        up:function(){nav('up');},down:function(){nav('down');},left:function(){nav('left');},right:function(){nav('right');},
        back:function(){if(self.busyStop)self.busyStop();Lampa.Activity.backward();}});
      if(!initiated){initiated=true;launch(card,{season:obj.svSeason,episode:obj.svEpisode},self);}
      else restore();
    };
    this.pause=this.stop=function(){running=false;refreshProgress=true;if(self.closeFrame)self.closeFrame(true);};
    this.destroy=function(){
      var bus=Lampa.Timeline&&Lampa.Timeline.listener;
      if(bus&&bus.follow&&bus.remove)bus.remove('update',timelineUpdate);
      alive=false;running=false;if(self.closeFrame)self.closeFrame(true);if(self.busyStop)self.busyStop();w.removeEventListener('resize',fit);root.remove();};
  }
  function launch(card,context,view) {
    var name=clean(card.title||card.name||card.original_title||card.original_name),original=clean(card.original_title||card.original_name);
    var q=name, results=[],status=[],successful=0,prev=(Lampa.Controller.enabled()||{}).name||'full_start',last='';
    var target=context||{};
    function episodeDirectory(){
      return results.filter(function(row){
        return row.guide && isOn('uf',true) && host(row.site)===row.site.domain;
      })[0];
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
    function backToCard(){if(view)Lampa.Activity.backward();else leave();}
    function taskStart(label,back,fn){busy(label,back,fn,view);}
    var fm=sites.filter(function(s){return s.id==='fm';})[0];
    function filmixTitle(){return q===name&&original?original:q;}
    function filmixLookup(custom){
      var d=host(fm),base='https://'+d+'/',title=typeof custom==='string'?custom:filmixTitle();
      if(!d||!title)return show();
      busy('Filmix · '+title,show,function(request,finish){
        request(base+'api/v2/suggestions?search_word='+encodeURIComponent(title),base,function(err,body){
          var items=[];
          if(!err)try{items=filmixResults(fm,base,body);}catch(e){err='Невідомий формат відповіді';}
          finish(function(){
            fm.state=err||('Збігів: '+items.length);
            items.sort(function(a,b){return rank(b,title,card)-rank(a,title,card);});
            var rows=items.map(function(r){
              return entry(r.label,[r.alt,r.year,'Filmix'].filter(Boolean).join(' · '),function(){loadItem(r);});
            });
            rows.push(entry('Пошук на сайті Filmix',title+' · у браузері',function(){leave();openPage(searchPage(fm,base,title));}));
            if(Lampa.Input&&Lampa.Input.edit)rows.push(entry('Змінити запит',title,function(){
              Lampa.Input.edit({title:'Пошук у Filmix',value:title,free:true,nosave:true,confirmOnly:true,onCancel:show},function(v){
                if(!clean(v))return show();
                filmixLookup(clean(v));
              });
            }));
            rows.push(entry('До джерел','Світло UA',show));
            menu('Filmix · '+(err||(items.length?title:'Немає збігів')),rows,show);
          });
        });
      });
    }
    function linkedRow(){
      if(!episodeIndex(card)||!isOn('uf',true)||host(sites[5])!=='uafix.net')return null;
      return {site:sites[5],href:'https://uafix.net/serials/bandi-londona/',year:'2020',label:name,range:'1–3',score:100,indexed:true};
    }
    function initial(){
      if(!view)return show();
      var link=(q===name || q===original)?linkedRow():null;
      if(link && !results.some(function(r){return r.href===link.href;}))results.push(link);
      var exact=results.filter(function(r){return !r.guide&&r.score>=75;});
      var guide=episodeDirectory();
      if(!exact.length){
        if(guide)return loadItem(guide);
        view.problem(results.length?'Перевір назву й вибери потрібний збіг.':successful?'Немає збігів. Спробуй оригінальну назву.':status.length?'Каталоги недоступні. Перевір джерела.':'Увімкни джерела в налаштуваннях.');
        return;
      }
      var first=exact[0];
      if(exact.length>1 && first.indexed && !exact[1].indexed)first=exact[1];
      last=first.href;
      var queue=exact.filter(function(r){return r!==first;}).slice(0,2);
      if(guide)queue.push(guide);
      loadItem(first,queue);
    }
    function edit(){
      if(!Lampa.Input || !Lampa.Input.edit){notify('Немає клавіатури Lampa');return show();}
      Lampa.Input.edit({title:'Пошук у Світло UA',value:q,free:true,nosave:true,confirmOnly:true,onCancel:show},function(v){
        if(!clean(v))return show();
        q=clean(v);search();
      });
    }
    function sources() {
      var rows=sites.map(function(s) {
        var enabled=isOn(s.id,s.initial);
        return entry((enabled?'✓  ':'○  ')+s.name,(host(s)||'Перевір адресу в налаштуваннях')+' · '+(s.state||(s.id==='fm'?'Окремий пошук у меню джерел':'Без запиту')),function(){
          put(s.id,!enabled);sources();
        });
      });
      rows.unshift(entry('Шукати знову','Застосувати вибір джерел',search));
      menu('Джерела · OK вмикає або вимикає',rows,search);
    }
    function show() {
      var rows=[],matches=results.slice(0,80), top=matches.filter(function(x){return x.score>=75;});
      var other=matches.filter(function(x){return x.score<75;});
      function row(r){
        var details=[r.site.name,r.year,r.season?'Сезон '+r.season:r.range?'Сезони '+r.range:''].filter(Boolean);
        if(r.guide)details.push('Список серій');
        if(r.issue)details.push(r.issue);
        var o=entry(r.label,details.join('  ·  '),function(){last=r.href;loadItem(r);});
        if(last===r.href)o.selected=true;
        return o;
      }
      rows=top.map(row);
      if(!top.length)rows=other.splice(0,6).map(row);
      if(!matches.length && status.length && !successful){
        rows.push(entry('Повторити запит',inBrowser()?'Не вдалося прочитати каталоги через сервер':'Перевір з’єднання телевізора',search));
      }
      if(isOn(fm.id,true)&&host(fm))rows.push(entry('Filmix · пошук',filmixTitle()+' · за запитом',filmixLookup));
      if(original && norm(q)!==norm(original))rows.push(entry('Шукати за оригіналом',original,function(){q=original;search();}));
      if(q!==name)rows.push(entry('Шукати за назвою картки',name,function(){q=name;search();}));
      rows.push(entry('Змінити запит',q,edit));
      rows.push(entry('Джерела й діагностика',status.length ? 'v'+version+' · '+(inBrowser()?'Веб':'Android TV')+' · Відповіли '+successful+' з '+status.length:'Увімкни хоча б одне джерело',sources));
      if(other.length)rows.push(entry('Інші збіги ('+other.length+')','Переглянути всі варіанти',function(){menu(q,other.map(row),show);}));
      if(inBrowser() && status.length)rows.push(entry('Відкрити пошук на сайті','В окремій вкладці',function(){
        menu('Пошук · '+q,sites.filter(function(s){return isOn(s.id,s.initial)&&host(s);}).map(function(s){
          return entry(s.name,host(s),function(){openPage(searchPage(s,'https://'+host(s)+'/',s.id==='fm'?filmixTitle():q));show();});
        }),show);
      }));
      if(successful)rows.push(entry('Оновити результати','Повторити запит',search));
      if(view && !matches.length)rows.push(entry('До картки',name,backToCard));
      menu((matches.length?'Світло UA '+version:successful?'Немає збігів':status.length?'Каталоги недоступні':'Джерела вимкнені')+' · '+q,rows,view?view.restore:leave);
    }
    function search(){
      results=[];status=[];successful=0;last='';
      sites.forEach(function(site){site.state='';});
      var enabled=sites.filter(function(s){return s.id!=='fm'&&isOn(s.id,s.initial);}),left=enabled.length;
      if(!left)return isOn('fm',true)&&host(fm)?filmixLookup():initial();
      if(!q)return edit();
      taskStart('Пошук · '+q,backToCard,function(request,finish){
        function complete(s,err,items){
          items.forEach(function(r){r.score=rank(r,q,card);results.push(r);});
          if(!err)successful++;
          s.state=items[0]&&items[0].guide?'Збережений список серій':err||('Збігів у джерелі: '+items.length);
          status[s.order]=s.name+' '+(err||items.length);
          if(--left===0) {
            status=status.filter(Boolean);
            var preferred=get('last','');
            results.sort(function(a,b){
              return b.score-a.score || Number(b.site.id===preferred)-Number(a.site.id===preferred) ||
                a.site.order-b.site.order || Number(a.season||0)-Number(b.season||0);
            });
            finish(initial);
          }
        }
        enabled.forEach(function(s){
          var d=host(s),base='https://'+d+'/';
          if(!d)return complete(s,'хибна адреса',[]);
          if((view||s.id!=='uf')&&lookupShortSeries(s,card,q,target,request,complete))return;
          request(searchPage(s,base,q),base,function(err,body){
            var items=[];
            if(!err)try{items=parseResults(s,base,body);}catch(e){err='формат змінено';}
            complete(s,err,items);
          });
        });
      });
    }
    // Only suggest the same film. Never silently substitute a series, a remake or a disabled source.
    function sameFilm(r){
      var y=year(card.release_date||card.year||r.year);
      if(!y||r.season||r.range||card.original_name||card.first_air_date||card.seasons||card.media_type==='tv')return [];
      if(r.year&&r.year!==y)return [];
      var title=norm(r.label.split(/\s+\/\s+/)[0]);
      if(!title||(title!==norm(name)&&title!==norm(original)))return [];
      var filtered=results.filter(function(v){
        return v.site.id!==r.site.id && v.year===y && !v.season && !v.range &&
          isOn(v.site.id,v.site.initial) && norm(v.label.split(/\s+\/\s+/)[0])===title &&
          !/\/(serialy|serials|tv-series|series|multserialy)\//i.test(v.href);
      });
      return filtered.filter(function(v){return v.site.id==='us';}).concat(filtered.filter(function(v){return v.site.id!=='us';}));
    }
    function loadItem(r,alternatives) {
      if(view)view.openEpisode=function(x,sn,restore){episodePlayer(view,x,sn,restore,name,quality);};
      if(view && r.guide){
        if(!isOn('uf',true)||host(r.site)!==r.site.domain)return search();
        last=r.href;return view.webIndex(r,r.guide);
      }
      if(view && r.indexed && inBrowser())return view.webIndex(r,episodeIndex(card));
      last=r.href;
      function page(){leave();openPage(r.href);}
      function fallback(msg) {
        var code=find(/(HTTP \d{3})/,msg);
        r.issue=stage+' '+(code||clean(msg).replace(/^UAFilm · /,'').slice(0,56));
        r.site.state=r.issue;
        if(r.site.id==='kl'){
          var other=sameFilm(r),pick=other[0],shortcut=null;
          if(pick)shortcut=entry('Дивитися · '+pick.site.name,pick.label+' · '+pick.year,function(){
            loadItem(pick,other.slice(1,3));
          });
          // A manually selected provider remains visible, with an explicit choice on failure.
          if(view && alternatives && alternatives.length){
            if(pick)return loadItem(pick,other.slice(1,3));
            if(card.first_air_date||card.original_name||card.media_type==='tv')return loadItem(alternatives[0],alternatives.slice(1));
          }
          var why=alternative?'Klon UA не надав прямого відео для плеєра Lampa.':'Klon UA · '+msg;
          if(view)return view.problem(why,r,alternative,shortcut);
          var opts=shortcut?[shortcut]:[];
          opts.push(entry('Інші джерела','Повернутися до збігів',show),entry('Повторити спробу',r.label,function(){loadItem(r);}),entry('Відкрити сайт у браузері',domain(r.href),page));
          return menu(why,opts,show);
        }
        if(r.site.id==='fm'){
          return menu(msg.indexOf('Filmix')===0?msg:'Filmix · '+msg,[entry('Інші джерела',r.label,show),entry('Відкрити сторінку Filmix','У браузері',page)],show);
        }
        if(view){
          if(r.site.id==='uf' && linkedRow() && r.href===linkedRow().href)return view.webIndex(r,episodeIndex(card));
          if(alternatives && alternatives.length)return loadItem(alternatives[0],alternatives.slice(1));
          var more=(!alternatives&&r.site.id==='ua'?seriesShortcut(results,r,null,loadItem):null)||guideAction();
          return view.problem((r.site.id==='ua'&&alternative?'Картку знайдено. ':'')+msg+(alternative?'. Можна спробувати плеєр UAFilm у цьому вікні.':'. Вибери інше джерело або відкрий сторінку сайту.'),r,alternative,more);
        }
        menu(r.site.name+' · '+msg,[
          entry('Інші джерела','Повернутися до збігів',show),
          entry('Відкрити сайт у браузері',domain(r.href),page),
          entry('Повторити спробу',r.label,function(){loadItem(r);})
        ],show);
      }
      var stage='картка';
      var alternative='',begin=r.site.id==='fm'?busy:taskStart;
      begin('Плеєри · '+r.site.name,view&&r.site.id!=='fm'?backToCard:show,function(request,finish){
        function getPage(cb){
          if(r.checkedPage){var html=r.checkedPage;r.checkedPage=null;return cb('',html,true);}
          request(r.href,'https://'+host(r.site)+'/',cb);
        }
        getPage(function(err,body,alreadyChecked) {
          if(err)return finish(function(){fallback(err);});
          if(r.shortSeries&&!alreadyChecked){
            var verified=false;
            try{verified=checkSeriesPage(r,body);}catch(ignore){}
            if(!verified)return finish(function(){fallback('Картка серіалу змінилася');});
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
            var extraSeasons=[];
            each(doc(body),'a[href*="sezon-"]',function(a){
              var link=url(a.getAttribute('href'),r.href),sn=Number(find(/\/sezon-(\d+)\/$/,link));
              if(link.indexOf(r.href)===0 && sn && extraSeasons.indexOf(sn)<0)extraSeasons.push(sn);
            });
            if(Object.keys(web).length || extraSeasons.length){
              extraSeasons.forEach(function(sn){web[sn]=web[sn]||{};});
              return finish(function(){view.webIndex(r,web,extraSeasons);});
            }
          }
          var list;
          try{
            list=frames(doc(body),r.href);
            if(r.site.id==='kl' && host(r.site)==='klonua.com')alternative=list.filter(isKlonEmbed)[0]||'';
            if(r.site.id==='fm')list=list.filter(function(link){
              return !!mediaUrl(link,r.href)||players.indexOf(domain(link))>=0;
            });
            if(r.site.id==='ua'){
              var published=uaEmbed(body,r.href);
              if(published)list=[published];
              alternative=list.filter(isFilmEmbed)[0]||'';
            }
          }catch(e){list=[];}
          stage='плеєр';
          if(!list.length)return finish(function(){fallback(r.site.id==='fm'?'Filmix не надав прямого відео':'Немає відкритого відео');});
          var found=[],left=list.length,failure='';
          function done(i,u,nodes,err) {
            if(r.site.id==='ua'&&(err==='Сайт обмежив доступ'||err==='HTTP 403')){
              err='UAFilm · доступ до даних плеєра обмежено'+(err==='HTTP 403'?' (HTTP 403)':'');
            }
            if(nodes.length)found[i]={nodes:nodes,base:u,index:i};
            if(err)failure=err;
            if(--left)return;
            finish(function(){
              found=found.filter(Boolean);
              if(!found.length)return fallback(failure||'Потрібен плеєр сайту');
              delete r.issue;
              r.site.state='Плеєр · отримано дані';
              if(view)return view.display(r,found,quality);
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
          list.forEach(function(u,i){
            if(mediaUrl(u,r.href))return done(i,u,tree(u,r.href));
            request(u,r.site.id==='ua'&&!inBrowser()?'https://'+host(r.site)+'/':r.href,function(err,text){
              var nodes=[];
              if(!err)try{nodes=readPlayer(text,u);}catch(e){err='Інший формат плеєра';}
              done(i,u,nodes,err);
            });
          });
        });
      });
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
      function quality(p,n,nodes,path,back,override) {
        var src=override||r,available=n.formats||{},ask=isOn('ask',true);
        function openSource(){leave();openPage(src.href);}
        function options(formats,warning) {
          available=formats||{};
          if(!ask)return play(n.url);
          var keys=Object.keys(formats).sort(function(a,b){return parseInt(b,10)-parseInt(a,10);});
          var rows=[entry('▶  Відтворити',warning||('Авто · '+domain(p.base)),function(){play(n.url);})];
          keys.forEach(function(k){rows.push(entry(k,'Вибрати якість',function(){play(formats[k]);}));});
          rows.push(entry('Інші джерела',src.site.name,show),entry('Відкрити сайт у браузері',domain(src.href),openSource));
          menu(src.label+(n.label!=='Відтворити'?' · '+n.label:''),rows,back);
        }
        function play(selected) {
          var season=Number(src.season)||0;
          path.forEach(function(label){if(/сезон|season/i.test(label))season=Number(find(/(\d+)/,label))||season;});
          function video(x) {
            var ep=/серія|серiя|серия|episode|^\d+$/i.test(x.label)?Number(find(/(\d+)/,x.label)):0;
            var label=x.label==='Відтворити'?'':x.label;
            var item={title:[src.label,season?'Сезон '+season:'',label].filter(Boolean).join(' · '),url:x===n?selected:x.url};
            var qualities=x===n?available:x.formats;
            if(qualities && Object.keys(qualities).length>1)item.quality=qualities;
            if(ep){item.season=season||1;item.episode=ep;}
            if(Lampa.Timeline && Lampa.Timeline.view && Lampa.Utils && Lampa.Utils.hash){
              var id=[prefix,card.id||name,card.first_air_date||card.release_date||'',item.season||0,ep||label].join('_');
              var meta=Lampa.Timeline.link?Lampa.Timeline.link(card,item.season,ep):null;
              item.timeline=Lampa.Timeline.view(Lampa.Utils.hash(id),meta);
            }
            return item;
          }
          var group=nodes.filter(function(x){return !!x.url;});
          if(!group.every(function(x){return /серія|серiя|серия|episode|^\d+$/i.test(x.label);}))group=[n];
          var playlist=group.map(video), first=video(n);
          if(playlist.length>1)first.playlist=playlist.map(function(v){return {url:v.url,title:v.title,season:v.season,episode:v.episode,quality:v.quality};});
          put('last',src.site.id);
          leave();
          try{
            Lampa.Player.play(first);
            if(Lampa.Player.playlist)Lampa.Player.playlist(playlist);
          }catch(e){notify('Плеєр не запустився. Вибери інше джерело.');show();}
        }
        if(!/\.m3u8(?:[?#]|$)/i.test(n.url)||Object.keys(available).length)return options(available);
        busy('Перевіряю якість',back,function(request,finish){
          request(n.url,p.base,function(err,body) {
            var ok=!err && /^\s*#EXTM3U/.test(body);
            finish(function(){options(ok?variants(body,n.url):available,ok?'':'Плейлист не підтверджено · '+(err||'спробувати напряму'));});
          });
        });
      }
    }
    if(view){view.choose=show;view.edit=edit;view.retry=search;view.settings=sources;}
    search();
  }
  function settings() {
    if(!Lampa.SettingsApi)return;
    var api=Lampa.SettingsApi,id='svitlo_ua';
    api.addComponent({component:id,name:'Світло UA',icon:icon});
    function add(param,name,description){api.addParam({component:id,param:param,field:{name:name,description:description}});}
    add({name:prefix+'ask',type:'trigger',default:true},'Запитувати якість','Світло UA '+version+' · Вимкни для швидкого старту в автоматичній якості.');
    add({name:prefix+'info',type:'button'},'Режим · '+(inBrowser()?'Браузер':'Android TV'),inBrowser()?'Пошукові запити та сторінки обробляє сервер Світло UA. Відео йде безпосередньо з джерела.':'Прямі запити з пристрою до джерел.');
    add({name:prefix+'tiles',type:'trigger',default:true},'Картки серій','Вимкни, щоб повернути попереднє меню списком.');
    sites.forEach(function(s) {
      add({name:prefix+s.id,type:'trigger',default:s.initial},s.name,s.id==='fm'?'Окремий пошук за запитом · '+s.domain:s.id==='kl'?'UAFilm у UAFresh · '+s.domain:'Шукати на '+s.domain);
    });
    sites.forEach(function(s) {
      add({name:prefix+'host_'+s.id,type:'input',values:'',default:'',placeholder:s.domain},'Домен · '+s.name,'Лише довірений домен без шляху. Порожнє поле відновить '+s.domain);
    });
  }
  function start() {
    if(started)return;
    $=w.jQuery||w.$;
    if(!$)return;
    started=true;
    var supportsScreen=!!(Lampa.Component && Lampa.Component.add && Lampa.Activity && Lampa.Activity.push);
    if(supportsScreen){
      $('<style></style>').text(screenStyle).appendTo('head');
      Lampa.Component.add('svitlo_ua_play',Screen);
    }
    Lampa.Listener.follow('full',function(e){
      if(!e || (e.type!=='complite' && e.type!=='complete') || !e.data || !e.data.movie)return;
      var a=e.object && e.object.activity, root=a && a.render ? $(a.render()):$(document);
      if(root.find('.view--svitlo-ua').length)return;
      var btn=$('<div class="full-start__button selector view--svitlo-ua">'+icon+'<span>Світло UA</span></div>');
      btn.on('hover:enter',function(ev,ctx){
        ctx=ctx||{};
        if(supportsScreen && isOn('tiles',true)){
          Lampa.Activity.push({title:'Світло UA · '+version,component:'svitlo_ua_play',movie:e.data.movie,url:'',page:1,svSeason:ctx.season,svEpisode:ctx.episode});
        }else launch(e.data.movie,ctx);
      });
      var target=root.find('.view--torrent').first();
      if(target.length)target.before(btn);
      else root.find('.buttons--container, .full-start-new__buttons, .full-start__buttons').first().append(btn);
      if((Lampa.Controller.enabled()||{}).name==='full_start')Lampa.Controller.toggle('full_start');
    });
    settings();
  }
  function boot() {
    Lampa=w.Lampa;
    if(!Lampa || !Lampa.Listener || !(w.jQuery||w.$)) {if(++tries<120)setTimeout(boot,250);return;}
    if(w.appready)start();
    else Lampa.Listener.follow('app',function(e){if(e.type==='ready')start();});
  }
  boot();
})(window);
