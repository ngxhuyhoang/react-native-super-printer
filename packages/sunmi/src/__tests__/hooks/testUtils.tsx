import { act, create, type TestRenderer } from 'react-test-renderer';

// React 18+/19's `act()` only flushes updates (and suppresses "not wrapped in act" warnings) when
// this global is set — Jest's plain `node` test environment doesn't set it automatically the way
// `@testing-library/react`'s own setup normally would.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Minimal `renderHook` — no host-component rendering needed for headless hooks. */
export function renderHook<T>(callback: () => T) {
  const result: { current: T } = { current: undefined as unknown as T };

  function Harness() {
    result.current = callback();
    return null;
  }

  let renderer!: TestRenderer;
  act(() => {
    renderer = create(<Harness />);
  });

  return {
    result,
    rerender: () => act(() => renderer.update(<Harness />)),
    unmount: () => act(() => renderer.unmount()),
  };
}
