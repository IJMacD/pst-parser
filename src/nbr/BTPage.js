import { BTEntry } from "./BTEntry.js";
import { BlockEntry } from "./BlockEntry.js";
import { NodeEntry } from "./NodeEntry.js";
import { Page } from "./Page.js";
import { UNICODE_FORMAT } from "./NDBFormat.js";


export class BTPage extends Page {
    #dv;
    #format;

    /**
     * @param {DataView} dv Must be a DataView pointing to a buffer containing
     * the entire file for `#getPage()`, `findEntry()`, and `getAllKeys()`
     * methods to work.
     * @param {number} [fileOffset]
     * @param {object} [format]
     */
    constructor(dv, fileOffset, format = UNICODE_FORMAT) {
        super(dv, fileOffset, format);

        this.#dv = dv;
        this.#format = format;

        if (this.ptype !== 0x80 && this.ptype !== 0x81) {
            throw Error("Page is not a BTreePage");
        }
    }

    /** Number of entries in this page. Each entry is either a BlockEntry, NodeEntry, or BTEntry. */
    get cEnt() {
        const offset = this.#format.btPageEntryCountOffset;
        return this.#format.btPageEntryCountSize === 2
            ? this.#dv.getUint16(offset, true)
            : this.#dv.getUint8(offset);
    }
    /** Maximum number of entries that can fit in this page. This is a fixed value for all pages of this type. */
    get cEntMax() {
        return this.#format.btPageEntryCountSize === 2
            ? this.#dv.getUint16(this.#format.btPageEntryCountMaxOffset, true)
            : this.#dv.getUint8(this.#format.btPageEntryCountMaxOffset);
    }
    /** Size of each entry in this page. All entries are the same size. */
    get cbEnt() {
        return this.#dv.getUint8(this.#format.btPageEntrySizeOffset);
    }
    /** Level in the BTree. 0 is the leaf */
    get cLevel() {
        return this.#dv.getUint8(this.#format.btPageLevelOffset);
    }
    get dwPadding() {
        return this.#dv.getUint32(this.#format.btPagePaddingOffset, true);
    }

    /**
     * @param {number|bigint} ib Absolute byte offset relative to start of file
     */
    #getPage(ib) {
        const byteOffset =
            typeof ib === "number" ? ib : parseInt(ib.toString());
        return new BTPage(
            this.getDataView(byteOffset - this.fileOffset, this.#format.pageSize),
            byteOffset,
            this.#format
        );
    }

    /**
     * @param {number} n Get the n-th entry (0-based)
     * @returns {BlockEntry|NodeEntry|BTEntry}
     */
    #getChildEntry(n) {
        const begin = n * this.cbEnt;

        if (this.cLevel === 0) {
            // We're at the leaf level. The entries here are either BlockEntries or NodeEntries.
            if (this.ptype === 0x80) {
                return new BlockEntry(this.getDataView(begin, this.cbEnt), this.#format);
            }
            if (this.ptype === 0x81) {
                return new NodeEntry(this.getDataView(begin, this.cbEnt), this.#format);
            }
            throw Error("Invalid BT Page");
        }

        // We're above the leaf level. The entries here are BTEntries.
        return new BTEntry(this.getDataView(begin, this.cbEnt), this.#format);
    }

    get keys() {
        const out = [];
        for (let i = 0; i < this.cEnt; i++) {
            const entry = this.#getChildEntry(i);

            if (entry instanceof BlockEntry) {
                out.push(entry.BREF.bid);
            } else if (entry instanceof NodeEntry) {
                out.push(entry.nid);
            } else {
                out.push(entry.btkey);
            }
        }
        return out;
    }

    /**
     * @param {number | bigint} key
     * @return {(BlockEntry|NodeEntry)?}
     */
    findEntry(key) {
        const keys = this.keys;

        // If we're level 0 then either *we* have the key or it doesn't exist.
        if (this.cLevel === 0) {
            const k = typeof key === "bigint" ? key : BigInt(key);
            const index = keys.indexOf(k);

            if (index >= 0) {
                return /** @type {BlockEntry|NodeEntry} */ (
                    this.#getChildEntry(index)
                );
            }

            // Not in leaf
            return null;
        }

        // If we're above level 0 then find which of our child pages should
        // be the next step.
        for (let i = 0; i < this.cEnt; i++) {
            if (keys[i] > key) {
                // Before the first entry
                if (i === 0) return null;

                const entry = this.#getChildEntry(i - 1);
                if (!(entry instanceof BTEntry)) {
                    throw Error("Expected BT Entry");
                }

                const page = this.#getPage(entry.BREF.ib);
                if (!(page instanceof BTPage)) {
                    throw Error("Expected BT Page");
                }

                return page.findEntry(key);
            }
        }

        // It must be in the last page (or doesn't exist).
        const entry = this.#getChildEntry(this.cEnt - 1);
        if (!(entry instanceof BTEntry)) {
            throw Error("Expected BT Entry");
        }

        const page = this.#getPage(entry.BREF.ib);
        if (!(page instanceof BTPage)) {
            throw Error("Expected BT Page");
        }

        return page.findEntry(key);
    }

    /**
     *
     * @returns {bigint[]}
     */
    getAllKeys() {
        if (this.cLevel === 0) {
            return this.keys;
        }

        const out = [];

        for (let i = 0; i < this.cEnt; i++) {
            const entry = this.#getChildEntry(i);

            if (!(entry instanceof BTEntry)) {
                throw Error(`Expected BTEntry, got ${entry.constructor.name}`);
            }

            const page = this.#getPage(entry.BREF.ib);
            if (!(page instanceof BTPage)) {
                throw Error("Expected BT Page");
            }

            out.push(...page.getAllKeys());
        }

        return out;
    }
}
