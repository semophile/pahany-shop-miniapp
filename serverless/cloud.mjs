import {spawnSync} from 'node:child_process';import fs from 'node:fs';
const env={...process.env};for(const line of fs.readFileSync('.env.serverless','utf8').replace(/^\uFEFF/,'').split(/\r?\n/)){const i=line.indexOf('=');if(i>0)env[line.slice(0,i)]=line.slice(i+1);}
const r=spawnSync(process.execPath,['node_modules/@tgcloud/cli/bin/tgcloud.js',...process.argv.slice(2)],{env,encoding:'utf8'});for(const output of [r.stdout,r.stderr])if(output)process.stdout.write(output.replaceAll(env.TGCLOUD_TOKEN,'[REDACTED]'));process.exit(r.status??1);
