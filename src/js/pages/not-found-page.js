/**
 * @file Página 404 (rota não encontrada) na identidade visual de xilogravura do Litoral do Paraná.
 */

import { clearNode, el } from '../utils/dom.js';
import { SITE_NAME, updateSeo } from '../utils/seo.js';

/**
 * Monta ou hidrata a página de rota não encontrada.
 *
 * @param {object} options
 * @param {HTMLElement} options.container
 * @param {string} options.path
 * @param {Array<Record<string, unknown>>} [options.municipios=[]]
 * @returns {{
 *   type: 'not-found',
 *   announcement: string,
 *   focusTarget: string,
 *   destroy: () => void
 * }}
 */
export function mountNotFoundPage({ container, path, municipios = [] }) {
  const isHydrating = container.dataset.prerenderedRoute === '/404';
  delete container.dataset.prerenderedRoute;

  if (!isHydrating) {
    delete container.dataset.prerenderedRoute;
    clearNode(container);

    const cityLinks = municipios.map((municipio) =>
      el(
        'a',
        {
          href: `/${municipio.slug}`,
          className:
            'px-3 py-1.5 rounded-xl bg-cream-dark hover:bg-ochre text-ink border-2 border-ink font-nav-clean text-xs font-extrabold transition-colors'
        },
        `${municipio.id} — ${municipio.nome}`
      )
    );

    const card = el(
      'section',
      {
        className:
          'max-w-2xl w-full mx-auto card-gravura-cream p-6 sm:p-10 text-center surface-light'
      },
      el('span', { className: 'tag-gravura tag-coral-ui mb-4' }, 'Erro 404'),
      el(
        'h1',
        {
          id: 'not-found-titulo',
          tabindex: '-1',
          className: 'font-editorial text-3xl sm:text-4xl font-extrabold text-ink mb-3'
        },
        'Território não encontrado'
      ),
      el(
        'p',
        { className: 'text-sm sm:text-base text-ink/85 leading-relaxed mb-2' },
        'Não encontramos o endereço solicitado no guia do Litoral do Paraná:'
      ),
      el(
        'p',
        {
          className:
            'inline-block px-3 py-1 rounded-lg bg-cream-dark border border-ink/25 font-mono text-xs sm:text-sm text-forest mb-6 break-all'
        },
        path || '/'
      ),
      el(
        'div',
        { className: 'mb-8' },
        el(
          'a',
          {
            href: '/',
            className: 'btn-gravura btn-gravura-primary text-sm'
          },
          '← Voltar ao Mapa Interativo'
        )
      ),
      cityLinks.length > 0
        ? el(
            'div',
            { className: 'pt-6 border-t-2 border-ink/15' },
            el(
              'p',
              {
                className:
                  'font-nav-clean text-xs font-extrabold uppercase tracking-wider text-forest mb-3'
              },
              'Ou escolha um dos 7 municípios'
            ),
            el('div', { className: 'flex flex-wrap justify-center gap-2' }, ...cityLinks)
          )
        : null
    );

    const wrapper = el(
      'div',
      {
        className:
          'flex-1 flex items-center justify-center bg-forest textura-organica py-12 px-4 sm:px-6 lg:px-8 animate-view'
      },
      card
    );

    container.appendChild(wrapper);
  }

  const title = `Página não encontrada — ${SITE_NAME}`;
  updateSeo({
    title,
    description:
      'O endereço solicitado não foi encontrado. Volte ao mapa interativo para explorar os 7 municípios do Litoral do Paraná.',
    path: path || '/404',
    siteUrl: window.location.origin,
    robots: 'noindex, follow',
    jsonLd: null
  });

  return {
    type: 'not-found',
    announcement: title,
    focusTarget: '#conteudo-principal',
    destroy() {}
  };
}
