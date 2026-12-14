import { buildTimeline, formatShootDate, formatTime } from './callSheet.js';

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 44;
const CONTENT_W = PAGE_W - MARGIN * 2;

function sanitizePdfText(str) {
  return String(str || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfString(str) {
  return sanitizePdfText(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text, maxChars) {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
}

/**
 * Generates clean, multi-page binary PDF bytes for the call sheet (no external dependencies).
 */
export function buildCallSheetPdfBytes(callSheet) {
  const { shootDay, scenes = [], cast = [], notes = '' } = callSheet;
  const timeline = buildTimeline(callSheet);
  const dateLabel = formatShootDate(shootDay.date) || '-';
  const callLabel = formatTime(shootDay.generalCallTime).replace('\u2014', '-');
  const locationLines = wrapText(shootDay.location || '-', 74);

  const pages = [];
  let ops = [];
  let y = PAGE_H - MARGIN;

  const pushPage = () => {
    if (ops.length > 0) pages.push(ops.join('\n'));
    ops = [];
    y = PAGE_H - MARGIN;
  };

  const fillRect = (x, rectY, w, h, hex) => {
    ops.push(`${hexToRgb(hex)} rg ${x.toFixed(1)} ${rectY.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  };

  const strokeLine = (x1, y1, x2, y2, hex, width = 0.6) => {
    ops.push(
      `${hexToRgb(hex)} RG ${width} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`
    );
  };

  const drawText = (x, textY, text, { font = 'F1', size = 10, color = '#051F20' } = {}) => {
    const safe = escapePdfString(text);
    if (!safe) return;
    ops.push(`BT /${font} ${size} Tf ${hexToRgb(color)} rg 1 0 0 1 ${x.toFixed(1)} ${textY.toFixed(1)} Tm (${safe}) Tj ET`);
  };

  // --- Header Banner on Page 1 ---
  const headerH = 82 + Math.max(0, locationLines.length - 1) * 14;
  const headerBottom = y - headerH;
  fillRect(MARGIN, headerBottom, CONTENT_W, headerH, '#051F20');

  // Left: CALL SHEET + Date
  drawText(MARGIN + 18, y - 22, 'CALL SHEET', { font: 'F3', size: 8, color: '#8EB69B' });
  drawText(MARGIN + 18, y - 42, dateLabel, { font: 'F2', size: 15, color: '#FFFFFF' });

  // Right: General Call Box
  const boxW = 128;
  const boxH = 42;
  const boxX = MARGIN + CONTENT_W - boxW - 16;
  const boxY = y - 54;
  fillRect(boxX, boxY, boxW, boxH, '#163832');
  drawText(boxX + 12, boxY + 28, 'GENERAL CALL', { font: 'F3', size: 7.5, color: '#8EB69B' });
  drawText(boxX + 12, boxY + 11, callLabel, { font: 'F3', size: 13, color: '#DAF1DE' });

  // Divider + Location inside header
  const locRuleY = headerBottom + 16 + locationLines.length * 14;
  strokeLine(MARGIN + 18, locRuleY, MARGIN + CONTENT_W - 18, locRuleY, '#235347', 0.7);
  locationLines.forEach((line, idx) => {
    drawText(MARGIN + 18, locRuleY - 14 - idx * 14, idx === 0 ? `Location: ${line}` : line, {
      font: 'F1',
      size: 9.5,
      color: '#DAF1DE',
    });
  });

  y = headerBottom - 24;

  // --- Section Subheader ---
  const drawScheduleHeader = () => {
    drawText(MARGIN, y, 'SCHEDULE - TIME ORDER', { font: 'F3', size: 8.5, color: '#235347' });
    const countLabel = `${scenes.length} ${scenes.length === 1 ? 'scene' : 'scenes'} - ${cast.length} cast`;
    drawText(MARGIN + CONTENT_W - countLabel.length * 5.1, y, countLabel, {
      font: 'F3',
      size: 8.5,
      color: '#235347',
    });
    y -= 10;
    strokeLine(MARGIN, y, MARGIN + CONTENT_W, y, '#8EB69B', 0.8);
    y -= 16;
  };

  drawScheduleHeader();

  if (timeline.length === 0) {
    drawText(MARGIN, y - 8, 'No schedule items added.', { font: 'F1', size: 10, color: '#235347' });
  } else {
    const timeColX = MARGIN + 4;
    const bodyColX = MARGIN + 82;

    for (const entry of timeline) {
      const timeStr = formatTime(entry.time).replace('\u2014', '-');
      let primaryLines = [];
      let secondaryLines = [];
      let badgeText = '';
      let badgeBg = '#051F20';
      let badgeFg = '#DAF1DE';
      let timeColor = '#051F20';
      let rowHighlight = null;

      if (entry.type === 'general') {
        badgeText = 'CREW CALL';
        badgeBg = '#0B2B26';
        badgeFg = '#DAF1DE';
        timeColor = '#051F20';
        rowHighlight = '#DAF1DE';
        primaryLines = ['General Call'];
        if (entry.subtitle) secondaryLines = wrapText(entry.subtitle, 64);
      } else if (entry.type === 'cast') {
        badgeText = 'CAST';
        badgeBg = '#DAF1DE';
        badgeFg = '#163832';
        timeColor = '#235347';
        primaryLines = entry.character ? wrapText(entry.character, 54) : [];
        secondaryLines = entry.name ? wrapText(entry.name, 64) : [];
      } else {
        badgeText = entry.sceneNumber ? `SC ${entry.sceneNumber}` : 'SCENE';
        badgeBg = '#051F20';
        badgeFg = '#DAF1DE';
        timeColor = '#051F20';
        primaryLines = entry.description ? wrapText(entry.description, 64) : [];
      }

      const lineCount =
        (entry.type === 'scene' ? 1 + primaryLines.length : Math.max(1, primaryLines.length)) +
        secondaryLines.length;
      const rowH = Math.max(28, lineCount * 14 + 14);

      if (y - rowH < MARGIN + 20) {
        pushPage();
        drawScheduleHeader();
      }

      if (rowHighlight) {
        fillRect(MARGIN, y - rowH + 6, CONTENT_W, rowH - 2, rowHighlight);
      }

      const topTextY = y - 8;
      drawText(timeColX, topTextY, timeStr, { font: 'F3', size: 9.5, color: timeColor });

      // Badge pill
      const badgeW = Math.max(38, badgeText.length * 5.6 + 12);
      fillRect(bodyColX, topTextY - 3, badgeW, 13, badgeBg);
      drawText(bodyColX + 6, topTextY + 0.5, badgeText, { font: 'F3', size: 7.5, color: badgeFg });

      let textCursorY = topTextY;

      if (entry.type === 'scene') {
        textCursorY -= 15;
        for (const line of primaryLines) {
          drawText(bodyColX, textCursorY, line, { font: 'F1', size: 10, color: '#0B2B26' });
          textCursorY -= 14;
        }
      } else {
        if (primaryLines.length > 0) {
          drawText(bodyColX + badgeW + 8, topTextY, primaryLines[0], {
            font: 'F2',
            size: 10,
            color: '#051F20',
          });
          textCursorY -= 14;
          for (let i = 1; i < primaryLines.length; i += 1) {
            drawText(bodyColX, textCursorY, primaryLines[i], {
              font: 'F2',
              size: 10,
              color: '#051F20',
            });
            textCursorY -= 14;
          }
        } else {
          textCursorY -= 14;
        }

        for (const line of secondaryLines) {
          drawText(bodyColX, textCursorY, line, { font: 'F1', size: 9.2, color: '#235347' });
          textCursorY -= 13;
        }
      }

      y -= rowH;
      strokeLine(MARGIN, y + 4, MARGIN + CONTENT_W, y + 4, '#DAF1DE', 0.6);
    }
  }

  // --- Additional Notes Section ---
  const trimmedNotes = String(notes || '').trim();
  if (trimmedNotes) {
    const paragraphs = trimmedNotes.split(/\r?\n/).filter((p) => p.trim());
    const wrappedNoteLines = [];
    for (const para of paragraphs) {
      wrappedNoteLines.push(...wrapText(para, 82));
    }

    if (wrappedNoteLines.length > 0) {
      y -= 14;
      if (y - 38 < MARGIN + 20) {
        pushPage();
      }
      drawText(MARGIN, y, 'ADDITIONAL NOTES', { font: 'F3', size: 8.5, color: '#235347' });
      y -= 10;
      strokeLine(MARGIN, y, MARGIN + CONTENT_W, y, '#8EB69B', 0.8);
      y -= 14;

      for (const line of wrappedNoteLines) {
        if (y - 14 < MARGIN + 20) {
          pushPage();
        }
        drawText(MARGIN, y, line, { font: 'F1', size: 9.5, color: '#0B2B26' });
        y -= 14;
      }
    }
  }

  pushPage();

  // Add subtle page footer to every page
  const totalPages = pages.length;
  const finalStreams = pages.map((stream, index) => {
    const footer = `BT /F3 8 Tf ${hexToRgb('#235347')} rg 1 0 0 1 ${MARGIN} 24 Tm (${escapePdfString(
      `Call Sheet${shootDay.date ? ` - ${shootDay.date}` : ''}`
    )}) Tj ET\nBT /F3 8 Tf ${hexToRgb('#235347')} rg 1 0 0 1 ${PAGE_W - MARGIN - 54} 24 Tm (Page ${
      index + 1
    } of ${totalPages}) Tj ET`;
    return `${stream}\n${footer}\n`;
  });

  // Assemble PDF-1.4 objects
  // Obj 1: Catalog, Obj 2: Pages, Obj 3-5: Fonts (Helvetica, Helvetica-Bold, Courier-Bold)
  // Then per page: Page obj + Content stream obj
  const objects = [];
  const pageObjNums = [];

  for (let i = 0; i < finalStreams.length; i += 1) {
    pageObjNums.push(6 + i * 2);
  }

  objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n');
  objects.push(
    `2 0 obj << /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${
      pageObjNums.length
    } >> endobj\n`
  );
  objects.push('3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n');
  objects.push('4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n');
  objects.push('5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >> endobj\n');

  for (let i = 0; i < finalStreams.length; i += 1) {
    const pageNum = 6 + i * 2;
    const streamNum = pageNum + 1;
    const streamContent = finalStreams[i];
    objects.push(
      `${pageNum} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Contents ${streamNum} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> >> endobj\n`
    );
    objects.push(
      `${streamNum} 0 obj << /Length ${streamContent.length} >> stream\n${streamContent}endstream\nendobj\n`
    );
  }

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i += 1) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function downloadCallSheetPdf(callSheet) {
  const bytes = buildCallSheetPdfBytes(callSheet);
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
