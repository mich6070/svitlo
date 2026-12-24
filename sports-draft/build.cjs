'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=x=>fs.readFileSync(path.join(__dirname,x),'utf8');
const core=read('calendar-core.js').split('if(typeof module===')[0];
const script=read('plugin-shell.js').replace('/* CALENDAR_CORE */',core).replace("'/* SPORT_STYLE */'",JSON.stringify(read('sports.css')));
fs.writeFileSync(path.join(__dirname,'../docs/sport.js'),script);
