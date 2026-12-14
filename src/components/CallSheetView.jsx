import { useState } from 'react';
import { Download, ExternalLink, Loader2, MapPin, Printer } from 'lucide-react';
import {
  buildTimeline,
  formatShootDate,
  formatTime,
  getMapsUrl,
} from '../utils/callSheet';
import { downloadCallSheetPdf } from '../utils/pdfExporter';

export default function CallSheetView({ callSheet }) {
  const [downloading, setDownloading] = useState(false);
  const { shootDay, scenes, cast, notes } = callSheet;
  const formattedDate = formatShootDate(shootDay.date);
  const mapsUrl = getMapsUrl(shootDay.location, shootDay.locationCoords);
  const timeline = buildTimeline(callSheet);
  const trimmedNotes = String(notes || '').trim();

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadCallSheetPdf(callSheet);
    } catch (err) {
      console.error('Failed to download call sheet PDF:', err);
      window.alert('Could not generate the PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article className="print-sheet w-full overflow-hidden rounded-2xl border border-[#8EB69B]/55 bg-white shadow-[0_10px_30px_rgba(5,31,32,0.08)]">
      {/* Shoot Day Header */}
      <header className="bg-gradient-to-br from-[#051F20] via-[#0B2B26] to-[#163832] px-4 pt-4 pb-4 sm:px-5 sm:pt-5 text-[#DAF1DE]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8EB69B]">
              Call Sheet
            </p>
            <h1 className="mt-1.5 text-lg sm:text-[21px] font-bold tracking-[-0.025em] text-white leading-snug break-words">
              {formattedDate || '—'}
            </h1>
          </div>

          <div className="shrink-0 rounded-xl border border-[#8EB69B]/30 bg-[#163832]/85 px-3 py-2 sm:px-3.5 text-right">
            <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-[#8EB69B]">
              General Call
            </p>
            <p className="mt-0.5 font-mono text-base sm:text-lg font-semibold tabular-nums text-[#DAF1DE] whitespace-nowrap">
              {formatTime(shootDay.generalCallTime)}
            </p>
          </div>
        </div>

        <div className="mt-4 border-t border-[#8EB69B]/20 pt-3 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2 min-w-0 text-xs sm:text-sm text-[#DAF1DE]/95">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#8EB69B]" />
            <span className="break-words leading-snug">
              {shootDay.location?.trim() || '—'}
            </span>
          </div>
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="no-print shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#8EB69B]/30 bg-[#235347]/70 px-2.5 py-1 text-[11px] font-medium text-[#DAF1DE] hover:bg-[#235347] transition-colors"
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
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#235347]">
            Schedule · Time Order
          </h2>
          <span className="font-mono text-[10px] font-medium text-[#235347]/80">
            {scenes.length} {scenes.length === 1 ? 'scene' : 'scenes'} · {cast.length} cast
          </span>
        </div>

        {timeline.length === 0 ? (
          <div className="h-24 rounded-xl border border-dashed border-[#8EB69B]/60 bg-[#F6FAF7]" />
        ) : (
          <ol className="divide-y divide-[#DAF1DE]">
            {timeline.map((entry) => {
              const timeLabel = formatTime(entry.time);

              if (entry.type === 'general') {
                return (
                  <li
                    key={entry.id}
                    className="print-avoid-break -mx-2 flex items-start gap-3 rounded-xl bg-[#DAF1DE]/55 border border-[#8EB69B]/55 px-2.5 py-3 my-0.5"
                  >
                    <span className="w-[68px] sm:w-[78px] shrink-0 pt-0.5 whitespace-nowrap font-mono text-xs sm:text-[13px] font-semibold tabular-nums text-[#051F20]">
                      {timeLabel}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded bg-[#0B2B26] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#DAF1DE]">
                          Crew Call
                        </span>
                        <span className="text-sm font-semibold text-[#051F20]">
                          General Call
                        </span>
                      </div>
                      {entry.subtitle && (
                        <p className="mt-0.5 text-xs text-[#163832] break-words">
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
                    <span className="w-[68px] sm:w-[78px] shrink-0 pt-0.5 whitespace-nowrap font-mono text-xs sm:text-[13px] font-semibold tabular-nums text-[#235347]">
                      {timeLabel}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded bg-[#DAF1DE] border border-[#8EB69B]/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163832]">
                          Cast
                        </span>
                        {entry.character && (
                          <span className="text-sm font-semibold text-[#051F20] break-words">
                            {entry.character}
                          </span>
                        )}
                      </div>
                      {entry.name && (
                        <p className="mt-0.5 text-xs text-[#235347] break-words">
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
                  <span className="w-[68px] sm:w-[78px] shrink-0 pt-0.5 whitespace-nowrap font-mono text-xs sm:text-[13px] font-semibold tabular-nums text-[#051F20]">
                    {timeLabel}
                  </span>
                  <div className="min-w-0 flex-1">
                    {entry.sceneNumber && (
                      <span className="inline-block rounded bg-[#051F20] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#DAF1DE]">
                        SC {entry.sceneNumber}
                      </span>
                    )}
                    {entry.description && (
                      <p className="mt-1 text-sm text-[#0B2B26] leading-snug break-words">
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

      {/* Additional Notes */}
      {trimmedNotes && (
        <div className="print-avoid-break border-t border-[#8EB69B]/35 bg-[#F6FAF7] px-4 py-3.5 sm:px-5">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#235347] mb-1.5">
            Additional Notes
          </h2>
          <p className="text-xs sm:text-sm text-[#0B2B26] leading-relaxed whitespace-pre-line break-words">
            {trimmedNotes}
          </p>
        </div>
      )}

      {/* Footer Actions */}
      <footer className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-[#8EB69B]/35 bg-[#F6FAF7] px-4 py-2.5 sm:px-5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#235347]/75">
          Saved in browser
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B2B26] px-3 py-1.5 text-xs font-medium text-[#DAF1DE] hover:bg-[#163832] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {downloading ? 'Preparing…' : 'Download PDF'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#8EB69B]/70 bg-white px-2.5 py-1.5 text-xs font-medium text-[#163832] hover:border-[#235347] hover:bg-[#DAF1DE]/35 transition-colors cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </footer>
    </article>
  );
}
