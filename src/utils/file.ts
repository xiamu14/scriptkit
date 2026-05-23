import { resolve } from "node:path";
import { UserInputError } from "./errors.ts";

export const readTextFile = async (filePath: string) => {
  const resolvedPath = resolve(filePath);
  const file = Bun.file(resolvedPath);

  if (!(await file.exists())) {
    throw new UserInputError(`File not found: ${resolvedPath}`);
  }

  return {
    path: resolvedPath,
    text: await file.text(),
  };
};
