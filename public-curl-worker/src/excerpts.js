// Lexical navigation only. No conclusion about relevance or role of the text.
const fold=s=>s.toLocaleLowerCase("pt-BR");
function terms(queries){
  return [...new Set(queries.flatMap(q=>[...q.matchAll(/"([^"]+)"|([^\s"]+)/g)]
    .map(m=>fold(m[1]??m[2])).filter(s=>s.length>=3)))];
}
// Return exact slices with offsets in the original ementa. An explicit section
// marker may prioritize navigation, but does not establish the court's holding.
export function focusedExcerpts(text,queries,budget=800){
  if(!budget||!text)return [];
  if(text.length<=budget)return [{start:0,end:text.length,text}];
  const phrases=terms(queries);
  const ts=[...new Set(phrases.flatMap(t=>[t,...t.split(/\s+/).filter(w=>w.length>=4)]))], blocks=[];
  let section="unknown";
  for(const m of text.matchAll(/[^\n]+/g)){
    const line=m[0], lower=fold(line);
    if(/^\s*(?:III\.\s*RAZÕES DE DECIDIR|IV\.\s*DISPOSITIVO E TESE)/i.test(line))section="reasoning_or_result";
    else if(/^\s*(?:I\.\s*CASO EM EXAME|II\.\s*QUESTÃO EM DISCUSSÃO)/i.test(line))section="case_or_question";
    else if(/^\s*(?:jurisprudência relevante citada|dispositivos relevantes citados)/i.test(line))section="references";
    const matches=ts.map(t=>lower.indexOf(t)).filter(i=>i>=0);
    if(!matches.length)continue;
    const score=matches.length*10+(section==="reasoning_or_result"?50:section==="references"?-8:0);
    blocks.push({start:m.index,end:m.index+line.length,score,first:Math.min(...matches)});
  }
  if(!blocks.length)return [{start:0,end:budget,text:text.slice(0,budget)}];
  const picked=[];let left=budget;
  for(const b of blocks.sort((a,b)=>b.score-a.score||a.start-b.start)){
    if(left<Math.min(120,budget))break;
    // Reserve space for the strongest passage and avoid cutting a second
    // passage to a tiny fragment. Long paragraphs get a literal match window.
    let start=b.start,end=b.end;
    if(end-start>left){
      if(picked.length)continue;
      start=Math.max(b.start,Math.min(b.start+b.first-Math.floor(left/4),b.end-left));
      end=start+left;
    }
    picked.push({start,end,text:text.slice(start,end)});left-=end-start;
  }
  return picked.sort((a,b)=>a.start-b.start);
}
