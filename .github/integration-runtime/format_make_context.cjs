'use strict';
const cp=require('child_process');
const testTargets=new Set(['test','test-unit','test-integration','agent-report-progress','agent-report-progress-lint']);
function nativeTestEnvironment(args,original){
 const env={...original},test=args.some(x=>testTargets.has(x));if(!test)return{env,test:false,removed_credentials:[]};
 const removed=[];for(const name of ['GH_TOKEN','GITHUB_TOKEN','GITHUB_ENTERPRISE_TOKEN','GH_ENTERPRISE_TOKEN']){if(Object.hasOwn(env,name))removed.push(name);delete env[name];}
 for(const name of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'])env[name]='http://127.0.0.1:9';
 env.NO_PROXY=env.no_proxy='localhost,127.0.0.1,::1';return{env,test:true,removed_credentials:removed};
}
async function run(args=process.argv.slice(2)){
 const context=nativeTestEnvironment(args,process.env);require('./format_node24.cjs').prepare(context.env);
 if(context.test&&process.env.FORMAT_TEST_BRIDGE_SOCKET){
  const fs=require('fs'),assert=require('assert/strict'),bridge=require('./format_test_bridge.cjs');
  assert.equal(process.env.FORMAT_TEST_BRIDGE_SOCKET,bridge.SOCKET);assert.equal(fs.realpathSync(process.cwd()),fs.realpathSync(process.env.FORMAT_SOURCE_ROOT));
  const result=await bridge.client(args);process.exitCode=result.exit_code;return;
 }
 const result=cp.spawnSync('/usr/bin/make',args,{env:context.env,stdio:'inherit'});
 if(result.error)throw result.error;process.exitCode=result.status===null?1:result.status;
}
if(require.main===module)run().catch(e=>{process.stderr.write('tidy-make: '+e.message+'\n');process.exitCode=69;});module.exports={nativeTestEnvironment,run};
