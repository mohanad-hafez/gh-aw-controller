'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const {phaseArguments,parseOutputs}=require('./lock_phase_controller.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function orchestrate(io){
 const result={version:1,status:'running',phases:[],code_commands:[],started_at:new Date(io.now()).toISOString()};let prior='';
 const save=()=>io.save(structuredClone(result)),budget=()=>{if(io.now()>=io.deadline)throw Error('Source ten-minute deadline reached');};
 const model=async(kind,context)=>{budget();const record={kind,started_at:new Date(io.now()).toISOString()};result.phases.push(record);save();try{await io.model({kind,context,resume:kind!=='prepare'});record.state='returned';}catch(e){record.state='failed';record.error=e.message;throw e;}finally{record.finished_at=new Date(io.now()).toISOString();save();}const raw=io.outputs();if(!raw.startsWith(prior))throw Error('Output history changed');prior=raw;return parseOutputs(raw);};
 try{
  const before=await model('prepare',null);
  if(before.some(x=>['create_pull_request','push_to_pull_request_branch','noop'].includes(x.type)))throw Error('Source task ended before required compilation and tests');
  const ready=before.filter(x=>x.type==='record_tidy_ready');if(ready.length!==1||ready[0].stage_result!=='ready_for_recompile'||!String(ready[0].reason||'').trim())throw Error('Missing source preparation handoff');
  budget();const command={command:'make recompile',started_at:new Date(io.now()).toISOString()};result.code_commands.push(command);save();command.result=await io.code();command.finished_at=new Date(io.now()).toISOString();save();
  const after=await model('finish',{compile:command.result});
  if(command.result.exit_code!==0)throw Error('Native compilation failed; retain the agent explanation and do not publish');
  const terminal=after.filter(x=>['create_pull_request','push_to_pull_request_branch','noop'].includes(x.type));if(terminal.length!==1)throw Error('Exactly one final source outcome is required');
  result.status=terminal[0].type==='noop'?'source_noop':'publication_requested';result.finished_at=new Date(io.now()).toISOString();save();return result;
 }catch(e){result.status='failed';result.error=e.message;result.finished_at=new Date(io.now()).toISOString();save();throw e;}
}
async function main(args=process.argv.slice(2)){
 require('./tidy_environment_guard.cjs').prepareEnvironment();
 const [command,...original]=args;if(!command)throw Error('Missing native CLI command');const at=original.indexOf('--prompt-file');if(at<0||!original[at+1])throw Error('Missing source prompt');
 const prompt=fs.readFileSync(original[at+1],'utf8'),queue=process.env.GH_AW_SAFE_OUTPUTS,source=process.env.TIDY_SOURCE_ROOT;if(!queue||!source)throw Error('Missing immutable source binding');
 const config=JSON.parse(fs.readFileSync(process.env.GH_AW_AWF_CONFIG_PATH||'/tmp/gh-aw/awf-config.json'));if(config.container.agentTimeout!==10||config.apiProxy.maxRuns!==160||config.apiProxy.modelFallback?.enabled!==false||config.apiProxy.enableTokenSteering!==false)throw Error('Common bounded source runtime differs');
 if(fs.existsSync(queue)&&fs.readFileSync(queue,'utf8').trim())throw Error('Prior queued outputs exist');
 const dir='/tmp/gh-aw/tidy-controller';fs.mkdirSync(dir,{recursive:true});const deadline=Date.now()+600000,session=crypto.randomUUID();
 const makefile=fs.readFileSync(path.join(source,'Makefile'));if(hash(makefile)!==process.env.TIDY_MAKEFILE_SHA256)throw Error('Unverified native Makefile');
 fs.writeFileSync(path.join(dir,'conversation.json'),JSON.stringify({session_id:session}),{flag:'wx'});
 const model=async phase=>{
  const name=phase.kind,promptFile=path.join(dir,name+'-prompt.txt');
  const instruction=phase.kind==='prepare'?'Follow the complete source Tidy instructions through step4. Check for an existing qualifying Tidy PR, run the required formatting and lint commands, and repair only clear related issues. Stop immediately before step5. Do not invoke make recompile and do not publish or finish with noop yet, even if formatting made no changes. Record one record_tidy_ready datum with stage_result ready_for_recompile and a factual reason. The workflow then runs step5 directly.':'The workflow has run the unchanged step5 command directly. Its actual result is below. Continue the same source task from step6. Run the original tests, inspect failures, and repair only failures related to the original formatting/lint changes. Follow step7 to exclude workflow edits and then step8 to create or update the qualifying Tidy PR, or report the justified clean result with noop. Do not repeat make recompile and do not call record_tidy_ready again. If compilation failed, explain it and do not request publication.\n'+JSON.stringify(phase.context.compile);
  fs.writeFileSync(promptFile,(phase.resume?'':prompt+'\n\n')+'## Workflow-controlled phase\n'+instruction+'\n',{flag:'wx'});
  const offset=fs.existsSync(queue)?fs.statSync(queue).size:0,started=Date.now(),child=cp.spawnSync(process.execPath,[path.join(__dirname,'lock_native_phase_harness.cjs'),command,...phaseArguments(original,promptFile,session,phase.resume)],{cwd:source,env:{...process.env,GH_AW_PHASE_SAFE_OUTPUT_OFFSET:String(offset),GH_AW_HARNESS_MAX_RETRIES:'0'},stdio:'inherit',timeout:Math.max(1,deadline-Date.now()),killSignal:'SIGTERM'});
  fs.writeFileSync(path.join(dir,name+'-outputs.jsonl'),fs.existsSync(queue)?fs.readFileSync(queue):'',{flag:'wx'});
  const {captureNativeTelemetry,verifyNativeTelemetry}=require('./lock_phase_evidence.cjs');let evidence;try{evidence=captureNativeTelemetry(dir,name);}catch(e){if(!child.error&&child.status===0)throw e;}if(child.error)throw child.error;if(child.status!==0)throw Error('Native source model phase failed: '+String(child.status||child.signal));verifyNativeTelemetry(evidence,{notBeforeMs:started,strategy:phase.resume?'resume':'restart'});
 };
 const code=async()=>{if(hash(fs.readFileSync(path.join(source,'Makefile')))!==hash(makefile))throw Error('Model changed the native command definition');const started=process.hrtime.bigint(),r=cp.spawnSync('make',['recompile'],{cwd:source,env:process.env,encoding:'utf8',maxBuffer:30*1024*1024,timeout:Math.max(1,deadline-Date.now()),killSignal:'SIGTERM'});const result={command:['make','recompile'],exit_code:r.status,error:r.error?.message||null,signal:r.signal||null,seconds:Number(process.hrtime.bigint()-started)/1e9,stdout:r.stdout||'',stderr:r.stderr||'',direct_model_calls:0};fs.writeFileSync(path.join(dir,'make-recompile.json'),JSON.stringify(result,null,2));return result;};
 return orchestrate({now:Date.now,deadline,model,code,outputs:()=>fs.existsSync(queue)?fs.readFileSync(queue,'utf8'):'',save:r=>fs.writeFileSync(path.join(dir,'RESULT.json'),JSON.stringify(r,null,2))});
}
if(require.main===module)main().catch(e=>{process.stderr.write('tidy-controller: '+e.message+'\n');process.exitCode=1;});
module.exports={orchestrate,main};
