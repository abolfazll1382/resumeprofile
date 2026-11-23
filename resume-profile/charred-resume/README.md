# Charred résumé: starter template

A one-page résumé site on a dark charred-wood wall. Plain HTML, CSS and a little JavaScript. There is no build step, no back end, no trackers, and nothing is loaded from other websites.

**Everything in it is placeholder content** (a made-up person called Noor Calder). Replace it with your own.

## Open it

Double-click `index.html`. That is enough to look at it and edit it.

To see it exactly as a visitor will, run `python -m http.server` (or `python3 -m http.server`) in this folder and open <http://localhost:8000>.

## What is where

| Path | What it is |
| --- | --- |
| `index.html` | The page and all of its text |
| `css/styles.css` | The look: colours, type, layout, how dark the wood is, print layout |
| `js/site.js` | Small extras: light that follows the cursor, menu highlight, copy-email button, local time |
| `assets/img/charred-wood.webp` | The wall |
| `assets/img/portrait.svg`, `project-*.svg` | Placeholder pictures. Replace them with yours |
| `assets/fonts/` | Newsreader and Instrument Sans, self-hosted (SIL Open Font License, licences included) |
| `assets/resume.pdf` | What the "Résumé" buttons download (placeholder) |
| `favicon.svg` | Browser tab icon |
| `tools/make-wall.py` | Rebuilds the wall from a photo of planks |
| `tools/wood-reference.png` | The photo the wall was built from |

## Make it yours

1. Open `index.html` in a text editor and search for `EDIT:`. Each marker sits next to something to change: name, role, links, projects, jobs, bio, skills, email.
2. **Your photo.** Save it as `assets/img/portrait.jpg` (portrait, about 800 × 1000 px) and change the `src` of the `<img>` in the hero.
3. **Project pictures.** Use screenshots of about 1600 × 1000 px for the wide cards and 800 × 1000 px for the narrow ones. JPG, PNG or WebP all work; try to keep each under 300 KB. Update `src`, `width`, `height` and `alt`. Pictures are cropped to fit, so keep the important part in the middle.
4. **Projects.** Copy or delete an `<article class="work …">` block. The grid is twelve planks wide: a `work--wide` card takes eight and a `work--narrow` card takes four, so they pair up (wide + narrow, then narrow + wide).
5. **Email** appears in three places: the `mailto:` link, the `data-copy` attribute on the copy button, and the structured data in the `<head>`.
6. **Résumé PDF.** When your text is final, open `index.html` in Chrome, press Ctrl/Cmd + P, choose *Save as PDF*, switch *Headers and footers* off, and save over `assets/resume.pdf`. The page has its own print layout that gives a clean two-page A4 résumé with every link written out.

## Change the look

The first lines of `css/styles.css` hold the main settings:

| Setting | What it does |
| --- | --- |
| `--wood-dim: 0.58` | How dark the wood is away from the cursor. 0 is the photo as it is, 1 is black |
| `--wood-dim-lit: 0.26` | How dark the wood stays right under the cursor light |
| `--lamp-size: 38vmax` | How far the cursor light reaches |
| `--ember`, `--ash`, `--ash-dim` | Accent colour and the two text colours |

The page grid is built from the same plank width as the wall, so every column edge sits on a seam between two planks. If you change `--wall-planks` or the number of planks in the wall image, keep it an even number.

## Rebuild the wall (optional)

The wall was built from a 400 px wide reference photo, so the wood looks a little soft on very large screens. If you have a larger, straight-on photo of planks, you can rebuild it:

```
python3 -m pip install pillow numpy
python3 tools/make-wall.py my-planks.jpg assets/img/charred-wood.webp --planks 5
```

`--planks` is how many planks you can see across your photo. Run the script with `--help` for the other options.

## Publish it (free)

Any static host works. The simplest is GitHub Pages:

1. Make a public repository (for a personal site, name it `your-username.github.io`) and upload everything in this folder.
2. In the repository open *Settings → Pages*, choose *Deploy from a branch*, pick `main` and `/ (root)`, and save.
3. After a minute the site is live at `https://your-username.github.io`. A custom domain can be added in the same settings page.

Cloudflare Pages and Netlify also work: drag the folder in and you get a link.

**Before you publish:**

- Delete the `tools/` folder if you do not want the source photo to be public. The site does not need it.
- Make sure you have the right to use the wood photo. If you do not own it, use a texture with a licence that allows it and rebuild the wall from that.
- Replace every placeholder: names, links, the example email, images and `assets/resume.pdf`.
- Add a 1200 × 630 preview image and an `og:image` tag if you want a picture to show when the link is shared.

## Notes

- Works in current Chrome, Edge, Firefox and Safari. The page is fully readable without JavaScript, and it respects the "reduce motion" setting.
- Text colours were checked for contrast against the wall, including under the cursor light.
- The fonts are Newsreader and Instrument Sans, both under the SIL Open Font License.
