import { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Check,
  Clapperboard,
  Clock,
  FileText,
  FileUp,
  Loader2,
  Map as MapIcon,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  createId,
  formatTime,
  parseGoogleMapsUrl,
  sortCastByTime,
  sortScenesByTime,
} from '../utils/callSheet';
import { extractCallSheetFromPdfFile } from '../utils/pdfCallSheetParser';
import LocationPickerModal from './LocationPickerModal';

export default function CallSheetEditor({
  callSheet,
  onChangeShootDay,
  onAddScene,
  onImportPdfData,
  onUpdateScene,
  onDeleteScene,
  onAddCast,
  onUpdateCast,
  onDeleteCast,
  onClearAll,
}) {
  const [sceneDraft, setSceneDraft] = useState({
    sceneNumber: '',
    description: '',
    time: '',
  });

  const [castDraft, setCastDraft] = useState({
    name: '',
    character: '',
    callTime: '',
  });

  const [editingScene, setEditingScene] = useState(null);
  const [editingCast, setEditingCast] = useState(null);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);

  // Single unified PDF upload state (extracts both scenes and cast)
  const pdfInputRef = useRef(null);
  const [pdfParsing, setPdfParsing] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [pdfExtractedText, setPdfExtractedText] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const [pdfReview, setPdfReview] = useState(null);

  const sortedScenes = sortScenesByTime(callSheet.scenes);
  const sortedCast = sortCastByTime(callSheet.cast);

  const hasAnyData = Boolean(
    callSheet.shootDay.date ||
      callSheet.shootDay.location.trim() ||
      callSheet.shootDay.generalCallTime ||
      callSheet.scenes.length > 0 ||
      callSheet.cast.length > 0
  );

  const handlePdfUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPdfError('');
    setPdfReview(null);
    setPdfExtractedText('');
    setShowRawText(false);
    setPdfParsing(true);

    try {
      const result = await extractCallSheetFromPdfFile(file);
      setPdfExtractedText(result.extractedText || '');
      const hasShootDay = Boolean(
        result.shootDay?.date ||
          result.shootDay?.location ||
          result.shootDay?.generalCallTime
      );
      if (!result.hasText) {
        setPdfError(
          `"${file.name}" has no selectable text (it looks like a scanned image PDF).`
        );
      } else if (!hasShootDay && result.scenes.length === 0 && result.cast.length === 0) {
        setPdfError(`No shoot day, scenes, or cast detected in "${file.name}".`);
      } else {
        setPdfReview({
          fileName: file.name,
          shootDay: hasShootDay
            ? {
                date: result.shootDay.date || '',
                location: result.shootDay.location || '',
                generalCallTime: result.shootDay.generalCallTime || '',
                selected: true,
              }
            : null,
          scenes: result.scenes.map((sc) => ({ ...sc, selected: true })),
          cast: result.cast.map((cm) => ({ ...cm, selected: true })),
        });
      }
    } catch {
      setPdfError(`Could not read "${file.name}".`);
    } finally {
      setPdfParsing(false);
    }
  };

  const updatePdfShootDay = (patch) => {
    setPdfReview((prev) =>
      prev && prev.shootDay
        ? {
            ...prev,
            shootDay: { ...prev.shootDay, ...patch },
          }
        : prev
    );
  };

  const updatePdfScene = (id, patch) => {
    setPdfReview((prev) =>
      prev
        ? {
            ...prev,
            scenes: prev.scenes.map((item) =>
              item.id === id ? { ...item, ...patch } : item
            ),
          }
        : prev
    );
  };

  const updatePdfCast = (id, patch) => {
    setPdfReview((prev) =>
      prev
        ? {
            ...prev,
            cast: prev.cast.map((item) =>
              item.id === id ? { ...item, ...patch } : item
            ),
          }
        : prev
    );
  };

  const swapPdfCastFields = () => {
    setPdfReview((prev) =>
      prev
        ? {
            ...prev,
            cast: prev.cast.map((item) => ({
              ...item,
              name: item.character,
              character: item.name,
            })),
          }
        : prev
    );
  };

  const selectedShootDay = Boolean(pdfReview?.shootDay?.selected);
  const selectedScenesCount = pdfReview
    ? pdfReview.scenes.filter((s) => s.selected).length
    : 0;
  const selectedCastCount = pdfReview
    ? pdfReview.cast.filter((c) => c.selected).length
    : 0;
  const totalSelectedCount =
    (selectedShootDay ? 1 : 0) + selectedScenesCount + selectedCastCount;

  const confirmPdfImport = (replaceExisting = false) => {
    if (!pdfReview || totalSelectedCount === 0) return;

    const shootDay = pdfReview.shootDay?.selected
      ? {
          date: pdfReview.shootDay.date || '',
          location: pdfReview.shootDay.location.trim(),
          generalCallTime: pdfReview.shootDay.generalCallTime || '',
        }
      : null;

    const scenes = pdfReview.scenes
      .filter((item) => item.selected)
      .map(({ id, sceneNumber, description, time }) => ({
        id: id || createId('sc'),
        sceneNumber: sceneNumber.trim(),
        description: description.trim(),
        time: time || '',
      }));

    const cast = pdfReview.cast
      .filter((item) => item.selected)
      .map(({ id, name, character, callTime }) => ({
        id: id || createId('cast'),
        name: name.trim(),
        character: character.trim(),
        callTime: callTime || '',
      }));

    onImportPdfData({ shootDay, scenes, cast }, replaceExisting);
    setPdfReview(null);
    setShowRawText(false);
  };

  const handleAddScene = (e) => {
    e.preventDefault();
    const num = sceneDraft.sceneNumber.trim();
    const desc = sceneDraft.description.trim();
    if (!num && !desc) return;
    onAddScene({
      id: createId('sc'),
      sceneNumber: num,
      description: desc,
      time: sceneDraft.time || '',
    });
    setSceneDraft({ sceneNumber: '', description: '', time: '' });
  };

  const handleAddCast = (e) => {
    e.preventDefault();
    const name = castDraft.name.trim();
    const character = castDraft.character.trim();
    if (!name && !character) return;
    onAddCast({
      id: createId('cast'),
      name,
      character,
      callTime: castDraft.callTime || '',
    });
    setCastDraft({ name: '', character: '', callTime: '' });
  };

  const saveSceneEdit = (e) => {
    e.preventDefault();
    if (!editingScene) return;
    onUpdateScene({
      ...editingScene,
      sceneNumber: editingScene.sceneNumber.trim(),
      description: editingScene.description.trim(),
    });
    setEditingScene(null);
  };

  const saveCastEdit = (e) => {
    e.preventDefault();
    if (!editingCast) return;
    onUpdateCast({
      ...editingCast,
      name: editingCast.name.trim(),
      character: editingCast.character.trim(),
    });
    setEditingCast(null);
  };

  const canReplaceExisting =
    (selectedScenesCount > 0 && callSheet.scenes.length > 0) ||
    (selectedCastCount > 0 && callSheet.cast.length > 0);

  return (
    <div className="space-y-4">
      {/* Unified PDF Upload (Detects both Scenes & Cast) */}
      <section className="rounded-2xl border border-[#E2DDD3] bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#171614]">
              Import from PDF
            </h2>
            <p className="text-xs text-[#6B665E]">
              Detects shoot day, scenes, and cast automatically
            </p>
          </div>

          <div className="shrink-0">
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handlePdfUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={pdfParsing}
              onClick={() => pdfInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#171614] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#2F2D29] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {pdfParsing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Reading PDF…</span>
                </>
              ) : (
                <>
                  <FileUp className="h-3.5 w-3.5" />
                  <span>Upload PDF</span>
                </>
              )}
            </button>
          </div>
        </div>

        {pdfError && (
          <div className="mt-3 rounded-xl border border-[#F1CCC5] bg-[#FDF5F3] px-3 py-2.5 text-xs text-[#9C2E20]">
            <div className="flex items-start justify-between gap-2">
              <p className="leading-relaxed">{pdfError}</p>
              <button
                type="button"
                onClick={() => {
                  setPdfError('');
                  setPdfExtractedText('');
                  setShowRawText(false);
                }}
                aria-label="Dismiss error"
                className="shrink-0 rounded p-0.5 text-[#9C2E20] hover:bg-[#F7E0DC] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {pdfExtractedText && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowRawText((p) => !p)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium underline cursor-pointer"
                >
                  <FileText className="h-3 w-3" />
                  {showRawText ? 'Hide extracted text' : 'View extracted text'}
                </button>
                {showRawText && (
                  <pre className="mt-2 max-h-40 overflow-auto rounded-lg border border-[#F1CCC5] bg-white p-2 font-mono text-[10px] text-[#3C3934] whitespace-pre-wrap">
                    {pdfExtractedText}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}

        {pdfReview && (
          <div className="mt-3.5 rounded-xl border border-[#D4CEC3] bg-[#FAF8F4] p-3 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold text-[#171614] min-w-0">
                Detected{' '}
                {[
                  pdfReview.shootDay ? 'shoot day' : null,
                  `${pdfReview.scenes.length} ${pdfReview.scenes.length === 1 ? 'scene' : 'scenes'}`,
                  `${pdfReview.cast.length} cast`,
                ]
                  .filter(Boolean)
                  .join(', ')}{' '}
                from{' '}
                <span className="font-mono font-medium">{pdfReview.fileName}</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setPdfReview(null);
                  setShowRawText(false);
                }}
                aria-label="Cancel PDF import"
                className="shrink-0 rounded-lg p-1 text-[#736D64] hover:bg-[#ECE8DF] hover:text-[#171614] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {pdfReview.shootDay && (
              <div>
                <label className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#171614] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pdfReview.shootDay.selected}
                    onChange={(e) =>
                      updatePdfShootDay({ selected: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#171614] cursor-pointer"
                  />
                  Shoot Day
                </label>
                <div
                  className={`grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-lg border p-2 transition-colors ${
                    pdfReview.shootDay.selected
                      ? 'border-[#DFD9CE] bg-white'
                      : 'border-transparent bg-[#F2EFE8] opacity-55'
                  }`}
                >
                  <div className="sm:col-span-4">
                    <label className="block text-[10px] font-medium uppercase tracking-wider text-[#7A746A] mb-0.5">
                      Date
                    </label>
                    <input
                      type="date"
                      value={pdfReview.shootDay.date}
                      onChange={(e) => updatePdfShootDay({ date: e.target.value })}
                      className="w-full rounded-md border border-[#E2DDD3] bg-[#FCFBF9] px-2 py-1 text-xs font-mono text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[10px] font-medium uppercase tracking-wider text-[#C83E2B] mb-0.5">
                      General Call
                    </label>
                    <input
                      type="time"
                      value={pdfReview.shootDay.generalCallTime}
                      onChange={(e) =>
                        updatePdfShootDay({ generalCallTime: e.target.value })
                      }
                      className="w-full rounded-md border border-[#E2DDD3] bg-[#FCFBF9] px-2 py-1 text-xs font-mono text-[#171614] focus:border-[#C83E2B] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="block text-[10px] font-medium uppercase tracking-wider text-[#7A746A] mb-0.5">
                      Location
                    </label>
                    <input
                      type="text"
                      value={pdfReview.shootDay.location}
                      onChange={(e) =>
                        updatePdfShootDay({ location: e.target.value })
                      }
                      className="w-full rounded-md border border-[#E2DDD3] bg-[#FCFBF9] px-2 py-1 text-xs text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {pdfReview.scenes.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-[#171614]">
                  Scenes ({selectedScenesCount}/{pdfReview.scenes.length})
                </p>
                <div className="hidden sm:grid sm:grid-cols-[20px_56px_112px_1fr] gap-1.5 px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#7A746A]">
                  <span />
                  <span>Sc #</span>
                  <span>Time</span>
                  <span>Description</span>
                </div>
                <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-0.5">
                  {pdfReview.scenes.map((item) => (
                    <li
                      key={item.id}
                      className={`flex flex-wrap sm:flex-nowrap items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${
                        item.selected
                          ? 'border-[#DFD9CE] bg-white'
                          : 'border-transparent bg-[#F2EFE8] opacity-55'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) =>
                          updatePdfScene(item.id, { selected: e.target.checked })
                        }
                        aria-label={`Select scene ${item.sceneNumber}`}
                        className="h-3.5 w-3.5 shrink-0 accent-[#171614] cursor-pointer"
                      />
                      <input
                        type="text"
                        value={item.sceneNumber}
                        onChange={(e) =>
                          updatePdfScene(item.id, { sceneNumber: e.target.value })
                        }
                        aria-label="Scene number"
                        className="w-14 shrink-0 rounded-md border border-[#E2DDD3] bg-[#FCFBF9] px-1.5 py-1 text-xs font-mono text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="time"
                        value={item.time}
                        onChange={(e) =>
                          updatePdfScene(item.id, { time: e.target.value })
                        }
                        aria-label="Scene time"
                        className="w-[112px] shrink-0 rounded-md border border-[#E2DDD3] bg-[#FCFBF9] px-1.5 py-1 text-xs font-mono text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          updatePdfScene(item.id, { description: e.target.value })
                        }
                        aria-label="Scene description"
                        className="w-full sm:w-auto sm:flex-1 min-w-0 rounded-md border border-[#E2DDD3] bg-[#FCFBF9] px-2 py-1 text-xs text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {pdfReview.cast.length > 0 && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-[#2B5278]">
                    Cast ({selectedCastCount}/{pdfReview.cast.length})
                  </p>
                  <button
                    type="button"
                    onClick={swapPdfCastFields}
                    className="inline-flex items-center gap-1 rounded-md border border-[#C6D5E4] bg-white px-2 py-0.5 text-[11px] font-medium text-[#2B5278] hover:border-[#2B5278] cursor-pointer"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    Swap Name / Character
                  </button>
                </div>
                <div className="hidden sm:grid sm:grid-cols-[20px_1fr_1fr_112px] gap-1.5 px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#5A6B7D]">
                  <span />
                  <span>Name</span>
                  <span>Character</span>
                  <span>Call Time</span>
                </div>
                <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-0.5">
                  {pdfReview.cast.map((item) => (
                    <li
                      key={item.id}
                      className={`flex flex-wrap sm:flex-nowrap items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${
                        item.selected
                          ? 'border-[#D3DFEB] bg-white'
                          : 'border-transparent bg-[#EAEFF5] opacity-55'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) =>
                          updatePdfCast(item.id, { selected: e.target.checked })
                        }
                        aria-label={`Select ${item.name || item.character}`}
                        className="h-3.5 w-3.5 shrink-0 accent-[#2B5278] cursor-pointer"
                      />
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          updatePdfCast(item.id, { name: e.target.value })
                        }
                        aria-label="Actor name"
                        className="w-full sm:w-auto sm:flex-1 min-w-0 rounded-md border border-[#D3DFEB] bg-[#FCFBF9] px-2 py-1 text-xs text-[#171614] focus:border-[#2B5278] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={item.character}
                        onChange={(e) =>
                          updatePdfCast(item.id, { character: e.target.value })
                        }
                        aria-label="Character"
                        className="w-full sm:w-auto sm:flex-1 min-w-0 rounded-md border border-[#D3DFEB] bg-[#FCFBF9] px-2 py-1 text-xs text-[#171614] focus:border-[#2B5278] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="time"
                        value={item.callTime}
                        onChange={(e) =>
                          updatePdfCast(item.id, { callTime: e.target.value })
                        }
                        aria-label="Call time"
                        className="w-[112px] shrink-0 rounded-md border border-[#D3DFEB] bg-[#FCFBF9] px-1.5 py-1 text-xs font-mono text-[#171614] focus:border-[#2B5278] focus:bg-white focus:outline-none"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={totalSelectedCount === 0}
                  onClick={() => confirmPdfImport(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#171614] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2F2D29] disabled:opacity-35 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Import selected
                </button>
                {canReplaceExisting && (
                  <button
                    type="button"
                    disabled={totalSelectedCount === 0}
                    onClick={() => confirmPdfImport(true)}
                    className="rounded-lg border border-[#D4CEC3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4A463F] hover:border-[#171614] hover:text-[#171614] disabled:opacity-35 cursor-pointer"
                  >
                    Replace existing
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                {pdfExtractedText && (
                  <button
                    type="button"
                    onClick={() => setShowRawText((p) => !p)}
                    className="inline-flex items-center gap-1 text-xs text-[#736D64] hover:text-[#171614] cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {showRawText ? 'Hide text' : 'Extracted text'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPdfReview(null);
                    setShowRawText(false);
                  }}
                  className="text-xs text-[#736D64] hover:text-[#171614] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>

            {showRawText && pdfExtractedText && (
              <pre className="max-h-40 overflow-auto rounded-lg border border-[#DFD9CE] bg-white p-2.5 font-mono text-[10px] text-[#3C3934] whitespace-pre-wrap">
                {pdfExtractedText}
              </pre>
            )}
          </div>
        )}
      </section>

      {/* Shoot Day */}
      <section className="rounded-2xl border border-[#E2DDD3] bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <h2 className="text-sm font-semibold text-[#171614]">Shoot Day</h2>
          {hasAnyData && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-medium text-[#736D64] hover:text-[#C83E2B] transition-colors cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="shoot-date"
                className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#6B665E] mb-1"
              >
                <Calendar className="h-3 w-3" />
                Date
              </label>
              <input
                id="shoot-date"
                type="date"
                value={callSheet.shootDay.date}
                onChange={(e) => onChangeShootDay({ date: e.target.value })}
                className="w-full rounded-xl border border-[#DDD7CC] bg-[#FCFBF9] px-3 py-2 text-sm font-mono text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="general-call"
                className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#C83E2B] mb-1"
              >
                <Clock className="h-3 w-3" />
                General Call
              </label>
              <input
                id="general-call"
                type="time"
                value={callSheet.shootDay.generalCallTime}
                onChange={(e) =>
                  onChangeShootDay({ generalCallTime: e.target.value })
                }
                className="w-full rounded-xl border border-[#DDD7CC] bg-[#FCFBF9] px-3 py-2 text-sm font-mono font-medium text-[#171614] focus:border-[#C83E2B] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="shoot-location"
                className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#6B665E]"
              >
                <MapPin className="h-3 w-3" />
                Location
              </label>
              {callSheet.shootDay.locationCoords && (
                <span className="font-mono text-[10px] text-[#C83E2B]">
                  Map pin saved
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                id="shoot-location"
                type="text"
                value={callSheet.shootDay.location}
                onChange={(e) => {
                  const raw = e.target.value;
                  const parsed = parseGoogleMapsUrl(raw);
                  if (parsed) {
                    onChangeShootDay({
                      location:
                        parsed.location ||
                        (parsed.coords
                          ? `${parsed.coords.lat.toFixed(5)}, ${parsed.coords.lng.toFixed(5)}`
                          : raw),
                      locationCoords: parsed.coords,
                    });
                  } else {
                    onChangeShootDay({ location: raw, locationCoords: null });
                  }
                }}
                className="w-full min-w-0 rounded-xl border border-[#DDD7CC] bg-[#FCFBF9] px-3 py-2 text-sm text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setMapPickerOpen(true)}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CC] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#171614] hover:border-[#171614] hover:bg-white transition-colors cursor-pointer"
              >
                <MapIcon className="h-3.5 w-3.5 text-[#C83E2B]" />
                <span>Maps</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Scenes */}
      <section className="rounded-2xl border border-[#E2DDD3] bg-white p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-3">
          <Clapperboard className="h-4 w-4 text-[#171614]" />
          <h2 className="text-sm font-semibold text-[#171614]">Scenes</h2>
          <span className="rounded-full bg-[#F0EDE6] px-2 py-0.5 font-mono text-[11px] text-[#5A554E]">
            {callSheet.scenes.length}
          </span>
        </div>

        <form onSubmit={handleAddScene} className="grid grid-cols-12 gap-2 items-end mb-3.5">
          <div className="col-span-4 sm:col-span-2">
            <label
              htmlFor="scene-num"
              className="block text-[11px] font-medium uppercase tracking-wider text-[#6B665E] mb-1"
            >
              Scene #
            </label>
            <input
              id="scene-num"
              type="text"
              value={sceneDraft.sceneNumber}
              onChange={(e) =>
                setSceneDraft((p) => ({ ...p, sceneNumber: e.target.value }))
              }
              className="w-full rounded-xl border border-[#DDD7CC] bg-[#FCFBF9] px-2.5 py-2 text-sm font-mono text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="col-span-8 sm:col-span-4">
            <label
              htmlFor="scene-time"
              className="block text-[11px] font-medium uppercase tracking-wider text-[#6B665E] mb-1"
            >
              Time
            </label>
            <input
              id="scene-time"
              type="time"
              value={sceneDraft.time}
              onChange={(e) => setSceneDraft((p) => ({ ...p, time: e.target.value }))}
              className="w-full rounded-xl border border-[#DDD7CC] bg-[#FCFBF9] px-2.5 py-2 text-sm font-mono text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="col-span-12 sm:col-span-6">
            <label
              htmlFor="scene-desc"
              className="block text-[11px] font-medium uppercase tracking-wider text-[#6B665E] mb-1"
            >
              Description
            </label>
            <div className="flex gap-2">
              <input
                id="scene-desc"
                type="text"
                value={sceneDraft.description}
                onChange={(e) =>
                  setSceneDraft((p) => ({ ...p, description: e.target.value }))
                }
                className="w-full min-w-0 rounded-xl border border-[#DDD7CC] bg-[#FCFBF9] px-3 py-2 text-sm text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!sceneDraft.sceneNumber.trim() && !sceneDraft.description.trim()}
                className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#171614] px-3 py-2 text-xs font-medium text-white hover:bg-[#2F2D29] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </div>
        </form>

        {sortedScenes.length > 0 && (
          <ul className="divide-y divide-[#EFECE6] rounded-xl border border-[#EAE5DC] overflow-hidden">
            {sortedScenes.map((scene) =>
              editingScene?.id === scene.id ? (
                <li key={scene.id} className="bg-[#FAF8F4] p-2.5">
                  <form onSubmit={saveSceneEdit} className="space-y-2">
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-4">
                        <label className="block text-[10px] font-medium uppercase tracking-wider text-[#6B665E] mb-0.5">
                          Scene #
                        </label>
                        <input
                          type="text"
                          value={editingScene.sceneNumber}
                          onChange={(e) =>
                            setEditingScene((p) => ({ ...p, sceneNumber: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#D4CEC3] bg-white px-2.5 py-1.5 text-xs font-mono focus:border-[#171614] focus:outline-none"
                        />
                      </div>
                      <div className="col-span-8">
                        <label className="block text-[10px] font-medium uppercase tracking-wider text-[#6B665E] mb-0.5">
                          Time
                        </label>
                        <input
                          type="time"
                          value={editingScene.time}
                          onChange={(e) =>
                            setEditingScene((p) => ({ ...p, time: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#D4CEC3] bg-white px-2.5 py-1.5 text-xs font-mono focus:border-[#171614] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium uppercase tracking-wider text-[#6B665E] mb-0.5">
                        Description
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={editingScene.description}
                          onChange={(e) =>
                            setEditingScene((p) => ({ ...p, description: e.target.value }))
                          }
                          className="w-full min-w-0 rounded-lg border border-[#D4CEC3] bg-white px-2.5 py-1.5 text-xs focus:border-[#171614] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save scene"
                          className="rounded-lg bg-[#171614] px-2.5 py-1.5 text-white cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel"
                          onClick={() => setEditingScene(null)}
                          className="rounded-lg border border-[#D4CEC3] bg-white px-2.5 py-1.5 text-[#5A554E] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </form>
                </li>
              ) : (
                <li
                  key={scene.id}
                  className="flex items-start justify-between gap-2 bg-white px-3 py-2.5"
                >
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <span className="shrink-0 w-[68px] whitespace-nowrap font-mono text-xs font-medium tabular-nums text-[#4A463F]">
                      {formatTime(scene.time)}
                    </span>
                    {scene.sceneNumber && (
                      <span className="shrink-0 rounded bg-[#171614] px-1.5 py-0.5 font-mono text-[11px] font-medium text-white">
                        SC {scene.sceneNumber}
                      </span>
                    )}
                    <p className="text-xs text-[#2B2926] leading-relaxed break-words">
                      {scene.description}
                    </p>
                  </div>
                  <div className="shrink-0 flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setEditingScene({ ...scene })}
                      aria-label={`Edit scene ${scene.sceneNumber}`}
                      className="rounded-lg p-1.5 text-[#8A847A] hover:bg-[#F0EDE6] hover:text-[#171614] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteScene(scene.id)}
                      aria-label={`Delete scene ${scene.sceneNumber}`}
                      className="rounded-lg p-1.5 text-[#8A847A] hover:bg-[#FDF2F0] hover:text-[#C83E2B] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              )
            )}
          </ul>
        )}
      </section>

      {/* Cast */}
      <section className="rounded-2xl border border-[#E2DDD3] bg-white p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-3">
          <UserPlus className="h-4 w-4 text-[#2B5278]" />
          <h2 className="text-sm font-semibold text-[#171614]">Cast</h2>
          <span className="rounded-full bg-[#EDF3F8] px-2 py-0.5 font-mono text-[11px] text-[#2B5278]">
            {callSheet.cast.length}
          </span>
        </div>

        <form onSubmit={handleAddCast} className="grid grid-cols-12 gap-2 items-end mb-3.5">
          <div className="col-span-6 sm:col-span-4">
            <label
              htmlFor="cast-name"
              className="block text-[11px] font-medium uppercase tracking-wider text-[#6B665E] mb-1"
            >
              Name
            </label>
            <input
              id="cast-name"
              type="text"
              value={castDraft.name}
              onChange={(e) => setCastDraft((p) => ({ ...p, name: e.target.value }))}
              className="w-full rounded-xl border border-[#DDD7CC] bg-[#FCFBF9] px-3 py-2 text-sm text-[#171614] focus:border-[#2B5278] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="col-span-6 sm:col-span-3">
            <label
              htmlFor="cast-char"
              className="block text-[11px] font-medium uppercase tracking-wider text-[#6B665E] mb-1"
            >
              Character
            </label>
            <input
              id="cast-char"
              type="text"
              value={castDraft.character}
              onChange={(e) =>
                setCastDraft((p) => ({ ...p, character: e.target.value }))
              }
              className="w-full rounded-xl border border-[#DDD7CC] bg-[#FCFBF9] px-3 py-2 text-sm text-[#171614] focus:border-[#2B5278] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="col-span-12 sm:col-span-5">
            <label
              htmlFor="cast-time"
              className="block text-[11px] font-medium uppercase tracking-wider text-[#6B665E] mb-1"
            >
              Call Time
            </label>
            <div className="flex gap-2">
              <input
                id="cast-time"
                type="time"
                value={castDraft.callTime}
                onChange={(e) =>
                  setCastDraft((p) => ({ ...p, callTime: e.target.value }))
                }
                className="w-full min-w-0 rounded-xl border border-[#DDD7CC] bg-[#FCFBF9] px-2.5 py-2 text-sm font-mono text-[#171614] focus:border-[#2B5278] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!castDraft.name.trim() && !castDraft.character.trim()}
                className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#2B5278] px-3 py-2 text-xs font-medium text-white hover:bg-[#224261] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </div>
        </form>

        {sortedCast.length > 0 && (
          <ul className="divide-y divide-[#EFECE6] rounded-xl border border-[#EAE5DC] overflow-hidden">
            {sortedCast.map((member) =>
              editingCast?.id === member.id ? (
                <li key={member.id} className="bg-[#F5F8FB] p-2.5">
                  <form onSubmit={saveCastEdit} className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-medium uppercase tracking-wider text-[#6B665E] mb-0.5">
                          Name
                        </label>
                        <input
                          type="text"
                          value={editingCast.name}
                          onChange={(e) =>
                            setEditingCast((p) => ({ ...p, name: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#CBD7E3] bg-white px-2.5 py-1.5 text-xs focus:border-[#2B5278] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-medium uppercase tracking-wider text-[#6B665E] mb-0.5">
                          Character
                        </label>
                        <input
                          type="text"
                          value={editingCast.character}
                          onChange={(e) =>
                            setEditingCast((p) => ({ ...p, character: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#CBD7E3] bg-white px-2.5 py-1.5 text-xs focus:border-[#2B5278] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium uppercase tracking-wider text-[#6B665E] mb-0.5">
                        Call Time
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="time"
                          value={editingCast.callTime}
                          onChange={(e) =>
                            setEditingCast((p) => ({ ...p, callTime: e.target.value }))
                          }
                          className="w-full min-w-0 rounded-lg border border-[#CBD7E3] bg-white px-2.5 py-1.5 text-xs font-mono focus:border-[#2B5278] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save cast member"
                          className="rounded-lg bg-[#2B5278] px-2.5 py-1.5 text-white cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel"
                          onClick={() => setEditingCast(null)}
                          className="rounded-lg border border-[#CBD7E3] bg-white px-2.5 py-1.5 text-[#5A554E] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </form>
                </li>
              ) : (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-2 bg-white px-3 py-2.5"
                >
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <span className="shrink-0 w-[68px] whitespace-nowrap font-mono text-xs font-medium tabular-nums text-[#2B5278]">
                      {formatTime(member.callTime)}
                    </span>
                    <div className="min-w-0 truncate text-xs">
                      {member.character && (
                        <span className="font-semibold text-[#171614]">
                          {member.character}
                        </span>
                      )}
                      {member.character && member.name && (
                        <span className="mx-1.5 text-[#B5AFA5]">·</span>
                      )}
                      {member.name && (
                        <span className="text-[#5A554E]">{member.name}</span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setEditingCast({ ...member })}
                      aria-label={`Edit ${member.name || member.character}`}
                      className="rounded-lg p-1.5 text-[#8A847A] hover:bg-[#F0EDE6] hover:text-[#171614] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCast(member.id)}
                      aria-label={`Delete ${member.name || member.character}`}
                      className="rounded-lg p-1.5 text-[#8A847A] hover:bg-[#FDF2F0] hover:text-[#C83E2B] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              )
            )}
          </ul>
        )}
      </section>
      {mapPickerOpen && (
        <LocationPickerModal
          initialLocation={callSheet.shootDay.location}
          initialCoords={callSheet.shootDay.locationCoords}
          onSelect={({ location, locationCoords }) =>
            onChangeShootDay({ location, locationCoords })
          }
          onClose={() => setMapPickerOpen(false)}
        />
      )}
    </div>
  );
}
