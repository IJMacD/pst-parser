export class BREF {
    #dv;
    #format;

    get bid() {
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(0, true))
            : this.#dv.getBigUint64(0, true);
    }
    /** Byte offset in the PST file */
    get ib() {
        const offset = this.#format.identifierSize;
        return this.#format.identifierSize === 4
            ? BigInt(this.#dv.getUint32(offset, true))
            : this.#dv.getBigUint64(offset, true);
    }

    /**
     * @param {DataView} dv
     * @param {object} [format]
     */
    constructor(dv, format = { identifierSize: 8 }) {
        this.#dv = dv;
        this.#format = format;
    }

    /**
     * @param {number | bigint} bid
     */
    static isInternalBID(bid) {
        return Boolean(typeof bid === "bigint" ? bid & 0x02n : bid & 0x02);
    }
}
