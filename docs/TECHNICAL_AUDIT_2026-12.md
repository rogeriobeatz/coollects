# Coollects — auditoria técnica inicial (02/12/2026)

Branch de trabalho: `feat/collection-management-foundation`

## Escopo e limites

Auditoria estática do repositório público `rogeriobeatz/coollects`, branch `main`, commit-base `fab936f35a6e213bf30785524f387dc3c92ce755`. Foram inspecionados as diretrizes `AGENTS.md`, README, estrutura Next.js, migrations SQL, componentes de acervo/captura, biblioteca de catálogo e testes existentes.

Não houve acesso ao ambiente local com `node_modules`, ao projeto Supabase de produção, aos logs da Vercel, às variáveis secretas nem a sessões reais de usuários. Portanto, este documento não afirma que migrations estejam aplicadas ou que os testes tenham sido executados neste ambiente.

## Arquitetura confirmada

- Aplicação mobile-first em `next-app/`, Next.js 16, React 19 e TypeScript.
- Supabase: PostgreSQL, Auth, RLS, Storage, RPCs e migrations SQL versionadas.
- Testes: Vitest, Playwright e testes SQL transacionais.
- Reconhecimento individual via endpoint `/api/recognize`, com KIE.ai opcional.
- Cadastro em massa possui tabelas/jobs e worker próprios.
- A navegação principal é Home, Itens, Adicionar, Coleções e Perfil.
- Os cards de item e coleção são componentes compartilhados; as diretrizes do projeto exigem preservar esses contratos visuais.

## Achados confirmados

### P0 — agendamento órfão do reconhecimento individual

A migration `20261123050000_recognition_queue.sql` cria o cron job `coollects-recognition-worker`, com execução a cada 15 segundos, chamando `/api/cron/recognition`.

O commit `fab936f` (PR #55) removeu `next-app/app/api/cron/recognition/route.ts` e o polling da interface, restaurando o POST síncrono para `/api/recognize`. A migration de criação do cron job não foi revertida no mesmo commit. A árvore atual não contém a rota removida.

**Impacto provável:** chamadas periódicas para uma rota inexistente e ruído operacional desnecessário. Não foi possível consultar `cron.job` no banco de produção para confirmar que o job ainda está ativo.

**Correção preparada:** migration aditiva `20261202010000_remove_obsolete_recognition_cron.sql`, que remove somente o job com o nome exato. A tabela `recognition_jobs` e os dados históricos são preservados.

### P1 — acervo é totalmente paginado para o cliente, não paginado sob demanda

`components/item-library.tsx` usa `readAll` para carregar todos os itens e todos os vínculos das coleções do usuário. A interface exibe inicialmente até 48 cards, mas os metadados de todo o acervo já foram carregados e filtrados no navegador.

**Impacto:** custo de rede, memória e tempo de inicialização crescem com o tamanho do acervo. A renderização progressiva não equivale a paginação de dados.

**Direção:** paginação por cursor no servidor, filtros/ordenação aplicados no banco e contagens agregadas. Manter a busca atual e a semântica dos filtros; adicionar testes para páginas sem duplicação e ordenação estável.

### P1 — modelo atual não representa unidade física e histórico de aquisição

O schema base modela cada registro em `public.items` como item individual. A ficha inclui `details` JSONB para atributos e dados do veículo. O editor mantém um único campo genérico de condição (`details.condition`).

Não foram encontrados, no schema e fluxos inspecionados, campos/tabelas de aquisição, estado separado de embalagem, localização física, valor estimado, status de troca/venda ou wishlist.

**Direção:** evoluir de forma aditiva. Primeiro definir metadados privados por unidade e constraints/RLS; depois conectar criação/edição e interface. Não consolidar registros existentes nem alterar a semântica de `items` sem migração e plano de compatibilidade.

### P1 — cadastro individual pode perder continuidade ao fechar/atualizar a aba

O README e RELEASE_QA documentam que o rascunho de captura permanece no provider durante navegação interna na mesma aba, mas não há fila durável para esse fluxo e atualização/fechamento pode interromper a sessão. Isso é distinto do fluxo de importação em massa, que tem jobs persistidos.

**Direção:** medir a taxa de abandono e avaliar persistência de rascunho por usuário, sem persistir imagens sensíveis em localStorage. Preferir upload temporário privado + metadados mínimos com expiração e limpeza.

### P2 — cadastro de coleção tem quatro etapas

O editor de coleção em `collection-workspace.tsx` conduz categoria, nome, identidade visual e descrição/privacidade em quatro etapas.

**Direção:** oferecer criação rápida em uma tela com nome e categoria, deixando personalização avançada opcional. Preservar o modo completo para edição e a prévia compartilhada.

## Pontos fortes que devem ser preservados

- RPCs transacionais para criar/editar item e vínculos com coleções.
- Criação idempotente de item por request ID.
- RLS e helpers internos para evitar recursão de políticas.
- Fotos privadas em Storage e URLs assinadas.
- Testes SQL de isolamento entre contas.
- Playwright para fluxos de CRUD, navegação e responsividade.
- Cards compartilhados e separação explícita entre dados da miniatura e do veículo real.

## Sequência recomendada

1. Remover o cron órfão (migration aditiva; sem apagar dados).
2. Criar baseline executável de testes, typecheck, build e Playwright em ambiente controlado.
3. Paginar o acervo de ponta a ponta.
4. Especificar e implementar metadados privados por unidade: aquisição, condição da miniatura, condição da embalagem e localização.
5. Implementar wishlist e progresso de séries.
6. Evoluir reconhecimento individual/massa com estados recuperáveis e telemetria.
7. Implementar fluxo de troca/venda somente depois de consolidar inventário e privacidade.

## Validação pendente

- Conferir em `cron.job` se o job existia antes da migration e confirmar que não existe após sua aplicação.
- Executar `npm ci`, `npm test`, `npm run typecheck`, `npm run build` e `npm run test:browser` em checkout local.
- Executar testes SQL em staging, incluindo duas contas e tentativa de acesso cruzado.
- Validar o deploy Preview antes de qualquer promoção para produção.
