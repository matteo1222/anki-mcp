#!/usr/bin/env node

import { AnkiMcpServer } from './server.js';

async function main(): Promise<void> {
  const ankiHost = process.env.ANKI_HOST || 'localhost';
  const ankiPort = parseInt(process.env.ANKI_PORT || '8765', 10);

  const server = new AnkiMcpServer(ankiHost, ankiPort);

  process.on('SIGINT', () => {
    console.error('\nShutting down Anki MCP Server...');
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.error('\nShutting down Anki MCP Server...');
    process.exit(0);
  });

  try {
    await server.run();
  } catch (error) {
    console.error('Failed to start Anki MCP Server:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}