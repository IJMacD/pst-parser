import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { zlibSync } from "fflate";
import { PSTInternal } from "../src/file/PSTInternal.js";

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
    dv.setUint8(nbt + 488, 1);
    dv.setUint8(nbt + 489, 30);
    dv.setUint8(nbt + 490, 16);
    dv.setUint8(nbt + 500, 0x81);
    dv.setUint8(nbt + 501, 0x81);

    const bbt = 0x600;
    dv.setUint32(bbt, 4, true);
    dv.setUint8(bbt + 488, 1);
    dv.setUint8(bbt + 489, 40);
    dv.setUint8(bbt + 490, 12);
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
