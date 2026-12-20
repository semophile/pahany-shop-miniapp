from pathlib import Path
import paramiko
config=dict(line.split('=',1) for line in Path('.env.ssh').read_text(encoding='utf-8-sig').splitlines() if '=' in line)
ssh=paramiko.SSHClient()
ssh.load_system_host_keys()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(config['PAHANY_SSH_HOST'],username=config['PAHANY_SSH_USER'],password=config['PAHANY_SSH_PASSWORD'],timeout=15,look_for_keys=False,allow_agent=False)
cmd="uname -s; cat /etc/os-release | head -3; command -v node; node --version 2>/dev/null; command -v caddy; ss -ltnp | head -12; ls -ld /opt/* 2>/dev/null"
_,stdout,stderr=ssh.exec_command(cmd,timeout=20)
print(stdout.read().decode());print(stderr.read().decode());ssh.close()
