# SiteRelay AI

**Move spare materials before buying more.** SiteRelay helps a contractor compare shortages at one construction site with compatible stock at others. It prices whole truckloads, keeps reserves intact, and tracks inventory from approval to receipt.

Select **Explore demo** on the sign-in screen to open four fictional Indore projects. In this example, buying everything would cost ₹1,70,420. Moving stock costs ₹5,658 and the remaining purchase costs ₹11,600. The estimated saving is **₹1,53,162**. All estimates are recomputed from inventory and rates.

## Try it offline

Open **SiteRelay-Login-Demo.html** in a browser from the release package. Use the prefilled sample sign-in or choose **Explore demo**. Both open **Field tools**. You can also try **Create account** with fictional details. These practice accounts exist only until you reload the file and all open the same example data. Use the pause button on the construction scene to stop the animation. The app respects the device’s reduced motion setting. Choose **Material plan** to explore the **What if?** simulation. It uses 120 precomputed OR-Tools plans covering 10 steel damage counts and 12 truck rates. For editable inventory, invoice intake and dispatch, run the full app below.

- Select a building to filter the recommendations. A truck opens a trip estimate. The schematic displays up to four sites at a time. The selector and table cover every site. Road distances come from the site records.
- In the full app, select **Simulate changes**. Tap **+10** beside damaged units. The steel transfer falls from 80 rods to 70. Potential savings go from ₹1,53,162 to ₹1,45,962. Use **Reset** or **Exit simulation** to return to the original plan. The simulation leaves saved inventory unchanged.
- Use **Present** on a laptop to hide the sidebar and **Esc** to return. Press **Ctrl K** or **⌘ K** to find a material, site or action. On a phone use the search icon.

## Field tools

Use the full application for the following workflows. On mobile, tap the helmet in the bottom bar. New demo sessions include fictional usage histories and supplier quotes. To see them in a previously used browser, open a fresh private window.

| Tool | What to try | How to interpret the result |
| --- | --- | --- |
| Voice update | Pick the site and exact material, choose Hindi or English and speak an absolute count. | Check the transcript and preview it before saving. Browser support and microphone permission are required for speech. Keyboard input works independently. The browser may use its own network speech service. |
| Photo count | Photograph separate bag faces or open pipe ends, then add and remove markers. | Local OpenCV uses contours and shape filters. Optional Claude Vision estimates marker coordinates. Review every count, particularly with glare, shadows and overlap. A confirmed count replaces the total at one site. |
| Loss alerts | Compare dispatch with actual arrival, or enter a lower stock count. | A shortage opens an investigation. Only actual units are credited. The app blocks starting freight checkout during review. Count differences can reflect normal use, mistakes or loss. Record an explanation before closing. |
| Demand | Enter 3–28 consecutive daily consumption totals and restock lead time. | A recency-weighted average estimates daily use. With seven or more days, a fitted linear trend can replace it when three rolling predictions have lower total absolute error. The daily estimate is held constant over the seven-day horizon. |
| Return truck | Enter an agreed return rate and verify truck suitability and timings. | Both single-truck proposals are reserved together. The return leg waits for completed outbound receipt. The discount is the quoted rate difference times the return distance. |
| Bill checks | Upload a bill with Tesseract or paste receipt lines. Add optional unit prices and a pre-tax subtotal in whole rupees. | The server blocks repeat references after punctuation and case normalization. It flags repeated lines, matching quantities on the last 200 bills at the same site, rates above 125% of catalog cost and inconsistent totals. This is a screening tool. |
| Suppliers | Add prices, freight and lead time per site and specification. Change quantity to rerank offers. | Compare delivered totals and check arrival against forecast cover. Quotes are manually supplied. |
| QR delivery | Dispatch, open **Delivery QR**, then choose **Scan delivery QR** in the same workspace and provide a photo or saved PNG. | Receipt consumes the shipment code. The recipient checks the real quantity. A separate manual receipt is explicitly labelled. A code verifies a shipment reference only. |
| Site Manager | Ask about inventory, purchase needs, transfers, suppliers, open shortages, forecast risks or savings in English or Hindi. | Local topic matching or optional Claude classification chooses a report. Numbers come from the workspace. Questions do not write inventory. |
| Delay prediction | Review stock coverage by work activity against days until restock. | The estimate assumes work depends on this material. It protects reserves, excludes damaged and committed units, and ignores deliveries without a confirmed receipt. This is a material constraint estimate for one work activity. |

