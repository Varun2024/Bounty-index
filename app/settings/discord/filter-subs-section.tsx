'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import posthog from 'posthog-js';
import { addFilterSub, removeFilterSub, testWebhookUrl, type UserFilterSubRow } from '@/app/actions/discord';
import type { FilterSubFilter } from '@/lib/discord-filter';
import { platformLabel } from '@/lib/format';

interface Props {
  subs: UserFilterSubRow[] | null;
  signedIn: boolean;
  platforms: string[];
  assetTypes: string[];
  prefillFilter: FilterSubFilter;
}

const SIGNIN_HREF = '/api/auth/signin?callbackUrl=%2Fsettings%2Fdiscord';

export function FilterSubsSection({ subs, signedIn, platforms, assetTypes, prefillFilter }: Props) {
  return (
    <section id="filter-subs" className="mb-10 scroll-mt-24">
      <h2 className="text-lg font-semibold text-neutral-100 mb-3">Filter subscriptions</h2>
      <p className="text-sm text-neutral-400 mb-5 leading-relaxed max-w-2xl">
        A per-program alert pings you about programs you already know. A filter subscription is a{' '}
        <span className="text-neutral-200">radar</span>: describe what you&rsquo;re hunting for once
        (platform, minimum reward, asset type, safe harbor) and get pinged the moment any program starts
        matching, including ones that launch tomorrow. One digest per run, not a flood.
      </p>

      {signedIn ? (
        <AddFilterSubForm platforms={platforms} assetTypes={assetTypes} prefillFilter={prefillFilter} />
      ) : (
        <div className="border border-neutral-900 rounded-lg p-5 bg-neutral-950/40">
          <p className="text-sm text-neutral-400">
            <Link href={SIGNIN_HREF} className="text-emerald-400 hover:text-emerald-300">
              Sign in with GitHub
            </Link>{' '}
            to create filter subscriptions. Same one-POST, no-bot setup as per-program alerts.
          </p>
        </div>
      )}

      {signedIn && (
        <div className="mt-6">
          <h3 className="mono text-[11px] uppercase tracking-widest text-neutral-400 mb-3">
            Your filter subscriptions <span className="text-neutral-600">· {subs?.length ?? '·'}</span>
          </h3>
          {subs === null ? (
            <p className="mono text-[11px] text-neutral-500">list unavailable right now</p>
          ) : subs.length === 0 ? (
            <p className="text-sm text-neutral-500">None yet. Describe a target above and the next ingest starts matching.</p>
          ) : (
            <ul className="border border-neutral-900 rounded-lg overflow-hidden bg-neutral-950/40 divide-y divide-neutral-900">
              {subs.map((s) => (
                <FilterSubRow key={s.id} sub={s} />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

interface AddFormProps {
  platforms: string[];
  assetTypes: string[];
  prefillFilter: FilterSubFilter;
}

function AddFilterSubForm({ platforms, assetTypes, prefillFilter }: AddFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [testing, startTest] = useTransition();

  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [selPlatforms, setSelPlatforms] = useState<Set<string>>(new Set(prefillFilter.platform ?? []));
  const [selAssets, setSelAssets] = useState<Set<string>>(new Set(prefillFilter.assetType ?? []));
  const [minReward, setMinReward] = useState(prefillFilter.minReward ? String(prefillFilter.minReward) : '');
  const [safeHarbor, setSafeHarbor] = useState(Boolean(prefillFilter.safeHarbor));
  const [newOnly, setNewOnly] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function toggle(set: Set<string>, setter: (s: Set<string>) => void, value: string) {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    setter(next);
  }

  function buildFilter(): FilterSubFilter {
    const f: FilterSubFilter = {};
    if (selPlatforms.size) f.platform = [...selPlatforms];
    if (selAssets.size) f.assetType = [...selAssets];
    const mr = Number(minReward);
    if (minReward.trim() && Number.isFinite(mr) && mr > 0) f.minReward = Math.floor(mr);
    if (safeHarbor) f.safeHarbor = true;
    return f;
  }

  const hasConstraint = selPlatforms.size > 0 || selAssets.size > 0 || minReward.trim() !== '' || safeHarbor || newOnly;

  function onTest() {
    setTestMsg(null);
    if (!url.trim()) {
      setTestMsg({ ok: false, text: 'paste a webhook URL first' });
      return;
    }
    startTest(async () => {
      const res = await testWebhookUrl(url);
      if (res.ok) setTestMsg({ ok: true, text: 'sent, check your Discord channel' });
      else setTestMsg({ ok: false, text: res.error });
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!url.trim()) {
      setError('paste a webhook URL first');
      return;
    }
    posthog.capture('discord_filter_sub_submit');
    startTransition(async () => {
      const res = await addFilterSub({
        webhookUrl: url,
        filter: buildFilter(),
        newOnly,
        label: label || null,
      });
      if (res.ok) {
        posthog.capture('discord_filter_sub_saved');
        setSuccess('filter subscription created · next ingest starts delivering');
        setUrl('');
        setLabel('');
        setSelPlatforms(new Set());
        setSelAssets(new Set());
        setMinReward('');
        setSafeHarbor(false);
        setNewOnly(false);
        router.refresh();
      } else {
        posthog.capture('discord_filter_sub_error', { reason: res.error });
        setError(res.error);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="border border-neutral-900 rounded-lg p-5 bg-neutral-950/40 space-y-5">
      <div>
        <label htmlFor="fs-url" className="mono text-[11px] uppercase tracking-widest text-neutral-400 block mb-1">
          Discord webhook URL
        </label>
        <input
          id="fs-url"
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://discord.com/api/webhooks/…"
          className="w-full mono text-xs px-3 py-2 bg-neutral-950 border border-neutral-800 rounded text-neutral-100 focus:border-emerald-400/60 focus:outline-none"
        />
        <div className="mt-2 flex items-center gap-3">
          <button
            type="button"
            onClick={onTest}
            disabled={testing || !url}
            className="mono text-[11px] px-2.5 py-1 border border-neutral-800 rounded text-neutral-400 hover:text-emerald-300 hover:border-emerald-400/40 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {testing ? 'sending…' : 'send test →'}
          </button>
          {testMsg && (
            <span className={`mono text-[11px] ${testMsg.ok ? 'text-emerald-400' : 'text-red-400'}`}>
              {testMsg.ok ? '✓' : '✗'} {testMsg.text}
            </span>
          )}
        </div>
      </div>

      <fieldset>
        <legend className="mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">Platform</legend>
        <div className="flex flex-wrap gap-1.5">
          {platforms.map((p) => {
            const active = selPlatforms.has(p);
            return (
              <button
                key={p}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(selPlatforms, setSelPlatforms, p)}
                className={`focus-ring mono text-[11px] px-2.5 py-1 rounded border transition ${
                  active
                    ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-300'
                    : 'border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200'
                }`}
              >
                {platformLabel(p)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">Asset type</legend>
        <div className="flex flex-wrap gap-1.5">
          {assetTypes.map((a) => {
            const active = selAssets.has(a);
            return (
              <button
                key={a}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(selAssets, setSelAssets, a)}
                className={`focus-ring mono text-[11px] px-2.5 py-1 rounded border transition ${
                  active
                    ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-300'
                    : 'border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200'
                }`}
              >
                {a}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="fs-reward" className="mono text-[11px] uppercase tracking-widest text-neutral-400 block mb-1">
            Min reward <span className="text-neutral-700">(USD, optional)</span>
          </label>
          <input
            id="fs-reward"
            type="number"
            min={0}
            value={minReward}
            onChange={(e) => setMinReward(e.target.value)}
            placeholder="5000"
            className="w-full text-sm px-3 py-2 bg-neutral-950 border border-neutral-800 rounded text-neutral-100 focus:border-emerald-400/60 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="fs-label" className="mono text-[11px] uppercase tracking-widest text-neutral-400 block mb-1">
            Label <span className="text-neutral-700">(optional)</span>
          </label>
          <input
            id="fs-label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="#web3-radar"
            maxLength={60}
            className="w-full text-sm px-3 py-2 bg-neutral-950 border border-neutral-800 rounded text-neutral-100 focus:border-emerald-400/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <ToggleRow
          id="fs-safe-harbor"
          checked={safeHarbor}
          onChange={setSafeHarbor}
          label="Safe harbor only"
          hint="match only programs with confirmed safe-harbor language"
        />
        <ToggleRow
          id="fs-new-only"
          checked={newOnly}
          onChange={setNewOnly}
          label="New programs only"
          hint="fire on first-seen programs, not scope changes to existing ones"
        />
      </div>

      {error && <p className="mono text-xs text-red-400">✗ {error}</p>}
      {success && <p className="mono text-xs text-emerald-400">✓ {success}</p>}

      <button
        type="submit"
        disabled={pending || !url || !hasConstraint}
        title={!hasConstraint ? 'pick at least one filter or turn on new-programs-only' : undefined}
        className="mono text-xs px-4 py-2 cta rounded disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {pending ? 'saving…' : 'create filter alert →'}
      </button>
      {!hasConstraint && (
        <span className="mono text-[11px] text-neutral-500 ml-3">pick at least one filter, or new-programs-only</span>
      )}
    </form>
  );
}

interface ToggleRowProps {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint: string;
}

function ToggleRow({ id, checked, onChange, label, hint }: ToggleRowProps) {
  return (
    <label htmlFor={id} className="flex items-start gap-3 cursor-pointer group">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`focus-ring mt-0.5 relative w-9 h-5 rounded-full border transition shrink-0 ${
          checked ? 'bg-emerald-400/20 border-emerald-400/60' : 'bg-neutral-900 border-neutral-800'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full transition ${
            checked ? 'translate-x-4 bg-emerald-400' : 'bg-neutral-600'
          }`}
        />
      </button>
      <span>
        <span className="text-sm text-neutral-200 group-hover:text-neutral-100">{label}</span>
        <span className="block mono text-[11px] text-neutral-500">{hint}</span>
      </span>
    </label>
  );
}

function FilterSubRow({ sub }: { sub: UserFilterSubRow }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onRemove() {
    startTransition(async () => {
      await removeFilterSub(sub.id);
      router.refresh();
    });
  }

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-neutral-100 truncate">{sub.label || 'filter alert'}</span>
          {sub.newOnly && (
            <span className="mono text-[10px] uppercase tracking-widest text-sky-300 border border-sky-400/30 rounded px-1.5 py-0.5">
              new only
            </span>
          )}
          {sub.brokenAt && (
            <span className="mono text-[10px] uppercase tracking-widest text-amber-300 border border-amber-400/30 rounded px-1.5 py-0.5">
              broken · re-add
            </span>
          )}
        </div>
        <p className="mono text-[11px] text-neutral-400 mt-1">{sub.summary}</p>
        <p className="mono text-[11px] text-neutral-600 mt-0.5">
          {sub.webhookUrlHint}
          {sub.lastDeliveredAt ? ` · last ${new Date(sub.lastDeliveredAt).toLocaleDateString()}` : ' · not fired yet'}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Link
          href={`/programs${sub.viewParams ? `?${sub.viewParams}` : ''}`}
          className="mono text-[11px] px-2 py-1 border border-neutral-800 rounded text-neutral-400 hover:text-emerald-300 hover:border-emerald-400/40 transition"
        >
          view →
        </Link>
        <button
          type="button"
          onClick={onRemove}
          disabled={pending}
          aria-label="Delete filter subscription"
          className="mono text-[11px] px-2 py-1 rounded border border-transparent text-neutral-600 hover:text-amber-300 hover:border-neutral-800 transition disabled:opacity-40"
        >
          {pending ? '…' : '×'}
        </button>
      </div>
    </li>
  );
}
