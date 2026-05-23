import { UserInputError } from "../../utils/errors.ts";

export type CsvRow = Record<string, string>;

interface ParseState {
  cell: string;
  inQuotes: boolean;
  row: string[];
  rows: string[][];
}

const pushCell = (state: ParseState) => {
  state.row.push(state.cell);
  state.cell = "";
};

const pushRow = (state: ParseState) => {
  pushCell(state);
  state.rows.push(state.row);
  state.row = [];
};

const readQuotedCharacter = (
  state: ParseState,
  character: string | undefined,
  nextCharacter: string | undefined
) => {
  if (character !== '"') {
    return false;
  }

  if (state.inQuotes && nextCharacter === '"') {
    state.cell += '"';
    return "escaped-quote";
  }

  state.inQuotes = !state.inQuotes;
  return true;
};

const readSeparator = (state: ParseState, character: string | undefined) => {
  if (character !== "," || state.inQuotes) {
    return false;
  }

  pushCell(state);
  return true;
};

const readLineBreak = (
  state: ParseState,
  character: string | undefined,
  nextCharacter: string | undefined
) => {
  if ((character !== "\n" && character !== "\r") || state.inQuotes) {
    return false;
  }

  pushRow(state);
  return character === "\r" && nextCharacter === "\n" ? "crlf" : true;
};

const toRows = (csv: string) => {
  const state: ParseState = {
    cell: "",
    inQuotes: false,
    row: [],
    rows: [],
  };

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];
    const nextCharacter = csv[index + 1];
    const quoteResult = readQuotedCharacter(state, character, nextCharacter);

    if (quoteResult === "escaped-quote") {
      index += 1;
      continue;
    }

    if (quoteResult || readSeparator(state, character)) {
      continue;
    }

    const lineBreakResult = readLineBreak(state, character, nextCharacter);

    if (lineBreakResult === "crlf") {
      index += 1;
      continue;
    }

    if (lineBreakResult) {
      continue;
    }

    state.cell += character;
  }

  if (state.inQuotes) {
    throw new UserInputError("CSV has an unclosed quoted field.");
  }

  if (state.cell.length > 0 || state.row.length > 0) {
    pushRow(state);
  }

  return state.rows;
};

export const parseCsv = (csv: string): CsvRow[] => {
  const [headers, ...dataRows] = toRows(csv).filter((row) =>
    row.some((cell) => cell.trim().length > 0)
  );

  if (!headers || headers.length === 0) {
    throw new UserInputError("CSV file is empty or missing a header row.");
  }

  const normalizedHeaders = headers.map((header) => header.trim());

  if (normalizedHeaders.some((header) => header.length === 0)) {
    throw new UserInputError("CSV header contains an empty column name.");
  }

  return dataRows.map((row) =>
    Object.fromEntries(
      normalizedHeaders.map((header, index) => [header, row[index] ?? ""])
    )
  );
};
