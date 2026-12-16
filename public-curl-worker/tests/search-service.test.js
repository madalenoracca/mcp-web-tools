import test from "node:test";
import assert from "node:assert/strict";
import {createResearch,collect,coverage} from "../src/research.js";
import {lexicalVariants} from "../src/variants.js";
import {SEARCH_SCHEMA,researchSearch,tjdftTransport} from "../src/search-service.js";
import {validateArguments} from "../../shared/schema.js";
import worker from "../src/index.js";
const q={query:'"estabelecimento de ensino"',field:"ementa"};
const row=id=>({uuid:String(id),identificador:id,processo:"p"+id,ementa:"texto ".repeat(500)});
const page=(b,ids,total)=>({status:200,data:{hits:{value:total},paginacao:{pagina:b.pagina,tamanho:b.tamanho},registros:ids.map(row)}});

test("plural alternatives are reversible, bounded and preserve quotes",()=>{
  assert.deepEqual(lexicalVariants(q.query),['"estabelecimentos de ensino"']);
  assert.deepEqual(lexicalVariants('"estabelecimentos de ensino"'),[q.query]);
  assert.deepEqual(lexicalVariants("microestabelecimento de ensino"),[]);
  assert.equal(lexicalVariants("medida protetiva e adolescente",1).length,1);
  assert.deepEqual(lexicalVariants(q.query,0),[]);
});
test("adaptive pagination preserves offset and resumes from checkpoint",async()=>{
  const s=createResearch([q],{pageSize:8}),seen=[];
  const t=async b=>{
    seen.push([b.pagina,b.tamanho]);
    if(b.pagina===1&&b.tamanho===8)return {status:200,errorCode:"response_too_large"};
    return page(b,Array.from({length:20},(_,i)=>i+1).slice(b.pagina*b.tamanho,(b.pagina+1)*b.tamanho),20);
  };
  await collect(s,t,{maxCalls:2});
  assert.equal(s.stopReason,"call_budget");
  const r=JSON.parse(JSON.stringify(s));await collect(r,t,{maxCalls:8});
  assert.deepEqual(seen,[[0,8],[1,8],[2,4],[3,4],[4,4]]);
  assert.deepEqual(r.records.map(x=>x.identificador),Array.from({length:20},(_,i)=>i+1));
  assert.equal(coverage(r).status,"queries_completed");
  assert.deepEqual(r.audit[1].recovery,{size:4,page:2});
});
test("prime page size and single-record overflow terminate safely",async()=>{
  const s=createResearch([q],{pageSize:7});
  await collect(s,async b=>b.pagina===0&&b.tamanho===7?page(b,[1,2,3,4,5,6,7],8):{status:200,errorCode:"response_too_large"});
  assert.deepEqual(s.audit.map(a=>[a.body.pagina,a.body.tamanho]),[[0,7],[1,7],[7,1]]);
  assert.equal(s.tasks[0].status,"blocked");assert.equal(s.audit.at(-1).error,"response_too_large_single_record");
});
test("rate limit takes priority over overflow",async()=>{
  const s=createResearch([q,q],{pageSize:4});
  await collect(s,async()=>({status:429,errorCode:"response_too_large",headers:{"retry-after":"60"}}));
  assert.equal(s.calls,1);assert.equal(s.halted,true);assert.equal(s.audit[0].retryAfter,"60");
});
test("low yield variant reaches the known school-case identifier in replay",async()=>{
  const args=validateArguments(SEARCH_SCHEMA,{queries:[q]});
  const result=await researchSearch(args,async b=>b.query===q.query?page(b,[1,2,3],3):page(b,[2110870],1));
  assert.equal(result.coverage.calls,2);assert.equal(result.coverage.status,"queries_completed");
  assert.ok(result.records.some(r=>r.identificador===2110870));
  assert.equal(result.queries[1].variantOf,"0");
  assert.equal(result.records[0].ementa.length,800);assert.equal(result.records[0].ementaTruncada,true);
});
test("systematic variants respect dedup and budget; healthy low yield avoids expansion",async()=>{
  const plural={...q,query:'"estabelecimentos de ensino"'};
  const s=createResearch([q,plural],{variantMode:"systematic",pageSize:4});
  assert.equal(s.tasks.length,2);
  const t=createResearch([q],{variantMode:"low_yield",pageSize:5});
  await collect(t,async b=>page(b,[1,2,3,4,5],5));assert.equal(t.tasks.length,1);
  const u=createResearch([q],{variantMode:"low_yield",pageSize:4});
  await collect(u,async b=>page(b,[1],1),{maxCalls:1});assert.equal(coverage(u).status,"partial");assert.equal(u.tasks.length,2);
});
test("transport recognizes truncated success but preserves rate limit status",async()=>{
  const mock=status=>async()=>({response:{status,truncated:true,headers:{"retry-after":"5"}}});
  assert.equal((await tjdftTransport({}, {timeoutMs:1000},mock(200))).errorCode,"response_too_large");
  assert.equal((await tjdftTransport({}, {timeoutMs:1000},mock(429))).status,429);
});
test("MCP end-to-end through Worker and real HTTP adapter using mocked official API",async()=>{
  const original=globalThis.fetch;const calls=[];
  globalThis.fetch=async(url,init)=>{
    assert.equal(String(url),"https://jurisdf.tjdft.jus.br/api/v1/pesquisa");
    const b=JSON.parse(init.body);calls.push([b.pagina,b.tamanho,b.query]);
    const data=b.tamanho===4?"x".repeat(1048577):JSON.stringify((b.query===q.query?page(b,[1],1):page(b,[2110870],1)).data);
    return new Response(data,{headers:{"Content-Type":"application/json"}});
  };
  try{
    const req=new Request("https://worker.example/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"pesquisar_jurisprudencia",arguments:{queries:[q]}}})});
    const response=await worker.fetch(req);const rpc=await response.json();
    assert.equal(rpc.result?.isError,undefined,JSON.stringify(rpc));
    const result=JSON.parse(rpc.result.content[0].text);
    assert.deepEqual(calls,[[0,4,q.query],[0,2,q.query],[0,2,'"estabelecimentos de ensino"']]);
    assert.equal(result.coverage.status,"queries_completed");
    assert.equal(result.records.length,2);
  }finally{globalThis.fetch=original;}
});

test("historical publication cutoff excludes future records, preserves pagination and retains the known target",async()=>{
  const records=[
    {...row(2187052),dataPublicacao:"2026-10-20T19:30:35.000Z",dataJulgamento:"2026-10-15T03:00:00.000Z"},
    {...row(1852526),dataPublicacao:"2024-05-02",dataJulgamento:"2024-04-10"},
    {...row(1841510),dataPublicacao:"2024-04-17T02:21:30.000Z",dataJulgamento:"2024-04-04"},
    {...row(9),dataPublicacao:"2026-10-19T23:59:59.000Z",dataJulgamento:"2026-10-19"}
  ];
  const args=validateArguments(SEARCH_SCHEMA,{queries:[{...q,dates:{from:"2024-01-01",to:"2026-10-19"},publishedThrough:"2026-10-19"}],pageSize:2,variantMode:"off"});
  const result=await researchSearch(args,async b=>({status:200,data:{hits:{value:records.length},paginacao:{pagina:b.pagina,tamanho:b.tamanho},registros:records.slice(b.pagina*b.tamanho,(b.pagina+1)*b.tamanho)}}));
  assert.deepEqual(result.records.map(x=>x.identificador),[1852526,1841510,9]);
  assert.equal(result.coverage.retrieved,4);assert.equal(result.coverage.unique,3);
  assert.equal(result.coverage.status,"queries_completed");assert.equal(result.coverage.publicationExcluded,1);
  assert.equal(result.audit[0].publicationExcluded[0].identificador,2187052);
  assert.equal(result.audit[1].body.pagina,1);assert.equal(result.queries[0].publishedThrough,"2026-10-19");
});

test("unknown publication is excluded and cannot certify coverage; ordinary queries preserve compatibility",async()=>{
  const query={...q,publishedThrough:"2026-10-19"};
  const result=await researchSearch(validateArguments(SEARCH_SCHEMA,{queries:[query],variantMode:"off"}),async b=>page(b,[1],1));
  assert.equal(result.coverage.status,"partial");assert.equal(result.coverage.publicationUnknown,1);assert.equal(result.records.length,0);
  assert.equal(result.audit[0].publicationExcluded[0].reason,"publication_date_unknown");
  assert.throws(()=>createResearch([{...q,publishedThrough:"2026-02-30"}]));
  const ordinary=await researchSearch(validateArguments(SEARCH_SCHEMA,{queries:[q],variantMode:"off"}),async b=>page(b,[1],1));
  assert.equal(ordinary.records.length,1);assert.equal(ordinary.coverage.status,"queries_completed");
});

test("publication cutoffs are inherited by variants and do not collapse distinct query scopes",()=>{
  const s=createResearch([{...q,publishedThrough:"2026-10-19"},{...q,publishedThrough:"2026-10-20"}],{variantMode:"systematic"});
  assert.equal(s.tasks.length,4);
  assert.deepEqual(s.tasks.filter(x=>x.variantOf).map(x=>x.publishedThrough),["2026-10-19","2026-10-20"]);
});

test("low yield expansion uses eligible records rather than post-cutoff hits",async()=>{
  const args=validateArguments(SEARCH_SCHEMA,{queries:[{...q,publishedThrough:"2026-10-19"}],pageSize:6});
  const result=await researchSearch(args,async b=>{
    const res=page(b,b.query===q.query?[1,2,3,4,5,6]:[2110870],b.query===q.query?6:1);
    res.data.registros.forEach(r=>r.dataPublicacao=r.identificador===2110870?"2026-04-16":"2026-10-20");
    return res;
  });
  assert.equal(result.coverage.publicationExcluded,6);assert.equal(result.coverage.calls,2);
  assert.deepEqual(result.records.map(r=>r.identificador),[2110870]);
});

test("opt-in focused excerpts preserve exact offsets and the prefix default",async()=>{
  const query={query:'"nervosismo" "fundada suspeita"',field:"ementa"};
  const ementa="I. CASO EM EXAME\n"+"Narrativa extensa. ".repeat(120)+"\nIII. RAZÕES DE DECIDIR\nO nervosismo não foi determinante para a fundada suspeita.";
  const transport=async b=>({status:200,data:{hits:{value:1},paginacao:{pagina:b.pagina,tamanho:b.tamanho},registros:[{...row(1),ementa}]}});
  const args={queries:[query],variantMode:"off",excerptChars:200};
  const prefix=await researchSearch(validateArguments(SEARCH_SCHEMA,args),transport);
  const focused=await researchSearch(validateArguments(SEARCH_SCHEMA,{...args,excerptMode:"focused"}),transport);
  assert.equal(prefix.records[0].ementa,ementa.slice(0,200));
  assert.equal(prefix.records[0].ementaTrechos,undefined);
  assert.equal(focused.coverage.calls,prefix.coverage.calls);
  assert.equal(focused.records[0].ementa,undefined);
  assert.equal(focused.records[0].ementaTruncada,true);
  const passages=focused.records[0].ementaTrechos;
  assert.ok(passages.some(p=>p.text.includes("nervosismo não foi determinante")));
  assert.ok(passages.reduce((n,p)=>n+p.text.length,0)<=200);
  for(const p of passages)assert.equal(p.text,ementa.slice(p.start,p.end));
  assert.equal(focused.coverage.legalReview,"not_performed");
});
