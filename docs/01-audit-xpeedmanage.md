# Audit de XpeedManage (xpeedmanage.com)

Date de l'audit : 13/12/2026
Méthode : analyse des pages publiques, des en-têtes HTTP, du certificat TLS, du code de l'application web (Flutter) et des fichiers statiques.
Aucun compte n'a été créé et aucun paiement n'a été lancé. Les parties privées du panel n'ont donc pas été testées à la main (voir §9).

---

## 1. Ce qu'est le produit

Un SaaS de gestion de « WiFi Zone » (hotspot) pour l'Afrique de l'Ouest et centrale.
Il relie quatre briques :

1. **Des routeurs MikroTik** : création et gestion des tickets hotspot (users, profils, limites de débit et de durée).
2. **Des paiements Mobile Money** : le client paie, reçoit son code par SMS et le système crée le ticket sur le routeur.
3. **Un panel web** : revenus, sessions, tickets, revendeurs, KYC.
4. **Une application Android** (APK + même code en PWA) pour vendre et suivre depuis un téléphone.

Le client final du produit n'est pas l'internaute : c'est l'exploitant du hotspot (cybercafé, hôtel, quartier, revendeur).

Éditeur : Cotonou, Bénin. « Made in Africa ».

---

## 2. Offre et tarifs (relevés le 13/12/2026)

