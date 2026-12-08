// Lanceur du menu de triche : charge toujours la dernière version de menu.js
// (évite que le navigateur garde une ancienne version en cache).
export default async function setup(api) {
  const url = new URL("menu.js", import.meta.url);
  url.searchParams.set("v", String(Date.now()));
  const m = await import(url.href);
  return m.default(api);
}
