import {readFileSync,writeFileSync} from 'node:fs';
const root = new URL('../',import.meta.url);
const load = p=>readFileSync(new URL(p,root),'utf8');
const data=JSON.parse(load('src/catalog.json'));
const constants = {APP_HTML:load('src/index.html'),CATALOG:data.catalog,PUBLIC_CATALOG:data.public_catalog,FIXTURES:data.fixtures,SQL_TASKS:data.sql_tasks,CAMPAIGNS:data.campaigns,CRITERIA:data.criteria,CURATED_POSTS:JSON.parse(load('src/feed-posts.json')),GAME_CASES:JSON.parse(load('src/game-data.json')),DAILY_SECTORS:JSON.parse(load('src/daily-data.json')),CARD_FONT:JSON.parse(load('src/card-font.json'))};
writeFileSync(new URL('worker/index.js',root),Object.entries(constants).map(([n,v])=>'const '+n+'='+JSON.stringify(v)+';').join('\n')+'\n'+load('src/achievement-card.js')+'\n'+load('src/attempt-integrity.js')+'\n'+load('src/audio-validation.js')+'\n'+load('src/backend.js')+'\n'+load('src/daily-challenges.js'));
