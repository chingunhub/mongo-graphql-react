// Only the public warm-up uses this observer. Keep editable IDs and new
// titles out of traces. A card's number is its original input position.
const field = (object, name) =>
  object && typeof object === 'object' ? Object.getOwnPropertyDescriptor(object, name)?.value : undefined;
const columns = new Set(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']);
const levels = new Set(['URGENT', 'HIGH', 'MEDIUM', 'LOW']);
const sample = new Set(['Set up CI', 'Login page', 'Fix crash on save', 'Write docs', 'Test shortcuts']);
const max = 25;

export function observeBoard(trace) {
  let original;
  let keys = new Map();
  let before;
  const card = (item) => {
    const id = field(item, 'id'),
      status = field(item, 'status'),
      priority = field(item, 'priority'),
      title = field(item, 'title');
    if (!columns.has(status) || !levels.has(priority) || typeof id !== 'string') return;
    const key = keys.get(id);
    if (!key) return;
    return { key, title: sample.has(title) ? title : 'Card ' + key, status, priority };
  };
  return ([label, value]) => {
    if (label === 'Input' && Array.isArray(value) && value.length <= max) {
      keys = new Map(value.map((item, i) => [field(item, 'id'), i + 1]));
      if (keys.size !== value.length) return;
      const input = Array.from(value, card);
      if (input.some((c) => !c)) return;
      original = value;
      before = JSON.stringify(input);
      trace.board = { input };
    } else if (label === 'Result' && trace.board && original) {
      const result = {
        order: [],
        columns: {},
        changed: original.length !== trace.board.input.length || JSON.stringify(Array.from(original, card)) !== before,
      };
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        for (const name of Object.keys(value).slice(0, 8)) {
          result.order.push(columns.has(name) ? name : '?');
          if (!columns.has(name)) continue;
          const items = field(value, name);
          if (!Array.isArray(items)) continue;
          result.columns[name] = Array.from(items.slice(0, max + 1), (item) => {
            const found = card(item);
            if (!found) return 0;
            const expected = trace.board.input[found.key - 1];
            return found.status === expected.status && found.priority === expected.priority ? found.key : 0;
          });
        }
      }
      trace.board.result = result;
    }
  };
}
