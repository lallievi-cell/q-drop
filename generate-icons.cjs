const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const logoPath = path.join(__dirname, 'src', 'assets', 'logo-qdrop.webp');
const publicDir = path.join(__dirname, 'public');

const sizes = [192, 512];

async function generateIcons() {
    for (const size of sizes) {
        const bg = sharp({
            create: {
                width: size,
                height: size,
                channels: 4,
                background: { r: 2, g: 6, b: 23, alpha: 255 }
            }
        });

        const logoSize = Math.floor(size * 0.8);
        const logo = await sharp(logoPath)
            .resize(logoSize, logoSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .toBuffer();

        const offset = Math.floor((size - logoSize) / 2);

        await bg
            .composite([{ input: logo, top: offset, left: offset }])
            .png()
            .toFile(path.join(publicDir, `icon-${size}x${size}.png`));

        console.log(`Generated icon-${size}x${size}.png`);
    }

    // Maskable icon with extra padding
    const maskableSize = 512;
    const logoSizeMaskable = Math.floor(maskableSize * 0.6);
    const bgMaskable = sharp({
        create: {
            width: maskableSize,
            height: maskableSize,
            channels: 4,
            background: { r: 2, g: 6, b: 23, alpha: 255 }
        }
    });
    const logoMaskable = await sharp(logoPath)
        .resize(logoSizeMaskable, logoSizeMaskable, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .toBuffer();
    const offsetMaskable = Math.floor((maskableSize - logoSizeMaskable) / 2);

    await bgMaskable
        .composite([{ input: logoMaskable, top: offsetMaskable, left: offsetMaskable }])
        .png()
        .toFile(path.join(publicDir, 'icon-maskable-512x512.png'));

    console.log('Generated icon-maskable-512x512.png');
    console.log('Done!');
}

generateIcons().catch(console.error);
