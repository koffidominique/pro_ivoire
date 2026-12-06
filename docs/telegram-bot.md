# IvoirePro Telegram Customer Assistant

> **Attention : socle non validé pour la production.** L'audit dans [telegram-audit.md](telegram-audit.md) identifie notamment des divergences entre les fonctions SQL déployées et les migrations du dépôt, ainsi que des défauts d'idempotence et de confirmation. Ne pas appliquer les migrations ni activer le webhook en production avant leur résolution et des tests en environnement isolé.

Le bot Telegram est intégré au backend Go existant : il ne crée pas de backend métier parallèle et utilise la même base Supabase/PostgreSQL que la marketplace.

## Fonctions MVP

- Accueil et menu client en français.
- Consultation dynamique des catégories actives de métiers.
- Collecte guidée du besoin et de la position GPS du client.
- Enregistrement d'une demande préliminaire dans `telegram_leads`.
- Notification administrateur : désactivée en attendant une livraison fiable.
- Recherche de professionnels : temporairement indisponible en attendant la réconciliation SQL.
- Lien vers l'application web pour finaliser une demande officielle.

**Important :** une demande Telegram est un lead de préqualification, pas encore une intervention IvoirePro. La création d'une intervention officielle reste soumise à l'authentification du client et aux règles métier existantes.

## Variables serveur

Configurer dans l'environnement du backend Go :

- `TELEGRAM_BOT_TOKEN` : token fourni par BotFather.
- `TELEGRAM_WEBHOOK_SECRET` : secret aléatoire composé uniquement de lettres, chiffres, `_` et `-` (1 à 256 caractères).
- `TELEGRAM_ADMIN_CHAT_ID` : identifiant numérique du chat privé ou groupe de supervision (facultatif).
- `TELEGRAM_WEBHOOK_URL` : URL publique HTTPS du backend, sans slash final.
- `PUBLIC_APP_URL` : URL publique de la marketplace.

Ne jamais committer les vraies valeurs dans Git.

## Migration

Appliquer la migration :

```bash
supabase db push
```

Elle crée les tables de conversations, d'idempotence des updates et de leads Telegram. Les tables sont protégées par RLS et ne sont accessibles qu'au backend via sa connexion serveur.

## Définir le webhook Telegram

Après déploiement du backend avec les variables ci-dessus, exécuter depuis un environnement sécurisé :

```bash
curl -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d "{\"url\":\"https://api.example.com/api/v1/telegram/webhook\",\"secret_token\":\"${TELEGRAM_WEBHOOK_SECRET}\",\"allowed_updates\":[\"message\",\"callback_query\"],\"drop_pending_updates\":false}"
```

Remplacer le domaine d'exemple par le domaine HTTPS réel de l'API. Ne pas exposer le token dans des captures, tickets ou logs.

Vérifier la configuration :

```bash
curl "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo"
```

Le endpoint est `POST /api/v1/telegram/webhook`. Il vérifie l'en-tête `X-Telegram-Bot-Api-Secret-Token`, limite le corps à 1 MiB et utilise `update_id` pour éviter de traiter deux fois le même update.

## Parcours client MVP

1. `/start` affiche le menu.
2. « Faire une demande » affiche les catégories actives de `service_categories`.
3. Le client choisit un métier et décrit son besoin.
4. Le bot demande le partage de sa position Telegram.
5. Le backend enregistre un lead avec une référence `TGL-XXXXXXXX`. La notification administrateur est désactivée.
6. Le client reçoit la référence et un lien vers l'application pour ouvrir/compléter sa demande officielle.

## Limites connues du premier lot

- La liaison sécurisée d'un compte Telegram à un compte IvoirePro n'est pas encore implémentée.
- Le bot ne consulte pas encore l'historique privé des interventions et devis.
- Le bot ne confirme aucun paiement et n'accepte aucun devis à la place du client.
- Les fiches détaillées, coordonnées directes et disponibilités temps réel restent accessibles dans l'application ; le bot n'affiche qu'un aperçu des professionnels issus de la recherche PostGIS.
- Les notifications de statut d'intervention vers Telegram nécessitent le mécanisme de liaison de compte et un outbox/worker fiable.

## Tests avant mise en production

- Appliquer la migration sur un environnement de staging.
- Vérifier que le webhook refuse un secret invalide.
- Tester `/start`, catégorie, description et partage de position.
- Envoyer deux fois le même update et vérifier qu'un seul lead est créé.
- Vérifier que l'absence de chat administrateur ne bloque pas le lead.
- Vérifier que les tokens ne figurent ni dans les réponses HTTP ni dans les logs.
