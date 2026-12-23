// Only files explicitly supplied for private development may override the atlas.
// These imports are statically discarded by Vite for a production build.
const local = import.meta.env.DEV
  ? import.meta.glob<string>('../../.local-art/{pain,plague,blast,death,flay,attack,target,bag,priest,priest-frame,hero,dummy}.png',
    { eager: true, query: '?inline', import: 'default' })
  : {}
const bagArt = import.meta.env.DEV
  ? import.meta.glob<string>('../../.local-art/bag-classic.jpg', { eager: true, query: '?inline', import: 'default' })
  : {}

const atlas = {
  pain: '0% 0%', plague: '50% 0%', blast: '100% 0%',
  death: '0% 50%', flay: '50% 50%', attack: '100% 50%',
  priest: '0% 100%', hero: '0% 100%', dummy: '50% 100%', bag: '100% 100%',
  'priest-frame': '0% 100%',
}

const drawings = {
  target: <g stroke="#ffe397" fill="none" strokeWidth="3"><circle cx="24" cy="24" r="14"/>
    <path d="M24 3V16M24 32V45M3 24H16M32 24H45"/><circle cx="24" cy="24" r="3" fill="#fff"/></g>,
  crest: <><path d="M24 3 43 10 39 31 24 45 9 31 5 10Z" fill="#201432" stroke="#e2ad60" strokeWidth="2"/>
    <path d="M24 7 27 20 39 23 27 26 24 39 21 26 9 23 21 20Z" fill="#ffdf9b"/></>,
  settings: <g stroke="currentColor" strokeWidth="3" fill="none"><path d="M7 13H41M7 24H41M7 35H41"/>
    <path strokeWidth="7" d="M16 8V18M32 19V29M19 30V40"/></g>,
  book: <g stroke="currentColor" strokeWidth="2.5" fill="none"><path d="M24 13Q14 6 4 9V36Q12 33 24 40Q36 33 44 36V9Q34 6 24 13V40"/>
    <path d="M10 16 19 19M10 23 19 26M29 19 38 16M29 26 38 23"/></g>,
  menu: <path d="M6 11H42M6 24H42M6 37H42" stroke="currentColor" strokeWidth="4"/>,
  reset: <path d="M10 20A15 15 0 1 1 10 30M10 6V20H23" fill="none" stroke="currentColor" strokeWidth="3.5"/>,
}

export const spellIcons = ['pain', 'plague', 'blast', 'death', 'flay'] as const

export function Icon({ name }: { name: keyof typeof drawings | keyof typeof atlas }) {
  const icon = import.meta.env.DEV && ((name === 'bag' ? bagArt['../../.local-art/bag-classic.jpg'] : undefined)
    ?? local['../../.local-art/' + name + '.png'])
  if (icon) return <img className={'icon ' + name} src={icon} alt="" draggable="false"/>
  if (name in atlas) return <span className={'icon painted ' + name} aria-hidden="true"
    style={{ backgroundPosition: atlas[name as keyof typeof atlas] }}/>
  return <svg className={'icon ' + name} viewBox="0 0 48 48" aria-hidden="true">
    {drawings[name as keyof typeof drawings]}
  </svg>
}
