/**
 * Minimal, standards-compliant ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level M, Versions 1-10).
 * 100% local, zero external dependencies, strict-CSP safe SVG DOM output.
 */
(function () {
    'use strict';

    // GF(256) tables with primitive polynomial 0x11D
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    {
        let x = 1;
        for (let i = 0; i < 255; i++) {
            EXP[i] = x;
            LOG[x] = i;
            x <<= 1;
            if (x & 0x100) x ^= 0x11d;
        }
        for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    }

    const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

    const rsGeneratorPoly = (degree) => {
        let poly = [1];
        for (let i = 0; i < degree; i++) {
            const next = new Array(poly.length + 1).fill(0);
            const root = EXP[i];
            for (let j = 0; j < poly.length; j++) {
                next[j] ^= poly[j];
                next[j + 1] ^= gfMul(poly[j], root);
            }
            poly = next;
        }
        return poly;
    };

    const rsRemainder = (data, ecLen) => {
        const gen = rsGeneratorPoly(ecLen);
        const rem = new Uint8Array(ecLen);
        for (let i = 0; i < data.length; i++) {
            const factor = data[i] ^ rem[0];
            for (let j = 0; j < ecLen - 1; j++) {
                rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
            }
            rem[ecLen - 1] = gfMul(gen[ecLen], factor);
        }
        return rem;
    };

    // Version specs for ECC Level M: [totalDataBytes, ecBytesPerBlock, numBlocks, alignCoords]
    // Supports versions 1 through 10 (up to 213 UTF-8 bytes in Byte mode)
    const VERSION_M = [
        null,
        { dataBytes: 16, ecPerBlock: 10, blocks: 1, align: [] },
        { dataBytes: 28, ecPerBlock: 16, blocks: 1, align: [6, 18] },
        { dataBytes: 44, ecPerBlock: 26, blocks: 1, align: [6, 22] },
        { dataBytes: 64, ecPerBlock: 18, blocks: 2, align: [6, 26] },
        { dataBytes: 86, ecPerBlock: 24, blocks: 2, align: [6, 30] },
        { dataBytes: 108, ecPerBlock: 16, blocks: 4, align: [6, 34] },
        { dataBytes: 124, ecPerBlock: 18, blocks: 4, align: [6, 22, 38] },
        { dataBytes: 154, ecPerBlock: 22, blocks: 4, align: [6, 24, 42] },
        { dataBytes: 182, ecPerBlock: 22, blocks: 5, align: [6, 26, 46] },
        { dataBytes: 216, ecPerBlock: 26, blocks: 5, align: [6, 28, 50] },
    ];

    const MAX_QR_BYTES = 213;

    const selectVersion = (byteLen) => {
        for (let v = 1; v < VERSION_M.length; v++) {
            const countBits = v <= 9 ? 8 : 16;
            const totalBitsNeeded = 4 + countBits + byteLen * 8;
            if (totalBitsNeeded <= VERSION_M[v].dataBytes * 8) {
                return v;
            }
        }
        return -1;
    };

    const encodeDataCodewords = (bytes, version) => {
        const spec = VERSION_M[version];
        const bits = [];
        const pushBits = (val, len) => {
            for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
        };

        // Byte mode indicator (0100) + length
        pushBits(0b0100, 4);
        pushBits(bytes.length, version <= 9 ? 8 : 16);
        for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

        const capBits = spec.dataBytes * 8;
        const termLen = Math.min(4, capBits - bits.length);
        pushBits(0, termLen);
        while (bits.length % 8 !== 0) bits.push(0);

        const codewords = new Uint8Array(spec.dataBytes);
        let idx = 0;
        for (let i = 0; i < bits.length; i += 8) {
            let b = 0;
            for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
            codewords[idx++] = b;
        }
        const pad = [0xec, 0x11];
        let p = 0;
        while (idx < spec.dataBytes) {
            codewords[idx++] = pad[p];
            p ^= 1;
        }
        return codewords;
    };

    const interleaveBlocks = (dataCodewords, version) => {
        const spec = VERSION_M[version];
        const numBlocks = spec.blocks;
        const shortDataLen = Math.floor(spec.dataBytes / numBlocks);
        const numLongBlocks = spec.dataBytes % numBlocks;
        const numShortBlocks = numBlocks - numLongBlocks;

        const dataBlocks = [];
        const ecBlocks = [];
        let offset = 0;
        for (let b = 0; b < numBlocks; b++) {
            const len = shortDataLen + (b >= numShortBlocks ? 1 : 0);
            const slice = dataCodewords.slice(offset, offset + len);
            offset += len;
            dataBlocks.push(slice);
            ecBlocks.push(rsRemainder(slice, spec.ecPerBlock));
        }

        const result = [];
        const maxDataLen = shortDataLen + (numLongBlocks > 0 ? 1 : 0);
        for (let i = 0; i < maxDataLen; i++) {
            for (let b = 0; b < numBlocks; b++) {
                if (i < dataBlocks[b].length) result.push(dataBlocks[b][i]);
            }
        }
        for (let i = 0; i < spec.ecPerBlock; i++) {
            for (let b = 0; b < numBlocks; b++) {
                result.push(ecBlocks[b][i]);
            }
        }
        return result;
    };

    const bchFormatBits = (maskPattern) => {
        // ECC Level M = 00
        const data = (0b00 << 3) | maskPattern;
        let rem = data << 10;
        for (let i = 4; i >= 0; i--) {
            if (rem & (1 << (i + 10))) rem ^= 0x537 << i;
        }
        return ((data << 10) | rem) ^ 0x5412;
    };

    const bchVersionBits = (version) => {
        let rem = version << 12;
        for (let i = 5; i >= 0; i--) {
            if (rem & (1 << (i + 12))) rem ^= 0x1f25 << i;
        }
        return (version << 12) | rem;
    };

    const buildMatrix = (version, allCodewords) => {
        const size = version * 4 + 17;
        const grid = Array.from({ length: size }, () => new Uint8Array(size));
        const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

        const setFunc = (r, c, dark) => {
            if (r < 0 || c < 0 || r >= size || c >= size) return;
            grid[r][c] = dark ? 1 : 0;
            isFunc[r][c] = 1;
        };

        // Finder patterns + separators
        const drawFinder = (r0, c0) => {
            for (let dr = -1; dr <= 7; dr++) {
                for (let dc = -1; dc <= 7; dc++) {
                    const r = r0 + dr;
                    const c = c0 + dc;
                    if (r < 0 || c < 0 || r >= size || c >= size) continue;
                    const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                    const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                    const center = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                    setFunc(r, c, inOuter && (border || center));
                }
            }
        };
        drawFinder(0, 0);
        drawFinder(0, size - 7);
        drawFinder(size - 7, 0);

        // Timing patterns
        for (let i = 8; i < size - 8; i++) {
            setFunc(6, i, i % 2 === 0);
            setFunc(i, 6, i % 2 === 0);
        }

        // Alignment patterns
        const align = VERSION_M[version].align;
        for (let i = 0; i < align.length; i++) {
            for (let j = 0; j < align.length; j++) {
                const ar = align[i];
                const ac = align[j];
                if (isFunc[ar][ac]) continue;
                for (let dr = -2; dr <= 2; dr++) {
                    for (let dc = -2; dc <= 2; dc++) {
                        const dist = Math.max(Math.abs(dr), Math.abs(dc));
                        setFunc(ar + dr, ac + dc, dist === 0 || dist === 2);
                    }
                }
            }
        }

        // Reserve format info areas + dark module
        for (let i = 0; i <= 8; i++) {
            if (i !== 6) {
                setFunc(8, i, false);
                setFunc(i, 8, false);
            }
        }
        for (let i = size - 8; i < size; i++) {
            setFunc(8, i, false);
            setFunc(i, 8, false);
        }
        setFunc(size - 8, 8, true);

        // Version info (version >= 7)
        if (version >= 7) {
            const vBits = bchVersionBits(version);
            for (let i = 0; i < 18; i++) {
                const bit = ((vBits >>> i) & 1) === 1;
                const a = Math.floor(i / 3);
                const b = size - 11 + (i % 3);
                setFunc(a, b, bit);
                setFunc(b, a, bit);
            }
        }

        // Place data bits in zig-zag
        let bitIdx = 0;
        const totalBits = allCodewords.length * 8;
        let upward = true;
        for (let right = size - 1; right >= 1; right -= 2) {
            if (right === 6) right = 5;
            for (let step = 0; step < size; step++) {
                const r = upward ? size - 1 - step : step;
                for (let dx = 0; dx < 2; dx++) {
                    const c = right - dx;
                    if (!isFunc[r][c]) {
                        let dark = 0;
                        if (bitIdx < totalBits) {
                            dark = (allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
                            bitIdx++;
                        }
                        grid[r][c] = dark;
                    }
                }
            }
            upward = !upward;
        }

        const maskFns = [
            (r, c) => (r + c) % 2 === 0,
            (r, _c) => r % 2 === 0,
            (_r, c) => c % 3 === 0,
            (r, c) => (r + c) % 3 === 0,
            (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
            (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
            (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
            (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
        ];

        const applyFormat = (m, maskIdx) => {
            const bits = bchFormatBits(maskIdx);
            // Top-left around finder: bit 14 (MSB) at (8,0) down to bit 0 (LSB) at (0,8)
            for (let i = 0; i <= 5; i++) m[8][i] = (bits >>> (14 - i)) & 1;
            m[8][7] = (bits >>> 8) & 1;
            m[8][8] = (bits >>> 7) & 1;
            m[7][8] = (bits >>> 6) & 1;
            for (let i = 0; i <= 5; i++) m[5 - i][8] = (bits >>> (5 - i)) & 1;

            // Bottom-left vertical: bit 14 at (size-1,8) -> bit 8 at (size-7,8)
            for (let i = 0; i < 7; i++) m[size - 1 - i][8] = (bits >>> (14 - i)) & 1;
            // Top-right horizontal: bit 7 at (8,size-8) -> bit 0 at (8,size-1)
            for (let i = 0; i < 8; i++) m[8][size - 8 + i] = (bits >>> (7 - i)) & 1;
            m[size - 8][8] = 1;
        };

        const scorePenalty = (m) => {
            let penalty = 0;
            // Rule 1: adjacent modules in row/col
            for (let r = 0; r < size; r++) {
                let runColor = m[r][0];
                let runLen = 1;
                for (let c = 1; c < size; c++) {
                    if (m[r][c] === runColor) {
                        runLen++;
                        if (runLen === 5) penalty += 3;
                        else if (runLen > 5) penalty += 1;
                    } else {
                        runColor = m[r][c];
                        runLen = 1;
                    }
                }
            }
            for (let c = 0; c < size; c++) {
                let runColor = m[0][c];
                let runLen = 1;
                for (let r = 1; r < size; r++) {
                    if (m[r][c] === runColor) {
                        runLen++;
                        if (runLen === 5) penalty += 3;
                        else if (runLen > 5) penalty += 1;
                    } else {
                        runColor = m[r][c];
                        runLen = 1;
                    }
                }
            }
            // Rule 2: 2x2 blocks
            for (let r = 0; r < size - 1; r++) {
                for (let c = 0; c < size - 1; c++) {
                    const v = m[r][c];
                    if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) {
                        penalty += 3;
                    }
                }
            }
            // Rule 4: dark/light balance
            let darkCount = 0;
            for (let r = 0; r < size; r++) {
                for (let c = 0; c < size; c++) darkCount += m[r][c];
            }
            const ratio = Math.abs(Math.floor((darkCount * 100) / (size * size)) - 50);
            penalty += Math.floor(ratio / 5) * 10;
            return penalty;
        };

        let bestMatrix = null;
        let bestScore = Infinity;

        for (let maskIdx = 0; maskIdx < 8; maskIdx++) {
            const candidate = grid.map(row => new Uint8Array(row));
            const fn = maskFns[maskIdx];
            for (let r = 0; r < size; r++) {
                for (let c = 0; c < size; c++) {
                    if (!isFunc[r][c] && fn(r, c)) {
                        candidate[r][c] ^= 1;
                    }
                }
            }
            applyFormat(candidate, maskIdx);
            const score = scorePenalty(candidate);
            if (score < bestScore) {
                bestScore = score;
                bestMatrix = candidate;
            }
        }

        return bestMatrix;
    };

    const encodeMatrix = (text) => {
        const bytes = new TextEncoder().encode(String(text));
        if (bytes.length === 0 || bytes.length > MAX_QR_BYTES) {
            return null;
        }
        const version = selectVersion(bytes.length);
        if (version < 0) return null;
        const dataCodewords = encodeDataCodewords(bytes, version);
        const allCodewords = interleaveBlocks(dataCodewords, version);
        return buildMatrix(version, allCodewords);
    };

    const createSvgElement = (text) => {
        const matrix = encodeMatrix(text);
        if (!matrix) return null;

        const size = matrix.length;
        const quiet = 4;
        const total = size + quiet * 2;
        const svgNS = 'http://www.w3.org/2000/svg';

        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('viewBox', `0 0 ${total} ${total}`);
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', 'QR Code');
        svg.setAttribute('class', 'w-56 h-56 mx-auto rounded-xl bg-white p-2 shadow-sm');

        const bg = document.createElementNS(svgNS, 'rect');
        bg.setAttribute('width', String(total));
        bg.setAttribute('height', String(total));
        bg.setAttribute('fill', '#ffffff');
        svg.appendChild(bg);

        let d = '';
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                if (matrix[r][c]) {
                    d += `M${c + quiet},${r + quiet}h1v1h-1z`;
                }
            }
        }
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', '#111827');
        svg.appendChild(path);

        return svg;
    };

    window.NovaPassQR = {
        MAX_QR_BYTES,
        encodeMatrix,
        createSvgElement,
    };
})();
