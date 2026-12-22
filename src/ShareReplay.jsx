import React, { useRef, useState } from 'react';
import { Button } from '@devin/ds-kit';
import { Copy, Share2 } from 'lucide-react';
import { createReplayLink, replayShareText } from './sharing.js';

export default function ShareReplay({ game, cursor, variation }) {
  const [share] = useState(() => {
    try { return { url: createReplayLink(game, cursor, window.location.href), text: replayShareText(game), title: game.name, cursor, variation }; }
    catch (error) { return { error: error.message }; }
  });
  const [status, setStatus] = useState(''), link = useRef(null), message = useRef(null);
  if (share.error) return <p role="alert" className="error">{share.error}</p>;
  async function copy(value, target, label) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error();
      await navigator.clipboard.writeText(value);
      setStatus(`${label} copied.`);
    } catch {
      target.current?.focus(); target.current?.select();
      setStatus(`Automatic copy is unavailable. The ${label.toLowerCase()} is selected; copy it from the field.`);
    }
  }
  async function nativeShare() {
    try { await navigator.share({ title: share.title, text: share.text, url: share.url }); setStatus('Replay shared.'); }
    catch (error) { setStatus(error.name === 'AbortError' ? 'Sharing canceled. Your replay link is still available below.' : 'Sharing is unavailable here. Copy the link or message below.'); }
  }
  const fullMessage = `${share.text}\n${share.url}`;
  return <div className="share-content">
    <p className="modal-intro">Share {share.variation ? 'this variation' : 'the full game'}, opening at move {share.cursor}. Anyone with the link can replay the included moves; no account details are included.</p>
    <label className="field">Replay link<input ref={link} value={share.url} readOnly onFocus={e => e.target.select()}/></label>
    <div className="modal-buttons">{typeof navigator.share === 'function' && <Button variant="primary" onClick={nativeShare}><Share2 size={16}/>Share…</Button>}<Button variant="secondary" onClick={() => copy(share.url, link, 'Link')}><Copy size={16}/>Copy link</Button></div>
    <label className="field share-message">Share message<textarea ref={message} rows={5} value={fullMessage} readOnly onFocus={e => e.target.select()}/></label>
    <Button variant="secondary" onClick={() => copy(fullMessage, message, 'Message')}><Copy size={16}/>Copy message</Button>
    <p className="share-status" role="status">{status}</p>
    <p className="share-note">Links contain a snapshot, so later edits won’t change this replay. Recipients need access to this Escape site{window.location.hostname.endsWith('.preview.devinapps.com') ? '; this preview requires Devin sign-in' : ''}.</p>
  </div>;
}
