# Portfólio Yasmin Ferrari: Ateliê Vivo

React, TypeScript e Vite. GSAP + ScrollTrigger e Lenis no scroll, Motion nos componentes de
interface, Canvas para os materiais e para a pintura.

## Executar

Requer Node.js 20 ou superior.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # versão de produção em dist/
npm run preview   # serve dist/ em http://localhost:4173
```

## Testar no navegador

Na primeira vez: `npx playwright install chromium`.

```bash
npm run shots                          # computador, notebook, tablet, celular e movimento reduzido
node scripts/shots.mjs celular         # só um aparelho
node scripts/folha.mjs celular tablet  # junta as capturas numa imagem
node scripts/toque.mjs                 # toque e teclado (precisa de npm run preview)
```

## Editar o conteúdo

Tudo está em **`src/content/site.ts`**. Campos vazios não aparecem.

| Quero | Como |
|---|---|
| Mostrar e-mail e LinkedIn | preencher `profile.links.email` e `linkedin` |
| Mostrar "Baixar currículo" | PDF em `public/curriculo.pdf` e `cv: '/curriculo.pdf'` |
| Completar um projeto | `status`, `problem`, `solution`, `contribution`, `result`, `images` |
| Adicionar projeto | novo objeto em `projects`; `featured: true` vira quadro |
| Adicionar certificado | novo item em `certificates` |

Imagens vão em `public/`. Não publique telas ou dados da empresa; se usar uma demonstração, use
dados fictícios e diga isso na legenda.

## Organização

```
src/
  content/         textos e dados
  hero/            primeira tela: cavalete, entrada e coreografia do scroll
  sections/        Sobre, Projetos, Competências, Trajetória, Contato
  paint/           interface de pintura (cavalete, modo ateliê, cursor, atalhos)
  atelier/engine/  motor de pintura, sem interface
  materials/       madeira, linho e tinta desenhados por código
  motion/          scroll e preferência de movimento
```

## Pintura

`B` pincel, `O` óleo, `A` aquarela, `L` lápis, `E` borracha, `[` `]` espessura, `Ctrl+Z` e
`Ctrl+Y`, `Ctrl+S` salva PNG. O desenho fica no `localStorage` do navegador de quem visita.

No celular, o toque rola a página; um toque na tela ou "Pintar na tela" abre o modo ateliê.

## Publicar

`npm run build` gera um site estático em `dist/`.

- **Vercel, Netlify ou Cloudflare Pages:** comando `npm run build`, pasta `dist`.
- **GitHub Pages** em `usuario.github.io/repositorio/`: defina `base: '/repositorio/'` em
  `vite.config.ts` e use o mesmo prefixo nos caminhos de imagens e currículo.

Versões anteriores do site estão em `backup/` (fora do Git).
