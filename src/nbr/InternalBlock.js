
export class InternalBlock {
    #dv;
    #dataSize;
    #format;

    get blockSize() {
        return Math.ceil((this.#dataSize + this.#format.blockTrailerSize) / 64) * 64;
    }

    /** Type of this block */
    get bType() {
        return this.#dv.getUint8(0);
    }
    get cLevel() {
        return this.#dv.getUint8(1);
    }
    /** Number of entries in this block */
    get cEnt() {
        return this.#dv.getUint16(2, true);
    }
    /** Total size of all entries */
    get lcbTotal() {
        return this.#dv.getUint32(4, true);
    }

    // BLOCKTRAILER
    /** Size of each entry */
    get cb() {
        return this.#dv.getUint16(this.blockSize - this.#format.blockTrailerSize, true);
    }
    get wSig() {
        return this.#dv.getUint16(this.blockSize - this.#format.blockTrailerSize + 2, true);
    }
    get dwCRC() {
        return this.#dv.getUint32(this.blockSize - this.#format.blockTrailerSize + 4, true);
    }
    /** This block's BID */
    get bid() {
        const offset = this.blockSize - this.#format.identifierSize;
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(offset, true))
            : this.#dv.getBigUint64(offset, true);
    }

    /**
     * @param {DataView} dv
     * @param {number} dataSize
     * @param {object} [format]
     */
    constructor(dv, dataSize, format = { blockTrailerSize: 16, identifierSize: 8 }) {
        this.#dv = dv;
        this.#dataSize = dataSize;
        this.#format = format;
    }
}