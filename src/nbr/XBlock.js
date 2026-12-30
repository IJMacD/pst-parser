import { InternalBlock } from "./InternalBlock.js";

export class XBlock extends InternalBlock {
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
     * Gets the BID for the n-th child of this XBlock. Children of XBlocks
     * should be DataBlocks.
     * @param {number} n Get the n-th child block ID (0-based)
     * @returns {bigint}
     */
    getChildBID(n) {
        return this.#dv.getBigUint64(8 + 8 * n, true);
    }
}