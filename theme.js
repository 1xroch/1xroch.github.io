// The HTML starts in light mode. Restore a saved dark preference before first paint.
try {
  if (localStorage.getItem("rochdev-theme") === "dark") {
    document.documentElement.dataset.theme = "dark";
  }
} catch {
  /* Storage can be disabled on local files. */
}
