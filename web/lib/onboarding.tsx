'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const slides = [
  ['onboard-1', 'Find shows your friends will love', 'Concerts, comedy, matches and plays in your city.'],
  ['onboard-2', 'Pick the exact seat you want', 'Your seats are held for 5 minutes while you pay.'],
  ['onboard-3', 'Walk in with one QR code', 'Each code works once. Show it at the gate and enjoy.'],
];

/** Three welcome slides, shown once on a phone to someone who is not signed in. */
export function Onboarding() {
  const [at, setAt] = useState(-1); // -1: not showing
  useEffect(() => {
    try { if (localStorage.getItem('welcomed')) return; } catch { return; }
    supabase.auth.getSession().then(({ data }) => { if (!data.session) setAt(0); });
  }, []);
  const next = () => {
    if (at < slides.length - 1) return setAt(at + 1);
    try { localStorage.setItem('welcomed', '1'); } catch { /* private browsing */ }
    setAt(-1);
  };
  if (at < 0) return null;
  const [art, title, text] = slides[at];
  return (
    <div className="onboard" role="dialog" aria-modal="true" aria-label="Welcome">
      <AnimatePresence mode="wait">
        <motion.img key={art} src={`/illus/${art}.svg`} alt="" initial={{ opacity: 0, scale: 1.08, filter: 'blur(12px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0 }} />
      </AnimatePresence>
      <motion.div key={title} className="sheet" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        <h2>{title}</h2>
        <span className="muted">{text}</span>
        <div className="dashes">{slides.map((s, i) => <button key={s[0]} type="button" aria-label={`Slide ${i + 1}`} aria-current={i === at} onClick={() => setAt(i)} />)}</div>
        <button type="button" className="bump" onClick={next}><svg viewBox="0 0 240 78" preserveAspectRatio="none" aria-hidden="true"><path d="M0 78C48 78 60 6 120 6s72 72 120 72z" /></svg>{at < slides.length - 1 ? 'Continue' : 'Start exploring'}</button>
      </motion.div>
    </div>
  );
}
