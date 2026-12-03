import test from 'node:test';
import assert from 'node:assert/strict';
import { getMusicianSocialPosts, hostedHighlightVideo } from './musicianSocialPosts.js';
const video = 'https://res.cloudinary.com/tsc/video/upload/v123/musicians/a/social/instagram/1.mp4';
const image = 'https://res.cloudinary.com/tsc/image/upload/poster.jpg';

test('saved videos play from our media host and never carry profile or embed links', () => {
 const [post] = getMusicianSocialPosts({socialHighlightPostLinks:[{_id:'a',platform:'instagram',mediaType:'video',mediaUrl:video,thumbnailUrl:image,url:'https://instagram.com/reel/secret/',embedUrl:'https://instagram.com/embed'}]});
 assert.equal(post.videoUrl,video);assert.equal(post.imageUrl,image);
 for (const key of ['url','linkUrl','embedUrl','providerMediaId']) assert.equal(key in post,false);
 assert.equal(JSON.stringify(post).includes('instagram.com'),false);
});
test('rejects social embeds and unhosted video sources, including disguised Cloudinary hosts', () => {
 for (const url of ['https://instagram.com/reel/example/','https://www.tiktok.com/player/v1/123','https://res.cloudinary.com.evil.com/tsc/video/upload/test.mp4','http://res.cloudinary.com/tsc/video/upload/test.mp4','https://res.cloudinary.com/tsc/image/upload/test.jpg','javascript:alert(1)']) assert.equal(hostedHighlightVideo(url),'');
 assert.deepEqual(getMusicianSocialPosts({socialHighlightPostLinks:[{platform:'tiktok',mediaType:'embed',mediaUrl:'https://www.tiktok.com/player/v1/123'}]}),[]);
});
test('preserves photos, deduplicates media and respects hidden highlights', () => {
 const posts=getMusicianSocialPosts({socialHighlightPostLinks:[{mediaType:'image',mediaUrl:image},{_id:'duplicate',mediaType:'image',mediaUrl:image},{mediaType:'video',mediaUrl:video,visible:false}]});
 assert.equal(posts.length,1);assert.equal(posts[0].imageUrl,image);assert.equal(posts[0].videoUrl,'');
});
test('old cover-only imports remain photos; failed or unavailable videos have a safe poster', () => {
 const posts=getMusicianSocialPosts({socialHighlightPostLinks:[{platform:'instagram',mediaType:'image',mediaUrl:image},{platform:'tiktok',mediaType:'embed',mediaUrl:'https://www.tiktok.com/player/v1/123',thumbnailUrl:'https://example.com/cover.jpg'}]});
 assert.equal(posts.length,2);assert.ok(posts.every(p=>!p.videoUrl));assert.ok(posts.every(p=>!('embedUrl'in p)));
});
