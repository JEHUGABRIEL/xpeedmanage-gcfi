# Suivi des tickets

Un fichier par ticket, au format `T-XXXX.md`.

## Créer un ticket

```bash
node scripts/new-ticket.mjs --type feature --title "Multi-entreprise par client"
node scripts/new-ticket.mjs --type bug --title "Solde négatif après deux retraits" --branch fix/T-0002-solde
```

Types acceptés : `feature`, `bug`, `chore`, `docs`.
La branche est déduite du type si elle n'est pas fournie :
`feature/…`, `fix/…`, `chore/…`, `docs/…`.

## Cycle de vie

| Statut | Sens |
|---|---|
| `ouvert` | ticket créé, pas commencé |
| `en cours` | branche active, code en écriture |
| `en revue` | vérifications faites, en attente de fusion |
| `fermé` | fusionné, SHA noté |
| `abandonné` | décision de ne pas faire, raison écrite |

## Règles

1. Aucun commit sans ticket.
2. Le message de commit contient `refs T-XXXX`.
3. Un ticket fermé indique le SHA du commit final et le résultat de la vérification.
4. Un ticket ne mélange pas deux sujets.

## Liste

Voir les fichiers du dossier, triés par numéro. Le dernier numéro indique le prochain ticket.
