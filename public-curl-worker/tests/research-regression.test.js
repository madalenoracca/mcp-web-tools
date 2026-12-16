// Regressão reconstruída da auditoria real de 15/12/2026, chamadas 1, 3, 6, 7 e 11.
// Não são respostas brutas da API: campos remapeados, processos pseudonimizados,
// demais ementas omitidas. Sem rede. Alvos conhecidos, não validação cega.
import test from "node:test";
import assert from "node:assert/strict";
import {createResearch,collect,quantityOccurrences} from "../src/research.js";
const fixtures = [
  {
    "id": 1,
    "body": {
      "query": "cocaína \"fração redutora máxima de 2/3\"",
      "pagina": 0,
      "tamanho": 8,
      "termosAcessorios": [
        {
          "campo": "descricaoOrgaoJulgador",
          "valor": "3ª TURMA CRIMINAL"
        }
      ]
    },
    "hits": {
      "value": 10
    },
    "paginacao": {
      "pagina": 0,
      "tamanho": 8
    },
    "registros": [
      {
        "uuid": "56379890-cf2a-4650-b260-26842dedfc60",
        "identificador": "2184331",
        "processo": "processo-2184331",
        "nomeRelator": "FRANCISCO ANTONIO ALVES DE OLIVEIRA",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-09-30T03:00:00.000Z"
      },
      {
        "uuid": "c3aaabbd-1f78-43c3-9adb-8608b9926c2a",
        "identificador": "2145602",
        "processo": "processo-2145602",
        "nomeRelator": "CRUZ MACEDO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-07-01T03:00:00.000Z"
      },
      {
        "uuid": "73e4d928-e2a0-470d-bd56-ee8acc87abe6",
        "identificador": "2143672",
        "processo": "processo-2143672",
        "nomeRelator": "CRUZ MACEDO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-06-24T03:00:00.000Z"
      },
      {
        "uuid": "54f4bb65-3b02-4a94-bed5-7b45e77a5a12",
        "identificador": "2130839",
        "processo": "processo-2130839",
        "nomeRelator": "CRUZ MACEDO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-05-27T03:00:00.000Z",
        "ementa": "8. A quantidade de droga apreendida pode justificar a modulação da fração redutora da causa de diminuição de pena do art. 33, § 4º, da Lei n. 11.343/2006, observadas as circunstâncias do caso concreto. Aplicação da fração redutora máxima de 2/3, levando em consideração a natureza e a quantidade de droga apreendida (58g de cocaína e 0,47g de maconha)."
      },
      {
        "uuid": "42064c1d-251f-452a-b954-190492fd60ce",
        "identificador": "2077327",
        "processo": "processo-2077327",
        "nomeRelator": "CRUZ MACEDO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2025-12-10T03:00:00.000Z"
      },
      {
        "uuid": "98138236-aa49-4cb4-9fe2-1130d7278a1f",
        "identificador": "2062242",
        "processo": "processo-2062242",
        "nomeRelator": "CRUZ MACEDO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2025-11-06T03:00:00.000Z"
      },
      {
        "uuid": "569dae64-c37f-4119-a536-71aa4f2418d3",
        "identificador": "2057256",
        "processo": "processo-2057256",
        "nomeRelator": "CRUZ MACEDO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2025-10-15T03:00:00.000Z"
      },
      {
        "uuid": "b8d8a281-eb0c-4e4e-9ff7-7d2f29961531",
        "identificador": "1975392",
        "processo": "processo-1975392",
        "nomeRelator": "CRUZ MACEDO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2025-03-13T03:00:00.000Z"
      }
    ]
  },
  {
    "id": 3,
    "body": {
      "query": "cocaína \"fração redutora máxima de 2/3\"",
      "pagina": 1,
      "tamanho": 8,
      "termosAcessorios": [
        {
          "campo": "descricaoOrgaoJulgador",
          "valor": "3ª TURMA CRIMINAL"
        }
      ]
    },
    "hits": {
      "value": 10
    },
    "paginacao": {
      "pagina": 1,
      "tamanho": 8
    },
    "registros": [
      {
        "uuid": "1134b4e4-c7ac-4659-9c2f-86833fbd43da",
        "identificador": "1849518",
        "processo": "processo-1849518",
        "nomeRelator": "JANSEN FIALHO DE ALMEIDA",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2024-04-18T03:00:00.000Z"
      },
      {
        "uuid": "7c2c3333-b2a8-4b75-b901-1aec47959424",
        "identificador": "1272021",
        "processo": "processo-1272021",
        "nomeRelator": "NILSONI DE FREITAS CUSTODIO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2020-08-06T03:00:00.000Z"
      }
    ]
  },
  {
    "id": 6,
    "body": {
      "query": "\"pochete\"",
      "pagina": 0,
      "tamanho": 1,
      "termosAcessorios": [
        {
          "campo": "uuid",
          "valor": "54f4bb65-3b02-4a94-bed5-7b45e77a5a12"
        }
      ],
      "espelho": true,
      "inteiroTeor": false
    },
    "hits": {
      "value": 0
    },
    "paginacao": {
      "pagina": 0,
      "tamanho": 1
    },
    "registros": []
  },
  {
    "id": 7,
    "body": {
      "query": "\"pochete\"",
      "pagina": 0,
      "tamanho": 1,
      "termosAcessorios": [
        {
          "campo": "uuid",
          "valor": "54f4bb65-3b02-4a94-bed5-7b45e77a5a12"
        }
      ],
      "espelho": false,
      "inteiroTeor": true
    },
    "hits": {
      "value": 1
    },
    "paginacao": {
      "pagina": 0,
      "tamanho": 1
    },
    "registros": [
      {
        "uuid": "54f4bb65-3b02-4a94-bed5-7b45e77a5a12",
        "identificador": "2130839",
        "processo": "processo-2130839",
        "nomeRelator": "CRUZ MACEDO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-05-27T03:00:00.000Z",
        "ementa": "8. A quantidade de droga apreendida pode justificar a modulação da fração redutora da causa de diminuição de pena do art. 33, § 4º, da Lei n. 11.343/2006, observadas as circunstâncias do caso concreto. Aplicação da fração redutora máxima de 2/3, levando em consideração a natureza e a quantidade de droga apreendida (58g de cocaína e 0,47g de maconha)."
      }
    ]
  },
  {
    "id": 11,
    "body": {
      "query": "cocaína \"tráfico privilegiado\"",
      "pagina": 0,
      "tamanho": 40,
      "espelho": true,
      "inteiroTeor": false,
      "termosAcessorios": [
        {
          "campo": "descricaoOrgaoJulgador",
          "valor": "3ª TURMA CRIMINAL"
        },
        {
          "campo": "dataJulgamento",
          "valor": "entre 2026-05-01 e 2026-05-31"
        }
      ]
    },
    "hits": {
      "value": 6
    },
    "paginacao": {
      "pagina": 0,
      "tamanho": 40
    },
    "registros": [
      {
        "uuid": "54f4bb65-3b02-4a94-bed5-7b45e77a5a12",
        "identificador": "2130839",
        "processo": "processo-2130839",
        "nomeRelator": "CRUZ MACEDO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-05-27T03:00:00.000Z",
        "ementa": "8. A quantidade de droga apreendida pode justificar a modulação da fração redutora da causa de diminuição de pena do art. 33, § 4º, da Lei n. 11.343/2006, observadas as circunstâncias do caso concreto. Aplicação da fração redutora máxima de 2/3, levando em consideração a natureza e a quantidade de droga apreendida (58g de cocaína e 0,47g de maconha)."
      },
      {
        "uuid": "f907eb78-7dd1-45ac-a676-a948cb04464f",
        "identificador": "2128882",
        "processo": "processo-2128882",
        "nomeRelator": "CRUZ MACEDO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-05-20T03:00:00.000Z"
      },
      {
        "uuid": "017eb3fb-8ed5-40c9-87e6-2658133afd30",
        "identificador": "2128805",
        "processo": "processo-2128805",
        "nomeRelator": "DEMETRIUS GOMES CAVALCANTI",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-05-20T03:00:00.000Z"
      },
      {
        "uuid": "f74bab76-8a96-49f1-a7a5-006af7519858",
        "identificador": "2124570",
        "processo": "processo-2124570",
        "nomeRelator": "DEMETRIUS GOMES CAVALCANTI",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-05-13T03:00:00.000Z"
      },
      {
        "uuid": "2cd88890-ba11-4085-947e-e164bdfe9b72",
        "identificador": "2124477",
        "processo": "processo-2124477",
        "nomeRelator": "NILSONI DE FREITAS CUSTODIO",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-05-13T03:00:00.000Z"
      },
      {
        "uuid": "b4541434-8326-4a2d-a5cf-957682680408",
        "identificador": "2124533",
        "processo": "processo-2124533",
        "nomeRelator": "DEMETRIUS GOMES CAVALCANTI",
        "descricaoOrgaoJulgador": "3ª TURMA CRIMINAL",
        "dataJulgamento": "2026-05-13T03:00:00.000Z"
      }
    ]
  }
];
const target="2130839";
const turma={campo:"descricaoOrgaoJulgador",valor:"3ª TURMA CRIMINAL"};
const replay=(allowed)=>async body=>{
  const f=fixtures.find(x=>allowed.includes(x.id)&&
    x.body.query===body.query&&x.body.pagina===body.pagina&&x.body.tamanho===body.tamanho&&
    JSON.stringify(x.body.termosAcessorios??[])===JSON.stringify(body.termosAcessorios??[])&&
    (x.body.espelho===undefined||x.body.espelho===body.espelho)&&
    (x.body.inteiroTeor===undefined||x.body.inteiroTeor===body.inteiroTeor));
  assert.ok(f,"Consulta não consta da auditoria");
  assert.equal(body.retornaInteiroTeor,false);
  return {status:200,data:{hits:f.hits,paginacao:f.paginacao,registros:f.registros}};
};
test("regressão real reconstruída: duas páginas, 10 registros e o acórdão omitido",async()=>{
  const s=createResearch([{query:'cocaína "fração redutora máxima de 2/3"',field:"ementa",filters:[turma]}],{pageSize:8});
  const c=await collect(s,replay([1,3]));
  assert.equal(c.status,"queries_completed");
  assert.equal(c.calls,2);
  assert.equal(c.unique,10);
  const r=s.records.find(x=>x.identificador===target);
  assert.ok(r);
  assert.deepEqual(r.sources,[{taskId:"0",page:0}]);
  assert.match(r.ementa,/2\/3/);
  assert.deepEqual(quantityOccurrences(r.ementa).map(x=>x.grams),[58,0.47]);
  assert.equal(r.review,"pending");
});
test("controle pareado reconstruído: termo exclusivo do voto",async()=>{
  // UUID conhecido é usado somente no controle da camada, não na descoberta.
  const filters=fixtures.find(x=>x.id===6).body.termosAcessorios;
  const s=createResearch([
    {query:'"pochete"',field:"ementa",filters},
    {query:'"pochete"',field:"inteiroTeor",filters}
  ],{pageSize:1});
  const c=await collect(s,replay([6,7]));
  assert.equal(c.status,"queries_completed");
  assert.equal(c.unique,1);
  assert.equal(s.audit[0].total,0);
  assert.equal(s.audit[1].total,1);
  assert.equal(s.records[0].identificador,target);
  assert.equal(c.fullTextsDownloaded,0);
});
test("recorte mensal reconstruído: seis resultados, sem quantidade na consulta",async()=>{
  // Maio escolhido depois de conhecer o caso: teste do filtro, não regressão cega.
  const s=createResearch([{query:'cocaína "tráfico privilegiado"',field:"ementa",filters:[turma],
    dates:{from:"2026-05-01",to:"2026-05-31"}}],{pageSize:40});
  const c=await collect(s,replay([11]));
  assert.equal(c.status,"queries_completed");
  assert.equal(c.unique,6);
  assert.ok(s.records.some(r=>r.identificador===target));
  assert.ok(s.records.every(r=>r.dataJulgamento.startsWith("2026-05")));
  assert.equal(c.legalReview,"not_performed");
});
