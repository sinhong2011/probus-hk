/**
 * Puts the window back where it belongs after iOS's keyboard has gone.
 *
 * Since iOS 26, WebKit can leave the viewport where the keyboard pushed it
 * once the keyboard closes (`visualViewport.offsetTop` stays above zero, and
 * the layout viewport stays short). Everything fixed to the foot of the
 * window - the tab bar first - then floats a band above it with nothing
 * underneath. A page that scrolls recovers at the next touch; a page held to
 * the window - a route, with its map and its list - cannot scroll, so it
 * stayed broken. The rider reached that page from search, which is exactly
 * where the keyboard had just been up.
 *
 * A scroll made by the page is what makes WebKit measure again, so the cure
 * is one: when a field gives up focus, and whenever the root is locked or
 * unlocked, scroll the window a pixel and back - or, when it has no room to
 * scroll, to the top, which is where it is anyway.
 *
 * iOS only (`navigator.standalone` exists there and nowhere else), and the
 * Safari tab as well as the home-screen app: the bug is in WebKit's viewport,
 * not in the app shell.
 */
export function healViewportOnIos(): void {
  if (typeof window === "undefined" || !("standalone" in navigator)) return;

  const root = document.documentElement;
  const typing = () => {
    const el = document.activeElement;
    return el instanceof HTMLElement && el.matches("input, textarea, select, [contenteditable]");
  };

  const settle = () => {
    // Still typing: the keyboard is up and the viewport is where it should be.
    if (typing()) return;
    const x = window.scrollX;
    const y = window.scrollY;
    // Nowhere to go: a scroll to the top is the only one there is.
    if (root.scrollHeight <= window.innerHeight) {
      window.scrollTo(0, 0);
      return;
    }
    // A scroll to the same place is not a scroll; a pixel there and back is.
    // Programmatic, so it works on a root locked with overflow hidden too -
    // and keeps a list scrolled under a side panel where it was.
    window.scrollTo(x, y > 0 ? y - 1 : y + 1);
    requestAnimationFrame(() => window.scrollTo(x, y));
  };

  let pending = 0;
  const soon = (delay: number) => {
    window.clearTimeout(pending);
    pending = window.setTimeout(settle, delay);
  };

  // The keyboard takes a moment to leave; measure once it has.
  document.addEventListener("focusout", () => soon(320));

  // The keyboard can also go with no focusout - the field is unmounted by the
  // navigation it caused. The viewport growing back is the sign of that.
  const viewport = window.visualViewport;
  if (viewport) {
    let last = viewport.height;
    viewport.addEventListener("resize", () => {
      const grew = viewport.height > last + 40;
      last = viewport.height;
      if (grew || viewport.offsetTop > 0) soon(120);
    });
  }

  // A screen that holds itself to the window, a drawer, the map opened out:
  // each locks or frees the root with a class, and each is a moment the
  // viewport has to be right, because after it nothing can scroll it right.
  new MutationObserver(() => soon(60)).observe(root, {
    attributes: true,
    attributeFilter: ["class"],
  });
}
