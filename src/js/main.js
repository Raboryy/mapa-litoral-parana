/**
 * @file Ponto de entrada da SPA do Mapa Interativo do Litoral do Paraná.
 * Carrega os dados iniciais, inicializa o roteador History API, gerencia transições
 * concorrentes com AbortController e preserva HTML pré-renderizado na primeira carga.
 */

import { setState } from './state.js';
import { createRouter } from './router.js';
import {
  isAbortError,
  loadBootstrapData,
  loadGeometriaMapa,
  loadMunicipio,
  renderLoadError
} from './utils/data-loader.js';
import { mountHomePage } from './pages/home-page.js';
import { mountMunicipioPage } from './pages/municipio-page.js';
import { mountNotFoundPage } from './pages/not-found-page.js';

/**
 * Sincroniza a visibilidade do botão "Mapa" no cabeçalho conforme a rota ativa.
 *
 * @param {HTMLElement | null} backLink
 * @param {boolean} show
 */
function toggleHeaderBackLink(backLink, show) {
  if (!backLink) return;
  backLink.classList.toggle('hidden', !show);
  backLink.classList.toggle('inline-flex', show);
}

/**
 * Inicializa a aplicação principal.
 */
async function bootstrap() {
  const mainEl = document.getElementById('conteudo-principal');
  if (!(mainEl instanceof HTMLElement)) {
    return;
  }

  const headerBackLink = document.getElementById('btn-header-voltar');

  let municipios;
  let abas;
  let geometria;

  try {
    setState({ carregando: true, erro: null });
    const [bootstrapData, geometriaData] = await Promise.all([
      loadBootstrapData(),
      loadGeometriaMapa()
    ]);
    municipios = bootstrapData.municipios;
    abas = bootstrapData.abas;
    geometria = geometriaData;
    setState({ municipios, abas, carregando: false, erro: null });
  } catch (error) {
    console.error('Erro ao inicializar dados do portal:', error);
    setState({ carregando: false, erro: 'Falha ao carregar os dados iniciais do portal.' });
    renderLoadError(mainEl, {
      titulo: 'Não foi possível iniciar o mapa',
      mensagem:
        'Houve uma falha ao carregar os dados dos municípios. Tente novamente em instantes.',
      onRetry: () => {
        void bootstrap();
      }
    });
    return;
  }

  /** @type {{ type: string, slug?: string, updateTab?: Function, destroy: () => void } | null} */
  let activePage = null;

  function destroyActivePage() {
    if (!activePage) return;
    activePage.destroy();
    activePage = null;
  }

  const router = createRouter({
    validMunicipios: municipios.map((m) => String(m.slug)),
    validAbas: abas.map((a) => String(a.slug)),
    async onRoute({ route, signal }) {
      setState({ route, erro: null });
      toggleHeaderBackLink(headerBackLink, route.name !== 'home');

      if (route.name === 'home') {
        destroyActivePage();
        activePage = mountHomePage({
          container: mainEl,
          geometria,
          municipios,
          router
        });
        return {
          announcement: activePage.announcement,
          focusTarget: activePage.focusTarget
        };
      }

      if (route.name === 'municipio' && route.municipioSlug && route.abaSlug) {
        const municipioMeta = municipios.find((m) => m.slug === route.municipioSlug);

        if (!municipioMeta) {
          destroyActivePage();
          activePage = mountNotFoundPage({ container: mainEl, path: route.path, municipios });
          return {
            announcement: activePage.announcement,
            focusTarget: activePage.focusTarget
          };
        }

        // Troca apenas de aba dentro do mesmo município: mantém foco na aba e anuncia o nome da aba
        if (
          activePage &&
          activePage.type === 'municipio' &&
          activePage.slug === route.municipioSlug &&
          typeof activePage.updateTab === 'function'
        ) {
          const { announcement } = activePage.updateTab(route.abaSlug, {
            focusTab: false,
            isDefaultAba: route.isDefaultAba
          });
          return {
            focusMain: false,
            announcement
          };
        }

        setState('carregando', true);
        let municipioData;
        try {
          municipioData = await loadMunicipio(route.municipioSlug, { signal });
        } catch (error) {
          if (isAbortError(error)) {
            return { focusMain: false, announcement: false };
          }
          console.error(`Erro ao carregar município ${route.municipioSlug}:`, error);
          setState({ carregando: false, erro: `Não foi possível carregar ${municipioMeta.nome}.` });
          destroyActivePage();
          renderLoadError(mainEl, {
            titulo: `Não foi possível carregar ${municipioMeta.nome}`,
            mensagem:
              'Verifique sua conexão e clique em "Tentar de novo" para recarregar as informações deste destino.',
            onRetry: () => {
              void router.reload();
            }
          });
          return {
            announcement: `Erro ao carregar ${municipioMeta.nome}`,
            focusTarget: '#conteudo-principal'
          };
        }

        if (signal.aborted) {
          return { focusMain: false, announcement: false };
        }

        setState('carregando', false);
        destroyActivePage();

        activePage = mountMunicipioPage({
          container: mainEl,
          geometria,
          municipios,
          abas,
          municipioMeta,
          municipioData,
          abaSlug: route.abaSlug,
          isDefaultAba: route.isDefaultAba,
          router
        });

        return {
          announcement: activePage.announcement,
          focusTarget: activePage.focusTarget
        };
      }

      destroyActivePage();
      activePage = mountNotFoundPage({
        container: mainEl,
        path: route.path,
        municipios
      });

      return {
        announcement: activePage.announcement,
        focusTarget: activePage.focusTarget
      };
    }
  });

  await router.start();
}

void bootstrap();
