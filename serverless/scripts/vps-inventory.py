from pathlib import Path
import paramiko,json
r=Path('../pahany');c=dict(l.split('=',1) for l in (r/'.env.ssh').read_text(encoding='utf-8-sig').splitlines() if '=' in l)
s=paramiko.SSHClient();s.load_system_host_keys();s.set_missing_host_key_policy(paramiko.AutoAddPolicy());s.connect(c['PAHANY_SSH_HOST'],username=c['PAHANY_SSH_USER'],password=c['PAHANY_SSH_PASSWORD'],timeout=20,look_for_keys=False,allow_agent=False)
cmd="python3 - <<'PY'\nimport sqlite3,json,os\ndb=sqlite3.connect('/opt/pahany/data/pahany.sqlite');print(json.dumps({'tables':db.execute(\"SELECT name FROM sqlite_master WHERE type='table'\").fetchall(),'products':db.execute('SELECT count(*) FROM products').fetchone()[0],'assets':db.execute('SELECT count(*),sum(size) FROM assets').fetchone(),'uploadsBytes':sum(os.path.getsize('/opt/pahany/data/uploads/'+n) for n in os.listdir('/opt/pahany/data/uploads'))}))\nPY"
_,o,e=s.exec_command(cmd);print(o.read().decode());print(e.read().decode());s.close()
