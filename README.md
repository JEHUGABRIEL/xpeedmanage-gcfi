# GCFI — WiFi Zone

Étude et conception de l'application de gestion hotspot de **GCFI Centrafrique** (Bangui, fondée en 2017), inspirée de XpeedManage.

GCFI est intégrateur réseau (Ubiquiti, MikroTik, Starlink, TP-Link), formateur et revendeur d'équipements. Le hotspot à tickets est déjà un de leurs services ; l'application l'outille.

Identité reprise : rouge `#C1272D`, logotype « G », police Inter. Contact : Rue du Marché Lakouanga, +236 72 72 72 08.

## Contenu

- `docs/01-audit-xpeedmanage.md` — audit du produit de référence : offre, tarifs, stack technique, API, tests exécutés, points faibles.
- `docs/02-spec-gcfi-telecom.md` — spécification GCFI : contexte RCA, encaissement Orange Money / Telecel, architecture, modèle de données, parcours, tarifs, plan de livraison.
- `mockups/` — maquettes cliquables, 13 écrans (dashboard, routeurs, tickets, vente, reversements, revendeurs, KYC, rapports, paramètres, mobile). Ouvrir `mockups/index.html` et `mockups/login.html`. Aucune dépendance : fonctionne hors ligne.
- `audit/` — preuves brutes : HTML des pages, en-têtes HTTP, robots.txt, capture du panel.

## Résumé

XpeedManage = panel Laravel + API REST + app Flutter + intégration MikroTik + Mobile Money.
Le modèle est copiable. La chaîne de paiement ne l'est pas : FedaPay, FeexPay et CinetPay ne couvrent pas la Centrafrique. En RCA, il faut passer par Orange Money (~85 %), Telecel Money (~12 %) via un agrégateur ou en direct.

## Application (MVP)

`app/` contient le premier MVP qui tourne vraiment : API Node + SQLite et panel web.

```bash
cd app
npm install
npm start        # http://localhost:4310
```

Compte de démonstration : `admin@gcfi.cf` / `Gcfi2026!`

Fonctions en place : connexion par session, tableau de bord (recettes, stocks, courbe 14 jours), vente rapide (espèces, Orange, Telecel), génération locale de tickets, routeurs, reversements avec contrôle de solde, journal d'audit.

La devise est **XAF** dans toute l'application (pays `CF` fixé à la création de l'entreprise).

## Maquettes

Ouvrir `mockups/index.html` dans un navigateur. Le menu de gauche change d'écran ; `mockups/login.html` montre la page de connexion.

## Processus de développement

Tout changement commence par un ticket. Voir `AGENTS.md` et `docs/PROCESS.md`.

```bash
node scripts/new-ticket.mjs --type feature --title "Multi-entreprise par client"
```

Les tickets sont dans `docs/tickets/`. Branches : `main` (production), `develop` (intégration), `feature/T-XXXX-slug`.

Chaque commit cite son ticket : `refs T-0007`.
