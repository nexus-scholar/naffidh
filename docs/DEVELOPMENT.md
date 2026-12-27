# Developing Naffidh

Use Node.js 24 or newer. A local installation of Chrome or Playwright Chromium is required for browser tests. `STUDIO_BROWSER` selects another installed Chromium channel.

```sh
npm ci
npm run build
npm run check
npm run test:layout
```

Open `build/web/index.html` locally. `npm run check` runs TypeScript, rebuilds both frontends and the engine, then tests editing, execution, persistence, recovery, localization and hosting under a subfolder. `npm run test:layout -- --zoom --preview` also checks 200% zoom in desktop Chrome and writes screenshots to `build/qa/naffidh/`.

## Project structure

| Directory | Responsibility |
| --- | --- |
| `src/core`, `src/language`, `src/playback` | Interpreter, expressions, printing and execution frames |
| `src/editors` | Project format, compilation, source editing, diagram state and runner |
| `src/components`, `content` | Preact components, HTML and responsive CSS |
| `src/integrations` | Project storage, recovery, file handling and browser interactions |
| `src/i18n` | Arabic and English UI text and diagnostics |
| `src-tauri` | Windows app, file picker permissions and NSIS configuration |
| `tests` | Unit tests, browser scenarios and native checks |

Run this example in a Node.js ES module at the project root after building:

```js
import { compile, parseSource, run, frame } from './build/engine.js';

const parsed = parseSource('ALGORITHM Double VAR X: INTEGER; BEGIN READ(X); WRITE(X * 2); END', 'en');
if (!parsed.ok) throw new Error(parsed.message);
const compiled = compile(parsed.project, 'en');
if (!compiled.ok) throw new Error(compiled.message);
const trace = run(compiled.program, [7]);
if (trace.status !== 'done') throw new Error(trace.status);
console.log(frame(compiled.program, trace, trace.steps.length).output); // [14]
```

For a `.flow` file, call `decode(text)`, reject `null`, then use `compile(resolveFlow(project))`. Saved drafts may contain unfinished expressions. `createMachine(program)` supports interactive input and stepping. Handle waiting, input errors and the 1,000-event limit. Keep the engine independent of Preact, storage and OS APIs.

## Website and offline ZIP

Serve only the contents of `build/web/` at a stable URL such as `/course/tools/studio/`. Keep the relative paths, local fonts and licenses. Hosted visits require the server to load the editor. For disconnected use, distribute the ZIP and extract it before opening the page. Different browser profiles, origins and paths have separate project lists.

## Debian and portable packaging

On Linux, with a completed web build, Python 3 and `dpkg-deb`:

```sh
python3 scripts/package-linux.py
npm run test:archives
```

The script verifies both extracted payloads byte for byte against `build/web/`. The browser test exercises those extracted copies offline. Set `STUDIO_CHROMIUM` to a Chromium executable if necessary. The `.deb` installs a desktop launcher, its icon and the same offline editor. It requires `xdg-utils` and a graphical browser.

## Windows x64

Use Tauri 2, Rust 1.94+ with a Windows target, the corresponding linker and resource compiler, and Microsoft Edge WebView2. The standard MSVC toolchain requires Visual Studio C++ Build Tools and the Windows SDK. For a GNU installation with MinGW `windres`, this PowerShell configuration uses Rust's self-contained linker:

```powershell
$env:RUSTUP_TOOLCHAIN='stable-x86_64-pc-windows-gnu'
$env:RUSTFLAGS="-C link-self-contained=yes --remap-path-prefix=$env:USERPROFILE=/build"
npm run windows -- --ci
npm run test:windows -- --dialogs
npm run stage:windows
```

`npm run windows:dev` opens a development window. Release packaging gathers the license files from the Windows Cargo dependency graph into `NOTICES.txt`. The standard installer can download WebView2 if needed. `npm run windows:offline` requests the larger installer that bundles the runtime. These variants share a build filename; save one separately before building the other.

For the combined release, package on Linux first and stage Windows last. `dist/v<version>/` contains the artifacts and `SHA256SUMS`. The Windows preview is unsigned. Verify the actual publisher, version, signature status and checksums before publishing.

`npm run test:windows` starts the executable with a disposable WebView2 profile and a temporary loopback debugging port. `--dialogs` operates the app's native file pickers on an interactive desktop. The GNU executable requires its adjacent `WebView2Loader.dll`.

The optional `.\tests\installer.ps1` registers a temporary per-user installation, compares the installed files, runs the native checks and uninstalls the application. Run it on a test machine with WebView2, the staged build and no installed copy of Naffidh. It is intended for this unsigned NSIS preview.

## Android phone preview

**Naffidh** uses the permanent Android ID `io.github.nexusscholar.naffidh`. The phone APK requires ARM64 Android 8.0 or newer and a current Android System WebView. The minimum OS version is an installation limit; testing on older phones is still needed.

### Test on a phone

1. Download the APK and `SHA256SUMS` from the [Android release](https://github.com/nexus-scholar/naffidh/releases/tag/v0.1.0-android.1). Check the [signer fingerprint](../SECURITY.md#android-release-signing).
2. Compare the APK's SHA-256 hash with the manifest. Install only on a test phone where local APK installation is permitted. Use fictional projects during testing.
3. Turn on airplane mode. Open the first example, run it, enter `٧` and step twice. Check that `14` appears. Rotate the phone and try the trace table. Back should close the table, then return to editing.
4. In the **⋯** menu, choose **Save a copy**. Save `Double.flow` to Downloads. Go Home, open the file and run it again. Try the same file in the browser editor.
5. Type an unfinished expression, allow autosave to finish, switch apps, then reopen the project from **My Projects**. With shared computer mode enabled, confirm that leaving an unsaved project requires confirmation.

**Moving from Naffidh Preview:** The former test app (`io.github.nexusscholar.naffidhpreview`) and Naffidh can coexist. Export your projects and check them in Naffidh before removing the test app. Uninstalling clears the app's local projects.

### Build and test

`npm run test:android` needs Node.js 24 and Chrome. It loads the mobile bundle offline with simulated Tauri calls. The Android workflow builds an x86-64 debug APK with a `.debug` suffix for the emulator. The ARM64 artifact is unsigned and aligned for 16 KB pages. Release signing is performed separately with Android Build Tools after verifying the source revision, package ID, permissions and artifact checksum. The private key stays outside Git and CI.

For an optional local build, follow [Tauri's Android prerequisites](https://v2.tauri.app/start/prerequisites/#configure-for-mobile-targets). Use JDK 17, Android SDK 37, build tools 37.0.0, NDK 29.0.14206865 and a recent stable Rust toolchain. Set `JAVA_HOME`, `ANDROID_HOME` and `NDK_HOME` before running:

```sh
npm ci
rustup target add aarch64-linux-android
npm run android:init
npm run android:apk
```

The unsigned local output is under `src-tauri/gen/android/app/build/outputs/apk/`. The initialization script applies the icon, Activity and manifest settings to the generated project. Keep changes in `src-tauri/android/`, `src-tauri/tauri.android.conf.json` and `scripts/android-init.mts`; the generated files are ignored. The APK bundles the frontend and font subsets. Android's picker grants access to individual documents, which may have opaque `content://` URIs. Naffidh reads at most 500,001 bytes to enforce its 500,000-byte import limit, and checks exported content by reopening it.

The preferred MIME type for `.flow` is `application/vnd.nexusscholar.naffidh+json`. Android can also offer Naffidh for binary documents whose content URI exposes a `.flow` path. From the home screen, confirm the request to read a project from another app. Providers that hide the filename or discard the MIME type may require **Open** inside Naffidh.
