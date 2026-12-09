import { SNIPPET } from './snippets';

export const content = `Cuando construyes una aplicación web, normalmente controlas el HTML, el CSS y el JavaScript de toda la página. Con un widget embebido no es así: se ejecuta dentro de la página de otra persona, junto a estilos y scripts que no escribiste y no puedes cambiar.

Eso fue lo que me pasó mientras trabajaba en [BUYR](/es/projects/buyr-shopify-app), una app de Shopify de negociación de ofertas. Una de las piezas del producto era un widget React que aparecía en el escaparate de las tiendas. En este post, cuento cómo usé Shadow DOM para proteger ese widget del CSS de los temas y lo que aprendí sobre los límites de esa protección.

## El problema: un widget, muchos temas

Una tienda Shopify se construye sobre un tema, y cada tema trae su propio CSS. Hay temas simples, cercanos a los temas de referencia de Shopify, y hay temas con muchas reglas globales: selectores de elementos como \`button\`, \`input\` y \`h2\`, resets agresivos, tipografía definida en el \`body\` y estilos con alta especificidad.

El widget tenía que funcionar en cualquiera de esas tiendas. Durante las pruebas, noté que el CSS de los temas afectaba la interfaz del widget: reglas escritas para la tienda terminaban aplicándose también a los elementos de la app. Y como cada tema tiene reglas distintas, el problema cambiaba de tienda en tienda. Corregir tema por tema no escalaba.

## La restricción: aislar el CSS sin aislar el JavaScript

La solución obvia sería poner el widget en un entorno totalmente separado de la página. Pero había una segunda exigencia: el widget necesitaba acceder al objeto global \`window.Shopify\`, que la propia tienda define y que expone información del entorno del escaparate.

Es decir, necesitaba dos cosas que parecen opuestas:

- **aislar los estilos**, para que el CSS del tema no alcanzara el widget;
- **compartir el JavaScript**, para que el widget siguiera viendo el \`window\` de la tienda.

Shadow DOM resuelve exactamente esa combinación.

## Qué es Shadow DOM

Shadow DOM permite adjuntar a un elemento común un árbol DOM separado, con su propio ámbito de estilos. Tres conceptos bastan para seguir el resto del post:

- **Shadow host**: el elemento común de la página que recibe el árbol separado (en nuestro caso, un \`div\`).
- **Shadow root**: la raíz de ese árbol separado, creada con \`attachShadow()\`. Todo lo que el widget renderiza queda debajo de ella.
- **Encapsulamiento**: los selectores CSS de la página no alcanzan los elementos dentro de la shadow root, y los estilos de dentro no se filtran a la página.

${SNIPPET.attachShadow}

\`attachShadow()\` recibe un \`mode\`. En modo \`open\`, el código de la página puede llegar a la shadow root mediante \`host.shadowRoot\`; en modo \`closed\`, esa propiedad devuelve \`null\`. MDN advierte que el modo \`closed\` no debe tratarse como un mecanismo de seguridad fuerte, porque hay formas de eludirlo, como las extensiones del navegador.

Fíjate en el último comentario del ejemplo: el encapsulamiento vale para los **selectores**, pero no para la **herencia**. Vuelvo a este punto al final del post, porque es la principal diferencia entre lo que Shadow DOM promete y lo que realmente entrega.

## La solución: Liquid, Shadow DOM y React

La integración tenía tres capas: Liquid colocaba un elemento en la página, JavaScript convertía ese elemento en un shadow host y React renderizaba el widget dentro de la shadow root.

~~~mermaid
flowchart TD
  page["Página de la tienda"] --> host["Shadow host insertado por Liquid"]
  host --> root["Shadow root (mode: open)"]
  root --> styles["Estilos del widget en etiquetas style"]
  root --> app["Árbol React (createRoot)"]
  theme["CSS del tema"] -- "los selectores no cruzan" --x root
  theme -. "las propiedades heredadas cruzan" .-> host
  app -- "mismo window" --> shopify["window.Shopify"]
~~~

### El elemento host

En BUYR, usé Liquid, el lenguaje de plantillas de los temas Shopify, para insertar en el \`body\` de la tienda el elemento donde se montaría el widget. No recuerdo exactamente cómo hice esa inserción. Hoy, la forma que recomienda Shopify es un **app embed block** de una theme app extension: el comerciante activa el bloque en el editor del tema, sin editar código, y Shopify inserta el contenido antes del cierre del \`body\`.

${SNIPPET.appEmbed}

La clave \`javascript\` hace que Shopify cargue el script del widget con una etiqueta \`<script async>\` en el \`head\`. La clave \`stylesheet\` haría lo mismo con un CSS, pero este quedaría en la página, **fuera** de la shadow root, y no alcanzaría el widget. Por eso, el CSS tiene que llevarse adentro de otra forma.

### Montar React dentro de la shadow root

El script encuentra el host, crea la shadow root y monta React en un contenedor dentro de ella:

${SNIPPET.mount}

Prefiero montar React en un \`div\` dentro de la shadow root, y no en la propia shadow root: la documentación de \`createRoot\` pide un elemento del DOM, y un \`div\` cumple eso sin ambigüedad. Desde React 17, los eventos se registran en el contenedor de la raíz y no en el \`document\`, así que los handlers de React funcionan con normalidad dentro de la shadow root.

### Llevar el CSS adentro

En BUYR, cada componente tenía su archivo SASS. El CSS compilado entraba como string y un hook lo inyectaba en una etiqueta \`<style>\` dentro de la shadow root. Una versión simplificada del patrón:

${SNIPPET.useStyleSheet}

Y un componente que usa el hook. Con Vite, el sufijo \`?inline\` importa el CSS compilado como string, sin inyectarlo en la página:

${SNIPPET.component}

\`useInsertionEffect\` existe justamente para insertar estilos, y se ejecuta antes de los efectos de layout; el \`id\` evita duplicar la etiqueta cuando el componente aparece varias veces. Otra opción sería usar \`adoptedStyleSheets\` con hojas de estilo construidas en JavaScript, que el navegador procesa una sola vez.

## Acceder a window.Shopify

Esto fue lo que hizo de Shadow DOM la elección correcta: crea un árbol DOM separado, pero **no** crea un entorno de JavaScript separado. El widget se ejecuta en el mismo \`window\` de la tienda, así que lee \`window.Shopify\` como cualquier otro script de la página.

${SNIPPET.shopify}

Usé el modo \`open\`. Vale una aclaración, porque es una confusión común: el modo no tiene relación con ese acceso. Solo decide si el código **de fuera** puede llegar a la shadow root mediante \`host.shadowRoot\`. El código **de dentro** ve el \`window\` de la página en cualquier modo.

También trato el objeto como opcional y desconocido: lo define la tienda, no el widget, así que el código no debería romperse si no está.

## ¿Por qué no un iframe?

Antes de Shadow DOM, consideré un iframe. Ofrece un aislamiento mucho más fuerte: un documento propio, con CSS y JavaScript propios. Descarté la idea porque toda la comunicación con la página, incluida la lectura de \`window.Shopify\`, pasaría a depender de \`postMessage\`.

| Criterio | Shadow DOM | iframe |
|---|---|---|
| Selectores CSS de la página | No alcanzan el widget | No alcanzan el widget |
| Propiedades CSS heredadas | Cruzan el host | No cruzan |
| Entorno de JavaScript | El mismo de la página | Un \`window\` propio |
| Acceso a \`window.Shopify\` | Directo | Por mensajes (\`postMessage\`) |
| Tamaño y posicionamiento | Sigue el layout de la página | Área fija; la altura dinámica exige medir y avisar a la página |
| Frontera de seguridad | No lo es | Lo es, entre orígenes distintos |

\`postMessage\` no es un problema en sí, pero exige un protocolo: mensajes asíncronos, datos serializados, validación de origen y sincronización de estado en ambos sentidos. Un iframe del mismo origen incluso podría leer el \`window\` de la página directamente, pero entonces el principal motivo para usar un iframe, el aislamiento, también se debilita.

Para un widget que necesitaba hablar con la página todo el tiempo, ese costo no compensaba. Si estuviera embebiendo contenido de terceros en el que no confío, la respuesta sería otra: ahí el iframe es la herramienta correcta.

## Cómo lo validé

Probé el widget en temas de referencia recomendados por Shopify y en temas de tiendas más complejos, con más reglas globales. Los conflictos de CSS que encontré en esas pruebas se resolvieron con la solución descrita aquí: después de Shadow DOM, los temas ya no afectaron el widget.

Si armara esa lista de verificación hoy, revisaría en cada tema:

- **tipografía**: la fuente, el tamaño y la altura de línea del widget;
- **elementos de formulario**: botones y campos, que los temas suelen estilizar de forma global;
- **superposiciones**: modales y menús, con su \`z-index\` respecto al tema;
- **responsividad**: el widget en los anchos del tema;
- **editor del tema**: el widget con el bloque activado y desactivado en el editor.

## Lo que Shadow DOM no aísla

Shadow DOM bloquea selectores, pero no convierte el widget en una isla. Ninguno de los puntos siguientes causó problemas en BUYR, pero valen para cualquier widget en esta situación y explican por qué un tema distinto todavía puede sorprender:

- **Propiedades heredadas** como \`font-family\`, \`color\` y \`line-height\` pasan del host al interior de la shadow root. Un \`all: initial\` en el contenedor del widget corta esa herencia. Tiene que ir en el contenedor, y no en una regla \`:host\`: el host forma parte de la página, y las reglas del tema que lo alcanzan le ganan a \`:host\`.
- **Variables CSS** también se heredan, y \`all\` no las reinicia. Puede ser útil para exponer tokens a propósito, pero el tema puede definir una variable con el mismo nombre.
- **Unidades \`rem\`** siguen el tamaño de fuente del \`<html>\` de la tienda. Si el tema cambia ese valor, todo lo que usa \`rem\` cambia con él.
- **Fuentes**: las declaraciones \`@font-face\` dentro de una shadow root no funcionan de forma consistente en todos los navegadores. El camino más seguro es declarar la fuente en el documento.
- **Portales y superposiciones**: las bibliotecas que renderizan modales y tooltips en \`document.body\` sacan esos elementos de la shadow root y de sus estilos. Muchas aceptan un contenedor; apúntalo a un elemento dentro de la shadow root.
- **Bibliotecas de terceros**: las bibliotecas de CSS-in-JS suelen inyectar estilos en el \`head\` del documento. Dentro de una shadow root, hay que configurarlas para que inyecten en el lugar correcto.
- **Eventos**: un listener de la página que recibe un evento del widget ve el host como \`event.target\`. Quien necesite el elemento original puede usar \`event.composedPath()\`.
- **Seguridad**: Shadow DOM no es un sandbox. El código de la página puede leer y modificar el \`window\` que usa el widget.

Un punto de partida para el primer elemento de la lista, con el reset en el contenedor:

${SNIPPET.rootReset}

## Cuándo usar Shadow DOM

Shadow DOM fue la elección correcta porque el widget necesitaba aislamiento de estilos **y** acceso al entorno de JavaScript de la página. Los criterios que uso hoy:

- **Usa Shadow DOM** cuando tu código es confiable, se ejecuta en la página de otra persona y necesita hablar con ella de forma directa.
- **Usa un iframe** cuando el contenido no es confiable, cuando necesitas una frontera de seguridad o cuando el widget es lo bastante autónomo para vivir solo de mensajes.
- **Usa CSS con ámbito**, como CSS Modules o prefijos de clase, cuando controlas la página y solo quieres evitar colisiones de nombres.

## Reflexiones finales

Este problema parecía una cuestión de CSS, pero era una cuestión de fronteras: qué debía compartir el widget con la página y qué debía quedar fuera. Shadow DOM funcionó porque pone la frontera exactamente donde la necesitaba, en el DOM y en los estilos, y deja el JavaScript del mismo lado.

**Antes de elegir una herramienta de aislamiento, conviene listar qué debe quedar aislado y qué debe seguir compartido.** La respuesta suele señalar la herramienta.

## Referencias

- [Using shadow DOM (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM): los conceptos de host, shadow root y encapsulamiento de estilos.
- [Element.attachShadow() (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Element/attachShadow): los modos \`open\` y \`closed\` y los elementos que aceptan una shadow root.
- [all (MDN)](https://developer.mozilla.org/en-US/docs/Web/CSS/all): la propiedad que reinicia todas las demás a la vez, excepto las variables CSS.
- [Event.composedPath() (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Event/composedPath): cómo recuperar el elemento original de un evento redirigido.
- [Window.postMessage() (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage): la comunicación entre ventanas que exigiría un iframe.
- [Theme app extensions: configuration (Shopify)](https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration): los app embed blocks, el \`target\` y la carga de JavaScript y CSS.
- [createRoot (React)](https://react.dev/reference/react-dom/client/createRoot): cómo montar una raíz React en un elemento del DOM.
- [useInsertionEffect (React)](https://react.dev/reference/react/useInsertionEffect): el hook pensado para insertar estilos.
- [Changes to event delegation (React 17)](https://legacy.reactjs.org/blog/2020/08/10/react-v17-rc.html#changes-to-event-delegation): por qué los eventos de React funcionan dentro de una shadow root.
- [Disabling CSS injection into the page (Vite)](https://vite.dev/guide/features#disabling-css-injection-into-the-page): el sufijo \`?inline\`, que importa el CSS como string.
`;
