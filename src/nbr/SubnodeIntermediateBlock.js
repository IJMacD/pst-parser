import { InternalBlock } from "./InternalBlock.js";
import { BTEntry } from "./BTEntry.js";

export class SubnodeIntermediateBlock extends InternalBlock {
    #dv;
    #format;

    /**
     * @param {DataView} dv
     * @param {number} dataSize
     * @param {object} [format]
     */
    constructor(dv, dataSize, format) {
        super(dv, dataSize, format);
        this.#dv = dv;
        this.#format = format || { identifierSize: 8 };
    }

    /**
     * @param {number} n
     */
    getChildEntry(n) {
        const entrySize = this.#format.identifierSize * 3;
        const begin = this.#dv.byteOffset + 8 + n * entrySize;
        return new BTEntry(
            new DataView(this.#dv.buffer, begin, entrySize),
            this.#format,
        );
    }
}

