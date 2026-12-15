import pg from 'pg';
import { AsyncLocalStorage } from 'node:async_hooks';
import { Kysely, PostgresDialect, sql, type Transaction } from 'kysely';
import type { Database } from './schema.js';
import type { BusinessId } from '../core/types/ids.js';
import { viewerId } from './viewer.js';
import { storable } from './storable.js';

/**
 * Connection + tenant binding. (ADR-0005)
 *
 * Two rules enforced here:
 *  1. The pool connects as `nomi_app` — a role WITHOUT BYPASSRLS. RLS the
 *     application can bypass is decoration.
 *  2. Every unit of work runs inside a transaction that has SET LOCAL
 *     app.business_id. `set_config(..., true)` is transaction-scoped, which is
 *     what makes this safe under PgBouncer transaction pooling at 1,000 tenants.
 *     B0 (0177) — and `app.viewer_id`, the signed-in person a request runs as (`asViewer`, ./viewer.ts), so the
 *     database itself keeps an accountant to the books.
 */

export type Db = Kysely<Database>;
export type Tx = Transaction<Database>;

/** Pool knobs — provider-independent, env-tunable, safe defaults. */
const intEnv = (name: string, fallback: number): number => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

/**
 * The pg pool under each Db, for what a graceful stop reports (borrowed, idle, waiting) — `Kysely.destroy()` ends the
 * pool, and `Pool.end()` waits for every borrowed connection to come back.
 */
const POOLS = new WeakMap<Db, pg.Pool>();
export type PoolState = {
  readonly borrowed: number; readonly idle: number; readonly waiting: number;
  /** What each borrowed connection is doing. */
  readonly lent?: readonly string[];
};
type PoolClientInside = { readonly _connected?: boolean; readonly _activeQuery?: { readonly text?: string } | null };
/**
 * What each connection a pool has out is doing: still connecting, running a statement (its first words, which hold no
 * values: they travel apart as parameters), or holding on with none running. pg has no public way to ask, so this reads
 * its private fields; `tests/integration/graceful-stop.test.ts` holds them on the real pool, so an upgrade that moves
 * them fails there.
 */
export const lentDoing = (pool: pg.Pool): string[] => {
  const p = pool as unknown as { readonly _clients?: readonly PoolClientInside[]; readonly _idle?: readonly { readonly client: PoolClientInside }[] };
  const idle = new Set((p._idle ?? []).map((i) => i.client));
  return (p._clients ?? []).filter((c) => !idle.has(c)).map((c) => {
    if (!c._connected) return 'connecting';
    if (!c._activeQuery) return 'no statement running';
    return `running: ${(c._activeQuery.text ?? '?').replace(/\s+/g, ' ').trim().slice(0, 60)}`;
  });
};
export const poolState = (db: Db): PoolState | null => {
  const p = POOLS.get(db);
  return p ? { borrowed: p.totalCount - p.idleCount, idle: p.idleCount, waiting: p.waitingCount, lent: lentDoing(p) } : null;
};

/** A connection whose every parameter is one Postgres can hold (./storable.ts). */
class StorableClient extends pg.Client {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- pg's own overloads: text or config, values, callback
  override query(...args: any[]): any {
    if (Array.isArray(args[1])) args[1] = args[1].map(storable);
    return (super.query as (...a: unknown[]) => unknown)(...args);
  }
}

/**
 * Every session keeps UTC, whatever zone its Postgres was made with. A `::date` or an interval in a query is read in the
 * session's zone: on a database made in China, "due a day ago" was one day out for eight hours of every day, and an
 * invoice's reminder waited (2026-12-16). A day that is the shop's own is asked for by the workspace's zone, by name.
 */
const SESSION = '-c timezone=UTC';

export function createDb(connectionString: string): Db {
  const pool = new pg.Pool({
    connectionString,
    Client: StorableClient,
    max: intEnv('DATABASE_POOL_MAX', 10),
    connectionTimeoutMillis: intEnv('DATABASE_CONNECT_TIMEOUT_MS', 10_000),
    // Server-side ceiling on any single statement — a hung query returns
    // an error instead of holding a pool slot forever.
    options: `${SESSION} -c statement_timeout=${intEnv('DATABASE_QUERY_TIMEOUT_MS', 30_000)}`,
  });
  const db = new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
  POOLS.set(db, pool);
  return db;
}

