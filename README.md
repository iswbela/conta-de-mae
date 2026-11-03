# Conta de Mãe

Aplicação em React, TypeScript, Vite e Tailwind para peças, compras, vendas e controle de caixa.

## Desenvolvimento

Node.js 22.12+ ou 24+. Instale com `npm install` e inicie com `npm run dev`.

- `npm test`: testes financeiros, validação, cópias e conflitos de edição.
- `npm run build`: validação TypeScript e geração de `dist/`.
- `npm run format:check`: conferir formatação.

## Recursos disponíveis

- Resumo de entradas, pagamentos, resultado das vendas e pendências por período.
- Cadastro e edição de peças; custo desconhecido permitido para estoque antigo.
- Busca sem acentos e filtros de situação no estoque.
- Formulário próprio para registrar venda e outro para confirmar recebimento.
- Canal da venda separado da origem da compra.
- Despesas e entradas avulsas; correção de registros e desfazer venda.
- Exportação CSV de peças e movimentações, com proteção contra fórmulas.
- Cópia JSON completa; restauração validada e confirmada na demonstração.
- Janelas com foco contido, fechamento por Escape e retorno ao botão de origem.

A demonstração grava somente na chave `conta-mae-demo` do navegador. Dados inválidos são preservados e bloqueiam novas gravações até uma restauração válida. Abas recebem atualizações locais e conflitos no mesmo registro são rejeitados. A restauração substitui os dados da demonstração; a interface apresenta a quantidade de registros antes da confirmação. Cópias contêm todos os dados: guarde-as em local privado.

## Regras financeiras

Valores são centavos inteiros. Compra gera saída uma vez; venda só gera entrada quando recebida. O recebimento é líquido das taxas e custos descontados. O custo de aquisição deve incluir frete de compra e reparos. Estoque antigo não gera saída de caixa. Resultado das vendas usa a data da venda; caixa usa a data do recebimento. Despesas avulsas afetam caixa, mas não o indicador de resultado das vendas. Custo desconhecido não é tratado como zero para lucro.

## Configurar acesso real

1. Criar projeto Firebase com Authentication (Google) e Cloud Firestore.
2. Copiar `.env.example` para `.env.local` e preencher a configuração pública do app web.
3. Publicar `firestore.rules` na aba Regras do Firestore. Não usar regras abertas.
4. Adicionar localhost e o futuro domínio aos domínios autorizados do Authentication.
5. Entrar uma vez com Google. A tela de conta não autorizada mostra o código (UID) com botão para copiar; ele também aparece em Authentication > Users.
6. Pelo console, criar `allowedUsers/UID`, com um campo qualquer para materializar o documento. A existência do documento autoriza; excluí-lo revoga acesso.
7. Reiniciar o servidor após alterar o ambiente.

Cada conta acessa somente `users/UID/records`. As regras validam cada campo do registro da mesma forma que o aplicativo. A lista de autorizados é administrada no console. Não colocar credenciais administrativas no frontend. Publicação e vínculo com GitHub ainda não realizados.

## Emuladores locais

Para testar login e Firestore sem um projeto real, use os emuladores do Firebase (Firebase CLI e Java 11+): `npx firebase-tools emulators:start` e defina `VITE_FIREBASE_EMULATORS=true` em `.env.local`. O aplicativo usa então o projeto `demo-conta-de-mae`, que não alcança dados reais. Crie `allowedUsers/UID` pela interface do emulador (http://127.0.0.1:4000). A opção só vale em `npm run dev`.

## Verificação desta versão

36 testes automatizados e compilação aprovados. Teste no navegador: cadastro, venda pendente, recebimento, despesa, persistência após recarga, cancelamento de venda, download CSV, download JSON e restauração. Layout inspecionado em larguras de celular e desktop. Dados utilizados foram fictícios, em uma demonstração separada.

A auditoria de dependências encontrou uma vulnerabilidade transitiva no gRPC utilizado pelo SDK Firebase em Node. Um override compatível dentro da versão principal 1 seleciona a versão corrigida; a instalação passou a reportar zero vulnerabilidades. O aplicativo web não executa um servidor gRPC.

## Limites atuais

Login real e regras do Firebase não foram validados contra um projeto configurado. Gravações no Firestore usam transação e recusam salvar quando o registro mudou em outro aparelho; por isso exigem conexão. Exclusões não têm lixeira; baixe cópias antes de remover dados. A restauração para a nuvem não está disponível. Sem fotos, parcelas ou operação offline real. O manifesto web inicial não garante instalação em todos os dispositivos. O pacote de produção ainda inclui o SDK Firebase no carregamento inicial.
