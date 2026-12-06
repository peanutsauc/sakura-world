# Imported artwork

## VRoid Sendagaya Shibu

Original model: pixiv / VRoid Project, **CC0 1.0**.

- Official model and license: https://vroid.pixiv.help/hc/en-us/articles/360012381793
- Source-file mirror: https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm
- Embedded original metadata declares `licenseName: CC0`.
- Imported file: `shibu.glb`. Used as Koharu's replacement appearance, not as an assertion that the original sample character is Koharu.

Modifications: stripped VRM-specific metadata and unused image data; retained the glTF skin, geometry, morph targets and color textures; externalized images and resized them to at most 512 pixels per side; used unlit materials. Runtime scales the model and drives a basic walking/waving pose using its humanoid bones. Hair spring physics and facial expression control are not implemented. The 34,395 source triangles are retained for this single character.

## Hanamori Village Kit

Author: **BennyTheHeal**. License: **CC0 1.0 Universal**.

- Source: https://elliottfhotmailfr.itch.io/hanamori-village-kit
- Original license: [Hanamori-LICENSE.txt](Hanamori-LICENSE.txt)
- Imported: shrine, tea house, machiya, large/small torii, stone lantern, fox statue, sake barrel, notice board, bamboo fence, wisteria and sakura.
- Modifications: textures externalized and deduplicated, materials converted to unlit, models scaled and placed in the game. Original source geometry is retained. These 12 unique assets contain 9,492 triangles in total; repeated placements add visible instances.

The author discloses AI-assisted Blender scripting. These are actual downloaded 3D asset files, not screenshots or newly generated substitute artwork. Unused asset-pack files, Blender source, FBX duplicates and demo projects are not bundled here.

## Preparation

`scripts/prepare-art-assets.mjs` converts independently downloaded source files into the included runtime assets. The shipped textures were subsequently resized to at most 512 pixels using an offline image resize step. Texture filenames identify their original source bytes; they are not checksums of the resized files. `manifest.json` records the retained triangle counts and humanoid bone names.

Default loading replaces three buildings, two torii gates and ten lanterns, and adds decorative props. Original geometry remains available as a fallback and via the local appearance setting. Only Koharu uses the detailed avatar; other characters keep lightweight original models.
