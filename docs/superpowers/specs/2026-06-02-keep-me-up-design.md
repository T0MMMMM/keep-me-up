# Keep Me Up — Extension de blocage de productivité

**Date :** 2026-06-02
**Statut :** Design validé

## Résumé

Extension de navigateur (Chrome **et** Firefox) qui aide l'utilisateur à rester
productif en bloquant les sites distrayants (YouTube, Twitch, etc.) lorsqu'il y
passe trop de temps. Le blocage prend la forme d'un **overlay** posé sur le site,
levé en recopiant une **phrase de culpabilité** tirée au hasard.

## Objectifs

- Bloquer des sites définis par l'utilisateur selon des règles paramétrables.
- Fonctionner sur Chrome et Firefox à partir d'un seul code.
- Rendre le contournement volontairement pénible (friction moyenne) sans être un
  verrou inviolable — c'est un outil d'autodiscipline, pas un contrôle parental.

## Hors périmètre (v1)

- Aucune statistique / historique d'usage (pas de dashboard).
- Pas de synchronisation entre appareils (stockage local uniquement).
- Pas de classification automatique de sites par catégorie.
- Pas de détection « intelligente » de productivité par analyse de contenu.

## Stack technique

- **WXT** — framework d'extension générant les builds Chrome + Firefox depuis un
  seul code, Manifest V3, hot reload.
- **TypeScript**.
- **`webextension-polyfill`** (fourni par WXT) — namespace `browser.*` unifié.
- **API WebExtensions** : `tabs`, `alarms`, `storage.local`, content scripts.
- **Vitest** (intégré à WXT) pour les tests unitaires de la logique de règles.

## Architecture

Quatre composants, structure standard d'une WebExtension :

```
Background (service worker)  ← le cerveau
  • surveille l'onglet actif et le temps passé
  • applique les 3 règles (quota / session / horaire)
  • décide quand bloquer, ordonne l'affichage de l'overlay
        │ messages
        ├── Content script  → injecte / retire l'overlay de blocage sur le site
        ├── Popup           → réglages rapides (sites, quotas, plages, on/off)
        └── storage.local   → config (permanente) + usage (compteur du jour)
```

### Background (service worker)

- Écoute `tabs.onActivated` et `tabs.onUpdated` pour connaître l'onglet **actif
  et au premier plan**.
- Un `alarms` périodique (~5 s) constitue le « tick ». À chaque tick :
  1. Détermine si l'onglet actif est sur un site listé **et** que la fenêtre a le
     focus.
  2. Si oui, ajoute le temps écoulé au compteur du jour du site (`secondsToday`)
     et met à jour `sessionStartedAt`.
  3. Évalue les règles activées du site (voir « Logique des règles »).
  4. Si au moins une règle déclenche → envoie un message au content script pour
     afficher l'overlay, et enregistre `blockedSince`.
- L'état persiste dans `storage` (jamais en mémoire volatile), pour survivre à la
  mise en veille du service worker MV3. Les ticks reposent sur `alarms`, pas sur
  `setInterval`.

### Content script + overlay

- Injecté sur les sites de la liste.
- Sur ordre du background, pose un `<div>` plein écran en `z-index` maximal
  **par-dessus** le site (l'URL ne change pas). Met les médias en pause si présents.
- L'overlay affiche : la **phrase à recopier** (template tiré au hasard, `{site}`
  remplacé) et un champ de saisie.
- Si la saisie correspond exactement à la phrase → message au background pour
  lever le blocage, puis retrait de l'overlay.
- Limite assumée : l'overlay est plus contournable qu'une page de blocage (le
  contenu du site est chargé en dessous). Choix délibéré pour l'ergonomie ; suffit
  pour un outil d'autodiscipline.

### Popup

- Interrupteur général on/off.
- Gestion de la liste des sites (ajout / suppression).
- Réglages par site : quota quotidien, limite de session, plages horaires (chacun
  activable indépendamment).
- Réglages globaux : templates de phrases, délai de reset auto après blocage.

## Logique des règles

Pour le site courant, à chaque tick, on évalue les règles **activées**. Si **au
moins une** déclenche, le site est bloqué. Les trois règles sont indépendantes et
activables séparément.

1. **Quota quotidien** — `secondsToday ≥ quota` → bloque.
2. **Session continue** — `temps depuis sessionStartedAt ≥ limite` → bloque. Une
   pause (quitter le site, fermer l'onglet) réinitialise `sessionStartedAt`.
3. **Plage horaire** — l'heure courante tombe dans une plage bloquée (jours +
   créneau `from`–`to`) → bloque. Ne dépend d'aucun compteur.

