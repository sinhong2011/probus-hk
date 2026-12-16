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
 * is one: when a field gives up focus, when the keyboard's room is given
 * back, when the app comes back to the front, and whenever the root is
 * locked or unlocked, scroll the window a pixel and back - giving a screen
 * held to the window the room to do it - and in a home-screen app, keep at
 * it while the window is still shorter than the screen.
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

  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;

  /**
   * A home-screen app owns the whole screen, so a window shorter than the
   * screen is a window iOS has left short. In a Safari tab the toolbars make
   * the two differ on purpose, and nothing can be read from it.
   */
  const short = () => {
    if (!standalone) return false;
    const portrait = window.matchMedia("(orientation: portrait)").matches;
    const tall = portrait
      ? Math.max(screen.width, screen.height)
      : Math.min(screen.width, screen.height);
    return window.innerHeight < tall - 1;
  };

  /**
   * A scroll the page makes itself, which is what has WebKit measure the
   * viewport again. A scroll to where the window already is is not a scroll,
   * and a screen held to the window has nowhere to go - so the root is given
   * two pixels of room for the moment it takes, and handed back after.
   */
  const nudge = () => {
    const x = window.scrollX;
    const y = window.scrollY;
    const roomless = root.scrollHeight <= window.innerHeight;
    // Min-height, not padding: the root is border-box, and padding inside a
    // root held at 100% gives it no more room than it had.
    const floor = root.style.minHeight;
    if (roomless) root.style.minHeight = "calc(100% + 2px)";
    // Programmatic, so it works on a root locked with overflow hidden too -
    // and keeps a list scrolled under a side panel where it was.
    window.scrollTo(x, y > 0 ? y - 1 : y + 1);
    requestAnimationFrame(() => {
      window.scrollTo(x, y);
      if (roomless) root.style.minHeight = floor;
    });
  };

  let tries = 0;
  const settle = () => {
    // Still typing: the keyboard is up and the viewport is where it should be.
    if (typing()) return;
    nudge();
    // The keyboard leaves over a few hundred milliseconds and the viewport
    // can be read mid-way; look again while it is still short of the screen.
    if (short() && tries++ < 6) soon(180, false);
  };

  let pending = 0;
  const soon = (delay: number, fresh = true) => {
    if (fresh) tries = 0;
    window.clearTimeout(pending);
    pending = window.setTimeout(settle, delay);
  };

  /*
   * A link followed from a field - a search result - takes the field off the
   * screen with the keyboard still up, and the keyboard then leaves over a
   * screen that cannot scroll. Let go of the field first, on the screen that
   * can, so the keyboard is gone before the next screen is drawn.
   */
  document.addEventListener(
    "click",
    (event) => {
      const el = document.activeElement;
      if (!typing() || !(el instanceof HTMLElement)) return;
      const target = event.target;
      if (target instanceof Element && target.closest("a[href]") && !el.contains(target)) {
        el.blur();
      }
    },
    true,
  );

  // Coming back to the app is another moment iOS can hand back a short window.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") soon(120);
  });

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
