// A local D1-compatible adapter. Production binding is not changed by this module.
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
export function sqliteAdapter(db){
 return {prepare(sql){return {bind(...params){const p=db.prepare(sql);return {run:async()=>({meta:p.run(...params)}),all:async()=>({results:p.all(...params)}),first:async()=>p.get(...params)??null,_run:()=>({meta:p.run(...params)})}}}},async batch(stmts){db.exec('BEGIN IMMEDIATE');try{const result=stmts.map(s=>s._run());db.exec('COMMIT');return result}catch(error){db.exec('ROLLBACK');throw error}}};
}
export function openLocalApplication(file,migrationDir=new URL('../../migrations/',import.meta.url)){
 const db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS schema_migrations(version TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)');
 for(const file of readdirSync(migrationDir).filter(x=>/^\d+.*\.sql$/.test(x)).sort()){
  if(db.prepare('SELECT 1 FROM schema_migrations WHERE version=?').get(file))continue;
  db.exec('BEGIN IMMEDIATE');try{db.exec(readFileSync(new URL(file,migrationDir),'utf8'));db.prepare('INSERT INTO schema_migrations VALUES(?,?)').run(file,Date.now());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');db.close();throw e}
 }
 return {db,APP_DB:sqliteAdapter(db)};
}
