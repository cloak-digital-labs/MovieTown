import { memo } from 'react';
import { Server } from 'lucide-react';

function ServerSelector({ providers = [], selectedId, onSelect, disabled = false }) {
  if (!providers.length) return null;
  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
        <Server className="h-3.5 w-3.5" aria-hidden="true" />
        Servers
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Select playback server">
        {providers.map((provider) => {
          const active = provider.id === selectedId;
          return (
            <button
              key={provider.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              title={provider.description}
              onClick={() => onSelect?.(provider.id)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 sm:min-h-0 sm:px-3 ${
                active
                  ? 'border-brand bg-brand/15 text-white'
                  : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {provider.name}
              {provider.capabilities?.requiresVideoKey ? (
                <span className="rounded bg-white/10 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-zinc-400">Trailer</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-zinc-500">
        Server switching is manual. If a server does not load, select another one or retry.
      </p>
    </div>
  );
}

export default memo(ServerSelector);
