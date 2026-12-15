'use strict';
const a=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs');
const guard=require('./format_environment_guard.cjs'),node24=require('./format_node24.cjs');
const {source}=guard.prepareEnvironment();a.equal(process.cwd(),source);a.equal(process.env.GH_AW_ENGINE_CWD,source);
const get=(cmd,...args)=>cp.execFileSync(cmd,args,{encoding:'utf8'}).trim(),read=f=>JSON.parse(fs.readFileSync(f));
const receipt=read('/tmp/gh-aw/format-controller/environment.json'),worker=read('/opt/format-native-tools/manifest.json');
a.equal(receipt.node24.sha256,worker.node24.sha256);a.equal(process.version,node24.VERSION);
a.equal(get('node','--version'),node24.VERSION);a.equal(get('node','-p','process.execPath'),receipt.node24.binary);a.equal(get('which','make'),'/tmp/gh-aw/format-tools/make');
a.equal(get('/opt/format-native-tools/node','--version'),node24.VERSION);
a.equal(get('git','rev-parse','HEAD'),receipt.source_ref);
console.log('ENVIRONMENT '+JSON.stringify(receipt));
let failed=false;for(const target of ['check-node-version','fmt','lint']){
 const inventory=phase=>{const tracked=get('git','diff','--name-only','--diff-filter=ACDMR','HEAD'),extra=get('git','ls-files','--others','--exclude-standard'),paths=[...new Set([tracked,extra].join('\n').split('\n').filter(Boolean))].sort();console.log('FORMAT_INPUT '+JSON.stringify({phase,head:get('git','rev-parse','HEAD'),origin:get('git','rev-parse','origin/main'),paths,eligible:paths.filter(f=>/\.(go|js|cjs|mjs|ts|json)$/.test(f)&&fs.existsSync(f))}))}
 if(target==='fmt')inventory('before');
 const x=target==='fmt'?cp.spawnSync('/bin/bash',['--noprofile','--norc','-c',"set -uo pipefail\nset +e\nmake fmt 2>&1 | tail -15\nrc=(\"${PIPESTATUS[@]}\")\nprintf 'FORMAT_PIPE {\"make\":%s,\"tail\":%s}\\n' \"${rc[0]}\" \"${rc[1]}\"\nif (( rc[0] != 0 )); then exit \"${rc[0]}\"; fi\nexit \"${rc[1]}\""],{stdio:'inherit',timeout:900000}):cp.spawnSync('make',[target],{stdio:'inherit',timeout:900000});
 if(target==='fmt')inventory('after');
 console.log('NATIVE_RESULT '+JSON.stringify({target,status:x.status,signal:x.signal,error:x.error?.message,version:get('node','--version'),binary:get('node','-p','process.execPath')}));
 if(x.status!==0)failed=true;
}
console.log('LOCAL_DIFF '+get('git','diff','--stat','HEAD').slice(-1500));if(failed)process.exitCode=1;
