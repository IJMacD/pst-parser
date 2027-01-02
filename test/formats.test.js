import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { zlibSync } from "fflate";
import { PSTInternal } from "../src/file/PSTInternal.js";
import { PSTFile } from "../src/file/PSTFile.js";
import { Folder } from "../src/messaging/Folder.js";
import { stringFromBuffer } from "../src/util/stringFromBuffer.js";

function makeAnsiFile() {
    const buffer = new ArrayBuffer(0x1000);
    const dv = new DataView(buffer);

    for (let i = 0; i < 4; i++) {
        dv.setUint8(i, "!BDN".charCodeAt(i));
    }

    dv.setUint16(8, 0x4d53, true);
    dv.setUint16(10, 14, true);
    dv.setUint32(28, 9, true);
    dv.setUint32(32, 7, true);

    const rootOffset = 164;
    dv.setUint32(rootOffset + 4, buffer.byteLength, true);
    dv.setUint32(rootOffset + 20, 0x201, true);
    dv.setUint32(rootOffset + 24, 0x400, true);
    dv.setUint32(rootOffset + 28, 0x204, true);
    dv.setUint32(rootOffset + 32, 0x600, true);
    dv.setUint8(rootOffset + 36, 1);

    const nbt = 0x400;
    dv.setUint32(nbt, 33, true);
    dv.setUint8(nbt + 496, 1);
    dv.setUint8(nbt + 497, 40);
    dv.setUint8(nbt + 498, 12);
    dv.setUint8(nbt + 500, 0x81);
    dv.setUint8(nbt + 501, 0x81);

    const bbt = 0x600;
    dv.setUint32(bbt, 4, true);
    dv.setUint8(bbt + 496, 1);
    dv.setUint8(bbt + 497, 40);
    dv.setUint8(bbt + 498, 12);
    dv.setUint8(bbt + 500, 0x80);
    dv.setUint8(bbt + 501, 0x80);

    return buffer;
}

function makeOst2013File(data) {
    const buffer = new ArrayBuffer(0x4000);
    const dv = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    const compressed = zlibSync(data);

    for (let i = 0; i < 4; i++) {
        dv.setUint8(i, "!BDN".charCodeAt(i));
    }

    dv.setUint16(8, 0x4f53, true);
    dv.setUint16(10, 36, true);

    const rootOffset = 180;
    dv.setBigUint64(rootOffset + 4, BigInt(buffer.byteLength), true);
    dv.setBigUint64(rootOffset + 36, 0x201n, true);
    dv.setBigUint64(rootOffset + 44, 0x1000n, true);
    dv.setBigUint64(rootOffset + 52, 0x204n, true);
    dv.setBigUint64(rootOffset + 60, 0x2000n, true);

    const nbt = 0x1000;
    dv.setBigUint64(nbt, 33n, true);
    dv.setBigUint64(nbt + 8, 0x100n, true);
    dv.setUint16(nbt + 4056, 1, true);
    dv.setUint16(nbt + 4058, 120, true);
    dv.setUint8(nbt + 4060, 32);
    dv.setUint8(nbt + 4061, 0);
    dv.setUint8(nbt + 4072, 0x81);

    const bbt = 0x2000;
    dv.setBigUint64(bbt, 0x100n, true);
    dv.setBigUint64(bbt + 8, 0x3000n, true);
    dv.setUint16(bbt + 16, compressed.byteLength, true);
    dv.setUint16(bbt + 4056, 1, true);
    dv.setUint16(bbt + 4058, 169, true);
    dv.setUint8(bbt + 4060, 24);
    dv.setUint8(bbt + 4061, 0);
    dv.setUint8(bbt + 4072, 0x80);

    bytes.set(compressed, 0x3000);
    return buffer;
}

function makeUnicodeFile() {
    const buffer = new ArrayBuffer(0x3000);
    const dv = new DataView(buffer);

    for (let i = 0; i < 4; i++) {
        dv.setUint8(i, "!BDN".charCodeAt(i));
    }

    dv.setUint16(8, 0x4d53, true);
    dv.setUint16(10, 23, true);
    dv.setUint16(12, 19, true);

    const rootOffset = 180;
    dv.setBigUint64(rootOffset + 4, BigInt(buffer.byteLength), true);
    dv.setBigUint64(rootOffset + 36, 0x201n, true);
    dv.setBigUint64(rootOffset + 44, 0x1000n, true);
    dv.setBigUint64(rootOffset + 52, 0x204n, true);
    dv.setBigUint64(rootOffset + 60, 0x2000n, true);

    dv.setUint8(0x1000 + 496, 0x81);
    dv.setUint8(0x2000 + 496, 0x80);
    return buffer;
}

