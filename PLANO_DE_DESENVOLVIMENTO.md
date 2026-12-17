# Plano de desenvolvimento — Compra Protegida 14bis

## Prioridade 1 — estabilização e segurança

- [ ] Revisar o fluxo de login, cadastro, sessão anônima e recuperação de senha.
- [ ] Revisar políticas RLS e alertas de acesso anônimo no Supabase.
- [ ] Habilitar proteção contra senhas vazadas no Supabase Auth.
- [ ] Validar recuperação de senha no domínio oficial de produção, não apenas em localhost.
- [ ] Testar isolamento, sincronização e exclusão de dados com duas contas distintas.
- [ ] Validar upload e abertura de comprovantes por conta.

## Prioridade 2 — concluir funcionalidades do produto

- [ ] Concluir cadastro de pessoa física/jurídica e perfil da conta.
- [ ] Validar consulta de CNPJ com fonte oficial/confiável e tratar indisponibilidade.
- [ ] Concluir gestão de usuários e permissões por conta.
- [ ] Conferir planos e assinaturas sem habilitar cobrança antes de definir o provedor.
- [ ] Validar relatórios com dados reais, filtros, totais, impressão e exportação.
- [ ] Ajustar impressão para A4 retrato, margens de 1,5 cm, Arial e rodapé; tabelas largas em paisagem.
- [ ] Testar backup, restauração e sincronização entre dispositivos.

## Prioridade 3 — preparar uma base de código sustentável

A aplicação atual está concentrada em `index.html`. A migração para arquivos separados deve ser gradual, preservando o comportamento e mantendo a publicação funcional:

1. Criar cópia de segurança e testes de referência.
2. Separar CSS em `assets/css/app.css`.
3. Separar JavaScript em módulos: `assets/js/supabase.js`, `auth.js`, `sync.js`, `purchases.js`, `reports.js`, `profile.js` e `app.js`.
4. Manter `index.html` como ponto de entrada.
5. Validar cada etapa localmente e na Vercel antes de continuar.

## Critérios de conclusão

- Login, cadastro e recuperação de senha funcionam em produção.
- Dados de uma conta nunca aparecem em outra.
- Alterações sincronizam entre dispositivos.
- Comprovantes e backups podem ser recuperados pela conta proprietária.
- Relatórios apresentam dados reais e impressão A4 correta.
- Alertas críticos de segurança foram resolvidos ou documentados com justificativa.
- A implantação de produção está READY após cada entrega.
