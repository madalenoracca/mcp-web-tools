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
test("rare case-specific term is preserved alongside common legal rule",()=>{
 const text=["I. CASO EM EXAME","Relato ".repeat(150),"III. RAZÕES DE DECIDIR",
 "3. A busca pessoal depende de fundada suspeita, e não de impressão subjetiva.",
 "4. O agente descreveu elementos objetivos, registrados desde o flagrante.",
 "5. O nervosismo não foi determinante; a tese se apoiou em outro elemento.",
 "6. A busca pessoal foi válida diante da fundada suspeita.",
 "7. Reconhecida a fundada suspeita, a busca pessoal é válida."].join("\n");
 const r=focusedExcerpts(text,['"busca pessoal" "fundada suspeita" "nervosismo"'],240);
 assert.ok(r.some(p=>p.text.includes("nervosismo não foi determinante")));
 assert.ok(r.some(p=>p.text.includes("fundada suspeita")));
 assert.ok(r.reduce((n,p)=>n+p.text.length,0)<=240);
});
test("neighboring qualifier without search words is preserved if budget allows",()=>{
 const text=["Síntese ".repeat(200),"2. A perícia deve verificar o incêndio e o perigo concreto.",
 "3. Não se comprovou a impossibilidade de realização do laudo. O pedido foi rejeitado.",
 "4. Outros aspectos são irrelevantes."].join("\n");
 const r=focusedExcerpts(text,['"incêndio" "perigo concreto"'],200);
 assert.ok(r.some(p=>p.text.includes("Não se comprovou")));
});
test("citation-only lexical match remains visible, marked as a structural reference hint",()=>{
 const text=["I. CASO EM EXAME","Objeto diverso ".repeat(100),
 "III. RAZÕES DE DECIDIR","O julgamento examinou outro ponto.",
 "Jurisprudência relevante citada:","Referência a precedente que menciona nervosismo."].join("\n");
 const r=focusedExcerpts(text,['"nervosismo"'],160);
 assert.ok(r.some(p=>p.text.includes("nervosismo")&&p.sectionHint==="references"));
});
