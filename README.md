# CLC merch swipe

Swipe page for the Corporate Law Club Columbia order. Static site (GitHub Pages) + a Google Sheet that stores votes.

## 1. Google Sheet backend (about 5 minutes)
1. Create a new Google Sheet (e.g. "CLC merch votes").
2. Extensions → Apps Script. Delete what's there, paste `apps-script/Code.gs`, save.
3. Deploy → New deployment → type **Web app**. Execute as **Me**, Who has access **Anyone**. Deploy and allow the permissions.
4. Copy the Web app URL (ends in `/exec`) and paste it into `config.js`.

Votes land in the **Responses** tab (one row per person per submission) and **Swipes** tab (one row per item). The site shows each person's latest submission.

## 2. GitHub Pages
Settings → Pages → Source: Deploy from a branch → `main` / root → Save.

## 3. Domain (Porkbun)
DNS for anjais.xyz → add record: Type **CNAME**, Host **merch**, Answer **anjaisarachi-cpu.github.io**.
Then in GitHub Settings → Pages, set Custom domain to `merch.anjais.xyz` and tick Enforce HTTPS once it's offered.

## Editing items
Items, prices and colours are in `data.js`; photos in `img/` named `<id>--<colour>.webp`.
