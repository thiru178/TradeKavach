import PDFDocument from 'pdfkit';
import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { EDUCATIONAL_DISCLAIMER_EN } from '../src/lib/constants';
import type { AnalyticsPayload } from '../src/lib/types';

function formatInrPlain(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${amount < 0 ? '-' : ''}INR ${formatted}`;
}

/**
 * Tries running Python ReportLab (`backend/pdf_report.py`) if reportlab is installed;
 * otherwise builds an equivalent high-precision vector A4 PDF using PDFKit so exports
 * succeed reliably in both local and deployed Node.js runtimes.
 */
export async function buildAnalyticsPdfBuffer(payload: AnalyticsPayload): Promise<{
  buffer: Buffer;
  engine: 'reportlab' | 'pdfkit';
}> {
  const tmpDir = os.tmpdir();
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const jsonPath = path.join(tmpDir, `tk-analytics-${stamp}.json`);
  const pdfPath = path.join(tmpDir, `tk-report-${stamp}.pdf`);
  const pyScript = path.resolve(process.cwd(), 'backend/pdf_report.py');

  if (fs.existsSync(pyScript)) {
    try {
      fs.writeFileSync(jsonPath, JSON.stringify(payload), 'utf-8');
      await new Promise<void>((resolve, reject) => {
        execFile('python3', [pyScript, jsonPath, pdfPath], { timeout: 8000 }, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      const pyBuf = fs.readFileSync(pdfPath);
      fs.rmSync(jsonPath, { force: true });
      fs.rmSync(pdfPath, { force: true });
      if (pyBuf.length > 500) {
        return { buffer: pyBuf, engine: 'reportlab' };
      }
    } catch {
      fs.rmSync(jsonPath, { force: true });
      fs.rmSync(pdfPath, { force: true });
      // Fall through cleanly to native PDFKit vector generator
    }
  }

  const buffer = await generatePdfWithPdfKit(payload);
  return { buffer, engine: 'pdfkit' };
}

function generatePdfWithPdfKit(payload: AnalyticsPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 44,
      bufferPages: true,
      info: {
        Title: 'TradeKavach 2.0 Smart Analytics & Learning Report',
        Author: 'TradeKavach 2.0',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - 88;
    const TEAL = '#0F766E';
    const SLATE_900 = '#0F172A';
    const SLATE_600 = '#475569';
    const SLATE_400 = '#94A3B8';
    const SLATE_200 = '#E2E8F0';
    const SLATE_50 = '#F8FAFC';
    const EMERALD = '#15803D';
    const CRIMSON = '#B91C1C';

    // Header
    doc.fillColor(SLATE_900).font('Helvetica-Bold').fontSize(20).text('TradeKavach 2.0', 44, 42);
    doc
      .fillColor(TEAL)
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('Smart Analytics & Learning Progress Report', 44, 67);
    doc
      .fillColor(SLATE_600)
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        `Trader: ${payload.displayName}   ·   Generated: ${new Date(payload.generatedAt).toUTCString()}   ·   Educational Study Report`,
        44,
        84
      );
    doc.moveTo(44, 100).lineTo(44 + pageWidth, 100).strokeColor(SLATE_200).lineWidth(1).stroke();

    // Executive KPI Row
    const kpis = [
      { label: 'VIRTUAL EQUITY', value: formatInrPlain(payload.summary.equity) },
      { label: 'REALIZED P&L', value: formatInrPlain(payload.summary.totalRealizedPnl) },
      { label: 'RISK SCORE', value: `${payload.summary.riskScore} / 100` },
      { label: 'AVG QUIZ GAIN', value: `${payload.summary.avgQuizGain >= 0 ? '+' : ''}${payload.summary.avgQuizGain.toFixed(1)}%` },
    ];
    const kpiW = pageWidth / 4;
    let y = 114;
    doc.rect(44, y, pageWidth, 54).fillAndStroke(SLATE_50, SLATE_200);
    kpis.forEach((k, i) => {
      const kx = 44 + i * kpiW;
      if (i > 0) doc.moveTo(kx, y).lineTo(kx, y + 54).strokeColor(SLATE_200).stroke();
      doc.fillColor(SLATE_600).font('Helvetica-Bold').fontSize(7).text(k.label, kx + 10, y + 12, { width: kpiW - 20 });
      doc
        .fillColor(k.label === 'REALIZED P&L' ? (payload.summary.totalRealizedPnl >= 0 ? EMERALD : CRIMSON) : SLATE_900)
        .font('Helvetica-Bold')
        .fontSize(11.5)
        .text(k.value, kx + 10, y + 26, { width: kpiW - 18 });
    });

    // Section 1: Mood vs P&L Vector Bar Chart
    y = 188;
    doc.fillColor(SLATE_900).font('Helvetica-Bold').fontSize(12).text('1. Pre-Order Mood vs Average Realized P&L', 44, y);
    y += 22;

    const chartX = 44;
    const chartW = pageWidth;
    const chartH = 132;
    doc.rect(chartX, y, chartW, chartH).fillAndStroke('#FFFFFF', SLATE_200);

    const moodValues = payload.moodStats.map((m) => m.avgPnl);
    const maxAbs = Math.max(200, ...moodValues.map((v) => Math.abs(v))) * 1.25;
    const zeroY = y + chartH / 2 + 6;
    doc.moveTo(chartX + 54, zeroY).lineTo(chartX + chartW - 24, zeroY).strokeColor(SLATE_400).lineWidth(0.75).stroke();
    doc.fillColor(SLATE_600).font('Helvetica').fontSize(7).text('0', chartX + 12, zeroY - 4, { width: 34, align: 'right' });
    doc.fillColor(SLATE_600).font('Helvetica').fontSize(7).text(`+${Math.round(maxAbs)}`, chartX + 12, y + 14, { width: 34, align: 'right' });
    doc.fillColor(SLATE_600).font('Helvetica').fontSize(7).text(`-${Math.round(maxAbs)}`, chartX + 12, y + chartH - 22, { width: 34, align: 'right' });

    const plotW = chartW - 96;
    const slotW = plotW / Math.max(1, payload.moodStats.length);
    const halfH = chartH / 2 - 22;
    payload.moodStats.forEach((m, idx) => {
      const bx = chartX + 64 + idx * slotW + slotW / 2 - 26;
      const barH = Math.max(2, (Math.abs(m.avgPnl) / maxAbs) * halfH);
      const by = m.avgPnl >= 0 ? zeroY - barH : zeroY;
      doc.rect(bx, by, 52, barH).fill(m.avgPnl >= 0 ? EMERALD : CRIMSON);

      const valY = m.avgPnl >= 0 ? by - 11 : by + barH + 3;
      doc
        .fillColor(SLATE_900)
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text(`${m.avgPnl >= 0 ? '+' : ''}INR ${Math.round(m.avgPnl)}`, bx - 14, valY, { width: 80, align: 'center' });
      doc
        .fillColor(SLATE_600)
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(`${m.mood} (${m.trades})`, bx - 14, y + chartH - 13, { width: 80, align: 'center' });
    });

    y += chartH + 14;

    // Mood Summary Table
    const moodCols = [95, 65, 85, 130, 132];
    const moodHeaders = ['Mood', 'Trades', 'Win Rate', 'Total Realized P&L', 'Avg P&L / Trade'];
    doc.rect(44, y, pageWidth, 20).fillAndStroke(SLATE_50, SLATE_200);
    let cx = 44;
    moodHeaders.forEach((h, i) => {
      doc.fillColor(SLATE_600).font('Helvetica-Bold').fontSize(8).text(h, cx + 6, y + 6, {
        width: moodCols[i] - 12,
        align: i === 0 ? 'left' : 'right',
      });
      cx += moodCols[i];
    });
    y += 20;
    payload.moodStats.forEach((m) => {
      doc.rect(44, y, pageWidth, 19).strokeColor(SLATE_200).lineWidth(0.5).stroke();
      cx = 44;
      const cells = [
        m.mood,
        String(m.trades),
        `${(m.winRate * 100).toFixed(1)}%`,
        formatInrPlain(m.totalPnl),
        formatInrPlain(m.avgPnl),
      ];
      cells.forEach((val, i) => {
        doc.fillColor(SLATE_900).font('Helvetica').fontSize(8).text(val, cx + 6, y + 5, {
          width: moodCols[i] - 12,
          align: i === 0 ? 'left' : 'right',
        });
        cx += moodCols[i];
      });
      y += 19;
    });

    // Section 2: Warning Impact Summary
    y += 20;
    doc.fillColor(SLATE_900).font('Helvetica-Bold').fontSize(12).text('2. Warning Impact Summary & Bandit Effectiveness', 44, y);
    y += 20;

    const wItems = [
      { label: 'WARNINGS', value: String(payload.warningImpact.totalWarnings) },
      { label: 'FOLLOWED', value: `${payload.warningImpact.followed} (${Math.round(payload.warningImpact.followRate * 100)}%)` },
      { label: 'IGNORED', value: String(payload.warningImpact.ignored) },
      { label: 'BLOCKED', value: String(payload.warningImpact.blocked) },
      { label: 'EST. LOSS SAVED', value: formatInrPlain(payload.warningImpact.estimatedLossSaved) },
    ];
    const wColW = pageWidth / 5;
    doc.rect(44, y, pageWidth, 44).fillAndStroke(SLATE_50, SLATE_200);
    wItems.forEach((item, i) => {
      const wx = 44 + i * wColW;
      if (i > 0) doc.moveTo(wx, y).lineTo(wx, y + 44).strokeColor(SLATE_200).stroke();
      doc.fillColor(SLATE_600).font('Helvetica-Bold').fontSize(6.5).text(item.label, wx + 6, y + 9, { width: wColW - 12 });
      doc
        .fillColor(i === 4 ? EMERALD : SLATE_900)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(item.value, wx + 6, y + 22, { width: wColW - 12 });
    });

    y += 58;
    // Bandit Horizontal Progress Bars
    payload.banditStats.forEach((b) => {
      doc.fillColor(SLATE_900).font('Helvetica-Bold').fontSize(8.5).text(`${b.label}${b.isRecommended ? '  (Recommended)' : ''}`, 44, y);
      doc
        .fillColor(SLATE_600)
        .font('Helvetica')
        .fontSize(8)
        .text(`${Math.round(b.cancelRate * 100)}% cancel rate  ·  ${b.rewards}/${b.pulls} followed`, 260, y, {
          width: pageWidth - 216,
          align: 'right',
        });
      y += 14;
      doc.rect(44, y, pageWidth, 8).fill('#E2E8F0');
      const fillW = Math.max(4, Math.round(pageWidth * Math.min(1, b.cancelRate)));
      doc.rect(44, y, fillW, 8).fill(b.isRecommended ? TEAL : '#475569');
      y += 18;
    });

    // Section 3: Quiz Progress Before vs After
    y += 10;
    if (y > 600) {
      doc.addPage();
      y = 48;
    }
    doc.fillColor(SLATE_900).font('Helvetica-Bold').fontSize(12).text('3. Stock Market Academy — Quiz Improvements', 44, y);
    y += 20;

    if (payload.quizProgress.length === 0) {
      doc.fillColor(SLATE_600).font('Helvetica').fontSize(9).text('No quiz attempts recorded yet.', 44, y);
      y += 20;
    } else {
      // Grouped Bar Chart (Before vs After %)
      const qChartH = 122;
      doc.rect(44, y, pageWidth, qChartH).fillAndStroke('#FFFFFF', SLATE_200);
      doc.rect(pageWidth - 110, y + 10, 9, 9).fill(SLATE_400);
      doc.fillColor(SLATE_600).font('Helvetica').fontSize(7.5).text('Pre-Test', pageWidth - 96, y + 11);
      doc.rect(pageWidth - 48, y + 10, 9, 9).fill(TEAL);
      doc.fillColor(SLATE_600).font('Helvetica').fontSize(7.5).text('Post-Test', pageWidth - 34, y + 11);

      const subset = payload.quizProgress.slice(0, 6);
      const qBaseY = y + qChartH - 26;
      const qMaxH = qChartH - 50;
      const qSlot = (pageWidth - 60) / subset.length;
      doc.moveTo(64, qBaseY).lineTo(44 + pageWidth - 16, qBaseY).strokeColor(SLATE_200).stroke();
      [0, 50, 100].forEach((tick) => {
        const ty = qBaseY - (tick / 100) * qMaxH;
        doc.fillColor(SLATE_600).font('Helvetica').fontSize(6.5).text(`${tick}%`, 46, ty - 3, { width: 16, align: 'right' });
      });

      subset.forEach((q, idx) => {
        const gx = 72 + idx * qSlot + qSlot / 2 - 18;
        const bh = Math.max(2, (q.beforeScore / 100) * qMaxH);
        const ah = Math.max(2, (q.afterScore / 100) * qMaxH);
        doc.rect(gx, qBaseY - bh, 15, bh).fill(SLATE_400);
        doc.rect(gx + 19, qBaseY - ah, 15, ah).fill(TEAL);
        doc.fillColor(SLATE_600).font('Helvetica').fontSize(6.8).text(q.shortTitle.slice(0, 12), gx - 16, qBaseY + 6, { width: 66, align: 'center' });
      });

      y += qChartH + 12;

      // Quiz table
      const qCols = [260, 82, 82, 83];
      const qHeaders = ['Lesson Module', 'Pre-Test', 'Post-Test', 'Gain'];
      doc.rect(44, y, pageWidth, 19).fillAndStroke(SLATE_50, SLATE_200);
      cx = 44;
      qHeaders.forEach((h, i) => {
        doc.fillColor(SLATE_600).font('Helvetica-Bold').fontSize(8).text(h, cx + 6, y + 5, {
          width: qCols[i] - 12,
          align: i === 0 ? 'left' : 'right',
        });
        cx += qCols[i];
      });
      y += 19;
      payload.quizProgress.forEach((q) => {
        doc.rect(44, y, pageWidth, 18).strokeColor(SLATE_200).lineWidth(0.5).stroke();
        cx = 44;
        const cells = [
          q.lessonTitle,
          `${q.beforeScore.toFixed(0)}%`,
          `${q.afterScore.toFixed(0)}%`,
          `${q.gain >= 0 ? '+' : ''}${q.gain.toFixed(0)}%`,
        ];
        cells.forEach((val, i) => {
          doc
            .fillColor(i === 3 ? (q.gain >= 0 ? EMERALD : CRIMSON) : SLATE_900)
            .font(i === 3 ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(8)
            .text(val, cx + 6, y + 5, { width: qCols[i] - 12, align: i === 0 ? 'left' : 'right' });
          cx += qCols[i];
        });
        y += 18;
      });
    }

    // Footer disclaimer on every page
    const range = doc.bufferedPageRange();
    for (let p = range.start; p < range.start + range.count; p++) {
      doc.switchToPage(p);
      doc.moveTo(44, doc.page.height - 46).lineTo(44 + pageWidth, doc.page.height - 46).strokeColor(SLATE_200).lineWidth(0.5).stroke();
      doc
        .fillColor(SLATE_600)
        .font('Helvetica')
        .fontSize(7.5)
        .text(EDUCATIONAL_DISCLAIMER_EN, 44, doc.page.height - 36, { width: pageWidth - 60 });
      doc
        .fillColor(SLATE_600)
        .font('Helvetica')
        .fontSize(7.5)
        .text(`Page ${p + 1} of ${range.count}`, 44 + pageWidth - 60, doc.page.height - 36, { width: 60, align: 'right' });
    }

    doc.end();
  });
}
