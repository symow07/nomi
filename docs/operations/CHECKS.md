# Checking and merging a change

Four commands, on **Node 22** only: production and GitHub use it, and the runners refuse any other
(`.nvmrc`; on a Mac with nvm: `PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"`).

```bash
npm run check                               # types, layer boundaries, documents, unit tests
npm run trust                               # the scripted safety scenarios
npm run build
node tools/run-integration-isolated.mjs     # against a Postgres it starts and removes itself
```

- **A change to sending** also runs `node tools/pre-pilot.mjs --scripted`, before and after.
- **A change to the analysis prompt or the model** also runs `tools/check-person-model.mjs` against the live model,
  before and after, and never while the integration suite runs.
- A failed test is fixed at its cause. None is skipped, weakened or deleted to get green.

## Merging

**Never merge on github.com; always through `tools/gated-merge.sh`** `<number> <head sha>`. It merges only a pull
request based on `main`'s current head, with every check complete and green on that exact commit. A merge to `main`
deploys.

Before a change to the schema, a backup from the same hour exists ([BACKUP-RESTORE.md](BACKUP-RESTORE.md)). After the
deploy, `/health` is ok and the schema version is the one the build asks for.

## What is never done

- A connection address is never a command argument; the tools read it from the environment.
- An applied migration is never edited. A fix is a new one.
- A process or a folder somebody else started is left alone.
