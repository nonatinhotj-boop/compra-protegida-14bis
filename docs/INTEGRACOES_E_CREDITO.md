# Integrações e créditos — Compra Protegida 14bis

Atualizado em 17/12/2026.

## Radar
A Edge Function `radar-monitor` está ativa no Supabase e seu código foi versionado em `supabase/functions/radar-monitor/index.ts`.
A fonte atual é Google News RSS com filtros por termos e domínios públicos. Ela serve como triagem, não como confirmação oficial de recall; o link da fonte original deve ser conferido.
A execução persistente em segundo plano ainda exige agendamento Cron seguro. O segredo de service role deve ficar no Supabase Vault, nunca no navegador, GitHub ou código público.

## Créditos
A migração `atomic_credit_wallet_operations` criou operações transacionais:
- `consume_protection_credit(provider, quantity, description)`: débito atômico para o usuário autenticado, com validação de saldo e lançamento no extrato.
- `grant_protection_credit(user_id, provider, quantity, description, reference_id)`: concessão restrita a `service_role`.
Provedores aceitos: `serasa` e `spc`. Nenhum crédito é criado automaticamente.

## Serasa e SPC Brasil
Os dois provedores permanecem separados no modelo de créditos. Consulta real depende de contrato comercial, credenciais de API, documentação técnica, homologação e autorização de uso. Nenhuma consulta externa é simulada.

## Planos e pagamentos
A estrutura de eventos de assinatura está criada, mas cobrança, renovação, cancelamento e confirmação automática dependem da escolha do gateway, credenciais, webhooks e homologação.

## Ativação pendente
1. Guardar no Supabase Vault o segredo `radar_service_role_key` com a service role key do projeto.
2. Habilitar/confirmar pg_cron e pg_net e criar o job que chama a Edge Function autenticada para as contas com Radar ativo.
3. Receber credenciais oficiais e homologar Serasa e SPC Brasil separadamente.
4. Escolher o gateway de pagamento e configurar credenciais de sandbox/produção e webhooks.


## Radar em segundo plano — ativado em 17/12/2026

- Edge Function `radar-scheduler` ativa, com validação de token interno armazenado no Supabase Vault.
- Supabase Cron ativo: `radar-scheduler-every-15-minutes` (`*/15 * * * *`).
- pg_cron e pg_net habilitados; URL do projeto e token ficam no Vault. A chave publishable usada no cabeçalho é pública e não é segredo.
- Teste manual do agendador respondeu HTTP 200 e processou duas contas, com duas palavras/termos verificados por conta e sem falhas. Não foram encontrados alertas novos nesse teste.
- O worker verifica até 40 contas por execução; cada conta respeita o intervalo configurado (6/12/24h conforme preferências gravadas). Contas sem preferências usam padrão de 12h.
- Fonte: Google News RSS filtrado para termos de risco e domínios públicos; cada alerta é preliminar e deve ser confirmado na fonte original.
