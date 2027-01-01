# Rêves

Encyclopédie critique des rêves et outils pratiques, en français. Site statique : aucune dépendance au chargement, aucun traceur, aucune requête vers un autre serveur.

**Adresse prévue :** https://ouaisfieu.github.io/reves/

## Mettre en ligne

Dans les réglages du dépôt : **Settings → Pages → Build and deployment → Deploy from a branch**, puis branche `main`, dossier `/ (root)`. Le site est déjà construit, rien d'autre n'est à lancer.

## Ce qu'il contient

- 57 articles en huit parties, rangés comme les heures d'une nuit (`articles/`, `encyclopedie.html`)
- des repères : glossaire, chronologie, portraits, idées reçues, œuvres, bibliographie, parcours (`reperes/`)
- sept outils qui tournent dans le navigateur : carnet de rêves, atelier du cauchemar, nuit simulée, comparateur de théories, mini-grille de contenu, rêve prémonitoire, questionnaire (`outils/`)
- la méthode, les corrections, la confidentialité et les adresses d'aide (`apropos/`)

## Modifier

Les pages HTML à la racine sont **générées**. On modifie les sources, puis on reconstruit.

```sh
cd _source
npm install
npm run build      # régénère tout le site
npm run verifier   # liens, références, accessibilité de base, absence de ressources externes
```

| Pour changer | Ouvrir |
|---|---|
| un article | `_source/contenu/<nom>.md` |
| une page « À propos » | `_source/pages/<nom>.md` |
| le glossaire, la chronologie, les portraits, les idées reçues | `_source/donnees/*.txt` |
| les références | `_source/donnees/biblio.json` et `notes-biblio.txt` |
| les figures | `_source/figures.mjs` |
| l'apparence, les outils | `_source/statique/` |

Dans un article : `[@cle]` cite une référence, `[[nom-article|texte]]` fait un lien interne, `::figure nom` insère une figure, `:::encadre Titre … :::` ouvre un encadré (`etabli`, `debattu`, `speculatif`, `refute`, `recit`, `attention`, `aide`).

## Limites et transparence

Le site a été réalisé avec l'aide d'une intelligence artificielle, à la demande de ouaisfieu. Chaque affirmation importante porte une étiquette (établi, débattu, spéculatif, réfuté) et ses références. Les pages de santé informent et ne remplacent pas un avis médical. Voir `apropos/methode.html`.

## Licences

Polices Old Standard TT, Literata et Archivo : SIL Open Font License (`assets/polices/LICENCES.txt`). Aucune licence n'a encore été choisie pour les textes et le code.
