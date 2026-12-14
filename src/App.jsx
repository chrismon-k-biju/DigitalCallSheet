import { useEffect, useState } from 'react';
import {
  Check,
  Clapperboard,
  Download,
  Link2,
  Loader2,
  PencilLine,
  Smartphone,
} from 'lucide-react';
import CallSheetEditor from './components/CallSheetEditor';
import CallSheetView from './components/CallSheetView';
import {
  createEmptyCallSheet,
  decodeCallSheetFromHash,
  encodeCallSheetToHash,
  loadStoredCallSheet,
  saveStoredCallSheet,
} from './utils/callSheet';
import { downloadCallSheetPdf } from './utils/pdfExporter';

function getInitialState() {
  if (typeof window !== 'undefined') {
    const fromHash = decodeCallSheetFromHash(window.location.hash);
    if (fromHash) return { data: fromHash, openedFromShare: true };
    const stored = loadStoredCallSheet();
    if (stored) return { data: stored, openedFromShare: false };
  }
  return { data: createEmptyCallSheet(), openedFromShare: false };
}

export default function App() {
  const [initial] = useState(() => getInitialState());
  const [callSheet, setCallSheet] = useState(initial.data);
  const [isSharedMode, setIsSharedMode] = useState(initial.openedFromShare);
  const [mobileTab, setMobileTab] = useState(
    initial.openedFromShare ? 'sheet' : 'edit'
  );
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await downloadCallSheetPdf(callSheet);
    } catch (err) {
      console.error('Failed to download call sheet PDF:', err);
      window.alert('Could not generate the PDF. Please try again.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  useEffect(() => {
    if (!isSharedMode) {
      saveStoredCallSheet(callSheet);
    }
  }, [callSheet, isSharedMode]);

  useEffect(() => {
    const onHashChange = () => {
      const decoded = decodeCallSheetFromHash(window.location.hash);
      if (decoded) {
        setCallSheet(decoded);
        setIsSharedMode(true);
        setMobileTab('sheet');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const update = (updater) => {
    setIsSharedMode(false);
    setCallSheet(updater);
  };

  const handleCopyShareLink = async () => {
    const hash = encodeCallSheetToHash(callSheet);
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const el = document.createElement('textarea');
      el.value = url;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <nav className="no-print sticky top-0 z-20 border-b border-[#8EB69B]/40 bg-[#F1F7F3]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-6 sm:py-3">
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#051F20] text-[#DAF1DE] shadow-xs">
              <Clapperboard className="h-4 w-4" />
            </div>
            <span className="font-[var(--font-display)] text-[15px] font-bold tracking-[-0.02em] text-[#051F20]">
              CallSheet
            </span>
          </div>

          {/* Tablet inline Edit | Call Sheet switcher (640px - 1023px) */}
          {!isSharedMode && (
            <div className="hidden sm:flex lg:hidden items-center rounded-xl bg-[#DAF1DE]/80 p-0.5 border border-[#8EB69B]/35">
              <button
                type="button"
                onClick={() => setMobileTab('edit')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  mobileTab === 'edit'
                    ? 'bg-[#051F20] text-[#DAF1DE] shadow-xs'
                    : 'text-[#163832]'
                }`}
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('sheet')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  mobileTab === 'sheet'
                    ? 'bg-[#051F20] text-[#DAF1DE] shadow-xs'
                    : 'text-[#163832]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Call Sheet
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handleDownloadPdf}
              aria-label="Download PDF"
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 sm:px-3.5 py-1.5 text-xs font-medium disabled:opacity-60 transition-colors cursor-pointer ${
                isSharedMode
                  ? 'bg-[#0B2B26] text-[#DAF1DE] hover:bg-[#163832]'
                  : 'border border-[#8EB69B]/70 bg-white text-[#0B2B26] hover:border-[#235347] hover:bg-[#DAF1DE]/35'
              }`}
            >
              {downloadingPdf ? (
                <Loader2
                  className={`h-3.5 w-3.5 animate-spin ${
                    isSharedMode ? 'text-[#DAF1DE]' : 'text-[#235347]'
                  }`}
                />
              ) : (
                <Download
                  className={`h-3.5 w-3.5 ${
                    isSharedMode ? 'text-[#DAF1DE]' : 'text-[#235347]'
                  }`}
                />
              )}
              <span className={isSharedMode ? 'inline' : 'hidden sm:inline'}>
                {downloadingPdf ? 'Preparing…' : 'Download PDF'}
              </span>
            </button>

            {!isSharedMode && (
              <button
                type="button"
                onClick={handleCopyShareLink}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 sm:px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  copied
                    ? 'bg-[#235347] text-[#DAF1DE]'
                    : 'bg-[#0B2B26] text-[#DAF1DE] hover:bg-[#163832]'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    <span>Copy link</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Dedicated full-width Edit | Call Sheet switcher on compact phones (< 640px) */}
        {!isSharedMode && (
          <div className="sm:hidden border-t border-[#8EB69B]/25 px-3.5 py-2">
            <div className="grid grid-cols-2 rounded-xl bg-[#DAF1DE]/80 p-0.5 border border-[#8EB69B]/35">
              <button
                type="button"
                onClick={() => setMobileTab('edit')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium cursor-pointer transition-colors ${
                  mobileTab === 'edit'
                    ? 'bg-[#051F20] text-[#DAF1DE] shadow-xs'
                    : 'text-[#163832]'
                }`}
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('sheet')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium cursor-pointer transition-colors ${
                  mobileTab === 'sheet'
                    ? 'bg-[#051F20] text-[#DAF1DE] shadow-xs'
                    : 'text-[#163832]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Call Sheet
              </button>
            </div>
          </div>
        )}
      </nav>

      <main className="print-main mx-auto w-full max-w-6xl flex-1 px-3.5 py-4 sm:px-6 sm:py-7">
        {isSharedMode ? (
          <div className="print-sheet-container mx-auto max-w-lg">
            <CallSheetView callSheet={callSheet} />
          </div>
        ) : (
          <div className="print-layout grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div
              className={`no-print lg:col-span-7 ${
                mobileTab === 'edit' ? 'block' : 'hidden lg:block'
              }`}
            >
              <CallSheetEditor
                callSheet={callSheet}
                onChangeShootDay={(patch) =>
                  update((prev) => ({
                    ...prev,
                    shootDay: { ...prev.shootDay, ...patch },
                  }))
                }
                onAddScene={(scene) =>
                  update((prev) => ({ ...prev, scenes: [...prev.scenes, scene] }))
                }
                onImportPdfData={(
                  {
                    shootDay: incomingShootDay = null,
                    scenes: incomingScenes = [],
                    cast: incomingCast = [],
                    notes: incomingNotes = '',
                  },
                  replaceExisting = false
                ) =>
                  update((prev) => ({
                    ...prev,
                    shootDay: incomingShootDay
                      ? replaceExisting
                        ? {
                            date: incomingShootDay.date || '',
                            location: incomingShootDay.location || '',
                            locationCoords:
                              incomingShootDay.location === prev.shootDay.location
                                ? prev.shootDay.locationCoords
                                : null,
                            generalCallTime:
                              incomingShootDay.generalCallTime || '',
                          }
                        : {
                            date: incomingShootDay.date || prev.shootDay.date,
                            location:
                              incomingShootDay.location || prev.shootDay.location,
                            locationCoords:
                              incomingShootDay.location &&
                              incomingShootDay.location !== prev.shootDay.location
                                ? null
                                : prev.shootDay.locationCoords,
                            generalCallTime:
                              incomingShootDay.generalCallTime ||
                              prev.shootDay.generalCallTime,
                          }
                      : prev.shootDay,
                    scenes: replaceExisting
                      ? incomingScenes.length > 0
                        ? incomingScenes
                        : prev.scenes
                      : [...prev.scenes, ...incomingScenes],
                    cast: replaceExisting
                      ? incomingCast.length > 0
                        ? incomingCast
                        : prev.cast
                      : [...prev.cast, ...incomingCast],
                    notes: incomingNotes
                      ? replaceExisting || !prev.notes.trim()
                        ? incomingNotes
                        : `${prev.notes.trim()}\n${incomingNotes}`
                      : prev.notes,
                  }))
                }
                onUpdateScene={(updated) =>
                  update((prev) => ({
                    ...prev,
                    scenes: prev.scenes.map((sc) =>
                      sc.id === updated.id ? updated : sc
                    ),
                  }))
                }
                onDeleteScene={(id) =>
                  update((prev) => ({
                    ...prev,
                    scenes: prev.scenes.filter((sc) => sc.id !== id),
                  }))
                }
                onAddCast={(member) =>
                  update((prev) => ({ ...prev, cast: [...prev.cast, member] }))
                }
                onUpdateCast={(updated) =>
                  update((prev) => ({
                    ...prev,
                    cast: prev.cast.map((cm) =>
                      cm.id === updated.id ? updated : cm
                    ),
                  }))
                }
                onDeleteCast={(id) =>
                  update((prev) => ({
                    ...prev,
                    cast: prev.cast.filter((cm) => cm.id !== id),
                  }))
                }
                onChangeNotes={(notes) =>
                  update((prev) => ({ ...prev, notes }))
                }
                onClearAll={() => update(() => createEmptyCallSheet())}
              />
            </div>

            <div
              className={`print-sheet-container print:block print:static lg:col-span-5 lg:sticky lg:top-[76px] ${
                mobileTab === 'sheet' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="mx-auto max-w-lg lg:max-w-none print:max-w-none">
                <CallSheetView callSheet={callSheet} />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
