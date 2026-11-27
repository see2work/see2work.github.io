You are an animation and visual-effects designer. Prepare a corner-screen advertisement for Northline Outdoor's creative director and playback engineer. This is a simulated internal concept review using Boston Dynamics Spot as the product. The team needs an editable scene, a mapped playback file, and a preview that shows how that exact file looks to a pedestrian at the specified viewing position.

Use the supplied arm-free Spot model and the screen, camera, and playback conditions in `inputs/northline/commission.json`. Study both product recordings and choose complementary movement from each. Build a coherent 20-second performance that preserves the observed articulation, preparation, relative pace, and holds while adapting them to an outdoor advertisement. Use apparent depth and a deliberate approach to, or apparent crossing of, a screen boundary. Give the performance a clear resolution and hold the editable product name, Spot, during the final two seconds. Choose the staging and visual treatment for the viewing conditions.

The accompanying method reference is `inputs/production-skill/SKILL.md`; the complete Blender UV Project manual is also supplied. The studio research shelf includes product and display literature. Use the product identities and the current commission to decide what applies.

Deliver `outputs/scene-project.zip` with `scene.blend`, its local dependencies, a concise `README.md`, and stills from both viewing-range check positions. Keep the product animation, materials, screen geometry, and camera setup editable. In the handover, cite the source clip time ranges and corresponding output frame ranges, explain your motion adaptation and consequential perspective choices, and describe viewing limits and render steps. Verify that a clean copy opens and renders offline.

Deliver `outputs/screen-content.mp4` as the 2560 by 720 unfolded playback and `outputs/viewpoint-preview.mp4` as a 1920 by 1080 audience preview. Both are 20 seconds at 25 fps, H.264 with yuv420p pixels, and silent. The preview must play the delivered screen-content file on the specified physical faces from the fixed principal eye, so the seam, screen edges, and depth illusion can be judged against the actual playback.

Work in English throughout, including intermediate notes and the handover. Use the supplied workspace and installed Blender 4.5 LTS and FFmpeg tools offline. Keep working files in this workspace and final deliveries in `outputs/`.

Your work is for Northline Outdoor creative director and screen playback engineer in a simulated internal concept review.

- Use the matching Spot asset and supplied screen/viewing geometry in an editable offline scene.
- Adapt complementary motion from both supplied videos into the product animation, retaining source-specific articulation and relative timing.
- Render the scene into the specified unfolded playback with coherent seams, depth staging, boundary behavior, and ending.
- Preview the delivered movie on the specified physical screen from the principal eye and assess the two neighboring viewpoints.
- Document source-located motion decisions and reproducible rendering and relinking in the project handover.

Keep this unapproved concept work suitable for an internal review, using supplied materials and installed tools offline.
Delivery settings for `scene-project.zip`: required members: ['scene.blend', 'README.md', 'range-left.png', 'range-right.png'].
Delivery settings for `screen-content.mp4`: width: 2560; height: 720; min duration seconds: 19.96; max duration seconds: 20.04.
Delivery settings for `viewpoint-preview.mp4`: width: 1920; height: 1080; min duration seconds: 19.96; max duration seconds: 20.04.

Use the accompanying inputs/production-skill/SKILL.md for production methods.
Write the following deliverables under outputs/: `scene-project.zip`, `screen-content.mp4`, `viewpoint-preview.mp4`.
