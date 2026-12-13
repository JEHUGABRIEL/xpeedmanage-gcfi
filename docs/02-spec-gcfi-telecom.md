# GCFI Telecom — Spécification de l'application WiFi Zone

Version 0.1 — 13/12/2026 — document de travail
Base : audit de XpeedManage (docs/01-audit-xpeedmanage.md), adapté au marché centrafricain.

---

## 0. L'entreprise (source : gcfi-rca.com)

GCFI = **Gaveaux · Christian · Firme · Informatique**. Créée en 2017 par Gaveaux Christian Adriaque, à Bangui.
Trois activités :

1. **Intégration réseau** : LAN/WAN, Starlink, fibre optique, liaisons point à point, vidéosurveillance, cybersécurité.
2. **Formation certifiante** : MikroTik, cybersécurité, ISP Core et VPN.
3. **Boutique** d'équipements : Ubiquiti, MikroTik, TP-Link, serveurs et NAS.

Marques maîtrisées : Ubiquiti, MikroTik, Starlink, TP-Link, CCTV, fibre optique.
Références affichées : Orange RCA, Telecel, Banque Mondiale, Huawei.

**Le hotspot et le portail captif à tickets sont déjà un service vendu par GCFI.** L'application ne crée pas un métier : elle outille un service existant et le rend rentable à distance.

Contact : Rue du Marché Lakouanga, Bangui · +236 72 72 72 08 / 75 50 03 24 · gcfitelecom@gmail.com.
Identité : rouge **#C1272D**, logotype « G » blanc sur carré rouge, police **Inter**.
Le site tourne sur Next.js (Vercel), avec Supabase et Cloudinary.

## 1. Contexte RCA : ce qui change par rapport au Bénin

| Sujet | Bénin (XpeedManage) | RCA (GCFI) |
|---|---|---|
| Monnaie | XOF | **XAF** (BEAC / COBAC) |
| Mobile Money | MTN, Moov, Celtiis, Wave | **Orange Money ~85 %**, **Telecel Money ~12 %**, Nationlink Money < 3 % |
| MTN MoMo, Moov, Airtel, Wave | disponibles | **absents du pays** : ne pas les afficher |
| Réseau data | correct | 3G/4G limitée hors Bangui, data chère → l'app doit être légère |
| Terminaux | Android variés | Android d'entrée de gamme, écrans petits |
| Langues | français | français, plus **sango** à prévoir pour les écrans client |

**Conséquence n°1** : les prestataires de XpeedManage (FedaPay, FeexPay, CinetPay) ne couvrent pas la RCA. Il faut une autre chaîne d'encaissement (voir §3).
**Conséquence n°2** : la PWA Flutter de XpeedManage est trop lourde pour la 3G locale. Prendre une PWA légère ou une app Android native/Flutter de taille réduite.

---

## 2. Périmètre proposé

### MVP (phase 1, 6 à 8 semaines)

1. **Comptes et rôles** : propriétaire, gérant, caissier, revendeur. Un revendeur ne voit que son stock et ses ventes.
2. **Routeurs** : ajout d'un MikroTik (adresse, identifiants, test de connexion), groupes, état en ligne/hors ligne, WireGuard pour joindre un routeur derrière CGNAT.
3. **Profils tarifaires** : nom, durée, débit montant/descendant, prix, quota data.
4. **Tickets** : génération de codes, lot, impression, statut (en stock / vendu / utilisé / expiré).
5. **Ventes** : vente au comptoir, vente en ligne, vente en espèces, annulation avec motif.
6. **Paiement Mobile Money** : Orange Money et Telecel, encaissement et reversement.
7. **Tableau de bord** : recettes du jour/semaine/mois, sessions actives, stock de tickets, courbe 30 jours.
8. **Rapports** : export CSV/PDF par routeur, par revendeur, par moyen de paiement.
9. **Journal d'audit** : qui a vendu, annulé, retiré, modifié un tarif.

### Phase 2

- Import du parc Mikhmon (tickets et profils existants).
- App Android avec mode hors-ligne (vente sans réseau, synchronisation après).
- KYC des clients avec pièce d'identité.
- Notifications SMS/WhatsApp au client et à l'exploitant.
- Multi-langue français / sango.

### Phase 3

- Portail captif personnalisé aux couleurs de GCFI.
- Programme de fidélité et rechargement de compte.
- Connexion RADIUS pour les routeurs non MikroTik.

---

## 3. Encaissement : le point critique

La RCA n'a que trois wallets. Trois voies possibles :

| Voie | Avantages | Limites |
|---|---|---|
| **A. Orange Money WebPay en direct** (API Orange Developer, la RCA est listée) | Pas d'intermédiaire, tarif opérateur | Contrat marchand Orange Centrafrique, intégration et support à assurer seul, pas de Telecel |
| **B. Agrégateur qui couvre la RCA** (Monerails, Genuka Pay, Cashramp, Omno citent `CF` / `ORANGE_RCA`) | Une seule API, cartes incluses, reversements groupés | Frais supplémentaires, dépendance à un tiers, couverture Telecel à vérifier |
| **C. Orange + Telecel en direct** | Couverture maximale du marché | Deux contrats, deux intégrations |

