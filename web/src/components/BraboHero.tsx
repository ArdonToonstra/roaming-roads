// Silvius Brabo on his fountain at the Grote Markt, throwing Antigoon's hand into the Scheldt on a loop.
// Pure SVG + CSS keyframes, in the globe's palette. Every part shares one 4.5s timeline; the hand leaves his grip at 46%.
const P = '#4C3A7A';
const CORAL = '#F57D50';
const TEAL = '#2A9D8F';
const CREAM = '#F7F5F0';
const LINE = '#D6D1C4';
const WATER = '#D4E8E6';
const GOLD = '#E2B857';

type Tube = { d: string; w: number };
// Body parts as round-capped tubes: drawn once thick in purple, then thinner in white, so they merge into one outlined figure.
const body: Tube[] = [
  { d: 'M166,170 L156,200 L148,228', w: 8 }, // back leg
  { d: 'M174,170 L192,194 L194,228', w: 8 }, // front leg, knee forward
  { d: 'M144,230 L156,230', w: 5 },
  { d: 'M192,230 L205,230', w: 5 },
  { d: 'M172,130 L169,168', w: 20 }, // torso
  { d: 'M176,134 L196,148 L210,140', w: 6 }, // free arm, out for balance
];
const arm: Tube[] = [{ d: 'M168,130 L161,106 L158,82', w: 6 }];
const giantArm: Tube[] = [{ d: 'M146,266 L172,276 L196,280', w: 9 }];
const tubes = (parts: Tube[]) => (
  <>
    {parts.map((p) => <path key={`o${p.d}`} d={p.d} stroke={P} strokeWidth={p.w + 4} />)}
    {parts.map((p) => <path key={`f${p.d}`} d={p.d} stroke="#fff" strokeWidth={p.w} />)}
  </>
);
// One small gilded statue on top of a guild-house gable, standing at (x, y).
const gilded = (x: number, y: number) => (
  <g fill={GOLD} stroke="#C99A3A" strokeWidth={0.8}>
    <path d={`M${x - 3},${y} L${x},${y - 9} L${x + 3},${y} Z`} />
    <circle cx={x} cy={y - 11} r={2.5} />
    <path d={`M${x},${y - 7} l5,-6`} fill="none" strokeWidth={1.5} strokeLinecap="round" />
  </g>
);
const windows = (xs: number[], ys: number[]) =>
  xs.flatMap((x) => ys.map((y) => <rect key={`${x},${y}`} x={x} y={y} width={6} height={9} rx={1} />));

