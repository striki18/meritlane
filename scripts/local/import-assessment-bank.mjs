// Invoke with a PRIVATE JSON file outside the public repository; never commit the formal bank.
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {openLocalApplication} from './sqlite-adapter.mjs';
import {publishVersion} from '../../src/v1/assessment-engine.js';
if(!process.argv[2])throw Error('Usage: node scripts/local/import-assessment-bank.mjs /private/bank.json');
const dir=resolve(process.env.MERITLANE_LOCAL_DATA||'local-data');mkdirSync(dir,{recursive:true,mode:0o700});const app=openLocalApplication(join(dir,'application.sqlite'));try{for(const version of JSON.parse(readFileSync(process.argv[2],'utf8')))console.log(await publishVersion({APP_DB:app.APP_DB},version))}finally{app.db.close()}
