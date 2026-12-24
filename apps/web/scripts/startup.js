const content = document.getElementById("content_section");

document.getElementById("how_to_play").addEventListener("click", () => {
  content.textContent =
    "Listen to the melody first, and slow it down if you like. Then play it back: notes come down onto the keys, and " +
    "each one waits for you. Use your mouse, your finger or your computer keyboard. Finish a level to open the next " +
    "one, and play it with no mistakes for three stars.";
});

document.getElementById("about").addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = "https://github.com/yacinebe";
  link.textContent = "GitHub";
  content.replaceChildren(
    "This game was started by Yacine Berrada as part of the Ironhack curriculum. Feel free to share it. You can follow me on ",
    link,
    "."
  );
});
