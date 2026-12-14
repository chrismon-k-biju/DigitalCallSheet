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
  StickyNote,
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
  onChangeNotes,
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
      callSheet.cast.length > 0 ||
      (callSheet.notes && callSheet.notes.trim())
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
      const hasNotes = Boolean(result.notes && result.notes.trim());
      if (!result.hasText) {
        setPdfError(
          `"${file.name}" has no selectable text (it looks like a scanned image PDF).`
        );
      } else if (
        !hasShootDay &&
        !hasNotes &&
        result.scenes.length === 0 &&
        result.cast.length === 0
      ) {
        setPdfError(`No shoot day, scenes, cast, or notes detected in "${file.name}".`);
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
          notes: hasNotes
            ? {
                text: result.notes,
                selected: true,
              }
            : null,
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

  const updatePdfNotes = (patch) => {
    setPdfReview((prev) =>
      prev && prev.notes
        ? {
            ...prev,
            notes: { ...prev.notes, ...patch },
          }
        : prev
    );
  };

  const selectedShootDay = Boolean(pdfReview?.shootDay?.selected);
  const selectedNotes = Boolean(
    pdfReview?.notes?.selected && pdfReview?.notes?.text.trim()
  );
  const selectedScenesCount = pdfReview
    ? pdfReview.scenes.filter((s) => s.selected).length
    : 0;
  const selectedCastCount = pdfReview
    ? pdfReview.cast.filter((c) => c.selected).length
    : 0;
  const totalSelectedCount =
    (selectedShootDay ? 1 : 0) +
    (selectedNotes ? 1 : 0) +
    selectedScenesCount +
    selectedCastCount;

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

    const notes = pdfReview.notes?.selected ? pdfReview.notes.text.trim() : '';

    onImportPdfData({ shootDay, scenes, cast, notes }, replaceExisting);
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
    (selectedShootDay &&
      Boolean(
        callSheet.shootDay.date ||
          callSheet.shootDay.location.trim() ||
          callSheet.shootDay.generalCallTime
      )) ||
    (selectedScenesCount > 0 && callSheet.scenes.length > 0) ||
    (selectedCastCount > 0 && callSheet.cast.length > 0) ||
    (selectedNotes && Boolean(callSheet.notes?.trim()));

  return (
    <div className="space-y-4">
      {/* Unified PDF Upload */}
      <section className="rounded-2xl border border-[#8EB69B]/45 bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(5,31,32,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-[15px] font-bold text-[#051F20]">
            Import from PDF
          </h2>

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
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0B2B26] px-3.5 py-2 text-xs font-medium text-[#DAF1DE] hover:bg-[#163832] disabled:opacity-50 transition-colors cursor-pointer"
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
          <div className="mt-3 rounded-xl border border-[#235347]/30 bg-[#DAF1DE]/45 px-3 py-2.5 text-xs text-[#0B2B26]">
            <div className="flex items-start justify-between gap-2">
              <p className="leading-relaxed font-medium">{pdfError}</p>
              <button
                type="button"
                onClick={() => {
                  setPdfError('');
                  setPdfExtractedText('');
                  setShowRawText(false);
                }}
                aria-label="Dismiss error"
                className="shrink-0 rounded p-0.5 text-[#163832] hover:bg-[#8EB69B]/30 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {pdfExtractedText && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowRawText((p) => !p)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#235347] underline cursor-pointer"
                >
                  <FileText className="h-3 w-3" />
                  {showRawText ? 'Hide extracted text' : 'View extracted text'}
                </button>
                {showRawText && (
                  <pre className="mt-2 max-h-40 overflow-auto rounded-lg border border-[#8EB69B]/50 bg-white p-2 font-mono text-[10px] text-[#0B2B26] whitespace-pre-wrap">
                    {pdfExtractedText}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}

        {pdfReview && (
          <div className="mt-3.5 rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] p-3 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold text-[#051F20] min-w-0">
                Detected{' '}
                {[
                  pdfReview.shootDay ? 'shoot day' : null,
                  `${pdfReview.scenes.length} ${pdfReview.scenes.length === 1 ? 'scene' : 'scenes'}`,
                  `${pdfReview.cast.length} cast`,
                  pdfReview.notes ? 'notes' : null,
                ]
                  .filter(Boolean)
                  .join(', ')}{' '}
                from{' '}
                <span className="font-mono font-medium text-[#235347]">
                  {pdfReview.fileName}
                </span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setPdfReview(null);
                  setShowRawText(false);
                }}
                aria-label="Cancel PDF import"
                className="shrink-0 rounded-lg p-1 text-[#235347] hover:bg-[#DAF1DE] hover:text-[#051F20] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {pdfReview.shootDay && (
              <div>
                <label className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#051F20] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pdfReview.shootDay.selected}
                    onChange={(e) =>
                      updatePdfShootDay({ selected: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#163832] cursor-pointer"
                  />
                  Shoot Day
                </label>
                <div
                  className={`grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-lg border p-2 transition-colors ${
                    pdfReview.shootDay.selected
                      ? 'border-[#8EB69B]/55 bg-white'
                      : 'border-transparent bg-[#DAF1DE]/40 opacity-55'
                  }`}
                >
                  <div className="sm:col-span-4">
                    <label className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#235347] mb-0.5">
                      Date
                    </label>
                    <input
                      type="date"
                      value={pdfReview.shootDay.date}
                      onChange={(e) => updatePdfShootDay({ date: e.target.value })}
                      className="w-full rounded-md border border-[#8EB69B]/60 bg-[#F6FAF7] px-2 py-1 text-xs font-mono text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#163832] mb-0.5">
                      General Call
                    </label>
                    <input
                      type="time"
                      value={pdfReview.shootDay.generalCallTime}
                      onChange={(e) =>
                        updatePdfShootDay({ generalCallTime: e.target.value })
                      }
                      className="w-full rounded-md border border-[#8EB69B]/60 bg-[#F6FAF7] px-2 py-1 text-xs font-mono text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#235347] mb-0.5">
                      Location
                    </label>
                    <input
                      type="text"
                      value={pdfReview.shootDay.location}
                      onChange={(e) =>
                        updatePdfShootDay({ location: e.target.value })
                      }
                      className="w-full rounded-md border border-[#8EB69B]/60 bg-[#F6FAF7] px-2 py-1 text-xs text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {pdfReview.scenes.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-[#051F20]">
                  Scenes ({selectedScenesCount}/{pdfReview.scenes.length})
                </p>
                <div className="hidden sm:grid sm:grid-cols-[20px_56px_112px_1fr] gap-1.5 px-2 pb-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#235347]">
                  <span />
                  <span>Sc #</span>
                  <span>Time</span>
                  <span>Description</span>
                </div>
                <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                  {pdfReview.scenes.map((item) => (
                    <li
                      key={item.id}
                      className={`grid grid-cols-[20px_64px_1fr] sm:grid-cols-[20px_56px_112px_1fr] items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${
                        item.selected
                          ? 'border-[#8EB69B]/55 bg-white'
                          : 'border-transparent bg-[#DAF1DE]/40 opacity-55'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) =>
                          updatePdfScene(item.id, { selected: e.target.checked })
                        }
                        aria-label={`Select scene ${item.sceneNumber}`}
                        className="h-3.5 w-3.5 accent-[#0B2B26] cursor-pointer"
                      />
                      <input
                        type="text"
                        value={item.sceneNumber}
                        onChange={(e) =>
                          updatePdfScene(item.id, { sceneNumber: e.target.value })
                        }
                        aria-label="Scene number"
                        className="w-full min-w-0 rounded-md border border-[#8EB69B]/60 bg-[#F6FAF7] px-1.5 py-1 text-xs font-mono text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="time"
                        value={item.time}
                        onChange={(e) =>
                          updatePdfScene(item.id, { time: e.target.value })
                        }
                        aria-label="Scene time"
                        className="w-full min-w-0 rounded-md border border-[#8EB69B]/60 bg-[#F6FAF7] px-1.5 py-1 text-xs font-mono text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          updatePdfScene(item.id, { description: e.target.value })
                        }
                        aria-label="Scene description"
                        className="col-span-3 sm:col-span-1 w-full min-w-0 rounded-md border border-[#8EB69B]/60 bg-[#F6FAF7] px-2 py-1 text-xs text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {pdfReview.cast.length > 0 && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-[#163832]">
                    Cast ({selectedCastCount}/{pdfReview.cast.length})
                  </p>
                  <button
                    type="button"
                    onClick={swapPdfCastFields}
                    className="inline-flex items-center gap-1 rounded-md border border-[#8EB69B]/70 bg-white px-2 py-0.5 text-[11px] font-medium text-[#163832] hover:border-[#235347] hover:bg-[#DAF1DE]/40 cursor-pointer"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    Swap Name / Character
                  </button>
                </div>
                <div className="hidden sm:grid sm:grid-cols-[20px_1fr_1fr_112px] gap-1.5 px-2 pb-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#235347]">
                  <span />
                  <span>Name</span>
                  <span>Character</span>
                  <span>Call Time</span>
                </div>
                <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                  {pdfReview.cast.map((item) => (
                    <li
                      key={item.id}
                      className={`grid grid-cols-[20px_1fr_1fr] sm:grid-cols-[20px_1fr_1fr_112px] items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${
                        item.selected
                          ? 'border-[#8EB69B]/55 bg-white'
                          : 'border-transparent bg-[#DAF1DE]/40 opacity-55'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) =>
                          updatePdfCast(item.id, { selected: e.target.checked })
                        }
                        aria-label={`Select ${item.name || item.character}`}
                        className="h-3.5 w-3.5 accent-[#235347] cursor-pointer"
                      />
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          updatePdfCast(item.id, { name: e.target.value })
                        }
                        aria-label="Actor name"
                        className="w-full min-w-0 rounded-md border border-[#8EB69B]/60 bg-[#F6FAF7] px-2 py-1 text-xs text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={item.character}
                        onChange={(e) =>
                          updatePdfCast(item.id, { character: e.target.value })
                        }
                        aria-label="Character"
                        className="w-full min-w-0 rounded-md border border-[#8EB69B]/60 bg-[#F6FAF7] px-2 py-1 text-xs text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="time"
                        value={item.callTime}
                        onChange={(e) =>
                          updatePdfCast(item.id, { callTime: e.target.value })
                        }
                        aria-label="Call time"
                        className="col-span-3 sm:col-span-1 w-full min-w-0 rounded-md border border-[#8EB69B]/60 bg-[#F6FAF7] px-1.5 py-1 text-xs font-mono text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {pdfReview.notes && (
              <div>
                <label className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#051F20] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pdfReview.notes.selected}
                    onChange={(e) =>
                      updatePdfNotes({ selected: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#163832] cursor-pointer"
                  />
                  Additional Notes
                </label>
                <div
                  className={`rounded-lg border p-2 transition-colors ${
                    pdfReview.notes.selected
                      ? 'border-[#8EB69B]/55 bg-white'
                      : 'border-transparent bg-[#DAF1DE]/40 opacity-55'
                  }`}
                >
                  <textarea
                    rows={3}
                    value={pdfReview.notes.text}
                    onChange={(e) => updatePdfNotes({ text: e.target.value })}
                    aria-label="Detected additional notes"
                    className="w-full rounded-md border border-[#8EB69B]/60 bg-[#F6FAF7] px-2.5 py-1.5 text-xs text-[#051F20] leading-relaxed focus:border-[#235347] focus:bg-white focus:outline-none resize-y"
                  />
                </div>
              </div>
            )}

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={totalSelectedCount === 0}
                  onClick={() => confirmPdfImport(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0B2B26] px-3 py-1.5 text-xs font-medium text-[#DAF1DE] hover:bg-[#163832] disabled:opacity-35 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Import selected
                </button>
                {canReplaceExisting && (
                  <button
                    type="button"
                    disabled={totalSelectedCount === 0}
                    onClick={() => confirmPdfImport(true)}
                    className="rounded-lg border border-[#8EB69B] bg-white px-2.5 py-1.5 text-xs font-medium text-[#163832] hover:border-[#235347] hover:bg-[#DAF1DE]/40 disabled:opacity-35 cursor-pointer"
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
                    className="inline-flex items-center gap-1 text-xs text-[#235347] hover:text-[#051F20] cursor-pointer"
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
                  className="text-xs text-[#235347] hover:text-[#051F20] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>

            {showRawText && pdfExtractedText && (
              <pre className="max-h-40 overflow-auto rounded-lg border border-[#8EB69B]/55 bg-white p-2.5 font-mono text-[10px] text-[#0B2B26] whitespace-pre-wrap">
                {pdfExtractedText}
              </pre>
            )}
          </div>
        )}
      </section>

      {/* Shoot Day */}
      <section className="rounded-2xl border border-[#8EB69B]/45 bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(5,31,32,0.03)]">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <h2 className="text-[15px] font-bold text-[#051F20]">Shoot Day</h2>
          {hasAnyData && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-medium text-[#235347] hover:text-[#051F20] transition-colors cursor-pointer"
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
                className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347] mb-1.5"
              >
                <Calendar className="h-3 w-3" />
                Date
              </label>
              <input
                id="shoot-date"
                type="date"
                value={callSheet.shootDay.date}
                onChange={(e) => onChangeShootDay({ date: e.target.value })}
                className="min-h-[42px] w-full rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-3 py-2 text-base sm:text-sm font-mono text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="general-call"
                className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#163832] mb-1.5"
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
                className="min-h-[42px] w-full rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-3 py-2 text-base sm:text-sm font-mono font-medium text-[#051F20] focus:border-[#163832] focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="shoot-location"
                className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347]"
              >
                <MapPin className="h-3 w-3" />
                Location
              </label>
              {callSheet.shootDay.locationCoords && (
                <span className="font-mono text-[10px] font-medium text-[#235347]">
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
                className="min-h-[42px] w-full min-w-0 rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-3 py-2 text-base sm:text-sm text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setMapPickerOpen(true)}
                className="min-h-[42px] shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[#8EB69B]/70 bg-[#DAF1DE]/45 px-3 py-2 text-xs font-medium text-[#0B2B26] hover:border-[#235347] hover:bg-[#DAF1DE] transition-colors cursor-pointer"
              >
                <MapIcon className="h-3.5 w-3.5 text-[#235347]" />
                <span>Maps</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Scenes */}
      <section className="rounded-2xl border border-[#8EB69B]/45 bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(5,31,32,0.03)]">
        <div className="flex items-center gap-2 mb-3.5">
          <Clapperboard className="h-4 w-4 text-[#051F20]" />
          <h2 className="text-[15px] font-bold text-[#051F20]">Scenes</h2>
          <span className="rounded-full bg-[#DAF1DE] px-2 py-0.5 font-mono text-[11px] font-medium text-[#163832]">
            {callSheet.scenes.length}
          </span>
        </div>

        <form onSubmit={handleAddScene} className="grid grid-cols-12 gap-2 items-end mb-3.5">
          <div className="col-span-4 sm:col-span-2">
            <label
              htmlFor="scene-num"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347] mb-1.5"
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
              className="min-h-[42px] w-full rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-2.5 py-2 text-base sm:text-sm font-mono text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div className="col-span-8 sm:col-span-4">
            <label
              htmlFor="scene-time"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347] mb-1.5"
            >
              Time
            </label>
            <input
              id="scene-time"
              type="time"
              value={sceneDraft.time}
              onChange={(e) => setSceneDraft((p) => ({ ...p, time: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-2.5 py-2 text-base sm:text-sm font-mono text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div className="col-span-12 sm:col-span-6">
            <label
              htmlFor="scene-desc"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347] mb-1.5"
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
                className="min-h-[42px] w-full min-w-0 rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-3 py-2 text-base sm:text-sm text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={!sceneDraft.sceneNumber.trim() && !sceneDraft.description.trim()}
                className="min-h-[42px] shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#0B2B26] px-3.5 py-2 text-xs font-medium text-[#DAF1DE] hover:bg-[#163832] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </div>
        </form>

        {sortedScenes.length > 0 && (
          <ul className="divide-y divide-[#DAF1DE] rounded-xl border border-[#8EB69B]/45 overflow-hidden">
            {sortedScenes.map((scene) =>
              editingScene?.id === scene.id ? (
                <li key={scene.id} className="bg-[#F6FAF7] p-2.5">
                  <form onSubmit={saveSceneEdit} className="space-y-2">
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-4">
                        <label className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#235347] mb-0.5">
                          Scene #
                        </label>
                        <input
                          type="text"
                          value={editingScene.sceneNumber}
                          onChange={(e) =>
                            setEditingScene((p) => ({ ...p, sceneNumber: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#8EB69B]/70 bg-white px-2.5 py-1.5 text-xs font-mono text-[#051F20] focus:border-[#235347] focus:outline-none"
                        />
                      </div>
                      <div className="col-span-8">
                        <label className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#235347] mb-0.5">
                          Time
                        </label>
                        <input
                          type="time"
                          value={editingScene.time}
                          onChange={(e) =>
                            setEditingScene((p) => ({ ...p, time: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#8EB69B]/70 bg-white px-2.5 py-1.5 text-xs font-mono text-[#051F20] focus:border-[#235347] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#235347] mb-0.5">
                        Description
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={editingScene.description}
                          onChange={(e) =>
                            setEditingScene((p) => ({ ...p, description: e.target.value }))
                          }
                          className="w-full min-w-0 rounded-lg border border-[#8EB69B]/70 bg-white px-2.5 py-1.5 text-xs text-[#051F20] focus:border-[#235347] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save scene"
                          className="rounded-lg bg-[#0B2B26] px-2.5 py-1.5 text-[#DAF1DE] hover:bg-[#163832] cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel"
                          onClick={() => setEditingScene(null)}
                          className="rounded-lg border border-[#8EB69B]/70 bg-white px-2.5 py-1.5 text-[#163832] hover:bg-[#DAF1DE]/40 cursor-pointer"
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
                  className="flex items-start justify-between gap-2 bg-white px-3 py-2.5 hover:bg-[#F6FAF7]/70 transition-colors"
                >
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <span className="shrink-0 w-[72px] whitespace-nowrap font-mono text-xs font-medium tabular-nums text-[#163832]">
                      {formatTime(scene.time)}
                    </span>
                    {scene.sceneNumber && (
                      <span className="shrink-0 rounded bg-[#051F20] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#DAF1DE]">
                        SC {scene.sceneNumber}
                      </span>
                    )}
                    <p className="text-xs text-[#0B2B26] leading-relaxed break-words">
                      {scene.description}
                    </p>
                  </div>
                  <div className="shrink-0 flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setEditingScene({ ...scene })}
                      aria-label={`Edit scene ${scene.sceneNumber}`}
                      className="rounded-lg p-1.5 text-[#235347]/70 hover:bg-[#DAF1DE]/70 hover:text-[#051F20] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteScene(scene.id)}
                      aria-label={`Delete scene ${scene.sceneNumber}`}
                      className="rounded-lg p-1.5 text-[#235347]/70 hover:bg-[#DAF1DE]/70 hover:text-[#051F20] cursor-pointer"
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
      <section className="rounded-2xl border border-[#8EB69B]/45 bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(5,31,32,0.03)]">
        <div className="flex items-center gap-2 mb-3.5">
          <UserPlus className="h-4 w-4 text-[#235347]" />
          <h2 className="text-[15px] font-bold text-[#051F20]">Cast</h2>
          <span className="rounded-full bg-[#DAF1DE] px-2 py-0.5 font-mono text-[11px] font-medium text-[#163832]">
            {callSheet.cast.length}
          </span>
        </div>

        <form onSubmit={handleAddCast} className="grid grid-cols-12 gap-2 items-end mb-3.5">
          <div className="col-span-12 xs:col-span-6 sm:col-span-4">
            <label
              htmlFor="cast-name"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347] mb-1.5"
            >
              Name
            </label>
            <input
              id="cast-name"
              type="text"
              value={castDraft.name}
              onChange={(e) => setCastDraft((p) => ({ ...p, name: e.target.value }))}
              className="min-h-[42px] w-full rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-3 py-2 text-base sm:text-sm text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div className="col-span-12 xs:col-span-6 sm:col-span-3">
            <label
              htmlFor="cast-char"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347] mb-1.5"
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
              className="min-h-[42px] w-full rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-3 py-2 text-base sm:text-sm text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div className="col-span-12 sm:col-span-5">
            <label
              htmlFor="cast-time"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347] mb-1.5"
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
                className="min-h-[42px] w-full min-w-0 rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-2.5 py-2 text-base sm:text-sm font-mono text-[#051F20] focus:border-[#235347] focus:bg-white focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={!castDraft.name.trim() && !castDraft.character.trim()}
                className="min-h-[42px] shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#235347] px-3.5 py-2 text-xs font-medium text-[#DAF1DE] hover:bg-[#163832] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </div>
        </form>

        {sortedCast.length > 0 && (
          <ul className="divide-y divide-[#DAF1DE] rounded-xl border border-[#8EB69B]/45 overflow-hidden">
            {sortedCast.map((member) =>
              editingCast?.id === member.id ? (
                <li key={member.id} className="bg-[#F6FAF7] p-2.5">
                  <form onSubmit={saveCastEdit} className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#235347] mb-0.5">
                          Name
                        </label>
                        <input
                          type="text"
                          value={editingCast.name}
                          onChange={(e) =>
                            setEditingCast((p) => ({ ...p, name: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#8EB69B]/70 bg-white px-2.5 py-1.5 text-xs text-[#051F20] focus:border-[#235347] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#235347] mb-0.5">
                          Character
                        </label>
                        <input
                          type="text"
                          value={editingCast.character}
                          onChange={(e) =>
                            setEditingCast((p) => ({ ...p, character: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#8EB69B]/70 bg-white px-2.5 py-1.5 text-xs text-[#051F20] focus:border-[#235347] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#235347] mb-0.5">
                        Call Time
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="time"
                          value={editingCast.callTime}
                          onChange={(e) =>
                            setEditingCast((p) => ({ ...p, callTime: e.target.value }))
                          }
                          className="w-full min-w-0 rounded-lg border border-[#8EB69B]/70 bg-white px-2.5 py-1.5 text-xs font-mono text-[#051F20] focus:border-[#235347] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save cast member"
                          className="rounded-lg bg-[#235347] px-2.5 py-1.5 text-[#DAF1DE] hover:bg-[#163832] cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel"
                          onClick={() => setEditingCast(null)}
                          className="rounded-lg border border-[#8EB69B]/70 bg-white px-2.5 py-1.5 text-[#163832] hover:bg-[#DAF1DE]/40 cursor-pointer"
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
                  className="flex items-center justify-between gap-2 bg-white px-3 py-2.5 hover:bg-[#F6FAF7]/70 transition-colors"
                >
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <span className="shrink-0 w-[72px] whitespace-nowrap font-mono text-xs font-medium tabular-nums text-[#235347]">
                      {formatTime(member.callTime)}
                    </span>
                    <div className="min-w-0 truncate text-xs">
                      {member.character && (
                        <span className="font-semibold text-[#051F20]">
                          {member.character}
                        </span>
                      )}
                      {member.character && member.name && (
                        <span className="mx-1.5 text-[#8EB69B]">·</span>
                      )}
                      {member.name && (
                        <span className="text-[#235347]">{member.name}</span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setEditingCast({ ...member })}
                      aria-label={`Edit ${member.name || member.character}`}
                      className="rounded-lg p-1.5 text-[#235347]/70 hover:bg-[#DAF1DE]/70 hover:text-[#051F20] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCast(member.id)}
                      aria-label={`Delete ${member.name || member.character}`}
                      className="rounded-lg p-1.5 text-[#235347]/70 hover:bg-[#DAF1DE]/70 hover:text-[#051F20] cursor-pointer"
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

      {/* Additional Notes */}
      <section className="rounded-2xl border border-[#8EB69B]/45 bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(5,31,32,0.03)]">
        <div className="flex items-center gap-2 mb-3">
          <StickyNote className="h-4 w-4 text-[#235347]" />
          <h2 className="text-[15px] font-bold text-[#051F20]">
            Additional Notes
          </h2>
        </div>

        <div>
          <label
            htmlFor="additional-notes"
            className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#235347] mb-1.5"
          >
            Notes
          </label>
          <textarea
            id="additional-notes"
            rows={3}
            value={callSheet.notes || ''}
            onChange={(e) => onChangeNotes(e.target.value)}
            className="w-full rounded-xl border border-[#8EB69B]/60 bg-[#F6FAF7] px-3 py-2 text-base sm:text-sm text-[#051F20] leading-relaxed focus:border-[#235347] focus:bg-white focus:outline-none transition-colors resize-y"
          />
        </div>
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
