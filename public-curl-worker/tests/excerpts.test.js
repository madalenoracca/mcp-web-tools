import test from "node:test";
import assert from "node:assert/strict";
import {focusedExcerpts} from "../src/excerpts.js";
const q=['"multirreincidência" "confissão" "compensação"'];
test("later legal reasoning survives a bounded excerpt; offsets are exact",()=>{
 const intro="I. CASO EM EXAME\n"+("Descrição dos fatos. ".repeat(170))+"\nPedido de compensação, multirreincidência e confissão.\nIII. RAZÕES DE DECIDIR\n";
 const reason="7. A compensação da multirreincidência com a confissão resulta em 1/12 após dedução de 1/6 do aumento de 1/4.";
 const text=intro+reason+"\nJurisprudência relevante citada:\nCitação sobre compensação, multirreincidência e confissão.";
 const result=focusedExcerpts(text,q,250);
 assert.ok(result.some(r=>r.text.includes(reason)));
 assert.ok(result.reduce((n,r)=>n+r.text.length,0)<=250);
 for(const r of result)assert.equal(r.text,text.slice(r.start,r.end));
});
test("no lexical hit falls back to explicit prefix; empty budget is empty",()=>{
 assert.deepEqual(focusedExcerpts("abcdefghijk",q,4),[{start:0,end:4,text:"abcd"}]);
 assert.deepEqual(focusedExcerpts("abc",q,0),[]);
});
test("long single line extracts around the match without synthesizing text",()=>{
 const text="x".repeat(3000)+" confissão e multirreincidência "+ "z".repeat(3000);
 const [r]=focusedExcerpts(text,q,100);assert.ok(r.text.includes("confissão"));
 assert.equal(r.text,text.slice(r.start,r.end));assert.equal(r.text.length,100);
});
