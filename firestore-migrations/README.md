# firestore-migrations

Written records of data migrations. Each file describes one additive or reviewed change: new paths and fields, who may read and write them, and the order of deployment (apply reviewed `firestore.rules` first). The current record is [2026-12-20-issue-71.md](2026-12-20-issue-71.md). Name new files `YYYY-MM-DD-issue-N.md`. A migration is never run from here; it needs the owner's approval. Related: [data model](../docs/DATA_MODEL.md), [Firestore rules](../firestore.rules).
