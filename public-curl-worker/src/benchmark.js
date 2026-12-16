// Experimental benchmark runner. No production route is registered.
import { createResearch, collect } from "./research.js";

export async function runBenchmarkCase(testCase, planner, transport, options = {}) {
  const { id, input, expected } = testCase;
  if (!input || !Array.isArray(expected) || expected.length === 0 ||
      expected.some(e => !e.identificador || !e.uuid)) throw Error("Invalid benchmark case");
  // The planner receives only the question and scope, never the answer key.
  const queries = await planner(structuredClone(input));
  if (!Array.isArray(queries)) throw Error("Invalid plan");
  for (const q of queries) {
    if (q.filters?.some(f => ["uuid", "identificador", "processo"].includes(f.campo)))
      throw Error("Direct identity filters forbidden in discovery benchmark");
    const serialized = JSON.stringify(q);
    for (const e of expected) {
      if (serialized.includes(e.uuid) || serialized.includes(String(e.identificador)))
        throw Error("Answer key found in discovery query");
    }
  }
  const state = createResearch(queries, options.collector);
  const coverage = await collect(state, transport, options.budget);
  const targets = expected.map(e => {
    const match = state.records.find(r => String(r.identificador) === String(e.identificador) && r.uuid === e.uuid);
    return { identificador: e.identificador, uuid: e.uuid,
      result: match ? "found" : coverage.status === "queries_completed" ? "not_found_in_executed_queries" : "unresolved_partial_coverage",
      sources: match?.sources ?? [] };
  });
  return { id, targets, found: targets.filter(t => t.result === "found").length,
    expected: expected.length, coverage, audit: state.audit,
    legalRelevance: "not_assessed" };
}
