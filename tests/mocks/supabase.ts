// In-memory stand-in for the Supabase client used by the stores.
// Every query is recorded in `calls`; tables return rows from `db`.
// Tests can make the next write fail with failNext("update" | "insert" | "delete").

type Row = Record<string, unknown>;
export interface Call {
  table: string;
  op: "select" | "insert" | "update" | "upsert" | "delete";
  row?: unknown;
  cols?: string;
  filters: [string, unknown][];
}

export const calls: Call[] = [];
export const rpcCalls: { fn: string; args: unknown }[] = [];
export const storageCalls: { op: string; bucket: string; path?: string; paths?: string[] }[] = [];
export const db: Record<string, Row[]> = {};
const failures = new Set<string>();

export function failNext(op: Call["op"]) {
  failures.add(op);
}
export function reset() {
  calls.length = 0;
  rpcCalls.length = 0;
  storageCalls.length = 0;
  failures.clear();
  for (const k of Object.keys(db)) delete db[k];
}

let nextId = 1000;

function builder(table: string) {
  const q: Call = { table, op: "select", cols: "*", filters: [] };
  const api = {
    select(cols?: string) {
      if (q.op === "select") q.cols = cols ?? "*";
      return api;
    },
    order: () => api,
    single: () => api,
    eq(col: string, v: unknown) {
      q.filters.push([col, v]);
      return api;
    },
    in(col: string, v: unknown) {
      q.filters.push([col, v]);
      return api;
    },
    insert(row: unknown) {
      q.op = "insert";
      q.row = row;
      return api;
    },
    upsert(row: unknown) {
      q.op = "upsert";
      q.row = row;
      return api;
    },
    update(row: unknown) {
      q.op = "update";
      q.row = row;
      return api;
    },
    delete() {
      q.op = "delete";
      return api;
    },
    then(resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) {
      calls.push(q);
      const fail = q.op !== "select" && failures.has(q.op);
      if (fail) failures.delete(q.op);
      let result: { data: unknown; error: unknown };
      if (fail) result = { data: null, error: { message: `${q.op} denied`, code: "42501" } };
      else if (q.op === "insert") {
        const rows = (Array.isArray(q.row) ? q.row : [q.row]).map((r) => ({
          id: nextId++,
          ...(r as Row),
        }));
        result = { data: Array.isArray(q.row) ? rows : rows[0], error: null };
      } else if (q.op === "select") {
        const base = table.replace(/_public$/, "");
        let rows = db[base] ?? [];
        if (q.cols && q.cols !== "*") {
          const keep = q.cols.split(",").map((c) => c.trim());
          rows = rows.map((r) =>
            Object.fromEntries(Object.entries(r).filter(([k]) => keep.includes(k))),
          );
        }
        result = { data: rows, error: null };
      } else result = { data: null, error: null };
      return Promise.resolve(result).then(resolve, reject);
    },
  };
  return api;
}

const channel = { on: () => channel, subscribe: () => channel };

export const supabase = {
  from: builder,
  channel: () => channel,
  rpc: async (fn: string, args: unknown) => {
    rpcCalls.push({ fn, args });
    return { data: 7, error: null };
  },
  auth: {
    getSession: async () => ({ data: { session: null } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  storage: {
    from: (bucket: string) => ({
      upload: async (p: string) => {
        storageCalls.push({ op: "upload", bucket, path: p });
        return { error: null };
      },
      remove: async (paths: string[]) => {
        storageCalls.push({ op: "remove", bucket, paths });
        return { error: null };
      },
      getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn.test/${bucket}/${p}` } }),
    }),
  },
};
