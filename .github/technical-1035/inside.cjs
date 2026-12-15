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
 const x=cp.spawnSync('make',[target],{stdio:'inherit',timeout:900000});
 console.log('NATIVE_RESULT '+JSON.stringify({target,status:x.status,signal:x.signal,error:x.error?.message,version:get('node','--version'),binary:get('node','-p','process.execPath')}));
 if(x.status!==0)failed=true;
}
console.log('LOCAL_DIFF '+get('git','diff','--stat','HEAD').slice(-1500));if(failed)process.exitCode=1;
