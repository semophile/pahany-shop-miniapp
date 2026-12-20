// Migration guard: never publish a scaffold echo bot over the store.
export default async function () { throw new Error('Migration is not ready: source database and photos must be restored and verified.'); }
