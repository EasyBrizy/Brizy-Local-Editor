type Props = Record<string, unknown>;

interface React {
  createElement: (type: unknown, props: Props, ...children: unknown[]) => unknown;
  Fragment: unknown;
}

/**
 * `react/jsx-runtime` built on the `react` external, so one bundle runs on
 * React 18 and 19. React's own runtime runs only on the major it comes from;
 * `createElement` means the same on both.
 */
export function createJsxRuntime(react: React) {
  // As in React's own jsx(), a key spread in through props wins over the
  // third argument.
  const withKey = (props: Props, key: unknown): Props =>
    key === undefined || props.key !== undefined ? props : { ...props, key };

  // Dynamic children (one child, or a mapped array that carries its own keys)
  // stay in props.
  const jsx = (type: unknown, props: Props, key?: unknown) => react.createElement(type, withKey(props, key));

  // Static children have no keys: passing them as arguments, not as one array,
  // keeps React from asking for keys. Fewer than two would not stay an array.
  const jsxs = (type: unknown, props: Props, key?: unknown) => {
    const { children, ...rest } = props;

    return Array.isArray(children) && children.length > 1
      ? react.createElement(type, withKey(rest, key), ...children)
      : jsx(type, props, key);
  };

  const jsxDEV = (type: unknown, props: Props, key: unknown, isStaticChildren: boolean) =>
    isStaticChildren ? jsxs(type, props, key) : jsx(type, props, key);

  return { jsx, jsxs, jsxDEV, Fragment: react.Fragment };
}
