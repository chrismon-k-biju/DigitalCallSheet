import { Download, ExternalLink, MapPin, Printer } from 'lucide-react';
import {
  buildTimeline,
  formatShootDate,
  formatTime,
  getMapsUrl,
} from '../utils/callSheet';
import { downloadCallSheetPdf } from '../utils/pdfExporter';

export default function CallSheetView({ callSheet }) {
  const { shootDay, scenes, cast } = callSheet;
  const formattedDate = formatShootDate(shootDay.date);
  const mapsUrl = getMapsUrl(shootDay.location, shootDay.locationCoords);
  const timeline = buildTimeline(callSheet);

  return (
    <article className="print-sheet w-full overflow-hidden rounded-2xl border border-[#DFD9CE] bg-white shadow-[0_6px_24px_rgba(23,22,20,0.06)]">
      {/* Shoot Day Header */}
      <header className="bg-[#171614] px-5 pt-5 pb-4 text-[#FAF9F6]">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A8A298]">
              Call Sheet
            </p>
            <h1 className="mt-1 text-lg sm:text-xl font-bold tracking-tight text-white leading-snug">
              {formattedDate || '—'}
            </h1>
          </div>

          <div className="shrink-0 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-right">
            <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-[#F18B7C]">
              General Call
            </p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-white whitespace-nowrap">
              {formatTime(shootDay.generalCallTime)}
            </p>
          </div>
        </div>

        <div className="mt-4 border-t border-white/10 pt-3 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2 min-w-0 text-xs sm:text-sm text-[#EAE6DE]">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F18B7C]" />
            <span className="break-words leading-snug">
              {shootDay.location?.trim() || '—'}
            </span>
          </div>
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="no-print shrink-0 inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/20 transition-colors"
            >
              Maps
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </header>

      {/* Time-Ordered Schedule */}
      <div className="px-4 py-4 sm:px-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7A746A]">
            Schedule · Time Order
          </h2>
          <span className="font-mono text-[10px] text-[#9A948A]">
            {scenes.length} {scenes.length === 1 ? 'scene' : 'scenes'} · {cast.length} cast
          </span>
        </div>

        {timeline.length === 0 ? (
          <div className="h-24 rounded-xl border border-dashed border-[#E2DDD3] bg-[#FAF9F6]" />
        ) : (
          <ol className="divide-y divide-[#F0ECE4]">
            {timeline.map((entry) => {
              const timeLabel = formatTime(entry.time);

              if (entry.type === 'general') {
                return (
                  <li
                    key={entry.id}
                    className="print-avoid-break -mx-2 flex items-start gap-3 rounded-xl bg-[#FDF6F4] border border-[#F5DDD7] px-2.5 py-3 my-0.5"
                  >
                    <span className="w-[74px] shrink-0 pt-0.5 whitespace-nowrap font-mono text-xs sm:text-[13px] font-semibold tabular-nums text-[#C83E2B]">
                      {timeLabel}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded bg-[#C83E2B] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white">
                          Crew Call
                        </span>
                        <span className="text-sm font-semibold text-[#171614]">
                          General Call
                        </span>
                      </div>
                      {entry.subtitle && (
                        <p className="mt-0.5 text-xs text-[#6B5A56] break-words">
                          {entry.subtitle}
                        </p>
                      )}
                    </div>
                  </li>
                );
              }

              if (entry.type === 'cast') {
                return (
                  <li
                    key={entry.id}
                    className="print-avoid-break flex items-start gap-3 py-3"
                  >
                    <span className="w-[74px] shrink-0 pt-0.5 whitespace-nowrap font-mono text-xs sm:text-[13px] font-semibold tabular-nums text-[#2B5278]">
                      {timeLabel}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded bg-[#EAF1F8] border border-[#D4E2F0] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2B5278]">
                          Cast
                        </span>
                        {entry.character && (
                          <span className="text-sm font-semibold text-[#171614] break-words">
                            {entry.character}
                          </span>
                        )}
                      </div>
                      {entry.name && (
                        <p className="mt-0.5 text-xs text-[#615C54] break-words">
                          {entry.name}
                        </p>
                      )}
                    </div>
                  </li>
                );
              }

              return (
                <li
                  key={entry.id}
                  className="print-avoid-break flex items-start gap-3 py-3"
                >
                  <span className="w-[74px] shrink-0 pt-0.5 whitespace-nowrap font-mono text-xs sm:text-[13px] font-semibold tabular-nums text-[#171614]">
                    {timeLabel}
                  </span>
                  <div className="min-w-0 flex-1">
                    {entry.sceneNumber && (
                      <span className="inline-block rounded bg-[#171614] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white">
                        SC {entry.sceneNumber}
                      </span>
                    )}
                    {entry.description && (
                      <p className="mt-1 text-sm text-[#24221F] leading-snug break-words">
                        {entry.description}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* Footer Actions */}
      <footer className="no-print flex items-center justify-between gap-2 border-t border-[#ECE8DF] bg-[#FAF9F6] px-4 py-2.5 sm:px-5">
        <span className="text-[11px] text-[#7D776E]">Saved in browser</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => downloadCallSheetPdf(callSheet)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#171614] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2F2D29] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD7CC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3C3934] hover:border-[#171614] hover:text-[#171614] transition-colors cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </footer>
    </article>
  );
}