Cette logique est **pure** (entrées : usage + config + heure → sortie : bloquer
ou non) et constitue le cœur testé unitairement.

## Déblocage (phrase de culpabilité)

- Au blocage, on tire **au hasard** un template parmi `unblockPhraseTemplates`,
  on remplace `{site}` par le domaine concerné → phrase exacte à recopier.
- L'utilisateur recopie la phrase exactement.
- **Effet selon la règle déclenchée :**
  - **Quota / session** : remet le compteur concerné à zéro pour ce site
    (`secondsToday` et/ou `sessionStartedAt`). L'utilisateur repart d'une ardoise
    vierge ; le blocage reviendra quand le quota sera de nouveau épuisé (→ phrase
    redemandée : friction récurrente).
  - **Plage horaire** (pas de compteur) : accorde l'accès **jusqu'à ce que
    l'utilisateur quitte le site** (`bypassUntilLeave`). S'il revient pendant que
    la plage bloquée est toujours active, la phrase est redemandée.

## Reset automatique après blocage

- Si un site reste bloqué (par quota/session) pendant `blockedAfterResetHours`
  (défaut **2 h**, configurable), le compteur concerné est automatiquement remis à
  zéro — l'utilisateur qui a « tenu » récupère l'accès sans taper la phrase.
- Suivi via `blockedSince` dans `usage`.

## Modèle de données (`storage.local`)

Deux zones séparées.

```ts
// config — PERMANENT, modifié uniquement par l'utilisateur
{
  enabled: true,                       // interrupteur général
  unblockPhraseTemplates: [            // {site} remplacé au blocage, tirage aléatoire
    "Je sais que je perds mon temps sur {site} au lieu de travailler",
    "Encore sur {site} ? Mon futur moi va me détester",
    "{site} ne m'apportera rien aujourd'hui, je le sais"
  ],
  blockedAfterResetHours: 2,           // reset auto du compteur après X h de blocage
  sites: [
    {
      pattern: "youtube.com",
      rules: {
        dailyQuota: { enabled: true,  minutes: 30 },
        session:    { enabled: true,  minutes: 15 },
        timeRanges: { enabled: false, ranges: [
          { days: [1,2,3,4,5], from: "09:00", to: "18:00" }
        ] }
      }
    }
  ]
}

// usage — REMIS À ZÉRO chaque jour (clé = date du jour)
{
  date: "2026-06-02",
  perSite: {
    "youtube.com": {
      secondsToday: 1800,              // temps consommé aujourd'hui
      sessionStartedAt: 1717320000,    // début de session continue (null si absent)
      blockedSince: 1717323600,        // depuis quand bloqué (reset auto)
      bypassUntilLeave: false          // accès accordé par phrase (cas plage horaire)
    }
  }
}
```

### Distinction config / usage

- **config** : permanent. Configuré une fois, s'applique tous les jours (ex : une
  plage horaire 9h-18h vaut chaque jour sans rien retoucher).
- **usage** : seul le « temps consommé aujourd'hui » repart de zéro au changement
  de date. Les plages horaires ne dépendent d'aucun compteur.

## Gestion des erreurs & robustesse

- **Changement de jour** : à chaque tick, comparer `usage.date` à la date
  courante ; si différent → réinitialiser `usage`.
- **Service worker MV3 endormi** : ticks via `alarms`, état dans `storage`.
- **Pages non injectables** (`chrome://`, `about:`, store d'extensions) : l'overlay
  échoue silencieusement, sans danger.
- **Matching de site** : sur le domaine (sous-domaines inclus), insensible à
  `http/https` et au préfixe `www`.

## Tests

- **Unitaires (Vitest)** sur la logique pure des règles : « étant donné usage +
  config + heure, doit-on bloquer ? », plus l'effet du déblocage et le reset
  quotidien. Isolé du navigateur.
- **Manuels** : injection de l'overlay et flux de déblocage testés sur Chrome et
  Firefox via le mode dev de WXT.

## Évolutions futures possibles (hors v1)

- Dashboard de statistiques d'usage.
- Synchronisation des réglages entre appareils (`storage.sync`).
- Niveaux de friction additionnels (délai, mode strict sans déblocage).
- Classification de sites par catégorie.
