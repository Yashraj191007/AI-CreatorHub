export const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';
export const DEFAULT_GEMINI_EMBEDDING_MODEL = 'text-embedding-004';

const GENERATION_MODEL_PATTERN = /^(models\/)?gemini-[a-zA-Z0-9._-]+$/;
const EMBEDDING_MODEL_PATTERN = /^(models\/)?(text-embedding|gemini-embedding)[a-zA-Z0-9._-]*$/;

/**
 * Resolves the configured Gemini generation model.
 * Uses GEMINI_MODEL when provided, falling back to DEFAULT_GEMINI_MODEL ('gemini-3.6-flash').
 * Throws a clear configuration error if GEMINI_MODEL is explicitly set to an invalid identifier.
 */
export function getGeminiModel(): string {
  const raw = process.env.GEMINI_MODEL;
  if (raw === undefined) {
    return DEFAULT_GEMINI_MODEL;
  }

  const trimmed = raw.trim();
  if (!trimmed || !GENERATION_MODEL_PATTERN.test(trimmed)) {
    throw new Error(
      `Invalid GEMINI_MODEL configuration: "${trimmed}". Expected a valid Gemini model identifier (e.g. "${DEFAULT_GEMINI_MODEL}").`
    );
  }

  return trimmed;
}

/**
 * Resolves the configured Gemini embedding model separately from the generation model.
 */
export function getGeminiEmbeddingModel(): string {
  const raw = process.env.GEMINI_EMBEDDING_MODEL;
  if (raw === undefined) {
    return DEFAULT_GEMINI_EMBEDDING_MODEL;
  }

  const trimmed = raw.trim();
  if (!trimmed || !EMBEDDING_MODEL_PATTERN.test(trimmed)) {
    throw new Error(
      `Invalid GEMINI_EMBEDDING_MODEL configuration: "${trimmed}". Expected a valid Gemini embedding model identifier (e.g. "${DEFAULT_GEMINI_EMBEDDING_MODEL}").`
    );
  }

  return trimmed;
}
