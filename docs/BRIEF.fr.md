# Les derniers glaciers des Pyrénées — 3D, 1850 → 2050

Le recul des glaciers pyrénéens (Aneto, Monte Perdido, Ossoue, Maladeta…) en 3D interactive et en vidéos virales, comme la Mer de Glace de @milos_gis, mais chez nous.


## Mission (longue, en autonomie)
Inspiration : la reconstruction 3D de 19 ans de recul de la Mer de Glace par @milos_gis (IGN + Python + forge3d), devenue virale.
Objectif : faire LA référence visuelle du recul des glaciers des Pyrénées, étonnante et partageable.
1. Données : MNT ouverts (IGN RGE ALTI / BD ALTI, CNIG/IGN Espagne PNOA-MDT), contours glaciaires historiques ouverts (Moraine – Association pyrénéenne de glaciologie, inventaires publiés, GLIMS/RGI, études scientifiques en accès libre). Trace pour chaque glacier les dates et surfaces avec leur source. Si une donnée manque, documente l'estimation et marque-la comme telle.
2. Une page web 3D (Three.js ou MapLibre terrain) : choisir un glacier, curseur temporel 1850 → aujourd'hui → projections 2050 (scénarios publiés), épaisseur perdue en couleur, comparaison avant/après, mode « survol cinématique ».
3. Un pipeline Python reproductible (forge3d ou équivalent CPU, ou rendu Three.js headless) qui produit : vidéos verticales 9:16 de 15-30 s par glacier, une vidéo « tous les glaciers des Pyrénées » et des images avant/après pour le carrousel.
4. Une page de chiffres clés sourcés (« l'Aneto a perdu X % depuis… ») et un module à intégrer pour la presse.
5. Tests (données, rendu), accessibilité, performance mobile.

## Règles (non négociables)
- Tu travailles en autonomie complète, sans poser de question : quand un choix se présente, prends la décision la plus raisonnable, note-la dans RAPPORT-CLOUD.md et continue.
- Travail uniquement sur la branche `claude/glaciers-pyrenees-3d` (déjà créée). Commits fréquents et petits. Tu peux pousser cette branche sur le dépôt GitHub PRIVÉ `bertrandXipi/glaciers-pyrenees-3d` (déjà configuré en `origin`). Jamais de merge dans main, jamais de dépôt public, jamais de changement de visibilité.
- Aucune mise en ligne : pas de déploiement, pas de publication, pas de GitHub Pages, Vercel, Netlify, etc.
- N'envoie aucun message (e-mail, Slack, réseaux sociaux, Discord…).
- Aucune API payante, aucune clé API, aucune API Gemini, aucun GPU loué, aucun achat, aucune inscription à un service.
- Données ouvertes et gratuites seulement (téléchargement anonyme), en citant chaque source et sa licence dans `SOURCES.md`.
- Ne supprime rien en dehors de ce dossier ; dans ce dossier, préfère déplacer vers `_archive/` plutôt que supprimer.
- Ne lis jamais `.env`, trousseaux ou identifiants.
- Qualité production : tests automatisés, accessibilité (contrastes, clavier, lecteur d'écran), performance mobile (vise Lighthouse ≥ 90), responsive, FR/EN/ES si pertinent.
- À la fin (ou si tu es bloqué), écris `RAPPORT-CLOUD.md` : ce qui est fait, comment le lancer en local, captures/vidéos produites et où, ce qui reste, les décisions à prendre par Bertrand. Commit + push de la branche.
- Si tu termines avant d'avoir épuisé les idées, approfondis : finitions visuelles, vidéos verticales 9:16 de démonstration (rendu local, ex. Playwright + ffmpeg), mode partage (image OG générée), puis recommence la boucle qualité.


_Projet créé le 2026-11-02 à partir de la veille du week-end._
