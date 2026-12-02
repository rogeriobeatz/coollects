# Índices de chaves estrangeiras — Coollects

## Origem

Os Supabase Database Advisors identificaram cinco foreign keys sem índice de cobertura:
- `bulk_import_items.owner_id`
- `bulk_import_jobs.owner_id`
- `collections.cover_item_id`
- `push_delivery_claims.actor_id`
- `push_delivery_claims.recipient_id`

## Mudança

A migration adiciona um índice B-tree simples em cada coluna. Isso reduz o custo de consultas por proprietário e de verificações/cascatas referenciais quando itens, coleções ou contas são removidos.

Não foram removidos índices existentes. Os nove índices classificados como sem uso pelos Advisors foram mantidos, pois a base atual tem volume e tráfego pequenos e estatísticas de uso não são prova suficiente para remoção.

## Validação

O teste SQL verifica a existência e validade dos cinco índices. Rodar em staging e repetir Database Advisors após aplicar.

## Validação SQL

Em 02/12/2026, a migration e o teste de existência/validade foram executados juntos dentro de uma transação explícita `BEGIN/ROLLBACK` contra o schema atual do Supabase Coollects. Todos os asserts passaram. Consulta posterior confirmou que os cinco índices não foram persistidos após o rollback. Nenhuma alteração foi aplicada em produção.
