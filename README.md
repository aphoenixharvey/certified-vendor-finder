<p align="center">
  <img src="assets/social-preview.png" width="100%" alt="12 Days of Christmas, day 4: Certified Vendor Finder. A cream ornament with the number 4 hangs from a coral paper-ring garland, with snowflakes on soft navy and the Phoenix Harvey wordmark.">
</p>

# Certified Vendor Finder

<sub>12 Days of Christmas for Marketers Who Build · Day 4 · December 29, 2026</sub>

## What it does

A simple workflow to find certified small, women-owned, and minority-owned businesses. It is a Google Sheet that pulls public certified-business lists into one place you can search.

## Who it's for

Anyone looking for certified small, minority-owned, women-owned vendors.

## Demo

Search for a service, then filter by designation to narrow your options. The vendors shown are invented.

<p align="center">
  <img src="assets/demo.gif" width="100%" alt="Day 4 animation of a Google Sheet called Certified Vendor Finder. A search for catering returns five invented vendors; choosing Women-owned from the Designation menu narrows them to three. It ends: Make a copy. Find your next vendor.">
</p>

## Just want to search?

[Make your own copy of the sheet](https://docs.google.com/spreadsheets/d/1qxdVGw_Jw6QHZdjvPlhIxwDRh_peAOZ4U1UVVf3VeH8/copy), then open the **Find a vendor** tab. No code needed.

## Build your own

You need a Google account. You do not need to know how to code.

1. Open a new sheet by typing `sheets.new` in your browser.
2. Choose **Extensions**, then **Apps Script**.
3. Delete what is in the editor.
4. Open [Code.gs](Code.gs) here, click the copy button at the top right of the file, and paste it into the editor.
5. Click **Save**.
6. Go back to your sheet and reload the page. A **Vendor Finder** menu appears after a few seconds.
7. Choose **Vendor Finder**, then **Refresh list**.
8. Google asks for permission the first time. The script needs to edit your sheet, download the public lists and, if you choose monthly refresh, run on a schedule. If you see "Google hasn't verified this app", that is because the script is your own unpublished copy. Read the code, and if you are comfortable, click **Advanced** and continue.
9. If nothing happened after you approved, choose **Refresh list** again.

Large lists can take a few minutes.

## Using the sheet

- Type a business, service or city in **Search**, then press Enter.
- Narrow results with **Source**, **Owner ethnicity** and **Designation**.
- Keep your own notes under **My notes** on the **Vendors** tab. They stay when you refresh.
- To refresh automatically, choose **Vendor Finder**, then **Refresh every month**.

## What is included

| Source | Note |
|---|---|
| Austin | Can include past certifications |
| Connecticut | |
| Delaware | Shows no certification details, so it does not appear under a designation |
| New York City | |

## How to adapt it

Build a version that reflects your community or region by adding your city or state's public data source to the script.

Edit the `SOURCES` list near the top of the code. Swap in the name and data address for your list:

```javascript
  { name: 'Your city', url: 'https://your-open-data-site/resource/xxxx-xxxx.json' }
```

The script reads open data feeds built on Socrata, which have addresses shaped like the one above. Column names differ between lists, so check your results after the first refresh.

## Before you book

This is a starting point, not a verification. Always confirm ownership and certification with the vendor or the certifying agency. The data belongs to the agencies that publish it, and their terms apply.

## License

[MIT](LICENSE). Created by Phoenix Harvey. Please keep the credit if you share or adapt it.
