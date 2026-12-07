#!/usr/bin/env node
// Local-only bridge for the Rose Street consoles.
// Binds to 127.0.0.1. Never 0.0.0.0. Off unless the room's checkbox is on.
// Your BIOS, ISOs, and ROMs stay in consoles/bios and consoles/games. This script does not read them.
import http from 'node:http';
import { spawn } from 'node:child_process';

const HOST = '127.0.0.1';
const PORT = Number(process.env.ROSE_BRIDGE_PORT || 47832);
let frame = null;

function isLoopback(addr) {
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || 'null');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
}

function forwardKey(ev) {
  if (!ev || !ev.down || !ev.key) return;
  const key = String(ev.key).slice(0, 16);
  if (process.platform === 'linux') {
    const child = spawn('xdotool', ['key', key.length === 1 ? key : ev.code || key], { stdio: 'ignore' });
    child.on('error', () => {});
  } else if (process.platform === 'win32') {
    const safe = key.replace(/'/g, '');
    const child = spawn('powershell.exe', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('${safe}')`], { stdio: 'ignore' });
    child.on('error', () => {});
  }
}

const capturePage = `<!doctype html>
<meta charset="utf-8"><title>Rose Street console bridge</title>
<style>body{font:16px system-ui,sans-serif;background:#14110e;color:#f3e6cf;margin:24px}button{font:inherit;padding:8px 14px}video{width:min(640px,100%);background:#000;margin-top:12px}</style>
<h1>Console bridge</h1>
<p>This page stays on this computer. Share the emulator window (PCSX2 or whichever you use). Frames go to the Rose Street TV at 127.0.0.1 only.</p>
<button id="go">Share emulator window</button>
<p id="msg"></p>
<video id="v" autoplay muted playsinline></video>
<script>
const msg = document.getElementById('msg');
document.getElementById('go').onclick = async () => {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 12 }, audio: false });
  const v = document.getElementById('v');
  v.srcObject = stream;
  await v.play();
  const c = document.createElement('canvas');
  const x = c.getContext('2d');
  const send = () => {
    if (!v.videoWidth) return;
    c.width = 480; c.height = Math.round(480 * v.videoHeight / v.videoWidth);
    x.drawImage(v, 0, 0, c.width, c.height);
    c.toBlob(async (blob) => {
      if (!blob) return;
      await fetch('/frame', { method: 'POST', body: blob });
    }, 'image/jpeg', 0.55);
  };
  setInterval(send, 120);
  msg.textContent = 'Sending frames to the TV.';
};
</script>`;

const server = http.createServer((req, res) => {
  const addr = req.socket.remoteAddress;
  if (!isLoopback(addr)) { res.writeHead(403); res.end('This bridge only talks to this computer.'); return; }
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const path = (req.url || '/').split('?')[0];
  if (path === '/frame' && req.method === 'POST') {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => { size += c.length; if (size < 2_000_000) chunks.push(c); });
    req.on('end', () => { frame = Buffer.concat(chunks); res.writeHead(204); res.end(); });
    return;
  }
  if (path === '/frame.jpg' && req.method === 'GET') {
    if (!frame) { res.writeHead(204); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'image/jpeg' });
    res.end(frame);
    return;
  }
  if (path === '/input' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 4000) body = ''; });
    req.on('end', () => {
      try { forwardKey(JSON.parse(body)); } catch (e) {}
      res.writeHead(204); res.end();
    });
    return;
  }
  if (path === '/' || path === '/capture') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(capturePage);
    return;
  }
  res.writeHead(404); res.end();
});

server.listen(PORT, HOST, () => {
  console.log('Rose Street console bridge on http://' + HOST + ':' + PORT + '/');
  console.log('Open that page and share the emulator window. Leave this running.');
  console.log('It is not reachable from other machines.');
});
