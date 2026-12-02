# Modelo de inventário privado — Coollects

## Objetivo

Adicionar gestão de uma unidade física sem alterar a identidade pública do item nem quebrar o cadastro existente.

## Decisão de modelagem

- `public.items` continua sendo o registro atual de cada peça cadastrada pelo usuário.
- `public.item_inventory` guarda metadados privados 1:1 para essa peça.
- Duplicatas continuam sendo registros independentes em `items`; não há agrupamento automático nem deduplicação arriscada.
- A wishlist permanece um domínio separado e não faz parte desta migration.
- O catálogo público não recebe preço pago, localização, estado de conservação ou observações privadas.

## Campos iniciais

| Campo | Uso |
|---|---|
| `status` | owned, for_trade, for_sale |
| `miniature_condition` | sealed, loose, customized, damaged, restored, unknown |
| `packaging_condition` | mint, near_mint, good, fair, poor, no_packaging, unknown |
| `purchase_price` / `purchase_currency` | preço e moeda da aquisição |
| `purchased_on` | data da compra |
| `purchase_source` / `purchase_location` | loja/vendedor e local |
| `purchase_reference` | referência opcional do pedido |
| `estimated_value` | estimativa declarada pelo usuário |
| `valuation_source` / `valued_on` | origem e data da estimativa |
| `storage_location` | estante, caixa, expositor etc. |
| `private_notes` | notas particulares |
| `legacy_condition` | valor antigo de `items.details.condition`, preservado sem inferência |

## Segurança

- RLS habilitada.
- Somente `authenticated` recebe privilégios SQL.
- Todas as policies verificam a propriedade de `item_id` via `private.current_user_owns_item`.
- Usuários anônimos não têm SELECT.
- A tabela não é usada em feeds, perfis públicos ou consultas do catálogo.
- A exclusão do item remove seus metadados privados por FK `ON DELETE CASCADE`.

## Compatibilidade

A migration faz backfill dos itens existentes e cria um registro privado automaticamente para itens novos. O valor legado de condição é preservado em `legacy_condition`; nenhum mapeamento automático para condição da miniatura ou embalagem é realizado.

## Próxima etapa de aplicação

1. Aplicar em staging após conferir a sequência de migrations já executadas.
2. Rodar `supabase/tests/item_inventory_rls.sql`.
3. Adicionar tipos TypeScript e leitura/escrita do inventário na edição/cadastro.
4. Expor os campos em uma seção avançada, sem aumentar o formulário rápido.
5. Validar com duas contas e visitante anônimo antes do deploy.

## Validação SQL

Em 02/12/2026, a migration completa e o teste `item_inventory_rls.sql` foram executados juntos dentro de uma transação explícita `BEGIN/ROLLBACK` no projeto Supabase Coollects. O bloco terminou sem erro, cobrindo criação/backfill, trigger, constraints, RLS, isolamento entre duas contas, bloqueio de acesso anônimo e cascade delete. Uma consulta posterior confirmou que `public.item_inventory` não existe após o rollback. Portanto, nenhum objeto, dado ou registro de migration foi persistido em produção.

Isso valida a compatibilidade sintática e os cenários SQL contra o schema atual, mas não substitui aplicar a migration em staging e testar a integração real via Data API.
