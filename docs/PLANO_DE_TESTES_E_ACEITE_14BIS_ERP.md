# Plano de testes e critérios de aceite — 14BIS ERP

**Status:** checklist a executar durante a implementação. Nenhum teste abaixo é declarado como executado.

## 1. Acesso e segurança
- [ ] Login válido e inválido.
- [ ] Recuperação de senha.
- [ ] Usuário sem permissão não acessa tela nem endpoint protegido.
- [ ] Usuário de uma empresa não consulta dados de outra.
- [ ] Usuário restrito a filial não acessa outra filial.
- [ ] Sessão expirada é tratada sem perda silenciosa de dados.
- [ ] Segredos e chaves privilegiadas não aparecem no navegador.

## 2. Cadastros
- [ ] Criar, consultar e editar cliente pessoa física.
- [ ] Criar, consultar e editar cliente pessoa jurídica.
- [ ] Validar CPF/CNPJ, e-mail, telefone e CEP.
- [ ] Criar produto com SKU, unidade, preço e classificação.
- [ ] Validar GTIN/EAN e impedir duplicidade indevida.
- [ ] Criar serviço com dados de cobrança e fiscais aplicáveis.
- [ ] Inativar cadastro utilizado sem apagar histórico.
- [ ] Confirmar persistência após atualizar a página e entrar novamente.

## 3. Vendas e PDV
- [ ] Abrir caixa com usuário e filial autorizados.
- [ ] Incluir produto por código, busca e leitor de barras.
- [ ] Alterar quantidade e aplicar desconto conforme permissão.
- [ ] Impedir finalização com itens ou pagamentos inconsistentes.
- [ ] Registrar pagamentos em uma ou mais formas.
- [ ] Confirmar que venda, itens, pagamentos, caixa e estoque permanecem consistentes.
- [ ] Impedir duplicação da venda em reenvio ou instabilidade de rede.
- [ ] Fechar caixa e conferir diferença por forma de pagamento.

## 4. Estoque e compras
- [ ] Entrada de mercadoria atualiza saldo e histórico.
- [ ] Saída de mercadoria atualiza saldo e histórico.
- [ ] Transferência entre locais mantém rastreabilidade.
- [ ] Ajuste exige permissão e justificativa.
- [ ] Recebimento parcial de pedido funciona.
- [ ] Cancelamento/estorno gera movimentos compensatórios, sem apagar histórico.

## 5. Financeiro
- [ ] Criar contas a pagar e receber.
- [ ] Baixar título integral e parcialmente.
- [ ] Registrar juros, multa e desconto com trilha de auditoria.
- [ ] Conciliar extrato sem duplicar transações.
- [ ] Conferir saldo inicial, entradas, saídas e saldo final.
- [ ] Relatórios respeitam período, empresa e filial.

## 6. Interface
- [ ] Textos, rótulos, erros e confirmações em português do Brasil.
- [ ] Navegação por teclado e foco visível.
- [ ] Uso em desktop, tablet e celular.
- [ ] Estados de carregamento, vazio, sucesso e erro.
- [ ] Confirmação em ações críticas.
- [ ] Formulários preservam dados digitados quando ocorre erro recuperável.

## 7. Dados legados e reversão
- [ ] Backup da origem criado e verificado.
- [ ] Restauração testada em ambiente separado.
- [ ] Mapeamento de origem/destino aprovado.
- [ ] Ensaio de migração sem alterar a origem.
- [ ] Contagens e amostras comparadas.
- [ ] Plano de reversão documentado e testado.

## 8. Critérios para liberar produção
- [ ] Auditoria do Supabase correto concluída.
- [ ] Revisão de segurança e RLS concluída.
- [ ] Testes críticos aprovados.
- [ ] Homologação pelo responsável concluída.
- [ ] Backup e reversão confirmados.
- [ ] Aprovação explícita para publicação recebida.

**Regra:** enquanto os itens críticos não forem aprovados, manter as alterações na branch de migração e não publicar em produção.