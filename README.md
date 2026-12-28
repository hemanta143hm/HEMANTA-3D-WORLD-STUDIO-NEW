# HEMANTA 3D WORLD STUDIO — Fresh Project

This is a new, standalone project created from scratch. It does not reuse the previously pushed repository source.

## Decisions
- Experience: game-style controls + professional editor
- Priority: Android mobile first, responsive layout for larger screens
- Storage: local device storage
- Graphics: adaptive preset foundation

## Included in this first foundation ZIP
- Android WebView application shell (Kotlin)
- Responsive studio dashboard and dedicated module navigation
- Asset Library import for GLB, GLTF, common textures and ZIP files
- Local IndexedDB asset metadata/file storage, category filtering, rename and delete
- Local world/project metadata creation and listing
- Graphics preference storage
- Workspace metadata JSON export
- Separate placeholders for character, vehicle, animation, AI and manual director modules

## Important current limitations
This is Milestone 1 foundation, not the finished 3D editor. It does not yet render imported 3D models, unpack GLTF dependency ZIPs, build terrain, implement joystick/camera follow, retarget animations, generate AI videos, or export rendered video. Those require later milestones and device testing. JSON workspace export currently contains metadata only; it does not bundle binary asset files.

## Build
Open the root folder in Android Studio with Android Gradle Plugin 8.7.3 and JDK 17. Gradle wrapper files are not included; use Android Studio's installed Gradle or generate a wrapper in the project root.

## Local-first note
Imported files are stored in the app's WebView IndexedDB. Android app data clearing/uninstall can remove them. Export/copy important original assets separately until full ZIP backup/restore is implemented.
