'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
function prepareEnvironment(){
 const source=process.env.TIDY_SOURCE_ROOT,expected=process.env.TIDY_MAKEFILE_SHA256;if(!source||!expected)throw Error('Missing frozen Tidy source binding');
 const actual=crypto.createHash('sha256').update(fs.readFileSync(path.join(source,'Makefile'))).digest('hex');if(actual!==expected)throw Error('Native Tidy Makefile changed');
 const directory='/tmp/gh-aw/tidy-tools';fs.mkdirSync(directory,{recursive:true});const wrapper=path.join(directory,'make'),script=path.join(__dirname,'tidy_make_context.cjs');
 // Keep the tested source test environment in both arms. The parent keeps its own environment.
 const content='#!/bin/sh\nexec '+JSON.stringify(process.execPath)+' '+JSON.stringify(script)+' "$@"\n';fs.writeFileSync(wrapper,content,{mode:0o755});process.env.PATH=directory+path.delimiter+process.env.PATH;
 fs.mkdirSync('/tmp/gh-aw/tidy-controller',{recursive:true});fs.writeFileSync('/tmp/gh-aw/tidy-controller/environment.json',JSON.stringify({source,makefile_sha256:actual,test_context:'Original test targets run without GitHub token environment names and with public HTTP denied; local test servers remain available.',test_context_review:'tidy/TEST-CONTEXT-REVIEW-V3.json'}));
 return {source,makefile_sha256:actual};
}
module.exports={prepareEnvironment};
