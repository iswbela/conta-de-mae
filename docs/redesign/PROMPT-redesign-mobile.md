# Tarefa: implementar o redesign mobile do Conta de Mãe

## Contexto
Repositório `conta-de-mae`: React 19 + TypeScript + Vite + Tailwind 4, Firebase (Auth + Firestore), ícones lucide-react.
Hoje quase toda a interface está em `src/App.tsx` (abas Resumo/Estoque/Movimentações + diálogos em `Dialog.tsx` e `SaleDialog.tsx`) e `src/styles.css`. Regras de negócio em `src/domain.ts`; validação, cópias e conflitos em `src/records.ts`; Firestore em `src/cloud.ts`.

Antes de começar, leia `AGENTS.md` e `README.md` e siga as regras: interface em pt-BR, valores em centavos inteiros, nunca duplicar movimentações derivadas, rodar `npm test` e `npm run build` antes de entregar, não publicar nem conectar repositório remoto, mensagens de commit descrevendo só as alterações (sem mencionar IA, modelos ou agentes), manter a demonstração local separada dos dados reais e não enfraquecer as regras do Firestore.

## Fonte do design
Canvas: https://claude.ai/code/artifact/c79f5dc3-009d-4e56-8071-4676a5c29066
Cada tela é um arquivo `project/<Nome>.dc.html` com estilos inline: copie dele os valores exatos (cores, tamanhos, espaçamentos, textos). A Isabela pode ter ajustado telas manualmente no canvas: se esta descrição e o arquivo divergirem, vale o arquivo. Os dados nas telas são fictícios.
Se não conseguir abrir o canvas, peça à Isabela que compartilhe o link ou exporte os arquivos.

| Arquivo | Tela |
|---|---|
| Login.dc.html | Login |
| Main.dc.html | Resumo |
| Estoque.dc.html | Estoque |
| Movimentacoes.dc.html | Movimentações |
| Peca.dc.html | Detalhe da peça |
| Editar.dc.html | Editar peça e Nova peça (mesma tela; em "Nova peça" os campos vêm vazios e a seção Venda não aparece) |
| Venda.dc.html | Painel "Registrar venda" |
| EscolherLoja.dc.html | Painel de escolha de loja com busca |
| Avulso.dc.html | Painel "Despesa ou entrada" |
| Configuracoes.dc.html | Configurações |
| Lojas.dc.html | Cadastros › Lojas (CRUD) |
| NovaLoja.dc.html | Painel "Cadastrar / editar loja" |

Arquivos de marca nesta pasta (`docs/redesign/`):
- `logo-conta-de-mae.png`: logo completo (ícone + nome).
- `icone-conta-de-mae.png`: só o ícone, com cantos arredondados e fundo transparente (usado no login; serve também de base para o ícone do manifesto e o favicon).

Mova ou copie para `public/` ao usar.

## Princípios
- Mobile first (referência: 390 px). Em telas largas, a mesma coluna centralizada (max-width ~560 px). Não há layout de desktop separado.
- Cada tela e cada seção começa com um título e uma frase curta dizendo o que a pessoa está vendo.
- Peças aparecem sempre no mesmo formato de linha: foto (52 px), nome, uma linha de contexto e o valor à direita. As linhas ficam agrupadas num card por seção, nunca um card por peça.
- Linguagem simples: "Entrou", "Saiu", "Sobrou", "Falta receber", "Lucro", "Anunciada por".
- O valor de compra só aparece no Detalhe e na Edição da peça (e entra no cálculo do lucro). As listas mostram o preço anunciado.
- Manter a paleta e as fontes atuais. O cabeçalho "♥ Conta de Mãe" sai das telas internas; a marca aparece só no login.
- Gráficos com divs/SVG simples, sem biblioteca nova.

## Tokens
Cores:
- fundo `#f7f7f2` · superfície `#ffffff` · borda `#e4e7df` · divisória `#eef0ea` · borda de campo `#cbd4c6`
- texto `#273b31` · texto 2 `#4d584d` · apagado `#647064`
- primária `#345c48` · primária suave `#e9efe5` · painel sálvia `#e7ecdf` · ícone sálvia `#58755b` · fundo segmentado `#f0f2e9`
- âmbar (barras/ícones de saída) `#a66e30` · texto âmbar `#8a5a24` · âmbar suave `#f1ead8` · âmbar mais suave `#faf6ec` · borda âmbar `#e8dcc0` · âmbar escuro `#5d4a2c` · âmbar claro `#e1c79c`
- etiqueta neutra `#eef0ea` sobre `#4d584d` · perigo `#8f3a26` (borda `#e3c4bb`) · véu atrás de painéis `#7d8a80`
- foco: manter o outline atual `#a66e30`

