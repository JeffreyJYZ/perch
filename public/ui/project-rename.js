// Inline project-name editor for one group header. The rail owns drawing and the
// saved map; this file owns only the temporary input and its Enter/Escape/blur end.

export function beginRename(summary, worktree, name, current, save, redraw) {
  if (summary.children.some((kid) => kid.className === "project-rename-input")) return;
  const input = document.createElement("input");
  input.type = "text";
  input.className = "project-rename-input";
  input.value = current;
  input.setAttribute("aria-label", "Project name");
  const at = summary.children.indexOf(name);
  summary.children.splice(at < 0 ? summary.children.length : at, 1, input);
  input.parent = summary;
  input.focus();
  input.select?.();
  let done = false;
  const finish = async (saveIt) => {
    if (done) return;
    done = true;
    if (saveIt) {
      try {
        await save(worktree, input.value.trim());
      } catch {
        // A refusal keeps the last saved map; the rail shows the old name again.
      }
    }
    redraw();
  };
  input.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      // IME confirmation is not a submit: keyCode 229 covers Safari's event order.
      if (ev.isComposing || ev.keyCode === 229) return;
      void finish(true);
    } else if (ev.key === "Escape") {
      ev.preventDefault();
      void finish(false);
    }
  });
  input.addEventListener("blur", () => void finish(false));
  return input;
}
