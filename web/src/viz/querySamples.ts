export type Reviewer = 'sam' | 'mia';
export type ReviewBook = { title: string; reviews: { by: Reviewer; rating: number }[] };
export const books: ReviewBook[] = [
  {
    title: 'Open Water',
    reviews: [
      { by: 'sam', rating: 1 },
      { by: 'mia', rating: 5 },
    ],
  },
  {
    title: 'Northbound',
    reviews: [
      { by: 'sam', rating: 5 },
      { by: 'mia', rating: 3 },
    ],
  },
  {
    title: 'First Light',
    reviews: [
      { by: 'mia', rating: 1 },
      { by: 'sam', rating: 3 },
    ],
  },
];

export function matches(book: ReviewBook, who: Reviewer, rating: number, together: boolean) {
  const writer = book.reviews.some((r) => r.by === who);
  const score = book.reviews.some((r) => r.rating === rating);
  const pair = book.reviews.some((r) => r.by === who && r.rating === rating);
  return { pair, found: together ? pair : writer && score };
}

export type Change = 'insert' | 'delete' | 'unchanged';
export type Method = 'offset' | 'time' | 'pair';
export const tickets = [
  { _id: 9, minute: 34 },
  { _id: 8, minute: 32 },
  { _id: 7, minute: 31 },
  { _id: 6, minute: 31 },
  { _id: 5, minute: 30 },
  { _id: 4, minute: 29 },
  { _id: 3, minute: 27 },
];
const order = (a: (typeof tickets)[number], b: (typeof tickets)[number]) => b.minute - a.minute || b._id - a._id;

export function readNext(change: Change, method: Method) {
  const first = tickets.slice(0, 3);
  const after = first[2];
  const rows = (
    change === 'insert'
      ? [{ _id: 10, minute: 35 }, ...tickets]
      : change === 'delete'
        ? tickets.filter((t) => t._id !== 8)
        : [...tickets]
  ).sort(order);
  const next = (
    method === 'offset'
      ? rows.slice(first.length)
      : rows.filter(
          (t) => t.minute < after.minute || (method === 'pair' && t.minute === after.minute && t._id < after._id),
        )
  ).slice(0, 3);
  const again = next.find((t) => first.includes(t));
  const lost = rows.find((t) => order(t, after) > 0 && order(t, next[0]) < 0);
  return { first, rows, after, next, again, lost };
}
