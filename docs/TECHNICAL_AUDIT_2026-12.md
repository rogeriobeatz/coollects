# Coollects — auditoria técnica inicial (02/12/2026)

Branch de trabalho: `feat/collection-management-foundation`

## Escopo e limites

Auditoria estática do repositório público `rogeriobeatz/coollects`, branch `main`, commit-base `fab936f35a6e213bf30785524f387dc3c92ce755`. Foram inspecionados as diretrizes `AGENTS.md`, README, estrutura Next.js, migrations SQL, componentes de acervo/captura, biblioteca de catálogo e testes existentes.

A auditoria foi complementada com leitura do schema, histórico de migrations, cron jobs e Database Advisors do projeto Supabase `Coollects` (PostgreSQL 17.11.003). Não houve acesso ao ambiente local com `node_modules`, aos logs da Vercel, às variáveis secretas nem a sessões reais de usuários. Nenhuma alteração foi aplicada ao banco de produção.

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

## Supabase — avisos atuais dos Database Advisors\n\nA consulta aos Advisors retornou verificações completas e os seguintes achados:\n\n- **Segurança:** proteção contra senhas vazadas desativada no Auth. Recomenda-se habilitar no painel de Auth e testar o fluxo de cadastro/alteração de senha.\n- **Funções privilegiadas:** `public.consume_scan_quota()` e `public.retry_bulk_import_item(uuid)` são `SECURITY DEFINER` executáveis por `authenticated`. Revisar necessidade de exposição, `search_path`, checagem de `auth.uid()` e possibilidade de mover a lógica privilegiada para schema não exposto. Não alterar sem testes de regressão das quotas e retry.\n- **Extensão:** `pg_net` está instalada no schema `public`; avaliar migração de schema somente após verificar dependências do cron e de `net.http_get`.\n- **RLS sem policies:** `push_delivery_claims` e `scan_quotas` têm RLS habilitado sem policies. Isso bloqueia acesso direto via API e pode ser intencional para tabelas acessadas somente por funções privilegiadas; confirmar grants e chamadas antes de mexer.\n- **Performance:** cinco FKs sem índice: `bulk_import_items.owner_id`, `bulk_import_jobs.owner_id`, `collections.cover_item_id`, `push_delivery_claims.actor_id` e `push_delivery_claims.recipient_id`. Criar índices após confirmar que não existem índices equivalentes.\n- **Índices sem uso observado:** nove índices foram classificados como não utilizados. Não remover com base apenas nessa leitura; o projeto tem baixo volume atual e a janela de estatísticas pode não representar o uso esperado.\n\nA tabela atual tem volume pequeno (14 itens reportados pelo inventário do projeto), então não se deve inferir performance sob acervo de milhares de peças sem carga sintética e medição.

- RPCs transacionais para criar/editar item e vínculos com coleções.
- Criação idempotente de item por request ID.
- RLS e helpers internos para evitar recursão de políticas.
- Fotos privadas em Storage e URLs assinadas.
- Testes SQL de isolamento entre contas.
- Playwright para fluxos de CRUD, navegação e responsividade.
- Cards compartilhados e separação explícita entre dados da miniatura e do veículo real.

## Sequência recomendada

1. Manter a migration de proteção do cron em ambientes novos; definir retenção para o registro de reconhecimento pendente sem apagar dados automaticamente.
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
