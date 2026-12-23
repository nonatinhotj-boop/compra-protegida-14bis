# Matriz de migração funcional — 14BIS ERP

**Status:** planejamento; não representa migração executada.  
**Princípio:** reaproveitar o repositório e os serviços existentes, preservar dados e migrar por etapas.

| Área legada identificada | Tratamento no 14BIS ERP | Ação segura | Dependência / risco |
|---|---|---|---|
| Autenticação por e-mail e senha | Acesso ao ERP | Reaproveitar após auditoria | Confirmar usuários, sessões, recuperação e políticas |
| Perfis e empresas | Empresas, filiais, usuários e membros | Mapear antes de alterar | Isolamento multiempresa e RLS |
| Compras registradas | Histórico legado / possível origem de documentos | Preservar e avaliar importação | Não confundir compra protegida com compra de estoque |
| Ocorrências | Histórico legado separado | Preservar como histórico | Definir se haverá módulo de ocorrências no ERP |
| Radar e alertas | Recurso legado independente | Manter isolado até decisão | Cron, Edge Functions, Vault e créditos |
| Planos e assinaturas | Configuração comercial do SaaS | Não alterar nesta fase | Cobrança e contratos existentes |
| Backups | Rotina de proteção de dados | Preservar e testar restauração | Confirmar política e local de armazenamento |
| Evidências e anexos | Arquivos legados | Preservar buckets e referências | Storage policies e URLs assinadas |
| Relatórios legados | Histórico/relatórios de origem | Inventariar e validar | Compatibilidade dos dados |
| Dados de usuários e empresas | Base de identidade e organização | Mapear para tenants/members | IDs, chaves estrangeiras e autorização |

## Módulos novos do ERP

| Módulo | Entidades previstas | Ordem |
|---|---|---:|
| Fundação SaaS | tenants, members, branches, roles, permissions, audit_logs | 1 |
| Cadastros | customers, suppliers, products, services, units, categories, brands | 2 |
| Vendas e PDV | sales, sale_items, sale_payments, cash_registers, cash_sessions, cash_movements | 3 |
| Estoque | stock_locations, stock_balances, stock_movements | 4 |
| Compras | purchase_orders, purchase_order_items, goods_receipts | 5 |
| Financeiro | accounts_payable, accounts_receivable, financial_transactions, bank_accounts | 6 |
| Relatórios | consultas e visões autorizadas | 7 |
| Fiscal e integrações | fiscal_documents, tax_profiles, fiscal_events, integration_jobs | 8 |

## Controles obrigatórios antes de migrar dados

1. Confirmar acesso ao projeto Supabase correto do Compra Protegida 14bis.
2. Exportar backup verificável e testar restauração em ambiente separado.
3. Levantar tabelas, colunas, chaves, índices, constraints, views, funções, triggers e permissões.
4. Mapear políticas RLS e buckets do Storage.
5. Identificar Edge Functions, agendamentos e segredos sem expor seus valores.
6. Criar mapa de origem/destino com regras de transformação e tratamento de duplicidades.
7. Executar ensaio de migração sem escrita na origem.
8. Comparar contagens, totais e amostras antes/depois.
9. Obter aprovação antes de qualquer migração definitiva ou publicação.

## Fora do escopo desta fase

- Excluir ou renomear tabelas legadas.
- Desativar Radar, Cron, Edge Functions, planos ou assinaturas.
- Alterar dados reais de clientes.
- Aplicar migrations ao banco de produção.
- Publicar alterações na URL de produção.
- Modificar o NATUS ERP.

## Critério para avançar

A implementação começa somente depois que a auditoria do banco correto estiver concluída e o plano de preservação/restauração estiver documentado.