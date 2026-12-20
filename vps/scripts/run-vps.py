from pathlib import Path
import paramiko,sys
config=dict(line.split('=',1) for line in Path('.env.ssh').read_text(encoding='utf-8-sig').splitlines() if '=' in line)
ssh=paramiko.SSHClient();ssh.load_system_host_keys();ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(config['PAHANY_SSH_HOST'],username=config['PAHANY_SSH_USER'],password=config['PAHANY_SSH_PASSWORD'],timeout=20,look_for_keys=False,allow_agent=False)
script=Path(sys.argv[1]).read_text(encoding='utf-8-sig')
stdin,stdout,stderr=ssh.exec_command('bash -se',timeout=600)
stdin.write(script);stdin.channel.shutdown_write()
for line in stdout: print(line.rstrip(),flush=True)
err=stderr.read().decode();status=stdout.channel.recv_exit_status()
if err: print(err,flush=True)
ssh.close();sys.exit(status)
