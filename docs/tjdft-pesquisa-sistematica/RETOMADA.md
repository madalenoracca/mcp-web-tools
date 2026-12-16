# Pesquisa sistemática TJDFT — estado e retomada

Atualizado em 15/12/2026. Branch: dev/tjdft-pesquisa-sistematica.
Estado: coletor experimental implementado e testado; dois pilotos reais executados pelo MCP existente; integração ao MCP novo pendente.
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

## Plano original da primeira implementação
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

## Marco de implementação e piloto
- Código: public-curl-worker/src/research.js. Testes: public-curl-worker/tests/research.test.js. 18 testes locais passaram (12 novos, 6 existentes). O módulo é isolado; não altera ferramentas antigas nem foi implantado. Código transportável com estado serializável, orçamento cumulativo, auditoria por página, divisão por data e deduplicação. Erros de acesso/429/transporte sem status interrompem todas as chamadas. Falhas explícitas de página ficam pendentes; retomada automática de tarefa bloqueada não implementada.
- Testes executados no Node, sem build completo Wrangler. Clone direto falhou por certificado; fontes obtidas pelo conector GitHub. Não desabilitar TLS.
- Piloto de tráfico: 3 consultas predefinidas por tese, sem número/quantidade exata/expressão específica "fração redutora máxima de 2/3"; recorte de julgamento em 2026, 3ª Turma. 8 chamadas, 57 registros, 38 distintos, 47,4s de chamadas. Duas consultas concluídas; busca em voto com 99 hits subdividida, quatro recortes ainda pendentes no limite. Alvo 2130839 apareceu na primeira consulta, em 5º de 6 resultados. Não é avaliação cega, pois alvo já conhecido. O caso 2202034 de Sandoval (165,39 g e 1/2) serve de contraste, com ressalva das circunstâncias. 2115549 (42,21 g) não responde à fração porque benefício afastado. Consulta de inteiro teor 2144733 confirmou 2,65 g crack e 23,50 g skunk, 2/3; menor semelhança fática. Retorno de 61.084 caracteres, análise apenas de trechos.
- Piloto de resistência: query '"resistência passiva" "violência"', 3ª Turma, 2026; 2 páginas, 10 únicos, 11,1s. Recuperou 2204355 (Sandoval, absolvição por ausência de violência/ameaça) e 2210119 (Cruz Macedo, resistência ativa por chutes, condenação mantida). Consulta concluída, sem exaustividade geral. Ambos alvos conhecidos/conferidos após recuperação; não constitui benchmark independente.
- Total 11 chamadas incluindo 1 inteiro teor, 48 únicos nas duas buscas, sem Firecrawl. Detalhes e avaliação de 8 ementas em piloto-2026-12-15.json. Outros registros não receberam análise jurídica conclusiva.
- Preferência: fazer avaliação técnica e jurídica autonomamente, envolver Rodrigo apenas quando decisão material exigir. Evitar uso dispendioso e avisar antes de expansão relevante.
- quantityOccurrences extrai ocorrências de massa com contexto e conversão conservadora; não classifica automaticamente substância, réu ou fato provado, nem exclui candidato. Ambiguidade numérica permanece pendente.
- Limites ainda pendentes: ordenação estável, sintaxe completa, busca em todos os órgãos e anos, benchmark independente, persistência distribuída, limites reais Cloudflare. A rotina de piloto utilizou o motor de paginação e ingestão em ambiente de teste chamando o MCP atual; integração e prazo global do servidor não foram testados ao vivo.
- Próxima implementação: conectar o coletor ao transporte restrito do Worker, com testes de contrato e filtros, expor saída compacta e checkpoint seguro em ferramenta MCP experimental; validar antes de prever deploy. Manter main, prompt v3 e serviço publicado intactos. Não publicar nem mesclar sem decisão final do usuário.