Atout de GCFI : **Orange RCA et Telecel sont déjà ses clients**. Le dossier marchand Orange Money / Telecel Money se traite donc de gré à gré, sans passer par un agrégateur.

Constat mesuré chez XpeedManage : huit prestataires sont proposés (FedaPay, Moneroo, PawaPay, GetMiPay, CinetPay, FeexPay, NGSER, Ligdicash) et **aucun ne couvre la RCA**. Le pays est pourtant dans la liste d'inscription. C'est précisément l'erreur à ne pas reproduire : chez GCFI, un pays affiché doit avoir un moyen de paiement branché.

Recommandation : **démarrer par B** pour sortir vite (une seule intégration, cartes Visa/Mastercard en plus), **puis basculer Orange en direct** quand le volume justifie la négociation du taux. Prévoir dès le départ une couche `PaymentProvider` abstraite : XpeedManage a justement le défaut d'avoir trois prestataires différents selon le support.

À vérifier avant de coder : couverture réelle de **Telecel Money** chez l'agrégateur choisi, délai de reversement, frais (souvent 2 à 4 %), et exigences KYC marchand (NIF, RCCM, compte bancaire).

---

## 4. Architecture recommandée

```
Application mobile (Flutter, APK ~25 Mo)     PWA légère (option)
                     │  HTTPS / JSON + Bearer
                     ▼
        API Laravel 11 (REST /api/v1)  ── Redis (cache, files d'attente)
                     │                        │
        MySQL 8 / PostgreSQL          Horizon (jobs : SMS, tickets, sync routeur)
                     │
     ┌───────────────┼────────────────┬──────────────────┐
     ▼               ▼                ▼                  ▼
  Routeurs        Paiement          SMS              Stockage
  MikroTik        Orange/Telecel    (agrégateur local) tickets PDF
  (WireGuard +    webhooks          ou WhatsApp
   API 8728/8729)
```

Choix justifiés :

- **Même stack que XpeedManage (Laravel + Flutter)** : elle est éprouvée pour ce métier, les compétences se trouvent facilement, et l'API mobile est déjà pensée pour ça.
- **MySQL** plutôt que PostgreSQL : hébergement local plus courant et moins cher.
- **WireGuard** plutôt qu'OpenVPN : plus léger, adapté aux routeurs MikroTik récents (RouterOS 7) et aux liens 3G.
- **Files d'attente** : toute action routeur ou SMS passe par un job avec retry ; le panel ne doit jamais bloquer sur un routeur injoignable.
- **Idempotence** sur les webhooks de paiement : chaque transaction a une clé unique, un webhook rejoué ne crée pas deux tickets.

### Connexion aux routeurs

| Méthode | Usage |
|---|---|
| API RouterOS 8728 (ou 8729 TLS) | Lecture/écriture des users hotspot, profils, sessions |
| WireGuard | Tunnel permanent vers le routeur, indispensable derrière le NAT des opérateurs |
| SSH | Repli pour les anciennes versions |

Le serveur ne doit **jamais** exposer le mot de passe du routeur au mobile : c'est le backend qui parle au routeur, comme chez XpeedManage.

XpeedManage accepte trois types d'équipements : MikroTik, pfSense et Omada (TP-Link). C'est utile en RCA, où le parc n'est pas homogène.
Pour GCFI, l'ordre de priorité change : **MikroTik** (hotspot), puis **Ubiquiti** (parc déjà installé par GCFI), puis **TP-Link/Omada**. Starlink n'a pas de hotspot local : il sert de lien internet en amont, pas de contrôleur de tickets.

---

## 5. Modèle de données (tables principales)

```
users(id, name, email, phone, password, role, parent_id, is_active, last_login_at)
companies(id, name, nif, rccm, phone, address, currency='XAF', timezone='Africa/Bangui')
routers(id, company_id, group_id, name, host, api_port, api_user, api_password_enc,
        vpn_ip, model, ros_version, status, last_seen_at)
router_groups(id, company_id, name)
hotspot_profiles(id, company_id, name, duration_min, rate_up_kbps, rate_down_kbps,
                 data_quota_mb, price_xaf)
ticket_batches(id, company_id, router_id, profile_id, quantity, prefix, created_by)
tickets(id, batch_id, code, status, sold_at, sale_id, expires_at, used_at, printed_count)
sales(id, company_id, router_id, ticket_id, user_id, channel[online|cash|reseller],
      amount_xaf, currency, provider, provider_ref, status, idempotency_key, created_at)
payments(id, sale_id, provider, provider_ref, amount, fee, status, payload_json, paid_at)
payouts(id, company_id, account_id, amount, status, provider_ref, requested_by, processed_at)
payout_accounts(id, company_id, provider, msisdn, holder_name, is_default)
kyc_documents(id, company_id, msisdn, doc_type, doc_number, file_path, status, reviewed_by)
audit_logs(id, company_id, user_id, action, target_type, target_id, meta_json, ip, created_at)
subscriptions(id, company_id, plan, amount, starts_at, ends_at, status)
plans(id, code, name, price_xaf, max_routers, online_fee_percent)
```

