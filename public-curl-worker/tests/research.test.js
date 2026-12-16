import test from "node:test";
import assert from "node:assert/strict";
import {createResearch,nextRequest,acceptPage,collect,coverage,splitDates,fullTextRequest,verifyFullText,quantityOccurrences} from "../src/research.js";
const q={query:"tema",field:"ementa"};
const row=id=>({uuid:id,identificador:id,processo:"p"+id,nomeRelator:"R",descricaoOrgaoJulgador:"T",ementa:"texto"});
const page=(b,ids,total)=>({status:200,data:{hits:{value:total},paginacao:{pagina:b.pagina,tamanho:b.tamanho},registros:ids.map(row)}});
test("pagination and cross-query deduplication",async()=>{
 const s=createResearch([q,q],{pageSize:2});
 await collect(s,async b=>page(b,b.pagina===0?["a","b"]:["c"],3));
 assert.equal(coverage(s).status,"queries_completed");assert.equal(s.calls,4);assert.equal(s.records.length,3);assert.equal(s.records[0].sources.length,2);
});
test("resume after cumulative budget",async()=>{
 const s=createResearch([q],{pageSize:2}),transport=async b=>page(b,b.pagina===0?["a","b"]:["c"],3);
 await collect(s,transport,{maxCalls:1});assert.equal(s.stopReason,"call_budget");
 const r=JSON.parse(JSON.stringify(s));await collect(r,transport,{maxCalls:2});assert.equal(r.records.length,3);assert.equal(coverage(r).status,"queries_completed");
});
test("repeated page and short intermediate page cannot certify coverage",async()=>{
 const s=createResearch([q],{pageSize:2});await collect(s,async b=>page(b,["a","b"],4));assert.equal(s.calls,2);assert.equal(s.tasks[0].status,"blocked");
 const t=createResearch([q],{pageSize:2});await collect(t,async b=>page(b,b.pagina===0?["a"]:["b"],2));assert.equal(t.tasks[0].status,"uncertain");
});
test("date intervals have no gaps including leap day",()=>{
 assert.deepEqual(splitDates({from:"2024-02-28",to:"2024-03-01"}),[{from:"2024-02-28",to:"2024-02-29"},{from:"2024-03-01",to:"2024-03-01"}]);assert.throws(()=>splitDates({from:"2026-02-30",to:"2026-03-01"}));
});
test("large count creates auditable subranges",()=>{
 const s=createResearch([{...q,dates:{from:"2026-01-01",to:"2026-01-02"}}],{pageSize:1,splitAbove:1});
 const r=nextRequest(s),v=page(r.body,["a"],2);v.data.registros[0].dataJulgamento="2026-01-01";
 acceptPage(s,r,v);assert.equal(s.tasks[0].status,"split");assert.equal(s.tasks.length,3);assert.equal(nextRequest(s).body.termosAcessorios[0].valor,"2026-01-01");
});
test("rate-limit or access error stops all requests",async()=>{
 for(const status of [429,401,403]){const s=createResearch([q,q]);await collect(s,async()=>({status,headers:{"retry-after":"60"}}));assert.equal(s.calls,1);assert.equal(s.halted,true);assert.equal(coverage(s).status,"partial");}
});
test("hard record and time limits",async()=>{
 const s=createResearch([q],{pageSize:2});await collect(s,async()=>{throw Error("unexpected");},{maxRecords:1});assert.equal(s.calls,0);assert.equal(s.stopReason,"record_budget");
 const t=createResearch([q,q]);await collect(t,()=>new Promise(()=>{}),{maxMs:5});assert.equal(t.calls,1);assert.equal(t.audit[0].error,"timeout");
});
test("filter mismatch and invalid response",()=>{
 const s=createResearch([{...q,filters:[{campo:"nomeRelator",valor:"OTHER"}]}]);const r=nextRequest(s);acceptPage(s,r,page(r.body,["a"],1));assert.equal(s.records.length,0);assert.equal(s.tasks[0].status,"blocked");
 const t=createResearch([q]),v=nextRequest(t);acceptPage(t,v,{status:200,data:{}});assert.equal(t.tasks[0].status,"blocked");
});
test("changing totals are uncertain",()=>{
 const s=createResearch([q],{pageSize:1});let r=nextRequest(s);acceptPage(s,r,page(r.body,["a"],3));r=nextRequest(s);acceptPage(s,r,page(r.body,["b"],2));assert.equal(s.tasks[0].status,"uncertain");
});
test("searching votes does not download documents",()=>{
 const b=nextRequest(createResearch([{...q,field:"inteiroTeor"}])).body;assert.equal(b.inteiroTeor,true);assert.equal(b.espelho,false);assert.equal(b.retornaInteiroTeor,false);assert.throws(()=>createResearch([{...q,query:"a AND b"}]));
});
test("exact full-text identity and evidence of retrieval only",()=>{
 const r=row("a");assert.equal(fullTextRequest(r).termosAcessorios[0].valor,"a");
 const d={hits:{value:1},registros:[{...r,inteiroTeor:"voto ".repeat(100)}]};assert.equal(verifyFullText(d,r).reviewed,false);assert.throws(()=>verifyFullText(d,row("b")));
});

test("mass occurrences preserve source and ambiguous numbers",()=>{
 const values=quantityOccurrences("Apreensão de 58,29g de cocaína; 0,47 g de maconha; julgado citado: 1.200 g; 0,04 kg; 500 mg.");
 assert.deepEqual(values.map(x=>x.grams),[58.29,0.47,null,40,0.5]);
 assert.ok(values.every(x=>x.status==="requires_context"));
 assert.match(values[2].context,/julgado citado/);
});
