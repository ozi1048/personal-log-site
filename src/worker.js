// Production entry point. WordPress/Xserver used to send www and http visitors
// to https://calmapercorso.com; this keeps that behaviour without the server.
const CANONICAL_HOST = 'calmapercorso.com';

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    const isSiteHost = url.hostname === CANONICAL_HOST || url.hostname === `www.${CANONICAL_HOST}`;
    if (isSiteHost && (url.hostname !== CANONICAL_HOST || url.protocol !== 'https:')) {
      url.hostname = CANONICAL_HOST;
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
