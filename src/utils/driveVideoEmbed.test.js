import test from 'node:test';import assert from 'node:assert/strict';import {driveVideoEmbed} from './driveVideoEmbed.js';
test('shared Drive video links use the native preview while other hosts and credentials are rejected',()=>{
 assert.equal(driveVideoEmbed('https://drive.google.com/file/d/abc_123-x/view?usp=sharing'),'https://drive.google.com/file/d/abc_123-x/preview');
 for(const value of ['javascript:alert(1)','https://drive.google.com.evil.test/file/d/abc/view','https://user@drive.google.com/file/d/abc/view','https://drive.google.com/drive/folders/abc'])assert.equal(driveVideoEmbed(value),'');
});
