# Requisitos dos cadastros — 14BIS ERP

**Status:** especificação funcional inicial. Campos finais dependem das regras fiscais e do banco auditado.

## 1. Clientes

### Identificação
- Tipo de pessoa: física ou jurídica.
- Nome completo / razão social.
- Nome fantasia (quando aplicável).
- CPF ou CNPJ.
- Inscrição estadual e inscrição municipal, quando aplicáveis.
- Indicador de contribuinte, quando aplicável.

### Contato
- Telefone principal com DDD.
- WhatsApp (opcional).
- E-mail.
- Contato adicional (opcional).

### Endereço
- CEP, logradouro, número, complemento, bairro, cidade, UF e país.
- Permitir mais de um endereço com finalidade (principal, cobrança, entrega).

### Comercial e controle
- Código interno.
- Situação ativo/inativo.
- Limite de crédito (opcional, sujeito a permissão).
- Condição e forma de pagamento padrão (opcional).
- Observações.
- Data de criação/alteração e usuário responsável.

## 2. Produtos

### Identificação
- Código interno/SKU.
- Nome/descrição comercial.
- Descrição completa.
- Descrição para documentos fiscais.
- GTIN/EAN e unidade de medida.
- Tipo: revenda, matéria-prima, fabricado, kit ou variação.
- Natureza: mercadoria, serviço ou insumo, respeitando cadastro próprio para serviço.

### Classificação
- Grupo, subgrupo/categoria, marca, família e linha (quando utilizados).
- Código e referência do fornecedor.
- Situação ativo/inativo.
- Fotos e anexos.

### Unidades e logística
- Unidade principal e conversões autorizadas.
- Peso líquido/bruto e dimensões, quando aplicáveis.
- Controle por lote, série e validade, quando necessário.
- Estoque mínimo/máximo e localização padrão.

### Comercial
- Custo de aquisição e custo médio calculado por movimentações.
- Preço de venda e listas de preço.
- Margem calculada, sem substituir o preço informado.
- Fornecedor padrão.

### Fiscal
- NCM, CEST, origem, CFOP por operação e CST/CSOSN conforme regime.
- Parâmetros tributários e classificação fiscal.
- Campos especiais exigidos por segmentos/reguladores, somente quando aplicáveis.
- Dados fiscais devem ser validados por regra vigente e contador; não preencher tributos por suposição.

## 3. Serviços

- Código interno.
- Nome e descrição completa.
- Descrição para documento fiscal.
- Grupo/categoria.
- Unidade de cobrança (hora, unidade, mensalidade etc.).
- Preço de venda.
- Custo estimado (opcional).
- Código de serviço municipal e classificação fiscal aplicável.
- Município de incidência e parâmetros de ISS quando necessários.
- Situação ativo/inativo.
- Observações e anexos.

## 4. Validações comuns

- Remover espaços excedentes e normalizar entradas sem alterar conteúdo legítimo.
- Validar CPF/CNPJ quando preenchidos e respeitar regras de cadastro estrangeiro quando habilitadas.
- Validar e-mail e telefone com DDD sem exigir WhatsApp.
- CEP deve permitir consulta assistida, mas falha do serviço externo não pode impedir digitação manual.
- GTIN deve validar os padrões suportados e o dígito verificador; consulta externa é auxílio, não critério único de aceitação.
- Não permitir código interno duplicado dentro da empresa.
- Não permitir exclusão física de cadastro já referenciado por operação; usar inativação.
- Registrar autoria e data das alterações.
- Mostrar mensagens em português claro e indicar o campo que precisa de correção.

## 5. Segurança e isolamento

Todos os cadastros devem pertencer a uma empresa (tenant) e, quando aplicável, a uma filial. O servidor e as políticas do banco devem impedir leitura ou alteração cruzada entre empresas. A interface não é uma barreira de segurança.

## 6. Itens que exigem decisão antes da implementação

- Campos obrigatórios por segmento.
- Regras de múltiplos endereços e contatos.
- Política de código/SKU automático.
- Catálogo de unidades e conversões.
- Integrações de consulta de CEP, GTIN e dados fiscais.
- Regras tributárias por regime, UF, município e operação.