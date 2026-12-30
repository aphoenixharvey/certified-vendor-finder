/**
 * Certified Vendor Finder
 * Copyright (c) 2026 Phoenix Harvey. MIT License.
 *
 * Pulls public certified-business lists into a Google Sheet, adds a search tab,
 * and keeps your notes between refreshes.
 *
 * To start: reload the sheet, then choose Vendor Finder, Refresh list.
 */

// Public data feeds. Set mayBeOutdated for lists that include past certifications.
const SOURCES = [
  { name: 'Austin', url: 'https://data.austintexas.gov/resource/94ap-hnnv.json', mayBeOutdated: true },
  { name: 'Connecticut', url: 'https://data.ct.gov/resource/y4ub-e4dd.json' },
  { name: 'Delaware', url: 'https://data.delaware.gov/resource/8dxf-6ahp.json' },
  { name: 'New York City', url: 'https://data.cityofnewyork.us/resource/ci93-uc8s.json' }
];

// Shown on the Instructions tab.
const REPO_URL = 'https://github.com/aphoenixharvey/certified-vendor-finder';

// Columns on the Vendors tab.
const COLUMNS = ['Business', 'Source', 'Owner ethnicity', 'Certification', 'City or town',
  'Phone', 'Email', 'Website', 'Address', 'Status', 'My notes', 'Services'];

// Columns on the search tab, with their widths in pixels.
const RESULT_COLUMNS = [['Business', 280], ['Source', 180], ['City or town', 180], ['Phone', 130],
  ['Website', 230], ['Owner ethnicity', 180], ['Certification', 150], ['Status', 180], ['Email', 230]];

// Choices in the Designation dropdown, with the text that identifies each one.
// Connecticut writes "Woman-Owned" beside ethnicity instead of using a WBE code.
const DESIGNATIONS = {
  'Minority-owned': 'MBE',
  'Women-owned': 'WBE|; Woman-Owned',
  'Small business': 'SBE',
  'Locally based': 'LBE',
  'Emerging': 'EBE'
};

// Each source names its fields differently. The first pattern that matches wins.
const FIELD_PATTERNS = {
  'Business': [/^vendor_formal_name$/, /^vendorname$/, /(business|company|vendor|firm|legal).*name/, /^name$/, /^dba|dba$/],
  'Owner ethnicity': [/ethnic/, /(^|_)race(_|$)/],
  'Certification': [/^certification(_type)?$/, /cert.*type/, /certif(?!.*(date|number|expir))/],
  'City or town': [/^city$/, /town/, /(?<!ethni|capa)city/],
  'Phone': [/phone/],
  'Email': [/e_?mail/],
  'Website': [/web/, /url/],
  'Address': [/address.*1$/, /^business_address/, /address/]
};

// Some lists mark certifications with a yes in a column of their own.
const CERTIFICATION_FLAGS = ['MBE', 'WBE'];

// Fields that describe what a business sells, so the search box can find it.
const SERVICE_FIELDS = /descri|naics|keyword|commodit|service|industry|categor|goods|specialt/;

const UNREPORTED = 'Unreported';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Vendor Finder')
    .addItem('Refresh list', 'refresh')
    .addItem('Refresh every month', 'scheduleMonthly')
    .addToUi();
}

function refresh() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Vendors') || ss.insertSheet('Vendors');
  const { vendors, failed } = fetchVendors();
  const rows = sortVendors(mergeNotes(vendors, readRows(sheet), failed));

  writeVendors(sheet, rows);
  buildSearchTab(ss, rows);
  buildInstructionsTab(ss);

  const warning = failed.length ? ' Could not reach: ' + failed.join(', ') + '.' : '';
  ss.toast(rows.length + ' vendors listed.' + warning, 'Vendor Finder', 15);
}