Tipografia: corpo system-ui 15 px; auxiliares 13 e 12 px; h1 Georgia 34 px regular; título de painel Georgia 28 px; números grandes em Georgia; título de seção 18 px bold; sobretítulo 12 px bold, maiúsculas, letter-spacing 1 px; valores com `tabular-nums`. Exceção: o nome "Conta de Mãe" no login usa Nunito 800 (Google Fonts), só ali.

Medidas: margem lateral 16 px; 24 px entre seções; cards com raio 18–20 px; campos com 44–52 px de altura e raio 12–14; botão principal com 48–52 px e raio 12–14; chips com raio 999 e 40–44 px; linhas de lista com 56–76 px; toque mínimo de 44 px.

## Componentes base
- Estrutura com barra inferior de 3 abas (Resumo, Estoque, Movimentações) e botão flutuante ("Nova peça"; em Movimentações, "Despesa ou entrada").
- Cabeçalho de subtela com voltar (Detalhe, Editar, Configurações, Lojas), sem a barra de abas.
- SectionHeader (título + descrição), ListCard / ListRow com miniatura, etiqueta de status.
- Painel inferior (bottom sheet) sobre `<dialog>`, mantendo o que o `Dialog.tsx` já garante: foco contido, Escape e retorno ao botão de origem.
- Campo de moeda com prefixo R$, seletor segmentado (estilo "Quando"), chips, combobox de loja, seletor de período (Este mês, Mês passado, 90 dias, Todo o período, Personalizado).
- Navegação: preferir estado + History API, sem dependência nova; se usar um roteador, justificar.

## Telas e regras
**Login**
- Topo verde-escuro (`#345c48`, ~330 px) com dois círculos decorativos `#3c6851`, o ícone do app (96 px, raio 24, sombra), o nome "Conta de Mãe" em Nunito 800 branco e a frase "Seu negócio, tudo em dia." (`#dfe8da`).
- Painel branco com raio 28 no topo, sobreposto 32 px à faixa verde, com título "Entrar na sua conta" (22 px bold).
- Ordem: "Continuar com Google" (botão branco com borda, logo oficial do Google seguindo as regras de marca dele) → separador "ou entre com e-mail" → campos E-mail e Senha com ícone interno (fundo `#f7f7f2`, borda verde ao focar; senha com botão de mostrar) → "Permanecer conectado" (marcado por padrão) e "Esqueci a senha" na mesma linha → botão "Entrar" (52 px, verde, sombra leve) → rodapé "Quer conhecer antes? Ver demonstração".

**Resumo**
- Período.
- Dinheiro: Entrou = `summary.income`; Saiu = `summary.expense`; Sobrou = diferença; aviso "Falta receber R$ X de N vendas", que leva ao Estoque › Falta receber.
- Últimas vendas: as 3 mais recentes por `saleDate`, com "falta receber" ou "recebido"; frase "N vendas no período, com R$ X de lucro" (`summary.profit`).
- Estoque: quantas peças estão à venda, a soma dos preços anunciados e a peça parada há mais tempo, se passar de 60 dias.
- Movimentações: as 3 mais recentes.
- Ícone de engrenagem no topo, que abre Configurações.

**Estoque**
- Contadores no topo que levam a cada seção, e busca sem acentos (a lógica atual).
- À venda (`sale === null`): etiqueta "Reservada" quando houver; "Há N dias no estoque", ou "Parada há N dias" em âmbar acima de 60; preço anunciado à direita.
- Vendidas, falta receber (`sale !== null && !received`): valor líquido (`sale − fees`), loja da venda, há quantos dias; botão "Recebi", que confirma o recebimento (fluxo atual de `receive`).
- Vendidas e pagas: "Vendida dd/mm por R$ X"; lucro à direita; sem custo → "Sem custo · lucro não calculado".
- Saem os filtros, a ordenação e os cards de totais. A exportação CSV de peças vai para Configurações › Seus dados.

**Movimentações**
- Período e faixa Entrou / Saiu / Sobrou.
- Mês a mês: os últimos 6 meses, com barras de entrou e saiu e o saldo de cada mês; o mês do período fica destacado; tocar num mês filtra o Histórico.
- Para onde foi o que saiu: compras de peças × despesas avulsas, em valor e %.
- Falta receber, com botão "Recebi".
- Histórico: filtro Tudo / Entradas / Saídas, agrupado por mês; cada linha mostra o tipo ("venda recebida", "compra de peça", "despesa", "entrada avulsa"); tocar abre a peça ou a edição do lançamento avulso.
- Aviso de que os valores não são o saldo do banco.
- Exportar CSV no topo.

