# CloudMotion, site em filme 3D

Página única da CloudMotion. A rolagem conduz um filme 3D em que os quadradinhos
laranja do logo contam a história: viram um bloco pesado, se abrem, andam pela
esteira de entregas, sobem para a nuvem, escrevem 2020 e voltam para o logo.

Prévia: https://viniciusextremxd.github.io/cloudmotion-filme/ (com `noindex`)

## Rodar

```bash
npm install
npm run dev        # http://localhost:4350
npm run publicar   # gera dist/ e envia para o branch gh-pages
```

`?filme` na URL força o 3D e expõe `__film.seek(x)` (x = capítulo, 2.5 é a metade
do terceiro) e `__film.close(q)` (o fim, de 0 a 1).

## Onde mexer

| O quê | Arquivo |
|---|---|
| Textos, links e seções | `index.html` |
| Roteiro: peças, câmera e luz por capítulo | `src/film.ts` |
| Desenho 3D (WebGL2 puro) | `src/scene.ts`, `src/shapes.ts` |
| Rolagem e troca da página parada pelo filme | `src/stage.ts` |
| Laços 3D das etapas e dos projetos | `src/loops.ts` |
| Contorno do logo | `src/logo.json`, refeito por `scripts/contorno.py` |
| Imagens paradas (etapas, projetos, versão sem movimento) | `node scripts/quadros.mjs`, com o `npm run dev` aberto |

Sem WebGL2, sem placa de vídeo ou com "Ver sem movimento", a mesma página aparece
empilhada, com imagens no lugar do 3D.

## De onde vêm os dados

Tudo saiu de https://www.cloudmotion.com.br, lido em 18/12/2026: serviços, método
DevOps Bootstrap, os três casos, os depoimentos, prêmios, endereço e telefone.
O número 316 é a contagem de artigos do `sitemap.xml` (2006 a 2023).

O blog e as páginas internas continuam no site oficial. Ao trocar o domínio, manter
os endereços do blog e tirar o `noindex` do `index.html`.
