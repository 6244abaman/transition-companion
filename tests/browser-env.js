const fs=require('node:fs');
const path=require('node:path');
exports.prepare=win=>{
  win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  win.fetch=async()=>{throw new Error('Network disabled in regression tests')};
  win.eval(fs.readFileSync(path.join(__dirname,'..','journey-store.js'),'utf8'));
  win.eval(fs.readFileSync(path.join(__dirname,'..','response-schema.js'),'utf8'));
  // the one source of support numbers and the distress check, as the real page loads them (brief P0-2/P0-3)
  win.eval(fs.readFileSync(path.join(__dirname,'..','support-lines.js'),'utf8'));
  win.eval(fs.readFileSync(path.join(__dirname,'..','companion-safety.js'),'utf8'));
  win.MomentumAIConsent={request:async()=>{throw new Error('Network disabled in regression tests')}};
};
