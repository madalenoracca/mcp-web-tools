# Pesquisa sistemática TJDFT — estado e retomada

Atualizado em 15/12/2026. Branch: dev/tjdft-pesquisa-sistematica.
Estado: diagnóstico realizado; branch criada; implementação do coletor ainda não iniciada.
Preservar main e a implantação atual. Não realizar deploy ou merge nesta etapa.

## Objetivo e requisitos
Reduzir omissões de precedentes por consultas variadas, paginação, particionamento por datas, deduplicação e auditoria. Aplicação geral penal/processual penal.
Priorizar pertinência; depois Sandoval Oliveira e 3ª Turma Criminal, sem exclusividade.
Pesquisar ementas e inteiro teor. Informação ausente na ementa permanece pendente; não implica irrelevância.
Preservar modo rápido atual (8 candidatos/1 inteiro teor inicialmente). Criar modo sistemático separado com orçamento explícito.
Não usar Firecrawl sem autorização expressa. Não contatar suporte nem terceiros.
Separar recuperação automática, triagem automática, análise jurídica e leitura integral.
Manter decisões, testes e pendências neste diretório para retomada em outra conversa.

## Arquitetura existente verificada
public-curl-worker/src/client.js: transporte HTTP, allowlist TJDFT, validação de query não vazia, repasse do corpo JSON; sem coletor sistemático.
public-curl-worker/src/index.js: MCP, fetch_json/curl_request/check_url/batch_request. Timeout máximo 30s, resposta fetch_json até 1 MiB; lote até 5, concorrência até 3, resposta por item até 256 KiB.
public-curl-worker/wrangler.jsonc: Worker public-curl-worker, sem bindings de persistência no arquivo inspecionado.
Branch padrão inspecionada; revisão exata implantada não confirmada.
Endpoint de pesquisa: POST https://jurisdf.tjdft.jus.br/api/v1/pesquisa.
Filtros: termosAcessorios: [{campo,valor}]. Intervalo dataJulgamento: "entre YYYY-MM-DD e YYYY-MM-DD".
Descrição genérica e anotações destrutivas de ferramentas não correspondem às operações restritas de consulta; corrigir em etapa própria.

## Testes reais de 15/12/2026
11 POSTs pelo MCP; JSON analisável em todas; 23 registros retornados, 19 UUIDs únicos; cerca de 71,8s somados nas chamadas.
- cocaína "fração redutora máxima de 2/3", filtro 3ª Turma: 10 hits; páginas 0 e 1 com tamanho8 retornaram8+2, sem duplicatas. Acórdão2130839 apareceu na posição4.
- cocaína "tráfico privilegiado", espelho:true/inteiroTeor:false, 3ª Turma, intervalo maio2026:6 hits incluindo2130839. Mês escolhido com conhecimento do alvo: não é teste cego.
- query:"2130839", tamanho1, retornaInteiroTeor:true:5 hits; primeiro2199162. Acrescentar filtro UUID54f4bb65-3b02-4a94-bed5-7b45e77a5a12 retornou exatamente2130839. Nunca confiar em registros[0] sem identidade.
- Controle de campo: "pochete", ausente na ementa e presente no voto, com UUID do alvo: espelho:true/inteiroTeor:false→0; espelho:false/inteiroTeor:true→1. Acrescentar palavra inexistente→0.
- Controle de sintaxe com UUID: cocaína "tráfico privilegiado" quantidade→1; inserir AND entre os termos→0. Não presumir AND booleano.
- inteiroTeor:true seleciona pesquisa no voto; retornaInteiroTeor:true solicita entrega do documento. Funções distintas.
- Inteiro teor2130839 recuperado:44061 caracteres. Ementa item8:58g cocaína/0,47g maconha/2/3. Passagem probatória do voto:58,29g cocaína. Preservar fonte e precisão.
Dois votos recuperados, um devido à correspondência errada inicial; somente identificação e trechos pertinentes examinados. Não houve análise jurídica integral dos19 casos.
Não foi determinada a causa histórica exata da omissão; faltam requisições/logs originais.

## Próxima tarefa executável
1. Inspecionar instruções do repositório e testes existentes antes de editar código.
2. Criar coletor determinístico separado, com transporte injetável para testes, sem alterar fetch_json.
3. Implementar paginação limitada, deduplicação, filtros/flags explícitos, orçamento, auditoria, erro/truncamento e retomada.
4. Particionar datas sem lacunas; detectar páginas repetidas e totais mutáveis. Validar ordenação antes de afirmar cobertura.
5. Criar regressões de contratos com respostas sanitizadas; depois teste real limitado.
6. Integrar ao MCP só após validar o módulo; manter deploy separado.

## Plano das etapas seguintes
- Extração com trecho de evidência, unidade, réu, fase da dosimetria e consequência. Não confundir números do caso com citações, penas ou valores.
- Consulta textual aos votos sem baixar todos; recuperação individual dos finalistas/pontos pendentes.
- Ferramentas específicas de pesquisa, inteiro teor e auditoria; saída compacta sem HTML duplicado.
- Modo sistemático no prompt e regressões de outras matérias.
- Piloto sugerido para calibrar:20 chamadas/200 registros únicos/5 inteiros teores/120s globais, concorrência1. Valores propostos, não limites medidos nem autorização permanente.
- Orçamento esgotado deixa pendências explícitas; nunca declarar exaustividade do Tribunal.
- Retentativa transitória limitada, respeitando Retry-After; sem contorno de bloqueios.

## Validação e limites
Separar gerador de consultas do avaliador. Gerador não recebe número, quantidade exata nem expressão específica do alvo.2130839 é regressão conhecida, não avaliação cega. Usar casos reservados independentes antes de afirmar generalização.
Testar identidade, paginação, duplicatas, datas, retomada, truncamento,429/timeout e rotas permitidas.
Ainda pendentes: sintaxe oficial completa, ordenação estável, revisão implantada, persistência disponível e custo medido.
Não prometer economia financeira/token sem medição.

## Registros completos
Diagnóstico e auditoria foram entregues como Diagnostico_TJDFT_Pesquisa_Sistematica_2026-12-15.md e Auditoria_Testes_TJDFT_2026-12-15.json nos arquivos salvos do projeto.
Prompt preservado: Prompt_Pesquisador_Jurisprudencial_TJDFT_v3_MCP_Inteiro_Teor.md.
Não copiar respostas com dados pessoais indiscriminadamente para fixtures ou documentação pública.