| Offre | Prix | Routeurs | Points clés |
|---|---|---|---|
| Essai | 0 FCFA / 30 jours | 1 | Accès complet au panel |
| Offre gratuite | 0 abonnement, **5 à 10 % par vente en ligne** | 1 | Reversement Mobile Money. Pays listés : Burkina, Bénin, Congo, Côte d'Ivoire, Niger, Sénégal, Togo (la RCA n'est **pas** dans cette liste) |
| Basique | 1 500 FCFA / mois | 1 | VPN par routeur, transactions illimitées, support WhatsApp |
| Pro (recommandé) | 4 000 FCFA / mois | 2 | idem |
| Premium | 5 000 FCFA / mois | 3 | idem |
| Premium Boost | 10 000 FCFA / mois | 6 | **non affichée sur le site** (vue dans l'API) |
| Diamond | 100 000 FCFA / mois | 50 | **non affichée sur le site** (vue dans l'API) |

Deux modèles superposés : **abonnement** (petits montants) et **commission sur transaction** (offre gratuite).
Le plafond est de 3 routeurs : au-delà, pas d'offre affichée (à confirmer).

---

## 3. Fonctionnalités annoncées

- Vente de tickets automatique, code envoyé par SMS.
- Mobile Money natif : « 20+ pays », cartes Visa/MasterCard.
- Gestion multi-routeurs (1 à 50) et groupes de routeurs.
- VPN intégré par routeur (accès WebFig / Winbox / Mikhmon à distance).
- Tableau de bord financier, graphiques, logs.
- Réseau de revendeurs avec espace dédié et contrôle des stocks.
- Reprise d'un parc existant : import des tickets et profils Mikhmon.
- Ventes en espèces enregistrées comme les ventes en ligne.
- Profils tarifaires (durée, débit, prix).
- KYC (pièce d'identité) pour la conformité locale.
- Reversements sur compte Mobile Money, soldes, demandes de retrait.
- Application Android 58,2 Mo annoncés (61 027 220 octets réels), version 1.3.2 du 04/10/2026, hors Play Store.

---

## 4. Parcours utilisateur observé

1. Page d'accueil (FR/EN, bascule côté navigateur).
2. CTA « Essayer gratuitement » → `/gestionspeed/register?plan=4`.
3. Formulaire d'inscription : nom, e-mail, téléphone, pays (25 pays), mot de passe + confirmation, acceptation CGU.
4. `/gestionspeed` redirige (302) vers `/gestionspeed/login`.
5. Login : e-mail, mot de passe, « se souvenir de moi », mot de passe oublié.
6. Panel : tableau de bord avec cartes KPI (revenu total, tickets vendus, ventes du jour, semaine, mois) et courbe 30 jours.

Menu latéral du panel : Tableau de bord, Paramètres & Compte, Routeurs, Ventes, Tickets, Tickets Types, Utilisateurs.

---

## 5. Architecture technique détectée

| Couche | Détail observé |
|---|---|
| Backend | **Laravel** sur **PHP 8.3.37** (cookies `XSRF-TOKEN` et `xpeed-manage-session`, CSRF) |
| Hébergement | **Hostinger** (en-têtes `platform: hostinger`, `panel: hpanel`), CDN `hcdn`, IP 5.252.75.119 et 88.222.223.48, TLS Let's Encrypt (valide jusqu'au 15/02/2027) |
| Site vitrine | HTML statique + **Tailwind CDN**, **Alpine.js 3.x.x (unpkg, version flottante)**, **three.js r128** en fond animé |
| Application web | **Flutter Web** sur `pwa.xpeedmanage.com` (CanvasKit), dernier build le 04/10/2026 |
| Application Android | APK Flutter 61 Mo servi par Laravel, rate-limit 30 |
| API | REST JSON `/api/v1/...`, token **Bearer** stocké via `flutter_secure_storage` |
| Paiement dans l'app | SDK **FeexPay** (`api-v2.feexpay.me`) injecté en WebView ; la vitrine parle plutôt de FedaPay, CinetPay, Moneroo, Wave |

Écart à noter : la politique de confidentialité cite **DigitalOcean** comme hébergeur, alors que les en-têtes montrent **Hostinger**.

### 5.1 Carte des endpoints de l'API mobile

Extraite du bundle `main.dart.js` (3,9 Mo). Elle donne le modèle fonctionnel réel :

```
/api/v1/auth/login | register | logout | me | forgot-password
/api/v1/app/version
/api/v1/dashboard/stats | trend | by-router | stock-reel | mikhmon-revenue
/api/v1/routers, /routers/{id}, /router-groups
/api/v1/tickets, /tickets/{id}, /ticket-types, /ticket-types/{id}
/api/v1/hotspot-users, /hotspot-users/{id}, /hotspot-users/stats
/api/v1/sales, /sales/{id}, /quick-sale, /quick-sale/lookup
/api/v1/ticket-imports, /ticket-imports/{id}      ← import Mikhmon
/api/v1/collaborators, /collaborators/{id}, /collaborators/lookup
/api/v1/kyc-physique/register
/api/v1/payment-configs, /payment-configs/{id}
/api/v1/reversements/soldes | comptes | comptes/{id} | demandes | demandes/{id} | code | routeurs/{id}
/api/v1/reports/sales, /reports/sales/{id}
/api/v1/subscription, /subscription/checkout, /subscription/providers
/api/v1/offre/gratuite | offre/gratuite/disponibilite | offre/choix
/api/v1/support-tickets
/api/v1/voucher-print-settings
```

Lecture : « collaborator » = revendeur/employé, « reversement » = retrait des recettes, « quick-sale » = vente au comptoir, « voucher-print-settings » = impression des tickets. Le module de vente est donc séparé du module réseau, ce qui est la bonne découpe.

---

## 6. Tests exécutés et résultats

| Test | Résultat |
|---|---|
| Accueil, 3 mesures | TTFB ≈ 0,74 s, total ≈ 1,0 s, 100 931 octets de HTML |
| En-têtes de sécurité | `X-Frame-Options`, `nosniff`, `Referrer-Policy`, HSTS 180 jours : OK. CSP réduite à `upgrade-insecure-requests` : faible |
| Certificat TLS | Valide, Let's Encrypt, SAN `www` + apex, expiration 15/02/2027 |
| `robots.txt` | 200, tout autorisé |
| `sitemap.xml` | **404** |
| `/tarifs`, `/demo`, `/application`, `/fonctionnalites` | **404** (ce sont des ancres, pas des pages : perte de SEO) |
| Bouton « Voir la Démo » | **Aucun lien** (`href` absent) : bouton mort |
| `manifest.webmanifest` sur la PWA | Renvoie du **HTML** (fallback SPA), mauvais type MIME |
| Image de partage social (OG) | PNG de **520 Ko**, trop lourd pour WhatsApp/Facebook |
| Téléchargement APK | 200, 61 027 220 octets, `Content-Disposition` correct |
| Rate limit APK | 30 téléchargements par fenêtre |
| `/gestionspeed` | 302 vers `/gestionspeed/login` : correct |
| Inscription | Champs serveur présents, CSRF actif, pas de vérification SMS visible à l'inscription |

---

## 7. Points faibles relevés

**Produit / commercial**

1. **La RCA est proposée à l'inscription, mais aucun moyen d'encaisser en RCA n'est branché.** FedaPay, FeexPay et CinetPay ne couvrent pas la Centrafrique. Un opérateur de Bangui peut créer son compte et rester bloqué à l'encaissement. C'est le défaut le plus grave, et il concerne directement GCFI.
2. La vitrine vend « 20+ pays » et « 100 % uptime garanti » : promesse non mesurable, risquée juridiquement.
3. Deux prestataires de paiement différents selon le support (FeexPay dans l'app, FedaPay dans les CGU, CinetPay/Moneroo/Wave dans les logos) : la chaîne réelle n'est pas claire.
4. Pas de page démo ni de vidéo : l'acheteur doit s'inscrire pour voir l'outil.
5. Plafond de 3 routeurs sur l'offre payante : pas de tarif au-delà.
6. Prix exprimés en FCFA sans équivalent pour les pays à monnaie différente (Ghana, Nigeria, Kenya…).

**Technique**

7. Tailwind chargé par CDN en production (compilation dans le navigateur, script bloquant).
8. `three.js` complet pour un simple fond animé.
9. Alpine.js en version flottante `3.x.x` : une mise à jour amont peut casser le site sans déploiement.
10. PWA Flutter : première visite lourde (CanvasKit), mauvais pour un réseau 3G centrafricain.
11. Pas de sitemap, pages 404 sur les URL attendues, balise `manifest` cassée : SEO faible.
12. Politique de confidentialité incohérente avec l'hébergement réel.
13. Aucun 2FA visible sur le panel, qui commande pourtant de l'argent et des routeurs.
14. La date « Dernière mise à jour » des CGU est générée automatiquement (elle affiche la date du jour).
15. APK de 61 Mo servi par le même serveur que le panel : consommation de bande passante sur l'hébergement mutualisé.

---

## 8. Ce qu'il faut copier, ce qu'il faut éviter

**À copier**

- La découpe : Routeurs / Tickets / Ventes / Reversements / Utilisateurs / Rapports.
- La vente au comptoir (`quick-sale`) et les revendeurs (`collaborators`).
- L'import du parc Mikhmon : c'est l'argument qui fait basculer un exploitant existant.
- Les profils tarifaires réutilisables et l'impression des tickets.
- L'app mobile qui fait la même chose que le panel, pas une version dégradée.
- Le modèle à deux vitesses : abonnement pour les petits, commission pour les nouveaux.

**À ne pas copier**

- Le CDN Tailwind, la version flottante d'Alpine, three.js.
- Les promesses « 100 % uptime ».
- Un tarif qui ne couvre pas le pays où l'on vend.
- Un panel sans 2FA ni journal d'audit.

---

## 9. Test de l'intérieur (compte d'essai GCFI Telecom)

Compte créé le 13/12/2026 par l'API : utilisateur #117, entreprise #96 « GCFI Telecom », essai 30 jours, 1 routeur autorisé.
Parcours : les 20 écrans du menu, connexion web, création d'un routeur, création d'un tarif, formulaires de paiement et de revendeur.
Aucune erreur 500, aucune erreur JavaScript dans la console pendant le parcours.

### Ce qui marche bien

- Inscription immédiate, panel accessible sans délai.
- Interface Filament propre et homogène, graphiques corrects.
- Création d'un routeur en 3 champs (nom, domaine, type).
- Création d'un tarif en 4 champs (nom, montant, validité, routeur), réussie du premier coup.
- Module KYC, logs de sessions et logs de trafic (DPI) présents dès l'essai.
- Espace revendeur et comptes de gestion séparés.

### Défauts constatés à l'usage

| # | Constat | Gravité |
|---|---|---|
| 1 | **Toute la plateforme affiche XOF**, y compris pour une entreprise centrafricaine. Le pays n'est pas enregistré par l'API d'inscription (`country: null`) et l'onglet « Paramètres Plateforme » ne contient qu'un champ : *Nom commercial*. Pas de choix de devise. | Bloquant pour GCFI |
| 2 | L'écran « Gestion du Compte » affiche un bouton « Enregistrer les modifications » **sans aucun champ à modifier**. Aucun formulaire de profil (nom, e-mail, téléphone). | Élevée |
| 3 | La page « Tickets » ne propose que **« Importer des Tickets CSV »**. Aucun bouton de génération de tickets dans le panel. Sans routeur connecté, on ne peut pas vendre. | Élevée |
| 4 | Le sélecteur de routeur des tarifs est un widget Choices qui masque le `select` natif (0 option visible dans le DOM). Clavier et lecteur d'écran ne l'atteignent pas. | Moyenne |
| 5 | Les **reversements sont fermés** sur l'offre d'essai : `403 — Les reversements ne sont pas ouverts pour cette entreprise.` Rien ne l'annonce avant l'inscription. | Moyenne |
| 6 | Le jeton d'API n'expire jamais (`expires_at: null`) et l'API renvoie `Access-Control-Allow-Origin: *`. | Moyenne |
| 7 | L'inscription par API ne vérifie pas l'e-mail et donne le rôle `admin` tout de suite. Aucun 2FA visible dans les 20 écrans. | Moyenne |
| 8 | Le menu propose trois niveaux de comptes (Comptes de gestion / Revendeurs / Utilisateurs) sans expliquer la différence. L'entrée « Réseau & Routeurs » apparaît deux fois. | Faible |
| 9 | Fautes dans l'interface : « Mes Asssistances Support », « Log De Traffics », « Tarif Types Tickets ». | Faible |

### Offres réellement proposées (API, pas le site)

Essai · Basique 1 500 (1 routeur) · Pro 4 000 (2) · Premium 5 000 (3) · **Premium Boost 10 000 (6)** · **Diamond 100 000 (50)**.
Les deux dernières n'apparaissent nulle part sur la page publique.

### Prestataires de paiement réellement disponibles

FedaPay, Moneroo, PawaPay, GetMiPay, CinetPay, FeexPay, NGSER, Ligdicash.
**Aucun ne couvre la Centrafrique.** Le pays est pourtant proposé à l'inscription.

## 10. Ce qui n'a pas été testé

- **Le paiement de bout en bout** : aucun compte marchand Orange Money ni Telecel n'est disponible ici, donc pas de test de webhook ni de reversement réel.
- **La création du ticket sur un vrai routeur** : aucun MikroTik physique n'est branché. Le module VPN est resté à « Non configuré ».
- **L'import CSV Mikhmon** : pas de fichier de production à essayer.
- **Les droits d'un revendeur connecté** : compte revendeur non créé (il faut des routeurs assignés).
- **L'application Android** : APK non installé, aucun téléphone branché.
- **La charge et la disponibilité dans le temps** : mesure faite sur quelques requêtes, pas sur plusieurs jours.
