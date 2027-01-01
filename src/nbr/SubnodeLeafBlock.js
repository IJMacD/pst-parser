import { InternalBlock } from "./InternalBlock.js";
import { SubnodeLeafEntry } from "./SubnodeLeafEntry.js";

export class SubnodeLeafBlock extends InternalBlock {
    #dv;

    /**
     * @param {DataView} dv
     * @param {number} dataSize
     */
    constructor(dv, dataSize) {
        super(dv, dataSize);

        this.#dv = dv;
    }

    /**
     * Get the n-th child entry
     * @param {number} n 0-based
     */
    getChildEntry(n) {
        const begin = this.#dv.byteOffset + 8 + n * 24;
        const dv = new DataView(this.#dv.buffer, begin, 24);
        return new SubnodeLeafEntry(dv);
    }

    getAllEntries() {
        const out = [];

        for (let i = 0; i < this.cEnt; i++) {
            out.push(this.getChildEntry(i));
        }

        return out;
    }
}