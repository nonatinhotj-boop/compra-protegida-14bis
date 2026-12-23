# Inventário do legado — migração para 14BIS ERP

Data da auditoria: 23/12/2026  
Repositório: `nonatinhotj-boop/compra-protegida-14bis`  
Branch de trabalho: `migration/14bis-erp`

## 1. Objetivo e limites

Este documento registra o que foi localizado no código e na documentação versionada para orientar a transformação do Compra Protegida 14bis em 14BIS ERP.

**Escopo desta etapa:** leitura do repositório na branch principal e registro técnico na branch de migração. Nenhuma alteração foi feita na aplicação, no banco Supabase, nas Edge Functions ou na implantação de produção.

Não apagar nem sobrescrever dados ou estruturas legadas antes de identificar dependências e preparar uma estratégia de migração reversível.

## 2. Estrutura atual da aplicação

- A aplicação principal está em `index.html`, com HTML, CSS e JavaScript no mesmo arquivo.
- A biblioteca cliente do Supabase é carregada pelo CDN oficial `@supabase/supabase-js@2`.
- O README informa que a versão atual não exige etapa de compilação nem instalação de dependências npm.
- Existe uma cópia de referência chamada `Compra_Protegida_14bis_Atualizacao_16-12-2026.html`.
- O sistema já contém autenticação, recuperação de senha, sincronização de dados, perfil/empresa, uploads, relatórios e backup.
- A interface inclui navegação lateral e estilos responsivos para telas menores.

## 3. Funcionalidades legadas identificadas

| Área atual | Elementos encontrados | Tratamento proposto |
|---|---|---|
| Acesso | Autenticação por e-mail/senha e recuperação de senha | Preservar e adaptar ao modelo multiempresa |
| Usuários e perfis | Perfis, usuários do sistema e vínculos com empresas | Reaproveitar após revisar papéis, permissões e RLS |
| Compras | Registro de compras e dados de produtos adquiridos | Avaliar exportação/migração para histórico ou documentos de origem |
| Radar | Termos monitorados, alertas e execuções | Desacoplar do núcleo ERP; manter apenas se fizer sentido no produto |
| Ocorrências | Registro e acompanhamento de casos | Preservar histórico; não converter automaticamente em vendas/financeiro |
| Relatórios | Relatórios com saída para impressão | Reaproveitar padrões de impressão quando adequados |
| Backup | Exportação/restauração e registros de backup | Preservar, revisar segurança e adaptar à nova estrutura |
| Planos/créditos | Planos, assinaturas e carteira de créditos | Reavaliar no modelo de assinatura SaaS do 14BIS ERP |

## 4. Tabelas e estruturas citadas no legado

### 4.1 Citadas no README

- `purchases`
- `complaint_cases`
- `watch_terms`
- `intelligence_signals`
- `occurrences`
- `account_backups`
- `sync_tombstones`
- `user_profiles`
- `companies`
- `subscription_plans`
- `user_subscriptions`
- `system_users`
- `client_companies`

### 4.2 Encontradas na documentação ou no código das funções

- `radar_preferences`
- `radar_alerts`
- `radar_scan_runs`
- `credit_wallets`
- `credit_ledger`

### 4.3 Funções e armazenamento

- Storage bucket: `purchase-evidence` (documentado no histórico do projeto).
- Edge Function: `radar-monitor`.
- Edge Function: `radar-scheduler`.
- RPC: `consume_protection_credit`.
- RPC: `grant_protection_credit`.
- O agendador também chama `validate_radar_cron_token`; confirmar definição e permissões diretamente no projeto Supabase.

**Importante:** esta é uma lista documental/código, não uma confirmação do estado atual do banco. A existência, colunas, índices, constraints, triggers, políticas RLS, buckets e agendamentos precisam ser conferidos diretamente no projeto Supabase legado.

## 5. Integrações e dependências sensíveis

