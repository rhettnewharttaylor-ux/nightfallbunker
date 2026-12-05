<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Game rules live in src/game/*.ts (no React/three imports); src/components/game only draws that state — keeps the simulation testable.
- Generated shelters expose entrance coordinates in World.bunkers, and multi-cell parts validate every cell before placement — keeps bunker access testable and avoids partial structures.
- Keep the item catalog separate from each game's ten assignable quick slots; placement reads the quick slots so inventory assignments work across all controls.
- Account world actions use authenticated server functions and owner-scoped revision checks; the game view mounts one world manager so autosaves and manual saves share the same active world.

- Defense parts and power connectivity are rebuilt only after world edits; the single simulation step handles turret cooldowns and safety checks — avoids scanning terrain every frame.
- Development-only window.__game exposes the live game and sim(seconds), capped at 600 seconds; the canvas wrapper exposes data-scene-ready — reuses deterministic browser checks without exposing debug actions after publishing.

- Water uses an edit-triggered bounded queue with saved flow levels; terrain meshes rebuild only dirty chunks and fluid edits do not invalidate power — keeps rivers responsive without whole-world scans per frame.
- Fish simulation remains in the pure game state and snapshots; scene meshes only interpolate that state — keeps water wildlife and save compatibility testable.
- Terrain visibility callbacks have safe defaults; Scene explicitly supplies sandbox barrier visibility — optional drawing layers must never prevent terrain from rendering.

- Camera poses and obstruction checks stay in the pure game module; camera views are device preferences, not world rules, so switching perspectives cannot alter mining or saves.
- Camera rotation uses the simulation's positive-up pitch; fluid raycasts skip the eye cell and placement resolves a solid support behind water — keeps rendered aiming and underwater building consistent.
- Keyboard, mouse and touch start placement through Game.beginPlacement for an immediate first block and simulation-timed repeats — prevents short taps from disappearing between frames.
- World chat uses membership-scoped rows and INSERT-only realtime updates; the database stamps sender names and enforces message length/cooldown to prevent impersonation and cross-world access.
- Extended codes unlock local simulation tools, never account privileges or remote player actions; new tool state has backward-compatible snapshot defaults — keeps code entry separate from authorization and old saves readable.
- Mob counts and sandbox clearing live in the pure simulation and include fish; clearing cancels queued charges and the current wave — keeps HUD counts consistent and prevents immediate respawning.
- Reusable water tools use the shared placement action and bounded connected-water removal through World.set — preserves touch/keyboard parity, edit broadcasts and dirty-chunk updates without terrain damage.
