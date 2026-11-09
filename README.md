# Conta de Mãe

Aplicação em React, TypeScript, Vite e Tailwind para peças, compras, vendas e controle de caixa.

## Desenvolvimento

Node.js 22.12+ ou 24+. Instale com `npm install` e inicie com `npm run dev`.

- `npm test`: testes financeiros, validação, cópias e conflitos de edição.
- `npm run build`: validação TypeScript e geração de `dist/`.
- `npm run format:check`: conferir formatação.

## Recursos disponíveis

- Login com Google ou com e-mail e senha, opção "Permanecer conectado" (sessão guardada no aparelho ou só na aba), "Esqueci a senha" por e-mail e tela para criar conta. Contas novas só acessam os dados depois de entrar em `allowedUsers`.
- Interface para celular, com barra de abas (Resumo, Estoque, Movimentações) e a mesma coluna centralizada em telas largas.
- Resumo do período: quanto entrou, saiu e sobrou, o que falta receber, últimas vendas, estoque e movimentações recentes.
- Estoque separado em à venda, vendidas com recebimento pendente e vendidas e pagas, com busca sem acentos e aviso de peças paradas há mais de 60 dias.
- Movimentações com gráfico mês a mês, divisão das saídas entre compras de peças e despesas avulsas, e histórico filtrável.
- Detalhe da peça com situação em etapas, valores, desfazer venda e exclusão com confirmação.
- Painéis próprios para registrar venda, confirmar recebimento e lançar despesas ou entradas avulsas.
- Cadastro de lojas (brechós, bazares, feiras, sites, redes) em Configurações, escolhidas com busca em "Onde comprou" e "Onde vendeu", com opção de nome livre. Lojas em uso não podem ser excluídas.
- Preço anunciado e lugares de anúncio por peça: o Estoque mostra o preço anunciado, e "Registrar venda" já vem com esse preço e com a primeira loja do anúncio. O valor de compra aparece só no detalhe e na edição.
- Importação de anúncio na tela de nova peça: "Importar de um anúncio", escolha do site (por enquanto, Enjoei) e colagem do link, sozinho ou na mensagem de compartilhar. O formulário recebe o título, o preço de venda do anúncio como preço anunciado e até 4 fotos do anúncio sem sair da tela; se houver uma loja cadastrada com o nome do site, ela entra nos lugares de anúncio. Nada é gravado até tocar em "Cadastrar peça".
- "Atualizar do Enjoei" no Estoque, a partir do @ do perfil (informado no cadastro por e-mail, em Configurações ou no próprio painel; aceita "@nome", "nome" ou o endereço do perfil). O app lê os anúncios ativos e compara com as peças à venda vinculadas a um anúncio:
  - peça cujo anúncio sumiu: pergunta, uma por vez, se foi vendida (quanto pagou, por quanto vendeu, taxas opcionais e quando; a venda fica em "Falta receber"), se o anúncio foi retirado (a peça continua no estoque, sem o vínculo) ou se a decisão fica para depois;
  - anúncio novo: vira peça com título, preço e até 4 fotos, sem valor de compra e, enquanto ele não for informado, sem saída de caixa; peça à venda sem vínculo e com o mesmo nome só é vinculada, sem duplicar, e recebe as fotos do anúncio se não tiver nenhuma;
  - peça já vinculada a um anúncio ativo e sem foto (por exemplo, trazida quando as fotos dependiam do Storage) recebe até 4 fotos do anúncio; se o anúncio completo não responder, fica ao menos a foto de capa da lista. Ao final, o painel avisa quantas peças ficaram sem foto, para tentar de novo depois;
  - a loja "Enjoei" é criada se ainda não existir e entra como lugar de anúncio e de venda. Peças importadas por link também ficam vinculadas.
