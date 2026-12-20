from pathlib import Path
import paramiko,os,sys
sys.stdout.reconfigure(encoding="utf-8")
config=dict(line.split('=',1) for line in Path('.env.ssh').read_text(encoding='utf-8-sig').splitlines() if '=' in line)
ssh=paramiko.SSHClient();ssh.load_system_host_keys();ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy());ssh.connect(config['PAHANY_SSH_HOST'],username=config['PAHANY_SSH_USER'],password=config['PAHANY_SSH_PASSWORD'],timeout=20,look_for_keys=False,allow_agent=False)
sftp=ssh.open_sftp()
def mkdir(path):
 try:sftp.stat(path)
 except FileNotFoundError:sftp.mkdir(path)
def tree(local,remote):
 mkdir(remote)
 for p in Path(local).iterdir():
  r=remote+'/'+p.name
  if p.is_dir():tree(p,r)
  else:sftp.put(str(p),r)
for folder in ['.build','dist','migrations']:tree(folder,'/opt/pahany/'+folder)
mkdir('/opt/pahany/scripts')
sftp.put('scripts/migrate-sqlite.mjs','/opt/pahany/scripts/migrate-sqlite.mjs')
sftp.put('package.json','/opt/pahany/package.json')
env=Path('.env').read_text(encoding='utf-8-sig').replace('DATABASE_PATH=data/pahany.sqlite','DATABASE_PATH=/opt/pahany/data/pahany.sqlite').replace('MEDIA_ROOT=data/uploads','UPLOADS_PATH=/opt/pahany/data/uploads')
with sftp.open('/opt/pahany/.env','w') as f:f.write(env)
sftp.chmod('/opt/pahany/.env',0o600)
for local,remote in [('scripts/pahany.service','/etc/systemd/system/pahany.service'),('scripts/Pahany.Caddyfile','/etc/caddy/Caddyfile')]:
 with sftp.open(remote,'w') as f:f.write(Path(local).read_text(encoding='utf-8-sig'))
sftp.close()
cmd='chown -R pahany:pahany /opt/pahany && cd /opt/pahany && runuser -u pahany -- node --env-file=.env scripts/migrate-sqlite.mjs && systemctl daemon-reload && systemctl enable --now pahany && systemctl restart pahany && caddy validate --config /etc/caddy/Caddyfile && systemctl reload caddy && systemctl is-active pahany caddy'
_,out,err=ssh.exec_command(cmd,timeout=45);print(out.read().decode());print(err.read().decode());code=out.channel.recv_exit_status();ssh.close();raise SystemExit(code)
