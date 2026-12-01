// A ledger view for a bookkeeping tool: stone neutrals, one copper accent.
export function Ledger({ rows }: { rows: { id: string; payee: string; amount: string }[] }) {
  return (
    <section className="bg-stone-50 text-stone-900 px-6 py-10" aria-labelledby="ledger-title">
      <h2 id="ledger-title" className="font-serif text-3xl">March ledger</h2>
      <p className="text-stone-600 max-w-prose">Three payments are waiting for a receipt.</p>
      <table className="mt-6 w-full tabular-nums">
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-stone-200">
              <td className="py-3">{r.payee}</td>
              <td className="py-3 text-right">{r.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="mt-6 rounded-md bg-orange-800 px-4 py-2.5 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-800">
        Match receipts
      </button>
    </section>
  );
}