const css = `
.brabo * { animation-duration: 4.5s; animation-iteration-count: infinite; }
.brabo-figure { transform-origin: 172px 230px; animation-name: brabo-lean; }
.brabo-arm { transform-origin: 168px 130px; animation-name: brabo-arm; }
.brabo-cape { transform-origin: 168px 128px; animation-name: brabo-cape; }
.brabo-held { animation-name: brabo-held; }
.brabo-fly-x { opacity: 0; animation-name: brabo-fly-x; animation-timing-function: linear; }
.brabo-fly-y { animation-name: brabo-fly-y; }
.brabo-spin { transform-origin: 210px 88px; animation-name: brabo-spin; animation-timing-function: linear; }
.brabo-trail { opacity: 0; stroke-dasharray: 1; stroke-dashoffset: 1; animation-name: brabo-trail; }
.brabo-splash { opacity: 0; transform-box: fill-box; transform-origin: center; animation-name: brabo-splash; animation-timing-function: ease-out; }
.brabo-splash.late { animation-delay: 0.3s; }
.brabo-drop { opacity: 0; animation-name: brabo-drop; }
.brabo-spout { stroke-dasharray: 4 3; animation-name: brabo-flow; animation-timing-function: linear; }
.brabo-cloud { animation: brabo-drift 14s ease-in-out infinite alternate; }
.brabo-cloud.slow { animation-duration: 20s; }
.brabo-gull { transform-box: fill-box; transform-origin: center; animation: brabo-flap 0.5s ease-in-out infinite alternate; }
.brabo-gull-path { animation: brabo-glide 9s ease-in-out infinite alternate; }
.brabo-waves { animation: brabo-waves 2.25s ease-in-out infinite alternate; }
/* upright exactly at the 46% release, so the held hand and the flying one are in the same spot */
@keyframes brabo-lean { 0%, 15% { transform: rotate(0) } 38% { transform: rotate(-3deg) } 46% { transform: rotate(0) } 54% { transform: rotate(4deg) } 75%, 100% { transform: rotate(0) } }
@keyframes brabo-arm {
  0%, 15% { transform: rotate(0); animation-timing-function: ease-in-out }
  38% { transform: rotate(-35deg); animation-timing-function: ease-in }
  46% { transform: rotate(55deg); animation-timing-function: ease-out }
  52% { transform: rotate(100deg); animation-timing-function: ease-in-out }
  75%, 100% { transform: rotate(0) }
}
@keyframes brabo-cape { 0%, 15% { transform: rotate(0) } 38% { transform: rotate(4deg) } 50% { transform: rotate(-8deg) } 75%, 100% { transform: rotate(0) } }
@keyframes brabo-held { 0%, 45.9% { opacity: 1 } 46%, 88% { opacity: 0 } 96%, 100% { opacity: 1 } }
@keyframes brabo-fly-x { 0%, 45.9% { opacity: 0; transform: translateX(0) } 46% { opacity: 1; transform: translateX(0) } 72% { transform: translateX(145px) } 84% { opacity: 1; transform: translateX(145px) } 84.1%, 100% { opacity: 0; transform: translateX(145px) } }
/* after the splash at 72% the hand keeps sinking, cut off at the waterline by the clip */
@keyframes brabo-fly-y {
  0%, 46% { transform: translateY(0); animation-timing-function: ease-out }
  55% { transform: translateY(-50px); animation-timing-function: ease-in }
  72% { transform: translateY(210px); animation-timing-function: ease-out }
  84%, 100% { transform: translateY(234px) }
}
/* starts at 40deg: the arm's 55deg plus the held hand's own -15deg */
@keyframes brabo-spin { 0%, 46% { transform: rotate(40deg) } 72%, 100% { transform: rotate(760deg) } }
/* the trail is drawn in behind the hand, with the same easing per stretch as its height */
@keyframes brabo-trail {
  0%, 46% { opacity: 0.35; stroke-dashoffset: 1; animation-timing-function: ease-out }
  55% { stroke-dashoffset: 0.79; animation-timing-function: ease-in }
  72% { opacity: 0.35; stroke-dashoffset: 0 }
  90%, 100% { opacity: 0; stroke-dashoffset: 0 }
}
@keyframes brabo-drop {
  0%, 71.9% { opacity: 0; transform: translate(0, 0) }
  72% { opacity: 1; transform: translate(0, 0); animation-timing-function: ease-out }
  79% { transform: translate(calc(var(--dx) / 2), var(--h)); animation-timing-function: ease-in }
  86% { opacity: 1; transform: translate(var(--dx), 2px) }
  86.1%, 100% { opacity: 0; transform: translate(var(--dx), 2px) }
}
@keyframes brabo-splash { 0%, 71.9% { opacity: 0; transform: scale(0.2) } 72% { opacity: 1; transform: scale(0.2) } 92%, 100% { opacity: 0; transform: scale(1.5) } }
@keyframes brabo-flow { to { stroke-dashoffset: -70 } }
@keyframes brabo-drift { to { transform: translateX(24px) } }
@keyframes brabo-flap { to { transform: scaleY(-0.5) } }
@keyframes brabo-glide { to { transform: translate(-40px, 12px) } }
@keyframes brabo-waves { to { transform: translateX(-6px) } }
@media (prefers-reduced-motion: reduce) { .brabo * { animation: none } }
`;

