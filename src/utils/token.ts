import { encode } from "gpt-tokenizer";

export const countTokens = (text: string) => encode(text).length;
