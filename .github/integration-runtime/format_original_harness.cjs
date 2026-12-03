'use strict';
const cp=require('node:child_process'),path=require('node:path'),fs=require('node:fs');
const record={started_at:new Date().toISOString(),status:'pending'};
try{
 require('./format_environment_guard.cjs').prepareEnvironment();const startedAt=Date.now();
 const result=cp.spawnSync(process.execPath,[path.join(__dirname,'integrated_auto_harness.cjs'),...process.argv.slice(2)],{stdio:'inherit',env:process.env,cwd:process.env.FORMAT_SOURCE_ROOT});
 record.exit_code=result.status;record.signal=result.signal;record.status=result.status===0&&!result.error?'returned':'failed';record.error=result.error?.message||null;
 const {captureNativeTelemetry,verifyNativeTelemetry}=require('./lock_phase_evidence.cjs');let evidence;try{evidence=captureNativeTelemetry('/tmp/gh-aw/format-controller','original');}catch(e){if(!result.error&&result.status===0)throw e;}
 if(result.error)throw result.error;if(result.status===0)record.native_attempt=verifyNativeTelemetry(evidence,{notBeforeMs:startedAt,strategy:'restart'});process.exitCode=result.status===null?1:result.status;
}catch(e){record.status='failed';record.error=e.message;process.stderr.write('format-original: '+e.message+'\n');process.exitCode=1;}
finally{record.finished_at=new Date().toISOString();const dir='/tmp/gh-aw/format-controller';fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/original-completion.json',JSON.stringify(record,null,2));}
