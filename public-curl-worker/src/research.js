// Experimental bounded collector. Transport is injected.
import { lexicalVariants } from "./variants.js";
const FIELDS = ["uuid","identificador","processo","nomeRelator","descricaoOrgaoJulgador","dataJulgamento","dataPublicacao","ementa","decisao","possuiInteiroTeor"];
const FILTERS = new Set(["uuid","identificador","processo","nomeRelator","descricaoOrgaoJulgador"]);
const DAY = 86400000;

function int(n,min,max,name) {
  if (!Number.isInteger(n)||n<min||n>max) throw Error("Invalid "+name);
  return n;
}
function dt(s) {
  if (typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error("Invalid date");
  const n=Date.parse(s+"T00:00:00Z");
  if (!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==s) throw Error("Invalid date");
  return n;
}
// Compare the official API's publication calendar date, never the judgment date.
function publicationDay(value) {
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value))return null;
  const day=value.slice(0,10);
  try { dt(day);return day; } catch { return null; }
}
export function splitDates({from,to}) {
  const a=dt(from), b=dt(to);
  if(a>b) throw Error("Reversed interval");
  if(a===b) return null;
  const m=a+Math.floor((b-a)/DAY/2)*DAY;
  const iso=n=>new Date(n).toISOString().slice(0,10);
  return [{from,to:iso(m)},{from:iso(m+DAY),to}];
}
export function createResearch(queries,{pageSize=10,splitAbove=80,variantMode="off",variantThreshold=5,maxVariants=2}={}) {
  if(!["off","low_yield","systematic"].includes(variantMode)) throw Error("Invalid variantMode");
  int(variantThreshold,0,100,"variantThreshold"); int(maxVariants,0,5,"maxVariants");
  int(pageSize,1,40,"pageSize"); int(splitAbove,pageSize,100000,"splitAbove");
  if(!Array.isArray(queries)||!queries.length||queries.length>30) throw Error("Invalid queries");
  const tasks=queries.map((q,i)=>{
    if(typeof q.query!=="string"||!q.query.trim()||/\b(?:AND|OR|NOT)\b/.test(q.query)) throw Error("Invalid query or unvalidated operator");
    if(!["ementa","inteiroTeor"].includes(q.field)) throw Error("Explicit field required");
    const filters=q.filters??[];
    if(!Array.isArray(filters)||filters.some(f=>!FILTERS.has(f?.campo)||typeof f.valor!=="string"||!f.valor)) throw Error("Invalid filters");
    if(q.dates) splitDates(q.dates);
    if(q.publishedThrough!==undefined)dt(q.publishedThrough);
    return {id:String(i),query:q.query,field:q.field,filters:structuredClone(filters),dates:q.dates?{...q.dates}:null,publishedThrough:q.publishedThrough??null,page:0,size:pageSize,total:null,seen:[],status:"pending",warnings:[]};
  });
  const state={version:1,pageSize,splitAbove,variantMode,variantThreshold,maxVariants,tasks,records:[],audit:[],calls:0,retrieved:0,elapsedMs:0,cursor:0,stopReason:null,halted:false};
  if(variantMode==="systematic") for(const task of [...tasks]) appendVariants(state,task);
  return state;
}
function appendVariants(s,t) {
  if(t.variantOf||t.expanded||s.variantMode==="off") return;
  t.expanded=true;
  const signature=x=>JSON.stringify([x.query,x.field,x.filters,x.dates,x.publishedThrough??null]);
  const known=new Set(s.tasks.map(signature));
  for(const q of lexicalVariants(t.query,s.maxVariants??0)) {
    const v={...structuredClone(t),id:t.id+".v"+s.tasks.length,query:q,variantOf:t.id,expanded:true,page:0,size:t.size??s.pageSize,total:null,seen:[],status:"pending",warnings:[]};
    if(!known.has(signature(v))) { s.tasks.push(v);known.add(signature(v)); }
  }
}
function pageSize(s,t){return t.size??s.pageSize;}
// A divisor preserves the exact offset even after earlier successful pages.
function smallerSize(n){for(let d=Math.floor(n/2);d>=1;d--)if(n%d===0)return d;return 1;}
function sizeFailure(result){return result.errorCode==="response_too_large" || /JSON response is larger than maxResponseBytes/i.test(String(result.error??""));}
export function nextRequest(state) {
  if(state.halted) return null;
  for(let n=0;n<state.tasks.length;n++){
    const i=(state.cursor+n)%state.tasks.length,t=state.tasks[i];
    if(t.status!=="pending") continue;
    const filters=structuredClone(t.filters);
    if(t.dates) filters.push({campo:"dataJulgamento",valor:t.dates.from===t.dates.to?t.dates.from:"entre "+t.dates.from+" e "+t.dates.to});
    state.cursor=(i+1)%state.tasks.length;
    return {taskId:t.id,body:{query:t.query,pagina:t.page,tamanho:pageSize(state,t),espelho:t.field==="ementa",inteiroTeor:t.field==="inteiroTeor",retornaInteiroTeor:false,termosAcessorios:filters}};
  }
  return null;
}
function pending(state,request) {
  const t=state.tasks.find(x=>x.id===request.taskId);
  if(!t||t.status!=="pending"||request.body.pagina!==t.page||request.body.tamanho!==pageSize(state,t)) throw Error("Stale request");
  return t;
}
export function acceptPage(state,request,result) {
  const t=pending(state,request), {status=null,data,durationMs=0,error,headers={}}=result;
  const a={taskId:t.id,body:structuredClone(request.body),at:new Date().toISOString(),durationMs,status,ids:[],error:null};
  state.calls++; state.elapsedMs+=durationMs; state.audit.push(a);
  const fail=reason=>{a.error=reason;t.status="blocked";t.warnings.push(reason);};
  if(sizeFailure(result)&&![401,403,429].includes(status)){
    const old=pageSize(state,t);
    if(old<=1){fail("response_too_large_single_record");return;}
    const size=smallerSize(old);
    t.page=t.page*old/size;t.size=size;
    a.error="response_too_large";a.recovery={size,page:t.page};
    return;
  }
  if(status!==200||error){
    fail(error||"http_"+status);
    if(status===429||status===401||status===403||status===null){
      state.halted=true;state.stopReason="transport_or_access";a.retryAfter=headers["retry-after"]??null;
    }
    return;
  }
  if(!data||!Array.isArray(data.registros)||!Number.isInteger(data.hits?.value)||data.hits.value<0||
    data.paginacao?.pagina!==request.body.pagina||data.paginacao?.tamanho!==request.body.tamanho||
    data.registros.length>request.body.tamanho){fail("invalid_response");return;}
  const rows=data.registros;a.total=data.hits.value;
  if(data.hits.relation&&data.hits.relation!=="eq")t.warnings.push("total_not_exact");
  a.ids=rows.map(r=>r?.uuid??null);state.retrieved+=rows.length;
  if(rows.some(r=>!r||typeof r.uuid!=="string"||!r.uuid||!r.identificador||
    t.filters.some(f=>String(r[f.campo])!==f.valor)||
    (t.dates&&(!r.dataJulgamento||r.dataJulgamento.slice(0,10)<t.dates.from||r.dataJulgamento.slice(0,10)>t.dates.to)))){
    fail("identity_or_filter_mismatch");return;
  }
  if(rows.some(r=>{const old=state.records.find(x=>x.uuid===r.uuid);return old&&(old.identificador!==r.identificador||old.processo!==r.processo);})){
    fail("identity_conflict");return;
  }
  if(t.total!==null&&t.total!==a.total)t.warnings.push("total_changed");
  t.total=a.total;
  const repeated=rows.some(r=>t.seen.includes(r.uuid))||new Set(a.ids).size!==rows.length;
  for(const row of rows){
    // Track every upstream UUID (even excluded ones) to preserve offsets and coverage.
    if(!t.seen.includes(row.uuid))t.seen.push(row.uuid);
    if(t.publishedThrough){
      const published=publicationDay(row.dataPublicacao);
      const reason=!published?"publication_date_unknown":published>t.publishedThrough?"published_after_cutoff":null;
      if(reason){
        (a.publicationExcluded??=[]).push({uuid:row.uuid,identificador:row.identificador,publicationDay:published,reason});
        if(!published&&!t.warnings.includes(reason))t.warnings.push(reason);
        continue;
      }
    }
    let record=state.records.find(r=>r.uuid===row.uuid);
    if(!record){record={...Object.fromEntries(FIELDS.filter(k=>row[k]!==undefined).map(k=>[k,row[k]])),sources:[],review:"pending"};state.records.push(record);}
    record.sources.push({taskId:t.id,page:t.page,...(pageSize(state,t)!==state.pageSize?{pageSize:pageSize(state,t)}:{})});
  }
  if(repeated){fail("repeated_records");return;}
  // A short intermediate page may conceal a skipped offset: never certify it complete.
  if(rows.length<request.body.tamanho&&t.seen.length<t.total)t.warnings.push("short_intermediate_page");
  const children=t.page===0&&t.total>state.splitAbove&&t.dates?splitDates(t.dates):null;
  if(children){
    t.status="split";
    state.tasks.push(...children.map((dates,i)=>({...structuredClone(t),id:t.id+"."+i,dates,expanded:true,page:0,total:null,seen:[],status:"pending",warnings:[]})));
    return;
  }
  if(t.seen.length===t.total){
    t.status=t.warnings.length?"uncertain":"complete";
    const eligible=state.records.filter(r=>r.sources.some(source=>source.taskId===t.id)).length;
    if(t.status==="complete"&&state.variantMode==="low_yield"&&eligible<(state.variantThreshold??5))appendVariants(state,t);
  }
  else if(!rows.length||t.seen.length>t.total)fail("inconsistent_total_or_empty_page");
  else t.page++;
}
export function coverage(s) {
  const leaves=s.tasks.filter(t=>t.status!=="split");
  return {status:leaves.every(t=>t.status==="complete")?"queries_completed":"partial",
    scope:"Only executed original queries and configured variants; ordering stability not established. Not exhaustive jurisprudence.",
    calls:s.calls,retrieved:s.retrieved,unique:s.records.length,elapsedMs:s.elapsedMs,
    completedQueries:leaves.filter(t=>t.status==="complete").length,
    publicationExcluded:s.audit.reduce((n,a)=>n+(a.publicationExcluded??[]).filter(x=>x.reason==="published_after_cutoff").length,0),
    publicationUnknown:s.audit.reduce((n,a)=>n+(a.publicationExcluded??[]).filter(x=>x.reason==="publication_date_unknown").length,0),
    pendingQueries:leaves.filter(t=>t.status!=="complete").map(({id,status,page,warnings})=>({id,status,page,warnings})),
    stopReason:s.stopReason,legalReview:"not_performed",fullTextsDownloaded:0};
}
// Cumulative caps across a serialized checkpoint. Transport should honor timeoutMs.
export async function collect(s,transport,{maxCalls=20,maxRecords=200,maxMs=120000}={}){
  int(maxCalls,1,1000,"maxCalls");int(maxRecords,1,10000,"maxRecords");int(maxMs,1,600000,"maxMs");
  if(!s.halted)s.stopReason=null;
  const start=Date.now(),before=s.elapsedMs;
  while(!s.halted&&s.tasks.some(t=>t.status==="pending")){
    const left=maxMs-before-(Date.now()-start);
    if(s.calls>=maxCalls){s.stopReason="call_budget";break;}
    if(left<=0){s.stopReason="time_budget";break;}
    const oldCursor=s.cursor,req=nextRequest(s),began=Date.now();
    if(s.records.length+req.body.tamanho>maxRecords){s.cursor=oldCursor;s.stopReason="record_budget";break;}
    const timeoutMs=Math.min(left,30000),controller=new AbortController();
    let timer,result;
    try {
      result=await Promise.race([transport(req.body,{timeoutMs,signal:controller.signal}),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error("timeout"));},timeoutMs);})]);
    } catch(e){result={status:e?.status??null,error:String(e?.message||e),errorCode:e?.code};}
    finally {clearTimeout(timer);}
    acceptPage(s,req,{...result,durationMs:Date.now()-began});
  }
  s.elapsedMs=before+Date.now()-start;
  return coverage(s);
}
export function fullTextRequest(record){
  if(!record?.uuid||!record?.identificador)throw Error("Verified record required");
  return {query:String(record.identificador),pagina:0,tamanho:1,termosAcessorios:[{campo:"uuid",valor:record.uuid}],retornaInteiroTeor:true};
}
export function verifyFullText(data,expected){
  if(data?.hits?.value!==1||data.registros?.length!==1)throw Error("Ambiguous document");
  const r=data.registros[0];
  for(const k of ["uuid","identificador","processo","nomeRelator","descricaoOrgaoJulgador"])
    if(!expected[k]||r[k]!==expected[k])throw Error("Document identity mismatch: "+k);
  if(typeof r.inteiroTeor!=="string"||r.inteiroTeor.trim().length<200||/inteiro teor indisponível/i.test(r.inteiroTeor))throw Error("Full text unavailable");
  return {text:r.inteiroTeor,reviewed:false};
}

