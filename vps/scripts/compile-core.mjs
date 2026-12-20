import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const bin=createRequire(import.meta.url).resolve('typescript/bin/tsc');
const result=spawnSync(process.execPath, [bin,'-p','tsconfig.core.json'],{stdio:'inherit',shell:false});
if(result.error)throw result.error;process.exit(result.status??1);