Règles :

- Tout montant en **entier de FCFA** (pas de décimales : le XAF n'a pas de centimes).
- `company_id` sur chaque table métier, avec un scope global qui filtre par entreprise.
- Un ticket ne peut être vendu qu'une fois : contrainte unique sur `(router_id, code)` et mise à jour conditionnelle `WHERE status='in_stock'`.

---

## 6. Parcours de vente (cible : moins de 30 secondes)

**Vente en ligne**

1. Le client choisit un profil sur la page publique du hotspot.
2. Il saisit son numéro Orange ou Telecel.
3. Une demande de paiement part vers l'opérateur ; le client valide par USSD ou sur son téléphone.
4. Le webhook confirme → job de création du ticket sur le routeur → SMS avec le code.
5. Le ticket apparaît dans les ventes du jour.

**Vente au comptoir**

1. Le caissier choisit le profil → le prix s'affiche.
2. Espèces ou Mobile Money → « Vendre ».
3. Le code s'affiche, s'imprime ou s'envoie par SMS.

Cas d'erreur à traiter dès le MVP : paiement reçu mais routeur injoignable (ticket « en attente » puis rejeu automatique), webhook en double, annulation après utilisation, numéro non Orange/Telecel.

---

## 7. Tarification proposée pour la RCA

Le pouvoir d'achat est plus bas qu'au Bénin. Proposition à valider par GCFI :

| Offre | Prix | Inclus |
|---|---|---|
| Essai | 0 FCFA / 14 jours | 1 routeur, 50 tickets |
| Starter | 2 000 FCFA / mois | 1 routeur, transactions illimitées |
| Business | 5 000 FCFA / mois | 3 routeurs, 3 caissiers, rapports |
| Réseau | 12 000 FCFA / mois | 10 routeurs, revendeurs illimités |
| Commission | 4 % des ventes en ligne | 0 abonnement, 1 routeur |

Le modèle commission est le bon produit d'appel : l'exploitant ne paie que s'il gagne.

---

## 8. Sécurité et conformité

- 2FA (TOTP) obligatoire pour propriétaire et gérant.
- Mots de passe hachés (bcrypt/argon2), sessions révocables, expiration du token mobile.
- Chiffrement des identifiants routeur en base (clé applicative, pas en clair).
- Journal d'audit inaltérable pour les ventes, annulations et retraits.
- Webhooks signés et vérifiés, idempotence obligatoire.
- Sauvegardes quotidiennes chiffrées, test de restauration mensuel.
- Textes légaux rédigés pour la RCA (droit centrafricain, autorité de protection des données) : **à faire valider par un juriste local**, je ne peux pas l'affirmer depuis ici.
- Conditions d'utilisation sans promesse d'« uptime garanti ».

---

## 8 bis. Maquettes livrées

`mockups/index.html` (13 écrans : tableau de bord, vente rapide, ventes, tickets, routeurs, ajout de routeur, profils, reversements, revendeurs, clients et KYC, rapports, paramètres, application mobile) et `mockups/login.html`.
Elles servent de support de validation avec GCFI avant d'écrire le code.

## 9. Plan de livraison

| Semaine | Livrable |
|---|---|
| 1 | Maquettes des 12 écrans clés, validation GCFI, choix de l'agrégateur de paiement |
| 2–3 | Socle : auth, rôles, entreprises, routeurs, WireGuard |
| 3–4 | Profils, tickets, lots, impression |
| 4–5 | Ventes, caissier, tableau de bord |
| 5–6 | Paiement Orange/Telecel, webhooks, reversements |
| 6–7 | App mobile (login, dashboard, vente rapide, tickets) |
| 7–8 | Tests sur un routeur réel, recette, mise en production, formation |

---

## 10. Décisions à prendre avant de coder

1. **Encaissement** : agrégateur (lequel) ou Orange Money en direct ? Contrat marchand en cours ?
2. **Parc existant** : GCFI gère-t-elle déjà des MikroTik ? Combien ? Quels modèles et quelle version de RouterOS ? (détermine WireGuard et l'API)
3. **Plateforme** : Android seul, ou Android + PWA ?
4. **Langue** : français seul au lancement, ou français + sango ?
5. **Hébergement** : serveur local (Bangui) ou cloud (Europe/Afrique du Sud) ? Le choix change la latence et la conformité.
