/**
 * The post's code examples, shared by every locale so the three versions show
 * the same code. They are original and illustrative, not BUYR source code.
 * `~~~` fences keep the template literals free of escaped backticks.
 */
export const SNIPPET = {
  attachShadow: `~~~js
const host = document.createElement('div');
document.body.append(host);

const shadowRoot = host.attachShadow({ mode: 'open' });
shadowRoot.innerHTML = '<p class="title">Inside the shadow root</p>';

// A page rule such as .title { color: red } does not match this <p>.
// Inherited properties, such as the body's font-family, still reach it.
~~~`,

  appEmbed: `~~~liquid
{% comment %} extensions/widget/blocks/widget-embed.liquid {% endcomment %}
<div id="shadow-widget-host"></div>

{% schema %}
{
  "name": "Shadow widget",
  "target": "body",
  "javascript": "widget.js",
  "settings": []
}
{% endschema %}
~~~`,

  mount: `~~~tsx
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { ShadowRootProvider } from './shadow-root';

function mount() {
  const host = document.getElementById('shadow-widget-host');
  if (!host || host.shadowRoot) return; // not on this page, or already mounted

  const shadowRoot = host.attachShadow({ mode: 'open' });
  const container = document.createElement('div');
  container.className = 'widget-root';
  shadowRoot.append(container);

  createRoot(container).render(
    <ShadowRootProvider value={shadowRoot}>
      <App />
    </ShadowRootProvider>,
  );
}

// The script loads with async, so the host may not be parsed yet.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mount, { once: true });
} else {
  mount();
}
~~~`,

  useStyleSheet: `~~~tsx
import { createContext, useContext, useInsertionEffect } from 'react';

const ShadowRootContext = createContext<ShadowRoot | null>(null);
export const ShadowRootProvider = ShadowRootContext.Provider;
export const useShadowRoot = () => useContext(ShadowRootContext);

/** Adds a component's CSS to the shadow root once, however often it renders. */
export function useStyleSheet(id: string, css: string) {
  const root = useShadowRoot();

  useInsertionEffect(() => {
    if (!root || root.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = css;
    root.append(style);
  }, [root, id, css]);
}
~~~`,

  component: `~~~tsx
import { useStyleSheet } from './shadow-root';
import css from './WidgetCard.scss?inline'; // compiled CSS, as a string

export function WidgetCard({ title }: { title: string }) {
  useStyleSheet('widget-card', css);
  return <section className="widget-card">{title}</section>;
}
~~~`,

  shopify: `~~~tsx
declare global {
  interface Window {
    Shopify?: unknown; // set by the storefront, not by the widget
  }
}

export function useShopifyGlobal() {
  // Same window as the storefront: the shadow root changes the DOM tree,
  // not the JavaScript environment. Open or closed, this line works.
  return typeof window.Shopify === 'object' ? window.Shopify : null;
}
~~~`,

  rootReset: `~~~scss
// On the container, not on :host: page rules that match the host win over :host.
.widget-root {
  all: initial; // stops inherited properties coming from the theme
  display: block;
  font-family: system-ui, sans-serif;
  font-size: 16px; // rem still follows the theme's <html> font size
  line-height: 1.5;
  color: #1f2328;
}
~~~`,
} as const;
