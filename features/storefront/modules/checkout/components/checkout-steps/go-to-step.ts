// The step is only read by the browser, so changing it must not ask the server for the whole page again
export const goToStep = (step: string, replace = false) =>
  window.history[replace ? "replaceState" : "pushState"](null, "", `?step=${step}`);
