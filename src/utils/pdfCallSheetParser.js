import { createId } from './callSheet.js';

const TIME_UNIT_SUFFIX = '(?:\\s*(?:hrs?\\.?|ist|est|edt|pst|pdt|cst|cdt|mst|utc|gmt))?';

const SINGLE_TIME_PATTERN =
  '(?:' +
  `(?:[01]?\\d|2[0-3]):[0-5]\\d(?:\\s*(?:a\\.?m\\.?|p\\.?m\\.?))?${TIME_UNIT_SUFFIX}` +
  '|' +
  `(?:1[0-2]|0?[1-9])\\.[0-5]\\d\\s*(?:a\\.?m\\.?|p\\.?m\\.?)` +
  '|' +
  `(?:[01]\\d|2[0-3])\\.[0-5]\\d\\s*hrs?\\.?` +
  '|' +
  `(?:[01]\\d|2[0-3])[0-5]\\d\\s*hrs?\\.?` +
  '|' +
  `(?:1[0-2]|0?[1-9])\\s*(?:a\\.?m\\.?|p\\.?m\\.?)` +
  ')';

const TIME_RANGE_REGEX = new RegExp(
  `(^|[\\s(|[\\-–—,:;])(${SINGLE_TIME_PATTERN})(?:\\s*(?:[-–—]|to)\\s*(?:${SINGLE_TIME_PATTERN}))?(?=$|[\\s)|\\]\\-–—,:;])`,
  'i'
);

const EXACT_TIME_OR_RANGE_REGEX = new RegExp(
  `^(${SINGLE_TIME_PATTERN}|(?:[01]\\d|2[0-3])[0-5]\\d)(?:\\s*(?:[-–—]|to)\\s*(?:${SINGLE_TIME_PATTERN}|(?:[01]\\d|2[0-3])[0-5]\\d))?$`,
  'i'
);

const PARSE_SINGLE_TIME_REGEX = new RegExp(
  `^(?:([01]?\\d|2[0-3])[:.]([0-5]\\d)|([01]\\d|2[0-3])([0-5]\\d)|([01]?\\d))\\s*(a\\.?m\\.?|p\\.?m\\.?)?${TIME_UNIT_SUFFIX}$`,
  'i'
);

// Screenplay sluglines: INT., EXT., INT./EXT., I/E., or uppercase INT / EXT without dot
const SLUGLINE_DOT_REGEX =
  /\b(INT\.?\s*\/\s*EXT\.?|EXT\.?\s*\/\s*INT\.?|I\/E\.?|INT\.|EXT\.)\s+(.+)$/i;
const SLUGLINE_NODOT_REGEX = /\b(INT|EXT)\s+([A-Z0-9][^\n]{2,})$/;

const EXPLICIT_SCENE_REGEX =
  /\b(?:scene|scn\.?|sc\.?)\s*#?\s*([A-Z]?\d+[A-Z]?)\b/i;

const STANDALONE_SCENE_LABEL_REGEX =
  /^(?:scene|scn\.?|sc\.?)\s*#?\s*([A-Z]?\d+[A-Z]?)\.?$/i;

const TIME_FIRST_SCENE_REGEX = new RegExp(
  `^(${SINGLE_TIME_PATTERN})(?:\\s*(?:[-–—]|to)\\s*(?:${SINGLE_TIME_PATTERN}))?\\s*(?:[|–—\\-:]\\s*|\\s+)(?:(?:scene|scn\\.?|sc\\.?)\\s*#?\\s*)?([A-Z]?\\d{1,3}[A-Z]?)(?:[.):\\-–—|]|\\s+)\\s*(.+)$`,
  'i'
);

// Section headings
const CAST_SECTION_REGEX =
  /^(?:principal\s+|main\s+|supporting\s+|featured\s+)?(?:cast(?:\s+(?:list|calls?|call\s+roster|call\s+times?|roster|schedule|members?|sheet))?|talent(?:\s+(?:list|calls?|roster|call\s+times?))?|actors?(?:\s+list)?|performers?)[:\s\-–—]*$/i;

const SCENE_SECTION_REGEX =
  /^(?:scenes?(?:\s+(?:list|breakdown|schedule|summary|order))?|shooting\s+schedule|shoot\s+schedule|daily\s+schedule|one[\-\s]?liner|shot\s+list)[:\s\-–—]*$/i;

const MIXED_SECTION_REGEX =
  /^(?:(?:unified\s+)?(?:chronological\s+)?schedule|run\s+of\s+show|timeline|day\s+schedule)[:\s\-–—]*$/i;

const NOTES_SECTION_REGEX =
  /^(?:additional\s+notes?|production\s+notes?|general\s+notes?|special\s+(?:notes?|instructions?)|safety\s+notes?|important\s+notes?|notes?)[:\s\-–—]*$/i;

const IGNORE_SECTION_REGEX =
  /^(?:crew(?:\s+(?:list|calls?|schedule|roster))?|department\s+heads?|production\s+(?:info|contacts?|crew|team)|hospital|nearest\s+hospital|parking|weather|contacts?|emergency|equipment|gear|camera\s+package|catering|meals?|walkie\s+channels?|safety|location\s+details?|background\s*\/?\s*extras?|extras?)[:\s\-–—]*$/i;

const INLINE_NOTE_START_REGEX =
  /^(?:additional\s+notes?|production\s+notes?|general\s+notes?|special\s+(?:notes?|instructions?)|safety\s+notes?|important\s+notes?|notes?|notice|important|reminder)\s*:\s*(.*)$/i;

