#!/usr/bin/env node
'use strict';

// A plain TCP listener standing in for a real thermal/POS printer, so
// @super-printer/tcp can be verified end-to-end (did the exact bytes arrive?) without any
// physical hardware. Android emulator reaches this via 10.0.2.2:9100; iOS Simulator reaches it
// directly via 127.0.0.1:9100 (it shares the host's network namespace).

const net = require('net');

const PORT = Number(process.argv[2] || process.env.PORT || 9100);

const server = net.createServer((socket) => {
  const remote = `${socket.remoteAddress}:${socket.remotePort}`;
  console.log(`[fake-printer-server] connection opened from ${remote}`);

  socket.on('data', (chunk) => {
    console.log(`[fake-printer-server] ${remote} -> ${chunk.length} byte(s): ${chunk.toString('hex')}`);
  });

  socket.on('end', () => {
    console.log(`[fake-printer-server] ${remote} sent FIN (clean close)`);
  });

  socket.on('close', (hadError) => {
    console.log(`[fake-printer-server] connection from ${remote} closed${hadError ? ' due to error' : ''}`);
  });

  socket.on('error', (err) => {
    console.error(`[fake-printer-server] socket error from ${remote}: ${err.message}`);
  });
});

server.on('error', (err) => {
  console.error(`[fake-printer-server] server error: ${err.message}`);
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[fake-printer-server] listening on 0.0.0.0:${PORT}`);
  console.log(`[fake-printer-server]   Android emulator -> connect to 10.0.2.2:${PORT}`);
  console.log(`[fake-printer-server]   iOS Simulator     -> connect to 127.0.0.1:${PORT} or localhost:${PORT}`);
});
