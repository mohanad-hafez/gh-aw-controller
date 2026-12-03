'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function parseOutputs(raw){return raw.split(/\r?\n/).filter(x=>x.trim()).map(line=>{const x=JSON.parse(line);if(!x||typeof x!=='object'||Array.isArray(x)||typeof x.type!=='string')throw Error('Invalid queued output');return{...x,type:x.type.replaceAll('-','_')};});}
function assertBudget(config){if(config.apiProxy?.maxRuns!==160||config.container?.agentTimeout!==90)throw Error('Source shared execution budget differs');if(config.apiProxy?.modelFallback?.enabled!==false||config.apiProxy?.enableTokenSteering!==false)throw Error('Source model controls differ');}
function phaseArguments(args,promptFile,sessionId,resume){
 if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(sessionId))throw Error('Exact conversation UUID required');
 const result=args.slice(),index=result.indexOf('--prompt-file');if(index<0||!result[index+1])throw Error('Native prompt-file argument required');
 if(result.some(x=>['--continue','--resume','--session-id','-r','--connect'].includes(x)||/^(--resume|--session-id|--connect)=/.test(x)))throw Error('Unexpected pre-existing conversation selector');
 result[index+1]=promptFile;const delimiter=result.indexOf('--');result.splice(delimiter<0?result.length:delimiter,0,resume?'--resume':'--session-id',sessionId);return result;
}
function terminal(items){const pr=items.filter(x=>x.type==='create_pull_request'),noop=items.filter(x=>x.type==='noop');if(pr.length>1||noop.length>1||pr.length&&noop.length)throw Error('Ambiguous publication or noop');return pr.length?'publication_requested':noop.length?'source_noop':null;}
async function orchestrate(io){
 const receipt={version:2,source_ref:io.sourceRef,started_at:new Date(io.now()).toISOString(),deadline_ms:io.deadlineMs,status:'running',phases:[],code_attempts:[]};let previousRaw='';
 const save=()=>io.save(JSON.parse(JSON.stringify(receipt)));
 const budget=()=>{if(io.now()>=io.deadlineMs)throw Error('Shared source deadline reached');};
 async function model(kind,context){budget();const phase={index:receipt.phases.length+1,kind,continue:kind!=='implementation',started_at:new Date(io.now()).toISOString(),state:'pending'};receipt.phases.push(phase);save();try{await io.model({...phase,context});phase.state='returned';}catch(e){phase.state='failed';phase.error=e.message;save();throw e;}phase.finished_at=new Date(io.now()).toISOString();const raw=io.outputs();if(!raw.startsWith(previousRaw))throw Error('Queued output history was rewritten');previousRaw=raw;const items=parseOutputs(raw);phase.queued_types=items.map(x=>x.type);phase.queue_sha256=hash(Buffer.from(raw));save();return items;}
 try{
  let items=await model('implementation',null);const end=terminal(items);
  if(end==='source_noop'){receipt.status=end;save();return receipt;}
  if(end)throw Error('Publication requested before scheduled dependency locking');
  const ready=items.filter(x=>x.type==='record_implementation');if(ready.length!==1||ready[0].phase_result!=='ready'||typeof ready[0].reason!=='string'||!ready[0].reason.trim())throw Error('Missing valid implementation handoff');
  const implementation=io.sourceState();if(!implementation.changed)throw Error('Ready handoff has no implementation changes');
  for(;;){
   budget();const attempt={index:receipt.code_attempts.length+1,state:'pending',started_at:new Date(io.now()).toISOString()};receipt.code_attempts.push(attempt);save();
   try{attempt.result=await io.code(attempt.index);attempt.state='returned';}catch(e){attempt.state='failed';attempt.error=e.message;save();throw e;}
   attempt.finished_at=new Date(io.now()).toISOString();attempt.success=attempt.result.success===true;const locked=io.sourceState();attempt.dependency_hash=locked.dependencyHash;save();
   items=await model('validation',{code_attempt:attempt.index,code_result:attempt.result});
   const now=io.sourceState(),end=terminal(items);
   if(end==='source_noop'){receipt.status=end;save();return receipt;}
   if(end==='publication_requested'){
    if(!attempt.success)throw Error('Publication requested after a failed dependency check');
    if(now.dependencyHash!==locked.dependencyHash)throw Error('Publication requested with dependency changes that have not passed scheduled checks');
    receipt.status=end;save();return receipt;
   }
   if(attempt.success&&now.dependencyHash===locked.dependencyHash)throw Error('Validation stopped without a source outcome or dependency repair');
   // The next Code pass follows actual dependency edits or an inspected failed check.
   // Model errors never enter this loop. No failed model request is replayed.
  }
 }catch(e){receipt.status='failed';receipt.error=e.message;receipt.finished_at=new Date(io.now()).toISOString();save();throw e;}
}
async function runNative(argv=process.argv.slice(2)){
 const [command,...args]=argv;if(!command)throw Error('Missing native CLI command');
 require('./lock_environment_guard.cjs').prepareEnvironment();
 const promptIndex=args.indexOf('--prompt-file');if(promptIndex<0||!args[promptIndex+1])throw Error('Native prompt-file argument required');
 const originalPrompt=fs.readFileSync(args[promptIndex+1],'utf8'),outputFile=process.env.GH_AW_SAFE_OUTPUTS;if(!outputFile)throw Error('Missing native queued-output path');
 const config=JSON.parse(fs.readFileSync(process.env.GH_AW_AWF_CONFIG_PATH||'/tmp/gh-aw/awf-config.json'));assertBudget(config);
 const sourceRoot=process.env.DECISIONBENCH_SOURCE_ROOT,manifestFile=process.env.DECISIONBENCH_SOURCE_MANIFEST,uv=process.env.DECISIONBENCH_UV;
 if(!sourceRoot||!manifestFile||!uv||!fs.existsSync(uv))throw Error('Missing pinned source or uv program');
 const manifest=JSON.parse(fs.readFileSync(manifestFile)),{capture}=require('./lock_stage_handoff.cjs');
 const binding={run_id:Number(process.env.GITHUB_RUN_ID),trial_id:process.env.GH_AW_INPUT_TRIAL_ID,phase:'controller'};
 if(!Number.isSafeInteger(binding.run_id)||!binding.trial_id)throw Error('Missing run binding');
 const dir='/tmp/gh-aw/lock-controller';fs.mkdirSync(dir,{recursive:true});
 const native=path.join(__dirname,'lock_native_phase_harness.cjs');if(!fs.existsSync(native))throw Error('Missing pinned phase-aware native harness');
 const deadlineMs=Date.now()+90*60*1000,sessionId=crypto.randomUUID();
 fs.writeFileSync(path.join(dir,'conversation.json'),JSON.stringify({session_id:sessionId,scope:'One exact conversation for all source phases'}),{flag:'wx'});
 const sourceState=()=>{const s=capture(sourceRoot,manifest,binding),originals=new Map(manifest.files.map(x=>[x.path,x.sha256]));const changed=s.deleted.length>0||s.files.some(f=>originals.get(f.path)!==f.sha256);const deps=['pyproject.toml','uv.lock'].map(p=>({path:p,sha256:s.files.find(f=>f.path===p)?.sha256||null}));return{changed,dependencyHash:hash(Buffer.from(JSON.stringify(deps)))};};
 const initialQueue=fs.existsSync(outputFile)?fs.readFileSync(outputFile,'utf8'):'';if(initialQueue.trim())throw Error('Queued outputs already present before source execution');
 async function model(phase){
  const prefix=String(phase.index).padStart(2,'0'),promptFile=path.join(dir,prefix+'-prompt.txt');
  let instruction;
  if(phase.kind==='implementation')instruction='Implement the complete requested model support, focused tests and documentation under the original source contract. Stop immediately before uv lock and uv lock --check. Do not invoke either command and do not request publication yet. Finish with one record_implementation ready datum that describes your actual edits. That datum does not run a script or publish anything. If the source contract is missing, use the original noop with the real reason instead.';
  else instruction='The workflow has directly run the native dependency commands. Their actual result is below. Continue the same task and conversation. Run the remaining original lint and tests, fix failures within scope and request the required draft PR only if those checks pass. Do not invoke either uv lock command yourself. Do not call record_implementation again. If you change dependency configuration or need to repair a failed lock check, finish this phase without a publication intent; the controller will run the dependency commands and resume you. If the source task cannot be completed, use the original noop with the actual reason. Never publish with unchecked dependency changes.\n\nActual scheduled Code result:\n'+JSON.stringify(phase.context.code_result);
  fs.writeFileSync(promptFile,(phase.kind==='implementation'?originalPrompt+'\n\n':'')+'## Workflow-controlled phase\n'+instruction+'\n',{flag:'wx'});
  const childArgs=phaseArguments(args,promptFile,sessionId,phase.continue);
  const offset=fs.existsSync(outputFile)?fs.statSync(outputFile).size:0;
  const env={...process.env,GH_AW_PHASE_SAFE_OUTPUT_OFFSET:String(offset),GH_AW_HARNESS_MAX_RETRIES:'0'};
  const startedAt=Date.now();const result=cp.spawnSync(process.execPath,[native,command,...childArgs],{env,cwd:sourceRoot,stdio:'inherit',timeout:Math.max(1,deadlineMs-Date.now()),killSignal:'SIGTERM'});
  fs.writeFileSync(path.join(dir,prefix+'-safeoutputs.jsonl'),fs.existsSync(outputFile)?fs.readFileSync(outputFile):'',{flag:'wx'});
  const {captureNativeTelemetry,verifyNativeTelemetry}=require('./lock_phase_evidence.cjs');
  let evidence;try{evidence=captureNativeTelemetry(dir,prefix);}catch(e){if(!result.error&&result.status===0)throw e;}
  if(result.error)throw result.error;if(result.status!==0)throw Error('Native model phase failed: '+String(result.status||result.signal));
  verifyNativeTelemetry(evidence,{notBeforeMs:startedAt,strategy:phase.continue?'resume':'restart'});
 }
 async function code(index){
  const commands=[],started=process.hrtime.bigint();for(const argv of [['lock'],['lock','--check']]){
   const p=cp.spawnSync(uv,argv,{cwd:sourceRoot,env:process.env,encoding:'utf8',timeout:Math.max(1,deadlineMs-Date.now()),maxBuffer:4*1024*1024});
   const item={program:uv,args:argv,exit_code:p.status,signal:p.signal||null,error:p.error?.message||null,stdout:p.stdout||'',stderr:p.stderr||''};commands.push(item);fs.writeFileSync(path.join(dir,'code-'+String(index).padStart(2,'0')+'.json'),JSON.stringify({commands},null,2));if(p.error||p.status!==0)break;
  }
  return{success:commands.length===2&&commands.every(x=>x.exit_code===0),commands,seconds:Number(process.hrtime.bigint()-started)/1e9,direct_model_client_invocations:0};
 }
 return orchestrate({sourceRef:manifest.ref,deadlineMs,now:Date.now,model,code,sourceState,outputs:()=>fs.existsSync(outputFile)?fs.readFileSync(outputFile,'utf8'):'',save:r=>fs.writeFileSync(path.join(dir,'RECEIPT.json'),JSON.stringify(r,null,2))});
}
if(require.main===module)runNative().catch(e=>{process.stderr.write('lock-controller: '+e.message+'\n');process.exitCode=1;});
module.exports={orchestrate,parseOutputs,assertBudget,terminal,phaseArguments,runNative};
