"""Create/download a WAL-safe source snapshot. Does not stop/reconfigure the app."""
from pathlib import Path
import paramiko, datetime, shlex, hashlib
root=Path(__file__).resolve().parents[1]
config=dict(line.split('=',1) for line in (root.parent/'pahany/.env.ssh').read_text(encoding='utf-8-sig').splitlines() if '=' in line)
stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d-%H%M%S')
folder='/opt/pahany-backups/serverless-'+stamp
script='''import sqlite3,pathlib,tarfile,json,hashlib,os
folder=pathlib.Path(FOLDER)
folder.mkdir(mode=0o700)
source=sqlite3.connect('file:/opt/pahany/data/pahany.sqlite?mode=ro',uri=True)
target=sqlite3.connect(str(folder/'pahany.sqlite'))
source.backup(target)
assert target.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
assert not target.execute('PRAGMA foreign_key_check').fetchall()
counts={name:target.execute('SELECT count(*) FROM "'+name.replace('"','""')+'"').fetchone()[0] for (name,) in target.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")}
target.close();source.close()
manifest={'tables':counts,'files':{}}
with tarfile.open(str(folder)+'.tar.gz','w:gz') as archive:
 archive.add(folder/'pahany.sqlite',arcname='pahany.sqlite')
 for file in pathlib.Path('/opt/pahany/data/uploads').iterdir():
  if file.is_file():
   manifest['files']['uploads/'+file.name]={'bytes':file.stat().st_size,'sha256':hashlib.sha256(file.read_bytes()).hexdigest()}
   archive.add(file,arcname='uploads/'+file.name)
 (folder/'manifest.json').write_text(json.dumps(manifest))
 archive.add(folder/'manifest.json',arcname='manifest.json')
os.chmod(str(folder)+'.tar.gz',0o600)
print(json.dumps({'tables':counts,'mediaFiles':len(manifest['files'])}))
'''.replace('FOLDER',repr(folder))
ssh=paramiko.SSHClient();ssh.load_system_host_keys();ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
try:
 ssh.connect(config['PAHANY_SSH_HOST'],username=config['PAHANY_SSH_USER'],password=config['PAHANY_SSH_PASSWORD'],timeout=12,look_for_keys=False,allow_agent=False)
 _,out,err=ssh.exec_command('python3 -c '+shlex.quote(script),timeout=120)
 result=out.read().decode();error=err.read().decode()
 if out.channel.recv_exit_status()!=0:raise RuntimeError(error)
 print(result.strip())
 dest=root/'.migration'/('snapshot-'+stamp+'.tar.gz');dest.parent.mkdir(exist_ok=True)
 with ssh.open_sftp() as sftp:sftp.get(folder+'.tar.gz',str(dest))
 print('Snapshot:',dest);print('SHA256:',hashlib.sha256(dest.read_bytes()).hexdigest())
finally:ssh.close()
