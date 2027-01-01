import { InternalBlock } from "./InternalBlock.js";
import { UNICODE_FORMAT } from "./NDBFormat.js";

export class XXBlock extends InternalBlock {
    #dv;
    #format;

    /**
     * @param {DataView} dv
     * @param {number} dataSize
     * @param {object} [format]
     */
    constructor (dv, dataSize, format = UNICODE_FORMAT) {
        super(dv, dataSize, format);

        this.#dv = dv;
        this.#format = format;
    }

    /**
     * Gets the BID for the n-th child of this XXBlock. Children of XXBlocks
     * should be XBlocks.
     * @param {number} n Get the n-th child block ID (0-based)
     * @returns {bigint}
     */
    getChildBID(n) {
        const offset = 8 + this.#format.identifierSize * n;
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(offset, true))
            : this.#dv.getBigUint64(offset, true);
    }
}