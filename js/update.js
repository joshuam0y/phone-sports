// Keeps open pages current. The site is static and browsers cache its files, so each page
// asks for version.json (never cached) and reloads itself when a newer version is out.
export const VERSION = document.querySelector('meta[name=version]')?.content ?? 'dev';
const TRIED = 'phone-sports-tried';

export function watchForUpdates(canReload, every = 45000) {
  let checking = false;
  const check = async () => {
    if (checking || document.hidden || !canReload()) return;
    checking = true;
    try {
      const { version } = await (await fetch('version.json', { cache: 'no-store' })).json();
      if (typeof version === 'string' && version !== VERSION && sessionStorage.getItem(TRIED) !== version) {
        await fetch(location.href, { cache: 'reload' }); // replaces the cached page itself
        if (canReload()) {
          sessionStorage.setItem(TRIED, version); // one attempt per version, never a reload loop
          location.reload();
        }
      }
    } catch { /* offline: try again later */ } finally { checking = false; }
  };
  check();
  setInterval(check, every);
  document.addEventListener('visibilitychange', check);
}
