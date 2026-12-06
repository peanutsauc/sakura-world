# Sakura World · 樱隐乡

[简体中文](README.md) | **English**

A lightweight 3D browser game prototype set in a Japanese-inspired shrine village. Explore with a friend, take control of characters, and let cloud or local language models drive NPC dialogue and actions.

## Features

- Five characters visible by default, with 18 original characters available. Model-controlled NPCs never fall back to preset random wandering.
- Two-player rooms with client-side movement prediction, server-authoritative positions, and smooth interpolation for other characters.
- Support for OpenAI, Claude, DeepSeek, Gemini, and local OpenAI-compatible endpoints.
- A local Qwen3-VL GGUF setup example. Vision-enabled conversations can include one game frame per message; the desktop is never captured.
- Lightweight lighting, simplified distant characters, and batched static scenery. An optional free GLB character compatibility test is disabled by default.

## Quick start

Requirements: **Node.js 20+** and a modern browser with WebGL support. The default preset mode needs neither a model nor an API key.

**Windows:** Double-click `Launch.cmd` to start the server and open the game with host permissions. Run `Stop.cmd` to stop the game server and public tunnel.

**Cross-platform development:**

```sh
npm start
```

Open [http://localhost:4173](http://localhost:4173). When starting from the command line, find the host URL in the `url` field of the local `.runtime.json` file. This URL grants configuration access; do not share it as an invitation.

The server uses only Node.js built-in modules and can start without installing packages. The browser loads Three.js 0.182.0 from jsDelivr by default. Optionally run `npm install` to install the engine locally. The optional character test still loads its GLTF loader from a CDN on demand. Model weights and third-party runtime binaries are not included in this repository.

## Controls

| Action | Input |
| --- | --- |
| Move | WASD / arrow keys |
| Run / jump | Shift / Space |
| Take control of a nearby available character | E |
| Talk to a nearby NPC | F |
| Open world chat / wave | Enter / Q |
| Rotate camera / zoom | Mouse drag / scroll wheel |
| Close panels | Esc |

## Models and multiplayer

The game interface is currently in Chinese. As the host, open **世界设置 → 模型连接** (World Settings → Model Connections), configure a provider, then assign it to an NPC under **角色与性格** (Characters and Personalities).

API keys entered in the interface are kept only in server memory and must be entered again after a restart. Alternatively, create a local `.env` from `.env.example`. Never commit real credentials.

**Local Qwen:** See [LOCAL-MODELS.md](LOCAL-MODELS.md), currently in Chinese. After installing the runtime and obtaining the weights separately, Windows users can run `Launch-Local.cmd`. On other platforms, start a compatible local inference service separately, then start the game. Each user configures their own model directory and weights.

**Two-player sessions:** Click **邀请朋友** (Invite Friend) in the game. LAN play requires an address that reaches the host computer. For remote play on Windows, `Start-Public.cmd` creates a temporary public tunnel; `Stop-Public.cmd` closes it. The host computer and game server must remain running. Publishing the repository does not deploy a persistent game server.

## Checks

```sh
npm run check
npm test
```

The default suite contains 35 tests and requires no GPU, cloud credentials, or additional packages. `npm run test:local` is an opt-in test that calls a real local model; start the model service first. `npm run test:local:chat` checks Rin approaching the player and then having a multi-turn conversation.

Since v1.5.1, local models receive a short scene summary, up to eight separate conversation messages, and the current question as the final user turn. They only generate an action and a reply; the game fills in navigation targets and durations. This reduces the burden on small models, although 4B models may still repeat themselves, forget earlier details, or overdo their character persona. Restart the game server after updating.

The GitHub Actions workflow targets Windows/Linux and Node.js 20/24. Its equivalent commands have been checked locally; hosted CI results are available only after the repository is pushed to GitHub.

## Project layout

| Path | Purpose |
| --- | --- |
| `server.mjs`, `websocket.mjs` | Rooms, permissions, synchronization, and model scheduling |
| `ai.mjs`, `local-model.mjs` | Model adapters, world context, and local endpoints |
| `navigation.mjs`, `npc-policy.mjs` | NPC navigation, visibility, and behavior policies |
| `public/` | Browser scene, characters, movement prediction, and HUD |
| `test/` | Node.js tests and a WebSocket test client |
| `.github/workflows/ci.yml` | Automated syntax checks and tests |

## Development and publishing

[GitHub upload guide — Chinese](docs/GITHUB.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

This is a prototype with one map, basic collision and pathfinding, and no persistent saves or account system. Severe network delays can still cause position corrections. Enabling more characters can compete with local inference for GPU memory; browsers cannot precisely report available VRAM.

The original source code and artwork have not yet been assigned an open-source license. Third-party components retain their respective licenses. Cesium Man attribution is included in [the asset credits](public/assets/CREDITS.md).


## Imported free artwork (v1.5)

Detailed artwork is now loaded by default: a CC0 VRoid skinned anime avatar for Koharu, plus CC0 Hanamori shrine, tea house, machiya, torii gates, lanterns and decorative props. Runtime model files and resized textures are included in public/assets/art. Gameplay identity, possession and model control remain unchanged. The other default characters retain lightweight original appearances.

The single detailed avatar retains 34,395 triangles; the 12 unique environment assets total 9,492 triangles before repeated placements. Textures are capped at 512 pixels per side. Distant character proxies and the 45 FPS cap remain enabled. The local appearance toggle under World Rhythm can restore the original procedural artwork after a reload. Individual failed imports retain their procedural fallbacks. See public/assets/art/CREDITS.md for authors, source links, licenses and modifications.
