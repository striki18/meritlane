import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {openLocalApplication} from './sqlite-adapter.mjs';
import {runIsolatedSQL} from './sql-exercise.mjs';
import {checkRecordings,recoveryDrill} from './recovery-drill.mjs';

// Only ever create a new disposable directory, even on a mounted data volume.
const dir=mkdtempSync(join(process.argv[2] || tmpdir(),'ml-preflight-'));
const objects=join(dir,'objects'),file=join(dir,'application.sqlite');
try {
  mkdirSync(objects);
  const data=Buffer.from('fixture');
  const object=join(objects,'ab12');
  writeFileSync(object,data);
  const {db}=openLocalApplication(file);
  try {
    assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode,'wal');
    db.prepare("INSERT INTO users(id,email,created_at,updated_at) VALUES('probe','probe@example.invalid',1,1)").run();
    // Shadow the real table only on this connection to exercise damaged media.
    db.exec('CREATE TEMP TABLE call_recordings(object_key,bytes,content_hash)');
    db.prepare('INSERT INTO call_recordings VALUES(?,?,?)').run('recordings/ab12',data.length,createHash('sha256').update(data).digest('hex'));
    checkRecordings(db,objects);
    writeFileSync(object,'damaged');
    assert.throws(()=>checkRecordings(db,objects),/digest mismatch/);
    rmSync(object);
    assert.throws(()=>checkRecordings(db,objects),{code:'ENOENT'});
    writeFileSync(object,data);
  } finally { db.close(); }
  const child=spawnSync(process.execPath,['--input-type=module','-e',`
    import {DatabaseSync} from 'node:sqlite';
    import {readFileSync} from 'node:fs';
    const db=new DatabaseSync('application.sqlite',{readOnly:true});
    if(!db.prepare("SELECT id FROM users WHERE id='probe'").get() ||
       readFileSync('objects/ab12','utf8')!=='fixture') process.exitCode=1;
    db.close();`],{cwd:dir,timeout:15000,env:{}});
  assert.equal(child.status,0,'Fresh process could not reopen data');
  await recoveryDrill(dir);
  const worker=new Worker('process.exitCode=0',{eval:true});
  assert.deepEqual(await once(worker,'exit'),[0]);
  assert.deepEqual(await runIsolatedSQL({schema:[],rows:{},sql:'SELECT 42 AS result'}),[{result:42}]);
  console.log('PASS',process.platform,process.arch,process.version,'WAL, fresh process, file, corruption checks, worker, SQL child');
} finally { rmSync(dir,{recursive:true,force:true}); }
