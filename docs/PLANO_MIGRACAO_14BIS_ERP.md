# 14BIS ERP — plano de migração da aplicação existente

## Objetivo
Transformar a aplicação existente Compra Protegida 14bis em **14BIS ERP**, mantendo o mesmo repositório, o mesmo projeto Vercel e o banco Supabase original. Esta migração não cria um segundo produto nem altera o NATUS ERP.

## Segurança e limites desta etapa
- Trabalho de código realizado na branch `migration/14bis-erp`; não editar a branch `main` diretamente.
- Não apagar tabelas, registros, usuários, arquivos, funções ou configurações do Supabase durante a conversão.
- Não reutilizar o projeto Supabase do NATUS ERP.
- Não publicar em produção nem mesclar a branch sem revisão e autorização.
- Segredos permanecem em variáveis protegidas do provedor; nunca gravar service-role keys no navegador ou no Git.

## Diagnóstico inicial confirmado
- A aplicação atual é uma página HTML única (`index.html`) com CSS e JavaScript embutidos.
- O cliente Supabase é carregado pelo CDN oficial `@supabase/supabase-js@2`.
- Há autenticação, perfil de usuário/empresa, sincronização, backup e armazenamento de comprovantes.
- A interface atual contém Dashboard, Cadastro de Clientes, Minhas compras, Radar de proteção, Registro de ocorrências, Relatórios, Consultas de Crédito, Meu cadastro, Planos e assinaturas, Usuários do sistema e Backup.
- A documentação existente identifica tabelas de compras, ocorrências, radar, backups, perfis, empresas, planos, assinaturas e usuários. Há também funções de radar e operações de créditos.
- A migração SQL existente registra o projeto Supabase antigo como `ttbequbnixfcfrbofxmy`; a identidade e o acesso a esse projeto precisam ser confirmados antes de qualquer alteração no banco.

## Estrutura funcional pretendida
1. Dashboard gerencial: vendas, faturamento, despesas, lucro, contas vencidas e indicadores.
2. Cadastros: clientes, fornecedores, produtos, serviços, categorias e unidades.
3. Vendas: orçamentos, pedidos, vendas e documentos fiscais (integrações fiscais em etapa própria).
4. PDV: frente de caixa, abertura/fechamento, recebimentos, sangria e suprimento.
5. Estoque: saldos, entradas, saídas, inventário, ajustes e movimentações.
6. Compras: fornecedores, cotações e pedidos de compra.
7. Financeiro: contas a pagar/receber, fluxo de caixa, centros de custo e plano de contas.
8. Caixa e bancos: contas, lançamentos e conciliação.
9. Relatórios: vendas, financeiro, estoque, clientes e desempenho.
10. Configurações: empresas/filiais, usuários, perfis, permissões e parâmetros.

## Estratégia de migração
### Fase 1 — inventário e preservação
- Mapear todos os componentes da interface, funções JavaScript, tabelas, políticas RLS, buckets, Edge Functions, Cron jobs e variáveis de ambiente.
- Identificar quais cadastros e estruturas existentes podem ser reaproveitados.
- Registrar backup verificável antes de qualquer mudança de esquema ou dados.
- Definir mapeamento entre dados antigos e o novo modelo ERP, sem excluir a origem.

### Fase 2 — fundação ERP
- Organizar a aplicação em módulos mantendo `index.html` como entrada compatível com a publicação atual.
- Implementar navegação e identidade visual 14BIS ERP em português.
- Preparar modelo multiempresa: empresa/tenant, filiais, usuários, associação e permissões.
- Criar migrations aditivas, com chaves, índices e políticas RLS revisadas; nenhuma tabela antiga será removida nesta fase.

### Fase 3 — operação comercial
- Implementar cadastros de clientes, fornecedores, produtos e serviços.
- Implementar vendas e PDV com controle transacional de caixa.
- Implementar estoque e compras com trilha de movimentações.

### Fase 4 — financeiro e relatórios
- Implementar contas a pagar/receber, caixa/bancos, fluxo de caixa e relatórios.
- Validar cálculos, permissões, auditoria e isolamento entre empresas.

### Fase 5 — validação e publicação
- Testar com empresas e usuários separados, incluindo tentativa de acesso cruzado.
- Validar desktop e celular, formulários em português, erros e estados vazios.
- Fazer revisão do diff, testes e implantação de preview da Vercel.
- Só publicar em produção após aprovação explícita.

## Critérios mínimos para qualquer alteração no banco
- Migration aditiva, versionada e revisada.
- RLS habilitado nas tabelas expostas e políticas por empresa/tenant.
- Nenhum segredo no cliente.
- Nenhuma alteração destrutiva ou migração de dados sem backup e plano de reversão.
- Testes de isolamento entre empresas e usuários.
