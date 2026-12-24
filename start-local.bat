@echo off
cd /d "%~dp0"
echo Starting Smart Wardrobe (with built-in CORS relay proxy)...
start "" "http://127.0.0.1:4174"
node server/local-server.mjs
