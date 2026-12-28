---
name: new-migration
description: Change the database schema. Use for any new table, column, index, enum value or constraint.
---

1. Edit the model in `backend/app/models/`.
2. `npm run migration -- "what changes"` and read the new file in `backend/alembic/versions/`.
3. Write by hand what Alembic misses: enum values (`ALTER TYPE ... ADD VALUE`), renames, moving data.
4. If it drops or rewrites data, stop and ask the owner. The live database has people in it.
5. A new required column needs a `server_default`, because the live table has rows.
6. A new enum value also goes to `frontend/types/api.ts` and both message files.
7. `npm run test` migrates an empty database and compares the result with the models.
8. The model and the migration belong in one commit.