export default function BraboHero({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 400 330" {...props} className={`brabo ${className ?? ''}`} role="img" aria-label="Silvius Brabo throwing the giant's hand into the Scheldt">
      <style>{css}</style>
      <defs>
        {/* Antigoon's severed hand, fingers up, coral wrist stump */}
        <g id="brabo-hand" fill="#fff" stroke={P} strokeWidth={1.5}>
          <rect x={-7} y={-15} width={4} height={12} rx={2} />
          <rect x={-3} y={-17} width={4} height={13} rx={2} />
          <rect x={1} y={-16} width={4} height={12} rx={2} />
          <rect x={5} y={-13} width={4} height={10} rx={2} />
          <rect x={-12} y={-5} width={4} height={9} rx={2} transform="rotate(-40 -10 0)" />
          <rect x={-7} y={-6} width={16} height={12} rx={4} />
          <rect x={-5} y={5} width={12} height={4} rx={2} fill={CORAL} />
        </g>
        <clipPath id="brabo-above-water">
          <rect x={0} y={-100} width={400} height={400} />
        </clipPath>
      </defs>

      {/* Sky: drifting clouds and a gull */}
      <g fill="#fff" opacity={0.9}>
        <g transform="translate(100 46)">
          <path className="brabo-cloud" d="M0,0 q0,-10 12,-10 q4,-8 14,-6 q10,-4 14,6 q10,0 10,10 Z" />
        </g>
        <g transform="translate(250 84)">
          <path className="brabo-cloud slow" d="M0,0 q0,-8 10,-8 q4,-7 12,-5 q8,-3 11,5 q8,0 8,8 Z" />
        </g>
      </g>
      <g className="brabo-gull-path">
        <path className="brabo-gull" d="M322,52 q4,-5 8,0 q4,-5 8,0" fill="none" stroke={P} strokeWidth={1.5} strokeLinecap="round" />
      </g>

      {/* Backdrop: cathedral, stepped guild-house gables with gilded statues, the cobbled square and the river */}
      <g fill={CREAM} stroke={LINE} strokeWidth={1.5} strokeLinejoin="round">
        <path d="M4,300 V215 H12 V207 H20 V199 H28 V207 H36 V215 H44 V300 Z" />
        <rect x={46} y={170} width={36} height={130} />
        <rect x={50} y={120} width={28} height={50} />
        <rect x={54} y={85} width={20} height={35} />
        <path d="M56,85 L64,30 L72,85 Z" />
        <path d="M46,170 l2,-8 l2,8 M78,170 l2,-8 l2,8 M50,120 l2,-7 l2,7 M74,120 l2,-7 l2,7" />
        <path d="M222,300 V200 H230 V190 H238 V180 H246 V170 H254 V180 H262 V190 H270 V200 H278 V300 Z" />
        <path d="M278,300 V215 H285 V205 H292 V195 H299 V205 H306 V215 H313 V300 Z" />
        <rect x={-2} y={296} width={322} height={40} />
      </g>
      <g fill="none" stroke={LINE} strokeWidth={1.5} strokeLinecap="round">
        <circle cx={64} cy={142} r={6} />
        <path d="M64,142 v-4 M64,142 h3" />
        <path d="M58,230 v-22 q6,-10 12,0 v22 M60,112 v-14 q4,-6 8,0 v14 M64,80 v-14" />
        <path d="M244,300 v-10 q6,-8 12,0 v10 M290,300 v-8 q5,-6 10,0 v8" />
        <path d="M12,240 h8 M28,240 h8 M12,262 h8 M28,262 h8" />
        <path d="M10,310 h14 M40,316 h10 M70,308 h12 M260,312 h14 M292,306 h10 M240,322 h12 M20,324 h12 M286,322 h10" />
      </g>
      <g fill="none" stroke={LINE} strokeWidth={1.2}>
        {windows([232, 247, 262], [208, 232, 256])}
        {windows([286, 299], [224, 248, 270])}
      </g>
      {gilded(250, 170)}
      {gilded(295.5, 195)}
      {gilded(24, 199)}
      <rect x={320} y={296} width={82} height={40} fill={WATER} />
      <path className="brabo-waves" d="M326,310 q6,-4 12,0 t12,0 t12,0 t12,0 t12,0 M334,322 q6,-4 12,0 t12,0 t12,0 t12,0" fill="none" stroke="#fff" strokeWidth={1.5} strokeLinecap="round" />

      {/* Fountain: rock pile with Antigoon slumped against it, water spouting into the basin */}
      <path d="M108,296 L114,270 L106,258 L120,244 L134,236 L150,232 L196,232 L214,238 L228,250 L224,264 L236,278 L232,296 Z" fill="#fff" stroke={P} strokeWidth={2} strokeLinejoin="round" />
      <path d="M196,244 L214,250 M206,262 L224,268 M120,282 L134,278 M160,246 L178,240 M214,282 L226,278" fill="none" stroke={P} strokeWidth={1.2} opacity={0.5} />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {tubes(giantArm)}
        <circle cx={199} cy={280} r={5} fill={CORAL} stroke={P} strokeWidth={2} />
        <circle cx={134} cy={258} r={13} fill="#fff" stroke={P} strokeWidth={2} />
        <path d="M121,256 q1,-11 13,-11 q12,0 13,11 q-6,-5 -13,-5 q-7,0 -13,5 Z" fill={P} />
        <path d="M122,262 q2,14 12,16 q10,-2 12,-16 q-6,4 -12,4 q-6,0 -12,-4 Z" fill="#fff" stroke={P} strokeWidth={2} />
        <path d="M128,269 q2,4 4,6 M136,269 q-1,4 -2,6 M128,259 q2,2 4,0 M136,259 q2,2 4,0" stroke={P} strokeWidth={1.2} />
      </g>
      <path className="brabo-spout" d="M118,262 q-10,4 -12,24 M226,262 q10,4 12,24" fill="none" stroke={TEAL} strokeWidth={2} strokeLinecap="round" />
      <rect x={90} y={286} width={166} height={12} rx={3} fill="#fff" stroke={P} strokeWidth={2} />
      <path d="M96,292 h154" stroke={WATER} strokeWidth={3} strokeLinecap="round" />

      {/* Brabo */}
      <g className="brabo-figure" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path className="brabo-cape" d="M166,126 C140,130 120,150 108,176 C122,170 134,168 146,172 C150,156 158,140 170,134 Z" fill={CORAL} stroke={P} strokeWidth={2} />
        <path className="brabo-cape" d="M150,142 C138,150 128,160 120,170" stroke={P} strokeWidth={1} opacity={0.5} />
        <g className="brabo-arm">
          {tubes(arm)}
          <use href="#brabo-hand" className="brabo-held" transform="translate(158 72) rotate(-15)" />
        </g>
        {tubes(body)}
        {/* sword at his hip, the one that took the hand */}
        <path d="M160,172 L136,196" stroke={P} strokeWidth={4} />
        <path d="M156,166 L166,176" stroke={P} strokeWidth={2.5} />
        {/* tunic, belt, sandal straps, cape clasp, chest */}
        <path d="M159,160 L181,160 L184,180 L172,176 L164,181 L156,178 Z" fill="#fff" stroke={P} strokeWidth={2} />
        <path d="M159,164 L181,164" stroke={P} strokeWidth={2.5} />
        <path d="M145,220 L154,222 M147,212 L156,214 M189,220 L198,220 M189,212 L198,212" stroke={P} strokeWidth={1.5} />
        <path d="M166,142 q6,4 12,0" stroke={P} strokeWidth={1.2} opacity={0.6} />
        <circle cx={167} cy={129} r={2.5} fill={GOLD} stroke={P} strokeWidth={1} />
        {/* head: curls, eye, nose */}
        <circle cx={174} cy={110} r={11} fill="#fff" stroke={P} strokeWidth={2} />
        <path d="M163,109 q-1,-6 3,-8 q1,-4 6,-3 q3,-3 7,0 q5,0 5,5 q2,2 1,5 q-5,-4 -11,-2 q-6,0 -11,3 Z" fill={P} />
        <circle cx={179} cy={110} r={1.3} fill={P} />
        <path d="M184.5,108 l3,4 l-3,1" stroke={P} strokeWidth={1.2} />
      </g>

      {/* The hand in flight: x moves linearly, y rises then falls, so together they trace a parabola; the trail approximates it with two curves meeting at the top */}
      <path className="brabo-trail" pathLength={1} d="M210,88 Q239,38 260,38 Q300,38 355,298" fill="none" stroke={P} strokeWidth={1.5} />
      <g clipPath="url(#brabo-above-water)">
        <g className="brabo-fly-x">
          <g className="brabo-fly-y">
            <g className="brabo-spin">
              <use href="#brabo-hand" transform="translate(210 88)" />
            </g>
          </g>
        </g>
      </g>
      {['', ' late'].map((late) => (
        <g key={late} className={`brabo-splash${late}`} fill="none" stroke={TEAL} strokeWidth={1.5}>
          <ellipse cx={355} cy={300} rx={14} ry={4} />
          <ellipse cx={355} cy={300} rx={24} ry={7} opacity={0.5} />
        </g>
      ))}
      {[[-14, -18], [3, -26], [15, -16]].map(([dx, h]) => (
        <circle key={dx} className="brabo-drop" cx={355} cy={296} r={1.8} fill={TEAL} style={{ '--dx': `${dx}px`, '--h': `${h}px` } as React.CSSProperties} />
      ))}
    </svg>
  );
}

// Cities with a drawing: their guide page gets a light header and their card on /guides shows it instead of the cover photo.
export const cityArt: Partial<Record<string, typeof BraboHero>> = { antwerpen: BraboHero };
