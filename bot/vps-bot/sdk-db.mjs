// Minimal Drizzle-compatible SQLite schema & query builder backed by Node 22 built-in node:sqlite.

function makeCol(colName, sqlType, kind) {
  const col = {
    __isCol: true,
    name: colName,
    sqlType,
    kind,
    isPrimaryKey: false,
    autoIncrement: false,
    isNotNull: false,
    isUnique: false,
    hasDefault: false,
    defaultVal: undefined,
    table: null,
    jsKey: null,
    primaryKey(opts) {
      this.isPrimaryKey = true;
      if (opts && opts.autoIncrement) this.autoIncrement = true;
      return this;
    },
    notNull() {
      this.isNotNull = true;
      return this;
    },
    unique() {
      this.isUnique = true;
      return this;
    },
    default(val) {
      this.hasDefault = true;
      this.defaultVal = val;
      return this;
    },
    deprecated() {
      return this;
    },
  };
  return col;
}

export function integer(name) { return makeCol(name, 'INTEGER', 'integer'); }
export function text(name) { return makeCol(name, 'TEXT', 'text'); }
export function real(name) { return makeCol(name, 'REAL', 'real'); }
export function boolean(name) { return makeCol(name, 'INTEGER', 'boolean'); }
export function json(name) { return makeCol(name, 'TEXT', 'json'); }

export function index(name) {
  return {
    __isIndex: true,
    name,
    columns: [],
    on(...cols) {
      this.columns = cols;
      return this;
    },
  };
}

export function table(tableName, colsDef, idxFn) {
  const tbl = {
    __isTable: true,
    __name: tableName,
    __cols: {},
    __bySql: {},
    __indexes: [],
  };
  for (const [jsKey, col] of Object.entries(colsDef)) {
    col.table = tbl;
    col.jsKey = jsKey;
    tbl[jsKey] = col;
    tbl.__cols[jsKey] = col;
    tbl.__bySql[col.name] = col;
  }
  if (typeof idxFn === 'function') {
    const idxMap = idxFn(tbl) || {};
    for (const idx of Object.values(idxMap)) {
      if (idx && idx.__isIndex) tbl.__indexes.push(idx);
    }
  }
  return tbl;
}

export function eq(col, value) {
  return { __op: 'eq', col, value };
}

export function and(...conds) {
  return { __op: 'and', conds: conds.filter(Boolean) };
}

export function asc(col) {
  return { __dir: 'ASC', col };
}

export function desc(col) {
  return { __dir: 'DESC', col };
}

function toDbValue(col, val) {
  if (val === undefined || val === null) return null;
  if (col.kind === 'boolean') return val ? 1 : 0;
  if (col.kind === 'json') return JSON.stringify(val);
  return val;
}

function fromDbValue(col, val) {
  if (val === undefined || val === null) return null;
  if (col.kind === 'boolean') return Boolean(val);
  if (col.kind === 'json') {
    if (typeof val !== 'string') return val;
    try { return JSON.parse(val); } catch { return val; }
  }
  return val;
}

function mapRow(tbl, row, selectedShape = null) {
  if (!row) return undefined;
  const out = {};
  if (selectedShape) {
    for (const [alias, col] of Object.entries(selectedShape)) {
      out[alias] = fromDbValue(col, row[col.name]);
    }
    return out;
  }
  for (const [jsKey, col] of Object.entries(tbl.__cols)) {
    out[jsKey] = fromDbValue(col, row[col.name]);
  }
  return out;
}

function compileWhere(cond, params) {
  if (!cond) return '';
  if (cond.__op === 'eq') {
    if (cond.value === null || cond.value === undefined) {
      return `"${cond.col.name}" IS NULL`;
    }
    params.push(toDbValue(cond.col, cond.value));
    return `"${cond.col.name}" = ?`;
  }
  if (cond.__op === 'and') {
    const parts = cond.conds.map((c) => compileWhere(c, params)).filter(Boolean);
    return parts.length ? `(${parts.join(' AND ')})` : '';
  }
  throw new Error(`Unsupported WHERE op: ${cond.__op}`);
}

export function ensureTables(sqlite, schemaExports) {
  for (const exp of Object.values(schemaExports)) {
    if (!exp || !exp.__isTable) continue;
    const colDefs = [];
    for (const col of Object.values(exp.__cols)) {
      let def = `"${col.name}" ${col.sqlType}`;
      if (col.isPrimaryKey) {
        def += col.autoIncrement ? ' PRIMARY KEY AUTOINCREMENT' : ' PRIMARY KEY';
      }
      if (col.isNotNull && !col.isPrimaryKey) def += ' NOT NULL';
      if (col.isUnique && !col.isPrimaryKey) def += ' UNIQUE';
      if (col.hasDefault) {
        const dv = toDbValue(col, col.defaultVal);
        if (typeof dv === 'string') def += ` DEFAULT '${dv.replace(/'/g, "''")}'`;
        else if (typeof dv === 'number') def += ` DEFAULT ${dv}`;
      }
      colDefs.push(def);
    }
    sqlite.exec(`CREATE TABLE IF NOT EXISTS "${exp.__name}" (${colDefs.join(', ')})`);
    for (const idx of exp.__indexes) {
      const cols = idx.columns.map((c) => `"${c.name}"`).join(', ');
      if (cols) {
        sqlite.exec(`CREATE INDEX IF NOT EXISTS "${idx.name}" ON "${exp.__name}" (${cols})`);
      }
    }
  }
}

