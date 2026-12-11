import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import selfsigned from 'selfsigned';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CERT_DIR = path.join(__dirname, '.certs');
const KEY_PATH = path.join(CERT_DIR, 'server.key');
const CERT_PATH = path.join(CERT_DIR, 'server.crt');
const META_PATH = path.join(CERT_DIR, 'meta.json');

export function getLanIPv4Addresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push({ name, address: iface.address });
      }
    }
  }
  // Prefer typical Wi-Fi / Ethernet LAN subnets over virtual adapters (e.g. 192.168.*, 10.*, 172.16-31.*)
  addresses.sort((a, b) => {
    const score = (entry) => {
      const n = entry.name.toLowerCase();
      if (n.includes('wi-fi') || n.includes('wifi') || n.includes('wlan')) return 0;
      if (n.includes('ethernet') && !n.includes('vethernet')) return 1;
      if (entry.address.startsWith('192.168.')) return 2;
      if (entry.address.startsWith('10.')) return 3;
      if (n.includes('virtual') || n.includes('vethernet') || n.includes('wsl') || n.includes('docker')) return 9;
      return 5;
    };
    return score(a) - score(b);
  });
  return addresses;
}

export async function getOrCreateSelfSignedCert() {
  const lanIps = getLanIPv4Addresses().map((a) => a.address);
  const ipSignature = ['127.0.0.1', ...lanIps].sort().join(',');

  try {
    if (fs.existsSync(KEY_PATH) && fs.existsSync(CERT_PATH) && fs.existsSync(META_PATH)) {
      const meta = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
      const ageMs = Date.now() - (meta.createdAt || 0);
      if (meta.ipSignature === ipSignature && ageMs < 1000 * 60 * 60 * 24 * 30) {
        return {
          key: fs.readFileSync(KEY_PATH, 'utf8'),
          cert: fs.readFileSync(CERT_PATH, 'utf8')
        };
      }
    }
  } catch {
    // Regenerate on read error
  }

  const altNames = [
    { type: 2, value: 'localhost' },
    { type: 7, ip: '127.0.0.1' },
    ...lanIps.map((ip) => ({ type: 7, ip }))
  ];

  const attrs = [{ name: 'commonName', value: lanIps[0] || 'localhost' }];
  const pems = await Promise.resolve(
    selfsigned.generate(attrs, {
      days: 365,
      keySize: 2048,
      algorithm: 'sha256',
      extensions: [
        { name: 'basicConstraints', cA: false },
        { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
        { name: 'extKeyUsage', serverAuth: true },
        { name: 'subjectAltName', altNames }
      ]
    })
  );

  fs.mkdirSync(CERT_DIR, { recursive: true });
  fs.writeFileSync(KEY_PATH, pems.private, 'utf8');
  fs.writeFileSync(CERT_PATH, pems.cert, 'utf8');
  fs.writeFileSync(META_PATH, JSON.stringify({ createdAt: Date.now(), ipSignature }), 'utf8');

  return { key: pems.private, cert: pems.cert };
}
