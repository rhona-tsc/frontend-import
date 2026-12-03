const cleanUrl = value => String(value || '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
const httpsUrl = value => {
  try {
    const url = new URL(cleanUrl(value));
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
};

// Social embeds include their own outbound navigation. Only native, hosted
// media may become a playable highlight; a social post URL is never a video.
export const hostedHighlightVideo = value => {
  const source = httpsUrl(value);
  if (!source) return '';
  const url = new URL(source);
  return url.hostname === 'res.cloudinary.com' && /^\/[^/]+\/video\/upload\//.test(url.pathname) && /\.(?:mp4|webm|ogv|m4v)$/i.test(url.pathname) ? source : '';
};

export const getMusicianSocialPosts = musician => {
  const links = [
    ...(Array.isArray(musician?.socialHighlightPostLinks) ? musician.socialHighlightPostLinks : []),
    ...(Array.isArray(musician?.functionBandVideoLinks) ? musician.functionBandVideoLinks : []),
    ...(Array.isArray(musician?.originalBandVideoLinks) ? musician.originalBandVideoLinks : []),
  ];
  const seen = new Set();
  return links.flatMap(item => {
    if (!item || item.visible === false) return [];
    const type = String(item.mediaType || '').toLowerCase();
    const videoUrl = type === 'video' ? hostedHighlightVideo(item.mediaUrl) : '';
    const imageUrl = httpsUrl(type === 'image' ? item.mediaUrl || item.thumbnailUrl : item.thumbnailUrl);
    if (!videoUrl && !imageUrl) return [];
    const mediaKey = videoUrl || imageUrl;
    if (seen.has(mediaKey)) return [];
    seen.add(mediaKey);
    const platform = ({ instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook' })[String(item.platform || '').toLowerCase()] || 'Social';
    return [{ key: `social-${item._id || mediaKey}`, platform, videoUrl, imageUrl }];
  });
};
