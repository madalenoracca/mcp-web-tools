import test from "node:test";
import assert from "node:assert/strict";
import { runBenchmarkCase } from "../src/benchmark.js";
const c={id:"case-a",input:{question:"pena-base"},expected:[{identificador:"1234567",uuid:"uuid-target"}]};
const plan=async input=>{
  assert.deepEqual(input,c.input);
  assert.equal("expected" in input,false);
  return [{query:input.question,field:"ementa"}];
};
const transport=async b=>({status:200,data:{hits:{value:2},paginacao:{pagina:b.pagina,tamanho:b.tamanho},registros:[
  b.pagina===0?{uuid:"other",identificador:"7654321",processo:"p1"}:{uuid:"uuid-target",identificador:"1234567",processo:"p2"}
]}});
test("benchmark compares exact identity after independent planning",async()=>{
 const r=await runBenchmarkCase(c,plan,transport,{collector:{pageSize:1}});
 assert.equal(r.found,1);assert.equal(r.targets[0].result,"found");assert.equal(r.coverage.status,"queries_completed");
 assert.equal(r.legalRelevance,"not_assessed");
});
test("budget exhaustion is not scored as definitive omission",async()=>{
 const r=await runBenchmarkCase(c,plan,transport,{collector:{pageSize:1},budget:{maxCalls:1}});
 assert.equal(r.targets[0].result,"unresolved_partial_coverage");
});
test("benchmark rejects direct identifier leakage",async()=>{
 await assert.rejects(runBenchmarkCase(c,async()=>[{query:"1234567",field:"ementa"}],transport),/Answer key/);
 await assert.rejects(runBenchmarkCase(c,async()=>[{query:"tema",field:"ementa",filters:[{campo:"uuid",valor:"other"}]}],transport),/Direct identity/);
});
