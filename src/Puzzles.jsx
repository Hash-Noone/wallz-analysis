import React, { useEffect, useState } from 'react';
import { Button } from '@devin/ds-kit';
import { ArrowRight, Check, Lightbulb, Puzzle, RotateCcw, Trophy } from 'lucide-react';
import Board from './Board.jsx';
import { applyMove, notation, parseNotation } from './engine.js';
import { PUZZLES, loadPuzzleProgress, savePuzzleProgress } from './puzzles.js';

export default function Puzzles() {
  const [index, setIndex] = useState(0), [state, setState] = useState(PUZZLES[0].state);
  const [progress, setProgress] = useState(loadPuzzleProgress), [solved, setSolved] = useState(false);
  const [tool, setTool] = useState('pawn'), [hint, setHint] = useState(false), [solution, setSolution] = useState(false);
  const [feedback, setFeedback] = useState(null), [lastMove, setLastMove] = useState(null), [storageWarning, setStorageWarning] = useState(false);
  const puzzle = PUZZLES[index], player = puzzle.state.turn === 0 ? 'Sage' : 'Terracotta';
  useEffect(() => {
    const sync = event => {
      if (event.key === null || event.key === 'escape-puzzles-v1' || event.key.startsWith('escape-puzzle-v1:')) {
        setProgress(current => [...new Set([...current, ...loadPuzzleProgress()])]);
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  function choose(next) {
    setIndex(next); setState(PUZZLES[next].state); setSolved(false); setTool('pawn');
    setHint(false); setSolution(false); setFeedback(null); setLastMove(null);
  }
  function play(move) {
    if (solved) return;
    let next;
    try { next = applyMove(state, move); } catch (e) { setFeedback({ ok: false, text: e.message }); return; }
    if (!puzzle.solutions.includes(notation(move))) {
      setFeedback({ ok: false, text: `${notation(move)} is legal, but it doesn't solve this puzzle. ${puzzle.goal} Try again.` }); return;
    }
    setState(next); setLastMove(move); setSolved(true); setFeedback({ ok: true, text: puzzle.explanation });
    const saved = savePuzzleProgress(puzzle.id, progress); setProgress(saved.progress);
    if (!saved.persisted) setStorageWarning(true);
  }
  return <>
    <div className="page-heading"><div><div className="eyebrow">TRAIN YOUR NEXT MOVE</div><h1>Puzzles</h1><p>Six hand-picked tactics. One idea at a time.</p></div><div className="puzzle-progress"><Trophy size={19}/><strong>{progress.length} / {PUZZLES.length}</strong><span>solved on this device</span></div></div>
    <div className="workspace puzzle-workspace">
      <section className="board-panel puzzle-board-panel">
        <div className="puzzle-position-heading"><span className={`player-chip ${puzzle.state.turn === 0 ? 'sage' : 'terra'}`}/><strong>{solved ? 'Puzzle solved' : `${player} to move`}</strong><span>{puzzle.theme}</span></div>
        <div className="board-row"><Board key={puzzle.id} state={state} tool={tool} onMove={play} onSelectPawn={() => setTool('pawn')} active={!solved} lastMove={lastMove} recommendation={solution && !solved ? parseNotation(puzzle.solutions[0]) : null}/></div>
        <div className="play-tools"><div className="segmented" aria-label="Puzzle move type">{[['pawn', 'Pawn'], ['h', 'Horizontal'], ['v', 'Vertical']].map(([value, label]) => <button key={value} disabled={solved} aria-pressed={tool === value} className={tool === value ? 'selected' : ''} onClick={() => setTool(value)}>{value !== 'pawn' && <span className={value === 'h' ? 'h-wall-icon' : 'v-wall-icon'}/>} {label}</button>)}</div><p>{solved ? 'Puzzle solved. Replay it or try the next challenge.' : tool === 'pawn' ? 'Tap your pawn, then an outlined destination.' : 'Tap a board gap to place the wall.'}</p></div>
      </section>
      <aside className="review-panel puzzle-panel">
        <header className="review-title"><Puzzle size={20}/><h2>Puzzle {index + 1} of {PUZZLES.length}</h2><span>{puzzle.difficulty}</span></header>
        <div className="puzzle-brief"><span className="section-label">{puzzle.theme}</span><h2>{puzzle.title}</h2><p>{puzzle.goal}</p></div>
        <div className={`puzzle-feedback ${feedback?.ok ? 'solved' : ''}`} role="status">{feedback ? <><strong>{feedback.ok ? 'Correct. Well played!' : 'Not quite. Try again.'}</strong><p>{feedback.text}</p></> : <><Lightbulb size={22}/><p>Read the position. Find the move that solves the challenge—not just any legal move.</p></>}</div>
        {hint && <p className="puzzle-hint"><strong>Hint:</strong> {puzzle.hint}</p>}
        {solution && <p className="puzzle-hint"><strong>Solution:</strong> {puzzle.solutions.join(' or ')}. Play it on the board to finish.</p>}
        <div className="puzzle-actions">{solved ? <Button variant="primary" onClick={() => choose((index + 1) % PUZZLES.length)}>{index === PUZZLES.length - 1 ? 'Back to first puzzle' : 'Next puzzle'}<ArrowRight size={17}/></Button> : <><Button variant="secondary" onClick={() => setHint(true)}><Lightbulb size={16}/>Hint</Button><Button variant="ghost" onClick={() => { setHint(true); setSolution(true); }}>Show solution</Button></>}<Button variant="ghost" onClick={() => choose(index)}><RotateCcw size={15}/>Retry puzzle</Button></div>
        <div className="puzzle-library"><h3>Choose a challenge</h3>{PUZZLES.map((p, i) => <button key={p.id} className={i === index ? 'selected' : ''} aria-current={i === index ? 'step' : undefined} onClick={() => choose(i)}><span className="puzzle-number">{progress.includes(p.id) ? <Check size={15}/> : i + 1}</span><span><strong>{p.title}</strong><small>{p.theme}</small></span><ArrowRight size={15}/></button>)}</div>
        {storageWarning && <p className="puzzle-hint">Progress is available for this session only because browser storage is unavailable.</p>}
      </aside>
    </div>
  </>;
}
