// In-memory filter for the Worktrees rows. One lowercased substring test across
// path, title and branch; nothing is stored, so clearing the field restores all
// rows. The label and <search> wrapper keep the control discoverable by touch and
// by assistive tech — the field is not a bare unlabelled input.

export function filterText(descriptor) {
  return [descriptor?.path, descriptor?.title, descriptor?.branch]
    .filter((part) => typeof part === "string")
    .join("\n")
    .toLowerCase();
}

export function matches(descriptor, query) {
  const needle = (query ?? "").trim().toLowerCase();
  if (!needle) return true;
  return filterText(descriptor).includes(needle);
}

export function filterRows(rows, query) {
  const needle = (query ?? "").trim().toLowerCase();
  if (!needle) return rows.slice();
  return rows.filter((row) => matches(row, needle));
}

/** The field is mounted hidden; render(count) shows it only with two or more rows. */
export function mountWorktreeFilter(onInput) {
  const wrap = document.createElement("search");
  wrap.className = "worktree-filter";
  wrap.hidden = true;
  const label = document.createElement("label");
  label.className = "field-label";
  label.textContent = "Filter worktrees";
  const input = document.createElement("input");
  input.type = "search";
  input.className = "field-input worktree-filter-input";
  const id = "worktree-filter-input";
  label.setAttribute("for", id);
  input.setAttribute("id", id);
  // A worktree path is an identifier, not prose: no autocorrect or spellcheck.
  input.setAttribute("autocorrect", "off");
  input.setAttribute("autocapitalize", "none");
  input.setAttribute("spellcheck", "false");
  label.append(input);
  wrap.append(label);
  input.addEventListener("input", () => onInput(input.value));
  return {
    element: wrap,
    value: () => input.value,
    render: (count) => {
      wrap.hidden = count < 2;
    },
  };
}
