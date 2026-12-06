# Audit initial Telegram — 6 décembre 2026

## Périmètre et statut

Audit statique du dépôt et lecture des métadonnées de deux projets Supabase accessibles, sans modification distante. La branche distante `feature/telegram-customer-assistant` (390236d) a le même contenu que le point de départ de la branche de travail ; aucun changement de branche n'a été effectué. Ce diagnostic n'est pas une validation de production. Le projet Supabase cible reste à confirmer : `pro_ivoire` et `ivoirepro-services` sont tous deux accessibles.

## Existant

- Route publique chi `POST /api/v1/telegram/webhook`, secret d'en-tête, limite de corps de 1 Mio ; appels HTTP Telegram avec délai et vérification de `ok`.
- États en base `IDLE`, `WAIT_CATEGORY`, `WAIT_DESCRIPTION`, `WAIT_LOCATION` ; catégories actives, description, position GPS et création d'un lead distinct d'une intervention. Unicité par `telegram_update_id` et référence `TGL-...`.
- Tables Telegram déclarées avec RLS activée et aucune politique d'accès public. L'accès dépend du rôle PostgreSQL effectivement utilisé par le backend, à vérifier ; RLS ne protège pas d'un rôle propriétaire ou BYPASSRLS.
- Auth JWT/JWKS, profils et rôles existent. `profiles.id` référence `auth.users.id`. Les professionnels référencent un profil utilisateur ; les interventions ont un client, une catégorie, une commune et éventuellement un professionnel et un service. Les devis référencent les interventions et professionnels. Des notifications et préférences génériques, ainsi que des fonctionnalités d'administration, existent déjà.
- `interventions.Handler.Create` contient directement insertion et validations HTTP, pas de service métier de création partagé identifié. Il exige notamment titre, description, adresse et commune ; un lead Telegram GPS seul ne suffit pas. Ne pas contourner ce handler par une insertion parallèle : extraire un service partagé et ses contrôles avant conversion.
- Statuts métier dans `internal/interventions/state_machine.go` : DRAFT, SUBMITTED, SEARCHING, OFFERED, ACCEPTED, EN_ROUTE, ARRIVED, DIAGNOSIS, QUOTE_PENDING, QUOTE_ACCEPTED, QUOTE_REJECTED, IN_PROGRESS, COMPLETED_PENDING_CONFIRMATION, PAYMENT_REPORTED, CLOSED, DECLINED, EXPIRED, CANCELLED et DISPUTED. Les règles de transition et les contrôles de propriété existants doivent rester la référence, après validation de leur cohérence avec le SQL déployé.

## Divergence SQL critique

Dans la migration du dépôt `202611300005`, `search_professionals_nearby(double precision, double precision, numeric, uuid, uuid, boolean, numeric)` prend une **note minimale** en septième paramètre ; elle recherche autour de `base_location`, tient compte du rayon du professionnel et filtre les profils suspendus/inactifs. Le bot transmet `0` comme septième argument et exclut les données de démonstration dans sa requête.

Dans les deux projets Supabase inspectés, la fonction exposée a pour signature `(double precision, double precision, double precision, uuid, uuid, boolean, integer)` : le dernier paramètre est **p_limit**, et `0` produit une liste vide. Dans `pro_ivoire`, la définition consultée utilise le centre de la commune et ne contient pas les mêmes filtres de suspension/activité ni de rayon de service. La définition détaillée du second projet n'a pas été comparée. Il faut réconcilier les schémas, règles et migrations et tester l'appel sur l'environnement cible avant de corriger la recherche : remplacer aveuglément 0 par 5 changerait le sens du paramètre sur une base créée depuis le dépôt.

Les deux historiques distants contiennent des migrations `001_all_migrations` à `006_all_migrations_fixed` datées du 1er décembre, aux versions différentes de celles du dépôt. Les tables `telegram_conversations`, `telegram_updates` et `telegram_leads` sont absentes des deux projets inspectés ; `profiles`, `professional_profiles`, `interventions` y ont RLS activée. La concordance complète des colonnes, contraintes, politiques, rôles effectifs et de l'authentification distante n'a pas été établie. Ne pas lancer `supabase db push` en production avant rapprochement des historiques et validation sur une base isolée.

