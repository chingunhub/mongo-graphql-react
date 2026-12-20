import { toBoard, type Issue } from './board';

const issues: Issue[] = [
  { id: '1', title: 'Set up CI', status: 'DONE', priority: 'MEDIUM' },
  { id: '2', title: 'Login page', status: 'IN_PROGRESS', priority: 'HIGH' },
  { id: '3', title: 'Write docs', status: 'TODO', priority: 'LOW' },
  { id: '4', title: 'Fix crash on save', status: 'TODO', priority: 'URGENT' },
  { id: '5', title: 'Test shortcuts', status: 'TODO', priority: 'LOW' },
];

// Run shows these two logs as a board. Try moving an issue into review.
console.log('Input', issues);
const board = toBoard(issues);
console.log('Result', board);
