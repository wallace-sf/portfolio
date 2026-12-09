import { SNIPPET } from './snippets';

export const content = `Quando você constrói uma aplicação web, normalmente controla o HTML, o CSS e o JavaScript da página inteira. Com um widget embutido, não é assim: ele roda dentro da página de outra pessoa, ao lado de estilos e scripts que você não escreveu e não pode mudar.

Foi o que aconteceu enquanto eu trabalhava na [BUYR](/pt-BR/projects/buyr-shopify-app), um app da Shopify de negociação de ofertas. Uma das peças do produto era um widget React exibido na vitrine das lojas. Neste post, conto como usei o Shadow DOM para proteger esse widget do CSS dos temas e o que aprendi sobre os limites dessa proteção.

## O problema: um widget, muitos temas

Uma loja Shopify é montada sobre um tema, e cada tema traz o seu próprio CSS. Há temas simples, próximos dos temas de referência da Shopify, e há temas com muitas regras globais: seletores de elementos como \`button\`, \`input\` e \`h2\`, resets agressivos, tipografia definida no \`body\` e estilos com alta especificidade.

O widget precisava funcionar em qualquer uma dessas lojas. Durante os testes, percebi que o CSS dos temas afetava a interface do widget: regras escritas para a loja acabavam valendo também para os elementos do app. E como cada tema tem regras diferentes, o problema mudava de loja para loja. Corrigir tema por tema não escalava.

## A restrição: isolar o CSS sem isolar o JavaScript

A solução óbvia seria colocar o widget num ambiente totalmente separado da página. Só que havia uma segunda exigência: o widget precisava acessar o objeto global \`window.Shopify\`, que a própria loja define e que expõe informações do ambiente da vitrine.

Ou seja, eu precisava de duas coisas que parecem opostas:

- **isolar os estilos**, para que o CSS do tema não alcançasse o widget;
- **compartilhar o JavaScript**, para que o widget continuasse enxergando o \`window\` da loja.

O Shadow DOM resolve exatamente essa combinação.

## O que é Shadow DOM

O Shadow DOM permite anexar a um elemento comum uma árvore DOM separada, com o seu próprio escopo de estilos. Três conceitos bastam para acompanhar o resto do post:

- **Shadow host**: o elemento comum da página que recebe a árvore separada (no nosso caso, uma \`div\`).
- **Shadow root**: a raiz dessa árvore separada, criada com \`attachShadow()\`. Tudo o que o widget renderiza fica abaixo dela.
- **Encapsulamento**: os seletores CSS da página não alcançam os elementos dentro da shadow root, e os estilos de dentro não vazam para a página.

${SNIPPET.attachShadow}

O \`attachShadow()\` recebe um \`mode\`. No modo \`open\`, o código da página consegue chegar à shadow root por \`host.shadowRoot\`; no modo \`closed\`, essa propriedade devolve \`null\`. A MDN avisa que o modo \`closed\` não deve ser tratado como um mecanismo de segurança forte, porque há formas de contorná-lo, como extensões do navegador.

Repare no último comentário do exemplo: o encapsulamento vale para **seletores**, mas não para **herança**. Volto a esse ponto no fim do post, porque é a principal diferença entre o que o Shadow DOM promete e o que ele realmente entrega.

## A solução: Liquid, Shadow DOM e React

A integração tinha três camadas: o Liquid colocava um elemento na página, o JavaScript transformava esse elemento num shadow host e o React renderizava o widget dentro da shadow root.

~~~mermaid
flowchart TD
  page["Página da loja"] --> host["Shadow host inserido pelo Liquid"]
  host --> root["Shadow root (mode: open)"]
  root --> styles["Estilos do widget em tags style"]
  root --> app["Árvore React (createRoot)"]
  theme["CSS do tema"] -- "seletores não atravessam" --x root
  theme -. "propriedades herdadas atravessam" .-> host
  app -- "mesmo window" --> shopify["window.Shopify"]
~~~

### O elemento host

Na BUYR, usei o Liquid, a linguagem de templates dos temas Shopify, para inserir no \`body\` da loja o elemento onde o widget seria montado. Não lembro exatamente como fiz essa inserção. Hoje, a forma recomendada pela Shopify é um **app embed block** de uma theme app extension: o lojista ativa o bloco no editor do tema, sem editar o código, e a Shopify insere o conteúdo antes do fechamento do \`body\`.

${SNIPPET.appEmbed}

A chave \`javascript\` faz a Shopify carregar o script do widget com uma tag \`<script async>\` no \`head\`. A chave \`stylesheet\` faria o mesmo com um CSS, mas ele ficaria na página, **do lado de fora** da shadow root, e não alcançaria o widget. Por isso, o CSS precisa ser levado para dentro de outra forma.

### Montando o React dentro da shadow root

O script encontra o host, cria a shadow root e monta o React num container dentro dela:

${SNIPPET.mount}

Prefiro montar o React numa \`div\` dentro da shadow root, e não na própria shadow root: a documentação do \`createRoot\` pede um elemento do DOM, e uma \`div\` atende a isso sem ambiguidade. Desde o React 17, os eventos são registrados no container da raiz, e não no \`document\`, então os handlers do React funcionam normalmente dentro da shadow root.

### Levando o CSS para dentro

Na BUYR, cada componente tinha o seu arquivo SASS. O CSS compilado entrava como uma string e um hook o injetava numa tag \`<style>\` dentro da shadow root. Uma versão simplificada do padrão:

${SNIPPET.useStyleSheet}

E um componente que usa o hook. Com o Vite, o sufixo \`?inline\` importa o CSS compilado como string, sem injetá-lo na página:

${SNIPPET.component}

O \`useInsertionEffect\` existe justamente para inserir estilos, e roda antes dos efeitos de layout, e o \`id\` evita duplicar a tag quando o componente aparece várias vezes. Outra opção seria usar \`adoptedStyleSheets\` com folhas de estilo construídas em JavaScript, que o navegador processa uma única vez.

## Acessando window.Shopify

O ponto que tornou o Shadow DOM a escolha certa: ele cria uma árvore DOM separada, mas **não** cria um ambiente de JavaScript separado. O widget roda no mesmo \`window\` da loja, então lê \`window.Shopify\` como qualquer outro script da página.

${SNIPPET.shopify}

Usei o modo \`open\`. Vale um esclarecimento, porque é uma confusão comum: o modo não tem relação com esse acesso. Ele só decide se o código **de fora** consegue chegar à shadow root por \`host.shadowRoot\`. O código **de dentro** enxerga o \`window\` da página em qualquer modo.

Também trato o objeto como opcional e desconhecido: ele é definido pela loja, e não pelo widget, então o código não deve quebrar se ele não estiver lá.

## Por que não um iframe?

Antes do Shadow DOM, considerei um iframe. Ele oferece um isolamento muito mais forte: um documento próprio, com CSS e JavaScript próprios. Desisti da ideia porque toda a comunicação com a página, incluindo a leitura de \`window.Shopify\`, passaria a depender de \`postMessage\`.

| Critério | Shadow DOM | iframe |
|---|---|---|
| Seletores CSS da página | Não alcançam o widget | Não alcançam o widget |
| Propriedades CSS herdadas | Atravessam o host | Não atravessam |
| Ambiente de JavaScript | O mesmo da página | Um \`window\` próprio |
| Acesso a \`window.Shopify\` | Direto | Por mensagens (\`postMessage\`) |
| Tamanho e posicionamento | Segue o layout da página | Área fixa; altura dinâmica exige medir e avisar a página |
| Fronteira de segurança | Não é | É, entre origens diferentes |

O \`postMessage\` não é um problema em si, mas exige um protocolo: mensagens assíncronas, dados serializados, validação de origem e sincronização de estado nos dois sentidos. Um iframe de mesma origem até conseguiria ler o \`window\` da página diretamente, mas aí o principal motivo para usar um iframe, o isolamento, também enfraquece.

Para um widget que precisava conversar com a página o tempo todo, esse custo não se pagava. Se eu estivesse embutindo conteúdo de terceiros em que não confio, a resposta seria outra: aí o iframe é a ferramenta certa.

## Como validei

Testei o widget em temas de referência recomendados pela Shopify e em temas de lojas mais complexos, com mais regras globais. Os conflitos de CSS que encontrei nesses testes foram resolvidos com a solução descrita aqui: depois do Shadow DOM, os temas não afetaram mais o widget.

Se fosse montar esse roteiro hoje, eu checaria em cada tema:

- **tipografia**: fonte, tamanho e altura de linha do widget;
- **elementos de formulário**: botões e campos, que os temas costumam estilizar de forma global;
- **sobreposições**: modais e menus, com o \`z-index\` em relação ao tema;
- **responsividade**: o widget nas larguras do tema;
- **editor do tema**: o widget com o bloco ativado e desativado no editor.

## O que o Shadow DOM não isola

O Shadow DOM bloqueia seletores, mas não transforma o widget numa ilha. Nenhum dos pontos a seguir causou problemas na BUYR, mas eles valem para qualquer widget nessa situação e explicam por que um tema diferente ainda pode surpreender:

- **Propriedades herdadas** como \`font-family\`, \`color\` e \`line-height\` passam do host para dentro da shadow root. Um \`all: initial\` no container do widget corta essa herança. Ele precisa ficar no container, e não numa regra \`:host\`: o host faz parte da página, e as regras do tema que o atingem vencem o \`:host\`.
- **Variáveis CSS** também são herdadas, e o \`all\` não as reinicia. Isso pode ser útil para expor tokens de propósito, mas o tema pode definir uma variável com o mesmo nome.
- **Unidades \`rem\`** seguem o tamanho de fonte do \`<html>\` da loja. Se o tema mudar esse valor, tudo o que usa \`rem\` muda junto.
- **Fontes**: declarações \`@font-face\` dentro de uma shadow root não funcionam de forma consistente em todos os navegadores. O caminho mais seguro é declarar a fonte no documento.
- **Portais e sobreposições**: bibliotecas que renderizam modais e tooltips em \`document.body\` tiram esses elementos da shadow root e dos seus estilos. Muitas aceitam um container; aponte-o para um elemento dentro da shadow root.
- **Bibliotecas de terceiros**: bibliotecas de CSS-in-JS costumam injetar estilos no \`head\` do documento. Dentro de uma shadow root, elas precisam ser configuradas para injetar no lugar certo.
- **Eventos**: um listener da página que recebe um evento vindo do widget vê o host como \`event.target\`. Quem precisa do elemento original pode usar \`event.composedPath()\`.
- **Segurança**: o Shadow DOM não é um sandbox. O código da página pode ler e alterar o \`window\` que o widget usa.

Um ponto de partida para o primeiro item da lista, com o reset no container:

${SNIPPET.rootReset}

## Quando usar Shadow DOM

O Shadow DOM foi a escolha certa porque o widget precisava de isolamento de estilos **e** de acesso ao ambiente de JavaScript da página. Os critérios que eu uso hoje:

- **Use Shadow DOM** quando o seu código é confiável, roda na página de outra pessoa e precisa conversar com ela de forma direta.
- **Use um iframe** quando o conteúdo não é confiável, quando você precisa de uma fronteira de segurança ou quando o widget é autônomo o bastante para viver só de mensagens.
- **Use CSS com escopo**, como CSS Modules ou prefixos de classe, quando você controla a página e só quer evitar colisões de nomes.

## Considerações finais

Esse problema parecia uma questão de CSS, mas era uma questão de fronteiras: o que o widget deveria compartilhar com a página e o que deveria ficar de fora. O Shadow DOM resolveu porque coloca a fronteira exatamente onde eu precisava, no DOM e nos estilos, deixando o JavaScript do lado de cá.

**Antes de escolher uma ferramenta de isolamento, vale listar o que precisa ficar isolado e o que precisa continuar compartilhado.** A resposta costuma apontar a ferramenta.

## Referências

- [Using shadow DOM (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM): os conceitos de host, shadow root e encapsulamento de estilos.
- [Element.attachShadow() (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Element/attachShadow): os modos \`open\` e \`closed\` e os elementos que aceitam uma shadow root.
- [all (MDN)](https://developer.mozilla.org/en-US/docs/Web/CSS/all): a propriedade que reinicia as outras de uma vez, exceto as variáveis CSS.
- [Event.composedPath() (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Event/composedPath): como recuperar o elemento original de um evento redirecionado.
- [Window.postMessage() (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage): a comunicação entre janelas que um iframe exigiria.
- [Theme app extensions: configuration (Shopify)](https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration): app embed blocks, o \`target\` e o carregamento de JavaScript e CSS.
- [createRoot (React)](https://react.dev/reference/react-dom/client/createRoot): como montar uma raiz React num elemento do DOM.
- [useInsertionEffect (React)](https://react.dev/reference/react/useInsertionEffect): o hook pensado para inserir estilos.
- [Changes to event delegation (React 17)](https://legacy.reactjs.org/blog/2020/08/10/react-v17-rc.html#changes-to-event-delegation): por que os eventos do React funcionam dentro de uma shadow root.
- [Disabling CSS injection into the page (Vite)](https://vite.dev/guide/features#disabling-css-injection-into-the-page): o sufixo \`?inline\`, que importa o CSS como string.
`;
