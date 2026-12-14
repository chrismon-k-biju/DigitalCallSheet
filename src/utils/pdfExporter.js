import { buildTimeline, formatShootDate, formatTime } from './callSheet.js';

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN_X = 42;
const MARGIN_TOP = 40;
const FOOTER_RESERVE = 48;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

let cachedAssetsPromise = null;

async function loadPdfDependencies(fontBuffersOverride = null) {
  const [{ PDFDocument, rgb }, fontkitMod] = await Promise.all([
    import('pdf-lib'),
    import('@pdf-lib/fontkit'),
  ]);
  const fontkit = fontkitMod.default || fontkitMod;

  if (fontBuffersOverride) {
    return { PDFDocument, rgb, fontkit, fonts: fontBuffersOverride };
  }

  if (!cachedAssetsPromise) {
    cachedAssetsPromise = Promise.all([
      import('../assets/fonts/Inter-Regular.ttf?url'),
      import('../assets/fonts/Inter-SemiBold.ttf?url'),
      import('../assets/fonts/Inter-Bold.ttf?url'),
    ])
      .then(async ([regMod, semiMod, boldMod]) => {
        const fetchFont = async (url, label) => {
          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(`Failed to load ${label} font (${res.status})`);
          }
          return new Uint8Array(await res.arrayBuffer());
        };
        const [regular, semiBold, bold] = await Promise.all([
          fetchFont(regMod.default, 'Inter Regular'),
          fetchFont(semiMod.default, 'Inter SemiBold'),
          fetchFont(boldMod.default, 'Inter Bold'),
        ]);
        return { regular, semiBold, bold };
      })
      .catch((err) => {
        cachedAssetsPromise = null;
        throw err;
      });
  }

  const fonts = await cachedAssetsPromise;
  return { PDFDocument, rgb, fontkit, fonts };
}

function hexColor(rgb, hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return rgb(
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255
  );
}

