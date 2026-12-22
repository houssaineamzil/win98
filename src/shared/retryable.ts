/** Runs `forget` when shared work fails, so the next caller starts it again. */
export const retryable = async <Result>(
  work: Promise<Result>,
  forget: () => void,
): Promise<Result> => {
  try {
    return await work;
  } catch (error) {
    forget();
    throw error;
  }
};
