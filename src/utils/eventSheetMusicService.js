export function eventSheetMusicService(booking = {}) {
  const selected=booking.bookingDetails?.playlistService||booking.playlistService||'';
  const plan=String(booking.performancePlan||booking.bookingDetails?.performancePlan||'');
  const text=`${selected} ${plan}`;
  if (/pro[\s_-]*dj/i.test(text)) return 'Pro DJ service — before, between and after the live sets, up to the contracted finish time.';
  if (/band[\s_-]*member[\s_-]*dj/i.test(text)) return 'Band-member DJ service — before, between and after the live sets, up to the contracted finish time.';
  if (/manned[\s_-]*(?:playlist|dj)/i.test(text)) return 'Manned playlist service — before, between and after the live sets, as contracted.';
  if (/spotify[\s_-]*playlist|between[\s_-]*set[\s_-]*playlist|playlist dj service/i.test(text)) return 'Playlist music between the live sets, as contracted.';
  return '';
}
