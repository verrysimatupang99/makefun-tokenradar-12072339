/* Shared formatting and escaping helpers; no dependencies, no network. */
window.U=(()=>{
'use strict';
const fmtInt=n=>Math.round(n).toLocaleString('en-US');
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
function money(n,exact=false){
  if(exact)return '$'+fmtInt(n);
  const a=Math.abs(n);
  if(a>=1e12)return '$'+(n/1e12).toFixed(2)+'T';
  if(a>=1e9)return '$'+(n/1e9).toFixed(2)+'B';
  if(a>=1e6)return '$'+(n/1e6).toFixed(1)+'M';
  if(a>=1e3)return '$'+(n/1e3).toFixed(0)+'K';
  return '$'+fmtInt(n);
}
const pct=n=>n===null||n===undefined?'—':(n>0?'+':'')+n.toFixed(1)+'%';
const ageFmt=a=>a===null||a===undefined?'—':a>=730?(a/365).toFixed(1)+'y':a>=365?'1y+':a+'d';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clsChange=n=>n===null||n===undefined?'zero':n>0?'pos':n<0?'neg':'zero';
const median=xs=>xs.length?[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)]:0;
const diffLabel=d=>d>=75?'hard':d>=58?'demanding':d>=42?'moderate':'light';
const confLabel=c=>c>=82?'strong':c>=68?'adequate':c>=55?'thin':'very thin';
const titleCase=s=>s.replace(/(^|\s)\S/g,x=>x.toUpperCase());
return {fmtInt,clamp,money,pct,ageFmt,esc,clsChange,median,diffLabel,confLabel,titleCase};
})();
