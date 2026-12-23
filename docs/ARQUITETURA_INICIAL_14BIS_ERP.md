# 14BIS ERP — arquitetura funcional e modelo de dados inicial

**Status:** proposta técnica para revisão; ainda não aplicada ao Supabase.
**Branch:** `migration/14bis-erp`
**Regra:** nenhuma tabela legada será apagada ou renomeada nesta etapa.

## 1. Decisões arquiteturais

- Produto SaaS multiempresa (multi-tenant), com uma ou mais empresas por conta conforme plano/permissão.
- Cada empresa pode possuir várias filiais.
- Usuários pertencem a uma empresa por meio de associação explícita e recebem perfil/permissões.
- Dados operacionais sempre carregam `tenant_id`; registros vinculados a filial também carregam `branch_id` quando aplicável.
- Identificadores UUID, datas em `timestamptz`, valores monetários em `numeric(14,2)`, quantidades em `numeric(14,4)`.
- Exclusões operacionais preferencialmente lógicas (`deleted_at`) e auditadas.
- Toda movimentação de estoque, caixa e financeiro deve possuir origem, autor, data e trilha de auditoria.
- PDV deve registrar venda e baixa/entrada financeira em transação consistente, sem duplicidade em reenvio.
- O banco deve ser a fonte de verdade; não depender de `localStorage` como armazenamento definitivo.

## 2. Mapa de módulos e entidades

### Fundação SaaS
| Entidade proposta | Finalidade |
|---|---|
| `tenants` | Empresa/conta principal do cliente SaaS |
| `tenant_members` | Associação de usuários a empresas e estado do vínculo |
| `branches` | Filiais, lojas e unidades operacionais |
| `roles` / `permissions` / `role_permissions` | Papéis e permissões por empresa |
| `audit_logs` | Histórico de ações críticas |

### Cadastros
| Entidade proposta | Finalidade |
|---|---|
| `customers` | Clientes PF/PJ |
| `suppliers` | Fornecedores PF/PJ |
| `product_categories` | Grupos, categorias e subcategorias |
| `brands` | Marcas |
| `units_of_measure` | Unidades e conversões |
| `products` | Mercadorias, insumos, kits e produtos fabricados |
| `product_barcodes` | GTIN/EAN e códigos alternativos |
| `product_prices` | Listas e vigência de preços |
| `services` | Serviços vendidos/prestados |

### Operação comercial e PDV
| Entidade proposta | Finalidade |
|---|---|
| `sales` | Cabeçalho de orçamento, pedido ou venda |
| `sale_items` | Itens, quantidades, preços, descontos e impostos calculados |
| `sale_payments` | Formas e parcelas de recebimento |
| `cash_registers` | Pontos/terminais de caixa |
| `cash_sessions` | Abertura e fechamento por operador |
| `cash_movements` | Suprimentos, sangrias e ajustes justificados |

### Estoque e compras
| Entidade proposta | Finalidade |
|---|---|
| `stock_locations` | Depósitos e locais por filial |
| `stock_balances` | Saldo atual por produto/local, derivado e reconciliável |
| `stock_movements` | Entradas, saídas, transferências e ajustes |
| `purchase_orders` | Pedidos de compra |
| `purchase_order_items` | Itens de compra e custos |

### Financeiro
| Entidade proposta | Finalidade |
|---|---|
| `financial_categories` | Plano de contas/categorias gerenciais |
| `accounts_payable` | Contas a pagar |
| `accounts_receivable` | Contas a receber |
| `financial_transactions` | Liquidações, estornos e transferências |
| `bank_accounts` | Contas bancárias e caixas |
| `cost_centers` | Centros de custo |
| `bank_reconciliations` | Conciliação bancária |

### Fiscal e integrações (etapa posterior)
- `fiscal_documents`, `fiscal_document_items`, `tax_profiles`, `fiscal_events` e `integration_jobs`.
- Emissão fiscal depende de provedor/SEFAZ, certificado, regras por UF/regime e homologação. Não será simulada.
- Regras tributárias devem ser versionadas por vigência; não gravar alíquotas fixas como regra universal.

## 3. Relacionamentos essenciais

