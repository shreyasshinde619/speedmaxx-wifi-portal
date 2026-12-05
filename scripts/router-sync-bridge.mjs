/**
 * Speedmaxx Local Router LAN Sync Bridge
 * -------------------------------------
 * Browsers cannot directly read your Wi-Fi router's ARP/DHCP table for security reasons.
 * Run this lightweight local bridge on the host PC or router controller:
 *
 *   node scripts/router-sync-bridge.mjs
 *
 * It inspects the live OS ARP neighbor table (`arp -a`) on your connected Wi-Fi subnet
 * and serves real discovered devices (IP + MAC addresses) on http://localhost:8787/api/devices
 * so the Speedmaxx portal displays live LAN devices when clicked "Sync Live LAN".
 */

import http from 'node:http';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);
const PORT = 8787;

function parseArpOutput(stdout) {
  const devices = [];
  const lines = stdout.split(/\r?\n/);
  let idx = 1;

  for (const line of lines) {
    // Matches Windows `arp -a`: 192.168.1.12   a4-83-e7-21-9b-04   dynamic
    const winMatch = line.match(
      /^\s*(\d+\.\d+\.\d+\.\d+)\s+([0-9a-fA-F]{2}(?:-[0-9a-fA-F]{2}){5})\s+(dynamic|static)/i
    );
    // Matches Linux/macOS `arp -an`
    const unixMatch = line.match(
      /\((\d+\.\d+\.\d+\.\d+)\)\s+at\s+([0-9a-fA-F]{1,2}(?::[0-9a-fA-F]{1,2}){5})/i
    );

    const match = winMatch || unixMatch;
    if (!match) continue;

    const ip = match[1];
    const mac = match[2].replace(/-/g, ':').toUpperCase();

    // Skip multicast / broadcast addresses
    if (ip.endsWith('.255') || ip.startsWith('224.') || ip.startsWith('239.') || mac === 'FF:FF:FF:FF:FF:FF') {
      continue;
    }

    const isGateway = ip.endsWith('.1') || ip.endsWith('.254');
    devices.push({
      id: `lan-${mac.replace(/:/g, '')}`,
      name: isGateway ? `Router Gateway (${ip})` : `LAN Device #${idx}`,
      manufacturer: isGateway ? 'Speedmaxx Gateway' : 'Wi-Fi / LAN Client',
      type: isGateway ? 'iot' : 'phone',
      ipAddress: ip,
      macAddress: mac,
      band: isGateway ? 'LAN' : '5 GHz',
      downloadMbps: 0,
      uploadMbps: 0,
      sessionDataGb: 0,
      activeDuration: 'Live ARP',
      signalPercent: 100,
      isBlocked: false,
      isTrusted: isGateway,
      lastSeen: 'Detected via ARP',
    });
    idx += 1;
  }
  return devices;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url === '/api/devices') {
    try {
      const cmd = process.platform === 'win32' ? 'arp -a' : 'arp -an';
      const { stdout } = await execAsync(cmd);
      const devices = parseArpOutput(stdout);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ devices, timestamp: new Date().toISOString() }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: String(err) }));
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Speedmaxx Router LAN Sync Bridge running at http://127.0.0.1:${PORT}/api/devices`);
});
