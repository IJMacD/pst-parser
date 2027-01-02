function mapLayout(pageSize, pageMapSize) {
    const scale = pageSize / 512;
    const aMapInterval = pageMapSize * 8 * 64;
    const pMapInterval = pageMapSize * 8 * pageSize;
    const fMapCoveragePerByte = aMapInterval * 8;
    const fpMapCoveragePerByte = pMapInterval * 8;

    return {
        dListInitial: 0x4200 * scale,
        aMapInitial: 0x4400 * scale,
        aMapInterval,
        pMapInitial: 0x4600 * scale,
        pMapInterval,
        fMapInitial: 256 + 128 * fMapCoveragePerByte,
        fMapInterval: pageMapSize * fMapCoveragePerByte,
        fpMapInitial: 384 + 128 * fpMapCoveragePerByte,
        fpMapInterval: pageMapSize * fpMapCoveragePerByte,
    };
}

export const ANSI_FORMAT = Object.freeze({
    name: "ANSI PST",
    rootOffset: 164,
    identifierSize: 4,
    pageSize: 512,
    pageTypeOffset: 500,
    pageSignatureOffset: 502,
    pageCrcOffset: 508,
    pageBidOffset: 504,
    pageMapSize: 496,
    ...mapLayout(512, 496),
    btPageEntryCountOffset: 496,
    btPageEntryCountSize: 1,
    btPageEntryCountMaxOffset: 497,
    btPageEntrySizeOffset: 498,
    btPageLevelOffset: 499,
    btPagePaddingOffset: 492,
    blockTrailerSize: 12,
});

export const UNICODE_FORMAT = Object.freeze({
    name: "Unicode PST/OST",
    rootOffset: 180,
    identifierSize: 8,
    pageSize: 512,
    pageTypeOffset: 496,
    pageSignatureOffset: 498,
    pageCrcOffset: 500,
    pageBidOffset: 504,
    pageMapSize: 496,
    ...mapLayout(512, 496),
    btPageEntryCountOffset: 488,
    btPageEntryCountSize: 1,
    btPageEntryCountMaxOffset: 489,
    btPageEntrySizeOffset: 490,
    btPageLevelOffset: 491,
    btPagePaddingOffset: 492,
    blockTrailerSize: 16,
});

export const UNICODE_2013_FORMAT = Object.freeze({
    ...UNICODE_FORMAT,
    name: "Unicode PST/OST 2013",
    pageSize: 4096,
    pageTypeOffset: 4072,
    pageSignatureOffset: 4074,
    pageCrcOffset: 4076,
    pageBidOffset: 4080,
    pageMapSize: 4072,
    ...mapLayout(4096, 4072),
    btPageEntryCountOffset: 4056,
    btPageEntryCountSize: 2,
    btPageEntryCountMaxOffset: 4058,
    btPageEntrySizeOffset: 4060,
    btPageLevelOffset: 4061,
    btPagePaddingOffset: 4062,
});

export function formatForVersion(version) {
    if (version === 14 || version === 15) return ANSI_FORMAT;
    if (version === 36) return UNICODE_2013_FORMAT;
    return UNICODE_FORMAT;
}
