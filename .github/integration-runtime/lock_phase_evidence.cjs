'use strict';
const fs=require('fs'),path=require('path');
function verifyNativeTelemetry(value,{notBeforeMs=0,strategy}={}){
 if(value?.attempts!==1||value.exit_code!==0||!Array.isArray(value.attempt_results)||value.attempt_results.length!==1)throw Error('Native model phase did not complete one clean attempt');
 const attempt=value.attempt_results[0];
 if(attempt.exit_code!==0||attempt.outcome!=='success'||!Array.isArray(attempt.failure_classes)||attempt.failure_classes.length)throw Error('Native model failure was masked by an outer success');
 if(!Number.isFinite(attempt.started_at)||attempt.started_at<notBeforeMs||!Number.isFinite(attempt.finished_at)||attempt.finished_at<attempt.started_at)throw Error('Native model evidence is stale or incomplete');
 if(strategy&&attempt.strategy!==strategy)throw Error('Native conversation strategy differs');
 return {attempts:1,raw_exit_code:attempt.exit_code,strategy:attempt.strategy,started_at:attempt.started_at,finished_at:attempt.finished_at};
}
function captureNativeTelemetry(destination,name){
 const directory=process.env.GH_AW_HARNESS_TELEMETRY_DIR||path.join(process.env.GH_AW_TMP_DIR||'/tmp/gh-aw','agent');
 const source=path.join(directory,'harness_retry.json');if(!fs.existsSync(source))throw Error('Native model telemetry is missing');
 const bytes=fs.readFileSync(source);fs.writeFileSync(path.join(destination,name+'-native-harness.json'),bytes,{flag:'wx'});
 const evidence=process.env.GH_AW_AWF_EXECUTION_EVIDENCE_FILE||'/tmp/gh-aw/agent_execution.json';if(fs.existsSync(evidence))fs.copyFileSync(evidence,path.join(destination,name+'-execution-evidence.json'));
 return JSON.parse(bytes);
}
module.exports={verifyNativeTelemetry,captureNativeTelemetry};
