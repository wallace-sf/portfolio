import { ID, loc } from '../../../seeders';
import { content as enUS } from './en-US';
import { content as ptBR } from './pt-BR';
import { content as es } from './es';
import { FIGURE } from './figures';

import type { BlogPostSeed } from '../types';

export const shadowDomReactWidget: BlogPostSeed = {
  id: ID.blogPosts.shadowDomReactWidget,
  slug: 'shadow-dom-react-widget-shopify',
  title: loc(
    'Shadow DOM in practice: isolating a React widget from Shopify theme CSS',
    'Shadow DOM na prática: isolando um widget React do CSS dos temas da Shopify',
    'Shadow DOM en la práctica: aislando un widget React del CSS de los temas de Shopify',
  ),
  description: loc(
    "How I kept storefront themes' CSS away from an embedded React widget while it kept access to Shopify's JavaScript environment, why I chose Shadow DOM over an iframe, and what Shadow DOM doesn't isolate.",
    'Como protegi um widget React embutido do CSS dos temas das lojas sem perder o acesso ao ambiente de JavaScript da Shopify, por que escolhi o Shadow DOM em vez de um iframe e o que o Shadow DOM não isola.',
    'Cómo protegí un widget React embebido del CSS de los temas de las tiendas sin perder el acceso al entorno de JavaScript de Shopify, por qué elegí Shadow DOM en lugar de un iframe y lo que Shadow DOM no aísla.',
  ),
  content: loc(enUS, ptBR, es),
  tags: ['shadow-dom', 'react', 'css', 'shopify', 'case-study'],
  // Provisional: the text is still a draft; the final date is set on publish.
  publishedAt: new Date('2026-12-09T00:00:00Z'),
  featured: true,
  coverImage: {
    url: FIGURE.cover,
    alt: loc(
      'Cover reading "Shadow DOM: Isolating a React widget from Shopify theme CSS" beside a storefront window whose React widget sits inside a dashed shadow root boundary, with theme.css blocked and window.Shopify allowed',
      'Capa com o título em inglês "Shadow DOM: Isolating a React widget from Shopify theme CSS" ao lado de uma janela de loja cujo widget React fica dentro de uma fronteira tracejada de shadow root, com theme.css bloqueado e window.Shopify liberado',
      'Portada con el título en inglés "Shadow DOM: Isolating a React widget from Shopify theme CSS" junto a una ventana de tienda cuyo widget React queda dentro de una frontera discontinua de shadow root, con theme.css bloqueado y window.Shopify permitido',
    ),
  },
  thumbnailImage: {
    url: FIGURE.thumbnail,
    alt: loc(
      '"Shadow DOM" beside a storefront window with a React widget inside a shadow root, theme.css blocked and window.Shopify allowed',
      'Título "Shadow DOM" ao lado de uma janela de loja com um widget React dentro de uma shadow root, theme.css bloqueado e window.Shopify liberado',
      'Título "Shadow DOM" junto a una ventana de tienda con un widget React dentro de una shadow root, theme.css bloqueado y window.Shopify permitido',
    ),
  },
};
