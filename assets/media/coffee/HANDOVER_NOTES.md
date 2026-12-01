# Coffee Run - Sound Redesign: Handover Notes

Foley, effects and ambience pass for the silent locked picture of *Coffee Run*. There is no dialogue and no music. This is a restrained, stylized pass. The supplied library recordings were edited, layered, re-pitched and processed in REAPER.

## Package contents
- `CoffeeRun_SoundRedesign.rpp`: the native REAPER 7.84 project (48 kHz, 24 fps, item/envelope timebase = Time, ruler in seconds).
- `Media/`: copies of every source used, plus the silent picture (`coffee_run_silent.mp4`). All paths in the RPP are relative (`Media/...`).
- `CoffeeRun_SoundRedesign_master.wav`: the full-length master, 48 kHz, 24-bit PCM stereo, 0.000 to 184.583 s (8,859,984 samples, exactly the 4,430 picture frames at 24 fps).
- `SOURCE_CREDITS.csv`: the supplied inventory of the palette recordings, with sources, licences and checksums.
- The review movie `sound_redesign.mp4` is delivered separately. It contains the original H.264 picture stream, copied without re-encoding, plus this master encoded as AAC 320 kb/s.

## Measured delivery levels
- Master WAV: -16.4 LUFS integrated, -2.1 dBTP true peak, LRA 15.0 LU (FFmpeg `ebur128`).
- Review MP4 audio (AAC): -16.4 LUFS integrated, -1.9 dBTP true peak.
- The ReaLimit ceiling is set to -3.0 dBFS. This leaves room for the overshoot that AAC encoding adds; with a -2 dBFS ceiling the encoded audio reached -0.6 dBTP.
- The collected project was opened from a separate copied folder and rendered again. Every media reference resolved, and the new render was sample-identical to the master.

## Session layout and routing
- `PICTURE`: the locked video item at 0.000 s, native rate 1.0, 184.583 s long. The item is locked and the track is muted (the picture has no audio).
- `MIX BUS` (folder; ReaComp, gentle 2:1 glue; the +9.4 dB track gain sets overall loudness)
  - `FOLEY` (folder; ReaEQ cleanup; the volume envelope sets the Foley level per scene)
    - `FS Concrete`, `FS Wood`: footsteps cut from 1318 (concrete) and 1517 (wood). Pan envelopes follow screen position.
    - `Cloth & Moves`: synthetic-coat rubs (1104) for jumps, landings and body moves.
    - `Props Cups`: cup and glass placements and clinks (1204).
    - `Props Pour`: coffee pour (1155) and espresso steam (2434, sped up and filtered).
    - `Door & Rail`: the apartment-door grind (1703), re-pitched for the window creak, the handrail mount and grind, and the off-screen shop door latch.
  - `FX` (folder)
    - `Whoosh & Wind`: ventilation (2434) at raised playback rate, plus cloth layers, for falls and passes.
    - `Impacts & Bursts`: landings (heavy footsteps slowed down plus a wood knock) and the "zap" teleport bursts (rising air, the door squeal pitched up, and a glass glint). The glass burst at about 21.71 s (and its repeats) adds pitched glass-shard layers. The track uses ReaComp and a short ReaDelay slap.
  - `AMB` (folder)
    - `AMB Exterior`: street atmosphere (1713, 50-115 s region) for outdoor scenes, plus a soft bed under the end credits.
    - `AMB Occluded`: the same street recording (0-28 s region) through a steep ReaEQ low-pass. It plays as the outside world heard through walls in the apartment, office, church and shop. An automated EQ band darkens the shop leak further as the last loop dims, from 152 to 155 s.
    - `AMB Room Tone`: ventilation slowed to 0.6x and low-passed, as interior air.
    - `AMB Wind`: high-passed ventilation for altitude and fall scenes.
  - `ROOM Reverb Bus` (ReaVerbate, small room) and `HALL Reverb Bus` (ReaVerbate, large and dark, for the church and cemetery). Both are fed by post-fader sends from the Foley and FX tracks. Their volume envelopes switch the space on and off per scene, so the dry/wet balance changes with each location.
- Master: ReaLimit (ceiling -3.0 dBFS).
- Only bundled Cockos processors are used: ReaEQ, ReaComp, ReaDelay, ReaVerbate and ReaLimit.

