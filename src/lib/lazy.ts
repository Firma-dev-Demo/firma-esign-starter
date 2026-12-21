// Creates the real object on first use, not when the module loads.
// `next build` loads every module, but on Cloudflare the env values exist only at runtime,
// so a client built at import time would crash the build.
export function lazy<T extends object>(create: () => T): T {
  let instance: T | undefined;
  return new Proxy({} as T, {
    get(_target, prop) {
      instance ??= create();
      const value = Reflect.get(instance, prop, instance);
      return typeof value === "function" ? value.bind(instance) : value;
    },
  });
}
