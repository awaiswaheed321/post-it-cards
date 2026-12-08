// Truck-art details for the wedding planner, drawn as SVG: the jhalar (the
// chain fringe that hangs off a painted truck's bumper), a phool-patti flower
// for the name board, and the planner's line icons.

// Chain links with turmeric beads, hanging under the red header.
export function Jhalar() {
  return (
    <svg className="block h-[18px] w-full" aria-hidden preserveAspectRatio="none">
      <defs>
        <pattern id="jhalar" width="22" height="18" patternUnits="userSpaceOnUse">
          <rect width="22" height="4" fill="#D7263D" />
          <path d="M11 4 V10" stroke="#B81E33" strokeWidth="2" />
          <circle cx="11" cy="12.5" r="3.5" fill="#F6B800" />
          <path d="M0 4 Q5.5 9 11 4 Q16.5 9 22 4" fill="none" stroke="#F6B800" strokeWidth="1.5" />
        </pattern>
      </defs>
      <rect width="100%" height="18" fill="url(#jhalar)" />
    </svg>
  );
}

// A string of jhandiyan, the paper flag bunting strung over a mehndi courtyard.
const FLAGS = ['#D7263D', '#F6B800', '#1FA34A', '#0B6FB8', '#E0306F'];
export function Jhandiyan({ className = '' }: { className?: string }) {
  return (
    <svg className={`block h-[16px] w-full ${className}`} aria-hidden preserveAspectRatio="none">
      <defs>
        <pattern id="jhandiyan" width="120" height="16" patternUnits="userSpaceOnUse">
          {FLAGS.map((c, i) => (
            <path key={c} d={`M${i * 24 + 3} 2.5 h18 l-9 12z`} fill={c} />
          ))}
          <path d="M0 2.5 H120" stroke="#14213D" strokeWidth="1.2" />
        </pattern>
      </defs>
      <rect width="100%" height="16" fill="url(#jhandiyan)" />
    </svg>
  );
}

// A white painted board: a band in the side's colour dotted like chunri
// cloth, the flag string under it, then the content.
export function Board({ color, children, className = '' }: { color: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`overflow-hidden rounded-xl border-2 border-ink bg-white shadow-[0_8px_20px_-10px_rgba(20,33,61,0.45)] ${className}`}>
      <div
        className="h-2.5"
        style={{ background: `radial-gradient(circle, rgba(255,255,255,0.85) 1.3px, transparent 1.8px) 0 0 / 9px 9px, ${color}` }}
        aria-hidden
      />
      <Jhandiyan className="-mt-px" />
      <div className="px-4 pb-1 pt-1">{children}</div>
    </section>
  );
}

// Five painted petals around a contrasting centre.
export function Phool({ petal = '#F6B800', centre = '#1FA34A', className = '' }: { petal?: string; centre?: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      {[0, 72, 144, 216, 288].map((r) => (
        <ellipse key={r} cx="12" cy="6" rx="3.6" ry="5.4" fill={petal} transform={`rotate(${r} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="3.4" fill={centre} />
    </svg>
  );
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export type IconName = 'tasks' | 'events' | 'budget' | 'guests' | 'back' | 'close' | 'plus' | 'minus' | 'note' | 'dish' | 'lock' | 'signout' | 'plane';

export function Icon({ name, className = 'h-5 w-5' }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden {...stroke}>
      {name === 'tasks' && (<><rect x="4" y="4" width="6" height="6" rx="1" /><path d="M5.5 7l1.3 1.3L9 6" /><path d="M13 7h7" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M13 17h7" /></>)}
      {name === 'events' && (<><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /><circle cx="12" cy="15" r="1.6" /></>)}
      {name === 'budget' && (<><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M9.5 9.5h5M9.5 11.5h5M12.5 9.5c1.6 0 1.6 4-1 4l3 2.5" /></>)}
      {name === 'guests' && (<><circle cx="9" cy="9" r="3" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="17" cy="9.5" r="2.4" /><path d="M16 14.2c2.4-.3 4.1 1.3 4.6 4.3" /></>)}
      {name === 'back' && <path d="M15 5l-7 7 7 7" />}
      {name === 'close' && <path d="M6 6l12 12M18 6L6 18" />}
      {name === 'plus' && <path d="M12 5v14M5 12h14" />}
      {name === 'minus' && <path d="M5 12h14" />}
      {name === 'note' && (<><path d="M6 4h9l3 3v13H6z" /><path d="M9 10h6M9 13.5h6M9 17h3.5" /></>)}
      {name === 'lock' && (<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /><path d="M12 15v2" /></>)}
      {name === 'signout' && (<><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M10 8l-4 4 4 4M6 12h9" /></>)}
      {name === 'plane' && <path d="M21 4.5c-.6-.6-1.7-.5-2.4.2L14.5 9 5.8 6.2 4 8l7 4.2-3.4 3.6-3-.4L3.2 17l3.6 1.3L8 21.8l1.4-1.4-.4-3 3.6-3.4L16.8 21l1.8-1.8L15.8 10.5l4.2-4.1c.7-.7.8-1.8 1-1.9z" />}
      {name === 'dish' && (<><path d="M4 15a8 8 0 0 1 16 0z" /><path d="M3 17.5h18M12 7v-1.5" /></>)}
    </svg>
  );
}
