'use strict';
const fs=require('fs');
function phaseOffset(value=process.env.GH_AW_PHASE_SAFE_OUTPUT_OFFSET||'0'){if(!/^\d+$/.test(value))throw Error('Invalid phase output offset');const n=Number(value);if(!Number.isSafeInteger(n))throw Error('Invalid phase output offset');return n;}
function createScope(nativeExpected,nativeTerminal,getOffset=phaseOffset){
 return{
  hasExpectedSafeOutputs(file,options){const offset=getOffset();if(!offset)return nativeExpected(file,options);const read=options?.readFileSync||fs.readFileSync;return nativeExpected(file,{...options,readFileSync:p=>Buffer.from(read(p)).subarray(offset).toString('utf8')});},
  hasTerminalSafeOutput(file,options){return nativeTerminal(file,{...options,byteOffset:Math.max(getOffset(),options?.byteOffset||0)});},
 };
}
module.exports={createScope,phaseOffset};