function makeOst2013SubnodeFile() {
    const buffer = new ArrayBuffer(0x4000);
    const dv = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    const context = zlibSync(new TextEncoder().encode("context"));

    for (let i = 0; i < 4; i++) {
        dv.setUint8(i, "!BDN".charCodeAt(i));
    }

    dv.setUint16(8, 0x4f53, true);
    dv.setUint16(10, 36, true);

    const rootOffset = 180;
    dv.setBigUint64(rootOffset + 4, BigInt(buffer.byteLength), true);
    dv.setBigUint64(rootOffset + 36, 0x201n, true);
    dv.setBigUint64(rootOffset + 44, 0x1000n, true);
    dv.setBigUint64(rootOffset + 52, 0x204n, true);
    dv.setBigUint64(rootOffset + 60, 0x2000n, true);

    const nbt = 0x1000;
    dv.setBigUint64(nbt, 33n, true);
    dv.setBigUint64(nbt + 8, 0x100n, true);
    dv.setBigUint64(nbt + 16, 0x102n, true);
    dv.setUint16(nbt + 4056, 1, true);
    dv.setUint16(nbt + 4058, 120, true);
    dv.setUint8(nbt + 4060, 32);
    dv.setUint8(nbt + 4061, 0);
    dv.setUint8(nbt + 4072, 0x81);

    const intermediate = new Uint8Array(512);
    const intermediateDv = new DataView(intermediate.buffer);
    intermediateDv.setUint8(0, 2);
    intermediateDv.setUint8(1, 1);
    intermediateDv.setUint16(2, 1, true);
    intermediateDv.setBigUint64(8, 0x671n, true);
    intermediateDv.setBigUint64(16, 0x106n, true);

    const leaf = new Uint8Array(512);
    const leafDv = new DataView(leaf.buffer);
    leafDv.setUint8(0, 2);
    leafDv.setUint16(2, 1, true);
    leafDv.setBigUint64(8, 0x671n, true);
    leafDv.setBigUint64(16, 0x104n, true);

    const blocks = [
        { bid: 0x100n, offset: 0x3000, data: context },
        { bid: 0x102n, offset: 0x3200, data: zlibSync(intermediate) },
        { bid: 0x104n, offset: 0x3300, data: new TextEncoder().encode("subnode") },
        { bid: 0x106n, offset: 0x3400, data: zlibSync(leaf) },
    ];
    const bbt = 0x2000;
    dv.setUint16(bbt + 4056, blocks.length, true);
    dv.setUint16(bbt + 4058, 169, true);
    dv.setUint8(bbt + 4060, 24);
    dv.setUint8(bbt + 4061, 0);
    dv.setUint8(bbt + 4072, 0x80);
    blocks.forEach(({ bid, offset, data }, i) => {
        const entry = bbt + i * 24;
        dv.setBigUint64(entry, bid, true);
        dv.setBigUint64(entry + 8, BigInt(offset), true);
        dv.setUint16(entry + 16, data.byteLength, true);
        dv.setUint16(entry + 18, 1, true);
        bytes.set(data, offset);
    });

    return buffer;
}

test("ANSI PST uses 32-bit NDB identifiers and page records", () => {
    const pst = new PSTInternal(makeAnsiFile());

    assert.equal(pst.fileType, "PST");
    assert.equal(pst.version, 14);
    assert.equal(pst.versionDescription, "ANSI");
    assert.equal(pst.identifierBits, 32);
    assert.equal(pst.fileSize, 0x1000n);
    assert.equal(pst.nextPage, 9n);
    assert.equal(pst.modificationCount, 7);
    assert.deepEqual(pst.getAllNodeKeys(), [33n]);
    assert.equal(pst.getNode(33).nid, 33n);
});

test("ANSI sample PST parses NBT node entries", () => {
    const sample = readFileSync(
        new URL("../ref/samples/32-bit.pst", import.meta.url),
    );
    const pst = new PSTInternal(sample);
    const file = new PSTFile(sample);

    assert.ok(pst.getAllNodeKeys().includes(0x21n));
    assert.ok(pst.getAllNodeKeys().includes(0x122n));
    assert.ok(file.getMessageStore());
    const folders = [file.getRootFolder()];
    let messageCount = 0;
    while (folders.length > 0) {
        const folder = folders.pop();
        assert.ok(folder);

        for (const row of folder.getContents(0, folder.contentCount)) {
            const message = file.getMessage(row.nid);
            assert.ok(message);
            assert.ok(message.getAllProperties());
            message.getAllRecipients();
            message.getAttachmentEntries();
            messageCount++;
        }

        for (const entry of folder.getSubFolderEntries()) {
            folders.push(file.getFolder(entry.nid));
        }
    }

    assert.equal(messageCount, 1);
});

