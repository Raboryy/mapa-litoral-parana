# Mapa Interativo do Litoral do Paraná

Portal turístico interativo em **Single-Page Application (SPA)** sobre os **7 municípios do Litoral do Paraná** (`Paranaguá`, `Guaratuba`, `Matinhos`, `Pontal do Paraná`, `Morretes`, `Antonina` e `Guaraqueçaba`), construído em **JavaScript Vanilla (ES Modules)**, **Tailwind CSS v3** e **pré-renderização estática das 43 rotas** (**36 URLs canônicas** no `sitemap.xml`) — sem frameworks de runtime.

---

## Requisitos e Instalação

- **Node.js `>= 18.18.0`** (recomendado LTS 20/22/24).

> **Nota para Windows PowerShell:** se o sistema bloquear `npm` com erro de política de execução (`npm.ps1 não pode ser carregado`), utilize **`npm.cmd`** no lugar de `npm` (e `npx.cmd` no lugar de `npx`) em todos os comandos abaixo.

```powershell
npm.cmd install
```

---

## Comandos Principais

| Comando | O que faz |
| :--- | :--- |
| `npm.cmd run css:build` | Compila `src/css/main.css` em `dist/assets/styles.css` (necessário antes do primeiro `dev`). |
| `npm.cmd run css:dev` | Compila CSS em modo `--watch` durante desenvolvimento. |
| `npm.cmd run dev` | Sobe o servidor local (`http://127.0.0.1:3000`) com mapeamento `/data`, `/assets`, `/js` e fallback SPA. |
| `npm.cmd run build` | Gera a pasta `dist/` pronta para produção: CSS com hash, JS minificado com `esbuild` (mantendo ES Modules em `/js/*` + `modulepreload`), cópia de dados/assets, **43 rotas pré-renderizadas** (`/` + 7× `/:municipio` + 35× `/:municipio/:aba`), `404.html`, `sitemap.xml` (**36 URLs canônicas**) e `robots.txt`. |
| `npm.cmd run lint` | Executa ESLint v9 em `src/` e `scripts/`. |
| `npm.cmd run format` | Formata `src/`, `scripts/` e `index.html` com Prettier. |
| `npm.cmd run format:check` | Verifica conformidade de formatação sem alterar arquivos. |

---

## Como Testar o Build (`/dist`) Localmente

1. Gere o build completo:
   ```powershell
   npm.cmd run build
   ```
2. Sirva a pasta `dist/` com qualquer servidor estático (por exemplo, `npx.cmd serve dist -l 4173`) ou via servidor rápido em Node e abra no navegador:
   - `http://127.0.0.1:4173/` (Home pré-renderizada com hidratação sem flicker)
   - `http://127.0.0.1:4173/pontal-do-parana` (Município pré-renderizado)
   - `http://127.0.0.1:4173/pontal-do-parana/roteiros` (Aba pré-renderizada)
   - `http://127.0.0.1:4173/sitemap.xml` (**36 URLs canônicas**: `/` + 35× `/:municipio/:aba`; as rotas `/:municipio` declaram `<link rel="canonical">` para `/:municipio/historia`) e `http://127.0.0.1:4173/robots.txt`

---

## Configurar `SITE_URL` e Deploy na Vercel

O `scripts/build.mjs` lê `process.env.SITE_URL` para gerar `<link rel="canonical">`, `og:url`, `og:image`, JSON-LD, `sitemap.xml` e `robots.txt`. Quando não definido, usa o fallback `https://litoral-parana.vercel.app`.

- **No PowerShell (build local com domínio próprio):**
  ```powershell
  $env:SITE_URL="https://seu-dominio.com.br"; npm.cmd run build
  ```
- **No Bash / Linux / macOS:**
  ```bash
  SITE_URL="https://seu-dominio.com.br" npm run build
  ```
- **Na Vercel:**
  1. Conecte o repositório na Vercel (o `vercel.json` já define `buildCommand: "npm run build"` e `outputDirectory: "dist"`).
  2. Em **Settings → Environment Variables**, adicione `SITE_URL` com o domínio de produção (sem barra final, ex.: `https://litoral-parana.vercel.app`).
  3. Faça o deploy. O [vercel.json](./vercel.json) já aplica:
     - `cleanUrls: true` para servir as 43 páginas pré-renderizadas diretamente (`/:municipio` e `/:municipio/:aba`).
     - Rewrite SPA apenas para rotas que não existam em disco e não sejam `/assets/*`, `/data/*` ou `/js/*`.
     - Cache imutável (`max-age=31536000, immutable`) para `/assets/*` (CSS com hash).
     - Headers de segurança (`X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options`, `Permissions-Policy`) e **CSP estrita sem `'unsafe-inline'` em `script-src` nem em `style-src`**, permitindo Google Fonts, `i.ytimg.com`, `data:` (fallback SVG local) e `youtube-nocookie.com`.

---

## Acessibilidade e `prefers-reduced-motion`