/**
 * THE ADVISOR BATCH (2026-10-06) — the advisor's own pool: the same role (row security as ever), every
 * transaction read-only by the server's default (`default_transaction_read_only`), and small. The advisor
 * is handed this and nothing else, so a write it could ever attempt is refused by Postgres itself, not by
 * a convention (src/advisor/reads.ts also opens each read `read only`).
 */
export function createReadOnlyDb(connectionString: string): Db {
  const pool = new pg.Pool({
    connectionString,
    Client: StorableClient,
    max: intEnv('ADVISOR_POOL_MAX', 2),
    connectionTimeoutMillis: intEnv('DATABASE_CONNECT_TIMEOUT_MS', 10_000),
    options: `${SESSION} -c statement_timeout=${intEnv('DATABASE_QUERY_TIMEOUT_MS', 30_000)} -c default_transaction_read_only=on`,
  });
  const db = new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
  POOLS.set(db, pool);
  return db;
}

/**
 * The ONLY entry point for tenant-scoped work. Application code never touches
 * the raw pool: a query that forgets its WHERE clause returns zero rows, not
 * another customer's order book — the database refuses, not the developer.
 */
export async function withTenantTx<T>(
  db: Db,
  businessId: BusinessId,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  // Handed the transaction it is already inside (a reader called from within another's tenant work): the same
  // connection, already bound to this workspace. A second transaction there would take a second connection.
  if (db.isTransaction) {
    if (OPEN_TX.getStore() !== businessId) throw new Error('withTenantTx: handed a transaction bound to another workspace');
    return fn(db as Tx);
  }
  // THE CONNECTION CLIFF (2026-12-11) — a request that holds one pooled connection and asks the pool for a second
  // waits for a free one. With every connection held by such a request, they all wait on each other until the
  // connect timeout: 11 page loads at once on a pool of 10 gave 10-second waits and error 500s. So tenant work never
  // opens a transaction while one is open in the same call chain: pass the open `tx` instead (the branch above).
  if (OPEN_TX.getStore() !== undefined) nestedTenantTx();
  return db.transaction().execute(async (tx) => OPEN_TX.run(businessId, async () => {
    await sql`select set_config('app.business_id', ${businessId}, true), set_config('app.viewer_id', ${viewerId()}, true)`.execute(tx);
    return fn(tx);
  }));
}

/** The workspace whose tenant transaction is open in this call chain, if any. */
const OPEN_TX = new AsyncLocalStorage<BusinessId>();
/** Rule 192 — the same, for whoever must know whose work a call is (a model call picks the workspace's own key). */
export const openTenantId = (): string | undefined => OPEN_TX.getStore();

/**
 * A tenant transaction opened inside another: refused outside production, so a test finds it; in production it is
 * reported once per place and allowed, since refusing would turn a slow page into a broken one.
 */
const NESTED_SEEN = new Set<string>();
function nestedTenantTx(): void {
  const where = (new Error().stack ?? '').split('\n').slice(3, 5).map((l) => l.trim()).join(' < ');
  if (process.env['NODE_ENV'] !== 'production') {
    throw new Error(`withTenantTx opened inside another tenant transaction (pass the open tx instead): ${where}`);
  }
  if (NESTED_SEEN.has(where)) return;
  NESTED_SEEN.add(where);
  console.error(`[db] nested tenant transaction (a second pooled connection): ${where}`);
}

/**
 * Per-conversation serialisation (ADR-0004): two messages from one client must
 * never race on state. The advisory lock is transaction-scoped and released on
 * commit/rollback automatically.
 */
export async function lockConversation(tx: Tx, conversationId: string): Promise<void> {
  await sql`select pg_advisory_xact_lock(hashtextextended(${conversationId}, 0))`.execute(tx);
}
