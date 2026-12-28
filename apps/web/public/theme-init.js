// Terapkan tema sebelum render pertama agar mode gelap tidak flash terang.
// File eksternal (bukan inline) agar CSP bisa melarang inline script.
(function () {
  var stored = null;
  try { stored = localStorage.getItem("theme"); } catch (e) {}
  var dark = stored === "dark" || (stored !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? "#0b1f17" : "#f4fff7";
})();