- O mapa da Home possui um **ciclo automático de destaque** (iniciando em `4 — Pontal do Paraná`, intervalo centralizado em `INITIAL_MAP_HIGHLIGHT_ID` e `SPOTLIGHT_CYCLE_INTERVAL_MS` em `src/js/state.js`).
- Por design acessível (WCAG 2.2), **quando o sistema operacional ou navegador está com `prefers-reduced-motion: reduce` ativo** (por exemplo, *"Efeitos de animação"* desativados no Windows), o ciclo automático **não inicia** e o botão **Pausar/Retomar rotação** no Spotlight exibe o estado pausado (`aria-pressed="true"`).
- Para testar o ciclo automático mesmo com animações desativadas no sistema, abra o DevTools (`Ctrl + Shift + P`) e execute **`Emulate CSS prefers-reduced-motion: no-preference`**.
- O usuário também pode pausar/retomar manualmente pelo botão discreto **Pausar rotação / Retomar rotação** (WCAG 2.2.2) ao lado das setas `< >` do Spotlight. Hover/foco no mapa ou na lista pausam temporariamente e retomam ao sair; clicar em `< >` ou tocar em um território (`pointerType === 'touch'`) para o ciclo definitivamente.

---

## Estrutura de Pastas

```text
.
├── index.html                  # Shell HTML da SPA (dev e base do build)
├── package.json                # Scripts e devDependencies (zero dependencies de runtime)
├── tailwind.config.js          # Paleta orgânica da Mata Atlântica e sombras sólidas
├── eslint.config.js            # ESLint v9 (browser em src/js, node em scripts)
├── vercel.json                 # Rewrites SPA, cache imutável e CSP
├── public/
│   ├── favicon.svg             # Favicon vetorial
│   ├── og-cover.png            # Imagem Open Graph rasterizada (1200×630) usada em og:image / twitter:image
│   └── og-cover.svg            # Fonte vetorial editável da capa Open Graph
├── scripts/
│   ├── dev-server.mjs          # Servidor HTTP local zero-deps (/data, /assets, /js)
│   └── build.mjs               # Build de produção + pré-renderização das 43 rotas
├── src/
│   ├── css/
│   │   ├── main.css            # Ponto de entrada Tailwind v3
│   │   ├── tokens.css          # Variáveis CSS da paleta e tipografia
│   │   ├── base.css            # Tipografia base, foco AA, skip link e reduced-motion
│   │   └── components.css      # Cards gravura, botões, tags, mapa SVG e tooltip
│   ├── data/
│   │   ├── abas.json           # Catálogo das 5 abas temáticas
│   │   ├── geometria-mapa.json # Paths SVG, rótulos cartográficos e marcadores
│   │   ├── municipios-index.json # Metadados dos 7 municípios (cores, vídeo, resumo)
│   │   └── municipios/*.json   # Conteúdo detalhado no schema unificado (7 arquivos)
│   └── js/
│       ├── main.js             # Bootstrap, roteamento e controle de concorrência
│       ├── router.js           # History API, delegação única de links e scroll
│       ├── state.js            # Store reativo (Object.is) e constantes do mapa
│       ├── components/         # mapa-svg, spotlight, lista-cidades, tabs-municipio, video-facade
│       ├── pages/              # home-page, municipio-page, not-found-page
│       └── utils/              # dom, a11y, data-loader, seo
└── legacy/
    └── index.legacy.html       # Monólito anterior preservado apenas para referência (fora do build)
```

---

## Como Manter e Expandir Conteúdo

### Adicionar ou editar um município
1. Adicione a entrada do município em `src/data/municipios-index.json` (com `id`, `slug`, `nome`, `corMapa`, `corUi`, `textoClaroUi`, `focoEscuro`, `coordenadas` e `videoYoutube`).
   - **Atenção ao contraste AA:** sobre Terracota (`#F25C05`), use sempre `textoClaroUi: false` (texto `#11241B`); em fundos claros (`#F25C05`, `#F7C318`, `#B8D935`), use `focoEscuro: true`.
2. Adicione a geometria vetorial correspondente (`id`, `slug`, `marcador`, `paths`) em `src/data/geometria-mapa.json`.
3. Crie `src/data/municipios/<slug>.json` seguindo o mesmo schema unificado (`historia`, `gastronomia`, `roteiros`, `guias`, `ajuda`). Seções opcionais vazias (`diretorio: []`, `eventos: []`) são ocultadas automaticamente pelo template.
4. Rode `npm.cmd run format:check`, `npm.cmd run lint` e `npm.cmd run build` — o build pré-renderizará automaticamente as novas rotas e atualizará `sitemap.xml`.

### Adicionar uma nova aba temática
1. Cadastre o objeto `{ slug, label, tituloSeo, descricaoSeo, icone }` em `src/data/abas.json`.
2. Adicione o campo correspondente em cada `src/data/municipios/*.json`.
3. Adicione o respectivo `case '<slug>':` em `buildTabPanel()` (`src/js/pages/municipio-page.js`) e em `renderPrerenderedTabPanel()` (`scripts/build.mjs`).
4. Rode `npm.cmd run lint` e `npm.cmd run build`.

### Trocar ou adicionar um vídeo do YouTube
1. Abra `src/data/municipios-index.json`, localize o município e atualize o objeto `videoYoutube`:
   ```json
   "videoYoutube": {
     "id": "ID_DO_VIDEO_YOUTUBE",
     "titulo": "Conheça <Município>",
     "labelMinimizado": "Ver vídeo de <Município>",
     "descricao": "Descrição curta do vídeo."
   }
   ```
2. A miniatura WebP (`mqdefault.webp`), o fallback SVG local e o embed sob demanda (`youtube-nocookie.com`) são montados automaticamente pelo `video-facade.js`.
