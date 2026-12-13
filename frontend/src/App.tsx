export default function App() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">Event Tickets</h1>

      <section className="card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-600">The frontend scaffold is running.</p>
          <span className="badge">concert</span>
        </div>

        <div>
          <label htmlFor="search" className="field-label">
            Search events
          </label>
          <input id="search" className="input" placeholder="Name or venue" />
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary">
            Browse events
          </button>
          <button type="button" className="btn-secondary">
            Sign in
          </button>
          <button type="button" className="btn-danger">
            Cancel
          </button>
          <button type="button" className="btn-primary" disabled>
            Sold out
          </button>
        </div>
      </section>
    </main>
  );
}