**Detalhe da peça**
- Fotos e etiqueta de status.
- Situação em 3 etapas (Comprada, Vendida, Recebida), com datas e dias.
- Valores: compra, anunciada por, vendida por, taxas, você recebe, lucro.
- Sobre a venda: onde anunciou, onde vendeu, data, recebimento.
- Sobre a compra: loja, data, observações.
- Corrigir um engano: desfazer a venda (limpa os dados de venda) e excluir peça, ambos com confirmação.
- Rodapé fixo com a ação da etapa: "Registrar venda" ou "Recebi os R$ X".

**Editar / Nova peça**
- Seções Fotos, A peça, Compra, Anúncio e Venda (Venda só quando já existe venda).
- "Peça que eu já tinha" = `historical`; "Reservada para alguém" = `reserved`.
- "Já recebi o dinheiro" mostra a data do recebimento.
- Quadro "Como fica" atualizado ao vivo, com o que vai receber e o lucro.
- Manter todas as validações que existem hoje no formulário de `App.tsx`.

**Registrar venda (painel)**
- Usa `createSale`.
- O preço vem preenchido com o anúncio e a loja de venda com a primeira loja do anúncio.
- Data: "Hoje" ou "Outra data"; "Já recebi" pede a data do recebimento.
- Quadro "Como fica" com o que vai receber e o lucro.

**Despesa ou entrada (painel)**
- Seletor Saiu/Entrou (`kind` expense/income), "Com o quê?", valor, data e observações.
- Prévia "Como fica".
- Na edição, o mesmo painel com a opção Excluir.

**Configurações**
- Cadastros › Lojas.
- Seus dados: baixar cópia de segurança, exportar CSV de peças e, só na demonstração, restaurar cópia.
- Conta: conta conectada e Sair.

**Lojas (CRUD)**
- Botão "Nova loja", busca e lista A–Z; cada linha mostra nome, tipo e em quantas peças a loja é usada, com Editar e Excluir.
- Excluir pede confirmação e é bloqueado quando a loja está em uso.
- O painel Cadastrar / editar loja tem nome, tipo (Brechó, Bazar, Feira, Site ou app, Rede social, Loja física, Outro) e observações.

**Escolher loja (painel)**
- Busca que filtra pelo nome enquanto digita.
- Grupos "Onde a peça está anunciada" e "Outras lojas cadastradas".
- No fim, "Outro" (nome livre só para aquele registro) e "Cadastrar nova loja".
- O mesmo painel serve para Onde comprou (uma loja), Onde anunciou (várias) e Onde vendeu (uma loja).

## Mudanças de dados
- `Record` ganha:
  - `photos?: string[]` (caminhos no Storage)
  - `listPrice?: number | null` (centavos)
  - `purchaseStoreId?`
  - `listingStoreIds?: string[]`
  - `saleStoreId?`
  - `saleStoreOther?` (texto livre de "Outro")

  `origin` e `saleChannel` continuam, por compatibilidade e migração.
- Nova coleção `users/UID/stores`: `{ id, name, type, notes }`.
  - Atualizar `firestore.rules` validando campo a campo, como já é feito.
  - Na demonstração, guardar numa chave própria.
  - Incluir as lojas na cópia JSON (`backup` / `readBackup` + validação).
- Auth com e-mail e senha:
  - "Permanecer conectado" → `setPersistence` local ou de sessão.
  - "Esqueci a senha" → `sendPasswordResetEmail`.
  - Mensagens em pt-BR em `firebaseErrors.ts`.
  - A lista `allowedUsers` continua valendo.
- Fotos: Firebase Storage com regras por UID e compressão no cliente.
- Testes novos para: totais mês a mês, divisão das saídas, agrupamento do Estoque, dias em estoque e limite de 60 dias, validação de loja, bloqueio de exclusão de loja em uso, cópia com lojas.

## Ordem (um commit por etapa, testes e build verdes em cada uma)
1. Tokens, estrutura com abas e navegação, componentes base.
2. Resumo, Estoque, Movimentações, Detalhe, Editar/Nova, Venda e Avulso com os dados atuais (loja ainda como texto).
3. Lojas: coleção, regras, CRUD, combobox e migração dos textos de origem e canal para lojas.
4. Preço anunciado e lojas de anúncio.
5. Fotos.
6. Login: novo visual, e-mail e senha.

## Confirmar com a Isabela antes das etapas 3, 5 e 6
- Migração: criar lojas automaticamente a partir dos textos de origem e canal que já existem?
- Fotos: limite de quantidade e de tamanho por peça?
- E-mail e senha: haverá tela de "Criar conta" ou as contas são criadas só pelo responsável?