## Défauts bloquants et risques

1. Le fichier Telegram initial ne se compile pas : accolade manquante en fin de `nearbyProfessionals` et deux appels à une fonction retournant une seule valeur affectés à deux variables. Correction locale ciblée effectuée ; compilation non vérifiée faute de Go.
2. Une réclamation `processing=true` survivant à un crash reste bloquée indéfiniment ; un double reçu pendant le traitement obtient 200 et peut être perdu si le premier échoue. La suppression de la réclamation après une erreur peut rejouer des effets déjà réalisés. Les mises à jour et changements de conversation ne sont pas transactionnels, ni sérialisés par chat ; l'écriture de fin est ignorée. L'unicité du lead ne rend pas les messages et notifications exactement uniques.
3. Le lead est enregistré immédiatement après GPS, sans récapitulatif ni consentement explicite ; `/cancel` et `/help` ne sont pas gérés, `/menu` ne remet pas l'état à zéro ; aucun délai d'expiration ni contrôle robuste des transitions ou des groupes. `find_pro` déclenche le même parcours que la demande.
4. L'échec de lecture d'une conversation est assimilé à son absence ; les échecs de recherche et de notification administrateur sont masqués. L'envoi synchrone et les appels réseau entraînent des délais et des incohérences après reprise ; aucune outbox fiable.
5. Le partage de la position exacte et de la description avec le chat administrateur configuré était excessif ; il a été retiré localement, au profit de la seule référence. L'autorisation et les processus d'accès administrateur restent à définir.
6. Les catégories sont limitées à 30 sans pagination, descriptions sans maximum, coordonnées sans validation explicite. Aucun lien de profil, recherche par commune, liaison, suivi, support traçable ou préférence Telegram n'est implémenté. La disponibilité n'est pas vérifiée indépendamment.
7. `TELEGRAM_WEBHOOK_URL` est chargé mais n'enregistre pas automatiquement le webhook. `.env.example` définissait deux fois `PUBLIC_APP_URL` : doublon corrigé localement. Ne jamais utiliser les URL d'exemple comme valeurs de production.
8. La limitation globale est en mémoire et ne constitue pas une protection distribuée ciblée. Les réponses d'erreur réseau peuvent contenir l'URL du bot si elles sont journalisées ailleurs : un futur client doit systématiquement expurger les secrets.

## Plan et jalons

1. Confirmer le projet cible, inventorier schéma/fonctions/RLS et historique réel, préparer une base de test isolée et réconcilier les migrations. Installer Go 1.23 et les dépendances ; établir une référence de tests avant déploiement.
2. Reconcevoir l'idempotence avec traitement transactionnel, sérialisation par conversation et récupération des réclamations expirées ; isoler les effets externes, vérifier toutes les erreurs et tester crash, concurrence et rejeu. Ne pas promettre une livraison exactement unique à Telegram, qui ne fournit pas de clé d'idempotence pour sendMessage.
3. Ajouter validation et transitions strictes, commandes et expiration, confirmation explicite persistée et tests ; séparer recherche publique et lead, corriger la recherche selon le contrat SQL réellement retenu, avec données vérifiées et pagination.
4. Ensuite seulement : liaison à usage unique initiée depuis le compte authentifié ; service métier partagé et conversion idempotente ; suivi privé ; outbox transactionnelle et worker ; assistance et administration avec les autorisations existantes.
5. Tester chaque phase, confidentialité et non-régression en staging avant toute mise en service. Définir conservation, révocation, observabilité et reprise opérationnelle.

## Vérifications effectuées et limites

