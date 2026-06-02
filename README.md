# Keep Me Up

Extension de navigateur (Chrome **et** Firefox) qui t'aide à rester productif en
bloquant les sites distrayants (YouTube, Twitch, etc.) quand tu y passes trop de
temps.

Le blocage prend la forme d'un **overlay** posé par-dessus le site. Pour le lever,
tu dois **recopier une phrase de culpabilité** tirée au hasard — assez pénible pour
casser l'automatisme, sans être un verrou inviolable. C'est un outil
d'autodiscipline, pas un contrôle parental.

## Fonctionnalités

- **Liste de sites prédéfinie** au premier lancement (YouTube, Twitch, Twitter/X,
  Instagram, Facebook, TikTok, Reddit, Netflix) — chaque site a un interrupteur, et
  tu peux en ajouter ou en supprimer.
- **3 règles de blocage globales** (les mêmes pour tous les sites), chacune
  activable indépendamment :
  - **Quota quotidien** — ex : 30 min max par jour, tous sites confondus.
  - **Session continue** — ex : blocage après 20 min d'affilée.
  - **Plage horaire** — ex : bloqué de 9h à 18h en semaine.
- **Déblocage par phrase** — au blocage, une phrase est tirée au hasard parmi tes
  templates (avec `{site}` remplacé par le nom du site) ; tu la recopies pour lever
  l'overlay.
- **Reset automatique** — si un site reste bloqué plus de X heures (2h par défaut),
  le compteur repart à zéro tout seul.
- **Remise à zéro quotidienne** — seuls les compteurs du jour se réinitialisent ;
  ta configuration, elle, reste permanente.

## Comment ça marche

- Un **service worker** en arrière-plan suit l'onglet **actif et au premier plan**
  et accumule le temps passé sur chaque site listé (toutes les ~5 s).
- À chaque tick, il évalue les règles activées. Si au moins une se déclenche, il
  demande au **content script** d'afficher l'overlay et de mettre les médias en pause.
- Tu recopies la phrase → le compteur concerné est remis à zéro (quota / session)
  ou l'accès est accordé jusqu'à ce que tu quittes le site (plage horaire).

Configuration et compteurs sont stockés localement (`storage.local`), rien n'est
envoyé sur Internet.

## Stack technique

- [WXT](https://wxt.dev/) — framework d'extension, build Chrome + Firefox depuis un
  seul code (Manifest V3).
- TypeScript.
- Vitest pour les tests unitaires de la logique de blocage.

## Prérequis

- [Node.js](https://nodejs.org/) 20+ et npm.

## Installation (développement)

```bash
# 1. Installer les dépendances
npm install

# 2. Lancer en mode dev sur Chrome (ouvre un Chrome avec l'extension chargée)
npm run dev

# ... ou sur Firefox
npm run dev:firefox
```

Le mode dev recharge l'extension automatiquement à chaque modification du code.

## Build (version installable)

```bash
# Build Chrome -> .output/chrome-mv3
npm run build

# Build Firefox -> .output/firefox-mv2
npm run build:firefox

# Générer les .zip prêts pour les stores
npm run zip
```

### Charger un build manuellement

**Chrome / Edge / Brave :**
1. Va sur `chrome://extensions`.
2. Active le **Mode développeur** (en haut à droite).
3. Clique **Charger l'extension non empaquetée** et sélectionne `.output/chrome-mv3`.

**Firefox :**
1. Va sur `about:debugging#/runtime/this-firefox`.
2. Clique **Charger un module complémentaire temporaire…**.
3. Sélectionne le `manifest.json` dans `.output/firefox-mv2`.

## Configuration et utilisation

1. Clique sur l'icône de l'extension pour ouvrir la **popup de réglages**.
2. Active l'extension (interrupteur en haut à droite).
3. Configure les **règles globales** (elles s'appliquent à tous les sites activés) ;
   coche uniquement celles que tu veux :
   - **Quota par jour** : minutes autorisées par jour.
   - **Session continue** : durée d'affilée maximale avant blocage.
   - **Plage horaire** : blocage 09:00–18:00 du lundi au vendredi.
4. Ajuste la **liste des sites** : la liste prédéfinie est déjà là ; coche/décoche
   chaque site, supprime-en, ou ajoute-en un nouveau (ex : `pinterest.com`).
5. Règle le **reset auto après blocage** (en heures).
6. Clique **Enregistrer**.

Les **phrases de déblocage** (rédigées à la première personne, tirées au hasard à
chaque blocage) sont volontairement **non modifiables** depuis la popup. Pour les
changer, édite `unblockPhraseTemplates` dans `lib/storage.ts`.

Ensuite, dès que tu dépasses une limite sur un site listé, un overlay s'affiche.
Recopie la phrase exacte pour le lever.

## Tests

```bash
npm test          # lance la suite Vitest une fois
npm run test:watch
```

Les tests couvrent la logique pure de blocage : matching de domaine, évaluation des
3 règles, templates de phrases, et la comptabilité d'usage (reset quotidien,
déblocage, reset automatique).

## Structure du projet

```
lib/            Logique pure, testée unitairement (aucune dépendance navigateur)
  types.ts        Types partagés
  match.ts        Matching URL -> site configuré
  rules.ts        Évaluation des 3 règles
  phrase.ts       Templates de phrases
  usage.ts        Comptabilité d'usage (reset quotidien, déblocage, auto-reset)
  storage.ts      Lecture/écriture config + usage dans storage.local
  messages.ts     Types de messages background <-> content
entrypoints/
  background.ts   Service worker : suivi des onglets, tick, décisions de blocage
  content.ts      Injection/retrait de l'overlay, validation de la phrase
  popup/          UI de réglages
docs/superpowers/ Spec et plan d'implémentation
```
