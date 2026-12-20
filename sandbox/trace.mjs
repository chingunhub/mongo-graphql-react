// A fresh child runs exactly one public playground. These observers stay in that
// child and never run in the grader, mentor tools or the reference server.
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { observeBoard } from './board.mjs';

const LIMIT = 220;
const ROWS = 32;
const safe = (fn, fallback) => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};
const short = (value) => (typeof value === 'string' ? value.slice(0, 60) : '');
const own = (o, key) => (o && typeof o === 'object' ? Object.getOwnPropertyDescriptor(o, key)?.value : undefined);
const plain = (row) => own(row, '_doc') ?? row;
function formatError(err) {
  const fields = Object.keys(own(err, 'errors') ?? {}).slice(0, 8);
  return (short(err?.name) || 'Error') + (fields.length ? ' · ' + fields.map(short).join(', ') : '');
}
function shape(value) {
  if (value == null) return String(value);
  if (Array.isArray(value)) return value.length + (value.length === 1 ? ' item' : ' items');
  if (value instanceof Date) return 'date';
  if (value instanceof Error) return 'error';
  if (typeof value === 'object') return 'object';
  return typeof value;
}
function fields(doc) {
  const data = plain(doc);
  return Object.keys(data ?? {})
    .filter((k) => !k.startsWith('_'))
    .slice(0, 12)
    .map((k) => short(k) + ' · ' + shape(own(data, k)));
}

// Observe settlement without inspecting the value of a getter or executing a
// lazy query twice. Never turn an error into a successful return.
function follow(call, done, fail) {
  const ok = (value) => {
    safe(() => done(value));
    return value;
  };
  const error = (reason) => {
    safe(() => fail(reason));
    throw reason;
  };
  try {
    const result = call();
    return result instanceof Promise ? result.then(ok, error) : ok(result);
  } catch (reason) {
    return error(reason);
  }
}

