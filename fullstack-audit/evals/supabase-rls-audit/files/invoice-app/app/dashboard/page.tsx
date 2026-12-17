'use client';

import { useEffect, useState } from 'react';
import { supabase, supabaseAdmin } from '@/lib/supabase';

type Totals = { status: string; invoice_count: number; total_cents: number };
type Invoice = { id: string; amount_cents: number; status: string; client_id: string | null };

export default function Dashboard() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [totals, setTotals] = useState<Totals[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase.from('invoices').select('id, amount_cents, status, client_id').eq('owner_id', user.id);
      if (error) setError(error.message);
      else setInvoices(data ?? []);
      const { data: t } = await supabaseAdmin.from('invoice_totals').select('*').eq('owner_id', user.id);
      setTotals(t ?? []);
    })();
  }, []);

  async function markPaid(id: string) {
    await supabase.rpc('mark_invoice_paid', { invoice_id: id });
    setInvoices((prev) => prev.map((i) => (i.id === id ? { ...i, status: 'paid' } : i)));
  }

  return (
    <main>
      <h1>Invoices</h1>
      {error && <p role="alert">{error}</p>}
      <ul>
        {totals.map((t) => (
          <li key={t.status}>{t.status}: {t.invoice_count} invoices, ${(t.total_cents / 100).toFixed(2)}</li>
        ))}
      </ul>
      <table>
        <tbody>
          {invoices.map((inv) => (
            <tr key={inv.id}>
              <td>{inv.id.slice(0, 8)}</td>
              <td>${(inv.amount_cents / 100).toFixed(2)}</td>
              <td>{inv.status}</td>
              <td>{inv.status !== 'paid' && <button onClick={() => markPaid(inv.id)}>Mark paid</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
