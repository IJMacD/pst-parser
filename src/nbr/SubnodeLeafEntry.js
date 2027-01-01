
export class SubnodeLeafEntry {
    #dv;
    #format;

    /** NID for this node */
    get nid() {
        return this.#getIdentifier(0);
    }
    /** BID for data segment */
    get bidData() {
        return this.#getIdentifier(this.#format.identifierSize);
    }
    /** BID for subnode segment */
    get bidSub() {
        return this.#getIdentifier(this.#format.identifierSize * 2);
    }

    #getIdentifier(offset) {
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
}