## Structure and sync decisions
- The film is a time loop: the run plays three times, 1,205 frames (50.208 s) apart. Loop 1 starts with the sky fall at about 6.8 s, loop 2 at 56.46 s, and loop 3 at 106.67 s. Spotting was done on loop 1 and repeated at exact frame offsets of +1,205 and +2,410 frames. Within each pass, take choices, playback rates and small level variations were randomised, so the repeats do not sound copy-pasted. Loop 3 departs from the pattern after the car at 144.75 s: shop at 145.2 s, the shop dims at 152.2 s, the empty apartment at 154.6 s, black at 161.0 s, credits from 164.1 to 179.1 s, then the final card to 184.58 s.
- The title (0 to 6.5 s) is left silent. The wind pre-laps the first sky shot by about 0.8 s, and the street fades in under it.
- Hard events were placed on the frame of visible contact or flash: landings, teleport flashes and the glass burst. Each source was trimmed so its transient begins about 5 to 10 ms before the item position, which avoids a soft attack and keeps the hit on the frame. Item fade-ins on hits are 2 to 4 ms, so the attacks stay sharp.
- Footsteps are cadence-matched runs, not stepped one by one. Each run starts and stops with the visible running or walking passages (about 4 steps per second, with small timing and rate variation and alternating foot levels), and the surface switches with the picture: concrete on roofs, the terrace, stairs, the cemetery and the park; wood in the apartment, the office, the church and the shop. **This is the first area to tighten in revision:** close-ups of feet may need individual steps nudged onto contact frames.
- Picture edits: scene-level changes are made with track volume envelopes that ramp over ±30 ms around the cut (±50 ms for pans). This gives clean hard cuts without clicks. The exceptions are deliberate pre-laps (the wind into the sky shots) and the slow 152 to 155 s fade of the shop into the apartment.
- The ending: room tone holds until the cut to black at 161.0 s and stops there. A quiet street bed (about -35 dB RMS) plays under the credits, from 164.1 to 180.2 s, to avoid long digital silence without adding music. Nothing plays under the final card.

## Perspective decisions
- Exterior and interior use the same street recording, treated differently. Exterior scenes get the full-band bed. Interior scenes get the low-passed occluded copy, plus room tone and the room reverb. This keeps the street continuous through the cuts while showing that the walls are between us and it.
- Distance is shown with level, EQ and wet/dry balance: the FOLEY folder dips 1 to 6 dB in wide shots (parachute, church, cemetery, park, fall and shop). The hall reverb opens fully only in the church and partially in the cemetery.
- Direction: pan envelopes follow the main moves. The church run pans left to right, the shop entrance pans from screen left to the counter, and the city fall whoosh passes from left to right. Cup clinks from the shop customers are spread slightly across the stereo field.
- Off-screen events, such as the shop door latch, are kept low and filtered, so they sit behind the on-screen action.

## Revising the session
- The volume and pan envelopes are ordinary track envelopes. Move their points to retime perspective changes; the ramps are short, so keep pairs of points together.
- Items keep handles in the source files. Trim, slip (source offset in F2 item properties) or change the playback rate without touching the media.
- To change overall loudness, adjust the `MIX BUS` fader, render (the render settings are stored in the project: 0 to 184.583 s, WAV 24-bit 48 kHz stereo, named `CoffeeRun_SoundRedesign_master`), then re-mux the review movie:
  `ffmpeg -i Media/coffee_run_silent.mp4 -i CoffeeRun_SoundRedesign_master.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -ar 48000 -ac 2 -map_metadata -1 sound_redesign.mp4`
- Delete or move the old master before rendering, so REAPER does not ask whether to overwrite it.

## Credits
- Picture: *Coffee Run*, (CC) Blender Foundation | studio.blender.org, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). The supplied copy has its audio removed. The picture stream was not altered.
- Sound sources: all by Joseph SARDIN / BigSoundBank (bigsoundbank.com), CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/):
  - 1318 "Fast Steps on Concrete": https://bigsoundbank.com/fast-steps-on-concrete-s1318.html
  - 1517 "Steps on a wooden floor #3": https://bigsoundbank.com/steps-on-a-wooden-floor-3-s1517.html
  - 1104 "Synthetic Coat Rubbed": https://bigsoundbank.com/synthetic-coat-rubbed-s1104.html
  - 1155 "Hot water in mug #1": https://bigsoundbank.com/hot-water-in-mug-s1155.html
  - 1204 "Glass, Placed on Table": https://bigsoundbank.com/glass-placed-on-table-s1204.html
  - 1703 "Apartment Door, Opening #2": https://bigsoundbank.com/apartment-door-opening-2-s1703.html
  - 1713 "Little Parisian Street": https://bigsoundbank.com/little-parisian-street-s1713.html
  - 2434 "Ventilation #3": https://bigsoundbank.com/ventilation-3-s2434.html
- Tools: REAPER 7.84 with its bundled Cockos processors; FFmpeg for the review mux and for loudness checks.
