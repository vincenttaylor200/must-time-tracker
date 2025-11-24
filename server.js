const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;

// SmartSuite API credentials - SECURED via environment variables
const SMARTSUITE_API_KEY = process.env.SMARTSUITE_API_KEY;
const SMARTSUITE_ACCOUNT_ID = process.env.SMARTSUITE_ACCOUNT_ID;

// Validate required environment variables
if (!SMARTSUITE_API_KEY || !SMARTSUITE_ACCOUNT_ID) {
    console.error('❌ ERROR: Missing required environment variables!');
    console.error('   Please set SMARTSUITE_API_KEY and SMARTSUITE_ACCOUNT_ID');
    process.exit(1);
}

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
    console.log(`${req.method} ${req.url}`);

    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, Account-Id'
        });
        res.end();
        return;
    }

    // API proxy requests
    if (req.url.startsWith('/api/')) {
        const apiPath = req.url.replace('/api', '');
        
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
            const options = {
                hostname: 'app.smartsuite.com',
                path: `/api/v1${apiPath}`,
                method: req.method,
                headers: {
                    'Authorization': `Token ${SMARTSUITE_API_KEY}`,
                    'Account-Id': SMARTSUITE_ACCOUNT_ID,
                    'Content-Type': 'application/json'
                }
            };

            console.log(`Proxying to: https://app.smartsuite.com/api/v1${apiPath}`);

            const proxyReq = https.request(options, (proxyRes) => {
                let responseData = '';
                proxyRes.on('data', chunk => { responseData += chunk; });
                proxyRes.on('end', () => {
                    res.writeHead(proxyRes.statusCode, {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*'
                    });
                    res.end(responseData);
                });
            });

            proxyReq.on('error', (e) => {
                console.error('Proxy error:', e);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: e.message }));
            });

            if (body) proxyReq.write(body);
            proxyReq.end();
        });
        return;
    }

    // Serve static files
    let filePath = req.url === '/' ? '/index.html' : req.url;
    filePath = path.join(__dirname, filePath);
    
    const ext = path.extname(filePath);
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                // If file not found, serve index.html (for SPA routing)
                fs.readFile(path.join(__dirname, 'index.html'), (err2, content2) => {
                    if (err2) {
                        res.writeHead(404);
                        res.end('File not found');
                    } else {
                        res.writeHead(200, { 'Content-Type': 'text/html' });
                        res.end(content2);
                    }
                });
            } else {
                res.writeHead(500);
                res.end('Server error');
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content);
        }
    });
});

server.listen(PORT, () => {
    console.log(`M.U.S.T. Time Tracker server running on port ${PORT}`);
});
