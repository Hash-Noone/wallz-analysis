import { initialState, parseNotation } from './engine.js';

const position = (sage, terra, turn = 0, walls = []) => {
  const state = initialState();
  state.pawns = [sage, terra].map(square => { const { x, y } = parseNotation(square); return { x, y }; });
  state.turn = turn;
  state.walls = walls.map(token => { const { x, y, o } = parseNotation(token); return { x, y, o }; });
  state.stock[0] -= walls.length;
  return state;
};

export const PUZZLES = [
  { id: 'last-step', title: 'One step from freedom', theme: 'Finish the race', difficulty: 'Beginner',
    state: position('e8', 'a4'), solutions: ['e9'], goal: 'Sage to move. Win in one move.',
    hint: 'Your goal is any square on rank 9. Look straight ahead.',
    explanation: 'e9 reaches the far edge. Take the win before spending a wall.' },
  { id: 'other-edge', title: 'See the other side', theme: 'Finish the race', difficulty: 'Beginner',
    state: position('a6', 'e2', 1), solutions: ['e1'], goal: 'Terracotta to move. Find the immediate win.',
    hint: 'Terracotta is heading toward rank 1, not rank 9.',
    explanation: 'e1 wins for Terracotta. Always check which edge your pawn is racing toward.' },
  { id: 'straight-jump', title: 'A shortcut in plain sight', theme: 'Straight jump', difficulty: 'Beginner',
    state: position('e4', 'e5'), solutions: ['e6'], goal: 'Sage to move. Jump forward over the opposing pawn.',
    hint: 'When pawns meet, you can jump straight over if the landing square is open.',
    explanation: 'e4 → e6 is a legal straight jump over e5. Your opponent gives you a shortcut.' },
  { id: 'diagonal-jump', title: 'Around the corner', theme: 'Diagonal jump', difficulty: 'Intermediate',
    state: position('e7', 'e8', 0, ['e9H']), solutions: ['d8', 'f8'], goal: 'Sage to move. The straight jump is blocked. Find a legal diagonal jump.',
    hint: 'The wall behind Terracotta blocks e9. Either side of the opposing pawn is open.',
    explanation: 'With the straight jump blocked, d8 or f8 is legal. You go around the opposing pawn, not through the wall.' },
  { id: 'winning-jump', title: 'Leap to escape', theme: 'Winning jump', difficulty: 'Intermediate',
    state: position('e7', 'e8'), solutions: ['e9'], goal: 'Sage to move. Win with a jump.',
    hint: 'An opposing pawn cannot block your goal when a straight jump is open.',
    explanation: 'Jumping from e7 over e8 to e9 reaches the goal immediately.' },
  { id: 'last-defense', title: 'The wall that saves you', theme: 'Stop a goal threat', difficulty: 'Intermediate',
    state: position('e7', 'e2'), solutions: ['d2H', 'e2H'], goal: 'Sage to move. Place a wall that stops Terracotta winning on e1 next turn.',
    hint: 'Choose Horizontal. Block the gap between e2 and e1; either wall anchor covering that gap works.',
    explanation: 'd2H or e2H blocks the e2 → e1 finish while keeping both players a legal route. Moving toward e8 would lose immediately.' },
];

export function loadPuzzleProgress(storage) {
  try {
    const shelf = storage ?? globalThis.localStorage;
    let legacy = [];
    try { const saved = JSON.parse(shelf.getItem('escape-puzzles-v1') || '[]'); if (Array.isArray(saved)) legacy = saved; } catch { /* Ignore a malformed legacy list. */ }
    return PUZZLES.filter(p => legacy.includes(p.id) || shelf.getItem(`escape-puzzle-v1:${p.id}`) === 'solved').map(p => p.id);
  } catch { return []; }
}

export function savePuzzleProgress(id, current, storage) {
  const progress = [...new Set([...current, ...loadPuzzleProgress(storage), id])].filter(value => PUZZLES.some(p => p.id === value));
  try {
    // Independent completion records cannot overwrite another tab's solve.
    if (!PUZZLES.some(p => p.id === id)) return { progress, persisted: false };
    (storage ?? globalThis.localStorage).setItem(`escape-puzzle-v1:${id}`, 'solved');
    return { progress, persisted: true };
  } catch { return { progress, persisted: false }; }
}
