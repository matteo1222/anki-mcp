import { z } from 'zod';

export const AnkiRequestSchema = z.object({
  action: z.string(),
  version: z.number(),
  params: z.record(z.any()).optional(),
  key: z.string().optional(),
});

export const AnkiResponseSchema = z.object({
  result: z.any(),
  error: z.string().nullable(),
});

export const CardSchema = z.object({
  cardId: z.number(),
  fields: z.record(z.string()),
  fieldOrder: z.number(),
  question: z.string(),
  answer: z.string(),
  modelName: z.string(),
  ord: z.number(),
  deckName: z.string(),
  css: z.string(),
  factor: z.number(),
  interval: z.number(),
  note: z.number(),
  type: z.number(),
  queue: z.number(),
  due: z.number(),
  reps: z.number(),
  lapses: z.number(),
  left: z.number(),
});

export const NoteSchema = z.object({
  noteId: z.number(),
  guid: z.string(),
  modelName: z.string(),
  tags: z.array(z.string()),
  fields: z.record(z.string()),
});

export const DeckSchema = z.object({
  name: z.string(),
  id: z.number(),
});

export type AnkiRequest = z.infer<typeof AnkiRequestSchema>;
export type AnkiResponse = z.infer<typeof AnkiResponseSchema>;
export type Card = z.infer<typeof CardSchema>;
export type Note = z.infer<typeof NoteSchema>;
export type Deck = z.infer<typeof DeckSchema>;

export interface CreateCardParams {
  deckName: string;
  modelName: string;
  fields: Record<string, string>;
  tags?: string[];
  options?: {
    allowDuplicate?: boolean;
    duplicateScope?: string;
    duplicateScopeOptions?: {
      deckName?: string;
      checkChildren?: boolean;
    };
  };
}

export interface SearchCardsParams {
  query: string;
}

export interface UpdateCardParams {
  noteId: number;
  fields: Record<string, string>;
  tags?: string[];
}

export interface DeleteCardParams {
  cardIds: number[];
}

export interface DeckStatsParams {
  deckName: string;
}