export async function observe(job) {
  const trace = { steps: [], trimmed: false, example: job.example };
  const scope = new AsyncLocalStorage();
  const isNews = job.example === 'newsroom';
  const board = job.example === 'board' ? observeBoard(trace) : undefined;
  const sources = new Set(job.sources);
  const code = readFileSync(job.bundle, 'utf8').split('//# sourceMappingURL=')[0];
  const known = new Map();
  const owners = new Map();
  const numbers = new Map();
  const bylines = new Set(['Nellie Bly', 'Ida Tarbell', 'Ernest Pyle', 'Joan Didion', 'Oriana Fallaci']);
  const articles = new Set(['Scoop', 'Report', 'Exposé', 'Breaking']);
  const source = () => {
    const stack = new Error().stack ?? '';
    for (const l of stack.replaceAll('\\', '/').split('\n')) {
      const marker = job.runDir.replaceAll('\\', '/') + '/';
      const i = l.indexOf(marker);
      if (i < 0) continue;
      const m = l.slice(i + marker.length).match(/^(.+):(\d+):(\d+)\)?$/);
      if (m && sources.has(m[1])) return { file: m[1], line: Number(m[2]) };
    }
  };
  const step = (layer, title, data = {}) => {
    if (trace.steps.length >= LIMIT) {
      trace.trimmed = true;
      return null;
    }
    const context = scope.getStore();
    const entry = {
      id: trace.steps.length + 1,
      layer,
      title: short(title),
      state: 'waiting',
      request: context?.request,
      parent: context?.parent,
      ...data,
    };
    if (layer !== 'resolver') entry.source = safe(source);
    trace.steps.push(entry);
    return entry;
  };
  function within(current, call, done, more = {}) {
    if (!current) return call();
    const context = { ...scope.getStore(), parent: current.id, ...more };
    return follow(
      () => scope.run(context, call),
      (value) => {
        current.state = 'ok';
        done?.(value);
      },
      (err) => {
        current.state = 'error';
        current.result = formatError(err);
      },
    );
  }
  let ObjectId;
  const id = (obj) => {
    const val = own(plain(obj), '_id') ?? obj;
    if (typeof val === 'string' || typeof val === 'number') return String(val);
    if (ObjectId && val instanceof ObjectId) return val.toHexString();
    return undefined;
  };
  // IDs are represented as run-local symbols. Only the public newsroom fixture
  // has display names. No query values, request variables, tokens or doc bodies.
  const name = (obj, showOwner = false) => {
    if (obj === null || obj === undefined || obj instanceof Error) {
      const key = obj instanceof Error ? 'error' : String(obj);
      return { key, label: key };
    }
    const value = id(obj);
    if (value === undefined) return { key: '?', label: shape(obj) };
    if (!numbers.has(value) && numbers.size < 2000) numbers.set(value, 'K' + (numbers.size + 1));
    const key = numbers.get(value) ?? '?';
    return { key, label: known.get(value) ?? key, owner: showOwner ? owners.get(value) : undefined };
  };
  function note(doc) {
    if (!isNews) return;
    const raw = plain(doc),
      value = id(doc);
    if (!value) return;
    const author = own(raw, 'name'),
      title = own(raw, 'title');
    if (bylines.has(author)) known.set(value, author);
    if (articles.has(title)) {
      known.set(value, title);
      const authorId = id(own(raw, 'author'));
      if (authorId) owners.set(authorId, title);
    }
  }
  function observeMongoose(mongoose) {
    // exec() may be called by a thenable after the originating stack has
    // unwound. Remember where the query was constructed, without executing it.
    const issued = new WeakMap();
    for (const name of [
      'find',
      'findById',
      'findOne',
      'updateOne',
      'updateMany',
      'findOneAndUpdate',
      'countDocuments',
      'aggregate',
      'deleteOne',
      'deleteMany',
    ]) {
      const create = mongoose.Model[name];
      if (typeof create !== 'function') continue;
      mongoose.Model[name] = function (...args) {
        const query = create.apply(this, args);
        safe(() => {
          const at = source();
          if (at) issued.set(query, at);
        });
        return query;
      };
    }
    ObjectId = mongoose.Types.ObjectId;
    for (const [proto, key] of [
      [mongoose.Model.prototype, 'save'],
      [mongoose.Document.prototype, 'validate'],
    ]) {
      const method = proto[key];
      proto[key] = function (...args) {
        const current = safe(() =>
          step('document', (short(this.constructor.modelName) || 'Document') + '.' + key, {
            fields: fields(this),
            detail: key === 'save' ? (this.isNew ? 'New document' : 'Existing document') : 'Check the schema',
          }),
        );
        return within(
          current,
          () => method.apply(this, args),
          () => {
            current.after = fields(this);
            current.result = key === 'validate' ? 'Valid' : 'Saved';
            if (key === 'save') note(this);
          },
        );
      };
      if (proto['$' + key] === method) proto['$' + key] = proto[key];
    }
    const validateSync = mongoose.Document.prototype.validateSync;
    mongoose.Document.prototype.validateSync = function (...args) {
      const current = safe(() =>
        step('document', (short(this.constructor.modelName) || 'Document') + '.validateSync', { fields: fields(this) }),
      );
      return within(
        current,
        () => validateSync.apply(this, args),
        (error) => {
          if (error) current.state = 'error';
          current.after = fields(this);
          current.result = error ? formatError(error) : 'Valid';
        },
      );
    };
    for (const [proto, aggregate] of [
      [mongoose.Query.prototype, false],
      [mongoose.Aggregate.prototype, true],
    ]) {
      const method = proto.exec;
      proto.exec = function (...args) {
        const batch = scope.getStore()?.batch;
        const current = safe(() => {
          const model = short((aggregate ? this._model : this.model)?.modelName) || 'MongoDB';
          const op = aggregate ? 'aggregate' : short(this.op);
          const detail = aggregate
            ? this.pipeline()
                .slice(0, 12)
                .map((p) => short(Object.keys(p)[0]))
                .join(' → ')
            : Object.keys(this.getFilter() ?? {})
                .slice(0, 8)
                .map(short)
                .join(', ');
          return step('query', model + '.' + op, {
            detail: detail ? (aggregate ? '' : 'Filter on ') + detail : 'All documents',
          });
        });
        if (current && issued.has(this)) current.source = issued.get(this);
        return within(
          current,
          () => method.apply(this, args),
          (value) => {
            current.result = shape(value);
            if (!Array.isArray(value)) return;
            const rows = value.slice(0, ROWS);
            rows.forEach(note);
            if (batch?.batch && !batch.batch.rows.length) {
              batch.title = current.title;
              // The loader's own query is more useful than the first resolver
              // that happened to queue a key in its batch.
              if (current.source) batch.source = current.source;
              batch.batch.rows = rows.map((row) => {
                const item = name(row),
                  count = own(row, 'n');
                if (aggregate && isNews && Number.isSafeInteger(count) && count >= 0 && count < 1000)
                  item.count = count;
                return item;
              });
            }
          },
        );
      };
    }
  }

  function observeLoader(DataLoader) {
    const load = DataLoader.prototype.load;
    const seen = new WeakSet();
    DataLoader.prototype.load = function (...args) {
      if (!seen.has(this) && typeof this._batchLoadFn === 'function') {
        const original = this._batchLoadFn;
        const location = safe(source);
        safe(() => {
          this._batchLoadFn = function (keys) {
            const current = safe(() =>
              step('batch', 'DataLoader', {
                batch: {
                  requested: keys.slice(0, ROWS).map((key) => name(key, true)),
                  rows: [],
                  returned: [],
                  size: keys.length,
                },
              }),
            );
            if (current && isNews && current.batch.requested.some((item) => articles.has(item.label)))
              current.batch.values = true;
            if (current && !current.source) current.source = location;
            return within(
              current,
              () => original.apply(this, arguments),
              (result) => {
                if (!Array.isArray(result)) {
                  current.result = shape(result);
                  return;
                }
                const batch = current.batch;
                batch.count = result.length;
                batch.values ||= result.some(
                  (x) => typeof x === 'number' || typeof x === 'string' || typeof x === 'boolean',
                );
                batch.returned = result
                  .slice(0, ROWS)
                  .map((value) =>
                    batch.values && typeof value === 'number'
                      ? {
                          key: 'count',
                          label:
                            isNews && Number.isSafeInteger(value) && value >= 0 && value < 1000
                              ? String(value)
                              : 'number',
                        }
                      : name(value),
                  );
                current.result = keys.length + ' keys → ' + result.length + ' results';
                if (keys.length !== result.length) current.state = 'error';
              },
              { batch: current },
            );
          };
        });
        seen.add(this);
      }
      return load.apply(this, args);
    };
  }

  function observeServer(ApolloServer) {
    const start = ApolloServer.prototype.start;
    const execute = ApolloServer.prototype.executeOperation;
    const seen = new WeakSet();
    ApolloServer.prototype.start = function (...args) {
      if (!seen.has(this)) {
        safe(() =>
          this.addPlugin({
            async requestDidStart() {
              const request = scope.getStore()?.request;
              return {
                async executionDidStart() {
                  return {
                    willResolveField({ info }) {
                      // Scalar property reads drown out the request. Keep operations
                      // and fields that have an explicit resolver.
                      const parent = info.parentType;
                      if (!parent.getFields()[info.fieldName]?.resolve && !['Mutation', 'Query'].includes(parent.name))
                        return;
                      const path = [];
                      for (let p = info.path; p && path.length < 7; p = p.prev)
                        path.unshift(String(p.key).slice(0, 30));
                      const entry = step('resolver', parent.name + '.' + info.fieldName, {
                        request,
                        detail: path.join('.'),
                      });
                      if (!entry) return;
                      return (err, result) => {
                        entry.state = err ? 'error' : 'ok';
                        entry.result = safe(() => (err ? formatError(err) : shape(result)));
                      };
                    },
                  };
                },
              };
            },
          }),
        );
        seen.add(this);
      }
      return start.apply(this, args);
    };
    let n = 0;
    ApolloServer.prototype.executeOperation = function (...args) {
      const request = ++n;
      const current = step('request', 'GraphQL request ' + request, { request });
      return within(
        current,
        () => execute.apply(this, args),
        (res) => {
          const result = res?.body?.singleResult;
          if (result?.errors?.length) current.state = 'error';
          const fields = Object.keys(result?.data ?? {})
            .map(short)
            .slice(0, 8);
          current.detail = fields.length ? fields.join(', ') : 'GraphQL';
          current.result = result?.errors?.length ? result.errors.length + ' field error(s)' : 'Response received';
        },
        { request },
      );
    };
  }
  if (job.mongoUri || code.includes('"mongoose"')) observeMongoose((await import('mongoose')).default);
  if (code.includes('"dataloader"')) observeLoader((await import('dataloader')).default);
  if (code.includes('"@apollo/server"')) observeServer((await import('@apollo/server')).ApolloServer);
  return {
    trace,
    log(level, index, args) {
      if (isNews && ['Three healthy articles', 'After removing a reviewer', 'With a new article'].includes(args[0])) {
        const request = trace.steps.findLast((t) => t.layer === 'request');
        if (request && !request.label) request.label = args[0];
      }
      if (board) safe(() => board(args));
      step('console', 'console.' + level, {
        logIndex: index - 1,
        detail: 'Output ' + index,
        state: level === 'error' ? 'error' : 'ok',
      });
    },
  };
}
