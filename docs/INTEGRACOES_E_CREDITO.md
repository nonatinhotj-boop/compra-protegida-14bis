# Integrações e créditos — 14BIS

Atualizado em 24/12/2026.

## Banco e autenticação
O 14BIS usa exclusivamente Neon PostgreSQL para dados e contas. A API privada está hospedada na Vercel. Não há cliente Supabase no navegador nem dependência operacional de projeto Supabase.

## Radar
- A verificação manual usa `POST /api/radar-monitor`, autenticada pela sessão HttpOnly do usuário.
- A rotina consulta Google Notícias RSS com filtros para termos de risco e domínios públicos.
- Os resultados são alertas preliminares, não confirmação oficial de recall. O usuário deve conferir a fonte original.
- O agendamento migrado para Vercel Cron está configurado diariamente às 09:00 (horário de Brasília). A frequência diária é o limite adotado nesta implantação; o intervalo pessoal é respeitado como melhor esforço entre execuções.
- O segredo do cron fica em variável sensível da Vercel e não é enviado ao navegador.

## Créditos, Serasa e SPC Brasil
A estrutura visual de carteira/extrato permanece no sistema, mas operações financeiras de crédito ainda não foram reimplementadas como transações atômicas no Neon. Não conceder nem debitar créditos até concluir essa etapa.
Serasa e SPC Brasil permanecem provedores separados no planejamento. Consulta real depende de contrato comercial, credenciais de API, documentação técnica, homologação e autorização de uso. Nenhuma consulta externa é simulada.

## Planos e pagamentos
A tela de planos permanece demonstrativa enquanto não houver cadastro de planos no banco e escolha do gateway. Cobrança, renovação, cancelamento e confirmação automática dependem de credenciais, webhooks e homologação.

## Pendências de operação
1. Configurar provedor de e-mail para recuperação de senha.
2. Implementar e testar operações atômicas de crédito no Neon.
3. Homologar Serasa e SPC Brasil separadamente.
4. Escolher gateway de pagamento e configurar credenciais e webhooks.
5. Testar isolamento de duas contas, anexos, backups e restauração antes da publicação de produção.
