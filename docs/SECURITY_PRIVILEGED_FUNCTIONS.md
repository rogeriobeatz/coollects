# Segurança dos RPCs privilegiados — Coollects

## Achado

Os Supabase Database Advisors identificaram duas funções `SECURITY DEFINER` executáveis por `authenticated` no schema exposto `public`:

- `public.consume_scan_quota()`
- `public.retry_bulk_import_item(uuid)`

As duas precisam de privilégios elevados por motivos legítimos: `scan_quotas` e as tabelas de bulk import não possuem policies de escrita para o cliente. O problema não é a necessidade de uma implementação privilegiada; é manter essa implementação no schema exposto.

## Alteração proposta

- Mover as implementações privilegiadas para `private`.
- Definir `search_path = ''` e qualificar explicitamente objetos.
- Manter as funções públicas como wrappers `SECURITY INVOKER`.
- Revogar EXECUTE de `PUBLIC` e `anon`; conceder apenas a `authenticated`.
- Manter validação explícita de `auth.uid()` e propriedade da linha na implementação privada.
- Preservar o comportamento da quota diária (10 análises) e do retry de itens de importação em lote.

O schema `private` já existe no projeto e o papel `authenticated` já possui USAGE nele para helpers RLS.

## Testes

`supabase/tests/privileged_rpc_security.sql` verifica:
- wrappers públicos não são SECURITY DEFINER;
- implementações privadas são SECURITY DEFINER com search_path vazio;
- `anon` não pode executar os wrappers;
- quota permite 10 operações e rejeita a 11ª;
- um usuário não pode retomar item de importação de outro;
- o proprietário consegue retomar seu item e o job pai volta para queued.

Executar sempre em transação revertida/staging antes do deploy.

## Validação SQL

Em 02/12/2026, a migration e o teste completo foram executados juntos dentro de uma transação explícita `BEGIN/ROLLBACK` no projeto Supabase Coollects. Todos os asserts passaram, incluindo quota 10/11, retry do proprietário, bloqueio de outro usuário, grants e propriedades `SECURITY INVOKER/DEFINER`. Consulta posterior confirmou que o rollback preservou as duas funções públicas originais e não deixou as implementações privadas criadas. Nenhuma alteração foi persistida em produção.

A aplicação definitiva ainda exige staging, revisão do diff de permissões e execução do Database Advisor após a migration.
