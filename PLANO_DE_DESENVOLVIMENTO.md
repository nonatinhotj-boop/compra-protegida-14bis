# Plano de desenvolvimento — 14BIS (arquitetura Neon)

## Prioridade 1 — validar a migração Neon
- [ ] Testar cadastro, login, encerramento de sessão e persistência do cookie HttpOnly.
- [ ] Configurar e testar recuperação de senha por e-mail com um provedor transacional.
- [ ] Testar isolamento de dados com duas contas independentes.
- [ ] Validar cadastros de perfil, empresa e clientes PF/PJ.
- [ ] Validar sincronização de compras, ocorrências, radar e tombstones.
- [ ] Validar anexos privados e backups/ restauração.
- [ ] Executar testes de segurança, validação de entrada, rate limit e proteção CSRF.

## Prioridade 2 — concluir funcionalidades do produto
- [ ] Revisar consulta de CNPJ com fonte confiável e tratar indisponibilidade.
- [ ] Concluir gestão de usuários e permissões por conta.
- [ ] Conferir planos e assinaturas sem habilitar cobrança antes de definir o provedor.
- [ ] Implementar operações transacionais para créditos e extrato no Neon.
- [ ] Homologar Serasa e SPC Brasil separadamente, com contratos e credenciais oficiais.
- [ ] Validar relatórios com dados reais, filtros, totais, impressão e exportação.
- [ ] Testar backup, restauração e sincronização entre dispositivos.

## Prioridade 3 — arquitetura e operação
- [x] Criar backend serverless da Vercel conectado ao Neon.
- [x] Criar autenticação própria com hash de senha e cookie HttpOnly.
- [x] Criar persistência multiusuário com isolamento no servidor.
- [x] Migrar a interface para consumir a API Neon, sem cliente Supabase.
- [x] Migrar verificação manual do Radar para a API Neon.
- [x] Criar agendamento diário do Radar na Vercel.
- [ ] Separar gradualmente o JavaScript/CSS do HTML principal.
- [ ] Criar rotina de monitoramento, retenção e restauração de backups.
- [ ] Planejar migração dos dados antigos que ainda estejam em serviços anteriores, se forem necessários.

## Critérios de conclusão
- Login, cadastro e sessão funcionam em produção.
- Dados de uma conta nunca aparecem em outra.
- Alterações sincronizam entre dispositivos.
- Comprovantes e backups podem ser recuperados pela conta proprietária.
- Relatórios apresentam dados reais e impressão A4 correta.
- Integrações externas e cobrança só são ativadas após homologação.
- Implantação de produção validada após os testes funcionais e de segurança.
