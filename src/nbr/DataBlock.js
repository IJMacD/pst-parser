export class DataBlock {
    #dv;
    #dataSize;
    #format;

    get dataSize () { return this.#dataSize; }

    get blockSize () {
        return Math.ceil((this.#dataSize + this.#format.blockTrailerSize) / 64) * 64;
    }

    get data () {
        return new DataView(this.#dv.buffer, this.#dv.byteOffset, this.#dataSize);
    }

    // BLOCKTRAILER
    get cb () { return this.#dv.getUint16(this.blockSize - this.#format.blockTrailerSize, true); }
    get wSig () { return this.#dv.getUint16(this.blockSize - this.#format.blockTrailerSize + 2, true); }
    get dwCRC () { return this.#dv.getUint32(this.blockSize - this.#format.blockTrailerSize + 4, true); }
    get bid () {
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
    constructor (dv, dataSize, format = { blockTrailerSize: 16, identifierSize: 8 }) {
        this.#dv = dv;
        this.#dataSize = dataSize;
        this.#format = format;
    }
}