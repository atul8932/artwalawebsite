/** Shown while a public page streams in (replaces a blank screen on slow connections). */
export default function Loading() {
  return (
    <main className="doc" id="top" aria-busy="true" aria-label="Loading">
      <div className="in">
        <span className="skel skel-title" />
        <span className="skel skel-line" style={{ width: '90%' }} />
        <span className="skel skel-line" style={{ width: '80%' }} />
        <span className="skel skel-line" style={{ width: '70%' }} />
        <span className="skel skel-block" />
        <span className="skel skel-block" />
      </div>
    </main>
  );
}