- Até 4 fotos por peça. As tiradas no aparelho são reduzidas para no máximo 1280 px e cerca de 200 KB antes do envio; na conta real ficam no Firebase Storage (exige `VITE_FIREBASE_STORAGE_BUCKET`) e, na demonstração, no IndexedDB do navegador. As fotos vindas do Enjoei não são copiadas: a peça guarda uma referência (`enjoei/…`) e a imagem é exibida direto de `photos.enjoei.com.br`, por isso aparecem mesmo sem o Storage ativado. Se o Enjoei apagar a imagem, ela some do app. A primeira foto aparece nas listas.
- Peças sem valor de compra e sem a marca "Peça que eu já tinha" aparecem em "Precisa de atenção" no Resumo e num cartão no Estoque. Uma vez por dia, um aviso oferece revisá-las uma a uma (informar quanto pagou ou marcar que já tinha). O aviso volta ao recarregar até a pessoa tocar em "Lembrar amanhã"; essa escolha fica só no navegador. Em Configurações, o lembrete pode ser desativado para a conta.
- Depois desse aviso (ou direto, se não houver peças sem valor de compra), outro aviso pergunta se a pessoa quer atualizar o estoque pelo Enjoei: "Atualizar agora" abre o mesmo painel do botão Enjoei do Estoque; sem @ cadastrado, o painel começa pedindo o perfil. Tem o mesmo "Lembrar amanhã" e também pode ser desativado em Configurações.
- Na primeira abertura após a atualização, os textos de origem e canal já registrados viram lojas vinculadas às peças; os textos continuam guardados.
- Exportação CSV de peças (em Configurações) e de movimentações, com proteção contra fórmulas.
- Cópia JSON completa, com registros e lojas; restauração validada e confirmada na demonstração. Cópias antigas, sem lojas, continuam aceitas.
- Painéis com foco contido, fechamento por Escape e retorno ao botão de origem. Painéis sobem de baixo; detalhe da peça, edição e configurações entram pela direita; nova peça sobe. Fechar, cancelar ou voltar faz o movimento inverso. Sem animação quando o sistema pede menos movimento.
- Versão (x.y.z) mostrada no fim de Configurações; segue as regras de `AGENTS.md`.
- Endereços próprios para cada tela, que funcionam com o botão voltar e ao recarregar.

A demonstração só aparece na tela de entrada em desenvolvimento (`npm run dev`), para testes; a versão publicada não a oferece. Ela grava somente nas chaves `conta-mae-demo` (registros) e `conta-mae-demo-lojas` (lojas) do navegador. Dados inválidos são preservados e bloqueiam novas gravações até uma restauração válida. Abas recebem atualizações locais e conflitos no mesmo registro são rejeitados. A restauração substitui os dados da demonstração; a interface apresenta a quantidade de registros antes da confirmação. Cópias contêm todos os dados: guarde-as em local privado.

## Regras financeiras

Valores são centavos inteiros. Compra gera saída uma vez; venda só gera entrada quando recebida. O recebimento é líquido das taxas e custos descontados. O custo de aquisição deve incluir frete de compra e reparos. Estoque antigo ("Peça que eu já tinha", desmarcado por padrão) não gera saída de caixa; peça sem valor de compra também não, até o valor ser informado. Resultado das vendas usa a data da venda; caixa usa a data do recebimento. Despesas avulsas afetam caixa, mas não o indicador de resultado das vendas. Custo desconhecido não é tratado como zero para lucro.

## Configurar acesso real

