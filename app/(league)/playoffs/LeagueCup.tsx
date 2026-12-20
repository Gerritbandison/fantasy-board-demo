/** The football on the league crest, stamped into the championship cup. */
export function LeagueCup() {
  return (
    <svg viewBox="0 0 200 118" className="mx-auto w-40 drop-shadow-lg lg:w-48" aria-hidden>
      <defs>
        <linearGradient id="brass">
          <stop stopColor="#b36a0a" />
          <stop offset=".16" stopColor="#ffcb47" />
          <stop offset=".3" stopColor="#fff1a0" />
          <stop offset=".52" stopColor="#ffc641" />
          <stop offset=".84" stopColor="#d0800c" />
          <stop offset="1" stopColor="#ffcf5c" />
        </linearGradient>
        <path id="spark" d="M0-6 1.5-1.5 6 0 1.5 1.5 0 6-1.5 1.5-6 0-1.5-1.5Z" />
        <g id="branch" fill="#edb33e">
          <path d="M71 101Q32 86 30 49" fill="none" stroke="#df9f24" strokeWidth="1.3" />
          <path d="M31 61Q20 50 30 37Q36 49 31 61M33 69Q20 67 16 51Q31 57 33 69M38 80Q23 78 18 66Q33 69 38 80M48 90Q31 90 26 80Q40 80 48 90M61 98Q44 101 36 92Q49 90 61 98M74 103Q63 110 50 103Q64 97 74 103" />
          <path d="M33 68Q31 56 42 50Q42 62 33 68M39 79Q34 67 46 61Q46 73 39 79M48 89Q41 79 51 70Q54 81 48 89M61 97Q49 91 57 78Q64 88 61 97M73 102Q61 98 66 86Q74 92 73 102" fill="#ffd869" />
          <use href="#spark" x="46" y="22" />
          <use href="#spark" x="15" y="32" />
        </g>
        <path id="handle" d="M73 29H52Q53 58 83 66" fill="none" stroke="url(#brass)" strokeWidth="6" strokeLinejoin="round" />
      </defs>
      <use href="#branch" />
      <use href="#branch" transform="translate(200) scale(-1 1)" />
      <use href="#handle" />
      <use href="#handle" transform="translate(200) scale(-1 1)" />
      <g fill="url(#brass)" stroke="#ffda71" strokeWidth=".8">
        <path d="M94 72H106Q102 89 116 93H84Q98 89 94 72Z" />
        <path d="M67 22H133Q132 77 100 77T67 22Z" />
        <rect x="64" y="18" width="72" height="6" rx="3" />
        <rect x="90" y="75" width="20" height="4" rx="2" />
        <rect x="80" y="92" width="40" height="5" rx="2" />
        <path d="M77 98H123L126 109H74Z" fill="#24354d" />
        <rect x="90" y="101" width="20" height="5" rx="1" />
        <rect x="70" y="109" width="60" height="4" rx="1.5" />
      </g>
      <path d="M71 27H129M74 31Q75 47 81 56" fill="none" stroke="#fff5bd" strokeWidth="2" strokeLinecap="round" />
      <g transform="translate(100 48) rotate(-35)">
        <ellipse rx="15" ry="9" fill="#17283f" stroke="#fff1a0" />
        <path d="M-8 0H8M-5-2.5V2.5M0-2.5V2.5M5-2.5V2.5" stroke="#ffdb6d" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <path d="M100 0 102 5 108 5 103 9 105 15 100 11 95 15 97 9 92 5 98 5Z" fill="#ffe48e" />
      <use href="#spark" x="78" y="8" fill="#e8af3d" />
      <use href="#spark" x="122" y="8" fill="#e8af3d" />
    </svg>
  );
}
