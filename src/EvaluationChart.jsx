import React from 'react';
import { evaluate } from './engine.js';

export default function EvaluationChart({ states, reviews, cursor, className = '' }) {
  const x = i => i / Math.max(1, states.length - 1) * 320;
  const y = state => 44 - Math.max(-5, Math.min(5, evaluate(state))) * 6;
  const points = states.map((state, i) => `${x(i)},${y(state)}`).join(' ');
  return <div className={`eval-chart ${className}`}>
    <div className="chart-label"><span>Position evaluation</span><span>Sage + / Terracotta −</span></div>
    <svg viewBox="0 0 320 88" role="img" aria-label="Evaluation over the game">
      <line x1="0" y1="44" x2="320" y2="44" className="chart-zero"/>
      <polygon points={`0,88 ${points} 320,88`} className="chart-area"/>
      <polyline points={points} className="chart-line"/>
      {reviews.map((review, i) => ['Inaccuracy', 'Mistake', 'Blunder'].includes(review.label)
        ? <circle key={i} cx={x(i + 1)} cy={y(states[i + 1])} r="3" className={`chart-marker ${review.label.toLowerCase()}`}><title>{review.label} on ply {i + 1}</title></circle> : null)}
      <line x1={x(cursor)} x2={x(cursor)} y1="3" y2="85" className="chart-cursor"/>
      <circle cx={x(cursor)} cy={y(states[cursor])} r="3" className="chart-current"/>
    </svg>
  </div>;
}
