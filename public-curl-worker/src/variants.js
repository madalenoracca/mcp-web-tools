// Conservative, editable Portuguese legal phrase pairs. Not a general inflector.
// Each alternative changes one phrase only; no Cartesian product or negation changes.
const PAIRS = [
  ["estabelecimento de ensino", "estabelecimentos de ensino"],
  ["estabelecimento prisional", "estabelecimentos prisionais"],
  ["circunstância judicial", "circunstâncias judiciais"],
  ["antecedente criminal", "antecedentes criminais"],
  ["medida protetiva", "medidas protetivas"],
  ["causa de aumento", "causas de aumento"],
  ["causa de diminuição", "causas de diminuição"],
  ["organização criminosa", "organizações criminosas"],
  ["depoimento policial", "depoimentos policiais"],
  ["restrição de direito", "restrições de direitos"],
  ["recurso defensivo", "recursos defensivos"],
  ["quantidade de droga", "quantidades de drogas"],
  ["adolescente", "adolescentes"],
  ["entorpecente", "entorpecentes"],
];
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function lexicalVariants(query, max=2) {
  if(typeof query!=="string"||!Number.isInteger(max)||max<0||max>5) throw Error("Invalid variants input");
  const out=new Set();
  for(const pair of PAIRS) for(const [from,to] of [pair,[pair[1],pair[0]]]) {
    if(out.size>=max) return [...out];
    const re=new RegExp(`(?<![\\p{L}\\p{N}_])${escape(from)}(?![\\p{L}\\p{N}_])`,"giu");
    if(re.test(query)) { re.lastIndex=0; const next=query.replace(re,to); if(next!==query)out.add(next); }
  }
  return [...out];
}
