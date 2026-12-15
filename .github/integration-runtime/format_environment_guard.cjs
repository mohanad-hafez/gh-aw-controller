'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {SOURCE,MAKE}=require('./format_phase_controller.cjs'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function bindEngineWorkingDirectory(source,env=process.env){
 const workspace=fs.realpathSync(env.GITHUB_WORKSPACE),resolved=fs.realpathSync(source);assert.equal(resolved,path.join(workspace,'format-source'),'Engine must use the verified source checkout inside the owned workspace');env.GH_AW_ENGINE_CWD=resolved;return resolved;
}
function prepareEnvironment(){
 const source=process.env.FORMAT_SOURCE_ROOT;assert(source,'Missing frozen formatter source binding');bindEngineWorkingDirectory(source);assert.equal(hash(fs.readFileSync(path.join(source,'Makefile'))),MAKE,'Formatter source Makefile differs');assert.equal(process.env.FORMAT_MAKEFILE_SHA256,MAKE,'Formatter profile differs');
 const tools='/tmp/gh-aw/format-installed-tools',record=JSON.parse(fs.readFileSync(tools+'/manifest.json'));assert.equal(record.source_ref,SOURCE);assert.equal(hash(fs.readFileSync(tools+'/golangci-lint')),record.sha256,'Prepared source linter differs');assert.equal(hash(fs.readFileSync(tools+'/actionlint')),record.actionlint_sha256,'Source-installed actionlint differs');
 for(const name of ["actionlint","gosec","govulncheck","gopls","golangci-lint","shellcheck"]){assert.equal(hash(fs.readFileSync(tools+'/'+name)),record.tools?.[name],'Source-installed tool differs: '+name);}
 const formatter=path.join(source,'actions/setup/js/node_modules/.bin');assert(fs.existsSync(formatter+'/prettier'),'Pinned source formatter missing');const packageFile=path.join(source,'actions/setup/js/node_modules/prettier/package.json');assert.equal(JSON.parse(fs.readFileSync(packageFile)).version,'3.9.10','Source formatter version differs');
 // This revision invokes the source-local formatter directly. Do not force
 // unrelated compiler package-metadata reads into offline mode.
 process.env.PATH=formatter+path.delimiter+tools+path.delimiter+process.env.PATH;
 const node24=require('./format_node24.cjs').prepare(process.env);const directory='/tmp/gh-aw/format-tools';fs.mkdirSync(directory,{recursive:true});const wrapper=directory+'/make',script=path.join(__dirname,'format_make_context.cjs');fs.writeFileSync(wrapper,'#!/bin/sh\nexec '+JSON.stringify(node24.binary)+' '+JSON.stringify(script)+' "$@"\n',{mode:0o755});process.env.PATH=directory+path.delimiter+process.env.PATH;
 fs.mkdirSync('/tmp/gh-aw/format-controller',{recursive:true});fs.writeFileSync('/tmp/gh-aw/format-controller/environment.json',JSON.stringify({node24,source,source_ref:SOURCE,makefile_sha256:MAKE,formatter:'3.9.10',test_context:'Same fixed private-temporary-filesystem source test worker in both arms, original command and failures preserved.'}));return{source,source_ref:SOURCE,makefile_sha256:MAKE};
}
module.exports={prepareEnvironment,bindEngineWorkingDirectory};
