// Executed in a restricted subprocess. No database path or application data is supplied.
import {DatabaseSync,constants as C} from 'node:sqlite';
process.stdout.write('READY\n');
const chunks=[];let len=0;
for await(const chunk of process.stdin){len+=chunk.length;if(len>1_000_000)throw Error('Fixture input too large');chunks.push(chunk)}
const {schema,rows,sql}=JSON.parse(Buffer.concat(chunks));
if(typeof sql!=='string'||sql.length>20000||!/^\s*(SELECT|WITH)\b/i.test(sql))throw Error('Only a SELECT or WITH query is permitted');
const db=new DatabaseSync(':memory:',{allowExtension:false});
db.exec('PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON');
for(const table of schema){
 if(!/^[a-z][a-z0-9_]*$/i.test(table.name)||!Array.isArray(table.columns)||!table.columns.length)throw Error('Invalid fixture schema');
 const cols=table.columns.map(c=>{if(!/^[a-z][a-z0-9_]*$/i.test(c.name)||!['TEXT','INTEGER','REAL'].includes(c.type))throw Error('Invalid column');return '"'+c.name+'" '+c.type});
 db.exec('CREATE TABLE "'+table.name+'" ('+cols.join(',')+')');
 const p=db.prepare('INSERT INTO "'+table.name+'" VALUES ('+cols.map(()=>'?').join(',')+')');
 for(const row of rows[table.name]||[])p.run(...row);
}
const tables=new Set(schema.map(t=>t.name)),functions=new Set(['abs','avg','cast','coalesce','count','date','datetime','ifnull','instr','length','like','lower','ltrim','max','min','nullif','printf','replace','round','rtrim','strftime','substr','substring','sum','total','trim','typeof','upper','julianday','row_number','rank','dense_rank','lag','lead','group_concat','concat','iif']);
db.exec('PRAGMA query_only=ON');
db.setAuthorizer((action,p1,p2)=>action===C.SQLITE_SELECT||action===C.SQLITE_RECURSIVE||(action===C.SQLITE_READ&&tables.has(p1))||(action===C.SQLITE_FUNCTION&&functions.has(String(p2).toLowerCase()))?C.SQLITE_OK:C.SQLITE_DENY);
const q=db.prepare(sql);
q.setReadBigInts(false);
let output=[];for(const row of q.iterate()){if(output.length>=1000)throw Error('Result row limit exceeded');output.push(row)}
process.stdout.write(JSON.stringify(output));db.close();
