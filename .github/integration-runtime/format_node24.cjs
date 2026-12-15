'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const VERSION='v24.22.3',SDK='/opt/hostedtoolcache/node/24.22.3/x64/bin/node',TOOLS='/tmp/gh-aw/format-installed-tools';
function digest(binary){
 const meta=fs.lstatSync(binary);
 assert(meta.isFile()&&!meta.isSymbolicLink(),'Need a regular Node executable');
 assert.equal(fs.realpathSync(binary),binary,'Node path must be canonical');
 assert(meta.size>0&&meta.size<256*1024*1024);
 const fd=fs.openSync(binary,'r'),buf=Buffer.alloc(1024*1024),hash=crypto.createHash('sha256');
 try{let n;while((n=fs.readSync(fd,buf,0,buf.length,null))>0)hash.update(buf.subarray(0,n));}finally{fs.closeSync(fd);}
 return hash.digest('hex');
}
function version(binary){
 return cp.execFileSync(binary,['--version'],{encoding:'utf8',timeout:10000,env:{PATH:'/usr/bin:/bin'}}).trim();
}
function stage(main,tests){
 assert.equal(main,TOOLS);assert.equal(tests,path.join(process.env.RUNNER_TEMP,'format-native-tools'));
 assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');
 const sha256=digest(SDK);assert.equal(version(SDK),VERSION);
 for(const dir of [main,tests]){
  assert.equal(fs.realpathSync(dir),dir);const file=path.join(dir,'node');
  fs.copyFileSync(SDK,file,fs.constants.COPYFILE_EXCL);fs.chmodSync(file,0o555);assert.equal(digest(file),sha256);assert.equal(version(file),VERSION);
 }
 return {version:VERSION,sha256,source:SDK};
}
function verify(dir,record){
 assert.equal(record?.source,SDK);assert.equal(record.version,VERSION);assert.match(record.sha256,/^[0-9a-f]{64}$/);
 const binary=path.join(dir,'node');assert.equal(digest(binary),record.sha256);assert.equal(version(binary),VERSION);
 return binary;
}
function select(env,dir,record){
 const binary=verify(dir,record);env.PATH=[dir,...env.PATH.split(path.delimiter).filter(s=>s!==dir)].join(path.delimiter);
 const resolved=cp.execFileSync('node',['-p','process.execPath'],{encoding:'utf8',timeout:10000,env:{PATH:env.PATH}}).trim();
 assert.equal(resolved,binary,'Incorrect Node resolution in the command environment');
 return binary;
}
function prepare(env){
 const record=JSON.parse(fs.readFileSync(TOOLS+'/manifest.json','utf8')).node24;
 return {binary:select(env,TOOLS,record),...record};
}
function bindWorker(dir,record){
 assert.equal(dir,path.join(process.env.RUNNER_TEMP,'format-native-tools'));verify(dir,record);assert.equal(digest(SDK),record.sha256);
 return SDK;
}
module.exports={VERSION,SDK,stage,prepare,bindWorker};
