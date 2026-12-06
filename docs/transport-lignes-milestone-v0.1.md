# CasaTransit — Lignes et fiche de ligne

## Premier parcours

Rechercher une ligne → ouvrir sa fiche → choisir une direction → repérer les arrêts et le prochain passage → lire, mettre en pause ou déplacer le curseur de replay.

Le premier incrément utilise L033, L082 et L139 dans une démonstration fictive. Le schéma indique l’ordre des arrêts. Le compteur illustre le placement d’une ETA et suit l’horloge du scénario. Cette version sert à vérifier la lisibilité, le parcours et les états avant de brancher les données.

## Ordre de travail

1. **Catalogue et fiche.** Vérifier la recherche, le changement de direction, la lisibilité du détail et le replay. Affiner avec la revue du premier écran la disposition de la carte et du schéma, puis consigner les états de chargement, d’erreur et de données indisponibles dans la spécification UI/UX.
2. **Réseau.** Importer le GTFS de Casablanca validé dans le module réseau. Afficher toutes les lignes présentes dans cette version du flux, leurs directions, variantes, arrêts et tracés disponibles. Indiquer explicitement si une ligne dispose d'un replay.
3. **Replay du pilote.** Brancher une archive SUMO vérifiée. Mettre à jour le véhicule, le prochain arrêt et le détail depuis le même curseur. Tester pause, retour arrière, observations manquantes et changement de direction.
4. **Prévisions.** Afficher la prédiction XGBoost lorsque la cible et les observations du pilote sont admissibles. Afficher la source et l’âge. Documenter dans la fiche les états historique, horaire et indisponible. Comparer sur un arrêt l’ETA à l’arrivée observée, avec le même temps de référence.

## Réutilisation

| Projet | Intégration prévue |
|---|---|
| [OneBusAway GTFS Modules](https://github.com/OneBusAway/onebusaway-gtfs-modules) et [MobilityData GTFS Validator](https://github.com/MobilityData/gtfs-validator) | Lecture et validation avec un petit jeu GTFS de test, puis import du flux de Casablanca. |
| [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) et [Turf](https://github.com/Turfjs/turf) | Tester l’affichage d’un tracé validé et utiliser les opérations Turf nécessaires à l’interpolation entre observations sur ce tracé. |
| [Apache ECharts](https://github.com/apache/echarts) | Visualiser les temps de passage prévus et observés quand les deux séries existent. |
| [MBTA Skate](https://github.com/mbta/skate) et [All Transit](https://github.com/kylebarron/all-transit) | Références pour la sélection du véhicule, le diagramme d’arrêts et le replay. |

## Démarrage local

Depuis `frontend`, exécuter `npm ci`, puis `npm start`. Ouvrir `http://127.0.0.1:4200`. La démonstration est autonome. `npm run build` vérifie la compilation de l’interface.
