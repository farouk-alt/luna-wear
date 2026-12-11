# Put Luna Wear on GitHub Pages

The project is ready for static hosting. The [published store](https://farouk-alt.github.io/luna-wear/) updates when changes are pushed to the main branch of farouk-alt/luna-wear. The steps below also work for a separate copy.

Once published, your niece can open its public HTTPS link on a school computer, phone or tablet. She will not need a GitHub account, VS Code, the original files, or your computer to be running. The school needs internet access and must allow the GitHub Pages domain.

## What to upload

Use the prepared **luna-wear-github-pages.zip** archive. Extract it first. Its contents are the ready-to-upload website, with `index.html` directly at the top level.

The `github-pages` folder contains the same clean files. Do not upload that enclosing folder itself: upload **its contents** to the repository root. Do not upload `.qa`, `node_modules`, the ZIP archive, or the entire development folder.

## Publish when you are ready

1. Sign in to your GitHub account and create a **public** repository named `luna-wear`. Public repositories support GitHub Pages on GitHub Free.
2. Use **Add file → Upload files**. Upload the extracted files and the entire `assets` folder, preserving its folder structure. Commit to `main`.
3. Confirm that `index.html`, `shop.html`, `lookbook.html`, `about.html`, the CSS files, `data.js`, `studio.js`, `script.js`, and `assets/` are visible at the repository root. Include `.nojekyll`; it tells GitHub to serve the static files without a Jekyll build.
4. Open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**. Choose `main` and `/(root)`, then save.
5. Wait for deployment to finish. In **Settings → Pages**, use **Visit site** to get the actual website link. Publication can take up to ten minutes.
6. Send your niece that website link, not the repository address and not a local file or `127.0.0.1` address.

The address normally has this form (replace the example username):

```text
https://YOUR-USERNAME.github.io/luna-wear/
```

GitHub's official instructions: [Create a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site), [Configure the publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Quick school-device check

- Open the public link on another phone or computer.
- Visit all four pages and confirm photographs load.
- Filter Shop, choose a size, and add a product to the bag.
- Visit the Lookbook: the same browser should retain the bag count.
- Load an outfit, select sizes, and add it to the bag.
- Try the contact form with a pretend message.

Each browser/device has its **own** bag and favorites. Choices do not synchronize between your computer and your niece's phone. There are no accounts or server-side database.

## Troubleshooting

**“127.0.0.1 refused to connect”**: that is a local testing address, not the hosted website. Open the GitHub Pages link. For an offline backup, open `index.html`; the layout testing page under `.qa` is not the store.

**GitHub shows README instead of the website**: check that `index.html` is in the selected publishing folder, not inside an extra `github-pages` or `luna-wear` folder.

**A 404 or missing photo**: wait for deployment, confirm the branch/folder, and preserve exact lowercase filenames and the `assets` directory. Use the published repository path in the link.

**School network blocks the link**: try it before presentation day and ask the school whether GitHub Pages is allowed. Keep the extracted website on a USB drive as an offline backup. Direct-file storage varies by browser, so shared bag persistence is most reliable on the hosted website.

**Updates do not appear**: upload the changed files, wait for deployment, then refresh the page. Check the repository's Actions tab if deployment reports a failure.

The website makes no payment or form submissions. GitHub operates the hosting infrastructure; its normal security logging applies. See [About GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).
