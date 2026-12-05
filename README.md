# PB4 Operations

A website built and delivered for a client, PB4 Operations LLC, a solar system
installation, electrical and energy storage installation contractor. It is live
at
**https://pb4operations.com/**

This repository holds exactly the files that are deployed, and nothing else.

## What the site does

A single-page institutional site. One HTML document carries the whole thing:
services, partner programs, a project gallery with a lightbox, the company
sections, and a contact form that sends an inquiry by email.

Visitors land on a welcome panel, read down through the sections, open project
photographs full-size, and send a message. There is no login, no database and
no content management system.

## Built with

- **HTML** — one document, `index.html`
- **CSS** — one stylesheet, `css/style.css`, built on custom properties
- **JavaScript** — one file, `js/script.js`, written as a plain IIFE with no
  framework, no bundler and no build step
- **PHP** — one endpoint, `contact-handler.php`, which validates the form and
  sends the message with PHP's `mail()`
- **Apache** — `.htaccess` carries the security headers, Content Security
  Policy, canonical redirects, compression and cache policy

The only third-party resources the page loads are two Google Fonts families
(Urbanist and IBM Plex Sans). Everything else is served from the site itself.

Also in the repository: a `LocalBusiness` JSON-LD block, Open Graph and Twitter
card metadata, a favicon set, a web app manifest, `robots.txt` and
`sitemap.xml`. Photographs are served as WebP.

Accessibility work you can check in the source: 175 ARIA attributes, visible
focus styles through `:focus-visible`, and motion that honours
`prefers-reduced-motion` in both the stylesheet and the script.

## Running it locally

Clone the repository and serve the folder. **Do not open `index.html` from the
file system** — the fonts, the manifest and the form all behave differently
over `file://`.

With PHP installed (8.0 or later; developed and tested against 8.3):

```
php -S 127.0.0.1:8000
```

Then open http://127.0.0.1:8000/

Any static server will also render the page — for example
`python -m http.server 8000` — but see the next section for what will not work.

## What works locally, and what does not

| Feature | Static server | PHP built-in server | Apache with this `.htaccess` |
|---|---|---|---|
| Layout, styles, animations, gallery, lightbox | yes | yes | yes |
| Form validation in the browser | yes | yes | yes |
| Form submission reaching `contact-handler.php` | no — the POST returns the file instead of running it | yes, the endpoint runs and validates | yes |
| Email actually delivered | no | **no** — see below | only if the host is configured for it |
| Security headers, CSP, compression, cache policy | no | **no** — `.htaccess` is an Apache file and PHP's built-in server ignores it | yes |
| Canonical HTTP→HTTPS and www redirects | no | no | yes |
| Custom 404 page | no | no | yes |

Three points worth being explicit about:

1. **`.htaccess` does nothing outside Apache.** Running the site under PHP's
   built-in server gives you the pages, not the headers. To exercise the
   Content Security Policy, the redirects or the caching rules you need a real
   Apache with `AllowOverride` enabled.
2. **Email will not be delivered from a development machine.** The handler
   calls PHP's `mail()`, which needs a configured mail transport on the host.
   Locally the request will usually fail at the sending step; the validation,
   the status codes and the JSON responses are still exercised.
3. **The handler accepts POST only.** Opening `contact-handler.php` in a
   browser answers `405 Method Not Allowed`. That is intended.

## Deployment

The site is static files plus one PHP script. It is deployed by copying the
contents of this repository into the web root of an Apache host with PHP,
keeping `.htaccess` at the root. There is no build step and nothing to compile.

## Rights

© PB4 Operations. All rights reserved.

The PB4 Operations name, brand, copy and photography belong to PB4 Operations
LLC. This repository is published to show the work; no licence is granted to
reuse the content, the brand or the design, in whole or in part.
