import { PropertyContext } from "../ltp/PropertyContext.js";
import { TableContext } from "../ltp/TableContext.js";
import { NamedPropertyMap } from "../messaging/NamedPropertyMap.js";
import { BlockEntry } from "../nbr/BlockEntry.js";
import { BREF } from "../nbr/BREF.js";
import { DataBlock } from "../nbr/DataBlock.js";
import { InternalBlock } from "../nbr/InternalBlock.js";
import { NodeEntry } from "../nbr/NodeEntry.js";
import { getNIDType, NID_NAME_TO_ID_MAP } from "../nbr/NodeTypes.js";
import { DListPage } from "../nbr/DListPage.js";
import { AMapPage } from "../nbr/AMapPage.js";
import { BTPage } from "../nbr/BTPage.js";
import { PMapPage } from "../nbr/PMapPage.js";
import { FMapPage } from "../nbr/FMapPage.js";
import { FPMapPage } from "../nbr/FPMapPage.js";
import { CryptPermute } from "../nbr/permute.js";
import { SubnodeIntermediateBlock } from "../nbr/SubnodeIntermediateBlock.js";
import { SubnodeLeafBlock } from "../nbr/SubnodeLeafBlock.js";
import { XBlock } from "../nbr/XBlock.js";
import { XXBlock } from "../nbr/XXBlock.js";
import { h } from "../util/util.js";
import { copyBuffer } from "../util/copyBuffer.js";
import { Header } from "./Header.js";
import { formatForVersion } from "../nbr/NDBFormat.js";
import { unzlibSync } from "fflate";

/**
 * @typedef {{ data: DataView, blockOffsets: number[], heapBlockOffsets?: number[] }} BlockData
 */

/**
 * @typedef PSTContext
 * @property {(internalNid: number) => BlockData}           getSubData
 * @property {(internalNid: number) => PropertyContext?}    getSubPropertyContext
 * @property {(internalNid: number) => TableContext?}       getSubTableContext
 * @property {(tag: number) => string?}                     getNamedProperty
 */

/**
 * @param {ArrayBuffer | ArrayBufferView} buffer
 * @returns {{ buffer: ArrayBufferLike, byteOffset: number }}
 */
function normalizeBuffer(buffer) {
    if (ArrayBuffer.isView(buffer)) {
        return { buffer: buffer.buffer, byteOffset: buffer.byteOffset };
    }

    return { buffer, byteOffset: 0 };
}

export class PSTInternal {
    #buffer;
    #baseOffset;
    #header;
    #format;

    #rootNBTPage;
    #rootBBTPage;

    /** @type {NamedPropertyMap} */
    #namedPropertyMap;

    static #PST_MAGIC = "!BDN";

    static #PST_CLIENT_MAGIC = 0x4d53; // "MS"
    static #OST_CLIENT_MAGIC = 0x4f53; // "OS"

    static #VER_OST_2013 = 36;

    get cryptMethod() {
        return this.#header.bCryptMethod;
    }

    get fileType() {
        return this.#header.wMagicClient === PSTInternal.#OST_CLIENT_MAGIC
            ? "OST"
            : "PST";
    }

    get version() {
        return this.#header.wVer;
    }

