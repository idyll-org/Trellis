// The page's half of the Notes example: it lists, adds and removes notes
// through the JSON API. The server's Content-Security-Policy allows scripts
// from this site only, which is why this is a file and not inline.

const list = document.getElementById("notes");

async function load() {
  const notes = await (await fetch("/api/notes")).json();
  list.replaceChildren(...notes.map(item));
}

function item(note) {
  const li = document.createElement("li");
  li.textContent = note.text + " ";
  const gone = document.createElement("button");
  gone.textContent = "remove";
  gone.addEventListener("click", async () => {
    await fetch(`/api/notes/${note.id}`, { method: "DELETE" });
    load();
  });
  li.append(gone);
  return li;
}

document.getElementById("add").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("text");
  await fetch("/api/notes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: input.value }),
  });
  input.value = "";
  load();
});

load();
