/** Run an animation only while both its element and its tab are visible. */
export function observeVisibility(
  element: Element,
  onChange: (visible: boolean) => void,
  options?: IntersectionObserverInit,
) {
  let inView = false;
  let previous: boolean | undefined;
  const update = () => {
    const visible = inView && !document.hidden;
    if (visible === previous) return;
    previous = visible;
    onChange(visible);
  };
  const observer = new IntersectionObserver(entries => {
    inView = entries[entries.length - 1].isIntersecting;
    update();
  }, options);
  observer.observe(element);
  document.addEventListener("visibilitychange", update);
  return () => {
    observer.disconnect();
    observer.takeRecords();
    document.removeEventListener("visibilitychange", update);
  };
}
