# functions

Firebase Cloud Functions (Node.js 22, region `europe-west1`) for the request service: validated request submission and chat messages, quotas, administrator checks and Web Push delivery through Firebase Cloud Messaging. This directory has its own `package.json` and lockfile and stays on Node 22 while the rest of the repository uses Node 24 (`.nvmrc`).

| File                                           | Responsibility                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [index.mjs](index.mjs)                         | Function entry points (callables, triggers, health endpoint)                                                       |
| [domain.mjs](domain.mjs)                       | Pure validation and rules shared with the isolated tests                                                           |
| [configure-service.mjs](configure-service.mjs) | One-time activation of the push configuration; uses application default credentials, never a key in the repository |

Related: [request service deployment](../docs/request-service-deployment.md), [requests and notifications](../docs/requests-and-notifications.md), [Firestore rules](../firestore.rules). Tests: [request-service.cjs](../tests/request-service.cjs). Deploying is a cloud change and needs the owner's approval. Do not commit service account keys.
