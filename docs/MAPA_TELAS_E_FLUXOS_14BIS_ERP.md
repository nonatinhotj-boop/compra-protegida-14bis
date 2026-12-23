# Mapa de telas e fluxos — 14BIS ERP

**Status:** especificação inicial para orientar a transformação da aplicação existente.  
**Branch:** `migration/14bis-erp`

Este documento define a organização funcional desejada. Não afirma que as telas já foram implementadas.

## 1. Estrutura principal de navegação

1. **Painel**
   - Resumo de vendas do dia, faturamento, contas a receber, contas a pagar, saldo de caixa e alertas.
   - Filtros por empresa/filial e período.
2. **Cadastros**
   - Clientes.
   - Fornecedores.
   - Produtos e serviços.
   - Categorias, marcas e unidades.
   - Empresas e filiais.
3. **Vendas**
   - Orçamentos.
   - Pedidos.
   - Vendas e devoluções.
   - Histórico e impressão de documentos não fiscais.
4. **PDV**
   - Abrir e fechar caixa.
   - Registrar venda rápida.
   - Localizar cliente e produto por nome/código/barras.
   - Descontos conforme permissão.
   - Recebimentos em dinheiro, cartão, Pix e outras formas configuradas.
   - Sangria, suprimento e conferência.
5. **Estoque**
   - Posição por produto e depósito.
   - Entradas, saídas e transferências.
   - Ajustes com justificativa.
   - Inventário e histórico de movimentações.
6. **Compras**
   - Solicitações e pedidos de compra.
   - Recebimento de mercadorias.
   - Entrada por documento/XML em etapa própria, após validação fiscal.
   - Contas geradas a partir das compras.
7. **Financeiro**
   - Contas a pagar e a receber.
   - Baixas parciais e totais.
   - Fluxo de caixa.
   - Categorias financeiras e centros de custo.
   - Conciliação bancária.
8. **Relatórios**
   - Vendas, produtos, clientes, estoque, compras, caixa e financeiro.
   - Exportação controlada e filtros por período/filial.
9. **Configurações**
   - Empresa e filiais.
   - Usuários, perfis e permissões.
   - Formas de pagamento.
   - Parâmetros operacionais.
   - Integrações e auditoria.

## 2. Fluxos operacionais prioritários

### 2.1 Cadastro de produto
Lista de produtos → Novo produto → Identificação → Unidade e classificação → Preços → Estoque inicial (opcional e auditado) → Dados fiscais (quando aplicável) → Salvar → Conferir registro.

### 2.2 Venda no PDV
Selecionar filial → Abrir caixa → Identificar cliente (opcional conforme regra) → Adicionar itens → Conferir quantidades e preços → Aplicar desconto autorizado → Selecionar pagamentos → Confirmar → Registrar movimentos de estoque e financeiro de forma consistente → Emitir comprovante permitido → Exibir venda no histórico.

### 2.3 Compra e recebimento
Criar pedido → Selecionar fornecedor → Adicionar itens → Aprovar → Receber total ou parcialmente → Registrar entrada no estoque → Gerar obrigações financeiras conforme condição → Consultar histórico.

### 2.4 Contas a pagar/receber
Criar título manualmente ou por operação → Definir vencimento e categoria → Consultar carteira → Baixar total/parcial → Registrar meio e conta financeira → Atualizar saldo e histórico com rastreabilidade.

### 2.5 Fechamento de caixa
Bloquear novas operações no caixa em fechamento → Calcular valores por forma de pagamento → Informar valores contados → Apurar diferenças → Registrar justificativa → Fechar sessão → Disponibilizar relatório.

## 3. Regras de experiência e acessibilidade

- Interface integralmente em português do Brasil.
- Layout responsivo para computador, tablet e celular.
- Formulários com rótulos claros, exemplos e mensagens de erro objetivas.
- Máscaras e validações para CPF/CNPJ, CEP, telefone, e-mail e datas.
- Não depender apenas de cor para indicar erro ou situação.
- Confirmar operações financeiras e ações irreversíveis.
- Mostrar carregamento, sucesso, erro e ausência de resultados.
- Preservar filtros e contexto ao navegar quando possível.
- Não exibir dados de outra empresa/tenant.

## 4. Perfis iniciais sugeridos

- **Administrador:** configura empresa, usuários, permissões e parâmetros.
- **Gerente:** acompanha operação, aprova ações autorizadas e consulta relatórios.
- **Vendedor/Operador de PDV:** realiza vendas e operações de caixa permitidas.
- **Financeiro:** administra títulos, baixas e conciliação.
- **Estoque/Compras:** movimenta estoque e administra compras.
- **Consulta:** acesso somente de leitura conforme escopo concedido.

As permissões definitivas devem ser aplicadas no servidor e no banco, não apenas ocultando botões na interface.

## 5. Itens que dependem de confirmação técnica

- Estrutura real do banco Supabase legado.
- Regras atuais de autenticação e recuperação de senha.
- Regras de acesso por empresa e filial.
- Integrações de pagamento, fiscal e bancária disponíveis.
- Regras tributárias aplicáveis a cada operação.
- Quais dados legados podem ser migrados e como serão relacionados.

## 6. Critério de conclusão desta especificação

Cada tela só será considerada implementada depois de existir na aplicação, estar conectada ao banco correto, respeitar permissões, passar por testes e ter sido validada em ambiente de homologação.