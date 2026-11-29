import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  computeWalletSummary,
  getCategoryMeta,
  getCurrencyMeta,
  type ClientTransaction,
  type SafeUser,
} from "@/lib/wallet";

/**
 * Formats currency using standard PDF-safe Latin characters so built-in
 * Helvetica never renders corrupted glyphs (e.g. INR -> "Rs. 1,500.00").
 */
function pdfMoney(
  cents: number,
  currencyCode: string,
  opts?: { signed?: boolean },
): string {
  const meta = getCurrencyMeta(currencyCode);
  const abs = Math.abs(cents) / 100;
  const numStr = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);

  const prefixMap: Record<string, string> = {
    USD: "$",
    GBP: "£",
    EUR: "EUR ",
    INR: "Rs. ",
  };
  const sym = prefixMap[meta.code] ?? `${meta.code} `;

  if (cents < 0) return `-${sym}${numStr}`;
  if (opts?.signed && cents > 0) return `+${sym}${numStr}`;
  return `${sym}${numStr}`;
}

export function exportExpensesPdf(args: {
  user: SafeUser;
  transactions: ClientTransaction[];
  todayStr: string;
  filterLabel?: string;
}): void {
  const { user, transactions, todayStr, filterLabel } = args;
  const summary = computeWalletSummary(
    user.initialBalanceCents,
    transactions,
    todayStr,
  );
  const currencyMeta = getCurrencyMeta(user.currency);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 38;
  const contentWidth = pageWidth - margin * 2;

  /* ---------- 1. Matte Obsidian Header Card ---------- */
  doc.setFillColor(18, 21, 25); // #121519
  doc.roundedRect(margin, 32, contentWidth, 92, 12, 12, "F");

  // Citrus-lime accent pill
  doc.setFillColor(200, 245, 96); // #C8F560
  doc.roundedRect(margin + 20, 48, 8, 22, 3, 3, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("Pouch — Purse & Expense Statement", margin + 36, 65);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(175, 184, 196);
  doc.text(
    `Owner: ${user.name}   |   Purse: ${user.walletName}   |   Currency: ${currencyMeta.code} (${currencyMeta.label})`,
    margin + 20,
    89,
  );

  doc.setFontSize(9);
  doc.setTextColor(200, 245, 96);
  doc.text(
    `Generated: ${todayStr}${filterLabel ? `   |   Scope: ${filterLabel}` : ""}`,
    margin + 20,
    108,
  );

  /* ---------- 2. Purse Balance 4-Box Summary ---------- */
  const boxTop = 138;
  const gap = 10;
  const boxW = (contentWidth - gap * 3) / 4;
  const boxH = 58;

  const cards = [
    {
      label: "INITIAL PURSE",
      value: pdfMoney(user.initialBalanceCents, user.currency),
      color: [17, 20, 24] as [number, number, number],
      bg: [243, 245, 247] as [number, number, number],
    },
    {
      label: "TOP-UPS ADDED",
      value: pdfMoney(summary.totalTopupsCents, user.currency, {
        signed: summary.totalTopupsCents > 0,
      }),
      color: [21, 128, 61] as [number, number, number],
      bg: [243, 245, 247] as [number, number, number],
    },
    {
      label: "SUBTRACTED",
      value:
        summary.totalSpentCents > 0
          ? `-${pdfMoney(summary.totalSpentCents, user.currency)}`
          : pdfMoney(0, user.currency),
      color: [190, 18, 60] as [number, number, number],
      bg: [243, 245, 247] as [number, number, number],
    },
    {
      label: "REMAINING PURSE",
      value: pdfMoney(summary.remainingCents, user.currency),
      color:
        summary.remainingCents < 0
          ? ([190, 18, 60] as [number, number, number])
          : ([18, 21, 25] as [number, number, number]),
      bg:
        summary.remainingCents < 0
          ? ([255, 241, 242] as [number, number, number])
          : ([236, 252, 203] as [number, number, number]),
    },
  ];

  cards.forEach((card, i) => {
    const x = margin + i * (boxW + gap);
    doc.setFillColor(...card.bg);
    doc.roundedRect(x, boxTop, boxW, boxH, 8, 8, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 110, 122);
    doc.text(card.label, x + 10, boxTop + 20);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(...card.color);
    doc.text(card.value, x + 10, boxTop + 41);
  });

  let cursorY = boxTop + boxH + 22;

  /* ---------- 3. Category Breakdown Table (if expenses exist) ---------- */
  if (summary.categoryBreakdown.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(17, 20, 24);
    doc.text("Expense Breakdown by Category", margin, cursorY);

    autoTable(doc, {
      startY: cursorY + 8,
      margin: { left: margin, right: margin },
      head: [["Category", "Entries", "Share", "Amount Subtracted"]],
      body: summary.categoryBreakdown.map((c) => [
        c.label,
        String(c.count),
        `${c.share}%`,
        `-${pdfMoney(c.cents, user.currency)}`,
      ]),
      theme: "grid",
      headStyles: {
        fillColor: [243, 245, 247],
        textColor: [17, 20, 24],
        fontStyle: "bold",
        fontSize: 8.5,
        lineColor: [230, 234, 239],
        lineWidth: 0.6,
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [30, 35, 42],
        lineColor: [230, 234, 239],
        lineWidth: 0.5,
      },
      columnStyles: {
        1: { halign: "center", cellWidth: 65 },
        2: { halign: "right", cellWidth: 65 },
        3: { halign: "right", fontStyle: "bold", cellWidth: 130 },
      },
    });

    const lastAutoTable = (
      doc as jsPDF & { lastAutoTable?: { finalY: number } }
    ).lastAutoTable;
    cursorY = (lastAutoTable?.finalY ?? cursorY + 80) + 24;
  }

  /* ---------- 4. Itemized Expense & Top-Up Ledger ---------- */
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(17, 20, 24);
  doc.text(
    `Itemized Ledger (${transactions.length} ${transactions.length === 1 ? "entry" : "entries"})`,
    margin,
    cursorY,
  );

  if (transactions.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9.5);
    doc.setTextColor(100, 110, 122);
    doc.text("No expenses or top-ups recorded yet.", margin, cursorY + 18);
  } else {
    autoTable(doc, {
      startY: cursorY + 8,
      margin: { left: margin, right: margin, bottom: 44 },
      head: [["Date", "Title", "Category", "Note", "Amount"]],
      body: transactions.map((tx) => {
        const cat = getCategoryMeta(tx.category);
        const signed =
          tx.type === "topup"
            ? `+${pdfMoney(tx.amountCents, user.currency)}`
            : `-${pdfMoney(tx.amountCents, user.currency)}`;
        return [
          tx.spentOn,
          tx.title,
          cat.label,
          tx.note || "-",
          signed,
        ];
      }),
      theme: "striped",
      headStyles: {
        fillColor: [18, 21, 25],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [25, 30, 36],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 66 },
        1: { cellWidth: 145, fontStyle: "bold" },
        2: { cellWidth: 78 },
        3: { cellWidth: 125, textColor: [100, 110, 122] },
        4: { halign: "right", fontStyle: "bold" },
      },
      didParseCell: (hookData) => {
        if (hookData.section === "body" && hookData.column.index === 4) {
          const raw = String(hookData.cell.raw ?? "");
          if (raw.startsWith("+")) {
            hookData.cell.styles.textColor = [21, 128, 61];
          } else {
            hookData.cell.styles.textColor = [190, 18, 60];
          }
        }
      },
    });
  }

  /* ---------- 5. Page Footers ---------- */
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 160, 173);
    doc.text(
      `Pouch Personal Purse · ${user.walletName} (${user.name})`,
      margin,
      pageHeight - 20,
    );
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 20,
      { align: "right" },
    );
  }

  const safeSlug = user.walletName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  doc.save(`${safeSlug || "pouch"}-expenses-${todayStr}.pdf`);
}
