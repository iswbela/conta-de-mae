# Regras do projeto

- Mensagens de commit devem descrever somente as alterações do projeto. Não mencionar GPT, modelos (incluindo Sol e Lua), OpenAI, agentes ou assistência de inteligência artificial. Não acrescentar atribuições automáticas de autoria.
- Interface e documentação voltadas à usuária em português brasileiro.
- Valores financeiros em centavos inteiros. Nunca duplicar movimentações já derivadas de compras e vendas.
- Não publicar nem conectar um repositório remoto sem instrução do responsável. O vínculo com o GitHub será feito por ele.
- Executar `npm test` e `npm run build` antes de entregar alterações de comportamento.
- Versão no formato x.y.z em `package.json` (e `package-lock.json`), mostrada em Configurações. Toda entrega que muda o app aumenta a versão: x para mudanças grandes (major), y para melhorias e novidades (zera z), z para correções de erro dentro da mesma versão y. Só aumentar y quando houver melhoria.
- Manter demonstração local separada dos dados reais. Não enfraquecer regras do Firestore para facilitar testes.
