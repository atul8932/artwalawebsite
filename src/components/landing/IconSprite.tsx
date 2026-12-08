/** The original inline SVG sprite (brand icons) — rendered once, referenced via <use href="#i-*">. */
export function IconSprite() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <linearGradient id="igg" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#feda75" />
          <stop offset=".3" stopColor="#fa7e1e" />
          <stop offset=".6" stopColor="#d62976" />
          <stop offset="1" stopColor="#4f5bd5" />
        </linearGradient>
        <symbol id="i-yt" viewBox="0 0 48 48">
          <rect x="2" y="9" width="44" height="30" rx="9" fill="#ff0000" />
          <path d="M20 17 L32 24 L20 31 Z" fill="#fff" />
        </symbol>
        <symbol id="i-ig" viewBox="0 0 48 48">
          <rect x="3" y="3" width="42" height="42" rx="12" fill="url(#igg)" />
          <rect x="12" y="12" width="24" height="24" rx="8" fill="none" stroke="#fff" strokeWidth="3.5" />
          <circle cx="24" cy="24" r="5.5" fill="none" stroke="#fff" strokeWidth="3.5" />
          <circle cx="33.5" cy="14.5" r="2.2" fill="#fff" />
        </symbol>
        <symbol id="i-fb" viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="21" fill="#1877f2" />
          <path
            d="M26.5 38V26.5h4l.6-4.6h-4.6v-2.9c0-1.3.4-2.3 2.3-2.3h2.4v-4.1c-.4-.1-1.9-.2-3.5-.2-3.5 0-5.8 2.1-5.8 6v3.5h-3.9v4.6h3.9V38z"
            fill="#fff"
          />
        </symbol>
        <symbol id="i-st" viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="21" fill="#fdb800" />
          <path d="M24 12 L34 17 L24 22 L14 17 Z" fill="#28003f" />
          <path d="M18 20 v6 c0 2.5 3 4 6 4 s6-1.5 6-4 v-6 l-6 3 z" fill="#28003f" />
          <path d="M33 17 v8" stroke="#28003f" strokeWidth="2" />
        </symbol>
        <symbol id="i-g" viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="21" fill="#fff" stroke="#e5e7eb" />
          <path
            d="M34 24.3c0-.8-.1-1.4-.2-2H24v3.8h5.7c-.2 1.3-1.1 2.9-3 4l4.5 3.5c2.7-2.4 2.8-5.9 2.8-9.3z"
            fill="#4285f4"
          />
          <path
            d="M24 35c3 0 5.4-1 7.2-2.6l-4.5-3.5c-.8.6-2 1-3.2 1-2.9 0-5-1.9-5.8-4.4l-4.6 3.6C14.9 32.6 19.1 35 24 35z"
            fill="#34a853"
          />
          <path d="M18.2 25.5c-.4-1-.4-2.1 0-3.1l-4.6-3.6c-1.7 3.2-1.7 7 0 10.3z" fill="#fbbc05" />
          <path
            d="M24 17.1c1.7 0 3 .7 3.8 1.4l3.6-3.5C29.4 13.4 27 12.3 24 12.3c-4.9 0-9.1 2.4-11 6.5l4.6 3.6c.9-2.5 3-5.3 6.4-5.3z"
            fill="#ea4335"
          />
        </symbol>
      </defs>
    </svg>
  );
}

export function Icon({ id }: { id: 'yt' | 'ig' | 'fb' | 'st' | 'g' }) {
  return (
    <svg aria-hidden="true">
      <use href={`#i-${id}`} />
    </svg>
  );
}
