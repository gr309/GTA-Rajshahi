import * as THREE from 'three';

/**
 * Fictional Bangladeshi local shop catalog (16 variants mapped to a 4x4 texture atlas).
 * Uses valid Bengali Unicode strings and clearly fictional names.
 */
export const SHOP_CATALOG = [
  { bn: 'পদ্মা টি স্টল', en: 'PADMA TEA STALL', bg: '#165b33', fg: '#fff5d6', awning: '#c94c38', type: 'tea' },
  { bn: 'বরেন্দ্র ফার্মেসি', en: 'BARENDRA PHARMACY', bg: '#0f6e4b', fg: '#ffffff', awning: '#218762', type: 'pharmacy' },
  { bn: 'রাজশাহী বুক হাউস', en: 'RAJSHAHI BOOK HOUSE', bg: '#1c3d6e', fg: '#ffffff', awning: '#2d5f9e', type: 'book' },
  { bn: 'আম বাগান স্টোর', en: 'MANGO GROVE GROCERY', bg: '#b35812', fg: '#fff9e6', awning: '#d97a26', type: 'grocery' },
  { bn: 'মহানগর বেকারি', en: 'MOHANAGAR BAKERY', bg: '#7a231c', fg: '#ffe9c7', awning: '#b54033', type: 'bakery' },
  { bn: 'পদ্মা ইলেকট্রনিক্স', en: 'PADMA ELECTRONICS', bg: '#1e2e47', fg: '#f8d35c', awning: '#365078', type: 'electronics' },
  { bn: 'বরেন্দ্র বস্ত্রালয়', en: 'VARENDRA CLOTH STORE', bg: '#443063', fg: '#f7ecff', awning: '#63468a', type: 'clothing' },
  { bn: 'জনতা মুদি দোকান', en: 'JANATA GROCERY', bg: '#265c3b', fg: '#ffffff', awning: '#c95b36', type: 'grocery' },
  { bn: 'শাপলা হোটেল', en: 'SHAPLA RESTAURANT', bg: '#8c2d19', fg: '#fff0d4', awning: '#b8482c', type: 'restaurant' },
  { bn: 'উত্তরা মেডিকেল', en: 'UTTARA PHARMACY', bg: '#0b5c63', fg: '#ffffff', awning: '#1e808a', type: 'pharmacy' },
  { bn: 'সিল্ক সিটি ফ্যাশন', en: 'SILK CITY FASHION', bg: '#692248', fg: '#ffe6f3', awning: '#963769', type: 'clothing' },
  { bn: 'সবুজ মিষ্টান্ন', en: 'SABUJ SWEETS & TEA', bg: '#99540f', fg: '#fff8db', awning: '#c4721f', type: 'restaurant' },
  { bn: 'রেশম টেলিকম', en: 'RESHOM TELECOM', bg: '#184075', fg: '#e6f2ff', awning: '#2c5c9c', type: 'electronics' },
  { bn: 'সোনার বাংলা স্টোর', en: 'SONAR BANGLA STORE', bg: '#195e36', fg: '#fff7d1', awning: '#29804d', type: 'grocery' },
  { bn: 'নবীন চা ঘর', en: 'NABIN TEA HOUSE', bg: '#5c341d', fg: '#ffecd1', awning: '#874f2f', type: 'tea' },
  { bn: 'মেট্রো লাইব্রেরি', en: 'METRO STATIONERY', bg: '#2b3e50', fg: '#ffffff', awning: '#44607a', type: 'book' },
];

/**
 * Generates a shared 4x4 texture atlas of 16 Bengali/English shop signboards
 * and corrugated shutter textures for single-draw-call instanced/merged rendering.
 */
export class ShopfrontAtlas {
  /**
   * @param {import('../../core/AssetManager.js').AssetManager} assets
   */
  static getSignAtlasMaterial(assets) {
    return assets.getMaterial('geo-shop-sign-atlas-mat', () => {
      const tex = assets.getCanvasTexture(
        'geo-shop-sign-atlas',
        (ctx, canvas) => {
          const cols = 4;
          const rows = 4;
          const cellW = canvas.width / cols;
          const cellH = canvas.height / rows;

          SHOP_CATALOG.forEach((shop, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const x = col * cellW;
            const y = row * cellH;

            ctx.fillStyle = shop.bg;
            ctx.fillRect(x, y, cellW, cellH);

            ctx.strokeStyle = shop.fg;
            ctx.lineWidth = 4;
            ctx.strokeRect(x + 6, y + 6, cellW - 12, cellH - 12);

            ctx.fillStyle = shop.fg;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = 'bold 28px "Noto Sans Bengali", "Noto Sans Bengali UI", sans-serif';
            ctx.fillText(shop.bn, x + cellW * 0.5, y + cellH * 0.38);

            ctx.font = 'bold 16px "Inter", "Segoe UI", sans-serif';
            ctx.fillText(shop.en, x + cellW * 0.5, y + cellH * 0.74);
          });
        },
        { width: 1024, height: 512 }
      );

      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.48,
        metalness: 0.04,
      });
    });
  }

  /**
   * Compute UV rect [u0, v0, u1, v1] for shop index (0..15) in the 4x4 atlas.
   * Canvas Y=0 is top, Three.js UV V=1 is top.
   * @param {number} shopIndex
   * @returns {{ u0: number, v0: number, u1: number, v1: number }}
   */
  static getUvRect(shopIndex) {
    const idx = ((shopIndex % SHOP_CATALOG.length) + SHOP_CATALOG.length) % SHOP_CATALOG.length;
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const du = 0.25;
    const dv = 0.25;
    const u0 = col * du + 0.004;
    const u1 = (col + 1) * du - 0.004;
    const v1 = 1 - row * dv - 0.006;
    const v0 = 1 - (row + 1) * dv + 0.006;
    return { u0, v0, u1, v1 };
  }

  /**
   * Shared corrugated rolling shutter material.
   * @param {import('../../core/AssetManager.js').AssetManager} assets
   */
  static getShutterMaterial(assets) {
    return assets.getMaterial('geo-shop-shutter-mat', () => {
      const tex = assets.getCanvasTexture(
        'shop-shutter',
        (ctx, canvas) => {
          ctx.fillStyle = '#5e7082';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          for (let y = 0; y < canvas.height; y += 8) {
            ctx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.22)';
            ctx.fillRect(0, y, canvas.width, 4);
          }
        },
        { width: 128, height: 128, repeatX: 2, repeatY: 1 }
      );
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.62,
        metalness: 0.35,
      });
    });
  }
}
