import { SNIPPET } from './snippets';

export const content = `When you build a web application, you usually control the HTML, CSS and JavaScript of the whole page. An embedded widget is different: it runs inside someone else's page, next to styles and scripts you didn't write and can't change.

That was my situation while working on [BUYR](/en-US/projects/buyr-shopify-app), a Shopify app for offer negotiation. One piece of the product was a React widget shown on the stores' storefronts. In this post, I explain how I used Shadow DOM to protect that widget from theme CSS, and what I learned about the limits of that protection.

## The problem: one widget, many themes

A Shopify store is built on a theme, and every theme brings its own CSS. Some themes are simple, close to Shopify's reference themes, and others carry lots of global rules: element selectors such as \`button\`, \`input\` and \`h2\`, aggressive resets, typography set on \`body\` and highly specific styles.

The widget had to work in any of those stores. During testing, I noticed that theme CSS affected the widget's interface: rules written for the store ended up applying to the app's elements too. And since each theme has different rules, the problem changed from store to store. Fixing one theme at a time didn't scale.

## The constraint: isolate the CSS without isolating the JavaScript

The obvious solution would be to put the widget in an environment completely separate from the page. But there was a second requirement: the widget needed access to the global \`window.Shopify\` object, which the store itself defines and which exposes information about the storefront's environment.

In other words, I needed two things that seem opposed:

- **isolate the styles**, so theme CSS couldn't reach the widget;
- **share the JavaScript**, so the widget could still see the store's \`window\`.

Shadow DOM solves exactly that combination.

## What Shadow DOM is

Shadow DOM lets you attach a separate DOM tree, with its own style scope, to an ordinary element. Three concepts are enough to follow the rest of the post:

- **Shadow host**: the ordinary page element that receives the separate tree (in our case, a \`div\`).
- **Shadow root**: the root of that separate tree, created with \`attachShadow()\`. Everything the widget renders lives under it.
- **Encapsulation**: the page's CSS selectors don't reach the elements inside the shadow root, and the styles inside don't leak out to the page.

${SNIPPET.attachShadow}

\`attachShadow()\` takes a \`mode\`. In \`open\` mode, page code can reach the shadow root through \`host.shadowRoot\`; in \`closed\` mode, that property returns \`null\`. MDN warns that \`closed\` mode shouldn't be treated as a strong security mechanism, because there are ways around it, such as browser extensions.

Notice the last comment in the example: encapsulation applies to **selectors**, not to **inheritance**. I come back to this at the end of the post, because it's the main difference between what Shadow DOM promises and what it actually delivers.

## The solution: Liquid, Shadow DOM and React

The integration had three layers: Liquid put an element on the page, JavaScript turned that element into a shadow host and React rendered the widget inside the shadow root.

~~~mermaid
flowchart TD
  page["Store page"] --> host["Shadow host inserted by Liquid"]
  host --> root["Shadow root (mode: open)"]
  root --> styles["Widget styles in style tags"]
  root --> app["React tree (createRoot)"]
  theme["Theme CSS"] -- "selectors don't cross" --x root
  theme -. "inherited properties cross" .-> host
  app -- "same window" --> shopify["window.Shopify"]
~~~

### The host element

At BUYR, I used Liquid, the template language of Shopify themes, to insert into the store's \`body\` the element where the widget would be mounted. I don't remember exactly how I did that insertion. Today, the approach Shopify recommends is an **app embed block** in a theme app extension: the merchant turns the block on in the theme editor, without editing code, and Shopify injects the content before the closing \`body\` tag.

${SNIPPET.appEmbed}

The \`javascript\` key makes Shopify load the widget's script with a \`<script async>\` tag in the \`head\`. The \`stylesheet\` key would do the same with a CSS file, but it would stay on the page, **outside** the shadow root, and wouldn't reach the widget. That's why the CSS has to be brought inside some other way.

### Mounting React inside the shadow root

The script finds the host, creates the shadow root and mounts React in a container inside it:

${SNIPPET.mount}

I prefer mounting React in a \`div\` inside the shadow root rather than on the shadow root itself: the \`createRoot\` documentation asks for a DOM element, and a \`div\` meets that without ambiguity. Since React 17, events are registered on the root container instead of the \`document\`, so React's handlers work normally inside the shadow root.

### Bringing the CSS inside

At BUYR, each component had its own SASS file. The compiled CSS came in as a string, and a hook injected it into a \`<style>\` tag inside the shadow root. A simplified version of the pattern:

${SNIPPET.useStyleSheet}

And a component that uses the hook. With Vite, the \`?inline\` suffix imports the compiled CSS as a string without injecting it into the page:

${SNIPPET.component}

\`useInsertionEffect\` exists precisely for inserting styles, and it runs before layout effects; the \`id\` avoids duplicating the tag when the component appears several times. Another option would be \`adoptedStyleSheets\` with stylesheets constructed in JavaScript, which the browser parses only once.

## Accessing window.Shopify

This is what made Shadow DOM the right choice: it creates a separate DOM tree, but it does **not** create a separate JavaScript environment. The widget runs in the store's \`window\`, so it reads \`window.Shopify\` like any other script on the page.

${SNIPPET.shopify}

I used \`open\` mode. One clarification, because this is a common mix-up: the mode has nothing to do with that access. It only decides whether code **outside** can reach the shadow root through \`host.shadowRoot\`. Code **inside** sees the page's \`window\` in either mode.

I also treat the object as optional and unknown: the store defines it, not the widget, so the code shouldn't break if it isn't there.

## Why not an iframe?

Before Shadow DOM, I considered an iframe. It offers much stronger isolation: a document of its own, with its own CSS and JavaScript. I dropped the idea because all communication with the page, including reading \`window.Shopify\`, would have to go through \`postMessage\`.

| Criterion | Shadow DOM | iframe |
|---|---|---|
| Page CSS selectors | Don't reach the widget | Don't reach the widget |
| Inherited CSS properties | Cross the host | Don't cross |
| JavaScript environment | The page's | Its own \`window\` |
| Access to \`window.Shopify\` | Direct | Through messages (\`postMessage\`) |
| Size and positioning | Follows the page layout | Fixed area; dynamic height means measuring and telling the page |
| Security boundary | No | Yes, between different origins |

\`postMessage\` isn't a problem in itself, but it calls for a protocol: asynchronous messages, serialized data, origin checks and state kept in sync in both directions. A same-origin iframe could even read the page's \`window\` directly, but then the main reason to use an iframe, isolation, weakens too.

For a widget that needed to talk to the page all the time, that cost didn't pay off. If I were embedding third-party content I don't trust, the answer would be different: that's where an iframe is the right tool.

## How I validated it

I tested the widget on reference themes recommended by Shopify and on more complex store themes with more global rules. The CSS conflicts I found in those tests were resolved with the solution described here: after Shadow DOM, the themes no longer affected the widget.

If I were putting that checklist together today, I'd check on each theme:

- **typography**: the widget's font, size and line height;
- **form elements**: buttons and fields, which themes often style globally;
- **overlays**: modals and menus, with their \`z-index\` relative to the theme;
- **responsiveness**: the widget at the theme's widths;
- **theme editor**: the widget with the block turned on and off in the editor.

## What Shadow DOM doesn't isolate

Shadow DOM blocks selectors, but it doesn't turn the widget into an island. None of the points below caused problems at BUYR, but they apply to any widget in this situation and explain why a different theme can still surprise you:

- **Inherited properties** such as \`font-family\`, \`color\` and \`line-height\` pass from the host into the shadow root. An \`all: initial\` on the widget's container cuts that inheritance off. It has to be on the container, not in a \`:host\` rule: the host is part of the page, and theme rules that match it win over \`:host\`.
- **CSS variables** are inherited too, and \`all\` doesn't reset them. That can be useful for exposing tokens on purpose, but the theme may define a variable with the same name.
- **\`rem\` units** follow the font size of the store's \`<html>\`. If the theme changes that value, everything that uses \`rem\` changes with it.
- **Fonts**: \`@font-face\` declarations inside a shadow root don't work consistently across browsers. The safest path is to declare the font in the document.
- **Portals and overlays**: libraries that render modals and tooltips into \`document.body\` take those elements out of the shadow root and its styles. Many accept a container; point it at an element inside the shadow root.
- **Third-party libraries**: CSS-in-JS libraries usually inject styles into the document's \`head\`. Inside a shadow root, they need to be configured to inject in the right place.
- **Events**: a page listener that receives an event coming from the widget sees the host as \`event.target\`. Code that needs the original element can use \`event.composedPath()\`.
- **Security**: Shadow DOM isn't a sandbox. Page code can read and change the \`window\` the widget uses.

A starting point for the first item on the list, with the reset on the container:

${SNIPPET.rootReset}

## When to use Shadow DOM

Shadow DOM was the right choice because the widget needed style isolation **and** access to the page's JavaScript environment. The criteria I use today:

- **Use Shadow DOM** when your code is trusted, runs on someone else's page and needs to talk to it directly.
- **Use an iframe** when the content isn't trusted, when you need a security boundary or when the widget is self-contained enough to live on messages alone.
- **Use scoped CSS**, such as CSS Modules or class prefixes, when you control the page and only want to avoid name collisions.

## Final thoughts

This problem looked like a CSS issue, but it was really about boundaries: what the widget should share with the page and what should stay out. Shadow DOM worked because it puts the boundary exactly where I needed it, around the DOM and the styles, while the JavaScript stays on the same side.

**Before choosing an isolation tool, list what needs to stay isolated and what needs to stay shared.** The answer usually points to the tool.

## References

- [Using shadow DOM (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM): the concepts of host, shadow root and style encapsulation.
- [Element.attachShadow() (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Element/attachShadow): the \`open\` and \`closed\` modes and which elements accept a shadow root.
- [all (MDN)](https://developer.mozilla.org/en-US/docs/Web/CSS/all): the property that resets all others at once, except CSS variables.
- [Event.composedPath() (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Event/composedPath): how to recover the original element of a retargeted event.
- [Window.postMessage() (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage): the cross-window communication an iframe would require.
- [Theme app extensions: configuration (Shopify)](https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration): app embed blocks, \`target\` and how JavaScript and CSS are loaded.
- [createRoot (React)](https://react.dev/reference/react-dom/client/createRoot): how to mount a React root on a DOM element.
- [useInsertionEffect (React)](https://react.dev/reference/react/useInsertionEffect): the hook meant for inserting styles.
- [Changes to event delegation (React 17)](https://legacy.reactjs.org/blog/2020/08/10/react-v17-rc.html#changes-to-event-delegation): why React events work inside a shadow root.
- [Disabling CSS injection into the page (Vite)](https://vite.dev/guide/features#disabling-css-injection-into-the-page): the \`?inline\` suffix, which imports CSS as a string.
`;
