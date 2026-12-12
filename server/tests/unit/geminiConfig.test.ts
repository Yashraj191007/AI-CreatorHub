import { describe, it, expect, afterEach } from 'vitest';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GEMINI_EMBEDDING_MODEL,
  getGeminiModel,
  getGeminiEmbeddingModel,
} from '../../utils/geminiConfig.js';

const ORIGINAL_GEMINI_MODEL = process.env.GEMINI_MODEL;
const ORIGINAL_GEMINI_EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL;

afterEach(() => {
  if (ORIGINAL_GEMINI_MODEL === undefined) {
    delete process.env.GEMINI_MODEL;
  } else {
    process.env.GEMINI_MODEL = ORIGINAL_GEMINI_MODEL;
  }
  if (ORIGINAL_GEMINI_EMBEDDING_MODEL === undefined) {
    delete process.env.GEMINI_EMBEDDING_MODEL;
  } else {
    process.env.GEMINI_EMBEDDING_MODEL = ORIGINAL_GEMINI_EMBEDDING_MODEL;
  }
});

describe('Gemini Model Configuration', () => {
  it('should default generation model to gemini-3.6-flash and embedding model to text-embedding-004', () => {
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_EMBEDDING_MODEL;

    expect(getGeminiModel()).toBe(DEFAULT_GEMINI_MODEL);
    expect(getGeminiModel()).toBe('gemini-3.6-flash');
    expect(getGeminiEmbeddingModel()).toBe(DEFAULT_GEMINI_EMBEDDING_MODEL);
    expect(getGeminiEmbeddingModel()).toBe('text-embedding-004');
  });

  it('should allow independent configuration of GEMINI_MODEL and GEMINI_EMBEDDING_MODEL', () => {
    process.env.GEMINI_MODEL = 'gemini-3.8-flash';
    process.env.GEMINI_EMBEDDING_MODEL = 'gemini-embedding-001';

    expect(getGeminiModel()).toBe('gemini-3.8-flash');
    expect(getGeminiEmbeddingModel()).toBe('gemini-embedding-001');
  });

  it('should throw clear configuration errors on invalid GEMINI_MODEL or GEMINI_EMBEDDING_MODEL', () => {
    process.env.GEMINI_MODEL = 'invalid-model-name';
    expect(() => getGeminiModel()).toThrow(/Invalid GEMINI_MODEL configuration/i);

    process.env.GEMINI_MODEL = '   ';
    expect(() => getGeminiModel()).toThrow(/Invalid GEMINI_MODEL configuration/i);

    process.env.GEMINI_EMBEDDING_MODEL = 'gpt-4o';
    expect(() => getGeminiEmbeddingModel()).toThrow(/Invalid GEMINI_EMBEDDING_MODEL configuration/i);
  });
});