- O Radar consulta Google News RSS como fonte agregadora; seus resultados são preliminares e devem ser confirmados na fonte original.
- A documentação registra um agendamento Cron chamado `radar-scheduler-every-15-minutes`.
- A documentação descreve uso do Supabase Vault para segredos do agendador.
- Serasa e SPC são descritos como integrações separadas, dependentes de contrato, credenciais e homologação; não tratar como consultas reais já disponíveis.
- A documentação informa que cobrança/renovação/cancelamento automático dependem da escolha e configuração de um gateway de pagamento.
- A migração SQL de créditos usa funções `SECURITY DEFINER`; preservar a restrição de execução e revisar permissões antes de qualquer mudança.

## 6. Mapeamento preliminar para o 14BIS ERP

| Estrutura ERP planejada | Origem legada possível | Decisão |
|---|---|---|
| tenants / empresas | `companies`, `client_companies` | Mapear IDs, vínculos e isolamento antes de reaproveitar |
| membros e perfis | `user_profiles`, `system_users` | Reconciliar usuários, papéis e permissões |
| clientes | Não há equivalência confirmada | Criar estrutura ERP após inventário do banco |
| produtos e serviços | Dados de `purchases` podem conter descrições históricas | Não usar histórico de compras como cadastro mestre |
| vendas e PDV | Sem estrutura legada confirmada | Criar módulo próprio |
| estoque e compras de fornecedor | Sem estrutura legada confirmada | Criar módulo próprio; não confundir com compras do consumidor |
| contas a pagar/receber e caixa | Sem estrutura legada confirmada | Criar módulo financeiro próprio |
| auditoria e backup | `account_backups`, `sync_tombstones` | Avaliar reaproveitamento com controles de segurança |
| assinaturas SaaS | `subscription_plans`, `user_subscriptions` | Reavaliar e migrar com compatibilidade |

## 7. Próxima auditoria obrigatória no Supabase

Antes de desenhar ou aplicar migrations, obter um inventário somente leitura do projeto Supabase legado correto:

1. Confirmar que o projeto de referência é o legado do Compra Protegida, documentado como `ttbequbnixfcfrbofxmy`; não confundir com o projeto NATUS.
2. Listar schemas, tabelas, colunas, tipos, defaults, chaves primárias/estrangeiras, índices e constraints.
3. Listar políticas RLS e confirmar se RLS está habilitado em todas as tabelas expostas.
4. Listar funções RPC, triggers, views e permissões.
5. Listar buckets e políticas de Storage.
6. Conferir extensões e agendamentos Cron relacionados às Edge Functions.
7. Preparar backup/exportação e plano de reversão antes de qualquer alteração.

Não solicitar ao usuário senhas, service-role keys ou outros segredos. A auditoria deve usar uma conexão autorizada e segura.

## 8. Critérios para iniciar a refatoração da aplicação

A refatoração do `index.html` só deve começar depois de:
- inventário real do banco concluído;
- autenticação e isolamento multiempresa compreendidos;
- estratégia de preservação dos dados legados aprovada;
- nova navegação e módulos do 14BIS ERP definidos;
- branch de migração e fluxo de revisão confirmados.

## 9. Estado desta etapa

- [x] Repositório e estrutura principal inspecionados.
- [x] README, documentação de integrações, migration SQL e Edge Functions inspecionados.
- [x] Lista preliminar de tabelas/serviços legados registrada.
- [x] Documento de inventário criado na branch de migração.
- [ ] Estado real do banco Supabase confirmado em modo somente leitura.
- [ ] Backup e estratégia de reversão confirmados.
- [ ] Plano detalhado de migração de dados aprovado.



## 10. Resultado da verificação de acesso Supabase (23/12/2026)

A conexão Supabase disponível nesta sessão retornou apenas o projeto `natus-erp-oficial` (ref `zrrwhebgcctpvyfjbgfy`). Esse é o projeto do NATUS ERP e foi deliberadamente **não utilizado** nesta migração.

O projeto legado documentado como `ttbequbnixfcfrbofxmy` não apareceu na lista de projetos acessíveis. Portanto, não foi executada nenhuma consulta ao banco legado e seu estado real continua pendente de confirmação. Para prosseguir com o inventário somente leitura, será necessário disponibilizar acesso autorizado ao projeto correto na integração Supabase. Não compartilhar chaves ou senhas no chat.