function cleanPdfLine(str) {
  return String(str || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function breakLongWord(word, font, size, maxWidth) {
  const chunks = [];
  let part = '';
  for (const ch of word) {
    const next = part + ch;
    if (part && font.widthOfTextAtSize(next, size) > maxWidth) {
      chunks.push(part);
      part = ch;
    } else {
      part = next;
    }
  }
  if (part) chunks.push(part);
  return chunks;
}

function wrapTextToWidth(text, font, size, maxWidth) {
  const clean = cleanPdfLine(text);
  if (!clean) return [];
  const rawWords = clean.split(' ');
  const words = [];
  for (const w of rawWords) {
    if (font.widthOfTextAtSize(w, size) > maxWidth) {
      words.push(...breakLongWord(w, font, size, maxWidth));
    } else {
      words.push(w);
    }
  }

  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else if (!current) {
      lines.push(word);
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a clean, multi-page call sheet PDF with embedded Inter fonts (Regular, SemiBold, Bold).
 */
export async function buildCallSheetPdfBytes(callSheet, fontBuffersOverride = null) {
  const { PDFDocument, rgb, fontkit, fonts } = await loadPdfDependencies(
    fontBuffersOverride
  );

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const [interRegular, interSemiBold, interBold] = await Promise.all([
    pdfDoc.embedFont(fonts.regular, { subset: false }),
    pdfDoc.embedFont(fonts.semiBold, { subset: false }),
    pdfDoc.embedFont(fonts.bold, { subset: false }),
  ]);

  const C = {
    deepPine: hexColor(rgb, '#051F20'),
    midnight: hexColor(rgb, '#0B2B26'),
    evergreen: hexColor(rgb, '#163832'),
    spruce: hexColor(rgb, '#235347'),
    sage: hexColor(rgb, '#8EB69B'),
    mint: hexColor(rgb, '#DAF1DE'),
    mintTint: hexColor(rgb, '#E8F6EB'),
    surfaceTint: hexColor(rgb, '#F4F9F5'),
    rowDivider: hexColor(rgb, '#D4E9DA'),
    white: hexColor(rgb, '#FFFFFF'),
  };

  const { shootDay, scenes = [], cast = [], notes = '' } = callSheet;
  const timeline = buildTimeline(callSheet);
  const dateLabel = formatShootDate(shootDay.date) || '—';
  const callLabel = formatTime(shootDay.generalCallTime);
  const rawLocation = cleanPdfLine(shootDay.location || '');

  // Schedule 3-column grid geometry
  const COL_TIME_X = MARGIN_X + 10;
  const COL_BADGE_X = MARGIN_X + 80;
  const COL_DETAIL_X = MARGIN_X + 158;
  const DETAIL_MAX_W = MARGIN_X + CONTENT_W - COL_DETAIL_X - 10;

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN_TOP;

  const drawRule = (x1, lineY, x2, color, thickness = 0.6) => {
    page.drawLine({
      start: { x: x1, y: lineY },
      end: { x: x2, y: lineY },
      thickness,
      color,
    });
  };

  const startContinuationPage = () => {
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    const barTop = PAGE_H - MARGIN_TOP;
    const barH = 26;
    const barBottom = barTop - barH;

    page.drawRectangle({
      x: MARGIN_X,
      y: barBottom,
      width: CONTENT_W,
      height: barH,
      color: C.deepPine,
    });

    const prefix = 'CALL SHEET';
    const prefixW = interSemiBold.widthOfTextAtSize(prefix, 7.5);
    page.drawText(prefix, {
      x: MARGIN_X + 14,
      y: barBottom + 9.8,
      size: 7.5,
      font: interSemiBold,
      color: C.sage,
    });

    const contDate = ` ·  ${dateLabel}`;
    page.drawText(contDate, {
      x: MARGIN_X + 14 + prefixW,
      y: barBottom + 9.5,
      size: 8.5,
      font: interSemiBold,
      color: C.white,
    });

    if (shootDay.generalCallTime) {
      const rightText = `GENERAL CALL  ${callLabel}`;
      const rightW = interSemiBold.widthOfTextAtSize(rightText, 7.5);
      page.drawText(rightText, {
        x: MARGIN_X + CONTENT_W - 14 - rightW,
        y: barBottom + 9.8,
        size: 7.5,
        font: interSemiBold,
        color: C.mint,
      });
    }

    y = barBottom - 18;
  };

  // --- Page 1 Header Banner ---
  const HEADER_PAD_X = 20;
  const headerTop = y;

  // General Call box dimensions
  const genCallLabel = 'GENERAL CALL';
  const genCallW = interSemiBold.widthOfTextAtSize(genCallLabel, 7);
  const callTimeW = interBold.widthOfTextAtSize(callLabel, 13.5);
  const boxW = Math.max(122, Math.max(genCallW, callTimeW) + 28);
  const boxH = 44;
  const boxTop = headerTop - 16;
  const boxBottom = boxTop - boxH;
  const boxX = MARGIN_X + CONTENT_W - HEADER_PAD_X - boxW;

  // Fit Shoot Date cleanly in left column without touching General Call box
  const maxDateW = boxX - (MARGIN_X + HEADER_PAD_X) - 18;
  let dateSize = 16;
  while (
    dateSize > 11.5 &&
    interBold.widthOfTextAtSize(dateLabel, dateSize) > maxDateW
  ) {
    dateSize -= 0.5;
  }

  // Location layout below divider (with guaranteed clearance below General Call box)
  const dividerY = boxBottom - 14;
  const locTag = 'LOCATION';
  const locTagW = interSemiBold.widthOfTextAtSize(locTag, 7.2);
  const locTextX = MARGIN_X + HEADER_PAD_X + locTagW + 12;
  const locMaxW = MARGIN_X + CONTENT_W - HEADER_PAD_X - locTextX;
  const locationLines = rawLocation
    ? wrapTextToWidth(rawLocation, interRegular, 9.5, locMaxW)
    : ['—'];
  const LOC_LINE_H = 13.5;
  const firstLocY = dividerY - 17;
  const lastLocY = firstLocY - (locationLines.length - 1) * LOC_LINE_H;
  const headerBottom = lastLocY - 14;
  const headerH = headerTop - headerBottom;

  // Header background
  page.drawRectangle({
    x: MARGIN_X,
    y: headerBottom,
    width: CONTENT_W,
    height: headerH,
    color: C.deepPine,
  });

  // Left: CALL SHEET + Date (aligned with General Call box)
  page.drawText('CALL SHEET', {
    x: MARGIN_X + HEADER_PAD_X,
    y: boxBottom + 30,
    size: 7.5,
    font: interSemiBold,
    color: C.sage,
  });
  page.drawText(dateLabel, {
    x: MARGIN_X + HEADER_PAD_X,
    y: boxBottom + 10.5,
    size: dateSize,
    font: interBold,
    color: C.white,
  });

  // Right: General Call Box
  page.drawRectangle({
    x: boxX,
    y: boxBottom,
    width: boxW,
    height: boxH,
    color: C.evergreen,
    borderColor: C.spruce,
    borderWidth: 0.75,
  });
  page.drawText(genCallLabel, {
    x: boxX + boxW - 14 - genCallW,
    y: boxBottom + 29,
    size: 7,
    font: interSemiBold,
    color: C.sage,
  });
  page.drawText(callLabel, {
    x: boxX + boxW - 14 - callTimeW,
    y: boxBottom + 10.5,
    size: 13.5,
    font: interBold,
    color: C.mint,
  });

  // Divider + Location inside header
  drawRule(
    MARGIN_X + HEADER_PAD_X,
    dividerY,
    MARGIN_X + CONTENT_W - HEADER_PAD_X,
    C.spruce,
    0.75
  );

  page.drawText(locTag, {
    x: MARGIN_X + HEADER_PAD_X,
    y: firstLocY + 0.8,
    size: 7.2,
    font: interSemiBold,
    color: C.sage,
  });
  locationLines.forEach((line, idx) => {
    page.drawText(line, {
      x: locTextX,
      y: firstLocY - idx * LOC_LINE_H,
      size: 9.5,
      font: interRegular,
      color: C.mint,
    });
  });

  y = headerBottom - 22;

  // --- Schedule Subheader + 3-Column Table Header ---
  const drawScheduleHeader = (continued = false) => {
    const title = continued
      ? 'SCHEDULE · TIME ORDER (CONTINUED)'
      : 'SCHEDULE · TIME ORDER';
    page.drawText(title, {
      x: MARGIN_X,
      y,
      size: 8.5,
      font: interSemiBold,
      color: C.spruce,
    });
    const countLabel = `${scenes.length} ${
      scenes.length === 1 ? 'scene' : 'scenes'
    } · ${cast.length} cast`;
    const countW = interSemiBold.widthOfTextAtSize(countLabel, 8.5);
    page.drawText(countLabel, {
      x: MARGIN_X + CONTENT_W - countW,
      y,
      size: 8.5,
      font: interSemiBold,
      color: C.spruce,
    });
    y -= 10;

    // Column header bar
    const colBarH = 20;
    const colBarBottom = y - colBarH;
    page.drawRectangle({
      x: MARGIN_X,
      y: colBarBottom,
      width: CONTENT_W,
      height: colBarH,
      color: C.surfaceTint,
    });
    drawRule(MARGIN_X, y, MARGIN_X + CONTENT_W, C.sage, 0.75);
    drawRule(MARGIN_X, colBarBottom, MARGIN_X + CONTENT_W, C.sage, 0.6);

    const colLabelY = colBarBottom + (colBarH - 5.1) / 2;
    page.drawText('TIME', {
      x: COL_TIME_X,
      y: colLabelY,
      size: 7,
      font: interSemiBold,
      color: C.spruce,
    });
    page.drawText('TYPE', {
      x: COL_BADGE_X,
      y: colLabelY,
      size: 7,
      font: interSemiBold,
      color: C.spruce,
    });
    page.drawText('DETAILS', {
      x: COL_DETAIL_X,
      y: colLabelY,
      size: 7,
      font: interSemiBold,
      color: C.spruce,
    });

    y = colBarBottom;
  };

  drawScheduleHeader(false);

  if (timeline.length === 0) {
    page.drawText('No schedule items added.', {
      x: COL_TIME_X,
      y: y - 22,
      size: 9.5,
      font: interRegular,
      color: C.spruce,
    });
    y -= 36;
  } else {
    const PAD_Y = 9.5;
    const PRIMARY_LINE_H = 14;
    const SECONDARY_LINE_H = 13;
    const BADGE_H = 14.5;
    const BADGE_FONT_SIZE = 7;
    const MAX_BADGE_W = COL_DETAIL_X - COL_BADGE_X - 10;

    for (const entry of timeline) {
      const timeStr = formatTime(entry.time);
      let primaryLines = [];
      let secondaryLines = [];
      let primaryFont = interSemiBold;
      let primarySize = 10;
      let primaryColor = C.deepPine;
      let secondaryColor = C.spruce;
      let badgeText = '';
      let badgeBg = C.deepPine;
      let badgeFg = C.mint;
      let badgeBorder = null;
      let timeColor = C.deepPine;
      let isCrewCall = false;

      if (entry.type === 'general') {
        isCrewCall = true;
        badgeText = 'CREW CALL';
        badgeBg = C.midnight;
        badgeFg = C.mint;
        timeColor = C.deepPine;
        primaryLines = ['General Call'];
        secondaryColor = C.evergreen;
        if (entry.subtitle) {
          secondaryLines = wrapTextToWidth(
            entry.subtitle,
            interRegular,
            9,
            DETAIL_MAX_W
          );
        }
      } else if (entry.type === 'cast') {
        badgeText = 'CAST';
        badgeBg = C.mint;
        badgeFg = C.evergreen;
        badgeBorder = C.sage;
        timeColor = C.spruce;
        if (entry.character) {
          primaryLines = wrapTextToWidth(
            entry.character,
            interSemiBold,
            10,
            DETAIL_MAX_W
          );
          if (entry.name) {
            secondaryLines = wrapTextToWidth(
              entry.name,
              interRegular,
              9,
              DETAIL_MAX_W
            );
          }
        } else if (entry.name) {
          primaryLines = wrapTextToWidth(
            entry.name,
            interSemiBold,
            10,
            DETAIL_MAX_W
          );
        } else {
          primaryLines = ['—'];
        }
      } else {
        badgeText = entry.sceneNumber ? `SC ${entry.sceneNumber}` : 'SCENE';
        badgeBg = C.deepPine;
        badgeFg = C.mint;
        timeColor = C.deepPine;
        primaryFont = interRegular;
        primarySize = 9.75;
        primaryColor = C.midnight;
        primaryLines = entry.description
          ? wrapTextToWidth(
              entry.description,
              interRegular,
              primarySize,
              DETAIL_MAX_W
            )
          : ['—'];
      }

      // Compute exact symmetric row height from rendered text bounds
      const capH = 7.2;
      const descH = 2.2;
      const hasPrimary = primaryLines.length > 0;
      const hasSecondary = secondaryLines.length > 0;
      const primSpan = hasPrimary
        ? (primaryLines.length - 1) * PRIMARY_LINE_H
        : 0;
      const secGap = hasPrimary && hasSecondary ? SECONDARY_LINE_H + 2 : 0;
      const secSpan = hasSecondary
        ? (secondaryLines.length - 1) * SECONDARY_LINE_H
        : 0;
      const textStackH = capH + primSpan + secGap + secSpan + descH;
      const naturalH = PAD_Y + textStackH + PAD_Y;
      const rowH = Math.max(33, naturalH);
      const extraPadTop = (rowH - naturalH) / 2;

      if (y - rowH < FOOTER_RESERVE) {
        startContinuationPage();
        drawScheduleHeader(true);
      }

      const rowTop = y;
      const rowBottom = rowTop - rowH;

      // Crew Call row highlight + crisp left accent bar
      if (isCrewCall) {
        page.drawRectangle({
          x: MARGIN_X,
          y: rowBottom,
          width: CONTENT_W,
          height: rowH,
          color: C.mintTint,
        });
        page.drawRectangle({
          x: MARGIN_X,
          y: rowBottom,
          width: 3,
          height: rowH,
          color: C.spruce,
        });
      }

      const firstLineY = rowTop - PAD_Y - extraPadTop - capH;

      // Column 1: Time
      page.drawText(timeStr, {
        x: COL_TIME_X,
        y: firstLineY,
        size: 9.5,
        font: interSemiBold,
        color: timeColor,
      });

      // Column 2: Badge (vertically centered with line 1 cap height)
      let bSize = BADGE_FONT_SIZE;
      while (
        bSize > 5.5 &&
        interBold.widthOfTextAtSize(badgeText, bSize) + 12 > MAX_BADGE_W
      ) {
        bSize -= 0.4;
      }
      const badgeTextW = interBold.widthOfTextAtSize(badgeText, bSize);
      const badgeW = Math.min(MAX_BADGE_W, badgeTextW + 12);
      const line1CenterY = firstLineY + capH / 2;
      const badgeY = line1CenterY - BADGE_H / 2;

      page.drawRectangle({
        x: COL_BADGE_X,
        y: badgeY,
        width: badgeW,
        height: BADGE_H,
        color: badgeBg,
        ...(badgeBorder ? { borderColor: badgeBorder, borderWidth: 0.6 } : {}),
      });
      page.drawText(badgeText, {
        x: COL_BADGE_X + (badgeW - badgeTextW) / 2,
        y: badgeY + (BADGE_H - bSize * 0.72) / 2,
        size: bSize,
        font: interBold,
        color: badgeFg,
      });

      // Column 3: Details (always aligned to COL_DETAIL_X)
      let cursorY = firstLineY;
      for (let i = 0; i < primaryLines.length; i += 1) {
        page.drawText(primaryLines[i], {
          x: COL_DETAIL_X,
          y: cursorY,
          size: primarySize,
          font: primaryFont,
          color: primaryColor,
        });
        if (i < primaryLines.length - 1) {
          cursorY -= PRIMARY_LINE_H;
        }
      }

      if (hasSecondary) {
        cursorY -= SECONDARY_LINE_H + 2;
        for (let i = 0; i < secondaryLines.length; i += 1) {
          page.drawText(secondaryLines[i], {
            x: COL_DETAIL_X,
            y: cursorY,
            size: 9,
            font: interRegular,
            color: secondaryColor,
          });
          if (i < secondaryLines.length - 1) {
            cursorY -= SECONDARY_LINE_H;
          }
        }
      }

      // Clean row bottom divider
      drawRule(MARGIN_X, rowBottom, MARGIN_X + CONTENT_W, C.rowDivider, 0.6);
      y = rowBottom;
    }
  }

  // --- Framed Additional Notes Section ---
  const trimmedNotes = String(notes || '').trim();
  if (trimmedNotes) {
    const NOTE_PAD_X = 14;
    const NOTE_PAD_TOP = 12;
    const NOTE_PAD_BOTTOM = 12;
    const NOTE_LINE_H = 13.5;
    const NOTE_PARA_GAP = 4;
    const noteMaxW = CONTENT_W - NOTE_PAD_X * 2;

    const paragraphs = trimmedNotes.split(/\r?\n/).filter((p) => p.trim());
    const noteItems = [];
    paragraphs.forEach((para, pIdx) => {
      const lines = wrapTextToWidth(para, interRegular, 9.25, noteMaxW);
      lines.forEach((line, lIdx) => {
        noteItems.push({
          text: line,
          extraBefore: pIdx > 0 && lIdx === 0 ? NOTE_PARA_GAP : 0,
        });
      });
    });

    if (noteItems.length > 0) {
      const calcCardHeight = (items) => {
        const headerBlock = 19; // title + rule + gap
        let linesH = 0;
        items.forEach((it, idx) => {
          linesH += idx === 0 ? 7.2 : NOTE_LINE_H + it.extraBefore;
        });
        return NOTE_PAD_TOP + headerBlock + linesH + 2.2 + NOTE_PAD_BOTTOM;
      };

      const drawNotesCard = (items, continued = false) => {
        const cardH = calcCardHeight(items);
        const cardTop = y;
        const cardBottom = cardTop - cardH;

        page.drawRectangle({
          x: MARGIN_X,
          y: cardBottom,
          width: CONTENT_W,
          height: cardH,
          color: C.surfaceTint,
          borderColor: C.sage,
          borderWidth: 0.75,
        });

        const titleY = cardTop - NOTE_PAD_TOP - 6;
        page.drawText(
          continued ? 'ADDITIONAL NOTES (CONTINUED)' : 'ADDITIONAL NOTES',
          {
            x: MARGIN_X + NOTE_PAD_X,
            y: titleY,
            size: 8,
            font: interSemiBold,
            color: C.spruce,
          }
        );

        const ruleY = titleY - 7;
        drawRule(
          MARGIN_X + NOTE_PAD_X,
          ruleY,
          MARGIN_X + CONTENT_W - NOTE_PAD_X,
          C.rowDivider,
          0.6
        );

        let lineY = ruleY - 13.2;
        items.forEach((it, idx) => {
          if (idx > 0) {
            lineY -= NOTE_LINE_H + it.extraBefore;
          }
          page.drawText(it.text, {
            x: MARGIN_X + NOTE_PAD_X,
            y: lineY,
            size: 9.25,
            font: interRegular,
            color: C.midnight,
          });
        });

        y = cardBottom;
      };

      y -= 16;
      const fullH = calcCardHeight(noteItems);

      if (y - fullH >= FOOTER_RESERVE) {
        drawNotesCard(noteItems, false);
      } else {
        // Move to a fresh page if the whole card fits cleanly there
        const freshPageAvail = PAGE_H - MARGIN_TOP - 26 - 18 - FOOTER_RESERVE;
        if (fullH <= freshPageAvail) {
          startContinuationPage();
          drawNotesCard(noteItems, false);
        } else {
          // Paginate long notes cleanly into framed cards
          let idx = 0;
          let isCont = false;
          while (idx < noteItems.length) {
            const avail = y - FOOTER_RESERVE;
            if (avail < 56) {
              startContinuationPage();
            }
            const chunk = [];
            while (idx < noteItems.length) {
              const candidate = [...chunk, noteItems[idx]];
              if (
                chunk.length > 0 &&
                calcCardHeight(candidate) > y - FOOTER_RESERVE
              ) {
                break;
              }
              chunk.push(noteItems[idx]);
              idx += 1;
            }
            drawNotesCard(chunk, isCont);
            isCont = true;
            if (idx < noteItems.length) {
              startContinuationPage();
            }
          }
        }
      }
    }
  }

  // --- Page Footers ---
  const allPages = pdfDoc.getPages();
  const totalPages = allPages.length;
  const leftFooter = `Call Sheet${shootDay.date ? ` · ${shootDay.date}` : ''}`;

  allPages.forEach((p, idx) => {
    const rightFooter = `Page ${idx + 1} of ${totalPages}`;
    const rightW = interSemiBold.widthOfTextAtSize(rightFooter, 8);

    p.drawLine({
      start: { x: MARGIN_X, y: 36 },
      end: { x: PAGE_W - MARGIN_X, y: 36 },
      thickness: 0.55,
      color: C.sage,
    });
    p.drawText(leftFooter, {
      x: MARGIN_X,
      y: 22,
      size: 8,
      font: interSemiBold,
      color: C.spruce,
    });
    p.drawText(rightFooter, {
      x: PAGE_W - MARGIN_X - rightW,
      y: 22,
      size: 8,
      font: interSemiBold,
      color: C.spruce,
    });
  });

  return pdfDoc.save();
}

export async function downloadCallSheetPdf(callSheet) {
  const bytes = await buildCallSheetPdfBytes(callSheet);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const datePart = callSheet.shootDay?.date ? `-${callSheet.shootDay.date}` : '';
  const a = document.createElement('a');
  a.href = url;
  a.download = `call-sheet${datePart}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
