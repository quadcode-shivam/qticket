'use client';
import { useEffect, useRef, useState } from 'react';

/** What the dancers are doing, decided by the form beside them. */
export type Mood = 'idle' | 'email' | 'hide' | 'peek' | 'error' | 'success';

type Point = [number, number];
type Look = { x: number; skin: string; hair: string; dress: string; shade: string; gown: boolean; phase: number; size: number };

const dancers: Look[] = [
  { x: 135, skin: '#eeb48e', hair: '#35201a', dress: '#2b2d55', shade: '#3d4076', gown: true, phase: 0, size: 0.94 },
  { x: 465, skin: '#c48763', hair: '#171719', dress: '#1d1d22', shade: '#2e2e36', gown: false, phase: 2.1, size: 0.96 },
  { x: 300, skin: '#e3a57d', hair: '#241612', dress: '#fbf7f2', shade: '#e9e0d6', gown: true, phase: 1.05, size: 1.08 },
];

/** Where each hand wants to be. Feet are at 0,0 and up is negative. */
function hands(mood: Mood, i: number, t: number, sway: number, head: Point): [Point, Point] {
  const wave = Math.sin(t * 2 + i);
  if (mood === 'hide') return [[head[0] - 13, head[1] - 2], [head[0] + 13, head[1] - 2]];
  if (mood === 'peek') return [[head[0] - 13, head[1] - 2], [head[0] + 34, head[1] + 30]];
  if (mood === 'success') return [[-58 + wave * 10, -292], [58 + wave * 10, -292]];
  if (mood === 'error') return [[-44, -118], [44, -118]];
  if (mood === 'email') return [[-30 + sway, -118], [86 + wave * 4, -186]];
  // dancing: slow ballroom arm positions, one after another
  const positions: [Point, Point][] = [
    [[-92, -196], [92, -196]],          // open to the sides
    [[-30, -282], [30, -282]],          // rounded overhead
    [[-86, -168], [44, -276]],          // one high, one low
    [[-44, -276], [86, -168]],
  ];
  const [l, r] = positions[Math.floor(t / 2.4 + i) % positions.length];
  return [[l[0] + sway, l[1] + wave * 3], [r[0] + sway, r[1] - wave * 3]];
}

const arm = (from: Point, to: Point, out: number) =>
  `M${from} Q${(from[0] + to[0]) / 2 + out} ${(from[1] + to[1]) / 2 + 16} ${to}`;

