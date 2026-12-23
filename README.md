# Compra Protegida 14bis

Sistema web em português para organizar compras, acompanhar garantias, registrar reclamações e ocorrências, monitorar alertas e gerar relatórios.

## Estado atual verificado — 17/12/2026

- Repositório: `nonatinhotj-boop/compra-protegida-14bis`
- Branch principal: `main`
- Publicação: Vercel, projeto `compra-protegida-14bis`
- Última implantação consultada: produção `READY`, originada do GitHub (`main`)
- Arquivo principal em produção: `index.html`
- Cópia de referência: `Compra_Protegida_14bis_Atualizacao_16-12-2026.html`
- Banco Supabase: projeto existente e ativo; não criar outro projeto.

## Como o sistema está organizado hoje

A aplicação ainda é uma página HTML única, com CSS e JavaScript no próprio arquivo. O cliente Supabase é carregado pelo CDN oficial `@supabase/supabase-js@2`. Não há etapa de compilação nem dependências npm para instalar neste momento.

O menu atual inclui:
- Painel inicial
- Usuários
- Compras
- Radar de alertas
- Ocorrências
- Cadastro / perfil
- Planos
- Relatórios
- Backup

O código já contém autenticação por e-mail/senha, recuperação de senha, sincronização de dados, armazenamento de comprovantes, cadastro de perfil/empresa, consulta de planos e rotinas de backup.

## Banco de dados

O projeto Supabase já possui tabelas para:
`purchases`, `complaint_cases`, `watch_terms`, `intelligence_signals`, `occurrences`, `account_backups`, `sync_tombstones`, `user_profiles`, `companies`, `subscription_plans`, `user_subscriptions`, `system_users` e `client_companies`.

As tabelas consultadas estão com RLS habilitado. Antes de ampliar o uso em produção, revisar os alertas de segurança do Supabase: políticas/acesso anônimo e proteção contra senhas vazadas ainda desabilitada. Não colocar chave `service_role`, senha SMTP ou qualquer segredo no HTML, no GitHub ou no navegador. A chave publicável usada no cliente é própria para uso público, com RLS corretamente configurado.

## Como começar a programar

### Opção A — edição pelo GitHub (sem instalar ferramentas)

1. Abra o repositório: https://github.com/nonatinhotj-boop/compra-protegida-14bis
2. Abra `index.html`.
3. Use o botão de edição para alterar o código.
4. Salve com uma mensagem clara de commit.
5. A Vercel publica automaticamente as alterações da branch `main`.

### Opção B — trabalhar no computador Windows

1. Instale o Git e o Visual Studio Code, se ainda não estiverem instalados.
2. Clone o repositório:
   `git clone https://github.com/nonatinhotj-boop/compra-protegida-14bis.git`
3. Abra a pasta no Visual Studio Code.
4. Inicie um servidor local simples no PowerShell, dentro da pasta:
   `py -m http.server 3000`
5. Abra http://localhost:3000 no navegador.
6. Edite `index.html`, teste localmente e envie as alterações para a branch `main`.

Não é necessário executar `npm install` para a versão atual.

## Regras para não perder o que já funciona

- Não substituir o `index.html` inteiro por um protótipo novo.
- Não apagar nem recriar o projeto Supabase ou as tabelas existentes.
- Antes de alterar autenticação, sincronização, RLS ou armazenamento, revisar o fluxo atual e testar com duas contas diferentes.
- Fazer mudanças pequenas, salvar commits identificáveis e verificar a implantação Vercel depois de cada publicação.
- Manter o Dashboard modelo B aprovado.
- Preservar relatórios A4: retrato, margens de 1,5 cm, fonte Arial, cabeçalho com identificação do sistema e rodapé com data/página; tabelas largas em paisagem.

## Próximo trabalho recomendado

Consultar `PLANO_DE_DESENVOLVIMENTO.md` para a ordem de execução e os pontos que ainda precisam ser validados.

## 14BIS ERP — ambiente inicial de homologação

A primeira interface separada do ERP foi adicionada em `erp/index.html` na branch `migration/14bis-erp`.

- Acesso no preview da branch: `/erp/` (após a Vercel gerar o deployment de Preview).
- Módulos visuais: Dashboard, Clientes, Produtos, Serviços, Vendas, PDV, Estoque, Compras, Financeiro, Relatórios e Configurações.
- Este ambiente é somente uma estrutura de homologação. Não grava dados, não está conectado ao Supabase e não deve receber dados reais.
- A aplicação legada permanece em `index.html`, sem substituição nesta fase.
- A próxima etapa técnica é auditar o projeto Supabase correto e implementar autenticação/isolamento multiempresa e persistência segura antes de habilitar operações.

Não promover esta branch para produção antes da auditoria do banco, testes e aprovação explícita.
