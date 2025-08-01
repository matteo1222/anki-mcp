import axios, { AxiosInstance } from 'axios';
import {
  AnkiRequest,
  AnkiResponseSchema,
  Card,
  Note,
  CreateCardParams,
  SearchCardsParams,
  UpdateCardParams,
  DeckStatsParams,
} from './types/anki.js';

export class AnkiConnectError extends Error {
  constructor(message: string, public readonly ankiError?: string) {
    super(message);
    this.name = 'AnkiConnectError';
  }
}

export class AnkiConnectClient {
  private client: AxiosInstance;
  private version = 6;

  constructor(
    host = 'localhost',
    port = 8765,
    timeout = 5000
  ) {
    this.client = axios.create({
      baseURL: `http://${host}:${port}`,
      timeout,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  private async request<T>(action: string, params?: Record<string, any>): Promise<T> {
    const payload: AnkiRequest = {
      action,
      version: this.version,
      params: params || {},
    };

    try {
      const response = await this.client.post('/', payload);
      const parsed = AnkiResponseSchema.parse(response.data);

      if (parsed.error) {
        throw new AnkiConnectError(`AnkiConnect error: ${parsed.error}`, parsed.error);
      }

      return parsed.result as T;
    } catch (error) {
      if (error instanceof AnkiConnectError) {
        throw error;
      }
      
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNREFUSED') {
          throw new AnkiConnectError(
            'Cannot connect to AnkiConnect. Make sure Anki is running and AnkiConnect plugin is installed.'
          );
        }
        throw new AnkiConnectError(`Network error: ${error.message}`);
      }

      throw new AnkiConnectError(`Unexpected error: ${error}`);
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.request('version');
      return true;
    } catch {
      return false;
    }
  }

  async getVersion(): Promise<number> {
    return this.request<number>('version');
  }

  async getDeckNames(): Promise<string[]> {
    return this.request<string[]>('deckNames');
  }

  async getDecks(): Promise<Record<string, number>> {
    return this.request<Record<string, number>>('getDecks');
  }

  async createDeck(deckName: string): Promise<number> {
    return this.request<number>('createDeck', { deck: deckName });
  }

  async deleteDeck(deckName: string, cardsToo = false): Promise<void> {
    await this.request('deleteDeck', { deck: deckName, cardsToo });
  }

  async getDeckStats(params: DeckStatsParams): Promise<any> {
    return this.request('getDeckStats', { deck: params.deckName });
  }

  async addNote(params: CreateCardParams): Promise<number> {
    const note = {
      deckName: params.deckName,
      modelName: params.modelName,
      fields: params.fields,
      tags: params.tags || ['mcp-generated'],
      options: params.options,
    };

    return this.request<number>('addNote', { note });
  }

  async updateNoteFields(params: UpdateCardParams): Promise<void> {
    const note = {
      id: params.noteId,
      fields: params.fields,
    };

    await this.request('updateNoteFields', { note });

    if (params.tags) {
      await this.request('updateNoteTags', {
        note: params.noteId,
        tags: params.tags,
      });
    }
  }

  async deleteNotes(noteIds: number[]): Promise<void> {
    await this.request('deleteNotes', { notes: noteIds });
  }

  async findNotes(query: string): Promise<number[]> {
    return this.request<number[]>('findNotes', { query });
  }

  async notesInfo(noteIds: number[]): Promise<Note[]> {
    return this.request<Note[]>('notesInfo', { notes: noteIds });
  }

  async findCards(query: string): Promise<number[]> {
    return this.request<number[]>('findCards', { query });
  }

  async cardsInfo(cardIds: number[]): Promise<Card[]> {
    return this.request<Card[]>('cardsInfo', { cards: cardIds });
  }

  async searchCards(params: SearchCardsParams): Promise<Card[]> {
    const cardIds = await this.findCards(params.query);
    if (cardIds.length === 0) {
      return [];
    }
    return this.cardsInfo(cardIds);
  }

  async searchNotes(query: string): Promise<Note[]> {
    const noteIds = await this.findNotes(query);
    if (noteIds.length === 0) {
      return [];
    }
    return this.notesInfo(noteIds);
  }

  async getCardsForReview(deckName?: string): Promise<Card[]> {
    const query = deckName ? `deck:"${deckName}" is:due` : 'is:due';
    return this.searchCards({ query });
  }

  async answerCard(cardId: number, ease: number): Promise<void> {
    await this.request('answerCard', { cardId, ease });
  }

  async getModelNames(): Promise<string[]> {
    return this.request<string[]>('modelNames');
  }

  async getModelFieldNames(modelName: string): Promise<string[]> {
    return this.request<string[]>('modelFieldNames', { modelName });
  }
}