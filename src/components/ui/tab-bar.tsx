/*
 * AshlarUI's tab bar (ashlarjs/ashlar-ui, packages/ui/src/components/tab-bar.tsx
 * @ 48da44a, MIT), copied in the registry way and set in this app's tokens.
 * Changes from upstream: the app's colour, motion and type tokens in place of
 * AshlarUI's; no count badge, so no locale provider; `class` arrays instead
 * of `cn`, which this app does not carry.
 *
 * Bottom navigation for phones: evenly spaced items, each an icon above its
 * label. The bar pads itself by the bottom safe-area inset, so it can sit
 * flush with the screen edge. With `indicator`, one pill sits behind the
 * active icon and glides to the next active item. It finds the active item by
 * its `data-active`, so it works with router links as well as `active`.
 *
 * The bar does not position itself: pass `relative`, or `fixed` with its
 * edges. Without tailwind-merge two position classes would fight, and the
 * one later in the stylesheet - not the one asked for - would win.
 */
import type { JSX, ValidComponent } from "@solidjs/web";
import { dynamic } from "@solidjs/web";
import { createSignal, onSettled, Show, omit } from "solid-js";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type TabBarProps = JSX.HTMLAttributes<HTMLElement> & {
  /** A pill behind the active icon that slides between items. Default false. */
  indicator?: boolean;
};

export function TabBar(props: TabBarProps) {
  const rest = omit(props, "class", "indicator", "children");
  const [pill, setPill] = createSignal<{ x: number; y: number } | null>(null, { ownedWrite: true });
  const [instant, setInstant] = createSignal(true, { ownedWrite: true });
  let nav: HTMLElement = undefined as never;

  const place = () => {
    const icon = nav.querySelector<HTMLElement>(
      '[data-slot="tab-bar-item"][data-active] [data-slot="tab-bar-icon"]',
    );
    if (!icon) return setPill(null);
    const a = icon.getBoundingClientRect();
    const o = nav.getBoundingClientRect();
    // From nothing, appear in place; afterwards, slide.
    setInstant(!pill() || reducedMotion());
    setPill({ x: a.left - o.left - nav.clientLeft, y: a.top - o.top - nav.clientTop });
    if (instant()) requestAnimationFrame(() => setInstant(reducedMotion()));
  };

  onSettled(() => {
    if (!props.indicator) return;
    place();
    const mutations = new MutationObserver(place);
    mutations.observe(nav, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-active"],
    });
    const sizes = new ResizeObserver(() => {
      setInstant(true);
      place();
    });
    sizes.observe(nav);
    return () => {
      mutations.disconnect();
      sizes.disconnect();
    };
  });

  return (
    <nav
      ref={(el: HTMLElement) => {
        nav = el;
      }}
      data-slot="tab-bar"
      data-indicator={props.indicator ? "" : undefined}
      class={[
        "pb-safe-bottom flex w-full min-w-0 items-stretch border-t border-border bg-background px-1",
        props.class,
      ]}
      {...rest}
    >
      <Show when={props.indicator && pill()}>
        {(p) => (
          <span
            aria-hidden="true"
            data-slot="tab-bar-indicator"
            class={[
              "pointer-events-none absolute top-0 left-0 h-7 w-12 rounded-full bg-primary-muted",
              !instant() &&
                "transition-[translate] duration-state ease-[var(--ease-spring)] motion-reduce:transition-none",
            ]}
            style={{ translate: `${p().x}px ${p().y}px` }}
          />
        )}
      </Show>
      {props.children}
    </nav>
  );
}

export type TabBarItemProps = Omit<JSX.HTMLAttributes<HTMLElement>, "children" | "ref"> & {
  /** Whatever the rendered element takes: a button's, or a router link's anchor. */
  ref?: unknown;
  /** Element or component to render, e.g. `"a"`. Default `button`. */
  as?: ValidComponent;
  href?: string;
  /** Glyph for the resting state. */
  icon: JSX.Element;
  /** Glyph shown while the item is active; the resting one if unsaid. */
  activeIcon?: JSX.Element;
  /** Visible label under the icon; also the accessible name. */
  label: JSX.Element;
  active?: boolean;
};

/** One destination. The hover, press and focus ring sit on the round icon pill. */
export function TabBarItem(props: TabBarItemProps) {
  const rest = omit(props, "class", "as", "icon", "activeIcon", "label", "active");
  const Tag = dynamic(() => props.as ?? "button");
  return (
    <Tag
      type={props.as ? undefined : "button"}
      data-slot="tab-bar-item"
      data-active={props.active ? "" : undefined}
      class={[
        "group/tab flex h-14 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-subtle-foreground no-underline outline-none transition-colors duration-state select-none data-active:text-primary [-webkit-tap-highlight-color:transparent]",
        props.class,
      ]}
      {...rest}
    >
      <span
        data-slot="tab-bar-icon"
        class="relative flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-state group-hover/tab:bg-secondary group-focus-visible/tab:ring-2 group-focus-visible/tab:ring-primary group-active/tab:bg-primary-muted [&_svg]:shrink-0"
      >
        {props.active && props.activeIcon ? props.activeIcon : props.icon}
      </span>
      <span
        data-slot="tab-bar-label"
        class={[
          "max-w-full truncate px-1 text-[0.69rem]",
          props.active ? "font-bold" : "font-semibold",
        ]}
      >
        {props.label}
      </span>
    </Tag>
  );
}
