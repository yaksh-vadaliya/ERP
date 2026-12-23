import { createRequire } from 'node:module';

type Doc = PDFKit.PDFDocument;
type Script = 'latin' | 'devanagari' | 'gujarati';
interface Run {
  text: string;
  font: string;
  width: number;
}
export interface TextStyle {
  width: number;
  size?: number;
  bold?: boolean;
  align?: 'left' | 'right' | 'center';
}

const fontFile = createRequire(import.meta.url).resolve;

/** The PDF's built-in font only has Latin letters. Hindi, Marathi, Gujarati and the ₹ sign need these. */
export function registerFonts(doc: Doc): void {
  for (const script of ['devanagari', 'gujarati'] as const) {
    for (const [name, weight] of [[script, 400], [`${script}-bold`, 700]] as const) {
      doc.registerFont(name, fontFile(`@fontsource/noto-sans-${script}/files/noto-sans-${script}-${script}-${weight}-normal.woff`));
    }
  }
}

const scriptOf = (char: string): Script =>
  /[\u0900-\u097F\u1CD0-\u1CFF\uA8E0-\uA8FF₹]/.test(char) ? 'devanagari' : /[\u0A80-\u0AFF]/.test(char) ? 'gujarati' : 'latin';

/** Splits a word where the script changes, because each script has its own font. */
function toRuns(doc: Doc, word: string, bold: boolean): Run[] {
  const runs: Array<{ text: string; script: Script }> = [];
  for (const char of word) {
    const last = runs.at(-1);
    // Joiners belong to the letters around them.
    const script = last && /[\u200C\u200D]/.test(char) ? last.script : scriptOf(char);
    // Letters no font here has would print as gibberish.
    const text = script === 'latin' && !/[\x20-\x7E\u00A0-\u00FF–—‘’“”•…€]/.test(char) ? '?' : char;
    if (last?.script === script) last.text += text;
    else runs.push({ text, script });
  }
  return runs.map(({ text, script }) => {
    const font = script === 'latin' ? (bold ? 'Helvetica-Bold' : 'Helvetica') : bold ? `${script}-bold` : script;
    return { text, font, width: doc.font(font).widthOfString(text) };
  });
}

const total = (runs: Run[]) => runs.reduce((sum, run) => sum + run.width, 0);

function wrap(doc: Doc, text: string, width: number, bold: boolean): Run[][] {
  const space = doc.font('Helvetica').widthOfString(' ');
  const lines: Run[][] = [];
  for (const paragraph of text.replace(/\r/g, '').split('\n')) {
    let line: Run[] = [];
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      let runs = toRuns(doc, word, bold);
      // A single word wider than the column, such as a long code, is cut into pieces that fit.
      if (total(runs) > width) {
        const pieces: string[] = [''];
        for (const char of word) {
          if (total(toRuns(doc, pieces.at(-1)! + char, bold)) > width && pieces.at(-1)) pieces.push('');
          pieces[pieces.length - 1] += char;
        }
        if (line.length > 0) lines.push(line);
        for (const piece of pieces.slice(0, -1)) lines.push(toRuns(doc, piece, bold));
        line = [];
        runs = toRuns(doc, pieces.at(-1)!, bold);
      }
      if (line.length > 0 && total(line) + space + total(runs) > width) {
        lines.push(line);
        line = [];
      }
      if (line.length > 0) line.push({ text: ' ', font: 'Helvetica', width: space });
      line.push(...runs);
    }
    lines.push(line);
  }
  return lines;
}

const lineHeight = (size: number) => size * 1.4;

/** How tall the text will be, to decide what fits before drawing it. */
export function textHeight(doc: Doc, text: string, { width, size = 9, bold = false }: TextStyle): number {
  if (!text) return 0;
  doc.fontSize(size);
  return wrap(doc, text, width, bold).length * lineHeight(size);
}

/** Writes wrapped text in any supported script and returns the y position below it. */
export function writeText(doc: Doc, text: string, x: number, y: number, style: TextStyle): number {
  const { width, size = 9, bold = false, align = 'left' } = style;
  if (!text) return y;
  doc.fontSize(size);
  for (const line of wrap(doc, text, width, bold)) {
    const free = width - total(line);
    let at = x + (align === 'right' ? free : align === 'center' ? free / 2 : 0);
    for (const run of line) {
      doc.font(run.font).text(run.text, at, y + size, { lineBreak: false, baseline: 'alphabetic' });
      at += run.width;
    }
    y += lineHeight(size);
  }
  return y;
}
