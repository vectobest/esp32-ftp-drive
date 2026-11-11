// Usage: npm run check:device
// Checks the ESP32 HTTP API and FTP login using the values in backend/.env.
import { loadTarget, getTarget } from '../services/deviceTarget.js';
import { connectDB } from '../config/db.js';
import { getDeviceStatus, getStorageInfo } from '../services/deviceService.js';
import { listFiles, disconnectFromNAS } from '../services/ftpService.js';
import mongoose from 'mongoose';

await connectDB();
await loadTarget();
console.log('Target:', getTarget());
const s = await getDeviceStatus();
console.log('HTTP status:', s.connected ? 'OK' : `FAILED (${s.error})`);
if (s.connected) console.log('  wifi', s.wifi, '\n  sd', s.sd);
try { console.log('Storage:', await getStorageInfo()); } catch (e) { console.log('Storage: FAILED', e.message); }
try { const items = await listFiles('/'); console.log(`FTP list /: OK (${items.length} entries)`); }
catch (e) { console.log('FTP: FAILED', e.message); }
disconnectFromNAS();
await mongoose.disconnect();
