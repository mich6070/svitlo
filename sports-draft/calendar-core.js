/* Read-only sports calendar. No scripts, links or media are returned. */
'use strict';
function parseCalendar(doc, now) {
  function text(v){return String(v||'').replace(/\s+/g,' ').trim().slice(0,200);}
  function list(q,root){return Array.prototype.slice.call((root||doc).querySelectorAll(q));}
  var dates=list('span.date'),clock='',start=null;
  dates.forEach(function(n){var s=text(n.textContent);if(/UTC\s*[+-]/i.test(s))clock=s;if(/^(?:Топ матчи LIVE|Top matches LIVE)$/i.test(s))start=n;});
  var zone=/UTC\s*([+-])\s*(\d{1,2})(?::(\d{2}))?/i.exec(clock);
  if(!zone||+zone[2]>14||+(zone[3]||0)>59||!start)return null;
  var offset=(zone[1]==='-'?-1:1)*(+zone[2]*60+ +(zone[3]||0));
  var body=start;while(body&&body.tagName!=='TBODY')body=body.parentNode;
  if(!body)return null;
  var local=new Date(now+offset*60000),midnight=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate())-offset*60000;
  var map={football:'Футбол',basketball:'Баскетбол',hockey:'Хокей',tennis:'Теніс',cricket:'Крикет',volleyball:'Волейбол',handball:'Гандбол',other:'Інше'};
  function sport(tr){
    var info=list('img[alt]',tr).map(function(n){return text(n.getAttribute('alt'));}).join(' ').toLowerCase();
    if(/футбол|football|soccer/.test(info))return map.football;
    if(/баскетбол|basketball/.test(info))return map.basketball;
    if(/хокке[йя]|хокей|hockey/.test(info))return map.hockey;
    if(/теннис|теніс|tennis/.test(info))return map.tennis;
    if(/крикет|cricket/.test(info))return map.cricket;
    if(/волейбол|volleyball/.test(info))return map.volleyball;
    if(/гандбол|handball/.test(info))return map.handball;
    return map.other;
  }
  var day=null,featured=false,entries={},groups=0;
  Array.prototype.forEach.call(body.children,function(tr){
    var hdr=tr.querySelector('span.date');
    if(hdr){var label=text(hdr.textContent);featured=/top matches live|топ матчи live/i.test(label);
      day=featured?null:/^(сегодня|сьогодні|today)\b|^(сегодня|сьогодні)\s*\(/i.test(label)?0:/^(завтра|tomorrow)\b|^завтра\s*\(/i.test(label)?1:null;
      // Cyrillic word boundaries are not supported by ES5 \b.
      if(/^(сегодня|сьогодні)(?:\s|$)/i.test(label))day=0;
      if(/^завтра(?:\s|$)/i.test(label))day=1;
      if(day!==null)groups++;return;}
    var meta=tr.querySelector('.evdesc');if(!meta||(!featured&&day===null))return;
    var mt=/^(\d{1,2}):(\d{2})\s+\(([^()]+)\)$/.exec(text(meta.textContent));
    if(!mt||+mt[1]>23||+mt[2]>59)return;
    var cell=meta.parentElement,a=null,sc='';
    Array.prototype.forEach.call(cell.children,function(n){
      if(!a&&n.tagName==='A')a=n;
      if(n.tagName==='SPAN'&&n.classList.contains('live')&&/^\d{1,3}\s*:\s*\d{1,3}$/.test(text(n.textContent)))sc=text(n.textContent).replace(/\s*:\s*/, ' : ');
    });
    var title=text(a&&a.textContent);if(!title)return;
    var league=text(mt[3]),category=sport(tr);
    var timestamp=day===null?null:midnight+day*86400000+(+mt[1]*60+ +mt[2])*60000;
    var base=title.toLowerCase()+'|'+mt[1]+':'+mt[2]+'|'+league.toLowerCase();
    var bucket=entries[base]||(entries[base]=[]),match=null;
    bucket.forEach(function(r){if(r.start===timestamp||r.start===null||timestamp===null)match=r;});
    var row={title:title,league:league,sport:category,start:timestamp,sourceTime:('0'+mt[1]).slice(-2)+':'+mt[2],live:!!(sc||a.classList.contains('live')),score:sc||null};
    if(!match)bucket.push(row);
    else if(timestamp!==null){var i=bucket.indexOf(match);bucket[i]=row;}
  });
  var rows=[];Object.keys(entries).forEach(function(k){rows=rows.concat(entries[k]);});
  if(!groups||!rows.length)return null;
  return {schema:1,source:'LiveTV',fetchedAt:now,offsetMinutes:offset,events:rows.slice(0,150)};
}
function validateCalendar(raw, now) {
  if(!raw||raw.schema!==1||raw.source!=='LiveTV'||!Array.isArray(raw.events)||raw.events.length>150||typeof raw.fetchedAt!=='number'||
      raw.fetchedAt>now+300000||now-raw.fetchedAt>86400000)return null;
  function field(v,n){return typeof v==='string'?v.replace(/[<>\x00-\x1f\x7f]/g,' ').trim().slice(0,n):'';}
  var rows=[];raw.events.forEach(function(e){
    if(!e||!field(e.title,180)||!field(e.league,120)||!/^\d{2}:\d{2}$/.test(e.sourceTime)||
       (e.start!==null&&(typeof e.start!=='number'||!isFinite(e.start)||Math.abs(e.start-raw.fetchedAt)>3*86400000)))return;
    var r={title:field(e.title,180),league:field(e.league,120),sport:field(e.sport,32)||'Інше',start:e.start,
      sourceTime:e.sourceTime,score:/^\d{1,3}\s*:\s*\d{1,3}$/.test(e.score||'')?e.score:null,live:e.live===true};
    r.id=r.title+'|'+r.league+'|'+r.start+'|'+r.sourceTime;rows.push(r);
  });
  return rows.length?{schema:1,source:'LiveTV',fetchedAt:raw.fetchedAt,offsetMinutes:raw.offsetMinutes,events:rows}:null;
}
if(typeof module==='object'&&module.exports)module.exports={parseCalendar:parseCalendar,validateCalendar:validateCalendar};
