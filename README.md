# 14BIS

Aplicação web do 14BIS hospedada no Render, com PostgreSQL gerenciado no Neon.

## Arquitetura definida

- **Banco de dados:** Neon PostgreSQL. A variável `DATABASE_URL` é usada exclusivamente no backend.
- **Hospedagem e API:** serviço Node.js no Render (`server.js`), com rotas `/api/auth` e `/api/erp`.
- **Interface:** `index.html` e `neon-client.js`.
- **Autenticação:** serviço próprio do 14BIS, com senhas derivadas por scrypt e sessão em cookie HttpOnly.
- **Dados ERP:** tabelas relacionais por empresa (`company_id`), com associação de usuários por empresa e permissões por perfil.
- **Sessões:** tokens aleatórios armazenados somente em hash no PostgreSQL; cookie HttpOnly.
- **Verificações:** `/healthz` verifica o processo; `/readyz` executa a migração e confirma conexão e prontidão do Neon.

O projeto não usa Supabase. Não configurar nem conectar este repositório a um projeto Supabase.

## Variáveis de ambiente

Obrigatória no serviço Web do Render:
- `DATABASE_URL`: connection string do Neon, marcada como sensível/Secreto e configurada para Production. Configure a variável no ambiente do serviço 14BIS-ERP, sem expor o valor no código.

Nunca colocar a connection string no HTML, JavaScript do navegador, GitHub ou mensagens.

## Banco de dados

A estrutura é criada pela API na primeira requisição, usando `CREATE TABLE IF NOT EXISTS`. O SQL de referência está em `database/neon-schema.sql`.

Tabelas principais:
- `app_users`, `app_sessions` e `app_password_resets`: contas, sessões e recuperação de senha.
- `app_companies`, `app_branches`, `app_company_memberships`, `app_roles` e `app_role_permissions`: empresas, filiais, vínculos e permissões.
- `erp_customers`, `erp_suppliers`, `erp_products`, `erp_stock_*`, `erp_sales`, `erp_cash_*` e `erp_financial_*`: dados relacionais dos módulos ERP.

A API valida os recursos permitidos, deriva o usuário da sessão do servidor e filtra os registros por empresa. Movimentações de estoque e caixa são históricas e não podem ser editadas; correções devem ser registradas como novos movimentos.

## Desenvolvimento e publicação

1. Trabalhar primeiro em branch separada.
2. Validar `/readyz`, API, login, criação de conta, isolamento entre duas empresas/contas e operações CRUD dos módulos.
3. Só integrar à `main` depois dos testes.
4. O Render implanta automaticamente a branch configurada quando recebe novos commits.

## Limitações ainda a validar

- A recuperação de senha por e-mail precisa de `RESEND_API_KEY`, `EMAIL_FROM` e `APP_URL` no Render. Sem essas variáveis, o endpoint informa que o envio não está habilitado.
- A tela de usuários/permissões está em modo de consulta para administradores; convite de membros e edição de perfis ainda não estão implementados.
- O PDV ainda não conclui o ciclo transacional de venda, baixa de estoque e recebimento de caixa em uma única operação; esses fluxos exigem implementação antes de uso operacional.
- NCM/CEST, tributação, NF-e/NFC-e, XML, fotos, grade, kits e ficha técnica ainda não estão completos nesta interface.
- Dados antigos que não estejam no Neon não são migrados automaticamente; qualquer migração deve ser avaliada antes de alterar dados existentes.
- O sistema não deve ser considerado pronto para produção até concluir os testes funcionais e de segurança descritos acima.

## Separação de projetos

Este repositório é exclusivo do 14BIS. Não compartilhar banco, variáveis, autenticação ou recursos com o NATUS ERP.