The sample route pairs 40 boxes of tiles with 24 pipes travelling in the opposite direction. Each trip normally costs ₹1,314. The sample return quote lowers the second trip to ₹882, saving an additional ₹432 if the carrier agrees. The estimate stays separate from the main plan until the two loads are reserved.

## Run it locally

The first install needs internet. No API keys are needed for the local app. Use sample data only.

- **Explore demo** opens the example dashboard. Choose **Sign in** in the top bar to return to the entry screen.
- **Create account** opens an empty workspace. Add a site and material, then record stock. Use **Account → Sign out** and sign back in to return to your records.
- With all Supabase settings blank, the API stores accounts and workspaces in SQLite (`siterelay.db` or the file set by `DEMO_DB`). Passwords use salted scrypt. A 12-hour HttpOnly session cookie identifies the account. The local prototype does not verify email ownership or provide password recovery. Use throwaway test credentials.
- With all three Supabase values set, email sign-in uses Supabase instead. A partial configuration disables account sign-in. Existing local accounts stay in SQLite and do not migrate.


### Docker

From the project root, run both commands and open [SiteRelay](http://localhost:8000).

```sh
docker build -t siterelay .
docker run --rm -p 8000:8000 siterelay
```

The default Docker database is in /tmp and disappears when the container is removed. For persistence, mount a writable volume and point `DEMO_DB` at a file on it. The image includes Tesseract and English and Hindi language packs. To use optional integrations, copy `.env.example` to `.env`, fill only the values you need, then add `--env-file .env` before the image name.

### Python and Node

Use Python 3.12 and Node.js 24. Install Tesseract 5 on your PATH for bill photos. On Debian or Ubuntu, install `tesseract-ocr tesseract-ocr-eng fonts-dejavu-core`. Text entry and the sample still work when the executable is missing.

On Windows with Python 3.12 and the Python launcher installed, double-click **start-windows.bat**. For other systems, run the following commands from the project root.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python start.py
```

The launcher builds the web client if needed and opens [http://127.0.0.1:8000](http://127.0.0.1:8000). When using a packaged release with `web/dist` included, the launcher skips the Node build. After frontend changes, run `npm --prefix web run build` and restart. For hot reload, run `python -m uvicorn backend.main:app --reload` and in another terminal run `npm --prefix web ci` followed by `npm --prefix web run dev`.

## Live demo

Choose **Explore demo** on the first screen.

1. In **Overview**, select **Parkview Villas** and review the steel route. Clear the filter. Try **Simulate changes → +10 → Exit simulation**. Eight tonnes of M-sand must still be purchased in the original plan.
2. Open **Site message** and choose **Try a damaged stock report**. The proposed damaged TMT count goes from 8 to 18. The preview drops savings by ₹7,200. Only **Confirm update** writes the change.
3. In **Optimizer**, increase the loading fee to ₹1,00,000. Profitable routes disappear. Leave the page without applying to keep the old rate.
4. In **Overview**, review a route, adjust the quantity and approve. In **Transfers** open a Hindi or English slip, dispatch the shipment, then confirm receipt. Check the stock and activity log.
5. Try **Scan bill → Try sample bill**. Check the reference, SKU, units, and destination before confirming. The same reference cannot be recorded twice.
6. Export the plan and remaining purchases as CSV. Use **Settings → Reset demo** to restore the sample data for another walkthrough.

See [the 90-second script](docs/DEMO.md) and [developer QA tasks](docs/DEVIN.md).

## How it works

| Area | Implementation |
| --- | --- |
| Web | React, Tailwind CSS, Framer Motion, Lucide, custom vector artwork and bundled fonts |
| API | FastAPI, validated commands, optimistic version checks, same-origin frontend and [interactive API docs](http://127.0.0.1:8000/docs) |
| Inventory | SQLite per demo browser, Supabase Auth and PostgreSQL per signed-in user |
| Intake | Tesseract OCR on the server, local labelled-field parsing, optional Claude for supplier notes and site messages |
| Planning | Google OR-Tools CP-SAT, integer unit counts, full and partial truckloads |
| Dispatch | Approval holds, dispatch debit, receipt credit, bilingual instructions, CSV reports |
| Billing | Stripe Checkout test mode, server-retrieved sessions and signed webhook verification |

For each site and exact catalog entry, usable stock excludes damaged units, work requirements, safety reserve and pending outbound commitments. Inbound shipments offset shortages but cannot be offered elsewhere until received. Each route uses the road distance recorded for that site pair. Trucks for different materials are priced separately.

```text
loads          = ceil(units / units_per_truck)
freight        = loads × (loading_fee + distance_km × rate_per_km)
route_savings  = units × replacement_price − freight
```

The solver maximizes total savings subject to available stock and open demand. It returns a feasible plan when the two-second search limit is reached. The remaining list includes insufficient stock, incompatible batches and uneconomic transfers. Approved plans preserve the price and freight used at approval. All amounts are integer INR estimates. The operator must still verify material quality, site constraints and safe vehicle loads.

## Optional connections

Create a local `.env` from `.env.example` or use private server environment settings. Restart after changes. Never commit credentials or use a frontend environment variable for a server secret.

- **Supabase** — Run [supabase/schema.sql](supabase/schema.sql) once. Set `SUPABASE_URL`, the public `SUPABASE_ANON_KEY` and server-only `SUPABASE_SERVICE_ROLE_KEY`. Enable email auth and set your app's redirect URL. Sign in on the opening screen. Each account starts with an empty, private workspace. Database writes run through the API after the user token is verified. The API never takes a workspace owner from a stock form.
- **Claude** — Configure `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` for a model enabled on your account. The server calls the [Messages API](https://platform.claude.com/docs/en/api/messages/create) only when the user opts in. Bill extraction sends text and catalog entries. Site reports also send site names. Site Manager sends only the question for topic selection. Photo counting sends a resized JPEG when enabled. The model produces draft fields. Validation, cost calculations and approvals stay in the application. Calls can incur charges.
- **Stripe** — Set `STRIPE_SECRET_KEY` to a test key and `APP_URL` to the exact frontend origin, including its port. Use the same hostname in your browser. For example, `localhost` and `127.0.0.1` have different demo IDs. Register `/api/stripe/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Set `STRIPE_WEBHOOK_SECRET` to the endpoint secret. Use **Transfers → Receive → Pay freight** with [Stripe test inputs](https://docs.stripe.com/testing). The server checks ownership, status, test mode, INR and exact amount before recording payment. Live keys are rejected.
- **Cloud access** — Local accounts run without Claude or Stripe. Both services are also disabled for guests by default. For a private local rehearsal with test credentials, use `ALLOW_DEMO_CLOUD=true`. Keep this off on public deployments. No online service, account, credit or payment is provisioned by the code.
- **OCR** — The default is English. Use `OCR_LANG=eng+hin` with both trained-data packages installed. Upload JPEG, PNG or WebP under 8 MB and 20 megapixels. The server processes photos in memory. Always check the original for missing lines, OCR mistakes and units.

## Render

Use [render.yaml](render.yaml) as a [Render Blueprint](https://render.com/docs/infrastructure-as-code) from the repository. The Docker service builds the UI, exposes the API and checks `/api/health`. Set secrets in Render and use the resulting HTTPS origin for `APP_URL` and Supabase redirects. On ephemeral hosting SQLite account and demo data can be reset at redeploy or restart. Use Supabase for durable hosted accounts.

## Verify

```sh
python -m pip install -r requirements-dev.txt
python -m pytest -q
ruff check backend tests scripts start.py
npm --prefix web ci
npm --prefix web run check
npm --prefix web run build
python -m playwright install chromium
python scripts/build_demo.py SiteRelay-Login-Demo.html
python tests/offline_smoke.py SiteRelay-Login-Demo.html
python start.py --no-browser
```

With Supabase settings empty, open a second activated terminal and run `python tests/auth_smoke.py SiteRelay-Login-Demo.html` against a disposable local server. The test creates fictional accounts. Run `python tests/browser_smoke.py` and `python tests/field_smoke.py`. The field test feeds a Hindi transcript into the speech callback, generates and uploads a real QR image, and verifies the partial receipt and resolution. The workflow checks desktop and phone layouts, route selection, cost simulation, search, presentation mode, exports, approvals, actual OCR when installed, intent previews, receipt updates and reset. The API tests use isolated storage and controlled provider responses. They do not spend credits. A live provider rehearsal requires your own accounts.

## Scope

This is a hackathon prototype for one contractor per account. It uses manually entered prices and distances. There is no GPS routing, multi-user approval hierarchy or physical quality verification. Use one catalog record per compatible SKU and measure in whole units. Demo data is keyed to a random browser ID, can expire after seven days without edits and is unsuitable for confidential records. Before accepting production data, add organization roles, request limits, retention controls and a security review.
