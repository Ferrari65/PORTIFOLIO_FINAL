# Portfólio Yasmin Ferrari: Ateliê Vivo

React, TypeScript e Vite. GSAP (ScrollTrigger e SplitText) e Lenis no scroll, Motion nos
componentes de interface, Canvas para os materiais e a pintura.

## Executar

Requer Node.js 20 ou superior.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # versão de produção em dist/
npm run preview   # serve dist/ em http://localhost:4173
```

## Editar o conteúdo

Tudo está em **`src/content/site.ts`**. Campos vazios não aparecem.

| Quero | Como |
|---|---|
| Mostrar e-mail e LinkedIn | preencher `profile.links.email` e `linkedin` |
| Mostrar "Baixar currículo" | PDF em `public/curriculo.pdf` e `cv: '/curriculo.pdf'` |
| Completar um projeto | `status`, `problem`, `solution`, `contribution`, `result`, `images` |
| Adicionar projeto | novo objeto em `projects`; `featured: true` vira quadro |
| Pintura de um projeto novo | função em `src/materials/paintings.ts` com o mesmo `id` |
| Fatos, grifos e faixa de temas | `about.facts`, `about.highlights`, `ribbon` |
| Adicionar certificado | novo item em `certificates` |

Imagens vão em `public/`. Não publique telas ou dados da empresa; em demonstrações, use dados
fictícios e diga isso na legenda.

## Como a experiência funciona

- **Abertura:** uma cortina de pinceladas com o seu nome, uma vez por visita.
- **Cavalete:** começa em grisalha (subpintura) e ganha cor com a primeira pincelada do visitante
  ou com o scroll. O desenho nunca é alterado pelas animações.
- **Menu:** saltos longos acontecem atrás de uma cortina na tinta da seção.
- **Estilo:** desenho animado de borracha dos anos 1930: grão de filme e vinheta por cima de tudo,
  papel envelhecido, traço de nanquim com sombra chapada e movimentos elásticos.
- **Projetos:** uma sala de projeção presa à tela; a rolagem é a agulha da linha do tempo. Cada
  projeto é uma cena (pincelada, título em 3D com rastro, tela que se abre, tecnologias que voam e
  se encaixam); os créditos chegam por uma íris de cinema antigo.
- **Competências:** uma constelação que se monta com a rolagem, com conexões pintadas entre as
  ferramentas que trabalham juntas.
- **Vitrola:** um personagem de desenho animado (`src/sections/Gramophone.tsx`) que canta e bate
  o pé na batida; arrastar o disco arranha.
- **Contato:** a pintura do visitante aparece emoldurada (uma cópia).
- Com "reduzir movimento" ligado no sistema, nada é fixado nem animado.

## Pintura

`B` pincel, `O` óleo, `A` aquarela, `L` lápis, `E` borracha, `[` `]` espessura, `Ctrl+Z` e
`Ctrl+Y`, `Ctrl+S` salva PNG. O desenho fica no `localStorage` do navegador de quem visita.
No celular, o toque rola a página; um toque na tela ou "Pintar na tela" abre o modo ateliê.

## Testar no navegador

Na primeira vez: `npx playwright install chromium`. Os roteiros usam `npm run dev` por padrão;
passe `http://localhost:4173/` para testar a versão de produção.

```bash
npm run shots                       # computador, notebook, tablet, celular e movimento reduzido
node scripts/shots.mjs celular      # um aparelho só
node scripts/folha.mjs celular      # junta as capturas numa imagem
node scripts/hero.mjs               # estados do cavalete
node scripts/galeria.mjs            # galeria e detalhe
node scripts/cortina.mjs            # abertura e transições
node scripts/toque.mjs              # toque e teclado (com npm run preview)
node scripts/qualidade.mjs          # contraste, alvos de toque e tarefas longas (preview)
node scripts/desempenho.mjs         # quadros por segundo por trecho (preview)
```

## Organização

```
src/
  content/         textos e dados
  hero/            cavalete, suporte de instrumentos e coreografia
  sections/        Sobre, faixa, Projetos, Competências, Trajetória, Contato
  paint/           interface de pintura e modo ateliê
  atelier/engine/  motor de pintura, sem interface
  materials/       madeira, linho, tinta, ferramentas e pinturas desenhadas por código
  motion/          scroll, cortina, revelações e preferências
  components/      cabeçalho, botão e cortina
```

## Publicar

`npm run build` gera um site estático em `dist/`.

- **Vercel, Netlify ou Cloudflare Pages:** comando `npm run build`, pasta `dist`.
- **GitHub Pages** em `usuario.github.io/repositorio/`: defina `base: '/repositorio/'` em
  `vite.config.ts` e use o mesmo prefixo nos caminhos de imagens e currículo.

Versões anteriores do site estão em `backup/` (fora do Git).