function Dancer({ look, i, t, mood, gaze, spun, onTap }: { look: Look; i: number; t: number; mood: Mood; gaze: number; spun: number; onTap: () => void }) {
  const held = useRef<[Point, Point] | null>(null);
  const beat = t * (mood === 'success' ? 6 : 2.4) + look.phase;
  const calm = mood === 'hide' || mood === 'error' ? 0.45 : 1;
  const sway = Math.sin(beat) * 11 * calm; // the waist
  const hem = Math.sin(beat - 0.9) * 16 * calm; // the gown follows a little late
  const bob = Math.abs(Math.cos(beat)) * 3;
  const jump = mood === 'success' ? -Math.abs(Math.sin(beat * 0.6)) * 22 : 0;

  const hip: Point = [sway, -108 + bob];
  const chest: Point = [-sway * 0.35, -180 + bob * 0.6];
  const shake = mood === 'error' ? Math.sin(t * 22) * 7 : 0;
  const head: Point = [chest[0] + sway * 0.25 + shake, chest[1] - 46];

  // hands glide to the new pose instead of jumping
  const want = hands(mood, i, t, sway, head);
  const prev = held.current ?? want;
  const now = prev.map((p, k) => [p[0] + (want[k][0] - p[0]) * 0.09, p[1] + (want[k][1] - p[1]) * 0.09]) as [Point, Point];
  held.current = now;

  // each dancer turns now and then on their own, and at once when tapped
  const own = (t + i * 3) % 9;
  const spinning = spun >= 0 && spun < 0.8 ? spun : mood === 'idle' && own < 0.8 ? own : -1;
  const spin = spinning >= 0 ? Math.cos((spinning / 0.8) * Math.PI * 2) : 1;
  const turn = spin < 0 ? Math.min(spin, -0.3) : Math.max(spin, 0.3); // never paper thin
  const hop = spinning >= 0 ? -Math.sin((spinning / 0.8) * Math.PI) * 16 : 0;
  const shut = t % 3.6 > 3.48 + i * 0.01;
  const tilt = sway * 0.5;

  const shoulderL: Point = [chest[0] - 27, chest[1] + 10];
  const shoulderR: Point = [chest[0] + 27, chest[1] + 10];
  const waistY = (chest[1] + hip[1]) / 2 + 8;
  const sleeve = look.gown ? look.skin : look.dress;
  const leg = (side: number) => `M${hip[0] + side * 14} ${hip[1]} Q${side * 22 + sway * 0.7} -55 ${side * 22} -4`;

  return (
    <g transform={`translate(${look.x} ${492 + jump + hop}) scale(${look.size * turn} ${look.size})`} onClick={onTap} style={{ cursor: 'pointer' }}>
      <ellipse cx="0" cy={2 - jump - hop} rx={58 + jump * 0.5} ry="9" fill="#7a0c28" opacity=".28" />
      {[-1, 1].map((s) => (
        <g key={s}>
          <path d={leg(s)} stroke={look.gown ? look.skin : look.shade} strokeWidth={look.gown ? 14 : 22} strokeLinecap="round" fill="none" />
          <path d={`M${s * 22 - 13} -1 q${13} -12 26 0z`} fill="#111114" />
        </g>
      ))}
      {/* bodice or jacket, bending at the waist */}
      <path d={`M${chest[0] - 30} ${chest[1] + 6} Q${chest[0]} ${chest[1] - 8} ${chest[0] + 30} ${chest[1] + 6} Q${sway * 0.3 + 15} ${waistY} ${hip[0] + 23} ${hip[1] + 6} L${hip[0] - 23} ${hip[1] + 6} Q${sway * 0.3 - 15} ${waistY} ${chest[0] - 30} ${chest[1] + 6}Z`} fill={look.dress} />
      {look.gown ? (
        <g>
          <path d={`M${hip[0] - 23} ${hip[1]} C${hip[0] - 34} -78 ${hem - 46} -48 ${hem - 58} -10 Q${hem} 6 ${hem + 58} -10 C${hem + 46} -48 ${hip[0] + 34} -78 ${hip[0] + 23} ${hip[1]}Z`} fill={look.dress} />
          <path d={`M${hip[0] - 6} ${hip[1] + 4} Q${hem - 26} -52 ${hem - 30} -3 M${hip[0] + 8} ${hip[1] + 4} Q${hem + 14} -52 ${hem + 24} -2`} stroke={look.shade} strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d={`M${hip[0] - 22} ${hip[1]} Q${hip[0]} ${hip[1] + 6} ${hip[0] + 22} ${hip[1]}`} stroke="#d9b36c" strokeWidth="3" fill="none" />
        </g>
      ) : (
        <g>
          <path d={`M${chest[0] - 11} ${chest[1]} L${chest[0]} ${chest[1] + 34} L${chest[0] + 11} ${chest[1]}Z`} fill="#fff" />
          <path d={`M${chest[0] - 8} ${chest[1] + 2} l8 5 8 -5 v10 l-8 -5 -8 5z`} fill="#b3123a" />
          <circle cx={(chest[0] + hip[0]) / 2} cy={waistY + 4} r="2.5" fill="#d9b36c" />
        </g>
      )}

      <g transform={`rotate(${tilt} ${head[0]} ${head[1] + 30})`}>
        {look.gown && <circle cx={head[0]} cy={head[1] - 36} r="15" fill={look.hair} />}
        <rect x={head[0] - 9} y={head[1] + 20} width="18" height="24" rx="9" fill={look.skin} />
        <circle cx={head[0]} cy={head[1]} r="32" fill={look.skin} />
        <path d={`M${head[0] - 33} ${head[1] + 2} C${head[0] - 36} ${head[1] - 46} ${head[0] + 36} ${head[1] - 46} ${head[0] + 33} ${head[1] + 2} C${head[0] + 22} ${head[1] - 18} ${head[0] - 4} ${head[1] - 8} ${head[0] - 33} ${head[1] + 2}Z`} fill={look.hair} />
        {[-12, 12].map((dx) => shut || mood === 'success'
          ? <path key={dx} d={`M${head[0] + dx - 6} ${head[1]} q6 -7 12 0`} stroke="#2b1712" strokeWidth="3" fill="none" strokeLinecap="round" />
          : <g key={dx}><circle cx={head[0] + dx} cy={head[1]} r="6" fill="#fff" /><circle cx={head[0] + dx + gaze * 3} cy={head[1] + (mood === 'email' ? 1.5 : 0)} r="3.4" fill="#2b1712" /></g>)}
        {mood === 'error'
          ? <path d={`M${head[0] - 9} ${head[1] + 19} q9 -9 18 0`} stroke="#8c2f3f" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          : <path d={`M${head[0] - 11} ${head[1] + 12} q11 ${mood === 'success' ? 19 : 13} 22 0z`} fill="#8c2f3f" />}
        <circle cx={head[0] - 21} cy={head[1] + 11} r="5" fill="#e8707f" opacity=".3" />
        <circle cx={head[0] + 21} cy={head[1] + 11} r="5" fill="#e8707f" opacity=".3" />
      </g>

      {[0, 1].map((k) => (
        <g key={k}>
          <path d={arm(k ? shoulderR : shoulderL, now[k], k ? 18 : -18)} stroke={sleeve} strokeWidth={look.gown ? 11 : 15} strokeLinecap="round" fill="none" />
          <circle cx={now[k][0]} cy={now[k][1]} r="8" fill={look.skin} />
        </g>
      ))}
    </g>
  );
}

