'use client';
import { useEffect, useState } from 'react';

/** Slides in once per session after 35 % scroll (unless the demo section itself is on screen). */
export function DemoNotificationToast() {
  const [shown, setShown] = useState(false);
  // Lazy init reads sessionStorage on the client; the rendered markup is identical either way (hidden).
  const [done, setDone] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return sessionStorage.getItem('aw-toast') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (done) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const p = scrollY / (document.documentElement.scrollHeight - innerHeight);
        const demo = document.getElementById('demo')?.getBoundingClientRect();
        const demoVisible = demo ? demo.top < innerHeight && demo.bottom > 0 : false;
        if (p > 0.35 && !demoVisible) setShown(true);
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [done]);

  const hide = () => {
    setShown(false);
    setDone(true);
    try {
      sessionStorage.setItem('aw-toast', '1');
    } catch {
      /* ignore */
    }
  };

  const visible = shown && !done;
  return (
    <div
      className={'toast' + (visible ? '' : ' off')}
      id="toast"
      role="status"
      aria-hidden={!visible || undefined}
    >
      <span className="em" aria-hidden="true">
        👀
      </span>
      <span>
        <b>Pehle free demo dekh lo!</b>
        <a href="#demo" id="toast-go" onClick={hide} tabIndex={visible ? 0 : -1}>
          Dekho hum kaise sikhate hain →
        </a>
      </span>
      <button
        type="button"
        className="x"
        id="toast-x"
        aria-label="Close"
        onClick={hide}
        tabIndex={visible ? 0 : -1}
      >
        ×
      </button>
    </div>
  );
}
