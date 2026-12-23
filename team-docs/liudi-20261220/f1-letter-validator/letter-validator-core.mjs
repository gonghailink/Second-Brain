// F1 six-field letter validator (CMD202612200085). Zero deploy.
export const SWITCH_WORDS=["开工","点火","放行","接上","交付","销账","停","升级","回执","心跳","卡点","信号"];
const CRED=/^(api[_-]?key|token|secret|password|credential|private[_-]?key|access[_-]?token)$/i;
export function validateLetter(l){
  const errs=[];
  if(!l||typeof l!=="object") return {ok:false,errs:["not-object"],isolate:true};
  for(const k of Object.keys(l)) if(CRED.test(k)) errs.push("credential-field:"+k);
  if(!/^(CMD|LIUDI)\d{12}$/.test(l.id||"")) errs.push("id-format");
  for(const f of ["from_member","to","title","body"]) if(!l[f]) errs.push("missing:"+f);
  if(!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(l.ts_bj||"")) errs.push("ts_bj");
  if(!/^(CMD|LIUDI)\d{12}$/.test(l.reply_to||"")) errs.push("reply_to");
  if(!l.evidence) errs.push("evidence");
  if(/^docs\//.test(l.evidence||"")) errs.push("evidence-docs-path");
  if(!l.ledger_hint) errs.push("ledger_hint");
  if(!SWITCH_WORDS.includes(l.switch_word)) errs.push("switch_word-enum");
  if(!/^(main|S[1-6]|commander)$/.test(l.slot||"")) errs.push("slot");
  return {ok:errs.length===0,errs,isolate:errs.length>0};
}
export function docsGate(trackedDocs){return trackedDocs.length<=1?{ok:true}:{ok:false,errs:["docs-tracked:"+trackedDocs.length]};}
