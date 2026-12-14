import { buildTimeline, formatShootDate, formatTime } from './callSheet.js';

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 44;
const CONTENT_W = PAGE_W - MARGIN * 2;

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

function wrapTextToWidth(text, font, size, maxWidth) {
  const clean = cleanPdfLine(text);
  if (!clean) return [];
  const words = clean.split(' ');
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
    white: hexColor(rgb, '#FFFFFF'),
  };

  const { shootDay, scenes = [], cast = [], notes = '' } = callSheet;
  const timeline = buildTimeline(callSheet);
  const dateLabel = formatShootDate(shootDay.date) || '—';
  const callLabel = formatTime(shootDay.generalCallTime);
  const locationText = shootDay.location?.trim()
    ? `Location: ${shootDay.location.trim()}`
    : 'Location: —';
  const locationLines = wrapTextToWidth(
    locationText,
    interRegular,
    9.5,
    CONTENT_W - 36
  );

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const newPage = () => {
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
  };

  const drawRule = (x1, lineY, x2, color, thickness = 0.6) => {
    page.drawLine({
      start: { x: x1, y: lineY },
      end: { x: x2, y: lineY },
      thickness,
      color,
    });
  };

  // --- Header Banner on Page 1 ---
  const headerH = 84 + Math.max(0, locationLines.length - 1) * 14;
  const headerBottom = y - headerH;
  page.drawRectangle({
    x: MARGIN,
    y: headerBottom,
    width: CONTENT_W,
    height: headerH,
    color: C.deepPine,
  });

  // Left: CALL SHEET + Date
  page.drawText('CALL SHEET', {
    x: MARGIN + 18,
    y: y - 22,
    size: 8,
    font: interSemiBold,
    color: C.sage,
  });
  page.drawText(dateLabel, {
    x: MARGIN + 18,
    y: y - 43,
    size: 15.5,
    font: interBold,
    color: C.white,
  });

  // Right: General Call Box
  const callTimeW = interBold.widthOfTextAtSize(callLabel, 13.5);
  const boxW = Math.max(122, callTimeW + 28);
  const boxH = 44;
  const boxX = MARGIN + CONTENT_W - boxW - 16;
  const boxY = y - 55;
  page.drawRectangle({
    x: boxX,
    y: boxY,
    width: boxW,
    height: boxH,
    color: C.evergreen,
  });

  const genCallLabel = 'GENERAL CALL';
  const genCallW = interSemiBold.widthOfTextAtSize(genCallLabel, 7.5);
  page.drawText(genCallLabel, {
    x: boxX + boxW - genCallW - 12,
    y: boxY + 29,
    size: 7.5,
    font: interSemiBold,
    color: C.sage,
  });
  page.drawText(callLabel, {
    x: boxX + boxW - callTimeW - 12,
    y: boxY + 11,
    size: 13.5,
    font: interBold,
    color: C.mint,
  });

  // Divider + Location inside header
  const locRuleY = headerBottom + 17 + locationLines.length * 14;
  drawRule(MARGIN + 18, locRuleY, MARGIN + CONTENT_W - 18, C.spruce, 0.7);
  locationLines.forEach((line, idx) => {
    page.drawText(line, {
      x: MARGIN + 18,
      y: locRuleY - 14 - idx * 14,
      size: 9.5,
      font: interRegular,
      color: C.mint,
    });
  });

  y = headerBottom - 24;

  // --- Schedule Subheader ---
  const drawScheduleHeader = () => {
    page.drawText('SCHEDULE · TIME ORDER', {
      x: MARGIN,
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
      x: MARGIN + CONTENT_W - countW,
      y,
      size: 8.5,
      font: interSemiBold,
      color: C.spruce,
    });
    y -= 10;
    drawRule(MARGIN, y, MARGIN + CONTENT_W, C.sage, 0.8);
    y -= 16;
  };

  drawScheduleHeader();

  if (timeline.length === 0) {
    page.drawText('No schedule items added.', {
      x: MARGIN,
      y: y - 8,
      size: 10,
      font: interRegular,
      color: C.spruce,
    });
  } else {
    const timeColX = MARGIN + 4;
    const bodyColX = MARGIN + 84;
    const bodyMaxW = CONTENT_W - 88;

    for (const entry of timeline) {
      const timeStr = formatTime(entry.time);
      let primaryLines = [];
      let secondaryLines = [];
      let badgeText = '';
      let badgeBg = C.deepPine;
      let badgeFg = C.mint;
      let timeColor = C.deepPine;
      let rowHighlight = null;

      if (entry.type === 'general') {
        badgeText = 'CREW CALL';
        badgeBg = C.midnight;
        badgeFg = C.mint;
        timeColor = C.deepPine;
        rowHighlight = C.mint;
        primaryLines = ['General Call'];
        if (entry.subtitle) {
          secondaryLines = wrapTextToWidth(
            entry.subtitle,
            interRegular,
            9.2,
            bodyMaxW
          );
        }
      } else if (entry.type === 'cast') {
        badgeText = 'CAST';
        badgeBg = C.mint;
        badgeFg = C.evergreen;
        timeColor = C.spruce;
        const badgeWEst = interBold.widthOfTextAtSize(badgeText, 7.5) + 20;
        primaryLines = entry.character
          ? wrapTextToWidth(
              entry.character,
              interSemiBold,
              10,
              Math.max(120, bodyMaxW - badgeWEst)
            )
          : [];
        secondaryLines = entry.name
          ? wrapTextToWidth(entry.name, interRegular, 9.2, bodyMaxW)
          : [];
      } else {
        badgeText = entry.sceneNumber ? `SC ${entry.sceneNumber}` : 'SCENE';
        badgeBg = C.deepPine;
        badgeFg = C.mint;
        timeColor = C.deepPine;
        primaryLines = entry.description
          ? wrapTextToWidth(entry.description, interRegular, 10, bodyMaxW)
          : [];
      }

      const lineCount =
        (entry.type === 'scene'
          ? 1 + primaryLines.length
          : Math.max(1, primaryLines.length)) + secondaryLines.length;
      const rowH = Math.max(30, lineCount * 14.5 + 14);

      if (y - rowH < MARGIN + 24) {
        newPage();
        drawScheduleHeader();
      }

      if (rowHighlight) {
        page.drawRectangle({
          x: MARGIN,
          y: y - rowH + 6,
          width: CONTENT_W,
          height: rowH - 2,
          color: rowHighlight,
        });
      }

      const topTextY = y - 9;
      page.drawText(timeStr, {
        x: timeColX,
        y: topTextY,
        size: 9.5,
        font: interSemiBold,
        color: timeColor,
      });

      const badgeTextW = interBold.widthOfTextAtSize(badgeText, 7.5);
      const badgeW = badgeTextW + 12;
      page.drawRectangle({
        x: bodyColX,
        y: topTextY - 3,
        width: badgeW,
        height: 13.5,
        color: badgeBg,
      });
      page.drawText(badgeText, {
        x: bodyColX + 6,
        y: topTextY + 0.8,
        size: 7.5,
        font: interBold,
        color: badgeFg,
      });

      let cursorY = topTextY;

      if (entry.type === 'scene') {
        cursorY -= 15.5;
        for (const line of primaryLines) {
          page.drawText(line, {
            x: bodyColX,
            y: cursorY,
            size: 10,
            font: interRegular,
            color: C.midnight,
          });
          cursorY -= 14;
        }
      } else {
        if (primaryLines.length > 0) {
          page.drawText(primaryLines[0], {
            x: bodyColX + badgeW + 8,
            y: topTextY,
            size: 10,
            font: interSemiBold,
            color: C.deepPine,
          });
          cursorY -= 14.5;
          for (let i = 1; i < primaryLines.length; i += 1) {
            page.drawText(primaryLines[i], {
              x: bodyColX,
              y: cursorY,
              size: 10,
              font: interSemiBold,
              color: C.deepPine,
            });
            cursorY -= 14;
          }
        } else {
          cursorY -= 14.5;
        }

        for (const line of secondaryLines) {
          page.drawText(line, {
            x: bodyColX,
            y: cursorY,
            size: 9.2,
            font: interRegular,
            color: C.spruce,
          });
          cursorY -= 13.5;
        }
      }

      y -= rowH;
      drawRule(MARGIN, y + 4, MARGIN + CONTENT_W, C.mint, 0.7);
    }
  }

  // --- Additional Notes Section ---
  const trimmedNotes = String(notes || '').trim();
  if (trimmedNotes) {
    const paragraphs = trimmedNotes.split(/\r?\n/).filter((p) => p.trim());
    const wrappedNoteLines = [];
    for (const para of paragraphs) {
      wrappedNoteLines.push(
        ...wrapTextToWidth(para, interRegular, 9.5, CONTENT_W)
      );
    }

    if (wrappedNoteLines.length > 0) {
      y -= 14;
      if (y - 38 < MARGIN + 24) {
        newPage();
      }
      page.drawText('ADDITIONAL NOTES', {
        x: MARGIN,
        y,
        size: 8.5,
        font: interSemiBold,
        color: C.spruce,
      });
      y -= 10;
      drawRule(MARGIN, y, MARGIN + CONTENT_W, C.sage, 0.8);
      y -= 15;

      for (const line of wrappedNoteLines) {
        if (y - 14 < MARGIN + 24) {
          newPage();
        }
        page.drawText(line, {
          x: MARGIN,
          y,
          size: 9.5,
          font: interRegular,
          color: C.midnight,
        });
        y -= 14;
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
    p.drawText(leftFooter, {
      x: MARGIN,
      y: 24,
      size: 8,
      font: interSemiBold,
      color: C.spruce,
    });
    p.drawText(rightFooter, {
      x: PAGE_W - MARGIN - rightW,
      y: 24,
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