// Table header cell classifiers
const SCENE_COL_NUM =
  /^(?:sc\.?|sc\.?\s*#|scn\.?|scn\.?\s*#|scene|scene\s*#|scene\s*no\.?|scene\s*number|#|no\.?)$/i;
const SCENE_COL_IE = /^(?:i\s*\/\s*e|int\s*\/\s*ext)$/i;
const SCENE_COL_DN = /^(?:d\s*\/\s*n|day\s*\/\s*night|tod|time\s+of\s+day)$/i;
const SCENE_COL_DESC =
  /^(?:description|desc\.?|scene\s+description(?:\s*(?:&|and)\s*action)?|scene\s+title|scene\s*\/\s*location|set|set\s*(?:&|\/|and)\s*(?:description|location|action)|location|slugline|action|summary|synopsis|details?)$/i;
const SCENE_COL_TIME =
  /^(?:time|shoot\s*time|scheduled?\s*time|start|start\s*time|start\s*\/\s*end|est\.?\s*time|schedule|timing)$/i;

const CAST_COL_NAME =
  /^(?:name|actor|actor\s+name|actor\s*\/\s*actress|cast|cast\s+name|cast\s+members?|cast\s*\/\s*actor|talent|talent\s+name|talent\s*\/\s*actor|performer|performer\s+name|artist|player|actor\s*\/\s*cast)s?$/i;
const CAST_COL_CHAR =
  /^(?:character|character\s+name|character\s*\/\s*role|role|role\s*\/\s*character|part|playing)s?$/i;
const CAST_COL_TIME =
  /^(?:call|call\s*time|set\s*call|report|report\s*time|arrival|time|pickup|on\s*set|hmu|in|ready)$/i;
const CAST_COL_PRIORITY_TIME =
  /^(?:call|call\s*time|set\s*call|report|report\s*time|arrival|time)$/i;

const TABLE_COL_META =
  /^(?:#|id|no\.?|num|status|notes?|pages?|pgs?|cast\s*ids?|cast\s*#|wardrobe|makeup|hair|hmu|contact|phone|category|pickup|on\s*set|block|rehearse|sw|drop)$/i;

const MIXED_HEADER_EVENT_COL = /\b(?:event|scene\s*&\s*cast|details?)\b/i;

// Metadata & noise rejection
const EMAIL_OR_URL_REGEX = /(?:\S+@\S+\.\S+|https?:\/\/|www\.)/i;
const PHONE_REGEX = /(?:\+?\d[\d\s\-()]{7,}\d)/;
const CURRENCY_REGEX = /[$€£₹]\s*\d/;
const PAGE_FOOTER_REGEX = /\bpage\s+\d+(?:\s*(?:of|\/)\s*\d+)?\b/i;

const METADATA_PREFIX_REGEX =
  /^(?:date|day|shoot\s+date|shoot\s+day|primary\s+location|location|address|venue|basecamp|parking|hospital|nearest\s+hospital|weather|sunrise|sunset|director|producer|exec\.?\s+producer|1st\s+ad|2nd\s+ad|dp|dop|cinematographer|sound|gaffer|grip|production|company|project|title|film|episode|draft|revision|page|version|phone|tel|cell|mobile|email|contact|notes?|general\s+call|crew\s+call|call\s+time|call\s+sheet|lunch|breakfast|dinner|meal\s+break|wrap|camera\s+wrap|est\.?\s+wrap|wifi|password)\b/i;

const SCHEDULE_BREAK_REGEX =
  /^(?:general\s+call|crew\s+call|call\s+sheet|shoot\s+day|shoot\s+schedule|shooting\s+schedule|scene\s+list|scene\s+breakdown|lunch(?:\s+break)?|breakfast|dinner\s+break|meal\s+break|camera\s+wrap|wrap(?:\s+time)?)\b/i;

const NON_CAST_PHRASE_REGEX =
  /\b(?:general\s+call|crew\s+call|call\s+sheet|shoot\s+day|shoot\s+schedule|shooting\s+schedule|cast\s+list|cast\s+call\s+roster|talent\s+list|scene\s+list|scene\s+breakdown|lunch|breakfast|dinner|meal\s+break|camera\s+wrap|wrap\s+time|basecamp|parking|hospital|weather|sunrise|sunset)\b/i;

const LOGISTICS_PAREN_REGEX =
  /\s*\((?:[^()]*\b(?:hair|makeup|make-up|wardrobe|hmu|h\.m\.u\.|costume|fitting|check-in|basecamp|on\s+set|standby|ready|pickup|transport|van)\b[^()]*)\)\s*$/i;

const SCRIPT_PAREN_MODIFIERS =
  /^(?:v\.?o\.?|o\.?s\.?|o\.?c\.?|cont'?d|cont\.?|continued|more|filtered|on\s+phone|off\s+camera|voice\s+over|pre-lap|whispering|beat|laughing|sighs?|pause)$/i;

const SCRIPT_DIRECTIVES = new Set([
  'FADE IN',
  'FADE OUT',
  'FADE TO BLACK',
  'CUT TO',
  'SMASH CUT TO',
  'MATCH CUT TO',
  'JUMP CUT TO',
  'DISSOLVE TO',
  'TIME CUT',
  'INTERCUT',
  'MONTAGE',
  'END MONTAGE',
  'BEGIN MONTAGE',
  'FLASHBACK',
  'END FLASHBACK',
  'TITLE CARD',
  'SUPER',
  'THE END',
  'END',
  'CONTINUED',
  'MORE',
  'OMITTED',
  'SCENE OMITTED',
  'BACK TO SCENE',
  'LATER',
  'MOMENTS LATER',
  'CONTINUOUS',
  'ANGLE ON',
  'CLOSE ON',
  'CLOSE UP',
  'WIDE SHOT',
  'INSERT',
  'POV',
  'BEAT',
  'ACT ONE',
  'ACT TWO',
  'ACT THREE',
  'TEASER',
  'PROLOGUE',
  'EPILOGUE',
  'CREDITS',
  'END CREDITS',
  'DAY',
  'NIGHT',
  'MORNING',
  'EVENING',
  'DAWN',
  'DUSK',
]);

function stripBullets(str) {
  return String(str || '')
    .replace(/^[\s•▪▸►◦●○■□→➤✓✔*]+/, '')
    .trim();
}

function cleanText(str) {
  return stripBullets(str)
    .replace(/^[\s\-–—:|.,;•·]+/, '')
    .replace(/[\s\-–—:|,;•·]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSingleTime(token, allowBareMilitary = false) {
  const raw = String(token || '').trim();
  const m = raw.match(PARSE_SINGLE_TIME_REGEX);
  if (!m) return '';

  let h;
  let min = 0;
  const meridiem = m[6];

  if (m[1] !== undefined && m[2] !== undefined) {
    h = Number(m[1]);
    min = Number(m[2]);
  } else if (m[3] !== undefined && m[4] !== undefined) {
    // 4-digit military time like "0630" or "0700 hrs"
    const hasHrs = /hrs?\.?$/i.test(raw);
    if (!hasHrs && !allowBareMilitary) return '';
    h = Number(m[3]);
    min = Number(m[4]);
    // Guard against bare 4-digit years like 2026 in unlabelled columns
    if (!hasHrs && h >= 19 && h <= 20 && min >= 0 && min <= 35 && raw === '2026') {
      return '';
    }
  } else if (m[5] !== undefined && meridiem) {
    h = Number(m[5]);
    min = 0;
  } else {
    return '';
  }

  if (Number.isNaN(h) || Number.isNaN(min) || h > 23 || min > 59) return '';

  if (meridiem) {
    const clean = meridiem.replace(/\./g, '').toLowerCase();
    if (h === 0 || h > 12) return '';
    if (clean === 'pm' && h < 12) h += 12;
    if (clean === 'am' && h === 12) h = 0;
  }

  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function parseExactTime(str, allowBareMilitary = false) {
  const match = String(str || '').trim().match(EXACT_TIME_OR_RANGE_REGEX);
  if (!match) return '';
  return parseSingleTime(match[1], allowBareMilitary);
}

function extractTimeFromLine(line) {
  const match = String(line || '').match(TIME_RANGE_REGEX);
  if (!match) return { time: '', rest: String(line || '') };

  const time = parseSingleTime(match[2], false);
  if (!time) return { time: '', rest: String(line || '') };

  const start = match.index + match[1].length;
  const matchedLen = match[0].length - match[1].length;
  const before = line.slice(0, start);
  const after = line.slice(start + matchedLen);
  const rest = `${before} ${after}`
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return { time, rest };
}

function isMetadataOrNoise(str) {
  const clean = cleanText(str);
  if (!clean) return true;
  if (EMAIL_OR_URL_REGEX.test(clean)) return true;
  if (PHONE_REGEX.test(clean)) return true;
  if (CURRENCY_REGEX.test(clean)) return true;
  if (PAGE_FOOTER_REGEX.test(clean)) return true;
  if (METADATA_PREFIX_REGEX.test(clean)) return true;
  return false;
}

function getRowCellBoxes(row) {
  if (Array.isArray(row.colBoxes) && row.colBoxes.length >= 2) {
    return row.colBoxes
      .map((b) => ({
        text: cleanText(b.text),
        x: b.x,
        endX: b.endX,
      }))
      .filter((b) => b.text);
  }
  if (Array.isArray(row.columns) && row.columns.length >= 2) {
    return row.columns
      .map((c, idx) => ({
        text: cleanText(c),
        x: row.colXs?.[idx] ?? null,
        endX: row.colXs?.[idx] ?? null,
      }))
      .filter((b) => b.text);
  }
  const text = row.text || '';
  if (text.includes('|')) {
    const parts = text.split(/\s*\|\s*/).map(cleanText).filter(Boolean);
    if (parts.length >= 2) {
      return parts.map((p) => ({ text: p, x: null, endX: null }));
    }
  }
  if (text.includes('\t')) {
    const parts = text.split(/\t+/).map(cleanText).filter(Boolean);
    if (parts.length >= 2) {
      return parts.map((p) => ({ text: p, x: null, endX: null }));
    }
  }
  return [];
}

function detectSectionHeading(row) {
  const text = cleanText(row.text);
  if (!text) return null;

  if (NOTES_SECTION_REGEX.test(text)) return 'notes';
  if (text.length > 64) return null;
  if (extractTimeFromLine(text).time) return null;

  if (CAST_SECTION_REGEX.test(text)) return 'cast';
  if (SCENE_SECTION_REGEX.test(text)) return 'scenes';
  if (MIXED_SECTION_REGEX.test(text)) return 'mixed';
  if (IGNORE_SECTION_REGEX.test(text)) return 'ignore';
  return null;
}

function getRowAnyBoxes(row) {
  if (Array.isArray(row.colBoxes) && row.colBoxes.length >= 1) {
    return row.colBoxes
      .map((b) => ({
        text: cleanText(b.text),
        x: b.x,
        endX: b.endX,
      }))
      .filter((b) => b.text);
  }
  if (Array.isArray(row.columns) && row.columns.length >= 1) {
    return row.columns
      .map((c, idx) => ({
        text: cleanText(c),
        x: row.colXs?.[idx] ?? (idx === 0 ? row.x ?? null : null),
        endX: row.colXs?.[idx] ?? (idx === 0 ? row.x ?? null : null),
      }))
      .filter((b) => b.text);
  }
  const boxes = getRowCellBoxes(row);
  if (boxes.length > 0) return boxes;
  const text = cleanText(row.text);
  return text ? [{ text, x: typeof row.x === 'number' ? row.x : null, endX: typeof row.x === 'number' ? row.x : null }] : [];
}

/**
 * Merges a 2-line wrapped table header (e.g., row 1: "SHOOT DATE | PRIMARY LOCATION | GENERAL", row 2: "CALL")
 * into combined header cell boxes for detection.
 */
function tryMergeTwoLineHeader(row1, row2) {
  if (!row1 || !row2) return null;
  if (extractTimeFromLine(row1.text).time || extractTimeFromLine(row2.text).time) {
    return null;
  }
  if (parseDateToISO(row2.text)) return null;
  if (row1.text.length > 100 || row2.text.length > 100) return null;

  const boxes1 = getRowCellBoxes(row1);
  const boxes2 = getRowAnyBoxes(row2);
  if (boxes1.length < 2 || boxes2.length < 1) return null;

  const hasCoords = boxes1.every((b) => typeof b.x === 'number') && boxes2.every((b) => typeof b.x === 'number');
  if (!hasCoords) return null;

  const merged = boxes1.map((b) => ({ ...b }));
  let matchedCount = 0;

  for (const b2 of boxes2) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < merged.length; i += 1) {
      const dist = Math.abs(merged[i].x - b2.x);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1 && bestDist <= 65) {
      merged[bestIdx] = {
        text: `${merged[bestIdx].text} ${b2.text}`.trim(),
        x: Math.min(merged[bestIdx].x, b2.x),
        endX: Math.max(merged[bestIdx].endX ?? merged[bestIdx].x, b2.endX ?? b2.x),
      };
      matchedCount += 1;
    } else {
      merged.push({ ...b2 });
    }
  }

  if (matchedCount === 0) return null;
  merged.sort((a, b) => a.x - b.x);
  return merged;
}

function detectTableHeader(cellBoxes) {
  if (cellBoxes.length < 2) return null;
  const cells = cellBoxes.map((b) => b.text);

  const hasTimeCol = cells.some(
    (c) => SCENE_COL_TIME.test(cleanText(c)) || CAST_COL_TIME.test(cleanText(c))
  );
  const hasCategoryCol = cells.some((c) => /^category$/i.test(cleanText(c)));
  const hasEventCol = cells.some((c) => MIXED_HEADER_EVENT_COL.test(cleanText(c)));
  if (hasTimeCol && (hasCategoryCol || hasEventCol)) {
    return { kind: 'mixed', map: null };
  }

  let castNameIdx = -1;
  let castCharIdx = -1;
  let castTimeIdx = -1;
  let castFallbackTimeIdx = -1;
  let castHits = 0;

  let sceneNumIdx = -1;
  let sceneIeIdx = -1;
  let sceneDnIdx = -1;
  let sceneDescIdx = -1;
  let sceneTimeIdx = -1;
  let sceneHits = 0;

  let metaHits = 0;

  cells.forEach((rawCell, idx) => {
    const cell = cleanText(rawCell);
    if (CAST_COL_NAME.test(cell)) {
      if (castNameIdx === -1) castNameIdx = idx;
      castHits += 1;
    } else if (CAST_COL_CHAR.test(cell)) {
      if (castCharIdx === -1) castCharIdx = idx;
      castHits += 1;
    } else if (CAST_COL_PRIORITY_TIME.test(cell)) {
      if (castTimeIdx === -1) castTimeIdx = idx;
      if (sceneTimeIdx === -1) sceneTimeIdx = idx;
      castHits += 1;
      sceneHits += 1;
    } else if (CAST_COL_TIME.test(cell)) {
      if (castFallbackTimeIdx === -1) castFallbackTimeIdx = idx;
      if (sceneTimeIdx === -1) sceneTimeIdx = idx;
      castHits += 1;
      sceneHits += 1;
    } else if (SCENE_COL_NUM.test(cell)) {
      if (sceneNumIdx === -1) sceneNumIdx = idx;
      sceneHits += 1;
    } else if (SCENE_COL_IE.test(cell)) {
      if (sceneIeIdx === -1) sceneIeIdx = idx;
      sceneHits += 1;
    } else if (SCENE_COL_DN.test(cell)) {
      if (sceneDnIdx === -1) sceneDnIdx = idx;
      sceneHits += 1;
    } else if (SCENE_COL_DESC.test(cell)) {
      if (sceneDescIdx === -1) sceneDescIdx = idx;
      sceneHits += 1;
    } else if (SCENE_COL_TIME.test(cell)) {
      if (sceneTimeIdx === -1) sceneTimeIdx = idx;
      sceneHits += 1;
    } else if (TABLE_COL_META.test(cell)) {
      metaHits += 1;
    }
  });

  const resolvedCastTimeIdx = castTimeIdx !== -1 ? castTimeIdx : castFallbackTimeIdx;

  if ((castNameIdx !== -1 || castCharIdx !== -1) && castHits + metaHits >= 2) {
    return {
      kind: 'cast',
      map: {
        nameIdx: castNameIdx,
        charIdx: castCharIdx,
        timeIdx: resolvedCastTimeIdx,
        fallbackTimeIdx: castFallbackTimeIdx,
        totalCols: cells.length,
        headerBoxes: cellBoxes,
      },
    };
  }

  if ((sceneNumIdx !== -1 || sceneDescIdx !== -1) && sceneHits + metaHits >= 2) {
    return {
      kind: 'scenes',
      map: {
        numIdx: sceneNumIdx,
        ieIdx: sceneIeIdx,
        dnIdx: sceneDnIdx,
        descIdx: sceneDescIdx,
        timeIdx: sceneTimeIdx,
        totalCols: cells.length,
        headerBoxes: cellBoxes,
      },
    };
  }

  return null;
}

/**
 * Aligns a row's cellBoxes onto header column indices using X-coordinates so empty cells
 * in multi-column PDF tables never shift columns.
 */
function mapCellsToHeaderColumns(cellBoxes, headerBoxes, maxDist = 70) {
  if (
    !Array.isArray(headerBoxes) ||
    headerBoxes.length < 2 ||
    !headerBoxes.every((h) => typeof h.x === 'number') ||
    !cellBoxes.every((c) => typeof c.x === 'number')
  ) {
    return null;
  }

  const slots = new Array(headerBoxes.length).fill('');
  let assigned = 0;

  for (const cell of cellBoxes) {
    let bestIdx = -1;
    let bestDist = Infinity;

    for (let i = 0; i < headerBoxes.length; i += 1) {
      const h = headerBoxes[i];
      const hEnd = h.endX ?? h.x;
      const cEnd = cell.endX ?? cell.x;

      let dist = 0;
      if (cell.x > hEnd) dist = cell.x - hEnd;
      else if (cEnd < h.x) dist = h.x - cEnd;
      else dist = Math.abs(cell.x - h.x) * 0.25;

      const leftDist = Math.abs(cell.x - h.x);
      const score = Math.min(dist, leftDist);

      if (score < bestDist) {
        bestDist = score;
        bestIdx = i;
      }
    }

    if (bestIdx !== -1 && bestDist <= maxDist) {
      slots[bestIdx] = slots[bestIdx]
        ? `${slots[bestIdx]} ${cell.text}`.trim()
        : cell.text;
      assigned += 1;
    }
  }

  return assigned >= 1 ? slots : null;
}

// --- Scene parsers ---

function parseSlugline(line) {
  const { time, rest } = extractTimeFromLine(stripBullets(line));
  const slugMatch =
    rest.match(SLUGLINE_DOT_REGEX) || rest.match(SLUGLINE_NODOT_REGEX);
  if (!slugMatch) return null;

  const prefixText = rest.slice(0, slugMatch.index).trim();
  let headingKind = slugMatch[1].replace(/\s+/g, '').toUpperCase();
  if (headingKind === 'INT' || headingKind === 'EXT') {
    headingKind += '.';
  }
  let body = slugMatch[2].trim();

  let sceneNumber = '';
  if (prefixText) {
    const explicit = prefixText.match(EXPLICIT_SCENE_REGEX);
    if (explicit) {
      sceneNumber = explicit[1].toUpperCase();
    } else {
      const bareNum = prefixText.match(
        /^(?:[#\-–—|]*\s*)([A-Z]?\d{1,3}[A-Z]?)(?:[.):\-–—|\s]*)$/i
      );
      if (bareNum) {
        sceneNumber = bareNum[1].toUpperCase();
      } else {
        return null;
      }
    }
  }

  if (sceneNumber) {
    const escaped = sceneNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    body = body
      .replace(new RegExp(`(?:\\s+|\\s*[-–—|]\\s*)${escaped}\\.?$`, 'i'), '')
      .trim();
  }

  const description = cleanText(`${headingKind} ${body}`);
  if (description.length < headingKind.length + 2) return null;

  return { sceneNumber, description, time, isSlugline: true };
}

function parseExplicitSceneLine(line) {
  const clean = stripBullets(line);
  const sceneMatch = clean.match(EXPLICIT_SCENE_REGEX);
  if (!sceneMatch) return null;

  const sceneNumber = sceneMatch[1].toUpperCase();
  const withoutSceneTag = `${clean.slice(0, sceneMatch.index)} ${clean.slice(
    sceneMatch.index + sceneMatch[0].length
  )}`;
  const { time, rest } = extractTimeFromLine(withoutSceneTag);
  const description = cleanText(rest);

  if (description.length < 3) return null;
  if (/^(?:description|time|location|cast|notes|pages?|list|breakdown)$/i.test(description)) {
    return null;
  }

  return { sceneNumber, description, time, isSlugline: false };
}

function parseStandaloneSceneLabel(line) {
  const { time, rest } = extractTimeFromLine(stripBullets(line));
  const match = cleanText(rest).match(STANDALONE_SCENE_LABEL_REGEX);
  if (!match) return null;
  return { sceneNumber: match[1].toUpperCase(), time };
}

function parseTimeFirstSceneRow(line) {
  const match = stripBullets(line).match(TIME_FIRST_SCENE_REGEX);
  if (!match) return null;

  const time = parseSingleTime(match[1], false);
  const sceneNumber = match[2].toUpperCase();
  const description = cleanText(match[3]);

  if (!time || description.length < 3) return null;
  if (/^(?:mins?|minutes?|hrs?|hours?|pages?)\b/i.test(description)) return null;
  if (SCHEDULE_BREAK_REGEX.test(description)) return null;

  return { sceneNumber, description, time, isSlugline: false };
}

function isSceneNumberToken(str) {
  return /^(?:(?:scn?\.?|scene)\s*#?\s*)?[A-Z]?\d{1,3}[A-Z]?\.?$/i.test(str.trim());
}

function extractSceneNumToken(str) {
  const m = str
    .trim()
    .match(/^(?:(?:scn?\.?|scene)\s*#?\s*)?([A-Z]?\d{1,3}[A-Z]?)\.?$/i);
  return m ? m[1].toUpperCase() : '';
}

function composeSceneDescription(ie, desc, dn) {
  const cleanDesc = cleanText(desc);
  if (!cleanDesc) return '';
  let out = cleanDesc.replace(/^(INT|EXT)\s+(?=[A-Z0-9])/, '$1. ');
  const cleanIe = cleanText(ie).toUpperCase();
  if (cleanIe && /^(?:INT\.?|EXT\.?|INT\/EXT|I\/E)$/i.test(cleanIe) && !/^(?:INT|EXT|I\/E)\b/i.test(out)) {
    const normalizedIe = cleanIe === 'INT' || cleanIe === 'EXT' ? `${cleanIe}.` : cleanIe;
    out = `${normalizedIe} ${out}`;
  }
  const cleanDn = cleanText(dn).toUpperCase();
  if (cleanDn && /^(?:DAY|NIGHT|DAWN|DUSK|MORNING|EVENING|CONTINUOUS|D|N)$/i.test(cleanDn)) {
    const label = cleanDn === 'D' ? 'DAY' : cleanDn === 'N' ? 'NIGHT' : cleanDn;
    if (!new RegExp(`\\b${label}\\b`, 'i').test(out)) {
      out = `${out} - ${label}`;
    }
  }
  return out;
}

function parseSceneFromTable(cellBoxes, map) {
  if (cellBoxes.length < 2) return null;
  const cells = cellBoxes.map((b) => b.text);

  // 1. Prefer X-coordinate aligned columns (immune to blank cells in multi-column tables!)
  const aligned = map ? mapCellsToHeaderColumns(cellBoxes, map.headerBoxes) : null;
  const slotSource =
    aligned || (map && cells.length === map.totalCols ? cells : null);

  if (slotSource && map && map.descIdx >= 0) {
    const rawNum = map.numIdx >= 0 ? slotSource[map.numIdx] : '';
    const rawIe = map.ieIdx >= 0 ? slotSource[map.ieIdx] : '';
    const rawDn = map.dnIdx >= 0 ? slotSource[map.dnIdx] : '';
    const rawDesc = slotSource[map.descIdx] || '';
    const rawTime = map.timeIdx >= 0 ? slotSource[map.timeIdx] : '';

    const time =
      parseExactTime(rawTime, true) || extractTimeFromLine(rawTime).time;
    const sceneNumber = extractSceneNumToken(rawNum);
    const description = composeSceneDescription(rawIe, rawDesc, rawDn);

    if (description.length >= 3 && (sceneNumber || time)) {
      if (!SCHEDULE_BREAK_REGEX.test(description) && !isMetadataOrNoise(description)) {
        return { sceneNumber, description, time, isSlugline: false };
      }
    }
  }

  // 2. Flexible fallback when no coordinate alignment is available
  let time = '';
  let sceneNumber = '';
  const descParts = [];

  for (const cell of cells) {
    const exact = parseExactTime(cell, false);
    if (exact && !time) {
      time = exact;
      continue;
    }
    if (!sceneNumber && isSceneNumberToken(cell)) {
      sceneNumber = extractSceneNumToken(cell);
      continue;
    }
    if (!TABLE_COL_META.test(cell)) {
      const extracted = extractTimeFromLine(cell);
      if (extracted.time && !time) {
        time = extracted.time;
        if (extracted.rest) descParts.push(cleanText(extracted.rest));
      } else {
        descParts.push(cell);
      }
    }
  }

  const description = cleanText(descParts.join(' — '));
  if (description.length < 3) return null;
  if (!sceneNumber && !time) return null;
  if (SCHEDULE_BREAK_REGEX.test(description) || isMetadataOrNoise(description)) {
    return null;
  }

  return { sceneNumber, description, time, isSlugline: false };
}

function parseSceneInSectionLine(line) {
  const clean = stripBullets(line);
  if (isMetadataOrNoise(clean) || SCHEDULE_BREAK_REGEX.test(clean)) return null;
  const { time, rest } = extractTimeFromLine(clean);
  const numMatch = rest.match(
    /^(?:#?\s*)([A-Z]?\d{1,3}[A-Z]?)(?:[.):\-–—|]|\s+)\s*(.+)$/i
  );
  if (!numMatch) return null;
  const sceneNumber = numMatch[1].toUpperCase();
  const description = cleanText(numMatch[2]);
  if (description.length < 3) return null;
  if (!time && description.split(' ').length < 2) return null;
  if (/^(?:mins?|minutes?|hrs?|hours?|pages?)\b/i.test(description)) return null;
  return { sceneNumber, description, time, isSlugline: false };
}

// --- Cast parsers ---

function isLikelyPersonOrRole(str) {
  const clean = cleanText(str);
  if (clean.length < 2 || clean.length > 55) return false;
  if (!/[A-Z]/.test(clean)) return false;
  if (
    /\.$/.test(clean) &&
    !/\b(?:dr|mr|mrs|ms|jr|sr|st|lt|sgt|capt|prof)\.$|[A-Z]\.$/i.test(clean)
  ) {
    return false;
  }
  if (clean.includes(')') && !clean.includes('(')) return false;
  // Reject classic call-sheet status codes like SW, W, H, WF, SWF, H/W
  if (/^(?:SW|SWF|WF|W|H|F|D|N|OK|TBD|N\/A)$/i.test(clean)) return false;
  if (isMetadataOrNoise(clean)) return false;
  if (NON_CAST_PHRASE_REGEX.test(clean)) return false;
  if (SCRIPT_PAREN_MODIFIERS.test(clean)) return false;
  if (
    CAST_COL_NAME.test(clean) ||
    CAST_COL_CHAR.test(clean) ||
    CAST_COL_TIME.test(clean) ||
    TABLE_COL_META.test(clean)
  ) {
    return false;
  }
  if (/^\d+(?:\s+\d+)*$/.test(clean)) return false;
  if (clean.split(/\s+/).length > 6) return false;
  return true;
}

function stripCastPrefix(str) {
  return stripBullets(str)
    .replace(/^(?:cast\s+call\s*[:\-–—]?\s*|cast\s*[:\-–—]\s*)/i, '')
    .replace(/^(?:#?\d{1,3}[.):\-–—]?\s+|C\d{1,3}[.):\-–—]?\s+)/i, '')
    .trim();
}

function cleanCharacterRole(str) {
  return cleanText(String(str || '').replace(LOGISTICS_PAREN_REGEX, ''));
}

function isCastIdCell(str) {
  return /^#?(?:C?\d{1,3})\.?$/i.test(str.trim());
}

function parseCastCallCategoryRow(text, cells) {
  let callTime = '';
  let detailText = '';

  if (cells.length >= 2) {
    const tagIdx = cells.findIndex((c) => /^cast(?:\s+call)?$/i.test(cleanText(c)));
    if (tagIdx !== -1) {
      const others = cells.filter((_, i) => i !== tagIdx);
      const restParts = [];
      for (const part of others) {
        const exact = parseExactTime(part, false);
        if (exact && !callTime) {
          callTime = exact;
        } else {
          restParts.push(part);
        }
      }
      detailText = restParts.join(' — ');
    }
  }

  if (!detailText) {
    const inlineMatch = stripBullets(text).match(/^(.*?)\bCAST\s+CALL\b[\s:\-–—]*(.+)$/i);
    if (!inlineMatch) return null;
    callTime = extractTimeFromLine(inlineMatch[1]).time;
    detailText = inlineMatch[2].trim();
  }

  if (!detailText) return null;
  if (!callTime) {
    const extracted = extractTimeFromLine(detailText);
    callTime = extracted.time;
    detailText = extracted.rest;
  }

  const charLabelMatch = detailText.match(
    /^(.+?)\s*(?:[-–—|,:]\s*|\s+)(?:character|role)\s*:\s*(.+)$/i
  );
  if (charLabelMatch) {
    const name = cleanText(charLabelMatch[1]);
    const character = cleanCharacterRole(charLabelMatch[2]);
    if (isLikelyPersonOrRole(name) && isLikelyPersonOrRole(character)) {
      return { name, character, callTime };
    }
  }

  const cleanedDetail = cleanCharacterRole(detailText);
  const parsed = parseCastFromLine(cleanedDetail, true, false);
  if (parsed) {
    return {
      name: parsed.name,
      character: cleanCharacterRole(parsed.character),
      callTime: parsed.callTime || callTime,
    };
  }
  return null;
}

function parseCastFromTable(cellBoxes, map) {
  if (cellBoxes.length < 2) return null;
  const cells = cellBoxes.map((b) => b.text);

  // 1. Prefer X-coordinate aligned columns (handles blank cells and 5+ column call sheets!)
  const aligned = map ? mapCellsToHeaderColumns(cellBoxes, map.headerBoxes) : null;
  const slotSource =
    aligned || (map && cells.length === map.totalCols ? cells : null);

  if (slotSource && map && map.nameIdx >= 0 && map.charIdx >= 0) {
    const name = cleanText(stripCastPrefix(slotSource[map.nameIdx] || ''));
    const character = cleanCharacterRole(slotSource[map.charIdx] || '');
    const primaryTimeRaw = map.timeIdx >= 0 ? slotSource[map.timeIdx] || '' : '';
    const fallbackTimeRaw =
      map.fallbackTimeIdx >= 0 ? slotSource[map.fallbackTimeIdx] || '' : '';
    const callTime =
      parseExactTime(primaryTimeRaw, true) ||
      extractTimeFromLine(primaryTimeRaw).time ||
      parseExactTime(fallbackTimeRaw, true) ||
      extractTimeFromLine(fallbackTimeRaw).time;

    const validName = name && isLikelyPersonOrRole(name);
    const validChar = character && isLikelyPersonOrRole(character);
    if (validName && validChar) return { name, character, callTime };
    if (validName && !character && callTime) return { name, character: '', callTime };
    if (validChar && !name && callTime) return { name: '', character, callTime };
  }

  // 2. Flexible extraction (never drops unmapped columns)
  let callTime = '';
  const textCols = [];
  for (const rawCell of cells) {
    const cell = cleanText(rawCell);
    if (!cell) continue;
    if (/^cast(?:\s+call)?$/i.test(cell)) continue;
    if (/^(?:SW|SWF|WF|W|H|F|OK|TBD|N\/A)$/i.test(cell)) continue;

    const exact = parseExactTime(cell, false);
    if (exact) {
      if (!callTime) callTime = exact;
      continue;
    }

    if (isCastIdCell(cell) && textCols.length === 0) continue;

    const extracted = extractTimeFromLine(cell);
    if (extracted.time && !callTime) {
      callTime = extracted.time;
      const cleanedRest = cleanText(extracted.rest);
      if (cleanedRest) textCols.push(cleanedRest);
    } else {
      textCols.push(cell);
    }
  }

  if (textCols.length >= 2) {
    const first = cleanText(stripCastPrefix(textCols[0]));
    const second = cleanCharacterRole(textCols[1]);
    if (!isLikelyPersonOrRole(first) || !isLikelyPersonOrRole(second)) return null;

    const charFirst =
      map && map.charIdx >= 0 && map.nameIdx >= 0 && map.charIdx < map.nameIdx;
    return charFirst
      ? { name: second, character: first, callTime }
      : { name: first, character: second, callTime };
  }

  if (textCols.length === 1 && callTime) {
    const only = cleanText(stripCastPrefix(textCols[0]));
    if (isLikelyPersonOrRole(only) && only.split(/\s+/).length <= 4) {
      return { name: only, character: '', callTime };
    }
  }

  return null;
}

function parseCastFromLine(rawText, inCastSection, charFirst = false) {
  const text = stripBullets(String(rawText || '').replace(/\s+/g, ' ').trim());
  if (text.length < 4) return null;

  const hasExplicitCastTag = /^cast\s*[:\-–—]\s*/i.test(text);
  if (!hasExplicitCastTag && (isMetadataOrNoise(text) || NON_CAST_PHRASE_REGEX.test(text))) {
    return null;
  }

  const { time: callTime, rest } = extractTimeFromLine(text);
  const cleaned = stripCastPrefix(cleanText(rest));
  if (!cleaned) return null;

  // 0. "Actor Name — Character: Role"
  const charLabelMatch = cleaned.match(
    /^(.+?)\s*(?:[-–—|,:]\s*|\s+)(?:character|role)\s*:\s*(.+)$/i
  );
  if (charLabelMatch) {
    const name = cleanText(charLabelMatch[1]);
    const character = cleanCharacterRole(charLabelMatch[2]);
    if (isLikelyPersonOrRole(name) && isLikelyPersonOrRole(character)) {
      return { name, character, callTime };
    }
  }

  // 1. "Actor Name as Character"
  const asMatch = cleaned.match(/^(.+?)\s+as\s+(.+)$/i);
  if (asMatch) {
    const name = cleanText(asMatch[1]);
    const character = cleanCharacterRole(asMatch[2]);
    if (
      isLikelyPersonOrRole(name) &&
      isLikelyPersonOrRole(character) &&
      name.split(/\s+/).length <= 4 &&
      character.split(/\s+/).length <= 4
    ) {
      return { name, character, callTime };
    }
  }

  // 2. "Actor Name (Character)"
  const parenMatch = cleaned.match(/^(.+?)\s*\(([^()]{2,40})\)$/);
  if (parenMatch) {
    const first = cleanText(parenMatch[1]);
    const second = cleanText(parenMatch[2]);
    if (
      isLikelyPersonOrRole(first) &&
      isLikelyPersonOrRole(second) &&
      !SCRIPT_PAREN_MODIFIERS.test(second) &&
      first.split(/\s+/).length <= 4 &&
      second.split(/\s+/).length <= 4
    ) {
      return charFirst
        ? { name: second, character: first, callTime }
        : { name: first, character: second, callTime };
    }
  }

  // 3. Pipe-delimited rows
  if (text.includes('|')) {
    const parts = text
      .split(/\s*\|\s*/)
      .map(cleanText)
      .filter(Boolean)
      .map((p) => ({ text: p, x: null, endX: null }));
    if (parts.length >= 2 && (inCastSection || callTime)) {
      return parseCastFromTable(
        parts,
        charFirst ? { charIdx: 0, nameIdx: 1, timeIdx: -1, totalCols: 0 } : null
      );
    }
  }

  // 4. Hyphen/colon/dash delimiters (in cast section, explicit Cast: tag, or with time)
  const sepParts = cleaned
    .split(/\s+(?:[-–—·])\s+|\s*[:—–]\s*/)
    .map(cleanText)
    .filter(Boolean);

  if (sepParts.length >= 2 && (inCastSection || hasExplicitCastTag || callTime)) {
    const first = sepParts[0];
    const second = cleanCharacterRole(sepParts[1]);
    if (
      isLikelyPersonOrRole(first) &&
      isLikelyPersonOrRole(second) &&
      first.split(/\s+/).length <= 4 &&
      second.split(/\s+/).length <= 4
    ) {
      return charFirst
        ? { name: second, character: first, callTime }
        : { name: first, character: second, callTime };
    }
  }

  // 5. Time + single person name
  if (
    (inCastSection || hasExplicitCastTag) &&
    callTime &&
    isLikelyPersonOrRole(cleaned) &&
    cleaned.split(/\s+/).length <= 4
  ) {
    return { name: cleaned, character: '', callTime };
  }

  return null;
}

// --- Multi-line continuation detection ---

function isSceneContinuationLine(row, cellBoxes, lastScene, lastSceneDescX) {
  if (!lastScene) return false;
  const text = row.text;
  if (!text || text.length < 2 || text.length > 130) return false;
  if (cellBoxes.length >= 2) return false;
  if (extractTimeFromLine(text).time) return false;
  if (PAGE_FOOTER_REGEX.test(text) || INLINE_NOTE_START_REGEX.test(text)) return false;
  if (NON_CAST_PHRASE_REGEX.test(text)) return false;
  if (/^[A-Z0-9\s\-–—]+$/.test(text) && text.length >= 4) return false;

  const hasUnclosedParen =
    (lastScene.description.match(/\(/g) || []).length >
    (lastScene.description.match(/\)/g) || []).length;
  const startsLowercase = /^[a-z]/.test(text);
  const alignedWithDescCol =
    typeof row.x === 'number' &&
    typeof lastSceneDescX === 'number' &&
    lastSceneDescX > 100 &&
    row.x >= lastSceneDescX - 18;

  return hasUnclosedParen || startsLowercase || alignedWithDescCol;
}

// --- Screenplay speaking-character fallback ---

function toTitleCase(str) {
  return str
    .toLowerCase()
    .replace(/(?:^|[\s\-'])\S/g, (ch) => ch.toUpperCase());
}

function extractScreenplayCharacters(rows) {
  const counts = new Map();

  for (let i = 0; i < rows.length - 1; i += 1) {
    const raw = (rows[i].text || '').trim();
    if (!raw || raw.length < 2 || raw.length > 36) continue;

    const stripped = raw
      .replace(
        /\s*\((?:V\.?O\.?|O\.?S\.?|O\.?C\.?|CONT'?D|CONT\.?|FILTERED|ON PHONE)\)\s*$/i,
        ''
      )
      .trim();

    if (!stripped || stripped.length < 2 || stripped.length > 26) continue;
    if (!/^[A-Z][A-Z\s'.\-]+$/.test(stripped)) continue;
    if (stripped.endsWith(':') || stripped.endsWith('.')) continue;

    const words = stripped.split(/\s+/);
    if (words.length > 3) continue;
    if (SCRIPT_DIRECTIVES.has(stripped)) continue;
    if (SLUGLINE_DOT_REGEX.test(raw) || SLUGLINE_NODOT_REGEX.test(raw)) continue;
    if (EXPLICIT_SCENE_REGEX.test(raw)) continue;
    if (NON_CAST_PHRASE_REGEX.test(stripped) || METADATA_PREFIX_REGEX.test(stripped)) {
      continue;
    }

    let nextText = '';
    for (let j = i + 1; j < Math.min(i + 3, rows.length); j += 1) {
      const candidate = (rows[j].text || '').trim();
      if (candidate) {
        nextText = candidate;
        break;
      }
    }
    if (!nextText || !/[a-z]/.test(nextText)) continue;
    if (SLUGLINE_DOT_REGEX.test(nextText) || SLUGLINE_NODOT_REGEX.test(nextText)) {
      continue;
    }

    counts.set(stripped, (counts.get(stripped) || 0) + 1);
  }

  return Array.from(counts.keys()).map((nameUpper) => ({
    id: createId('cast-pdf'),
    name: '',
    character: toTitleCase(nameUpper),
    callTime: '',
  }));
}

// --- Smart cross-section deduplication ---

function deduplicateScenes(rawScenes) {
  const result = [];
  const byNumAndTime = new Map();
  const byDesc = new Map();

  for (const scene of rawScenes) {
    const normNum = (scene.sceneNumber || '').toUpperCase();
    const normTime = scene.time || '';
    const normDesc = scene.description.toLowerCase().replace(/\s+/g, ' ').trim();

    let existing = null;
    if (normNum) {
      const key = `${normNum}|${normTime}`;
      if (byNumAndTime.has(key)) existing = byNumAndTime.get(key);
    }
    if (!existing && byDesc.has(normDesc)) {
      existing = byDesc.get(normDesc);
    }

    if (existing) {
      if (scene.description.length > existing.description.length) {
        existing.description = scene.description;
      }
      if (!existing.time && scene.time) existing.time = scene.time;
      if (!existing.sceneNumber && scene.sceneNumber) {
        existing.sceneNumber = scene.sceneNumber;
      }
      continue;
    }

    const entry = { ...scene };
    result.push(entry);
    if (normNum) byNumAndTime.set(`${normNum}|${normTime}`, entry);
    byDesc.set(normDesc, entry);
  }

  return result;
}

function deduplicateCast(rawCast) {
  const result = [];

  for (const member of rawCast) {
    const normName = (member.name || '').toLowerCase().trim();
    const normChar = (member.character || '').toLowerCase().trim();
    const normTime = member.callTime || '';

    const existing = result.find((e) => {
      const eName = (e.name || '').toLowerCase().trim();
      const eChar = (e.character || '').toLowerCase().trim();
      const sameTime = !normTime || !e.callTime || e.callTime === normTime;
      if (!sameTime) return false;

      if (normName && eName && normName === eName) return true;
      if (normChar && eChar && normChar === eChar && (!normName || !eName)) return true;
      return false;
    });

    if (existing) {
      if (!existing.name && member.name) existing.name = member.name;
      if (!existing.character && member.character) {
        existing.character = member.character;
      } else if (
        existing.character &&
        member.character &&
        member.character.length > existing.character.length &&
        !LOGISTICS_PAREN_REGEX.test(member.character)
      ) {
        existing.character = member.character;
      }
      if (!existing.callTime && member.callTime) existing.callTime = member.callTime;
      continue;
    }

    result.push({ ...member });
  }

  return result;
}

function normalizeRow(rawRow) {
  if (typeof rawRow === 'string') {
    const text = rawRow.replace(/\s+/g, ' ').trim();
    return { text, columns: [text], x: 0, colXs: [], colBoxes: [] };
  }
  return {
    text: String(rawRow?.text || '').replace(/\s+/g, ' ').trim(),
    columns: Array.isArray(rawRow?.columns) ? rawRow.columns : [],
    x: typeof rawRow?.x === 'number' ? rawRow.x : 0,
    colXs: Array.isArray(rawRow?.colXs) ? rawRow.colXs : [],
    colBoxes: Array.isArray(rawRow?.colBoxes) ? rawRow.colBoxes : [],
  };
}

const MONTH_MAP = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const SHOOT_DATE_HDR =
  /^(?:shoot(?:ing)?\s+date|date\s+of\s+shoot|filming\s+date|day\s*(?:&|and|\/)\s*date|date|day\s+date)$/i;
const SHOOT_LOC_HDR =
  /^(?:primary\s+location|main\s+location|shoot(?:ing)?\s+location|set\s*(?:\/|&)?\s*location|location(?:\(s\)|s)?|venue|address(?:\s*\/\s*location)?|basecamp(?:\s+location)?)$/i;
const SHOOT_CALL_HDR =
  /^(?:general\s+call(?:\s+time)?|gen\.?\s+call(?:\s+time)?|crew\s+call(?:\s+time)?|unit\s+call(?:\s+time)?|basecamp\s+call(?:\s+time)?|call\s+time)$/i;
const SHOOT_STRONG_CALL_HDR =
  /^(?:general\s+call(?:\s+time)?|gen\.?\s+call(?:\s+time)?|crew\s+call(?:\s+time)?|unit\s+call(?:\s+time)?|basecamp\s+call(?:\s+time)?)$/i;

const NEXT_META_LABEL_LOOKAHEAD =
  '(?=\\s+(?:shoot(?:ing)?\\s+date|date\\s+of\\s+shoot|filming\\s+date|day\\s*(?:&|and|\\/)\\s*date|date|primary\\s+location|main\\s+location|shoot(?:ing)?\\s+location|set\\s+location|location|venue|address|general\\s+call(?:\\s+time)?|gen\\.?\\s+call|crew\\s+call|unit\\s+call|call\\s+time|email|phone|tel|director|producer)\\s*[:\\-–—]|$)';

const INLINE_DATE_REGEX = new RegExp(
  `(?:^|[\\s|•·])(?:shoot(?:ing)?\\s+date|date\\s+of\\s+shoot|filming\\s+date|day\\s*(?:&|and|\\/)\\s*date|date)\\s*[:\\-–—]\\s*([^|\\t]+?)${NEXT_META_LABEL_LOOKAHEAD}`,
  'i'
);
const INLINE_GENERAL_CALL_REGEX = new RegExp(
  `(?:^|[\\s|•·])(?:general\\s+call(?:\\s+time)?|gen\\.?\\s+call(?:\\s+time)?|crew\\s+call(?:\\s+time)?|unit\\s+call(?:\\s+time)?|basecamp\\s+call(?:\\s+time)?)\\s*[:\\-–—]\\s*([^|\\t]+?)${NEXT_META_LABEL_LOOKAHEAD}`,
  'i'
);
const INLINE_LOCATION_REGEX = new RegExp(
  `(?:^|[\\s|•·])(?:primary\\s+location|main\\s+location|shoot(?:ing)?\\s+location|set\\s*(?:\\/|&)?\\s*location|location|venue|address)\\s*[:\\-–—]\\s*([^|\\t]+?)${NEXT_META_LABEL_LOOKAHEAD}`,
  'i'
);

function toValidISO(year, month, day) {
  if (
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    year < 1900 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return '';
  }
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return '';
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function extractDateWithRemainder(str) {
  const text = String(str || '').trim();
  if (!text) return { date: '', rest: '' };

  const stripMatch = (m, iso) => {
    const before = text.slice(0, m.index).replace(/\b(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday)[.,]?\s*$/i, '');
    const after = text.slice(m.index + m[0].length);
    return {
      date: iso,
      rest: `${before} ${after}`.replace(/\s+/g, ' ').trim(),
    };
  };

  // 1. ISO: 2026-12-18 or 2026/12/18
  const isoMatch = text.match(/\b(20\d{2}|19\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (isoMatch) {
    const valid = toValidISO(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    if (valid) return stripMatch(isoMatch, valid);
  }

  // 2. Month name first: "December 18, 2026", "Mon, Dec 18, 2026", "Dec 18th 2026"
  const monthFirst = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2}|19\d{2})\b/i
  );
  if (monthFirst) {
    const month = MONTH_MAP[monthFirst[1].toLowerCase()];
    const valid = toValidISO(Number(monthFirst[3]), month, Number(monthFirst[2]));
    if (valid) return stripMatch(monthFirst, valid);
  }

  // 3. Day first with month name: "18 December 2026", "18th Dec, 2026"
  const dayFirst = text.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?,?\s+(20\d{2}|19\d{2})\b/i
  );
  if (dayFirst) {
    const month = MONTH_MAP[dayFirst[2].toLowerCase()];
    const valid = toValidISO(Number(dayFirst[3]), month, Number(dayFirst[1]));
    if (valid) return stripMatch(dayFirst, valid);
  }

  // 4. Numeric DD-MM-YYYY / DD/MM/YYYY / MM/DD/YYYY (supports 2-digit or 4-digit year)
  const numMatch = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|19\d{2}|\d{2})\b/);
  if (numMatch) {
    const p1 = Number(numMatch[1]);
    const p2 = Number(numMatch[2]);
    let year = Number(numMatch[3]);
    if (year < 100) year += 2000;

    if (p1 > 12) {
      const valid = toValidISO(year, p2, p1);
      if (valid) return stripMatch(numMatch, valid);
    } else if (p2 > 12) {
      const valid = toValidISO(year, p1, p2);
      if (valid) return stripMatch(numMatch, valid);
    } else {
      const valid = toValidISO(year, p2, p1) || toValidISO(year, p1, p2);
      if (valid) return stripMatch(numMatch, valid);
    }
  }

  return { date: '', rest: text };
}

export function parseDateToISO(str) {
  return extractDateWithRemainder(str).date;
}

const BARE_HEADER_FRAGMENT_REGEX =
  /^(?:call|time|date|general|primary|main|shoot|shooting|crew|unit|sheet|location|venue|address|category|details?|info|day)$/i;

function isShootDayHeaderContinuationRow(row) {
  if (!row || !row.text) return false;
  if (extractTimeFromLine(row.text).time || parseDateToISO(row.text)) return false;
  const boxes = getRowAnyBoxes(row);
  if (boxes.length === 0) return false;
  return boxes.every((b) =>
    b.text
      .split(/\s+/)
      .every((w) => BARE_HEADER_FRAGMENT_REGEX.test(cleanText(w)))
  );
}

function cleanLocationValue(val) {
  const cleaned = cleanText(
    String(val || '')
      .replace(
        /\s*(?:[|•·]\s*|\s{2,})(?:general\s+call|crew\s+call|unit\s+call|date|shoot\s+date|email|phone|director|producer)\b.*$/i,
        ''
      )
      .trim()
  );
  if (!cleaned || cleaned.length < 2) return '';
  if (EMAIL_OR_URL_REGEX.test(cleaned) || PHONE_REGEX.test(cleaned)) return '';
  if (parseExactTime(cleaned, false)) return '';
  if (
    BARE_HEADER_FRAGMENT_REGEX.test(cleaned) ||
    SHOOT_LOC_HDR.test(cleaned) ||
    SHOOT_DATE_HDR.test(cleaned) ||
    SHOOT_CALL_HDR.test(cleaned)
  ) {
    return '';
  }
  return cleaned;
}

function classifyShootDayHeaderBoxes(headerBoxes) {
  let dateIdx = -1;
  let locIdx = -1;
  let callIdx = -1;
  let hits = 0;
  let hasStrongCall = false;

  headerBoxes.forEach((box, idx) => {
    const label = cleanText(box.text);
    if (SHOOT_DATE_HDR.test(label)) {
      if (dateIdx === -1) dateIdx = idx;
      hits += 1;
    } else if (SHOOT_LOC_HDR.test(label)) {
      if (locIdx === -1) locIdx = idx;
      hits += 1;
    } else if (SHOOT_CALL_HDR.test(label)) {
      if (callIdx === -1) callIdx = idx;
      if (SHOOT_STRONG_CALL_HDR.test(label)) hasStrongCall = true;
      hits += 1;
    }
  });

  return { dateIdx, locIdx, callIdx, hits, hasStrongCall };
}

/**
 * Extracts Shoot Day metadata (date, location, generalCallTime) from reconstructed PDF rows.
 */
function extractShootDayFromRows(rows) {
  let date = '';
  let location = '';
  let generalCallTime = '';

  // Pass 1: Stacked column headers + value row(s)
  // Supports 1-line & 2-line headers, single-box GENERAL CALL cards, merged value cells, and wrapped locations
  const scanLimit = Math.min(rows.length, 30);
  for (let i = 0; i < scanLimit - 1; i += 1) {
    let headerBoxes = getRowCellBoxes(rows[i]);
    let headerSpan = 1;

    let classified = classifyShootDayHeaderBoxes(headerBoxes);

    // Always check if rows[i + 1] is a wrapped 2nd line of this Shoot Day header
    // (e.g., Row 1: "SHOOT DATE | PRIMARY LOCATION | GENERAL", Row 2: "CALL")
    if (i + 2 < rows.length && headerBoxes.length >= 2) {
      const merged = tryMergeTwoLineHeader(rows[i], rows[i + 1]);
      if (merged) {
        const mergedClassified = classifyShootDayHeaderBoxes(merged);
        if (
          mergedClassified.hits > classified.hits ||
          (classified.hits >= 1 && isShootDayHeaderContinuationRow(rows[i + 1]))
        ) {
          headerBoxes = merged;
          classified = mergedClassified;
          headerSpan = 2;
        }
      } else if (classified.hits >= 2 && isShootDayHeaderContinuationRow(rows[i + 1])) {
        headerSpan = 2;
      }
    }

    const valueRowIdx = i + headerSpan;
    if (valueRowIdx >= rows.length) continue;

    // Handle single-line merged header text like "SHOOT DATE PRIMARY LOCATION GENERAL CALL"
    const mergedHeaderHit =
      classified.hits < 2 &&
      /\b(?:shoot(?:ing)?\s+date|date)\b/i.test(rows[i].text) &&
      /\b(?:location|venue|address)\b/i.test(rows[i].text) &&
      /\b(?:general\s+call|crew\s+call|unit\s+call|call\s+time)\b/i.test(rows[i].text);

    if (classified.hits >= 2 || (classified.hits === 1 && classified.hasStrongCall && headerBoxes.length >= 1) || mergedHeaderHit) {
      const valueRow = rows[valueRowIdx];
      const valueBoxes = getRowAnyBoxes(valueRow);
      const { dateIdx, locIdx, callIdx } = classified;

      if (classified.hits >= 2) {
        const hadLocationBefore = Boolean(location);
        const applyAlignedSlots = (slots) => {
          if (!slots) return;
          if (!date && dateIdx >= 0 && slots[dateIdx]) {
            date = parseDateToISO(slots[dateIdx]);
          }
          if (!generalCallTime && callIdx >= 0 && slots[callIdx]) {
            generalCallTime =
              parseExactTime(slots[callIdx], true) ||
              extractTimeFromLine(slots[callIdx]).time;
          }
          if (!location && locIdx >= 0 && slots[locIdx]) {
            const afterTime = extractTimeFromLine(slots[locIdx]);
            if (afterTime.time && !generalCallTime) {
              generalCallTime = afterTime.time;
            }
            const afterDate = extractDateWithRemainder(afterTime.rest);
            if (afterDate.date && !date) {
              date = afterDate.date;
            }
            const rawLoc = afterDate.rest.trim();
            const cleanedLoc = cleanLocationValue(rawLoc);
            if (cleanedLoc) {
              location = rawLoc.endsWith(',') ? `${cleanedLoc},` : cleanedLoc;
            }
          }
        };

        const aligned =
          mapCellsToHeaderColumns(valueBoxes, headerBoxes, 125) ||
          (valueBoxes.length === headerBoxes.length
            ? valueBoxes.map((b) => b.text)
            : null);

        applyAlignedSlots(aligned);

        // Handle split-baseline value rows (e.g., larger-font time or location sitting on rows[valueRowIdx + 1])
        let lastConsumedRowIdx = valueRowIdx;
        const missingExpected =
          (!date && dateIdx >= 0) ||
          (!generalCallTime && callIdx >= 0) ||
          (!location && locIdx >= 0);

        if (missingExpected && valueRowIdx + 1 < rows.length) {
          const splitRow = rows[valueRowIdx + 1];
          const splitBoxes = getRowAnyBoxes(splitRow);
          const isStop =
            Boolean(detectSectionHeading(splitRow)) ||
            Boolean(detectTableHeader(getRowCellBoxes(splitRow))) ||
            PAGE_FOOTER_REGEX.test(splitRow.text);
          if (!isStop && splitBoxes.length > 0) {
            const splitAligned = mapCellsToHeaderColumns(splitBoxes, headerBoxes, 125);
            if (splitAligned) {
              const beforeKey = `${date}|${location}|${generalCallTime}`;
              applyAlignedSlots(splitAligned);
              if (`${date}|${location}|${generalCallTime}` !== beforeKey) {
                lastConsumedRowIdx = valueRowIdx + 1;
              }
            }
          }
        }

        // Fallback if cells merged on valueRow so some expected Shoot Day field is still blank
        if ((!date && dateIdx >= 0) || (!generalCallTime && callIdx >= 0) || (!location && locIdx >= 0)) {
          const afterTime = extractTimeFromLine(valueRow.text);
          if (!generalCallTime && callIdx >= 0 && afterTime.time) {
            generalCallTime = afterTime.time;
          }
          const afterDate = extractDateWithRemainder(afterTime.rest);
          if (!date && dateIdx >= 0 && afterDate.date) {
            date = afterDate.date;
          }
          if (!location && locIdx >= 0) {
            const candidate = cleanLocationValue(afterDate.rest);
            if (candidate) location = candidate;
          }
        }

        // Stitch wrapped 2nd line of a long Location cell if present right below
        const contRowIdx = lastConsumedRowIdx + 1;
        if (!hadLocationBefore && location && locIdx >= 0 && contRowIdx < rows.length) {
          const nextRow = rows[contRowIdx];
          const nextBoxes = getRowCellBoxes(nextRow);
          const locHeaderX = headerBoxes[locIdx]?.x;
          const isNextSection =
            Boolean(detectSectionHeading(nextRow)) ||
            Boolean(detectTableHeader(nextBoxes)) ||
            PAGE_FOOTER_REGEX.test(nextRow.text);
          const hasTimeOrDate =
            Boolean(extractTimeFromLine(nextRow.text).time) ||
            Boolean(parseDateToISO(nextRow.text));
          const alignedUnderLoc =
            typeof locHeaderX === 'number' &&
            nextBoxes.length <= 1 &&
            Math.abs(nextRow.x - locHeaderX) <= 60;

          if (
            !isNextSection &&
            !hasTimeOrDate &&
            nextRow.text.length >= 2 &&
            nextRow.text.length <= 80 &&
            alignedUnderLoc &&
            !BARE_HEADER_FRAGMENT_REGEX.test(nextRow.text) &&
            !/^[A-Z0-9\s\-–—]+$/.test(nextRow.text)
          ) {
            location = cleanText(`${location} ${nextRow.text}`);
          } else {
            location = cleanText(location);
          }
        } else if (location) {
          location = cleanText(location);
        }

        i = lastConsumedRowIdx;
      } else if (mergedHeaderHit) {
        const afterTime = extractTimeFromLine(valueRow.text);
        if (!generalCallTime && afterTime.time) generalCallTime = afterTime.time;
        const afterDate = extractDateWithRemainder(afterTime.rest);
        if (!date && afterDate.date) date = afterDate.date;
        if (!location) {
          const candidate = cleanLocationValue(afterDate.rest);
          if (candidate) location = candidate;
        }
      } else if (classified.hasStrongCall && callIdx >= 0) {
        // Single-box GENERAL CALL header (e.g. exported call sheet: "CALL SHEET | GENERAL CALL" above "Mon, Dec 14, 2026 | 6:30 AM")
        const aligned =
          mapCellsToHeaderColumns(valueBoxes, headerBoxes, 125) ||
          (valueBoxes.length === headerBoxes.length
            ? valueBoxes.map((b) => b.text)
            : null);
        const callRaw = aligned?.[callIdx] || valueRow.text;
        const foundTime =
          parseExactTime(callRaw, true) || extractTimeFromLine(callRaw).time;
        if (!generalCallTime && foundTime) generalCallTime = foundTime;
      }
    }
  }

  // Pass 2: Inline "Label: Value" (works both at start of cell AND mid-line!)
  for (let i = 0; i < Math.min(rows.length, 45); i += 1) {
    const row = rows[i];
    if (PAGE_FOOTER_REGEX.test(row.text)) continue;

    const boxes = getRowCellBoxes(row);
    const candidates =
      boxes.length >= 2 ? [...boxes.map((b) => b.text), row.text] : [row.text];

    for (const rawCandidate of candidates) {
      const text = stripBullets(rawCandidate);
      if (!date) {
        const m = text.match(INLINE_DATE_REGEX);
        if (m) date = parseDateToISO(m[1]);
      }
      if (!generalCallTime) {
        const m = text.match(INLINE_GENERAL_CALL_REGEX);
        if (m) {
          generalCallTime =
            parseExactTime(m[1], true) || extractTimeFromLine(m[1]).time;
        }
      }
      if (!location) {
        const m = text.match(INLINE_LOCATION_REGEX);
        if (m) {
          const loc = cleanLocationValue(m[1]);
          if (loc) location = loc;
        }
      }
    }

    if (date && location && generalCallTime) break;
  }

  // Pass 3: Fallbacks (General/Crew Call schedule row & top-of-page unambiguous date)
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (/\b(?:general\s+call|crew\s+call|unit\s+call)\b/i.test(row.text)) {
      if (!generalCallTime) {
        const { time } = extractTimeFromLine(row.text);
        if (time) generalCallTime = time;
      }
      if (!location) {
        const locMatch = row.text.match(
          /(?:check[\-\s]?in|report\s+to|crew\s+call|general\s+call)\s*(?:[-–—:]\s*|\bat\s+)(.+)$/i
        );
        if (locMatch) {
          const candidate = cleanLocationValue(locMatch[1]);
          if (candidate && !/^all\s+crew/i.test(candidate)) {
            location = candidate;
          }
        }
      }
    }
  }

  if (!date) {
    for (let i = 0; i < Math.min(rows.length, 15); i += 1) {
      if (PAGE_FOOTER_REGEX.test(rows[i].text)) continue;
      const found = parseDateToISO(rows[i].text);
      if (found) {
        date = found;
        break;
      }
    }
  }

  return { date, location, generalCallTime };
}

/**
 * Unified single-pass parser extracting shootDay, scenes, and cast from reconstructed PDF rows.
 */
export function detectCallSheetFromRows(rawRows = []) {
  const rows = rawRows.map(normalizeRow);
  const shootDay = extractShootDayFromRows(rows);
  const rawScenes = [];
  const rawCast = [];
  const noteLines = [];

  let section = 'unknown'; // 'unknown' | 'scenes' | 'cast' | 'mixed' | 'notes' | 'ignore'
  let sceneColMap = null;
  let castColMap = null;
  let sluglineCount = 0;

  let lastScene = null;
  let lastSceneDescX = null;
  let pendingSceneLabel = null;

  const appendNoteLine = (rawLine, forceNew = false) => {
    const hasBullet = /^[\s•▪▸►◦●○■□→➤✓✔*\-–—]+(?=\s*\S)/.test(rawLine) || /^\s*\d+[.)]\s+/.test(rawLine);
    const cleaned = stripBullets(rawLine)
      .replace(/^[\-–—]\s+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return;
    if (
      forceNew ||
      hasBullet ||
      noteLines.length === 0 ||
      /[.!?]$/.test(noteLines[noteLines.length - 1])
    ) {
      noteLines.push(cleaned);
    } else {
      noteLines[noteLines.length - 1] = `${noteLines[noteLines.length - 1]} ${cleaned}`;
    }
  };

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const text = row.text;
    if (text.length < 2) continue;

    if (PAGE_FOOTER_REGEX.test(text)) {
      lastScene = null;
      pendingSceneLabel = null;
      continue;
    }

    // 1. Inline note blocks (e.g. "Production Note: All cast and crew...")
    const inlineNoteMatch = stripBullets(text).match(INLINE_NOTE_START_REGEX);
    if (inlineNoteMatch) {
      section = 'notes';
      sceneColMap = null;
      castColMap = null;
      lastScene = null;
      pendingSceneLabel = null;
      if (inlineNoteMatch[1] && inlineNoteMatch[1].trim()) {
        appendNoteLine(inlineNoteMatch[1], true);
      }
      continue;
    }

    // 2. Section headings
    const heading = detectSectionHeading(row);
    if (heading) {
      section = heading;
      if (heading !== 'scenes') sceneColMap = null;
      if (heading !== 'cast') castColMap = null;
      lastScene = null;
      pendingSceneLabel = null;
      continue;
    }

    // Collect lines inside a Notes section until the next section/table header
    if (section === 'notes') {
      const candidateBoxes = getRowCellBoxes(row);
      const nextHeader = detectTableHeader(candidateBoxes);
      if (nextHeader) {
        section = nextHeader.kind;
        if (nextHeader.kind === 'scenes') {
          sceneColMap = nextHeader.map;
          castColMap = null;
        } else if (nextHeader.kind === 'cast') {
          castColMap = nextHeader.map;
          sceneColMap = null;
        }
        continue;
      }
      appendNoteLine(text, false);
      continue;
    }

    // 2. Single-line or 2-line wrapped table headers
    const cellBoxes = getRowCellBoxes(row);
    const cells = cellBoxes.map((b) => b.text);
    let header = detectTableHeader(cellBoxes);

    if (i + 1 < rows.length) {
      const nextBoxes = getRowCellBoxes(rows[i + 1]);
      const nextIsAlsoHeaderLike =
        !extractTimeFromLine(rows[i + 1].text).time &&
        nextBoxes.length >= 1 &&
        nextBoxes.every(
          (b) =>
            SCENE_COL_NUM.test(b.text) ||
            SCENE_COL_DESC.test(b.text) ||
            SCENE_COL_TIME.test(b.text) ||
            SCENE_COL_IE.test(b.text) ||
            SCENE_COL_DN.test(b.text) ||
            CAST_COL_NAME.test(b.text) ||
            CAST_COL_CHAR.test(b.text) ||
            CAST_COL_TIME.test(b.text) ||
            TABLE_COL_META.test(b.text)
        );

      if (!header || nextIsAlsoHeaderLike) {
        const mergedBoxes = tryMergeTwoLineHeader(row, rows[i + 1]);
        if (mergedBoxes) {
          const mergedHeader = detectTableHeader(mergedBoxes);
          if (mergedHeader) {
            header = mergedHeader;
            i += 1; // Consume second line of the wrapped header
          }
        }
      }
    }

    if (header) {
      section = header.kind;
      if (header.kind === 'scenes') {
        sceneColMap = header.map;
        castColMap = null;
      } else if (header.kind === 'cast') {
        castColMap = header.map;
        sceneColMap = null;
      } else {
        sceneColMap = null;
        castColMap = null;
      }
      lastScene = null;
      pendingSceneLabel = null;
      continue;
    }

    // 3. Complete a stacked 2-line scene block ("Scene 3 (09:00)" followed by description/slugline)
    if (pendingSceneLabel && section !== 'ignore') {
      const slug = parseSlugline(text);
      const extracted = extractTimeFromLine(stripBullets(text));
      const desc = slug ? slug.description : cleanText(extracted.rest);
      if (desc.length >= 3 && !isMetadataOrNoise(desc) && !SCHEDULE_BREAK_REGEX.test(desc)) {
        const combined = {
          sceneNumber: slug?.sceneNumber || pendingSceneLabel.sceneNumber,
          description: desc,
          time: pendingSceneLabel.time || slug?.time || extracted.time || '',
          isSlugline: Boolean(slug),
        };
        if (combined.isSlugline) sluglineCount += 1;
        rawScenes.push(combined);
        lastScene = combined;
        lastSceneDescX = row.x;
        pendingSceneLabel = null;
        continue;
      }
      pendingSceneLabel = null;
    }

    // Check for standalone "Scene 3" / "SC 4 (09:00)" line that introduces the next line
    if (section !== 'ignore') {
      const standalone = parseStandaloneSceneLabel(text);
      if (standalone) {
        pendingSceneLabel = standalone;
        lastScene = null;
        continue;
      }
    }

    // 4. Inline "CAST CALL" category rows
    if (section !== 'ignore') {
      const castCallRow = parseCastCallCategoryRow(text, cells);
      if (castCallRow) {
        rawCast.push(castCallRow);
        lastScene = null;
        continue;
      }
    }

    // 5. Scene detection (prefer mapped table columns when inside a Scene table so extra columns like PAGES/CAST don't leak into descriptions)
    let sceneMatch = null;
    if (section === 'scenes' && sceneColMap && cellBoxes.length >= 2) {
      sceneMatch = parseSceneFromTable(cellBoxes, sceneColMap);
    }

    if (!sceneMatch && section !== 'ignore') {
      sceneMatch = parseSlugline(text) || parseExplicitSceneLine(text);
    }

    if (!sceneMatch && section === 'scenes') {
      sceneMatch =
        (cellBoxes.length >= 2 ? parseSceneFromTable(cellBoxes, sceneColMap) : null) ||
        parseTimeFirstSceneRow(text) ||
        parseSceneInSectionLine(text);
    } else if (!sceneMatch && (section === 'unknown' || section === 'mixed')) {
      sceneMatch = parseTimeFirstSceneRow(text);
    }

    if (sceneMatch) {
      if (sceneMatch.isSlugline) sluglineCount += 1;
      rawScenes.push(sceneMatch);
      lastScene = sceneMatch;
      const descIdx = sceneColMap?.descIdx;
      lastSceneDescX =
        descIdx >= 0 && sceneColMap?.headerBoxes?.[descIdx]
          ? sceneColMap.headerBoxes[descIdx].x
          : row.colXs.length >= 3
            ? row.colXs[2]
            : row.colXs.length === 2
              ? row.colXs[1]
              : row.x;
      continue;
    }

    // 6. Stitch wrapped multi-line continuation onto the previous scene description
    if (isSceneContinuationLine(row, cellBoxes, lastScene, lastSceneDescX)) {
      lastScene.description = cleanText(`${lastScene.description} ${text}`);
      continue;
    }

    lastScene = null;

    // 7. Skip cast detection inside ignored or scenes-only sections
    if (section === 'ignore' || section === 'scenes') continue;

    // 8. Cast detection
    let castMatch = null;
    const charFirst = Boolean(
      castColMap &&
        castColMap.charIdx >= 0 &&
        castColMap.nameIdx >= 0 &&
        castColMap.charIdx < castColMap.nameIdx
    );

    if (section === 'cast' && cellBoxes.length >= 2) {
      castMatch = parseCastFromTable(cellBoxes, castColMap);
    }

    if (!castMatch) {
      castMatch = parseCastFromLine(text, section === 'cast', charFirst);
    }

    if (castMatch && (castMatch.name || castMatch.character)) {
      rawCast.push(castMatch);
    }
  }

  const dedupedScenes = deduplicateScenes(rawScenes);

  let lastNum = 0;
  const usedNums = new Set(dedupedScenes.map((s) => s.sceneNumber).filter(Boolean));
  const scenes = dedupedScenes.map((scene) => {
    let sceneNumber = scene.sceneNumber;
    if (sceneNumber) {
      const n = parseInt(sceneNumber.replace(/^[A-Z]+/i, ''), 10);
      if (!Number.isNaN(n) && n > lastNum) lastNum = n;
    } else {
      let candidate = lastNum + 1;
      while (usedNums.has(String(candidate))) candidate += 1;
      sceneNumber = String(candidate);
      usedNums.add(sceneNumber);
      lastNum = candidate;
    }
    return {
      id: createId('sc-pdf'),
      sceneNumber,
      description: scene.description,
      time: scene.time || '',
    };
  });

  let cast = deduplicateCast(rawCast).map((member) => ({
    id: createId('cast-pdf'),
    name: member.name,
    character: member.character,
    callTime: member.callTime || '',
  }));

  if (sluglineCount >= 2 && cast.length === 0) {
    cast = extractScreenplayCharacters(rows);
  }

  const notes = noteLines.join('\n').trim();
  return { shootDay, scenes, cast, notes };
}

export function detectCallSheetFromText(text = '') {
  const rows = String(text)
    .split(/\r?\n/)
    .map((line) => ({
      text: line.replace(/\s+/g, ' ').trim(),
      columns: line
        .trim()
        .split(/\t+|\s{2,}/)
        .map((c) => c.trim())
        .filter(Boolean),
      x: 0,
      colXs: [],
      colBoxes: [],
    }));
  return detectCallSheetFromRows(rows);
}

/**
 * Reconstructs visual rows (full text, columns, and X-coordinate bounding boxes)
 * from PDF.js text items using font-size-scaled tolerances.
 */
export function reconstructRowsFromPdfItems(items = []) {
  const rows = [];

  for (const item of items) {
    if (!item || typeof item.str !== 'string') continue;
    const text = item.str;
    if (!text.trim()) continue;

    const x = item.transform?.[4] ?? 0;
    const y = item.transform?.[5] ?? 0;
    const fontSize = Math.max(
      6,
      Math.abs(item.transform?.[3] || item.transform?.[0] || item.height || 10)
    );
    const width = item.width || text.length * fontSize * 0.48;

    let row = rows.find(
      (r) => Math.abs(r.y - y) <= Math.max(2.5, Math.min(r.fontSize, fontSize) * 0.45)
    );
    if (!row) {
      row = { y, fontSize, items: [] };
      rows.push(row);
    }
    row.items.push({ x, width, fontSize, str: text });
  }

  rows.sort((a, b) => b.y - a.y);

  return rows.map((row) => {
    row.items.sort((a, b) => a.x - b.x);
    let line = '';
    const columns = [];
    const colXs = [];
    const colBoxes = [];
    let currentCol = '';
    let currentColX = row.items[0]?.x ?? 0;
    let currentColEnd = currentColX;
    let prevEnd = null;
    let prevFont = row.fontSize;

    for (const part of row.items) {
      if (prevEnd !== null) {
        const gap = part.x - prevEnd;
        const refFont = Math.min(prevFont, part.fontSize);
        const spaceGap = Math.max(1.2, refFont * 0.18);
        const colGap = Math.max(10, refFont * 1.25);

        if (gap > spaceGap && !line.endsWith(' ') && !part.str.startsWith(' ')) {
          line += ' ';
        }

        if (gap >= colGap && currentCol.trim()) {
          const colText = currentCol.replace(/\s+/g, ' ').trim();
          columns.push(colText);
          colXs.push(currentColX);
          colBoxes.push({ text: colText, x: currentColX, endX: currentColEnd });
          currentCol = '';
          currentColX = part.x;
          currentColEnd = part.x + part.width;
        } else if (
          gap > spaceGap &&
          !currentCol.endsWith(' ') &&
          !part.str.startsWith(' ')
        ) {
          currentCol += ' ';
        }
      }
      line += part.str;
      currentCol += part.str;
      prevEnd = part.x + part.width;
      currentColEnd = Math.max(currentColEnd, prevEnd);
      prevFont = part.fontSize;
    }

    if (currentCol.trim()) {
      const colText = currentCol.replace(/\s+/g, ' ').trim();
      columns.push(colText);
      colXs.push(currentColX);
      colBoxes.push({ text: colText, x: currentColX, endX: currentColEnd });
    }

    return {
      text: line.replace(/\s+/g, ' ').trim(),
      columns,
      x: row.items[0]?.x ?? 0,
      colXs,
      colBoxes,
    };
  });
}

let pdfjsReady = null;

async function loadPdfJs() {
  if (!pdfjsReady) {
    pdfjsReady = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjsLib, workerModule]) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;
      return pdfjsLib;
    });
  }
  return pdfjsReady;
}

/**
 * Reads any PDF File in the browser and extracts both scenes and cast.
 */
export async function extractCallSheetFromPdfFile(file) {
  const pdfjsLib = await loadPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data });
  const pdf = await loadingTask.promise;

  const allRows = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    allRows.push(...reconstructRowsFromPdfItems(textContent.items));
  }

  const { shootDay, scenes, cast, notes } = detectCallSheetFromRows(allRows);
  return {
    pageCount: pdf.numPages,
    hasText: allRows.length > 0,
    extractedText: allRows.map((r) => r.text).join('\n'),
    shootDay,
    scenes,
    cast,
    notes,
  };
}