export function createDb(sqlite) {
  return {
    async $count(tbl, whereCond = null) {
      const params = [];
      const w = compileWhere(whereCond, params);
      const sql = `SELECT COUNT(*) AS cnt FROM "${tbl.__name}"${w ? ` WHERE ${w}` : ''}`;
      const row = sqlite.prepare(sql).get(...params);
      return Number(row?.cnt || 0);
    },

    select(shape = null) {
      const st = { shape, tbl: null, whereCond: null, orderClauses: [], limitVal: null };
      const q = {
        from(tbl) { st.tbl = tbl; return q; },
        where(cond) { st.whereCond = cond; return q; },
        orderBy(...orders) { st.orderClauses.push(...orders); return q; },
        limit(n) { st.limitVal = Number(n); return q; },
        _build() {
          const cols = st.shape
            ? Object.values(st.shape).map((c) => `"${c.name}"`).join(', ')
            : '*';
          const params = [];
          const w = compileWhere(st.whereCond, params);
          const ord = st.orderClauses.length
            ? ` ORDER BY ${st.orderClauses.map((o) => `"${o.col.name}" ${o.__dir}`).join(', ')}`
            : '';
          const lim = st.limitVal != null ? ` LIMIT ${Math.max(0, Math.floor(st.limitVal))}` : '';
          return { sql: `SELECT ${cols} FROM "${st.tbl.__name}"${w ? ` WHERE ${w}` : ''}${ord}${lim}`, params };
        },
        async all() {
          const { sql, params } = q._build();
          return sqlite.prepare(sql).all(...params).map((r) => mapRow(st.tbl, r, st.shape));
        },
        async get() {
          const { sql, params } = q._build();
          const row = sqlite.prepare(sql).get(...params);
          return mapRow(st.tbl, row, st.shape);
        },
      };
      return q;
    },

    insert(tbl) {
      const st = { tbl, row: null, conflict: null, returningShape: null };
      const execInsert = () => {
        const cols = [];
        const placeholders = [];
        const params = [];
        for (const [jsKey, col] of Object.entries(tbl.__cols)) {
          if (st.row[jsKey] === undefined) continue;
          cols.push(`"${col.name}"`);
          placeholders.push('?');
          params.push(toDbValue(col, st.row[jsKey]));
        }
        let sql = `INSERT INTO "${tbl.__name}" (${cols.join(', ')}) VALUES (${placeholders.join(', ')})`;
        if (st.conflict?.kind === 'nothing') {
          const tgt = st.conflict.target ? `("${st.conflict.target.name}")` : '';
          sql += ` ON CONFLICT ${tgt} DO NOTHING`;
        } else if (st.conflict?.kind === 'update') {
          const tgt = st.conflict.target ? `("${st.conflict.target.name}")` : '';
          const sets = [];
          for (const [jsKey, val] of Object.entries(st.conflict.set || {})) {
            const col = tbl.__cols[jsKey];
            if (!col) continue;
            sets.push(`"${col.name}" = ?`);
            params.push(toDbValue(col, val));
          }
          sql += ` ON CONFLICT ${tgt} DO UPDATE SET ${sets.join(', ')}`;
        }
        if (st.returningShape) {
          const retCols = Object.values(st.returningShape).map((c) => `"${c.name}"`).join(', ');
          sql += ` RETURNING ${retCols}`;
          return sqlite.prepare(sql).all(...params).map((r) => mapRow(tbl, r, st.returningShape));
        }
        return sqlite.prepare(sql).run(...params);
      };

      const q = {
        values(row) { st.row = row; return q; },
        onConflictDoNothing(opts = {}) { st.conflict = { kind: 'nothing', target: opts?.target || null }; return q; },
        onConflictDoUpdate(opts = {}) { st.conflict = { kind: 'update', target: opts?.target || null, set: opts?.set || {} }; return q; },
        async returning(shape) { st.returningShape = shape; return execInsert(); },
        async run() { return execInsert(); },
      };
      return q;
    },

    update(tbl) {
      const st = { tbl, setObj: {}, whereCond: null };
      const q = {
        set(obj) { st.setObj = obj || {}; return q; },
        where(cond) { st.whereCond = cond; return q; },
        async run() {
          const sets = [];
          const params = [];
          for (const [jsKey, val] of Object.entries(st.setObj)) {
            const col = tbl.__cols[jsKey];
            if (!col || val === undefined) continue;
            sets.push(`"${col.name}" = ?`);
            params.push(toDbValue(col, val));
          }
          if (!sets.length) return { changes: 0 };
          const w = compileWhere(st.whereCond, params);
          const sql = `UPDATE "${tbl.__name}" SET ${sets.join(', ')}${w ? ` WHERE ${w}` : ''}`;
          return sqlite.prepare(sql).run(...params);
        },
      };
      return q;
    },

    delete(tbl) {
      const st = { tbl, whereCond: null };
      const q = {
        where(cond) { st.whereCond = cond; return q; },
        async run() {
          const params = [];
          const w = compileWhere(st.whereCond, params);
          const sql = `DELETE FROM "${tbl.__name}"${w ? ` WHERE ${w}` : ''}`;
          return sqlite.prepare(sql).run(...params);
        },
      };
      return q;
    },
  };
}
