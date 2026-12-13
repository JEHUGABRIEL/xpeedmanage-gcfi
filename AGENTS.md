# Règles du projet — GCFI WiFi Zone

Ces règles s'appliquent à moi (l'agent) et à toute personne qui touche au dépôt.
Elles priment sur mes habitudes par défaut.

---

## 0. Règle absolue : un ticket avant chaque modification

**Je crée un ticket AVANT de modifier un fichier de code, de configuration, de documentation ou de données.**

1. Créer le ticket : `node scripts/new-ticket.mjs --type feature|bug|chore|docs --title "…"`
2. Le ticket va dans `docs/tickets/T-XXXX.md`.
3. Passer le ticket en `en cours`, avec la branche associée.
4. Coder.
5. Vérifier (voir §5).
6. Passer le ticket en `fermé` avec le résultat et le SHA du commit.
7. Mentionner l'identifiant du ticket dans le message de commit (`refs T-XXXX`).

Aucune exception. Une correction de trois lignes mérite un ticket.
Pas de ticket = pas de commit.

Le suivi est local (Markdown versionné), pour ne dépendre d'aucun jeton.
Si la CLI GitHub est disponible, le même ticket est aussi ouvert en Issue.

---

## 1. Processus de user story

Avant toute implémentation, je suis ce processus, sans raccourci :

**Phase 1 — Analyse**
- Comprendre la story, identifier les éléments existants du code.
- Créer la branche depuis `develop` si elle n'existe pas.
- Repérer toute ambiguïté, contradiction, information manquante, impact métier ou choix ouvert.
- **M'arrêter** et poser une liste numérotée de questions, groupées par thème, avec les options possibles et une option recommandée.
- Attendre les réponses.

**Phase 2 — Plan**
- Résumer les décisions validées.
- Donner les étapes d'implémentation.

**Phase 3 — Implémentation**
- Modifier fichier par fichier.
- Expliquer chaque changement en une phrase.

**Contraintes**
- Aucune hypothèse implicite.
- Aucune fonctionnalité non demandée.
- Ne pas changer le comportement existant sans que la story l'exige.
- Réutiliser l'existant avant de créer une abstraction.
- Demander avant une migration, un changement de modèle de données, une rupture d'API.
- Signaler tout choix d'architecture qui aura un impact futur.

Le prompt complet de référence est dans `docs/PROCESS.md`.

---

## 2. Git

- Branches permanentes : `main` (production) et `develop` (intégration).
- Une branche par ticket : `feature/T-0007-multi-entreprise`, `fix/T-0012-solde-negatif`, `chore/T-0003-ci`.
- Commits en Conventional Commits : `feat(api): …`, `fix(panel): …`, `docs: …`, `refs T-0007`.
- Une branche se fusionne dans `develop` après vérification, puis `develop` dans `main` pour une version.
- Chaque version reçoit un tag `v0.x.y`.
- Ne jamais pousser directement sur `main`.
- Ne jamais committer : `.env`, jetons, cookies, base `*.db`, `node_modules`.

---

## 3. Conventions techniques

- API REST sous `/api/v1/…` (le prototype actuel expose `/api/…`, migration prévue).
- Réponses JSON. Erreurs : `{ "error": "message en français" }`.
- Codes : 200, 201, 401, 403, 404, 409, 422, 500.
- Montants en **entiers de FCFA**. Devise `XAF`. Pays par défaut `CF`.
- Dates en ISO 8601.
- Interface en français. Noms de code en anglais.
- Un `company_id` sur toute table métier, filtré systématiquement.
- Toute action sensible écrit dans `audit_logs`.

---

## 4. Sécurité

- Mots de passe hachés (scrypt ou bcrypt). Jamais en clair, jamais en log.
- Sessions révocables. Jeton d'API avec expiration.
- Webhooks signés et idempotents.
- Identifiants routeur chiffrés en base.
- Pas de secret dans le dépôt. Utiliser `.env` (ignoré).

---

## 5. Définition de « terminé »

Une tâche est finie quand :

- [ ] le ticket est à jour et fermé ;
- [ ] le code respecte les conventions ci-dessus ;
- [ ] les exigences de la story sont couvertes, sans ajout ;
- [ ] une vérification a été exécutée et son résultat noté (commande, code HTTP, capture) ;
- [ ] la branche est poussée ;
- [ ] `docs/tickets/T-XXXX.md` contient le commit final.

---

## 6. État du projet

- Prototype : `app/` (Node 26 + Express 5 + SQLite natif), panel en HTML/CSS/JS simple.
- Maquettes : `mockups/` (13 écrans, identité GCFI).
- Étude du produit de référence : `docs/01-audit-xpeedmanage.md`.
- Spécification : `docs/02-spec-gcfi-telecom.md`.
- Stack cible à valider : Laravel 12 + Filament + PostgreSQL + Redis + Flutter (option A).