- `tenants 1:N branches`
- `tenants 1:N tenant_members`
- `tenants 1:N customers, suppliers, products, services`
- `branches 1:N sales, cash_sessions, stock_locations`
- `sales 1:N sale_items` e `sales 1:N sale_payments`
- `products 1:N product_barcodes, product_prices, stock_movements`
- `purchase_orders 1:N purchase_order_items`
- `cash_sessions 1:N cash_movements`
- `accounts_payable/receivable 1:N financial_transactions`

Toda FK entre dados de negócio deve impedir vínculo cruzado entre empresas. Quando aplicável, usar chaves únicas compostas incluindo `tenant_id`.

## 4. Mapeamento legado — preservar e migrar com rastreabilidade

| Estrutura existente | Tratamento proposto |
|---|---|
| `companies` | Auditar e mapear para `tenants`; não renomear nem excluir agora |
| `client_companies` | Auditar como possível vínculo usuário/empresa; mapear para `tenant_members` |
| `user_profiles` | Preservar autenticação/perfil; mapear dados compatíveis para membros |
| `system_users` | Auditar permissões e usuários internos; não presumir equivalência com Auth |
| `account_backups` | Manter para recuperação e histórico |
| `sync_tombstones` | Manter até concluir substituição da sincronização local |
| `purchases`, `complaint_cases`, `watch_terms`, `intelligence_signals`, `occurrences` | Dados do produto anterior; manter intactos e definir política de consulta/arquivo após inventário |
| `subscription_plans`, `user_subscriptions`, `subscription_events` | Auditar e reaproveitar somente após validar cobrança e titularidade |
| `credit_wallets`, `credit_ledger`, `radar_preferences`, `radar_alerts`, `radar_scan_runs` | Recursos antigos; preservar até decisão explícita de descontinuação |

**Atenção:** a documentação legada cita o Supabase ref `ttbequbnixfcfrbofxmy`. Isso ainda precisa ser confirmado no painel do proprietário. Não usar o projeto `natus-erp-oficial` (`zrrwhebgcctpvyfjbgfy)).

## 5. Segurança multiempresa (requisito obrigatório)

- Ativar RLS em todas as tabelas expostas.
- Acesso de usuário autenticado exige associação ativa em `tenant_members`; autenticação isolada não concede acesso aos dados da empresa.
- Políticas SELECT/INSERT/UPDATE/DELETE verificam `tenant_id` contra associação ativa e permissões.
- UPDATE exige `USING` e `WITH CHECK` para impedir troca de `tenant_id`.
- Não usar `user_metadata` para autorizar papéis. Papéis confiáveis ficam em estrutura protegida/`app_metadata`.
- Nunca expor chave secreta/service role no navegador.
- Views acessíveis ao cliente devem usar `security_invoker = true` quando suportado.
- Funções privilegiadas devem ter escopo mínimo, validação explícita de usuário/empresa e permissões EXECUTE restritas.
- Testar duas empresas e dois usuários para comprovar isolamento.

## 6. Regras de integridade de negócio

- SKU único por empresa; GTIN pode ter múltiplos códigos por produto e validação de dígito conforme padrão.
- Venda concluída não pode alterar saldo diretamente sem gerar movimento de estoque.
- Cancelamento/estorno gera movimentos compensatórios; não apaga histórico.
- Fechamento de caixa reconcilia saldo inicial + movimentos + pagamentos.
- Contas financeiras liquidam por transações, mantendo parcelas e histórico.
- Toda operação sensível deve aceitar chave de idempotência para evitar duplicidade em reenvio.
- Valores monetários não usar ponto flutuante no banco.

## 7. Próximos passos técnicos — ainda sem executar no banco

1. Confirmar o projeto Supabase legado e obter inventário somente leitura de tabelas, colunas, índices, RLS, buckets e funções.
2. Fazer backup/exportação verificável e registrar contagens básicas.
3. Validar o mapeamento `companies` / `client_companies` / `user_profiles` com dados reais anonimizados.
4. Refinar o esquema e gerar migrations aditivas revisáveis.
5. Implementar primeiro a fundação SaaS e os cadastros; depois vendas/PDV, estoque e financeiro.
6. Testar em preview Vercel antes de qualquer publicação em produção.

## 8. Fora do escopo desta entrega
Nenhuma migration foi aplicada, nenhuma tabela foi criada/alterada, nenhum dado foi movido, nenhuma função foi desativada e nenhuma publicação de produção foi realizada.
