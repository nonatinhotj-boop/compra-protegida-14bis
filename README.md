# 14BIS

Aplicação web do 14BIS hospedada na Vercel, com PostgreSQL gerenciado no Neon.

## Arquitetura definida

- **Banco de dados:** Neon PostgreSQL. A variável `DATABASE_URL` é usada exclusivamente no backend.
- **Hospedagem e API:** Vercel Functions em `/api`.
- **Interface:** `index.html` e `neon-client.js`.
- **Autenticação:** serviço próprio do 14BIS, com senhas derivadas por scrypt e sessão em cookie HttpOnly.
- **Dados:** registros isolados por usuário no PostgreSQL.
- **Arquivos:** anexos armazenados no banco, com acesso restrito à sessão autenticada.

O projeto não usa Supabase. Não configurar nem conectar este repositório a um projeto Supabase.

## Variáveis de ambiente

Obrigatória na Vercel:
- `DATABASE_URL`: connection string do Neon, marcada como sensível/Secreto e configurada para Production. Para testar Preview, configurar também o ambiente Preview com a mesma connection string do Neon, sem expor o valor no código.

Nunca colocar a connection string no HTML, JavaScript do navegador, GitHub ou mensagens.

## Banco de dados

A estrutura é criada pela API na primeira requisição, usando `CREATE TABLE IF NOT EXISTS`. O SQL de referência está em `database/neon-schema.sql`.

Tabelas internas:
- `app_users`: contas e hashes de senha.
- `app_sessions`: sessões com token armazenado em hash.
- `app_records`: registros funcionais separados por usuário e módulo.
- `app_files`: anexos privados.

Os módulos funcionais existentes usam nomes lógicos como compras, ocorrências, radar, clientes, perfil e backups. A API valida a lista de tabelas e força o identificador do proprietário a partir da sessão do servidor.

## Desenvolvimento e publicação

1. Trabalhar primeiro em branch separada.
2. Validar API, login, criação de conta, isolamento entre duas contas, cadastros, sincronização, backup e anexos.
3. Só integrar à `main` depois dos testes.
4. A Vercel publica automaticamente a `main` em produção.

## Limitações ainda a validar

- A recuperação de senha por e-mail precisa de um provedor de envio configurado. Até lá, o endpoint informa claramente que o fluxo não está habilitado.
- Planos comerciais, carteira/créditos e integrações externas precisam de configuração e validação próprias.
- A migração de dados antigos que estejam apenas no Supabase não é automática; os dados locais do navegador também precisam ser avaliados antes de qualquer migração.
- O sistema não deve ser considerado pronto para produção até concluir os testes funcionais e de segurança descritos acima.

## Separação de projetos

Este repositório é exclusivo do 14BIS. Não compartilhar banco, variáveis, autenticação ou recursos com o NATUS ERP.
