# Publishing the Naffidh website

The [Arabic homepage](https://nexus-scholar.github.io/naffidh/) and [English homepage](https://nexus-scholar.github.io/naffidh/en/) share one [editor](https://nexus-scholar.github.io/naffidh/studio/). Keep `/naffidh/studio/` stable. Opening another path, even `studio/index.html`, can change which local projects are visible. Export `.flow` backups before a move.

## GitHub Pages setup

1. In the GitHub repository, open **Settings → Pages**. Under **Build and deployment → Source** select **GitHub Actions**. The repository owner needs permission to manage Pages.
2. Push the [Pages workflow](../.github/workflows/pages.yml) and site sources to `main`. Alternatively, use **Actions → Publish website → Run workflow → main** to redeploy the current commit.
3. Check the **build** and **deploy** jobs. The published URL appears under the `github-pages` environment. No personal token or signing key is needed.
4. Open the URL in a private window. Switch languages, open the tutorial, launch the studio and check the download links. For a fork, replace the upstream repository and hosted URLs in `site/`, `README.md` and this guide as needed. Page assets use relative URLs.

## Edit and preview

Use Node.js 24 or newer and Chrome. From the repository root:

```sh
npm ci
npm run build:site
npm run test:site
npm run preview:site
```

Visit `http://127.0.0.1:8080/naffidh/`. Rebuild after edits, refresh the browser and use Ctrl+C to stop the preview.

- [site/pages.mjs](../site/pages.mjs): navigation, homepage, downloads and tutorial. Each `t()` pair contains Arabic first, English second.
- [site/developers.mjs](../site/developers.mjs): integration guide and shared documentation layout.
- [site/engine.mjs](../site/engine.mjs), [site/playground.js](../site/playground.js) and [site/docs.css](../site/docs.css): engine guide, live playground and documentation styles.
- [site/examples.mjs](../site/examples.mjs): sample programs, code listings and starter files. The build uses `fflate` to package the examples, engine, sample project and license as `naffidh-engine.zip`. The ZIP and playground follow the current build of `main`.
- [site/style.css](../site/style.css), [site/icons.mjs](../site/icons.mjs) and [site/site.js](../site/site.js): layout, illustration, controls, copy buttons and mobile navigation.
- [site/build.mjs](../site/build.mjs): produces static HTML, sample project and demo frames, and copies the editor, engine, licenses and screenshots. Only `build/site/` is uploaded. Keep private materials outside that folder and its inputs.

Commit the edited sources and push to `main` or merge a pull request. The workflow builds and tests each push before deploying. Generated files stay under `build/` and are ignored by Git. To roll back, revert the faulty source change on `main` and push the revert.

## New releases

The website and hosted studio follow `main`. Downloads point to specific published GitHub Release assets. After publishing a release, update the tags, file names, sizes, signing guidance and checksum links in `downloads()` and `README.md`. Update the developer guide's pinned example revision if the engine changes. Check the four links against the assets while signed out. Publishing the website does not create or modify a release.
