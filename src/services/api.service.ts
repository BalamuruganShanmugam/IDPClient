export async function delay<T>(value: T, timeout = 350): Promise<T> {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(value), timeout);
  });
}