/** Locate quantitative evidence; these are occurrences, not established facts.
 * Source offsets let a reviewer distinguish the case from quoted precedents,
 * allegations, different defendants, substances, totals and component amounts.
 */
export function quantityOccurrences(text, {unitFamily="mass",contextChars=90}={}) {
  if(typeof text!=="string")return [];
  if(unitFamily!=="mass")throw Error("Unsupported unit family");
  int(contextChars,20,500,"contextChars");
  const out=[];
  const re=/\b(\d+(?:[.,]\d+)*)(?:\s*)(quilogramas?|miligramas?|gramas?|kg|mg|g)\b/gi;
  for(const m of text.matchAll(re)){
    const raw=m[1],u=m[2].toLowerCase();
    // A single dot followed by three digits is ambiguous (decimal or thousands).
    // Do not silently choose one; a comma or explicit repeated grouping disambiguates.
    let value=null;
    if(/^\d+(?:,\d+)?$/.test(raw))value=Number(raw.replace(",","."));
    else if(/^\d{1,3}(?:\.\d{3})+,\d+$/.test(raw)||/^\d{1,3}(?:\.\d{3}){2,}$/.test(raw))
      value=Number(raw.replaceAll(".","").replace(",","."));
    else if(/^\d+\.\d{1,2}$/.test(raw))value=Number(raw);
    const factor=/^(kg|quilo)/.test(u)?1000:/^(mg|mili)/.test(u)?0.001:1;
    out.push({raw:m[0],offset:m.index,grams:value===null?null:value*factor,
      context:text.slice(Math.max(0,m.index-contextChars),m.index+m[0].length+contextChars),
      status:"requires_context"});
  }
  return out;
}