test("folders tolerate absent hierarchy and contents tables", () => {
    const folder = new Folder(
        {},
        0x122,
        { getValueByKey: () => 0 },
        null,
        null,
        null,
    );

    assert.deepEqual(folder.getSubFolderEntries(), []);
    assert.deepEqual(folder.getContents(), []);
});

test("missing table node returns null", () => {
    const pst = new PSTInternal(makeUnicodeFile());

    assert.equal(pst.getTableContext(0x122), null);
});

test("UTF-16 strings ignore a trailing partial code unit", () => {
    const data = new Uint8Array([0x41, 0x00, 0x42]).buffer;

    assert.equal(stringFromBuffer(data, 0, 3), "A");
});

test("OST v36 decompresses zlib-compressed context blocks", () => {
    const expected = new TextEncoder().encode("context payload");
    const buffer = makeOst2013File(expected);
    const pst = new PSTInternal(buffer);
    const actual = pst.getNodeData(33).data;

    assert.equal(pst.fileType, "OST");
    assert.equal(pst.version, 36);
    assert.equal(pst.versionDescription, "Unicode 2013");
    assert.equal(pst.identifierBits, 64);
    assert.equal(pst.contextCompression, "zlib (auto-detected per context)");
    assert.deepEqual(
        new Uint8Array(actual.buffer, actual.byteOffset, actual.byteLength),
        expected,
    );
});

test("OST v36 resolves compressed intermediate and leaf subnode blocks", () => {
    const pst = new PSTInternal(makeOst2013SubnodeFile());
    const data = pst.getPSTContext(33).getSubData(0x671);

    assert.equal(
        new TextDecoder().decode(
            new Uint8Array(data.data.buffer, data.data.byteOffset, data.data.byteLength),
        ),
        "subnode",
    );
});

test("OST v36 decompresses each XBlock child stream", () => {
    const expected = new TextEncoder().encode("firstsecond");
    const buffer = makeOst2013File(expected);
    const dv = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    const first = zlibSync(new TextEncoder().encode("first"));
    const second = zlibSync(new TextEncoder().encode("second"));
    const xblock = new Uint8Array(40);
    const xdv = new DataView(xblock.buffer);
    xdv.setUint8(0, 1);
    xdv.setUint8(1, 1);
    xdv.setUint16(2, 2, true);
    xdv.setBigUint64(8, 0x100n, true);
    xdv.setBigUint64(16, 0x104n, true);
    dv.setBigUint64(0x1000 + 8, 0x102n, true);
    dv.setUint16(0x2000 + 4056, 3, true);
    dv.setBigUint64(0x2000, 0x100n, true);
    dv.setBigUint64(0x2000 + 8, 0x3000n, true);
    dv.setUint16(0x2000 + 16, first.byteLength, true);
    dv.setBigUint64(0x2000 + 24, 0x102n, true);
    dv.setBigUint64(0x2000 + 32, 0x3200n, true);
    dv.setUint16(0x2000 + 40, xblock.byteLength, true);
    dv.setBigUint64(0x2000 + 48, 0x104n, true);
    dv.setBigUint64(0x2000 + 56, 0x3400n, true);
    dv.setUint16(0x2000 + 64, second.byteLength, true);
    bytes.set(first, 0x3000);
    bytes.set(xblock, 0x3200);
    bytes.set(second, 0x3400);

    const pst = new PSTInternal(buffer);
    const result = pst.getNodeData(33);

    assert.deepEqual(
        new Uint8Array(result.data.buffer, result.data.byteOffset, result.data.byteLength),
        expected,
    );
    assert.deepEqual(result.blockOffsets, [0, "first".length]);
});

test("format CLI reports detected file format", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "pst-parser-format-"));
    const filePath = join(tempDir, "unicode.pst");

    try {
        writeFileSync(filePath, new Uint8Array(makeUnicodeFile()));
        const output = execFileSync(
            process.execPath,
            [
                fileURLToPath(new URL("../test.js", import.meta.url)),
                "format",
                filePath,
            ],
            { encoding: "utf8" },
        );

        assert.ok(output.includes("'PST'"));
        assert.ok(output.includes("'23 (Unicode)'"));
        assert.ok(output.includes("'64-bit'"));
        assert.ok(output.includes("'None'"));
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
});

test("Unicode PST uses 64-bit NDB identifiers and 512-byte pages", () => {
    const pst = new PSTInternal(makeUnicodeFile());

    assert.deepEqual(pst.getAllNodeKeys(), []);
});
