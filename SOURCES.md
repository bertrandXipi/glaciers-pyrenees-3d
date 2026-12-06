# Sources et licences

Toutes les données ont été téléchargées anonymement, sans clé ni inscription. Le détail chiffré (année, surface, épaisseur, statut, source) est dans `data/glaciers.json`, qui fait foi.

## Relief (MNT)

| Donnée | Producteur | Accès | Licence | Usage |
|---|---|---|---|---|
| LiDAR HD — MNT 1 m | IGN | WMS-R Géoplateforme `data.geopf.fr/wms-r`, couche `IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93`, export BIL float32 en Lambert-93 | Licence Ouverte Etalab 2.0 | Vignemale (83 % des pixels) |
| RGE ALTI® | IGN | même service, couche `ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES` | Licence Ouverte Etalab 2.0 | téléchargé en secours, non retenu (artefacts de rééchantillonnage) |
| MDT05 (PNOA-LiDAR, 1re couverture) | © Instituto Geográfico Nacional / CNIG | WCS INSPIRE `servicios.idee.es/wcs-inspire/mdt`, couverture `Elevacion4258_5` | CC BY 4.0 | Maladeta-Aneto et Mont Perdu (100 %), Vignemale côté espagnol (17 %) |
| Terrain Tiles (Terrarium) | Mapzen / AWS Open Data (SRTM, EU-DEM…) | `s3.amazonaws.com/elevation-tiles-prod` | voir attribution Mapzen | secours seulement, 0 % des pixels finaux |

## Contours

| Donnée | Licence | Usage |
|---|---|---|
| OpenStreetMap, `natural=glacier` (Overpass API) | © contributeurs OpenStreetMap, ODbL 1.0 | graine de forme des glaciers actuels ; les surfaces sont recalées sur les chiffres publiés |

## Chiffres (articles en accès libre)

- **Rico et al. 2017** — Current glacier area in the Pyrenees: an updated assessment 2016. *Pirineos* 172, e029. doi:10.3989/Pirineos.2017.172004 — CC BY 4.0. Surfaces 1850 (par massif), 1984, 2008, 2016 (par glacier).
- **Marti et al. 2015** — Evolution of Ossoue Glacier (French Pyrenees) since the end of the Little Ice Age. *The Cryosphere* 9, 1773–1795. doi:10.5194/tc-9-1773-2015 — CC BY 3.0.
- **López-Moreno et al. 2016** — Thinning of the Monte Perdido Glacier in the Spanish Pyrenees since 1981. *The Cryosphere* 10, 681–694. doi:10.5194/tc-10-681-2016 — CC BY 3.0.
- **Vidaller et al. 2023** — The Aneto glacier's (Central Pyrenees) evolution from 1981 to 2022. *The Cryosphere* 17, 3177–3192. doi:10.5194/tc-17-3177-2023 — CC BY 4.0.
- **López-Moreno et al. 2025** — No hope for Pyrenean glaciers. *Annals of Glaciology* 66. doi:10.1017/aog.2025.10015 — CC BY 4.0. Surfaces et épaisseurs 2024, projections 2030 et 2034 (modèle IGM, scénarios RCP 4.5 et « perte engagée »).
- **Vidaller et al. 2021** (GRL, doi:10.1029/2021GL094339) et **Izagirre et al. 2024a** (*Reg. Environ. Change* 24, 172, doi:10.1007/s10113-024-02333-1) : chiffres de toute la chaîne cités via les articles ci-dessus (non relus directement).

## Méthode

### Statut de chaque valeur

- mesure : valeur publiée telle quelle dans un article.
- dérivé : calculé à partir de pourcentages ou de bilans publiés (ex. Ossoue 1924 = −20 % de la surface du Petit Âge glaciaire).
- estimation : valeur du projet quand rien n'est publié (ex. surface 1850 de l'Aneto = surface 1850 du massif × part de l'Aneto dans le massif en 1984). La méthode est écrite dans la note de chaque valeur.
- projection : valeur publiée par López-Moreno et al. 2025. Projection prolongée : au-delà de 2034, ou pour les glaciers non modélisés par l'article, le projet aligne la disparition sur les trois grands glaciers.

### Reconstruction 3D (illustrative)

Le MNT contient la glace de son année d'acquisition (2011 pour le MDT05 espagnol, environ 2022 pour le LiDAR HD français : estimation). Le projet reconstruit l'épaisseur de glace de cette année de référence avec un profil de type « plastique » (épaisseur proportionnelle à la racine de la distance au bord, plus forte sur les replats), mise à l'échelle sur l'épaisseur moyenne publiée, puis en déduit le socle rocheux (MNT moins glace).

Pour chaque année, l'emprise du glacier est l'ensemble des pixels de plus fort « potentiel » dont la surface égale exactement la surface publiée ou estimée. Le potentiel favorise le cœur du glacier actuel et les parties hautes (le front recule vers le haut, comme mesuré sur l'Aneto : de 2 828 m en 1981 à 3 026 m en 2022) ; vers le passé, il suit un coût-distance qui étend la glace dans les creux du relief et vers l'aval plutôt que sur les crêtes et les parois de plus de 53°.

L'épaisseur de chaque année est mise à l'échelle sur l'épaisseur moyenne publiée ou estimée, la surface de glace est lissée (une surface glaciaire est lisse), et l'épaisseur ne peut que diminuer dans le temps autour de l'année de référence. Les surfaces modélisées reproduisent les surfaces cibles à 3 % près (contrôlé par les tests automatisés).

Cette reconstruction n'est pas un modèle glaciologique : la forme exacte de la glace, surtout avant 1980, est une hypothèse. Les chiffres affichés à l'écran sont toujours ceux des articles (ou des estimations signalées), jamais ceux du modèle.

### Limites connues

- Les surfaces 1850 de l'Aneto, de la Maladeta, du Mont Perdu et des Oulettes sont des estimations (seules les surfaces par massif sont publiées).
- Les épaisseurs anciennes sont des estimations, sauf Aneto 1981 (32,9 m, Vidaller 2023) et les valeurs dérivées des amincissements publiés.
- La Maladeta et les Oulettes n'ont pas de projection publiée : leur disparition est alignée sur les glaciers voisins.
- Les petits glaciers non modélisés (Barrancs, Tempestades, Coronas…) font partie du relief « roche » : leur glace de l'année de référence n'est pas retirée.
- López-Moreno et al. 2025 donnent 0,27 km² pour le Mont Perdu en 2024 dans l'introduction et 0,22 km² dans le résumé ; le projet retient 0,27 km².
