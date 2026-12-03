import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

test('public highlights render native playback controls with no social navigation or automatic downloads', async () => {
 const server=await createServer({optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true},logLevel:'error'});
 try{
  const {default:Highlights}=await server.ssrLoadModule('/src/components/MusicianSocialPosts.jsx');
  const html=renderToStaticMarkup(React.createElement(Highlights,{posts:[{key:'clip',platform:'Instagram',videoUrl:'https://res.cloudinary.com/tsc/video/upload/a.mp4',imageUrl:'https://res.cloudinary.com/tsc/video/upload/so_0/a.jpg',linkUrl:'https://instagram.com/person',embedUrl:'https://instagram.com/embed/'}]}));
  assert.match(html,/<video\b/);assert.match(html,/controls=""/);assert.match(html,/plays[Ii]nline=""/);assert.match(html,/preload="none"/);
  assert.doesNotMatch(html,/<a\b|<iframe\b|instagram\.com|tiktok\.com|facebook\.com/);assert.doesNotMatch(html,/autoplay/i);
 }finally{await server.close();}
});