/** Animated drawing for the sign-in screens. `typed` moves the eyes along with the text. */
export function AuthScene({ mood, typed }: { mood: Mood; typed: number }) {
  const [t, setT] = useState(0);
  const [spins, setSpins] = useState<Record<number, number>>({});
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const tick = (now: number) => { setT(now / 1000); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  const gaze = mood === 'email' ? Math.min(1, typed / 24) * 2 - 1 : Math.sin(t * 0.8) * 0.5;
  const open = mood === 'success';

  return (
    <svg className="scene" viewBox="0 0 600 520" role="img" aria-label="Dancers around a lock. Tap one to make them spin.">
      <g transform="translate(300 230)" opacity=".16">
        {Array.from({ length: 12 }, (_, n) => <path key={n} d="M0 0L-28 -212H28Z" fill="#fff" transform={`rotate(${n * 30 + t * 8})`} />)}
      </g>
      <circle cx="300" cy="200" r={150 + Math.sin(t * 2) * 6} fill="#fff" opacity=".14" />

      {/* the lock: opens when sign in works */}
      <g transform={`translate(300 ${88 + Math.sin(t * 2) * 7})`}>
        <path d="M-28 -4v-26a28 28 0 0 1 56 0v26" fill="none" stroke="#fff" strokeWidth="14" strokeLinecap="round" transform={open ? 'translate(0 -20) rotate(-24 28 -4)' : ''} style={{ transition: 'transform .3s' }} />
        <rect x="-46" y="-10" width="92" height="72" rx="20" fill="#fff" />
        {open
          ? <path d="M-18 24l13 13 25-28" stroke="#16a34a" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          : <g fill="#ef3a5d"><circle cy="20" r="11" /><rect x="-5" y="24" width="10" height="20" rx="5" /></g>}
      </g>

      {/* floating keys, tickets and hearts */}
      {[[78, 120, 0], [522, 100, 1], [52, 300, 2], [548, 290, 3], [190, 60, 4], [420, 46, 5]].map(([x, y, n]) => (
        <g key={n} transform={`translate(${x} ${y + Math.sin(t * 1.6 + n) * 12}) rotate(${Math.sin(t + n) * 16})`}>
          {n % 3 === 0 && <g stroke="#ffd166" strokeWidth="8" fill="none" strokeLinecap="round"><circle r="13" /><path d="M13 0h34M36 0v13M47 0v9" /></g>}
          {n % 3 === 1 && <g><path d="M-30 -18h60v11a7 7 0 0 0 0 14v11h-60v-11a7 7 0 0 0 0-14z" fill="#fff" /><path d="M9 -13v26" stroke="#ef3a5d" strokeWidth="3" strokeDasharray="4 4" /></g>}
          {n % 3 === 2 && <path d="M0 14C-30 -6 -14 -28 0 -10C14 -28 30 -6 0 14Z" fill="#ffd1dc" />}
        </g>
      ))}

      {dancers.map((look, i) => (
        <Dancer key={i} look={look} i={i} t={t} mood={mood} gaze={gaze} spun={spins[i] === undefined ? -1 : t - spins[i]} onTap={() => setSpins((s) => ({ ...s, [i]: t }))} />
      ))}

      {open && Array.from({ length: 36 }, (_, n) => (
        <rect key={n} x={(n * 97) % 590} y={(n * 61 + t * 240) % 520} width="8" height="15" rx="3" fill={['#ffd166', '#fff', '#8b5cf6', '#2dd4bf'][n % 4]} transform={`rotate(${n * 37 + t * 200} ${(n * 97) % 590 + 4} ${(n * 61 + t * 240) % 520 + 7})`} />
      ))}
    </svg>
  );
}
