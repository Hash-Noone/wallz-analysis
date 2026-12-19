import React, { useState } from 'react';
import { legalPawnMoves, notation, same, shortestPath, wallError } from './engine.js';

export default function Board({ state, lastMove, tool, onMove, onSelectPawn, paths = false, recommendation, active, flipped = false }) {
  const [hover, setHover] = useState(null), [selection, setSelection] = useState(null);
  const key = JSON.stringify([state.pawns, state.turn, state.walls, active]);
  const selected = selection === key && tool === 'pawn';
  const legal = legalPawnMoves(state), view = p => flipped ? { x: 8 - p.x, y: 8 - p.y } : p;
  const drawWall = w => {
    const p = flipped ? { x: 7 - w.x, y: 7 - w.y } : w;
    return w.o === 'h'
      ? { left: `${p.x * 100 / 9 + .25}%`, top: `${(p.y + 1) * 100 / 9 - .7}%`, width: `${200 / 9 - .5}%`, height: '1.4%' }
      : { left: `${(p.x + 1) * 100 / 9 - .7}%`, top: `${p.y * 100 / 9 + .25}%`, height: `${200 / 9 - .5}%`, width: '1.4%' };
  };
  return <div className="board-surround">
    <div className="rank-labels">{Array.from({ length: 9 }, (_, i) => <span key={i}>{flipped ? i + 1 : 9 - i}</span>)}</div>
    <div className="board" aria-label="Escape board">
      {Array.from({ length: 81 }, (_, i) => {
        const p = { x: i % 9, y: Math.floor(i / 9) }, v = view(p);
        const pawn = state.pawns.findIndex(n => same(n, p)), ownPawn = pawn === state.turn;
        const isLegal = legal.some(m => same(m, p)), destination = selected && isLegal;
        const last = lastMove?.type === 'pawn' && same(lastMove, p), hint = recommendation?.type === 'pawn' && same(recommendation, p);
        return <button key={i}
          aria-label={`${notation({ ...p, type: 'pawn' })}${pawn >= 0 ? `, ${pawn === 0 ? 'Sage' : 'Terracotta'} pawn` : ''}${isLegal ? ', legal move' : ''}`}
          aria-pressed={ownPawn ? selected : undefined}
          className={`square ${p.y === 0 || p.y === 8 ? 'goal-row' : ''} ${last ? 'last' : ''} ${hint ? 'hint' : ''} ${destination ? 'legal-destination' : ''} ${ownPawn && selected ? 'pawn-selected' : ''}`}
          style={{ left: `${v.x * 100 / 9 + .6}%`, top: `${v.y * 100 / 9 + .6}%`, width: '9.91%', height: '9.91%' }}
          disabled={!active || state.winner !== null || (!ownPawn && !destination)}
          onClick={() => { if (ownPawn) { onSelectPawn?.(); setSelection(key); } else onMove({ type: 'pawn', ...p }); }}>
          {pawn >= 0 ? <span className={`pawn player-${pawn}`}/> : paths && [0, 1].some(n => shortestPath(state, n).some(a => same(a, p))) ? <span className="path-dot"/> : null}
          {hint && <span className="hint-star">★</span>}
        </button>;
      })}
      {state.walls.map((w, i) => <span key={i} className={`wall ${lastMove?.type === 'wall' && same(lastMove, w) && lastMove.o === w.o ? 'wall-last' : ''}`} style={drawWall(w)}/>)}
      {recommendation?.type === 'wall' && <span className="wall wall-hint" style={drawWall(recommendation)}/>}
      {active && state.winner === null && state.stock[state.turn] > 0 && tool !== 'pawn' && Array.from({ length: 64 }, (_, i) => {
        const w = { type: 'wall', x: i % 8, y: Math.floor(i / 8), o: tool };
        return <button key={i} aria-label={`Place ${tool === 'h' ? 'horizontal' : 'vertical'} wall ${notation(w)}`}
          className={`wall-target ${hover === i ? wallError(state, w) ? 'invalid' : 'valid' : ''}`}
          style={{ ...drawWall(w), ...(tool === 'h' ? { height: '4%', transform: 'translateY(-32%)' } : { width: '4%', transform: 'translateX(-32%)' }) }}
          onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} onClick={() => onMove(w)}/>;
      })}
    </div>
    <div className="file-labels">{Array.from({ length: 9 }, (_, i) => <span key={i}>{String.fromCharCode(97 + (flipped ? 8 - i : i))}</span>)}</div>
  </div>;
}
