// Installs the service worker, and offers to install the game where the browser allows it.

// Pages inside claude.ai have no service workers.
if ("serviceWorker" in navigator && !window.claude) {
  navigator.serviceWorker.register("./sw.js").catch(() => {}); // the game works without it
}

const button = document.getElementById("install");
if (button) {
  let offer = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    offer = event;
    button.hidden = false;
  });
  button.addEventListener("click", async () => {
    button.hidden = true;
    await offer?.prompt();
  });
  window.addEventListener("appinstalled", () => (button.hidden = true));
}
