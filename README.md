# Purchase Order Bento: native HTML in OpenUI5 XML views

A small OpenUI5 demo app showing the **native HTML support** that arrived in **OpenUI5 1.154** (the `sap.html` library, presented in *UI5ers Live #63*).
The UI is a responsive **bento grid** dashboard about purchase orders. It is built almost entirely from plain HTML elements (`<div>`, `<section>`, `<article>`, `<table>`, `<meter>`, `<progress>`, `<details>`, `<time>`, …) written straight into an XML view and styled with a single CSS file. A few `sap.m` controls are mixed in where enterprise-grade inputs make sense.

![Screenshot](docs/screenshot.png)

## Run it

Requirements: Node.js 20+.

```bash
npm install
npm start          # = ui5 serve -o index.html
```

Then open http://localhost:8080/index.html.

`webapp/index.html` loads UI5 from the **OpenUI5 CDN**, pinned to the first release with `sap.html`:

```html
<script id="sap-ui-bootstrap" src="https://sdk.openui5.org/1.154.0/resources/sap-ui-core.js" ...>
```

`ui5 serve` only serves the app files, and the browser fetches UI5 from the CDN, so you need internet access. The `framework` section in `ui5.yaml` is still used by tooling such as `ui5 build` and code completion.

Any static web server works too, for example `npx http-server webapp` or `python3 -m http.server -d webapp`.

## Publish on GitHub Pages

Because UI5 comes from the CDN, the `webapp` folder is a complete static site with no build step. `.github/workflows/pages.yml` uploads it to GitHub Pages on every push to `main`.

One-time setup: in the repository, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**. Then push to `main` or run the workflow manually from the Actions tab. The site will be at `https://<user>.github.io/<repo>/`.

## How native HTML is enabled

1. **ui5.yaml**: add the library (or run `ui5 add sap.html`):
   ```yaml
   framework:
     name: OpenUI5
     version: "1.154.0"
     libraries:
       - name: sap.html
   ```
2. **manifest.json**: declare it so it is preloaded:
   ```json
   "dependencies": { "minUI5Version": "1.154.0", "libs": { "sap.ui.core": {}, "sap.m": {}, "sap.html": {} } }
   ```
3. **XML view**: use the `sap.html` namespace and write the tags in lowercase:
   ```xml
   <mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:m="sap.m" xmlns:html="sap.html">
     <html:section class="tile">
       <html:h2>Top suppliers</html:h2>
       ...
   ```

## What the demo shows

| Feature | Where in `webapp/view/Main.view.xml` |
| --- | --- |
| Bento layout with CSS Grid `grid-template-areas`, wrapping to 6 columns and then 1 column | `<html:main class="bento">` plus `css/style.css` |
| Data binding in **text content** | `<html:h3>PO {id}</html:h3>`, `<html:dd>{category}</html:dd>` |
| Binding the **`children` aggregation** to clone native elements per entry | PO card grid, `<tbody children="{/topSuppliers}">`, monthly spend `<ol>`, timeline |
| Binding native attributes | `<html:meter value="{amount}" max="{max}">`, `<html:time datetime="{deliveryDate}">` |
| `data-*` attributes (rendered as CustomData) used as CSS hooks | `data-status="{status}"` colours pills, card borders and timeline dots |
| Native events handled in the controller (no inline handlers) | `<html:article click=".onOrderPress">`, `<html:button click=".onShuffle">` |
| Mixing UI5 controls into native HTML and the other way round | `sap.m.SearchField`, `sap.m.SegmentedButton`, `sap.m.Button` inside a bound `<html:ul>` |
| CSS-only effects | Vertical `<progress>` bars (`writing-mode`), a JS-free empty state (`.approvals:empty + .empty`), keyframe animations |
| URL validation | `<html:a href="mailto:…">` goes through `URLListValidator`; `mailto` is allowed in `Component.js` |

Interactions to try: search, filter by status, click a card (or Tab to **View details** and press Enter) to show its line items, approve or reject in the approval queue (KPIs, status bars and the queue update live), and **Shuffle spend**.

Following the `sap.html` rules, the view has **no inline `<style>`, `<script>`, `<iframe>` or `on*` attributes**. All styling lives in `webapp/css/style.css`, which reuses the theme's `--sap*` CSS variables so the native markup matches the `sap.m` controls.

## Findings and gotchas (OpenUI5 1.154.0)

These were checked against the published `@openui5/sap.html` and `@openui5/sap.ui.core` 1.154.0 sources and by running the app:

- The library name is **`sap.html`** (npm `@openui5/sap.html`). In XML the namespace URI is the plain string `sap.html`. Lowercase tags are mapped to the generated controls, e.g. `<html:div>` becomes `sap.html.Div`, and all extend `sap.ui.core.html.HTMLElement`.
- `children` is the default aggregation, and the text content maps to the `text` property (`textContent`).
- **Formatter bindings in text content:** when an element's *only* child is text, the XML processor hands it to `text` without resolving controller-relative names. `{supplier}` works fine, but `{path: 'x', formatter: '.fmt'}` logs "formatter function .fmt not found". The workaround used here is to put such bindings in the attribute form, e.g. `<html:p text="{path: 'netAmount', formatter: '.formatCurrency'}" />`.
- `mailto:` links are rejected by the default `URLListValidator` until the app allows the scheme (see `Component.js`), the same as `sap.m.Link`.
- There is no two-way binding for native inputs. That is why the search field is an `sap.m.SearchField`.
- A `JSONListBinding` with filters does not re-filter after an in-place `setProperty` on a nested field, so the controller replaces the orders array when a status changes. This is standard JSON model behaviour, not specific to `sap.html`.
- Event handlers receive the native event's `detail` only, so for keyboard access each card has a real `<button>`. Its click bubbles to the card's `click` handler.

## Project structure

```
ui5.yaml                 UI5 tooling config (OpenUI5 1.154.0 + sap.html)
.github/workflows/pages.yml  deploys webapp/ to GitHub Pages
webapp/
  index.html             bootstrap from the OpenUI5 CDN with ComponentSupport
  manifest.json          app descriptor, JSON model, css resource
  Component.js           allows the mailto: URL scheme
  view/Main.view.xml     the bento dashboard in native HTML
  controller/Main.controller.js  KPIs, filtering, approvals, formatters
  model/purchaseOrders.json      mock purchase orders, suppliers, spend
  css/style.css          all layout and styling
```

All company, supplier and person names in the mock data are fictitious.
