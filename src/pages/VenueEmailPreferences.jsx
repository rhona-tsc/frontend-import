import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BACKEND } from '../apiBase';
import SEO from '../components/SEO';

export default function VenueEmailPreferences() {
  const [params] = useSearchParams();const token = params.get('token') || '';
  const [preferences, setPreferences] = useState(null);
  const [message, setMessage] = useState('');const [error, setError] = useState('');const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    setPreferences(null);setError('');setMessage('');
    fetch(`${BACKEND}/api/venue-email-preferences?token=${encodeURIComponent(token)}`, { cache: 'no-store' }).then(async response => {
      const data = await response.json();if (!response.ok || !data.success) throw new Error(data.message || 'This preferences link is not valid');
      if (active) setPreferences(data.preferences);
    }).catch(err => active && setError(err.message));
    return () => { active = false; };
  }, [token]);
  const save = async event => {
    event.preventDefault();setSaving(true);setError('');setMessage('');
    try {
      const response = await fetch(`${BACKEND}/api/venue-email-preferences`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, preferences }) });
      const data = await response.json();if (!response.ok || !data.success) throw new Error(data.message || 'Could not save these preferences');
      setPreferences(data.preferences);setMessage('Your email preferences have been saved.');
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  };
  return <main className="mx-auto max-w-2xl px-5 py-14">
    <SEO title="Venue email preferences | The Supreme Collective" description="Choose which venue emails you receive." path="/venues/email-preferences" noindex />
    <h1 className="text-3xl font-semibold">Your venue email preferences</h1>
    <p className="mt-4 leading-7 text-gray-600">Choose the emails you would like to receive from The Supreme Collective. Untick either option to stop that type of email, then save. These choices apply to this email address across our venue listings.</p>
    <p className="mt-3 text-gray-600">Your free venue listing and website link will stay available.</p>
    {!preferences && !error && <p className="mt-8">Opening your preferences…</p>}
    {preferences && <form onSubmit={save} className="mt-8 space-y-6 rounded-3xl border border-gray-200 p-6">
      <label className="flex items-start gap-3"><input className="mt-1 h-5 w-5 shrink-0" type="checkbox" checked={preferences.recommendedSupplier} onChange={event => setPreferences({ ...preferences, recommendedSupplier: event.target.checked })} /><span><b>Recommended-supplier emails</b><span className="mt-1 block text-gray-600">Supplier partnerships, referral offers and opportunities to recommend each other.</span></span></label>
      <label className="flex items-start gap-3"><input className="mt-1 h-5 w-5 shrink-0" type="checkbox" checked={preferences.venueUpdates} onChange={event => setPreferences({ ...preferences, venueUpdates: event.target.checked })} /><span><b>Venue profile update emails</b><span className="mt-1 block text-gray-600">Invitations to update your listing and notifications following our gigs at your venue.</span></span></label>
      <button disabled={saving} className="rounded-full bg-black px-6 py-3 font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save email preferences'}</button>
    </form>}
    {message && <p role="status" className="mt-5 rounded-2xl bg-emerald-50 p-4 text-emerald-900">{message}</p>}
    {error && <p role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-red-900">{error}</p>}
  </main>;
}
