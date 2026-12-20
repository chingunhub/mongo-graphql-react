import { statuses, priorities, type BoardPicture } from '../../shared/trace';

export function boardColumns(picture: BoardPicture) {
  const { input, result } = picture;
  const groups = statuses.map((name) => {
    // The drawing compares input identities. Hidden tests check the full contract.
    const target = input
      .filter((c) => c.status === name)
      .sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority))
      .map((c) => c.key);
    const actual = result?.columns[name];
    const hit = actual !== undefined && actual.length === target.length && actual.every((key, i) => key === target[i]);
    return { name, target, actual, hit };
  });
  const keys = result?.order.join('|') === statuses.join('|');
  const first = groups.find((g) => !g.hit);
  const ok = !!result && keys && !first && !result.changed;
  return { groups, first, keys, ok };
}
