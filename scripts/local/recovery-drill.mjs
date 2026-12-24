import {DatabaseSync, backup} from 'node:sqlite';
import {mkdtempSync, copyFileSync, cpSync, readdirSync, readFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export function checkRecordings(db, objects) {
  for (const row of db.prepare('SELECT object_key,bytes,content_hash FROM call_recordings').iterate()) {
    const match = /^recordings\/([a-f0-9]+)$/.exec(row.object_key);
    assert.ok(match, 'Invalid recording key');
    const bytes = readFileSync(join(objects, match[1]));
    assert.equal(bytes.length, row.bytes, 'Incorrect recording size');
    assert.ok(createHash('sha256').update(bytes).digest('hex') === row.content_hash, 'Recording digest mismatch');
  }
}

// Run before accepting requests, with a single writer and no other replicas.
export async function recoveryDrill(dir, verifyRestore) {
  const scratch = mkdtempSync(join(tmpdir(), 'meritlane-restore-'));
  const objects = join(dir, 'objects');
  try {
    const source = new DatabaseSync(join(dir, 'application.sqlite'), {readOnly:true});
    const snapshot = join(scratch, 'snapshot.sqlite');
    let users;
    try {
      users = source.prepare('SELECT count(*) AS n FROM users').get().n;
      await backup(source, snapshot);
    } finally { source.close(); }
    cpSync(objects, join(scratch, 'snapshot-objects'), {recursive:true});
    const target = join(scratch, 'restored.sqlite');
    copyFileSync(snapshot, target);
    cpSync(join(scratch, 'snapshot-objects'), join(scratch, 'restored-objects'), {recursive:true});
    const restored = new DatabaseSync(target, {readOnly:true});
    try {
      assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
      assert.equal(restored.prepare('PRAGMA foreign_key_check').all().length, 0);
      assert.ok(restored.prepare('SELECT count(*) AS n FROM schema_migrations').get().n);
      assert.equal(restored.prepare('SELECT count(*) AS n FROM users').get().n, users);
      checkRecordings(restored, join(scratch,'restored-objects'));
      if (verifyRestore) await verifyRestore(restored);
    } finally { restored.close(); }
    const files = readdirSync(objects);
    for (const file of files) {
      assert.ok(readFileSync(join(objects,file)).equals(readFileSync(join(scratch,'restored-objects',file))));
    }
    console.log('Recovery drill passed, SQLite integrity and foreign keys OK, objects compared',files.length);
  } finally { rmSync(scratch,{recursive:true,force:true}); }
}
