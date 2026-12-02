# Houle — carnet de session pour surfeurs (Nuit de l'Info 2026, sujet 2020)

> Sujet 2020 : « Suivre l'activité des surfeurs et l'exposition à leur milieu » (Surfrider Foundation Europe).
> Projet étudiant, non affilié à Surfrider.

## Lancer

```bash
npm install
npm start          # http://localhost:3000
npm test           # 5 tests de l'API (Node 18+)
```

Aucune étape de build. Au premier démarrage, 90 sessions de **démonstration** sont créées (bouton « Les supprimer » dans la Vue Surfrider).

Variables d'environnement : `PORT` (3000), `DATA_DIR` (`./data`), `ADMIN_TOKEN` (voir ci-dessous), `LIVE_CONDITIONS=0` pour forcer la simulation.

## Déployer

- **Render / Railway / Fly.io** : `npm install` puis `npm start`. Ajouter un disque persistant et définir `DATA_DIR`, sinon les données sont perdues à chaque redéploiement.
- **Docker** : `docker build -t houle . && docker run -p 3000:3000 -e ADMIN_TOKEN=un-secret -v houle-data:/data houle`

## Ce que répond Houle au sujet (audit point par point du PDF)

| Demande du sujet | Dans Houle |
|---|---|
| Ville, spot, nom du waterman, date | Formulaire, étape 1 |
| Heure de début, de fin, durée en hh:mm | Étape 1 (durée calculée) ; colonne « Durée (hh:mm) » du CSV |
| Waterman « surfeur, kitesurfeur… » | Champ **Activité** (surf, bodyboard, kitesurf, planche à voile, paddle, nage, autre) |
| Baigneurs, pratiquants nautiques, bateaux de pêche / loisir / voile | Étape 2 ; **visualisés en 3D** sur la page Conditions |
| Produits : crème solaire, parfum, crème hydratante, maquillage, essence, cigarette, engrais, peintures, autre | Étape 3, avec précision du produit « Autre » |
| Pollutions bactériologique et chimique, déchets | Étape 2 : déchets, bactériologique suspectée, chimique suspectée, mousse, autre |
| Maladies après session (otites, gastro, irritations) | **Suivi des symptômes** après coup (clé secrète), délai d'apparition |
| Houle, marée, vent, **fond marin** | Page Conditions (données Open-Meteo, repli simulé) ; fond marin indicatif par spot |
| Webcam | Lien de recherche de webcam par spot (pas de flux intégré) |
| Fiche papier fastidieuse | Saisie en 3 étapes, pseudo / spot / activité mémorisés |
| Suivi de la pratique « comme le running ou le vélo » | **Mon suivi** : sessions, heures dans l'eau, spots, pollutions signalées |
| Motiver à chaque session | Conditions du jour, niveaux, carnet, alertes |
| Visualiser et extraire pour le plaidoyer | Vue Surfrider (alertes, exposition vs symptômes, carte de chaleur, activités…), export CSV / JSON |

## La 3D (Three.js)

- Moteur : Three.js r187 (licence MIT), copié dans `public/vendor/` : aucun CDN, aucune dépendance au démarrage.
- **Accueil** : océan à vagues de Gerstner (calculées sur GPU et reprises côté CPU pour faire flotter les objets), planche de surf en présentation produit (glisser pour la faire tourner), voilier, bateau de pêche et hors-bord qui flottent sur les vagues réelles.
- **Conditions** : vue 3D du spot construite à partir de la **fréquentation réelle déclarée** (1 planche = 1 pratiquant, bateaux par type, bouteilles flottantes = signalements de déchets).
- Tous les objets sont générés par le code (géométries paramétriques, matériaux physiques, éclairage par environnement) : aucun modèle externe.
- Si WebGL est absent, le site retombe sur une eau 2D. La résolution baisse toute seule sur les machines lentes. Animations arrêtées avec « réduire les animations ».
- La vue 3D est **illustrative** (moyennes déclarées), pas une carte du spot.

## Back-end

| Route | Rôle |
|---|---|
| `GET /api/spots` | Spots, produits, pollutions, symptômes |
| `GET /api/conditions?spot=` | Houle, vent, marée, eau (Open-Meteo, repli simulé) + signalements 30 jours |
| `POST /api/sessions` | Enregistre (validation serveur). Renvoie une **clé secrète** de modification |
| `PATCH /api/sessions/:id/symptoms` | Ajoute un symptôme plus tard (clé secrète requise, stockée hachée) |
| `GET /api/stats` · `GET /api/alerts` | Agrégats, comparaison exposition/symptômes, alertes par spot (seuils sur 14 jours) |
| `GET /api/export.csv` · `/api/export.json` | Exports, **protégés par `ADMIN_TOKEN`** si défini |
| `DELETE /api/demo` | Supprime les données de démonstration (même protection) |

Sécurité : validation stricte, limitation de débit, CSP, jeton admin comparé en temps constant, clés de modification hachées (SHA-256), export CSV protégé contre l'injection de formules, aucun `innerHTML` avec des données utilisateur.

## Limites connues (à dire au jury)

- **Données marines réelles** : le serveur interroge Open-Meteo (houle, vent, niveau de la mer). Si l'API est injoignable, il bascule sur une **simulation**, signalée dans l'interface. Ce branchement n'a pas pu être testé en conditions réelles pendant le développement : vérifiez le badge « Données marines réelles » sur la page Conditions.
- Stockage dans un fichier JSON : suffisant pour la démo, à remplacer par SQLite/PostgreSQL en production.
- Pas de comptes : le « waterman » est un pseudo libre. La clé de modification d'une session est conservée dans le navigateur de son auteur.
- Les symptômes sont **déclaratifs** : un indice pour le plaidoyer, pas une preuve médicale. Les alertes sont des seuils simples, pas un avis sanitaire.
- Noms et symptômes sont des données personnelles : respecter le RGPD avant tout usage réel.

## Structure

```
server.js            API Express + stockage + conditions + stats + exports
public/index.html    pages : Accueil, Conditions, Ma session, Vue Surfrider
public/css/style.css design : clair/sombre automatique, bento, animations
test/api.test.mjs    tests de l'API
public/js/app.js     routeur à transitions, formulaire, carnet, graphiques
public/js/scene3d.js scène 3D (océan, planche, bateaux, déchets)
public/vendor/       Three.js (MIT)
Dockerfile
```
