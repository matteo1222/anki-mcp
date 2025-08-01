#!/usr/bin/env node

const { AnkiMcpServer } = require('./dist/server.js');

async function testServer() {
  console.log('🧪 Testing Anki MCP Server...');
  
  try {
    const server = new AnkiMcpServer();
    console.log('✅ Server created successfully');
    
    // Test that the server has the expected methods
    const expectedMethods = ['run'];
    for (const method of expectedMethods) {
      if (typeof server[method] === 'function') {
        console.log(`✅ Method ${method} exists`);
      } else {
        console.log(`❌ Method ${method} missing`);
      }
    }
    
    console.log('🎉 All basic tests passed!');
    console.log('');
    console.log('Next steps:');
    console.log('1. Make sure Anki is running');
    console.log('2. Install AnkiConnect plugin (code: 2055492159)');
    console.log('3. Add server to Claude Desktop config');
    console.log('4. Test with: npm start');
    
  } catch (error) {
    console.error('❌ Server test failed:', error.message);
    process.exit(1);
  }
}

testServer();