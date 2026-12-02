import test from 'node:test';
import assert from 'node:assert/strict';
import {assertProductionBackendUrl} from './productionBackendGuard.js';
test('production builds reject missing, local and HTTP backend addresses',()=>{
  for(const value of ['', 'http://localhost:4000', 'https://localhost:4000', 'https://127.0.0.1:4000', 'https://[::1]', 'http://tsc-backend-v2.onrender.com']) {
    assert.throws(()=>assertProductionBackendUrl(value,{command:'build',mode:'production'}),/Production build/);
  }
  assert.doesNotThrow(()=>assertProductionBackendUrl('https://tsc-backend-v2.onrender.com',{command:'build',mode:'production'}));
  assert.doesNotThrow(()=>assertProductionBackendUrl('http://localhost:4000',{command:'serve',mode:'development'}));
});
