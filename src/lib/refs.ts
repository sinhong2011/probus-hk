import { onCleanup } from "solid-js";

/**
 * A ref callback that can undo what it set up - an observer, a listener, a
 * third-party widget bound to the element.
 *
 * Solid 2 runs a ref callback the way it runs an effect's callback: it owns
 * nothing, so `onCleanup` inside one throws in development (and in production
 * only works by accident, on whatever scope happened to be current). The
 * cleanup is registered here instead, in the scope that calls this. Called
 * from JSX - `ref={refWithCleanup((el) => ...)}` - that is the scope that owns
 * the element: a row of a `For`, the inside of a `Show`, so the teardown runs
 * exactly when the element goes.
 *
 * `attach` returns its own teardown, as an effect's callback does. If the ref
 * fires again for a new element, the previous one is torn down first.
 */
export function refWithCleanup<T extends Element>(
  attach: (el: T) => (() => void) | void,
): (el: T) => void {
  let undo: (() => void) | void;
  onCleanup(() => {
    undo?.();
    undo = undefined;
  });
  return (el) => {
    undo?.();
    undo = attach(el);
  };
}
