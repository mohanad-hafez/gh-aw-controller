'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),a=require('node:assert/strict'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),tmp=process.env.RUNNER_TEMP,actions=tmp+'/gh-aw/actions',ref='789cc9c2da60fca3b4e0396591c7179be3b5d9eb';
const run=(cmd,args,options={})=>cp.execFileSync(cmd,args,{stdio:'inherit',...options});
const read=f=>JSON.parse(fs.readFileSync(f)),workspace=process.env.GITHUB_WORKSPACE;
function prepare(){
 a.equal(process.cwd(),workspace);a.equal(process.version,'v24.22.3');a.equal(process.getuid()>0,true);
 fs.mkdirSync(actions,{recursive:true});fs.mkdirSync('/tmp/gh-aw',{recursive:true});
 const inputs=read(__dirname+'/pins.json');
 for(const [name,digest] of Object.entries(inputs)){
  const b=fs.readFileSync('.github/integration-runtime/'+name);a.equal(hash(b),digest,name);
  fs.writeFileSync(actions+'/'+name,b,{flag:'wx'});
 }
 fs.copyFileSync(__dirname+'/inside.cjs',actions+'/inside.cjs',fs.constants.COPYFILE_EXCL);
 const m=read(actions+'/source-manifest.json');a.equal(m.ref,ref);a.equal(m.files.length,12200);
 for(const f of m.files)a.equal(hash(fs.readFileSync('format-source/'+f.path)),f.sha256,f.path);
 const files=cp.execFileSync('git',['ls-files','-z'],{cwd:'format-source',encoding:'utf8',maxBuffer:8000000}).split('\0').filter(Boolean);a.deepEqual(files.sort(),m.files.map(f=>f.path).sort());
 for(const n of ['mod','build','npm'])fs.mkdirSync('format-source/.integration-test-cache/'+n,{recursive:true});
 fs.appendFileSync('format-source/.git/info/exclude','\n.integration-test-cache/\n');
 console.log('SOURCE_CHECK '+JSON.stringify({ref:m.ref,verified:m.files.length}));
}
function dockerArgs(config,worker,tools,area){
 const args=worker.dockerArgs({...config,name:'tidy-test-'+crypto.randomBytes(12).toString('hex')});
 const cut=args.indexOf('--entrypoint');a(cut>0);a.deepEqual(args.splice(cut),['--entrypoint','/usr/bin/make',worker.IMAGE,'test']);
 for(const mount of [area+',dst=/tmp/gh-aw','/tmp/gh-aw/format-installed-tools,dst=/tmp/gh-aw/format-installed-tools,readonly',tools+',dst='+tools+',readonly'])args.push('--mount','type=bind,src='+mount);
 for(const [k,v] of Object.entries({FORMAT_SOURCE_ROOT:config.source,FORMAT_MAKEFILE_SHA256:'bfe406f21bb641b3f952825b5a749e898e4964eab12e3f3dc3d85c1549488628',GH_AW_ENGINE_CWD:config.source}))args.push('--env',k+'='+v);
 args.push('--entrypoint','/opt/format-native-tools/node',worker.IMAGE,tools+'/inside.cjs');
 return args;
}
async function execute(){
 const worker=require(actions+'/format_isolated_test_worker.cjs'),bridge=require(actions+'/format_test_bridge.cjs');
 const config=bridge.boundConfig(),area=tmp+'/g7c1-sandbox';fs.mkdirSync(area);fs.mkdirSync(area+'/format-installed-tools');
 run('node',['--test',actions+'/format_test_bridge.test.cjs']);run('docker',['pull',worker.IMAGE]);
 const child=cp.spawn('node',[actions+'/format_test_bridge.cjs'],{stdio:['ignore','inherit','inherit']});
 try{
  const ready=tmp+'/gh-aw/format-test-worker/READY.json';
  for(let i=0;i<100&&!fs.existsSync(ready);i++)await new Promise(resolve=>setTimeout(resolve,100));
  a(fs.statSync(bridge.SOCKET).isSocket());const r=read(ready);a.equal(r.pid,child.pid);a.equal(r.source_ref,ref);a.equal(r.node24_source,config.node);console.log('BRIDGE_READY '+JSON.stringify(r));
  run('docker',dockerArgs(config,worker,actions,area));
 }finally{child.kill('SIGTERM')}
}
if(require.main===module){if(process.argv[2]==='prepare')prepare();else if(process.argv[2]==='execute')execute().catch(err=>{console.error(err.message);process.exitCode=1});else throw Error('Unknown mode')}
module.exports={dockerArgs};

