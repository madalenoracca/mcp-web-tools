// Lexical navigation only. The court's holding and relevance require review.
const fold=s=>s.toLocaleLowerCase("pt-BR");
function terms(queries){
  return [...new Set(queries.flatMap(q=>[...q.matchAll(/"([^"]+)"|([^\s"]+)/g)]
    .map(m=>fold(m[1]??m[2])).filter(s=>s.length>=3)))];
}
function termRegex(term){
  const escaped=term.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const re=new RegExp("(?<![\\p{L}\\p{N}])"+escaped+"(?![\\p{L}\\p{N}])","u");
  return re;
}
// Exact source slices, offsets are UTF-16 positions. Budget counts text
// characters only, not metadata. No legal classification or negative filtering.
export function focusedExcerpts(text,queries,budget=800){
  if(!budget||!text)return [];
  if(text.length<=budget)return [{start:0,end:text.length,text}];
  const phrases=terms(queries), tokens=[...new Set(phrases.flatMap(t=>t.split(/\s+/).filter(w=>w.length>=4)))];
  const regexes=new Map([...new Set([...phrases,...tokens])].map(t=>[t,termRegex(t)]));
  const match=(s,t)=>s.search(regexes.get(t));
  const blocks=[];
  let section="unknown";
  for(const m of text.matchAll(/[^\n]+/g)){
    const line=m[0], lower=fold(line);
    if(/^\s*III\.\s*RAZÕES DE DECIDIR/i.test(line))section="reasoning";
    else if(/^\s*(?:IV\.\s*DISPOSITIVO|TESE DE JULGAMENTO)/i.test(line))section="result";
    else if(/^\s*(?:I\.\s*CASO EM EXAME|II\.\s*QUESTÃO EM DISCUSSÃO)/i.test(line))section="case_or_question";
    else if(/^\s*(?:jurisprudência relevante citada|dispositivos relevantes citados|precedentes citados)/i.test(line))section="references";
    const exact=phrases.map(t=>[t,match(lower,t)]).filter(([,i])=>i>=0);
    const partial=tokens.map(t=>[t,match(lower,t)]).filter(([,i])=>i>=0);
    const signal=section==="reasoning"?65:section==="result"?30:section==="references"?-35:section==="case_or_question"?-12:0;
    const header=blocks.length===0&&line.length>100&&!/^\s*\d+[.)]/.test(line);
    blocks.push({start:m.index,end:m.index+line.length,exact,partial,signal:signal-(header?65:0),section});
  }
  const freq=new Map(phrases.map(t=>[t,blocks.filter(b=>b.exact.some(([p])=>p===t)).length]));
  const weight=t=>14/Math.sqrt(Math.max(1,freq.get(t)));
  const candidates=blocks.filter(b=>b.exact.length||b.partial.length);
  if(!candidates.length)return [{start:0,end:budget,text:text.slice(0,budget)}];
  const picked=[],covered=new Set();let left=budget;
  function score(b,novelty=true){
    return b.signal+b.partial.length*5+b.exact.reduce((n,[t])=>n+weight(t)*(novelty&&!covered.has(t)?2.5:1),0);
  }
  function take(b,allowCut=false){
    if(!b||picked.some(p=>p.block===b)||left<=0)return false;
    let {start,end}=b;
    if(end-start>left){
      if(!allowCut)return false;
      const positions=[...b.exact,...b.partial].sort((a,c)=>
        (weight(c[0])*(covered.has(c[0])?1:2))-(weight(a[0])*(covered.has(a[0])?1:2)));
      const at=positions[0]?.[1]??0;
      start=Math.max(b.start,Math.min(b.start+at-Math.floor(left/4),b.end-left));end=start+left;
    }
    const slice=text.slice(start,end);
    for(const [t] of b.exact)if(match(fold(slice),t)>=0)covered.add(t);
    picked.push({block:b,start,end,text:slice,sectionHint:b.section,partialParagraph:start>b.start||end<b.end});left-=end-start;return true;
  }
  // Cover distinct query expressions rather than repeating common ones.
  const first=candidates.sort((a,b)=>score(b)-score(a)||a.start-b.start)[0];
  take(first,true);
  while(left>=Math.min(100,budget)){
    const next=candidates.filter(b=>!picked.some(p=>p.block===b)&&b.end-b.start<=left&&b.exact.some(([t])=>!covered.has(t)))
      .sort((a,b)=>score(b)-score(a)||a.start-b.start)[0];
    if(!next)break;take(next);
  }
  // Neighboring text can qualify a rule without repeating search terms.
  // Only add a literal neighboring paragraph within the same section.
  const i=blocks.indexOf(first);
  for(const neighbor of [blocks[i+1],blocks[i-1]]){
    if(neighbor&&neighbor.section===first.section&&neighbor.section!=="references"&&neighbor.end-neighbor.start>=45&&left>=Math.min(100,budget))
      take(neighbor);
  }
  for(const b of candidates.sort((a,b)=>score(b,false)-score(a,false)||a.start-b.start)){
    if(left<Math.min(100,budget))break;
    take(b);
  }
  return picked.sort((a,b)=>a.start-b.start).map(({block,...p})=>p);
}