1. Criar projeto Firebase com Authentication (provedores Google e E-mail/senha), Cloud Firestore e Storage.
2. Copiar `.env.example` para `.env.local` e preencher a configuração pública do app web.
3. Publicar `firestore.rules` (inclui `users/UID/settings/profile`, que guarda o @ do Enjoei e se os avisos de peças sem valor de compra e de atualizar o estoque estão desativados) na aba Regras do Firestore e `storage.rules` na aba Regras do Storage. Não usar regras abertas. As regras do Storage consultam `allowedUsers` no Firestore e aceitam só imagens JPEG ou WebP de até 300 KB em `users/UID/photos`.
4. Adicionar localhost e o futuro domínio aos domínios autorizados do Authentication.
5. Entrar uma vez com Google, ou criar a conta com e-mail e senha pela tela de login. A tela de conta não autorizada mostra o código (UID) com botão para copiar; ele também aparece em Authentication > Users.
6. Pelo console, criar `allowedUsers/UID`, com um campo qualquer para materializar o documento. A existência do documento autoriza; excluí-lo revoga acesso.
7. Reiniciar o servidor após alterar o ambiente.

Cada conta acessa somente `users/UID/records`, `users/UID/stores` e, no Storage, `users/UID/photos`. As regras validam cada campo do registro da mesma forma que o aplicativo. A lista de autorizados é administrada no console. Não colocar credenciais administrativas no frontend. Publicação e vínculo com GitHub ainda não realizados.

## Importação de anúncios

O Enjoei não aceita chamadas diretas do navegador, então a leitura passa pelo endereço `/api/importar` do próprio app, tratado em `src/importarServidor.ts`. Ele só alcança `pages.enjoei.com.br` (dados públicos do anúncio e do perfil), `enjusearch.enjoei.com.br` (lista de anúncios ativos da loja, até 1.200) e `photos.enjoei.com.br` (fotos) e não recebe dados da conta. As fotos dos anúncios são exibidas direto do Enjoei, sem passar por esse endereço. Em `npm run dev` e `npm run preview`, o Vite atende esse endereço. Na publicação na Vercel, `api/importar.ts` faz o mesmo papel; em outra hospedagem, é preciso ligar `handleImport` a uma função equivalente.

## Emuladores locais

Para testar login, Firestore e Storage sem um projeto real, use os emuladores do Firebase (Firebase CLI e Java 11+): `npx firebase-tools emulators:start` e defina `VITE_FIREBASE_EMULATORS=true` em `.env.local`. O aplicativo usa então o projeto `demo-conta-de-mae`, que não alcança dados reais. Crie `allowedUsers/UID` pela interface do emulador (http://127.0.0.1:4000). A opção só vale em `npm run dev`.

## Verificação desta versão

90 testes automatizados e compilação aprovados. Importação e atualização pelo perfil testadas no navegador com anúncios públicos do Enjoei, na demonstração, com uma peça fictícia vendida. Teste no navegador (demonstração, 390 px e desktop): registro de venda, recebimento, edição com validação, desfazer venda, despesa avulsa, filtro mês a mês, escolha de período e retorno do foco ao fechar painéis. Layout inspecionado em larguras de celular e desktop. Dados utilizados foram fictícios, em uma demonstração separada.

A auditoria de dependências encontrou uma vulnerabilidade transitiva no gRPC utilizado pelo SDK Firebase em Node. Um override compatível dentro da versão principal 1 seleciona a versão corrigida; a instalação passou a reportar zero vulnerabilidades. O aplicativo web não executa um servidor gRPC.

## Limites atuais

A importação e a atualização dependem do formato público dos anúncios e da busca de lojas do Enjoei e podem parar se o site mudar; uma loja de férias não mostra anúncios, e a atualização avisa em vez de perguntar sobre cada peça. O @ informado no cadastro fica no aparelho até a conta ser liberada. Login real (Google e e-mail/senha), envio de fotos ao Storage e regras do Firebase não foram validados contra um projeto configurado nem contra os emuladores. Gravações no Firestore usam transação e recusam salvar quando o registro mudou em outro aparelho; por isso exigem conexão. Exclusões não têm lixeira; baixe cópias antes de remover dados. A restauração para a nuvem não está disponível. Sem parcelas ou operação offline real. A cópia JSON guarda os caminhos das fotos, não as imagens. O manifesto web inicial não garante instalação em todos os dispositivos. O pacote de produção ainda inclui o SDK Firebase no carregamento inicial.
