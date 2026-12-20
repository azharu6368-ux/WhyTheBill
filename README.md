# WhyTheBill

**Your cloud invoice went up ₹21,795. How much came from usage, how much from the vendor's rates, and which line should you check first?**

[Try the live comparison](https://azharu6368-ux.github.io/WhyTheBill/) · [Previous CSV](previous.csv) · [Current CSV](current.csv) · [Usage terms](LICENSE) · [Talk to Umer](https://www.linkedin.com/in/umer-azhar-4174b7429/)

Compare two CSV exports directly in your browser or add a spending threshold to CI. No backend, sign-in, analytics scripts, AI API or package installation. All examples are synthetic.

## See one change explained

Open the cloud example and click **Compute hours**. Usage moves from 4,000 to 4,850 hours and the rate moves from ₹12 to ₹13.50. There are two effects on that line.

- 850 extra hours at the old price add ₹10,200.
- The ₹1.50 price change on 4,850 hours adds ₹7,275.

Across the entire sample the bill goes from ₹92,000 to ₹1,13,795.

| Driver | Change |
| --- | ---: |
| Usage at old rates | +₹12,620 |
| Rates at new quantities | +₹7,275 |
| Added items | +₹5,500 |
| Removed items | −₹3,600 |
| Changes in adjustments | ₹0 |
| **Net** | **+₹21,795** |

Try **Software seats** for a rate hike hidden by falling usage. Try **Vendor invoices** to find a ₹2,400 change outside quantity × price. Differences can be legitimate adjustments, including tax, rounding or discounts. Verify them with the vendor.

## Use your own exports

Open index.html from an extracted copy in a modern browser for offline use. Keep the JS and CSS files next to it. Choose **Compare your bills** and paste two tables, or select CSV files. The app supports UTF-8, comma, tab and semicolon delimiters. Header names are case-insensitive. Use exactly one column for each required role.

~~~csv
item,quantity,unit_price,amount,currency
Seats,12,250,3000,INR
Storage,8.5,20,170,INR
Credit,1,-100,-100,INR
~~~

- Required columns are item, quantity and unit_price. Aliases include SKU, units, seats, qty, price and rate.
- Optional amount is the billed total for a line. Without it the app computes quantity × price. Currency, when supplied, must match the selected currency.
- Use a unique, stable, case-sensitive ID for each line. Aggregate duplicates first or use composite IDs. A renamed item appears as a removal and an addition. Exclude summary rows.
- Maximum 5,000 items, 80 columns and 2 MB per file. Use one supported two-decimal currency and plain numbers. No FX conversion, PDF extraction, tier estimation or tax calculation.
- Up to six decimals for quantities and prices. Use negative unit prices for credits. Billed amounts allow up to two decimals.

## How attribution works

The engine uses integer math. Each product rounds half away from zero to the currency's minor unit. Let A be the old extended price, B the new quantity at the old price, and C the new extended price. Usage equals B − A. Rates equal C − B. This convention assigns the price–quantity interaction to rates. Changes in billed residuals appear separately. Added and removed lines use their entire billed amounts. The engine checks that every line and the overall report balance.

## Command line and tests

Use Node.js 20 or newer from this folder.

~~~sh
node --test test.js
node cli.js previous.csv current.csv INR
node cli.js previous.csv current.csv INR 2000000
~~~

The optional budget is the largest allowed **increase**, in paise or cents. The last example intentionally exits 1 because ₹21,795 exceeds ₹20,000. Exit 0 means within threshold, 1 means over threshold and 2 means invalid input. JSON money fields are minor units. Driver arrays use the order in the table above.

## Privacy and sharing

CSV processing stays in the browser. The host can receive ordinary page requests. For sensitive data use a trusted offline copy and avoid sharing the screen. The CSV export and CLI output include item identifiers and amounts. Keep them private. **Share summary** omits item names, filenames and amounts by default. Driver percentages use the sum of absolute driver changes, so they describe the mix of changes. Inspect the preview before sharing.

## Team setups and licensing

Personal and internal business use are free under the [source-available terms](LICENSE). Contact [Umer Azhar](https://www.linkedin.com/in/umer-azhar-4174b7429/) about embedding, resale or a hosted version for clients. A custom adapter and monthly report template for one vendor starts with an indicative ₹12,500 setup estimate, subject to scope. Send only column headers and synthetic examples for scoping.

If this helps you review a bill, a GitHub star helps others discover it. For bugs, include a minimal synthetic pair of CSVs and the expected result. Never post customer invoices, account IDs or other confidential data.