    get versionDescription() {
        const descriptions = {
            14: "ANSI",
            15: "ANSI",
            23: "Unicode",
            36: "Unicode 2013",
        };
        return descriptions[this.#header.wVer] || "Unknown";
    }

    get clientVersion() {
        return this.#header.wVerClient;
    }

    get identifierBits() {
        return this.#format.identifierSize * 8;
    }

    get contextCompression() {
        return this.#header.wVer === PSTInternal.#VER_OST_2013
            ? "zlib (auto-detected per context)"
            : "Not auto-detected";
    }

    get nextBID() {
        return this.#header.bidNextB;
    }

    get nextPage() {
        return this.#header.bidNextP;
    }

    get modificationCount() {
        return this.#header.dwUnique;
    }

    get fileSize() {
        return this.#header.root.ibFileEof;
    }

    get freeSpace() {
        return this.#header.root.cbAMapFree;
    }

    get freePageSpace() {
        return this.#header.root.cbPMapFree;
    }

    get aMapValid() {
        return Boolean(this.#header.root.fAMapValid);
    }

    get aMapPageCount() {
        const fileSize = parseInt(this.#header.root.ibFileEof.toString());
        return Math.max(
            0,
            Math.ceil((fileSize - this.#format.aMapInitial) / this.#format.aMapInterval)
        );
    }

    get pMapPageCount() {
        const fileSize = parseInt(this.#header.root.ibFileEof.toString());
        return Math.ceil(
            (fileSize - this.#format.pMapInitial) / this.#format.pMapInterval,
        );
    }

    get fMapPageCount() {
        const fileSize = parseInt(this.#header.root.ibFileEof.toString());
        return Math.abs(
            Math.ceil((fileSize - this.#format.fMapInitial) / this.#format.fMapInterval),
        );
    }

    get fpMapPageCount() {
        const fileSize = parseInt(this.#header.root.ibFileEof.toString());
        return Math.abs(
            Math.ceil(
                (fileSize - this.#format.fpMapInitial) / this.#format.fpMapInterval,
            ),
        );
    }

    /**
     * @param {ArrayBuffer | ArrayBufferView} buffer
     */
    constructor(buffer) {
        const normalized = normalizeBuffer(buffer);
        this.#buffer = normalized.buffer;
        this.#baseOffset = normalized.byteOffset;
        this.#header = new Header(new DataView(this.#buffer, this.#baseOffset));
        this.#format = formatForVersion(this.#header.wVer);

        if (this.#header.dwMagic !== PSTInternal.#PST_MAGIC) {
            throw Error("Does not look like a PST file");
        }

        if (
            this.#header.wMagicClient !== PSTInternal.#OST_CLIENT_MAGIC &&
            this.#header.wMagicClient !== PSTInternal.#PST_CLIENT_MAGIC
        ) {
            throw Error("Does not look like a PST file. Not supported.");
        }

        const nbtIb = parseInt(this.#header.root.BREFNBT.ib.toString());
        const bbtIb = parseInt(this.#header.root.BREFBBT.ib.toString());

        this.#rootNBTPage = new BTPage(
            this.getPageDataView(nbtIb),
            nbtIb,
            this.#format
        );
        this.#rootBBTPage = new BTPage(
            this.getPageDataView(bbtIb),
            bbtIb,
            this.#format
        );
    }

    /**
     * @param {number | bigint} ib
     * @param {number} size
     */
    getDataView(ib, size) {
        const offset = typeof ib === "bigint" ? parseInt(ib.toString()) : ib;
        return new DataView(this.#buffer, this.#baseOffset + offset, size);
    }

    /**
     * @param {number|bigint} ib
     */
    getPageDataView(ib) {
        return this.getDataView(ib, this.#format.pageSize);
    }

    /**
     * @param {number} n
     */
    getAMapPage(n) {
        const ib = this.#format.aMapInitial + this.#format.aMapInterval * n;

        return new AMapPage(this.getPageDataView(ib), this.#format);
    }

    getAMap() {
        const buffer = new ArrayBuffer(this.aMapPageCount * this.#format.pageMapSize);

        for (let i = 0; i < this.aMapPageCount; i++) {
            const aMapPage = this.getAMapPage(i);

            const dv = aMapPage.getMap();

            copyBuffer(new DataView(buffer, i * this.#format.pageMapSize, this.#format.pageMapSize), dv);
        }

        return new DataView(buffer);
    }

    /**
     * @param {number} n
     */
    getPMapPage(n) {
        const ib = this.#format.pMapInitial + this.#format.pMapInterval * n;

        return new PMapPage(this.getPageDataView(ib), this.#format);
    }

    /**
     * @returns {DataView}
     */
    getPMap() {
        const pMapCount = this.pMapPageCount;

        const buffer = new ArrayBuffer(pMapCount * this.#format.pageMapSize);

        for (let i = 0; i < pMapCount; i++) {
            const pMapPage = this.getPMapPage(i);

            const dv = pMapPage.getMap();

            copyBuffer(new DataView(buffer, i * this.#format.pageMapSize, this.#format.pageMapSize), dv);
        }

        return new DataView(buffer);
    }

    getDListPage() {
        return new DListPage(this.getPageDataView(this.#format.dListInitial), this.#format);
    }

    /**
     * @param {number} n
     */
    getFMapPage(n) {
        const ib = this.#format.fMapInitial + this.#format.fMapInterval * n;

        return new FMapPage(this.getPageDataView(ib), this.#format);
    }

    /**
     * @returns {DataView}
     */
    getFMap() {
        const fileSize = parseInt(this.#header.root.ibFileEof.toString());

        if (fileSize < this.#format.fMapInitial) return this.#header.rgbFM;

        const fMapCount = this.fMapPageCount;

        const buffer = new ArrayBuffer(128 + fMapCount * this.#format.pageMapSize);

        copyBuffer(new DataView(buffer, 0, 128), this.#header.rgbFM);

        for (let i = 0; i < fMapCount; i++) {
            const fMapPage = this.getFMapPage(i);

            const dv = fMapPage.getMap();

            copyBuffer(new DataView(buffer, 128 + i * this.#format.pageMapSize, this.#format.pageMapSize), dv);
        }

        return new DataView(buffer);
    }

    /**
     * @param {number} n
     */
    getFPMapPage(n) {
        const ib = this.#format.fpMapInitial + this.#format.fpMapInterval * n;

        return new FPMapPage(this.getPageDataView(ib), this.#format);
    }

    /**
     * @returns {DataView}
     */
    getFPMap() {
        const fileSize = parseInt(this.#header.root.ibFileEof.toString());

        if (fileSize < this.#format.fpMapInitial) return this.#header.rgbFP;

        const fpMapCount = this.fpMapPageCount;

        const buffer = new ArrayBuffer(128 + fpMapCount * this.#format.pageMapSize);

        copyBuffer(new DataView(buffer, 0, 128), this.#header.rgbFP);

        for (let i = 0; i < fpMapCount; i++) {
            const fMapPage = this.getFPMapPage(i);

            const dv = fMapPage.getMap();

            copyBuffer(new DataView(buffer, 128 + i * this.#format.pageMapSize, this.#format.pageMapSize), dv);
        }

        return new DataView(buffer);
    }

    /**
     * @param {number|bigint} nid
     */
    getNode(nid) {
        const entry = this.#rootNBTPage.findEntry(nid);
        if (!(entry instanceof NodeEntry)) {
            throw Error("Expected NBT Entry");
        }
        return entry;
    }

    getAllNodeKeys() {
        return this.#rootNBTPage.getAllKeys();
    }

    /**
     * @param {number} nidType
     */
    getAllNodeKeysOfType(nidType) {
        const nodeKeys = this.#rootNBTPage.getAllKeys();
        return nodeKeys.filter((nid) => getNIDType(nid) === nidType);
    }

    /**
     *
     */
    getAllNodes() {
        return this.getAllNodeKeys().map((nid) => this.getNode(nid));
    }

    /**
     * @param {number} nidType
     */
    getAllNodesOfType(nidType) {
        return this.getAllNodeKeysOfType(nidType).map((nid) =>
            this.getNode(nid),
        );
    }

    /**
     * @param {bigint} bid
     */
    getBlock(bid) {
        const entry = this.#rootBBTPage.findEntry(bid);

        if (entry instanceof BlockEntry) {
            const offset = parseInt(entry.BREF.ib.toString());
            let dv = new DataView(
                this.#buffer,
                this.#baseOffset + offset,
                entry.cb,
            );
            let dataSize = entry.cb;

            if (
                BREF.isInternalBID(bid) &&
                this.#header.wVer === PSTInternal.#VER_OST_2013 &&
                entry.cb >= 2
            ) {
                const bytes = new Uint8Array(
                    dv.buffer,
                    dv.byteOffset,
                    dv.byteLength,
                );
                const cmf = bytes[0];
                const flg = bytes[1];
                if (
                    (cmf & 0x0f) === 8 &&
                    (cmf >> 4) <= 7 &&
                    ((cmf << 8) | flg) % 31 === 0
                ) {
                    const decompressed = unzlibSync(bytes);
                    dv = new DataView(
                        decompressed.buffer,
                        decompressed.byteOffset,
                        decompressed.byteLength,
                    );
                    dataSize = Math.max(
                        0,
                        decompressed.byteLength - this.#format.blockTrailerSize,
                    );
                }
            }

            if (BREF.isInternalBID(bid)) {
                const b = new InternalBlock(dv, dataSize, this.#format);
                if (b.bType === 0x01 && b.cLevel === 1) {
                    return new XBlock(dv, dataSize, this.#format);
                } else if (b.bType === 0x01 && b.cLevel === 2) {
                    return new XXBlock(dv, dataSize, this.#format);
                } else if (b.bType === 0x02 && b.cLevel === 0) {
                    return new SubnodeLeafBlock(dv, dataSize, this.#format);
                } else if (b.bType === 0x02 && b.cLevel > 0) {
                    return new SubnodeIntermediateBlock(dv, dataSize, this.#format);
                }
            } else {
                return new DataBlock(dv, dataSize, this.#format);
            }
        }

        return null;
    }

    /**
     * Gets data for a block. If the block referenced by `bid` is a DataBlock
     * then the data will be a single block of data.
     * If the data is obfuscated then it is de-obfuscated before it is returned.
     * If the block is an XBlock then the data is copied contiguously and
     * the return value contains an index to the start of each block.
     * @param {bigint} bid
     * @param {DataView} [target] DataView of buffer to write data to. Optional.
     * If no target is specified, create a new ArrayBuffer on the fly.
     * @returns {{data: DataView, blockOffsets: number[] }}
     */
    #getBlockData(bid, target) {
        const block = this.getBlock(bid);

        if (!block) {
            throw Error("Cannot find bid: 0x" + h(bid));
        }

        if (block instanceof DataBlock) {
            if (this.#header.bCryptMethod === 1) {
                const data = block.data;

                if (target instanceof DataView) {
                    // If we were given a dataView then we don't need to create
                    // a new DataView. We can permute directly into the
                    // dataView our caller wants.

                    CryptPermute(data, data.byteLength, false, target);

                    return { data: target, blockOffsets: [0] };
                }

                // Caller just wants a fresh ArrayBuffer
                const out = new DataView(new ArrayBuffer(data.byteLength));
                CryptPermute(data, data.byteLength, false, out);
                return { data: out, blockOffsets: [0] };
            }

            // No permutation required

            if (target instanceof DataView) {
                // If we were given a dataView we need to copy from the block
                // into the dataView our caller wants.
                const { buffer, byteOffset, byteLength } = block.data;
                const source = new Uint8Array(buffer, byteOffset, byteLength);
                const dest = new Uint8Array(
                    target.buffer,
                    target.byteOffset,
                    target.byteLength,
                );
                dest.set(source);

                return { data: target, blockOffsets: [0] };
            }

            return { data: block.data, blockOffsets: [0] };
        }

        if (block instanceof XBlock) {
            const childBIDs = [];
            let totalSize = 0;

            for (let i = 0; i < block.cEnt; i++) {
                const dataBid = block.getChildBID(i);
                const dataBlock = this.getBlock(dataBid);
                if (!(dataBlock instanceof DataBlock)) {
                    throw Error("Unexpected Block type as child of XBlock");
                }
                childBIDs.push(dataBid);
                totalSize += dataBlock.dataSize;
            }

            const out = new ArrayBuffer(totalSize);
            let offset = 0;
            const blockOffsets = [];

            for (const dataBid of childBIDs) {
                const dataBlock = this.getBlock(dataBid);
                if (!(dataBlock instanceof DataBlock)) {
                    throw Error("Unexpected Block type as child of XBlock");
                }
                const dataSize = dataBlock.dataSize;
                this.#getBlockData(
                    dataBid,
                    new DataView(out, offset, dataSize),
                );
                blockOffsets.push(offset);
                offset += dataSize;
            }

            return { data: new DataView(out), blockOffsets };
        }

        if (block instanceof XXBlock) {
            throw Error("Unimplemented: XXBlock");
        }

        if (block instanceof SubnodeIntermediateBlock) {
            throw Error("Unimplemented: SubnodeIntermediateBlock");
        }

        if (block instanceof SubnodeLeafBlock) {
            throw Error(
                "You must use pstContext.getSubData() to get SubNode data",
            );
        }

        throw Error(
            "Unimplemented: Get data for block type 0x" + h(block["bType"]),
        );
    }

    /**
     * OST 2013 may store NDB context data as a zlib stream.
     * @param {BlockData} data
     * @returns {BlockData}
     */
    #decompressContextData(data) {
        let source = data;

        if (
            this.#format.identifierSize === 4 &&
            this.#header.bCryptMethod === 0 &&
            !this.#isHeapContext(source.data)
        ) {
            const decoded = new DataView(new ArrayBuffer(source.data.byteLength));
            CryptPermute(source.data, source.data.byteLength, false, decoded);
            if (this.#isHeapContext(decoded)) {
                source = { ...source, data: decoded };
            }
        }

        if (this.#header.wVer !== PSTInternal.#VER_OST_2013) {
            return source;
        }

        const { buffer, byteOffset, byteLength } = source.data;
        const sourceOffsets = source.blockOffsets;
        const decodedBlocks = [];
        const blockOffsets = [];
        const heapBlockOffsets = [];
        let totalSize = 0;

        for (let i = 0; i < sourceOffsets.length; i++) {
            const start = sourceOffsets[i];
            const end = sourceOffsets[i + 1] ?? byteLength;
            const bytes = new Uint8Array(buffer, byteOffset + start, end - start);
            const cmf = bytes[0];
            const flg = bytes[1];
            const isZlib =
                bytes.byteLength >= 2 &&
                (cmf & 0x0f) === 8 &&
                (cmf >> 4) <= 7 &&
                ((cmf << 8) | flg) % 31 === 0;
            const decoded = isZlib ? unzlibSync(bytes) : bytes;

            blockOffsets.push(totalSize);
            for (let offset = 0; offset < decoded.byteLength; offset += 0x2000) {
                heapBlockOffsets.push(totalSize + offset);
            }
            decodedBlocks.push(decoded);
            totalSize += decoded.byteLength;
        }

        const bufferOut = new ArrayBuffer(totalSize);
        const bytesOut = new Uint8Array(bufferOut);
        let offset = 0;
        for (const block of decodedBlocks) {
            bytesOut.set(block, offset);
            offset += block.byteLength;
        }

        return {
            data: new DataView(bufferOut),
            blockOffsets,
            heapBlockOffsets,
        };
    }

    /**
     * @param {DataView} data
     */
    #isHeapContext(data) {
        return (
            data.byteLength >= 12 &&
            data.getUint16(0, true) >= 12 &&
            data.getUint16(0, true) <= data.byteLength &&
            data.getUint8(2) === 0xec &&
            [0x7c, 0xb5, 0xbc].includes(data.getUint8(3))
        );
    }

    /**
     * @param {number | bigint} nid
     */
    getNodeData(nid) {
        const entry = this.#rootNBTPage.findEntry(nid);

        if (!entry) {
            throw Error(`Node with NID: 0x${h(nid)} not found`);
        }

        if (!(entry instanceof NodeEntry)) {
            throw Error("Expected NBT Entry");
        }

        return this.#decompressContextData(this.#getBlockData(entry.bidData));
    }

    /**
     * Get a PST Context object bound to a specific NID so that Subnode data can
     * be retrieved.
     * @param {number | bigint} nid
     * @returns {PSTContext}
     */
    getPSTContext(nid) {
        const entry = this.#rootNBTPage.findEntry(nid);

        const subNodeAccessor = this.#getSubNodeAccessor(
            entry instanceof NodeEntry ? entry.bidSub : 0n,
        );

        return {
            ...subNodeAccessor,
            getNamedProperty: this.getNamedProperty.bind(this),
        };
    }

    /**
     * @param {SubnodeLeafBlock | SubnodeIntermediateBlock} block
     * @param {number} internalNid
     */
    #findSubnodeEntry(block, internalNid) {
        if (block instanceof SubnodeLeafBlock) {
            for (let i = 0; i < block.cEnt; i++) {
                const entry = block.getChildEntry(i);
                if (Number(entry.nid & 0xffffffffn) === internalNid) {
                    return entry;
                }
            }
            return null;
        }

        let child = null;
        for (let i = 0; i < block.cEnt; i++) {
            const entry = block.getChildEntry(i);
            if ((entry.btkey & 0xffffffffn) > BigInt(internalNid)) break;
            child = entry;
        }

        if (!child) return null;

        const childBlock = this.getBlock(child.BREF.bid);
        if (!childBlock) {
            throw Error("Unable to find block with bid " + child.BREF.bid);
        }
        if (
            !(childBlock instanceof SubnodeLeafBlock) &&
            !(childBlock instanceof SubnodeIntermediateBlock)
        ) {
            throw Error("Expected SubnodeBlock");
        }

        return this.#findSubnodeEntry(childBlock, internalNid);
    }

    /**
     * @param {bigint} bidSub
     */
    #getSubNodeAccessor(bidSub) {
        const getSubEntry = (/** @type {number} */ internalNid) => {
            if (bidSub === 0n) {
                return null;
            }

            const block = this.getBlock(bidSub);

            if (!block) {
                throw Error("Unable to find block with bid " + bidSub);
            }

            if (
                block instanceof SubnodeLeafBlock ||
                block instanceof SubnodeIntermediateBlock
            ) {
                return this.#findSubnodeEntry(block, internalNid);
            }

            throw Error("Expected SubnodeBlock");
        };

        const getSubData = (/** @type {number} internalNid */ internalNid) => {
            const subEntry = getSubEntry(internalNid);

            if (subEntry) {
                return this.#decompressContextData(this.#getBlockData(subEntry.bidData));
            }

            return {
                data: new DataView(new ArrayBuffer(0)),
                blockOffsets: [0],
            };
        };

        const getSubPropertyContext = (/** @type {number} */ internalNid) => {
            const subEntry = getSubEntry(internalNid);

            if (!subEntry) {
                return null;
            }

            const subData = getSubData(internalNid);

            const pstContext = {
                getNamedProperty: this.getNamedProperty.bind(this),
                ...this.#getSubNodeAccessor(subEntry?.bidSub || 0n),
            };

            return new PropertyContext(subData, pstContext);
        };

        const getSubTableContext = (/** @type {number} */ internalNid) => {
            const subEntry = getSubEntry(internalNid);

            if (!subEntry) {
                return null;
            }

            const subData = getSubData(internalNid);

            const pstContext = {
                getNamedProperty: this.getNamedProperty.bind(this),
                ...this.#getSubNodeAccessor(subEntry?.bidSub || 0n),
            };

            return new TableContext(subData, pstContext);
        };

        return {
            getSubData,
            getSubPropertyContext,
            getSubTableContext,
        };
    }

    /**
     * @param {number} tag
     * */
    getNamedProperty(tag) {
        if (!this.#namedPropertyMap) {
            const nid = NID_NAME_TO_ID_MAP;
            const data = this.getNodeData(nid);
            const pstContext = this.getPSTContext(nid);

            this.#namedPropertyMap = new NamedPropertyMap(data, pstContext);
        }

        return this.#namedPropertyMap.getTagName(tag);
    }

    /**
     * @param {number} nid
     */
    getPropertyContext(nid) {
        const data = this.getNodeData(nid);
        const pstContext = this.getPSTContext(nid);

        if (data) {
            return new PropertyContext(data, pstContext);
        }

        return null;
    }

    /**
     * @param {number | bigint} nid
     */
    getTableContext(nid) {
        if (!this.#rootNBTPage.findEntry(nid)) {
            return null;
        }

        const data = this.getNodeData(nid);
        const pstContext = this.getPSTContext(nid);

        return new TableContext(data, pstContext);
    }
}
