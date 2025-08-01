import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { AnkiConnectClient, AnkiConnectError } from './anki-client.js';

export class AnkiMcpServer {
  private server: Server;
  private ankiClient: AnkiConnectClient;

  constructor(ankiHost = 'localhost', ankiPort = 8765) {
    this.server = new Server(
      {
        name: 'anki-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.ankiClient = new AnkiConnectClient(ankiHost, ankiPort);
    this.setupHandlers();
  }

  private setupHandlers(): void {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'test_connection',
            description: 'Test connection to AnkiConnect',
            inputSchema: {
              type: 'object',
              properties: {},
            },
          },
          {
            name: 'create_card',
            description: 'Create a new flashcard in Anki',
            inputSchema: {
              type: 'object',
              properties: {
                deckName: {
                  type: 'string',
                  description: 'Name of the deck to add the card to',
                },
                modelName: {
                  type: 'string',
                  description: 'Name of the note type/model to use',
                  default: 'Basic',
                },
                fields: {
                  type: 'object',
                  description: 'Fields for the card (e.g., Front, Back)',
                  additionalProperties: { type: 'string' },
                },
                tags: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Tags to add to the card',
                  default: ['mcp-generated'],
                },
              },
              required: ['deckName', 'modelName', 'fields'],
            },
          },
          {
            name: 'search_cards',
            description: 'Search for cards in Anki using Anki query syntax',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'Anki search query (e.g., "deck:Spanish", "tag:vocabulary")',
                },
              },
              required: ['query'],
            },
          },
          {
            name: 'update_card',
            description: 'Update an existing card in Anki',
            inputSchema: {
              type: 'object',
              properties: {
                noteId: {
                  type: 'number',
                  description: 'ID of the note to update',
                },
                fields: {
                  type: 'object',
                  description: 'Fields to update',
                  additionalProperties: { type: 'string' },
                },
                tags: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'New tags for the card',
                },
              },
              required: ['noteId', 'fields'],
            },
          },
          {
            name: 'delete_notes',
            description: 'Delete notes (and their cards) from Anki',
            inputSchema: {
              type: 'object',
              properties: {
                noteIds: {
                  type: 'array',
                  items: { type: 'number' },
                  description: 'IDs of notes to delete',
                },
              },
              required: ['noteIds'],
            },
          },
          {
            name: 'list_decks',
            description: 'List all available decks in Anki',
            inputSchema: {
              type: 'object',
              properties: {},
            },
          },
          {
            name: 'create_deck',
            description: 'Create a new deck in Anki',
            inputSchema: {
              type: 'object',
              properties: {
                deckName: {
                  type: 'string',
                  description: 'Name of the deck to create',
                },
              },
              required: ['deckName'],
            },
          },
          {
            name: 'get_deck_stats',
            description: 'Get statistics for a specific deck',
            inputSchema: {
              type: 'object',
              properties: {
                deckName: {
                  type: 'string',
                  description: 'Name of the deck to get stats for',
                },
              },
              required: ['deckName'],
            },
          },
          {
            name: 'get_cards_for_review',
            description: 'Get cards that are due for review',
            inputSchema: {
              type: 'object',
              properties: {
                deckName: {
                  type: 'string',
                  description: 'Name of the deck (optional - if not provided, gets cards from all decks)',
                },
              },
            },
          },
          {
            name: 'get_model_names',
            description: 'Get all available note types/models',
            inputSchema: {
              type: 'object',
              properties: {},
            },
          },
          {
            name: 'get_model_fields',
            description: 'Get field names for a specific note type/model',
            inputSchema: {
              type: 'object',
              properties: {
                modelName: {
                  type: 'string',
                  description: 'Name of the model to get fields for',
                },
              },
              required: ['modelName'],
            },
          },
        ],
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        const { name, arguments: args } = request.params;

        switch (name) {
          case 'test_connection':
            return await this.handleTestConnection();

          case 'create_card':
            return await this.handleCreateCard(args);

          case 'search_cards':
            return await this.handleSearchCards(args);

          case 'update_card':
            return await this.handleUpdateCard(args);

          case 'delete_notes':
            return await this.handleDeleteNotes(args);

          case 'list_decks':
            return await this.handleListDecks();

          case 'create_deck':
            return await this.handleCreateDeck(args);

          case 'get_deck_stats':
            return await this.handleGetDeckStats(args);

          case 'get_cards_for_review':
            return await this.handleGetCardsForReview(args);

          case 'get_model_names':
            return await this.handleGetModelNames();

          case 'get_model_fields':
            return await this.handleGetModelFields(args);

          default:
            throw new McpError(
              ErrorCode.MethodNotFound,
              `Unknown tool: ${name}`
            );
        }
      } catch (error) {
        if (error instanceof McpError) {
          throw error;
        }

        if (error instanceof AnkiConnectError) {
          throw new McpError(
            ErrorCode.InternalError,
            `AnkiConnect error: ${error.message}`
          );
        }

        throw new McpError(
          ErrorCode.InternalError,
          `Unexpected error: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    });
  }

  private async handleTestConnection(): Promise<{ content: Array<{ type: string; text: string }> }> {
    const isConnected = await this.ankiClient.testConnection();
    
    if (isConnected) {
      const version = await this.ankiClient.getVersion();
      return {
        content: [{ 
          type: 'text', 
          text: `Successfully connected to AnkiConnect (version ${version})` 
        }],
      };
    } else {
      return {
        content: [{ 
          type: 'text', 
          text: 'Failed to connect to AnkiConnect. Make sure Anki is running and AnkiConnect plugin is installed.' 
        }],
      };
    }
  }

  private async handleCreateCard(args: any): Promise<{ content: Array<{ type: string; text: string }> }> {
    const schema = z.object({
      deckName: z.string(),
      modelName: z.string(),
      fields: z.record(z.string()),
      tags: z.array(z.string()).optional(),
    });

    const params = schema.parse(args);
    const noteId = await this.ankiClient.addNote({
      deckName: params.deckName,
      modelName: params.modelName,
      fields: params.fields,
      tags: params.tags || ['mcp-generated'],
    });

    return {
      content: [{ 
        type: 'text', 
        text: `Successfully created card with note ID: ${noteId}` 
      }],
    };
  }

  private async handleSearchCards(args: any): Promise<{ content: Array<{ type: string; text: string }> }> {
    const schema = z.object({
      query: z.string(),
    });

    const params = schema.parse(args);
    const cards = await this.ankiClient.searchCards({ query: params.query });

    return {
      content: [{ 
        type: 'text', 
        text: `Found ${cards.length} cards:\n${JSON.stringify(cards, null, 2)}` 
      }],
    };
  }

  private async handleUpdateCard(args: any): Promise<{ content: Array<{ type: string; text: string }> }> {
    const schema = z.object({
      noteId: z.number(),
      fields: z.record(z.string()),
      tags: z.array(z.string()).optional(),
    });

    const params = schema.parse(args);
    const updateParams: any = {
      noteId: params.noteId,
      fields: params.fields,
    };
    
    if (params.tags !== undefined) {
      updateParams.tags = params.tags;
    }
    
    await this.ankiClient.updateNoteFields(updateParams);

    return {
      content: [{ 
        type: 'text', 
        text: `Successfully updated note ID: ${params.noteId}` 
      }],
    };
  }

  private async handleDeleteNotes(args: any): Promise<{ content: Array<{ type: string; text: string }> }> {
    const schema = z.object({
      noteIds: z.array(z.number()),
    });

    const params = schema.parse(args);
    await this.ankiClient.deleteNotes(params.noteIds);

    return {
      content: [{ 
        type: 'text', 
        text: `Successfully deleted ${params.noteIds.length} notes` 
      }],
    };
  }

  private async handleListDecks(): Promise<{ content: Array<{ type: string; text: string }> }> {
    const deckNames = await this.ankiClient.getDeckNames();
    
    return {
      content: [{ 
        type: 'text', 
        text: `Available decks:\n${deckNames.map(name => `- ${name}`).join('\n')}` 
      }],
    };
  }

  private async handleCreateDeck(args: any): Promise<{ content: Array<{ type: string; text: string }> }> {
    const schema = z.object({
      deckName: z.string(),
    });

    const params = schema.parse(args);
    const deckId = await this.ankiClient.createDeck(params.deckName);

    return {
      content: [{ 
        type: 'text', 
        text: `Successfully created deck "${params.deckName}" with ID: ${deckId}` 
      }],
    };
  }

  private async handleGetDeckStats(args: any): Promise<{ content: Array<{ type: string; text: string }> }> {
    const schema = z.object({
      deckName: z.string(),
    });

    const params = schema.parse(args);
    const stats = await this.ankiClient.getDeckStats({ deckName: params.deckName });

    return {
      content: [{ 
        type: 'text', 
        text: `Stats for deck "${params.deckName}":\n${JSON.stringify(stats, null, 2)}` 
      }],
    };
  }

  private async handleGetCardsForReview(args: any): Promise<{ content: Array<{ type: string; text: string }> }> {
    const schema = z.object({
      deckName: z.string().optional(),
    });

    const params = schema.parse(args);
    const cards = await this.ankiClient.getCardsForReview(params.deckName);

    return {
      content: [{ 
        type: 'text', 
        text: `Found ${cards.length} cards due for review:\n${JSON.stringify(cards, null, 2)}` 
      }],
    };
  }

  private async handleGetModelNames(): Promise<{ content: Array<{ type: string; text: string }> }> {
    const modelNames = await this.ankiClient.getModelNames();

    return {
      content: [{ 
        type: 'text', 
        text: `Available models:\n${modelNames.map(name => `- ${name}`).join('\n')}` 
      }],
    };
  }

  private async handleGetModelFields(args: any): Promise<{ content: Array<{ type: string; text: string }> }> {
    const schema = z.object({
      modelName: z.string(),
    });

    const params = schema.parse(args);
    const fields = await this.ankiClient.getModelFieldNames(params.modelName);

    return {
      content: [{ 
        type: 'text', 
        text: `Fields for model "${params.modelName}":\n${fields.map(field => `- ${field}`).join('\n')}` 
      }],
    };
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Anki MCP Server running on stdio');
  }
}