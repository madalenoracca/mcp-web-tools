import { sendRequest } from "./client.js";
import { createResearch, collect } from "./research.js";
import { focusedExcerpts } from "./excerpts.js";
import { ToolError } from "../../shared/schema.js";

export const SEARCH_SCHEMA={type:"object",additionalProperties:false,required:["queries"],properties:{
  queries:{type:"array",minItems:1,maxItems:6,items:{type:"object",additionalProperties:false,required:["query","field"],properties:{
    query:{type:"string"},field:{type:"string",enum:["ementa","inteiroTeor"]},
    filters:{type:"array",maxItems:5,items:{type:"object",required:["campo","valor"],additionalProperties:false,properties:{campo:{type:"string",enum:["nomeRelator","descricaoOrgaoJulgador"]},valor:{type:"string"}}}},
    publishedThrough:{type:"string",description:"Optional inclusive publication-date cutoff (YYYY-MM-DD), checked against returned dataPublicacao. Unknown dates are excluded and coverage flagged partial; independent of judgment dates."},
    dates:{type:"object",required:["from","to"],additionalProperties:false,properties:{from:{type:"string"},to:{type:"string"}}}
  }}},
  pageSize:{type:"integer",minimum:1,maximum:20,default:4},
  maxCalls:{type:"integer",minimum:1,maximum:12,default:6},
  maxRecords:{type:"integer",minimum:1,maximum:80,default:24},
  maxMs:{type:"integer",minimum:1000,maximum:25000,default:20000},
  variantMode:{type:"string",enum:["off","low_yield","systematic"],default:"low_yield"},
  maxVariants:{type:"integer",minimum:0,maximum:3,default:2},
  excerptMode:{type:"string",enum:["prefix","focused"],default:"prefix",description:"Optional focused mode returns literal ementa passages and offsets as navigation hints; not legal classification."},
  excerptChars:{type:"integer",minimum:0,maximum:3000,default:800}
}};

// Only the official search endpoint; same allowlist and limits as existing HTTP tools.
export async function tjdftTransport(body,{timeoutMs},request=sendRequest){
  const {response}=await request({url:"https://jurisdf.tjdft.jus.br/api/v1/pesquisa",method:"POST",
    headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body),
    redirect:"error",timeoutMs,maxResponseBytes:1048576});
  const {status,headers}=response;
  if(status!==200)return {status,headers,error:"http_"+status};
  if(response.truncated)return {status,errorCode:"response_too_large",error:"response_too_large"};
  if(response.bodyEncoding!=="utf-8")return {status,error:"non_text_response"};
  try{return {status,data:JSON.parse(response.body)};}catch{return {status,error:"invalid_json"};}
}

export async function researchSearch(args,transport=tjdftTransport){
  let state;
  try{
    if(args.queries.some(q=>q.query.length>1000||q.filters?.some(f=>f.valor.length>200)))throw Error("Query or filter too long");
    state=createResearch(args.queries,{pageSize:args.pageSize,variantMode:args.variantMode,maxVariants:args.maxVariants});
  }catch(e){throw new ToolError(e.message,400);}
  const coverage=await collect(state,transport,{maxCalls:args.maxCalls,maxRecords:args.maxRecords,maxMs:args.maxMs});
  const n=args.excerptChars??800;
  const focused=args.excerptMode==="focused";
  const taskQueries=new Map(state.tasks.map(t=>[t.id,t.query]));
  const records=state.records.map(({ementa,decisao,...r})=>({...r,
    ...(typeof ementa==="string"?(focused?{ementaTrechos:focusedExcerpts(ementa,[...new Set(r.sources.map(s=>taskQueries.get(s.taskId)).filter(Boolean))],n),ementaTruncada:ementa.length>n}:{ementa:ementa.slice(0,n),ementaTruncada:ementa.length>n}):{}),
    ...(typeof decisao==="string"?{decisao:decisao.slice(0,400),decisaoTruncada:decisao.length>400}:{})}));
  return {coverage,...(focused?{excerptMode:"focused",excerptNote:"Literal passages with UTF-16 offsets and optional structural section hints; omitted text may be decisive. Not a relevance decision. Read the full ementa for ambiguous or promising candidates."}:{}),records,queries:state.tasks.map(({id,query,field,dates,publishedThrough,filters,status,page,size,variantOf,warnings})=>({id,query,field,dates,publishedThrough,filters,status,page,size,variantOf,warnings})),audit:state.audit,
    note:"Experimental. Excerpts are not full votes. Candidate retrieval only; verify identity and legal relevance. Partial results are not proof of absence."};
}
