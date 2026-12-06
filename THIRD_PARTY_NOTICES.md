# Third-party notices

| Component | License / source | Included here |
| --- | --- | --- |
| Three.js 0.182.0 | MIT — https://github.com/mrdoob/three.js | Declared as optional npm dependency; otherwise loaded from jsDelivr |
| Three.js GLTFLoader | MIT — same project | Optional character test dynamically loads the matching loader from jsDelivr |
| Cesium Man, by Cesium | CC-BY-4.0 — https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan | `public/assets/CesiumMan.glb`, plus its unchanged embedded JPEG extracted for browser loading |
| VRoid Sendagaya Shibu, pixiv / VRoid Project | CC0 — https://vroid.pixiv.help/hc/en-us/articles/360012381793 | Optimized glTF derivative and resized color textures in `public/assets/art/` |
| Hanamori Village Kit, BennyTheHeal | CC0 — https://elliottfhotmailfr.itch.io/hanamori-village-kit | 12 imported building/prop models, shared textures and original license in `public/assets/art/` |
| llama.cpp | MIT — https://github.com/ggml-org/llama.cpp | Not included; local users install the official runtime separately |
| cloudflared | Apache-2.0 — https://github.com/cloudflare/cloudflared | Not included; public-link launcher downloads the official executable when needed |

Cesium Man license: https://creativecommons.org/licenses/by/4.0/ . Model binary is unchanged; runtime scale is adjusted for the game. Logos and trademarks are excluded from the model license. No endorsement is implied. See also [asset credits](public/assets/CREDITS.md).

Default anime figurines, architecture and procedural scenery were created for this project. The repository has not yet assigned a license to its original source/artwork. Third-party licenses above apply independently; public visibility alone does not make the original project MIT-licensed.

Imported detailed artwork is enabled by default in v1.5, with original procedural geometry retained as a fallback. See [detailed asset credits and modifications](public/assets/art/CREDITS.md).

Qwen weights are not included. Users must obtain their own model files and comply with the license distributed with that exact model. Cloud model services have their own terms and API charges.
