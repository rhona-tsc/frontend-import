export function driveVideoEmbed(value) {
  try {
    const url=new URL(String(value||''));
    if(url.protocol!=='https:'||url.hostname!=='drive.google.com'||url.username||url.password)return '';
    const id=url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1];
    return id?`https://drive.google.com/file/d/${id}/preview`:'';
  } catch { return ''; }
}
