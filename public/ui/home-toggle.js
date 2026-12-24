// Home toggle. Deselect stops the poll for the active session and clears the
// transcript so home.js can draw; reselect reopens the history's current entry
// through the same session.select router every other opener uses.

export function makeHomeToggle({ ctx, controls, history }) {
  return function toggleHome() {
    const active = ctx.state.get("activeId");
    if (active != null) {
      controls.poll.stop();
      ctx.state.reset([], 0);
      ctx.state.set("activeId", null);
      return;
    }
    const id = history.entries[history.index];
    if (id) void ctx.command("session.select", { id });
  };
}
