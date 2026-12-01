import test from "node:test";
import assert from "node:assert/strict";
import { sendRequest, checkUrl } from "../src/client.js";

const api = "https://jurisdf.tjdft.jus.br/api/v1/pesquisa";
const doc = "https://jurisdf.tjdft.jus.br/acordaos/2204355/inteiro-teor/a88ad7e1-f875-4acd-abf2-21e0a4ee1dba";
const defaults = { headers: {}, redirect: "follow", timeoutMs: 15000, maxResponseBytes: 65536 };

async function mockFetch(implementation, callback) {
  const original = globalThis.fetch;
  globalThis.fetch = implementation;
  try { await callback(); } finally { globalThis.fetch = original; }
}

test("GET returns actual inteiro-teor HTML content", async () => {
  let calls = 0;
  await mockFetch(async (url, request) => {
    calls++;
    assert.equal(url, doc);
    assert.equal(request.method, "GET");
    return new Response("<article>Voto integral</article>", {
      headers: { "content-type": "text/html; charset=utf-8" }
    });
  }, async () => {
    const value = await sendRequest({ ...defaults, url: doc, method: "GET" });
    assert.equal(value.response.status, 200);
    assert.match(value.response.body, /Voto integral/);
  });
  assert.equal(calls, 1);
});

test("POST search remains functional", async () => {
  await mockFetch(async (url, request) => {
    assert.equal(url, api);
    assert.equal(request.method, "POST");
    assert.equal(request.headers.get("content-type"), "application/json");
    return new Response('{"registros":[]}', {
      headers: { "content-type": "application/json" }
    });
  }, async () => {
    const value = await sendRequest({
      ...defaults, url: api, method: "POST",
      body: JSON.stringify({ query: "art. 329", pagina: 0, tamanho: 1 })
    });
    assert.equal(value.response.status, 200);
  });
});

test("rejects unapproved hosts, paths, identifiers and query strings", async () => {
  for (const url of [
    "https://example.com/",
    "https://jurisdf.tjdft.jus.br/admin",
    "https://jurisdf.tjdft.jus.br/acordaos/2204355/inteiro-teor/invalid",
    "https://jurisdf.tjdft.jus.br/acordaos/abc/inteiro-teor/a88ad7e1-f875-4acd-abf2-21e0a4ee1dba",
    doc + "?redirect=https://example.com",
    doc + "/extra"
  ]) {
    await assert.rejects(sendRequest({ ...defaults, url, method: "GET" }));
  }
});

test("rejects wrong methods and a GET body", async () => {
  await assert.rejects(sendRequest({ ...defaults, url: doc, method: "POST", body: "{}" }));
  await assert.rejects(sendRequest({ ...defaults, url: api, method: "GET" }));
  await assert.rejects(sendRequest({ ...defaults, url: doc, method: "GET", body: "{}" }));
});

test("does not follow an external redirect", async () => {
  await mockFetch(async () => new Response(null, {
    status: 302, headers: { Location: "https://example.com/" }
  }), async () => {
    await assert.rejects(sendRequest({ ...defaults, url: doc, method: "GET" }));
  });
});

test("check_url uses permitted GET rather than prohibited HEAD", async () => {
  await mockFetch(async (url, request) => {
    assert.equal(url, doc);
    assert.equal(request.method, "GET");
    return new Response("<html>JurisDF</html>", {
      status: 200, headers: { "content-type": "text/html" }
    });
  }, async () => {
    const result = await checkUrl({ ...defaults, url: doc, fallbackToGet: true });
    assert.equal(result.status, 200);
    assert.equal(result.methodUsed, "GET");
    assert.equal(result.reachable, true);
  });
});
