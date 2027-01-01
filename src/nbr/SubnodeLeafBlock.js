import { InternalBlock } from "./InternalBlock.js";
import { SubnodeLeafEntry } from "./SubnodeLeafEntry.js";
import { UNICODE_FORMAT } from "./NDBFormat.js";

export class SubnodeLeafBlock extends InternalBlock {
    #dv;
    #format;

    /**
     * @param {DataView} dv
     * @param {number} dataSize
     * @param {object} [format]
     */
    constructor(dv, dataSize, format = UNICODE_FORMAT) {
        super(dv, dataSize, format);

        this.#dv = dv;
        this.#format = format;
    }

    /**
     * Get the n-th child entry
     * @param {number} n 0-based
     */
    getChildEntry(n) {
        const entrySize = this.#format.identifierSize * 3;
        const begin = this.#dv.byteOffset + 8 + n * entrySize;
        const dv = new DataView(this.#dv.buffer, begin, entrySize);
        return new SubnodeLeafEntry(dv, this.#format);
    }

    getAllEntries() {
        const out = [];

        for (let i = 0; i < this.cEnt; i++) {
            out.push(this.getChildEntry(i));
        }

        return out;
    }
}