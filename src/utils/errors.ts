export class UserInputError extends Error {
  override name = "UserInputError";
}

export const toErrorMessage = (error: unknown) => {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
};
