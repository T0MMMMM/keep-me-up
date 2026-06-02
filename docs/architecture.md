# Keep Me Up — Rapport d'architecture

Ce document explique comment l'extension fonctionne : les technologies utilisées,
l'architecture des composants, et le flux de données de bout en bout.

## 1. Technologies

| Élément | Choix | Rôle |
|---|---|---|
| Framework d'extension | [WXT](https://wxt.dev/) `0.20` | Build unique pour **Chrome et Firefox** (Manifest V3), service worker, content scripts, popup, hot reload en dev |
| Langage | TypeScript (strict) | Sûreté de typage sur toute la logique et les API navigateur |
| API navigateur | WebExtensions (`tabs`, `alarms`, `storage`, `runtime`) | Suivi des onglets, tick périodique, stockage local, messagerie |
| Polyfill | `browser` auto-importé par WXT | Uniformise `chrome.*` (Chrome) et `browser.*` (Firefox) — une seule base de code |
| Tests | Vitest + `fakeBrowser` (`wxt/testing`) | Tests unitaires de la logique pure, avec un faux `storage.local` en mémoire |
| Stockage | `browser.storage.local` | Persistance locale de la config et des compteurs (rien n'est envoyé sur le réseau) |

**Portabilité cross-browser :** le code n'appelle jamais `chrome.*` directement. WXT
injecte au build un `browser` polyfillé qui se résout en `globalThis.browser` (Firefox)
ou `globalThis.chrome` (Chrome). Le même bundle logique alimente les deux cibles
(`.output/chrome-mv3` et `.output/firefox-mv2`).

## 2. Architecture des composants

```
┌──────────────────────────────────────────────────────────────┐
│  entrypoints/background.ts   (service worker — "le cerveau")  │
│   • tick toutes les ~5 s via l'API alarms                     │
│   • suit l'onglet actif et au premier plan                    │
│   • accumule le temps par site, applique les règles           │
│   • décide de bloquer / débloquer                             │
└───────────┬───────────────────────────────────┬──────────────┘
            │ messages runtime                   │ lit/écrit
            ▼                                     ▼
┌──────────────────────────┐         ┌──────────────────────────┐
│ entrypoints/content.ts   │         │ browser.storage.local     │
│  • affiche/retire         │         │   config  (permanent)     │
│    l'overlay de blocage   │         │   usage   (compteur/jour) │
│  • met les médias en pause│         └──────────────────────────┘
│  • valide la phrase tapée │                     ▲
└──────────────────────────┘                     │ lit/écrit
                                     ┌──────────────────────────┐
                                     │ entrypoints/popup         │
                                     │  • réglages : règles,     │
                                     │    sites, phrases, reset  │
                                     └──────────────────────────┘
```

### Logique pure (`lib/`) — sans dépendance navigateur, testée unitairement

| Fichier | Responsabilité |
|---|---|
| `types.ts` | Types partagés (`Config`, `SiteRules`, `BlockedSite`, `Usage`, `BlockResult`…) |
| `match.ts` | Normalise une URL → domaine, et trouve le site **activé** correspondant |
| `rules.ts` | `evaluateRules(rules, usage, now)` → bloquer ou non, et quelle règle |
| `phrase.ts` | Remplit `{site}` dans un template et en tire un au hasard |
| `usage.ts` | Reset quotidien, effet du déblocage, reset automatique après blocage |
| `storage.ts` | Lit/écrit `config` + `usage`, fournit `DEFAULT_CONFIG` |
| `messages.ts` | Types des messages background ↔ content |

Cette séparation est délibérée : toute la **décision de blocage** vit dans des
fonctions pures (`(config, usage, now) → résultat`), testables sans navigateur. Les
entrypoints ne font que **brancher** ces fonctions sur les API du navigateur.

## 3. Modèle de données

Deux zones distinctes dans `storage.local` :

### `config` — permanent (changé seulement par l'utilisateur)

```ts
{
  enabled: boolean,                  // interrupteur général
  unblockPhraseTemplates: string[],  // {site} remplacé au blocage, tirage aléatoire
  blockedAfterResetHours: number,    // reset auto après X h de blocage
  rules: {                           // UN SEUL jeu de règles, GLOBAL à tous les sites
    dailyQuota: { enabled, minutes },
    session:    { enabled, minutes },
    timeRanges: { enabled, ranges: [{ days, from, to }] }
  },
  sites: [{ pattern: "youtube.com", enabled: true }, ...]  // liste prédéfinie au départ
}
```

> **Règles globales.** Contrairement à une approche par-site, les trois règles sont
> définies **une seule fois** et s'appliquent à tous les sites activés. Simplicité de
> réglage : on choisit « 30 min/jour » une fois, pas site par site.

### `usage` — remis à zéro chaque jour

```ts
{
  date: "YYYY-MM-DD",                // si la date change → usage repart à zéro
  perSite: {
    "youtube.com": {
      secondsToday,        // temps consommé aujourd'hui
      sessionStartedAt,    // début de la session continue (null si absent)
      blockedSince,        // depuis quand bloqué (pour le reset auto)
      bypassUntilLeave     // accès accordé par la phrase (cas plage horaire)
    }
  }
}
```

Seuls les **compteurs du jour** se réinitialisent ; la configuration reste intacte.

## 4. Flux de données de bout en bout

### a) Le tick (toutes les ~5 s)

```
alarms.onAlarm
  → background.tick()
      1. now = Date ; elapsed = temps depuis le dernier tick
      2. config = loadConfig() ; si !config.enabled → stop
      3. usage = resetIfNewDay(loadUsage(), now)   // remet à zéro si nouveau jour
      4. tab  = onglet actif & au premier plan
      5. site = findSite(tab.url, config.sites)    // uniquement les sites activés
         └─ si aucun site → on sauvegarde et on s'arrête
      6. su.secondsToday += elapsed                // on accumule le temps
         su.sessionStartedAt ??= now               // on (re)démarre la session
      7. su = applyAutoReset(su, now, blockedAfterResetHours)
      8. result = evaluateRules(config.rules, su, now)
```

### b) Décision de blocage

```
si result.blocked :
   su.blockedSince ??= now
   blocking[tabId] = { host, rule }              // mémorise la règle déclenchée
   phrase = pickPhrase(templates, host)          // template + {site}, au hasard
   → message SHOW_OVERLAY(phrase) au content script
sinon :
   su.blockedSince = null
   → message HIDE_OVERLAY (si un overlay était affiché)
```

`evaluateRules` vérifie, dans l'ordre, les règles **activées** :
1. **Quota quotidien** — `secondsToday ≥ minutes×60` → bloque.
2. **Session continue** — `now − sessionStartedAt ≥ minutes×60` → bloque.
3. **Plage horaire** — heure courante dans une plage, et pas de bypass → bloque.

La première qui se déclenche bloque le site.

### c) Affichage et pause (content script)

```
content.ts reçoit SHOW_OVERLAY(phrase)
  → met video/audio en pause
  → injecte un overlay plein écran (carte blanche + ombre) par-dessus la page
  → affiche la phrase à recopier + un champ de saisie
  → un intervalle garde les médias en pause tant que l'overlay est présent
```

L'URL ne change pas (overlay, pas redirection). Limite assumée : c'est plus
contournable qu'une page de blocage, mais suffisant pour un outil d'autodiscipline.

### d) Déblocage par la phrase

```
l'utilisateur recopie la phrase exacte dans le champ
  → content.ts envoie UNLOCK au background
  → background.unlock(tabId) :
       entry = blocking[tabId]                    // quelle règle bloquait ?
       usage[host] = applyUnblock(su, entry.rule) :
          - "dailyQuota" → secondsToday = 0        (compteur du jour remis à zéro)
          - "session"    → sessionStartedAt = null (session remise à zéro)
          - "timeRanges" → bypassUntilLeave = true (accès jusqu'à quitter le site)
       → message HIDE_OVERLAY → l'overlay disparaît
```

### e) Reset automatique

Si l'utilisateur **ne** débloque pas et que le site reste bloqué (par quota/session)
plus de `blockedAfterResetHours` heures, `applyAutoReset` remet les compteurs à zéro
au tick suivant : celui qui « tient » récupère l'accès sans taper la phrase.

## 5. Réglages (popup)

La popup lit la `config` via `loadConfig()`, laisse l'utilisateur modifier :
- l'interrupteur général,
- les **trois règles globales** (chacune activable, avec ses minutes),
- la **liste des sites** (prédéfinie au départ : YouTube, Twitch, Twitter/X, Instagram,
  Facebook, TikTok, Reddit, Netflix) — chaque site a un interrupteur, et on peut en
  ajouter/supprimer,
- le **délai de reset automatique**,

Les **phrases de déblocage** ne sont **pas** modifiables depuis la popup : elles sont
définies dans `DEFAULT_CONFIG` (`lib/storage.ts`), rédigées à la première personne
(« je »), et une est tirée au hasard à chaque blocage.

puis sauvegarde via `saveConfig()`. Le prochain tick du background prend
immédiatement en compte la nouvelle config.

## 6. Robustesse

- **Nouveau jour** : `resetIfNewDay` compare la date stockée à la date courante à
  chaque tick.
- **Service worker MV3 endormi** : les ticks reposent sur `alarms` (pas
  `setInterval`) et tout l'état vit dans `storage`, jamais en mémoire volatile.
- **Pages non injectables** (`chrome://`, `about:`…) : `normalizeHost` renvoie une
  chaîne vide, donc aucun blocage tenté ; l'overlay échoue silencieusement.
- **Map `blocking` en mémoire** : si le worker redémarre, elle est reconstruite au
  tick suivant à partir de l'état persistant.
