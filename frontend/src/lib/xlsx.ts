/**
 * A minimal .xlsx writer: several sheets of plain values, a bold frozen header
 * with an autofilter, and column widths fitted to the content.
 *
 * There is no server of ours to build a spreadsheet on, and the libraries that
 * do this in the browser are large and mostly abandoned on npm. The format is
 * a zip of a handful of XML files, which takes less code than a dependency
 * takes configuration. The zip is written uncompressed ("stored"), which every
 * spreadsheet program reads.
 */

export type Cell = string | number | boolean | null | undefined;

export interface Sheet {
	/** At most 31 characters, and none of `[]:*?/\`. */
	name: string;
	header: string[];
	rows: Cell[][];
}

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';

/** XML-escaped, with the control characters XML 1.0 refuses taken out. */
const escapeXml = (text: string) =>
	text
		// eslint-disable-next-line no-control-regex
		.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

/** 0 → A, 25 → Z, 26 → AA. */
const column = (index: number): string => {
	let name = '';
	for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
		name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
	return name;
};

function cellXml(value: Cell, ref: string, style = 0): string {
	const s = style ? ` s="${style}"` : '';
	if (value === null || value === undefined || value === '') return '';
	if (typeof value === 'number' && Number.isFinite(value))
		return `<c r="${ref}"${s}><v>${value}</v></c>`;
	if (typeof value === 'boolean') return `<c r="${ref}"${s} t="b"><v>${value ? 1 : 0}</v></c>`;
	return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${escapeXml(String(value))}</t></is></c>`;
}

function sheetXml(sheet: Sheet): string {
	const all = [sheet.header, ...sheet.rows];
	// Wide enough for the longest value, within reason: a paragraph of
	// motivation should wrap in the cell, not stretch the column off screen.
	const widths = sheet.header.map((_, c) =>
		Math.min(60, Math.max(8, ...all.map((row) => String(row[c] ?? '').split('\n')[0].length + 2)))
	);
	const cols = widths.map(
		(w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`
	);
	const rows = all.map(
		(row, r) =>
			`<row r="${r + 1}">${row.map((value, c) => cellXml(value, `${column(c)}${r + 1}`, r === 0 ? 1 : 0)).join('')}</row>`
	);
	const last = `${column(sheet.header.length - 1)}${all.length}`;
	return (
		XML_HEAD +
		`<worksheet xmlns="${NS}" xmlns:r="${REL_NS}">` +
		'<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
		`<cols>${cols.join('')}</cols>` +
		`<sheetData>${rows.join('')}</sheetData>` +
		`<autoFilter ref="A1:${last}"/>` +
		'</worksheet>'
	);
}

function workbookFiles(sheets: Sheet[]): [string, string][] {
	const names = sheets.map((sheet) =>
		escapeXml(sheet.name.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31))
	);
	return [
		[
			'[Content_Types].xml',
			XML_HEAD +
				'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
				'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
				'<Default Extension="xml" ContentType="application/xml"/>' +
				'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
				'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
				sheets
					.map(
						(_, i) =>
							`<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
					)
					.join('') +
				'</Types>'
		],
		[
			'_rels/.rels',
			XML_HEAD +
				`<Relationships xmlns="${PKG_REL}"><Relationship Id="rId1" Type="${REL_NS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`
		],
		[
			'xl/workbook.xml',
			XML_HEAD +
				`<workbook xmlns="${NS}" xmlns:r="${REL_NS}"><sheets>` +
				names
					.map((name, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
					.join('') +
				'</sheets>' +
				// The autofilter of each sheet needs its hidden defined name.
				'<definedNames>' +
				sheets
					.map(
						(sheet, i) =>
							`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${names[i]}'!$A$1:$${column(sheet.header.length - 1)}$${sheet.rows.length + 1}</definedName>`
					)
					.join('') +
				'</definedNames></workbook>'
		],
		[
			'xl/_rels/workbook.xml.rels',
			XML_HEAD +
				`<Relationships xmlns="${PKG_REL}">` +
				sheets
					.map(
						(_, i) =>
							`<Relationship Id="rId${i + 1}" Type="${REL_NS}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
					)
					.join('') +
				`<Relationship Id="rId${sheets.length + 1}" Type="${REL_NS}/styles" Target="styles.xml"/>` +
				'</Relationships>'
		],
		[
			'xl/styles.xml',
			XML_HEAD +
				`<styleSheet xmlns="${NS}">` +
				'<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
				'<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
				'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
				'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
				'<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
				'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
				'</styleSheet>'
		],
		...sheets.map((sheet, i): [string, string] => [
			`xl/worksheets/sheet${i + 1}.xml`,
			sheetXml(sheet)
		])
	];
}

/* ---- a stored (uncompressed) zip ---- */

const CRC_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		table[n] = c >>> 0;
	}
	return table;
})();

const crc32 = (bytes: Uint8Array) => {
	let crc = 0xffffffff;
	for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
	return (crc ^ 0xffffffff) >>> 0;
};

function zip(files: [string, string][]): Blob {
	const encoder = new TextEncoder();
	const parts: Uint8Array[] = [];
	const central: Uint8Array[] = [];
	let offset = 0;

	for (const [path, text] of files) {
		const name = encoder.encode(path);
		const data = encoder.encode(text);
		const crc = crc32(data);

		const local = new DataView(new ArrayBuffer(30));
		local.setUint32(0, 0x04034b50, true);
		local.setUint16(4, 20, true); // version needed
		local.setUint16(6, 0x0800, true); // UTF-8 names
		local.setUint32(14, crc, true);
		local.setUint32(18, data.length, true);
		local.setUint32(22, data.length, true);
		local.setUint16(26, name.length, true);
		parts.push(new Uint8Array(local.buffer), name, data);

		const entry = new DataView(new ArrayBuffer(46));
		entry.setUint32(0, 0x02014b50, true);
		entry.setUint16(4, 20, true);
		entry.setUint16(6, 20, true);
		entry.setUint16(8, 0x0800, true);
		entry.setUint32(16, crc, true);
		entry.setUint32(20, data.length, true);
		entry.setUint32(24, data.length, true);
		entry.setUint16(28, name.length, true);
		entry.setUint32(42, offset, true);
		central.push(new Uint8Array(entry.buffer), name);

		offset += 30 + name.length + data.length;
	}

	const size = central.reduce((sum, part) => sum + part.length, 0);
	const end = new DataView(new ArrayBuffer(22));
	end.setUint32(0, 0x06054b50, true);
	end.setUint16(8, files.length, true);
	end.setUint16(10, files.length, true);
	end.setUint32(12, size, true);
	end.setUint32(16, offset, true);

	return new Blob([...parts, ...central, new Uint8Array(end.buffer)] as BlobPart[], {
		type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
	});
}

/** The workbook as a file, ready to hand to the browser. */
export const workbook = (sheets: Sheet[]): Blob => zip(workbookFiles(sheets));

/** Saves a file through the browser's own download. */
export function download(blob: Blob, filename: string): void {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	link.click();
	// Revoked on the next tick: some browsers start the download asynchronously.
	setTimeout(() => URL.revokeObjectURL(url), 0);
}
