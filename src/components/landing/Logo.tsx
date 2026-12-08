import type { CSSProperties } from 'react';

/** The accessible name comes from the visible text ("ART WALA ACADEMY"), so it matches what sighted users see. */
export function Logo({
  label: _label,
  wordColor,
  href = '#top',
}: {
  label: string;
  wordColor?: string;
  href?: string;
}) {
  const style: CSSProperties | undefined = wordColor ? { color: wordColor } : undefined;
  return (
    <a className="logo" href={href}>
      <span className="w">
        <span className="a">ART</span>
        <span className="b" style={style}>
          WALA
        </span>
      </span>
      <span className="c">ACADEMY</span>
    </a>
  );
}
