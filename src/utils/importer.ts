import type { Deck, Flashcard } from '../types/flashcards';

export interface ParsedImportCard {
  front: string;
  back: string;
  hint?: string;
}

export interface ParsedImportResult {
  cards: ParsedImportCard[];
  deckTitle?: string;
  deckTopic?: string;
  deckDescription?: string;
  errors: string[];
  formatDetected: 'json' | 'tsv' | 'csv' | 'colon' | 'semicolon' | 'empty';
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current.trim());
  return fields;
}

function stripQuoted(line: string): string {
  return line.replace(/"([^"]|"")*"/g, '');
}

export function detectDelimiter(text: string): '\t' | '::' | ';' | ',' {
  const sampleLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'))
    .slice(0, 5)
    .map(stripQuoted);

  const countMatches = (token: string) =>
    sampleLines.reduce((acc, line) => acc + (line.includes(token) ? 1 : 0), 0);

  if (countMatches('\t') === sampleLines.length && sampleLines.length > 0) return '\t';
  if (countMatches('::') === sampleLines.length && sampleLines.length > 0) return '::';
  if (countMatches(';') === sampleLines.length && sampleLines.length > 0) return ';';
  if (countMatches('\t') > 0) return '\t';
  if (countMatches('::') > 0) return '::';
  if (countMatches(';') > 0) return ';';
  return ',';
}

export function parseImportText(
  rawText: string,
  preferredDelimiter?: 'auto' | '\t' | ',' | ';' | '::'
): ParsedImportResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      cards: [],
      errors: ['Paste card content or choose a file to import.'],
      formatDetected: 'empty',
    };
  }

  // Try JSON format first if it looks like JSON object or array
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      let rawCards: unknown[] = [];
      let deckTitle: string | undefined;
      let deckTopic: string | undefined;
      let deckDescription: string | undefined;

      if (Array.isArray(parsed)) {
        rawCards = parsed;
      } else if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        if (typeof obj.title === 'string') deckTitle = obj.title.trim();
        if (typeof obj.topic === 'string') deckTopic = obj.topic.trim();
        if (typeof obj.description === 'string') deckDescription = obj.description.trim();
        if (Array.isArray(obj.cards)) {
          rawCards = obj.cards;
        }
      }

      const cards: ParsedImportCard[] = [];
      const errors: string[] = [];

      rawCards.forEach((item, idx) => {
        if (!item || typeof item !== 'object') {
          errors.push(`JSON item #${idx + 1} is not an object.`);
          return;
        }
        const rec = item as Record<string, unknown>;
        const front = String(rec.front ?? rec.question ?? rec.term ?? '').trim();
        const back = String(rec.back ?? rec.answer ?? rec.definition ?? '').trim();
        const hint = typeof rec.hint === 'string' ? rec.hint.trim() : undefined;

        if (!front || !back) {
          errors.push(`Card #${idx + 1} is missing a front or back value.`);
          return;
        }
        cards.push({ front, back, hint: hint || undefined });
      });

      if (cards.length === 0 && errors.length === 0) {
        errors.push('JSON contains no valid cards. Expected { front, back } items.');
      }

      return {
        cards,
        deckTitle,
        deckTopic,
        deckDescription,
        errors,
        formatDetected: 'json',
      };
    } catch {
      return {
        cards: [],
        errors: ['Invalid JSON syntax. Check brackets, quotes, and commas.'],
        formatDetected: 'json',
      };
    }
  }

  const delimiter =
    preferredDelimiter && preferredDelimiter !== 'auto'
      ? preferredDelimiter
      : detectDelimiter(trimmed);

  const formatMap: Record<string, ParsedImportResult['formatDetected']> = {
    '\t': 'tsv',
    ',': 'csv',
    ';': 'semicolon',
    '::': 'colon',
  };

  const lines = trimmed.split(/\r?\n/);
  const cards: ParsedImportCard[] = [];
  const errors: string[] = [];

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) return;

    let parts: string[];
    if (delimiter === '::') {
      parts = line.split('::').map((p) => p.trim());
    } else {
      parts = parseCsvLine(line, delimiter);
    }

    // Skip obvious CSV header row on first line
    if (
      index === 0 &&
      parts.length >= 2 &&
      /^front|question|term$/i.test(parts[0]) &&
      /^back|answer|definition$/i.test(parts[1])
    ) {
      return;
    }

    if (parts.length < 2 || !parts[0] || !parts[1]) {
      errors.push(`Line ${index + 1}: expected "front ${delimiter === '\t' ? '<TAB>' : delimiter} back".`);
      return;
    }

    const front = parts[0];
    const back = parts[1];
    const hint = parts[2] ? parts[2] : undefined;
    cards.push({ front, back, hint });
  });

  if (cards.length === 0 && errors.length === 0) {
    errors.push('No valid flashcard rows found.');
  }

  return {
    cards,
    errors,
    formatDetected: formatMap[delimiter] ?? 'csv',
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportDeckToCsv(cards: Flashcard[]): string {
  const header = 'front,back,hint';
  const rows = cards.map((c) =>
    [escapeCsvCell(c.front), escapeCsvCell(c.back), escapeCsvCell(c.hint ?? '')].join(',')
  );
  return [header, ...rows].join('\n');
}

export function exportDeckToJson(deck: Deck, cards: Flashcard[]): string {
  return JSON.stringify(
    {
      title: deck.title,
      topic: deck.topic,
      description: deck.description,
      exportedAt: new Date().toISOString(),
      cards: cards.map((c) => ({
        front: c.front,
        back: c.back,
        ...(c.hint ? { hint: c.hint } : {}),
      })),
    },
    null,
    2
  );
}
