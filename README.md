# HEMANTA 3D WORLD STUDIO — Integrated Development Build

Fresh Android-first project for a local 3D world editor, imported asset workspace and cartoon scene-production workflow. Existing project files were preserved and extended; this ZIP is a source build, not a signed APK.

## Product decisions
- Experience: game-style controls + professional editor
- Priority: Android mobile first, responsive laptop layout
- Storage: local IndexedDB with full JSON backup/restore
- Graphics: adaptive/low/medium/high preference foundation
- Imported models: GLB is the recommended self-contained format; GLTF external dependencies need to be packaged correctly

## Implemented in this integrated build
- Android WebView application shell (Kotlin) and GitHub Actions debug-APK workflow
- Responsive dashboard and separate Asset Library, World Builder, Character, Vehicle, Animation, AI Video, Manual Director and Settings pages
- Asset import, local Blob storage, search, category editing, rename, approval and delete
- World creation/editing, environment/time/ground/grid settings, primitive objects, object selection, transform gizmos, properties, duplicate/copy/paste, lock/visibility, undo/redo
- Ground terrain sculpt tools (raise/lower/smooth) with saved vertex data
- World object persistence for built-in primitives and imported assets referenced from the local Asset Library
- Character model loading into an open world and playback of embedded GLTF animation clips
- Character approval workflow and editable sequential action timeline
- Vehicle setup profiles and simple arcade movement controls for a loaded model
- Close/Far/Manual follow camera presets, free camera and touch movement controls for the selected model
- Rule-based story-to-storyboard planner and storyboard-to-director shot-list transfer
- Manual Director shot list and WebM viewport canvas recording when the WebView supports MediaRecorder/canvas capture
- Full workspace JSON backup/restore including binary asset data encoded as Base64

## Known limitations — not a finished commercial studio
- Real-world village/city/school/market map packs and high-quality environment assets are not bundled; users must import suitable models or build scenes.
- GLB is the reliable import format. GLTF files that reference external `.bin` or texture files may not load unless dependencies are available in a supported way.
- Rig auto-detection, retargeting between different skeletons, detailed facial/body/finger controls, lip-sync and voice generation are not implemented.
- Animation playback only uses clips embedded in the imported GLB; it does not synthesize missing walk/run/dance actions.
- Vehicle controls are simple model transforms, not wheel/suspension/collision physics.
- Camera follow is a basic selected-object follow system; advanced cinematic path keyframes and multi-camera editing are not implemented.
- AI Video Studio currently makes a rule-based storyboard. Online generative AI needs a secure backend/API configuration; no API key is bundled.
- WebM capture records the viewport canvas only; audio mixing, scene compositing, MP4 encoding, render queue, 1080p export controls and crash-resumable rendering are not implemented.
- Terrain sculpting is a basic vertex brush; water systems, roads, paint layers, foliage instancing, weather simulation and chunk streaming are not implemented.
- ZIP asset-package extraction is not implemented. Full workspace backup is a JSON file with Base64-encoded assets and can become large.
- Android runtime, touch behavior, long-session memory usage, model compatibility and APK build still require testing on a real device. Static JavaScript/HTML checks alone do not prove device compatibility.

## Build
The project uses Android Gradle Plugin 8.7.3 and JDK 17. Gradle wrapper files are not included. The GitHub Actions workflow installs Gradle 8.9 and Android SDK 35 and can build a debug APK after the source is pushed to the configured repository.

## Local-first note
Imported files and projects live in the app's WebView IndexedDB. Clearing app data or uninstalling can remove them. Export a full workspace backup regularly and keep it outside the app.
