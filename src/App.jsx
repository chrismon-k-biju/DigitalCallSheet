import { useEffect, useState } from 'react';
import {
  Check,
  Clapperboard,
  Download,
  Link2,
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

  const enterEditMode = () => {
    setIsSharedMode(false);
    setMobileTab('edit');
    if (window.location.hash.startsWith('#sheet=')) {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
    }
  };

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
    <div className="min-h-screen flex flex-col">
      <nav className="no-print sticky top-0 z-20 border-b border-[#E2DDD3] bg-[#F5F3EE]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#171614] text-white">
              <Clapperboard className="h-3.5 w-3.5" />
            </div>
            <span className="text-sm font-bold tracking-tight text-[#171614]">
              CallSheet
            </span>
          </div>

          {!isSharedMode && (
            <div className="flex lg:hidden items-center rounded-xl bg-[#E9E5DC] p-0.5">
              <button
                type="button"
                onClick={() => setMobileTab('edit')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  mobileTab === 'edit'
                    ? 'bg-white text-[#171614] shadow-xs'
                    : 'text-[#625D55]'
                }`}
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('sheet')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  mobileTab === 'sheet'
                    ? 'bg-white text-[#171614] shadow-xs'
                    : 'text-[#625D55]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Call Sheet
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            {isSharedMode && (
              <button
                type="button"
                onClick={enterEditMode}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CC] bg-white px-3 py-1.5 text-xs font-medium text-[#171614] hover:border-[#171614] cursor-pointer"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit
              </button>
            )}

            <button
              type="button"
              onClick={() => downloadCallSheetPdf(callSheet)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CC] bg-white px-3 py-1.5 text-xs font-medium text-[#171614] hover:border-[#171614] transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download PDF</span>
            </button>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                copied
                  ? 'bg-[#1D6F42] text-white'
                  : 'bg-[#171614] text-white hover:bg-[#2F2D29]'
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
          </div>
        </div>
      </nav>

      <main className="print-main mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-6 sm:py-7">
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
                  },
                  replaceExisting = false
                ) =>
                  update((prev) => ({
                    ...prev,
                    shootDay: incomingShootDay
                      ? {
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
                onClearAll={() => update(() => createEmptyCallSheet())}
              />
            </div>

            <div
              className={`print-sheet-container print:block print:static lg:col-span-5 lg:sticky lg:top-[72px] ${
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
