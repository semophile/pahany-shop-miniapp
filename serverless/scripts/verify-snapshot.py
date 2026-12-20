"""Validate a snapshot directory without writing its SQLite database."""
from pathlib import Path
import sys,json,hashlib,sqlite3

def verify(folder):
 folder=Path(folder).resolve();manifest=json.loads((folder/'manifest.json').read_text())
 db=sqlite3.connect((folder/'pahany.sqlite').as_uri()+'?mode=ro',uri=True)
 try:
  assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok','SQLite integrity failed'
  assert not db.execute('PRAGMA foreign_key_check').fetchall(),'Foreign keys failed'
  for table,count in manifest['tables'].items():
   actual=db.execute('SELECT count(*) FROM "'+table.replace('"','""')+'"').fetchone()[0]
   assert actual==count,table+' count mismatch'
  for relative,meta in manifest['files'].items():
   file=(folder/relative).resolve();assert folder in file.parents,'Path outside snapshot'
   assert file.is_file(),relative+' missing'
   assert file.stat().st_size==meta['bytes'],relative+' size mismatch'
   assert hashlib.sha256(file.read_bytes()).hexdigest()==meta['sha256'],relative+' hash mismatch'
  tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
  if 'assets' in tables:
   for asset,mime in db.execute('SELECT provider_file_id,mime FROM assets WHERE provider=\'local\''):
    ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'}[mime]
    assert 'uploads/'+asset+'.'+ext in manifest['files'],'Asset absent: '+asset
  return {'tables':manifest['tables'],'verifiedFiles':len(manifest['files'])}
 finally:db.close()
if __name__=='__main__':print(json.dumps(verify(sys.argv[1])))
