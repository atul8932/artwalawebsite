/** Admin pages query the database; show a skeleton instead of a blank panel while they load. */
export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <span className="skel skel-title" />
      <span className="skel skel-block" />
      <span className="skel skel-block" />
    </div>
  );
}