function scheduleMonthly() {
  ScriptApp.getProjectTriggers()
    .filter(trigger => trigger.getHandlerFunction() === 'refresh')
    .forEach(trigger => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger('refresh').timeBased().onMonthDay(1).atHour(6).create();
  SpreadsheetApp.getActiveSpreadsheet().toast('The list will refresh on the 1st of each month.');
}

// ---------- Getting the data ----------

// Returns vendors by key, plus the names of any sources that could not be read.
function fetchVendors() {
  const vendors = new Map();
  const failed = [];
  SOURCES.forEach(source => {
    try {
      download(source.url).forEach(record => {
        const vendor = toVendor(normalize(record), source);
        if (vendor['Business']) vendors.set(vendorKey(vendor), vendor);
      });
    } catch (error) {
      console.warn(source.name + ': ' + error.message);
      failed.push(source.name);
    }
  });
  return { vendors, failed };
}

// Reads every page of a Socrata open data feed.
function download(url) {
  const pageSize = 5000;
  const records = [];
  let page;
  do {
    const query = '?$order=:id&$limit=' + pageSize + '&$offset=' + records.length;
    page = JSON.parse(UrlFetchApp.fetch(url + query).getContentText());
    records.push(...page);
  } while (page.length === pageSize);
  return records;
}

// Gives every field a predictable name and a plain text value.
function normalize(record) {
  const clean = {};
  Object.entries(record).forEach(([name, value]) => {
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const text = String((value && typeof value === 'object' ? value.url : value) ?? '').trim();
    // Some lists type the word "null" into empty boxes.
    clean[key] = /^<?null>?$/i.test(text) ? '' : text;
  });
  return clean;
}

function toVendor(record, source) {
  const vendor = {};
  Object.entries(FIELD_PATTERNS).forEach(([column, patterns]) => {
    vendor[column] = findValue(record, patterns);
  });
  vendor['Certification'] = vendor['Certification'] || CERTIFICATION_FLAGS
    .filter(code => /^(y|yes|true)$/i.test(record[code.toLowerCase()]))
    .join(',');
  vendor['Source'] = source.name;
  vendor['Owner ethnicity'] = titleCase(vendor['Owner ethnicity']) || UNREPORTED;
  vendor['Status'] = source.mayBeOutdated ? 'Confirm still certified' : 'Current';
  vendor['Services'] = Object.keys(record)
    .filter(name => SERVICE_FIELDS.test(name))
    .map(name => record[name])
    .join(' ')
    .slice(0, 5000);
  return vendor;
}

function findValue(record, patterns) {
  for (const pattern of patterns) {
    const name = Object.keys(record).find(key => pattern.test(key) && record[key]);
    if (name) return record[name];
  }
  return '';
}

// Turns "BLACK AMERICAN" into "Black American".
function titleCase(text) {
  return text.toLowerCase().replace(/(^|[\s\/(-])[a-z]/g, match => match.toUpperCase());
}

// ---------- Keeping notes ----------

function vendorKey(vendor) {
  return [vendor['Business'], vendor['Source'], vendor['City or town']].join('|').toLowerCase();
}

// Carries notes forward. Keeps noted vendors, and any from a source that failed.
function mergeNotes(vendors, previousRows, failed) {
  previousRows.forEach(previous => {
    const key = vendorKey(previous);
    const current = vendors.get(key);
    const sourceFailed = failed.includes(previous['Source']);
    if (current) {
      current['My notes'] = previous['My notes'];
    } else if (previous['My notes'] || sourceFailed) {
      previous['Status'] = sourceFailed ? 'Not refreshed' : 'Not in latest results';
      vendors.set(key, previous);
    }
  });
  return [...vendors.values()];
}

// Reported ethnicity first, then Unreported. Alphabetical within each group.
function sortVendors(vendors) {
  const rank = vendor => vendor['Owner ethnicity'] === UNREPORTED ? 1 : 0;
  return vendors.sort((a, b) =>
    rank(a) - rank(b) || String(a['Business']).localeCompare(String(b['Business'])));
}

// ---------- Writing the tabs ----------

function readRows(sheet) {
  if (sheet.getLastRow() < 2) return [];
  const [headers, ...rows] = sheet.getDataRange().getValues();
  return rows.map(row => Object.fromEntries(headers.map((header, i) => [header, row[i]])));
}

function writeVendors(sheet, vendors) {
  const table = [COLUMNS].concat(
    vendors.map(vendor => COLUMNS.map(column => asText(vendor[column] ?? ''))));
  sheet.clearContents();
  ensureRows(sheet, table.length);
  sheet.getRange(1, 1, table.length, COLUMNS.length).setValues(table);
  sheet.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold');
  sheet.setFrozenRows(1);
}

// Stops text from a public file being run as a spreadsheet formula.
function asText(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function ensureRows(sheet, needed) {
  const current = sheet.getMaxRows();
  if (needed > current) sheet.insertRowsAfter(current, needed - current);
}

// The address of a whole Vendors column, such as Vendors!A2:A.
function columnRange(name) {
  const letter = String.fromCharCode(65 + COLUMNS.indexOf(name));
  return 'Vendors!' + letter + '2:' + letter;
}

function searchFormula() {
  const results = RESULT_COLUMNS.map(([name]) => columnRange(name)).join(', ');
  const searched = ['Business', 'Certification', 'City or town', 'Services']
    .map(columnRange).join('&" "&');
  const source = columnRange('Source');
  const ethnicity = columnRange('Owner ethnicity');
  const designation = columnRange('Certification') + '&"; "&' + ethnicity;
  const patterns = Object.entries(DESIGNATIONS)
    .map(([label, pattern]) => '"' + label + '", "' + pattern + '"')
    .join(', ');
  return '=IFERROR(FILTER({' + results + '}, ' +
    columnRange('Business') + '<>"", ' +
    '($B$2="") + ISNUMBER(SEARCH(TRIM($B$2), ' + searched + ')), ' +
    '($B$3="All") + (' + source + '=$B$3), ' +
    '($B$4="All") + (' + ethnicity + '=$B$4) + (' + ethnicity + '="' + UNREPORTED + '"), ' +
    '($B$5="All") + REGEXMATCH(' + designation + ', SWITCH($B$5, ' + patterns + ', "^$"))' +
    '), "No matches")';
}

function buildSearchTab(ss, vendors) {
  let tab = ss.getSheetByName('Find a vendor');
  if (!tab) {
    tab = ss.insertSheet('Find a vendor', 0);
    tab.getRange('A1').setValue('Find a vendor').setFontSize(18).setFontWeight('bold');
    tab.getRange('A2:A5').setValues([['Search'], ['Source'], ['Owner ethnicity'], ['Designation']])
      .setFontWeight('bold');
    tab.getRange('B2:B5').setValues([[''], ['All'], ['All'], ['All']])
      .setBackground('#fff2cc')
      .setBorder(true, true, true, true, false, true);
    tab.getRange('C2').setValue('Type a business, service or city, then press Enter');
    tab.getRange(7, 1, 1, RESULT_COLUMNS.length)
      .setValues([RESULT_COLUMNS.map(([name]) => name)])
      .setBackground('#1f1f1f').setFontColor('#ffffff').setFontWeight('bold');
    tab.setFrozenRows(7);
    RESULT_COLUMNS.forEach(([, width], i) => tab.setColumnWidth(i + 1, width));
  }
  ensureRows(tab, vendors.length + 10);

  const ethnicities = [...new Set(vendors.map(vendor => vendor['Owner ethnicity']))].sort();
  setDropdown(tab.getRange('B3'), SOURCES.map(source => source.name));
  setDropdown(tab.getRange('B4'), ethnicities.slice(0, 499));
  setDropdown(tab.getRange('B5'), Object.keys(DESIGNATIONS));

  tab.getRange('A6').setFormula('=IF(A8="No matches", 0, COUNTA(A8:A)) & " vendors found"')
    .setFontWeight('bold');
  tab.getRange('A8').setFormula(searchFormula());
}

function setDropdown(cell, choices) {
  cell.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['All', ...choices], true)
    .build());
}

function buildInstructionsTab(ss) {
  if (ss.getSheetByName('Instructions')) return;
  const lines = [
    'How to use this vendor finder',
    '1. Make your own copy first: File, then Make a copy. You can then type in the search boxes.',
    '2. Open the Find a vendor tab.',
    '3. Type a business, service or city in the yellow Search box, then press Enter.',
    '4. Narrow the results with the Source, Owner ethnicity and Designation lists. Choose All to reset.',
    'Unreported means the list did not say. Those vendors stay in your results.',
    'For addresses and certification details, open the Vendors tab. Type your own notes under My notes.',
    'Status: "Confirm still certified" means the list can include past certifications.',
    'Always confirm ownership and certification with the vendor or certifying agency before you book.',
    'Your copy does not update on its own.',
    'Want to build your own? Get the code and steps here:',
    REPO_URL
  ];
  const tab = ss.insertSheet('Instructions', 1);
  tab.getRange(1, 1, lines.length, 1).setValues(lines.map(line => [line])).setWrap(true);
  tab.getRange('A1').setFontSize(18).setFontWeight('bold');
  tab.setColumnWidth(1, 700);
}