- `gofmt -w .`, `go test ./...`, `go vet ./...`, `go build ./...` tentés dans `backend/go-api` : impossibles, `gofmt` et `go` absents ; aucune conclusion de compilation ou de test.
- `npm ci --ignore-scripts` : échec ERESOLVE (Vite 8.4.0 réclame esbuild ^0.27 ou ^0.28 alors que le projet indique ^0.25). `npm run lint` et `npm run build` ont été tentés mais échouent car `tsc` et `vite` ne sont pas installés.
- Contrôle statique de l'ordre des migrations du dépôt, métadonnées et historique de deux projets distants ; aucune migration appliquée. Pas de test d'intégration PostgreSQL/PostGIS, d'auth ou RLS effectifs, de webhook Telegram, de charge, ni de non-régression métier.
- Aucune fonctionnalité avancée ni mise en production n'est déclarée terminée. Les corrections locales sont un premier déblocage, pas une consolidation validée.

## Début de consolidation locale — lot suivant

Le webhook compare désormais le secret en temps constant, rejette les JSON invalides, multiples ou trop volumineux et accepte `update_id=0`. Les messages de groupes et canaux sont ignorés. `/start`, `/menu` et `/cancel` réinitialisent la conversation ; `/help` indique que l'assistance Telegram n'est pas disponible. Une sélection de catégorie périmée ne modifie plus une conversation dans un autre état. Un doublon encore en cours reçoit une erreur temporaire au lieu d'un accusé de réception prématuré ; les erreurs de finalisation ne sont plus ignorées. Les erreurs réseau Telegram ne retournent plus l'URL contenant le token. Les imports inutilisés dans le suivi ont été supprimés.

Ces mesures ne résolvent **pas** la récupération après crash ni l'atomicité entre les états, les leads et les appels Telegram. Les réclamations abandonnées peuvent toujours bloquer un update, et une erreur après un effet externe peut entraîner un nouvel envoi. La confirmation du lead, la recherche, les transactions et les tests d'intégration restent à réaliser avant toute activation.

Un outil Go temporaire 1.27.4 a été obtenu pour les vérifications locales. `go test ./...`, `go vet ./...` et `go build ./...` réussissent avec un **modfile temporaire** remplaçant plusieurs dépendances inaccessibles par des copies locales téléchargées depuis GitHub ; ce n'est pas une validation avec Go 1.23 ou avec les dépendances résolues normalement. Les tests unitaires ajoutés couvrent notamment secret, validation du JSON et réponses du client Telegram ; ils ne testent ni la base, ni le webhook de bout en bout, ni la concurrence. `gofmt` a été appliqué aux fichiers Telegram modifiés seulement pour éviter un reformatage massif du dépôt. Aucun changement distant n'a été effectué.

## Consolidation transactionnelle locale — lot en cours

La réclamation d'update, les changements de conversation, le lead et le marquage de fin utilisent désormais une transaction PostgreSQL unique. Un verrou consultatif transactionnel par chat refuse temporairement un traitement concurrent, et une erreur avant commit annule les écritures. Les anciens enregistrements déjà bloqués en `processing=true` ne sont pas automatiquement repris : leur traitement exige une procédure vérifiée en staging, notamment si l'ancienne version du serveur tourne encore. Les transactions et verrous n'ont pas encore été testés sur PostgreSQL : ne pas activer le webhook.

La transaction actuelle reste ouverte pendant l'appel Telegram : une réponse envoyée avant un échec de commit peut être répétée ou annoncer prématurément un lead non enregistré. Ce compromis n'est pas une garantie de livraison et doit être remplacé par une architecture d'effets sortants persistés et testés avant production. Les messages d'administrateur ne sont plus envoyés dans ce parcours et la recherche Telegram est signalée indisponible tant que la signature SQL et les règles de sélection ne sont pas réconciliées ; le code de recherche initial est conservé pour son adaptation ultérieure. La création du lead reste sans confirmation explicite, et doit être modifiée avant mise en service.

La description est limitée à 8–1 000 caractères Unicode ; les coordonnées sont vérifiées. Tests Go, vet et build ont de nouveau réussi avec le modfile et le compilateur temporaires décrits ci-dessus, y compris les nouveaux tests unitaires de validation. Aucun test d'intégration transactionnelle, de reprise après crash, d'ordre ou de concurrence n'a été réalisé ; aucune migration distante n'a été appliquée.
