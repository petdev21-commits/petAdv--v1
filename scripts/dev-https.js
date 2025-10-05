const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// Create a simple HTTPS server for development
const https = require('https');
const next = require('next');

const dev = process.env.NODE_ENV !== 'production';
const hostname = 'localhost';
const port = 3000;

// Create a self-signed certificate for development
const selfsigned = require('selfsigned');
const attrs = [{ name: 'commonName', value: 'localhost' }];
const pems = selfsigned.generate(attrs, { days: 365 });

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = https.createServer({
    key: pems.private,
    cert: pems.cert,
  }, (req, res) => {
    handle(req, res);
  });

  server.listen(port, (err) => {
    if (err) throw err;
    console.log(`> Ready on https://${hostname}:${port}`);
    console.log('> Camera access should now work!');
  });
});
