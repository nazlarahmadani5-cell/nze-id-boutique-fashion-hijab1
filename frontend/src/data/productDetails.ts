import type { Product, ProductCategory } from '../types.ts';

export interface ProductColorOption {
  name: string;
  hex: string;
}

export interface ProductSizeSpec {
  label: string;
  value: string;
}

export interface ProductReview {
  id: number;
  reviewer: string;
  location: string;
  rating: number;
  date: string;
  comment: string;
}

export interface RichProductDetail {
  description: string;
  material: string;
  careNote: string;
  sizeChart: ProductSizeSpec[];
  colors: ProductColorOption[];
  rating: number;
  reviewCount: number;
  reviews: ProductReview[];
}

export const DEFAULT_COLOR_OPTIONS: ProductColorOption[] = [
  { name: 'Hitam', hex: '#1C1917' },
  { name: 'Cream', hex: '#EDE4D3' },
  { name: 'Sage Green', hex: '#8F9E8B' },
  { name: 'Dusty Pink', hex: '#D8A3A6' },
];

const PRODUCT_DETAILS_BY_ID: Record<number, Partial<RichProductDetail>> = {
  1: {
    description:
      'Pashmina Ceruty Babydoll Premium bertekstur pasir halus yang jatuh anggun, adem dipakai seharian di cuaca tropis Bangka, dan tidak menerawang saat dilipat dua layer.',
    material: 'Ceruty Babydoll Import Grade A (180 × 75 cm)',
    sizeChart: [
      { label: 'Panjang', value: '180 cm' },
      { label: 'Lebar', value: '75 cm' },
      { label: 'Finishing', value: 'Jahit tepi butik rapi' },
    ],
    rating: 4.9,
    reviewCount: 42,
    reviews: [
      {
        id: 101,
        reviewer: 'Aulia Putri',
        location: 'Pangkalpinang',
        rating: 5,
        date: '14 Nov 2026',
        comment: 'Bahan bagus banget sesuai ulasan, jatuhnya rapi dan pengiriman cepat!',
      },
      {
        id: 102,
        reviewer: 'Rizka Amalia',
        location: 'Balunijuk UBB',
        rating: 5,
        date: '11 Nov 2026',
        comment: 'Warna Cream-nya kalem banget, gampang dibentuk tanpa jarum banyak.',
      },
    ],
  },
  2: {
    description:
      'Blouse wanita dengan potongan kerah manis dan lengan balon lembut, cocok dipadukan dengan kulot linen maupun rok plisket untuk tampilan kampus dan kerja.',
    material: 'Katun Poplin Combed Halus & Adem',
    sizeChart: [
      { label: 'Lingkar Dada (All Size)', value: '106 cm' },
      { label: 'Panjang Baju', value: '65 cm' },
      { label: 'Panjang Lengan', value: '56 cm' },
    ],
    rating: 4.8,
    reviewCount: 28,
    reviews: [
      {
        id: 201,
        reviewer: 'Nadia Safitri',
        location: 'Sungailiat',
        rating: 5,
        date: '15 Nov 2026',
        comment: 'Potongannya rapi dan tidak gerah dipakai ke kantor seharian.',
      },
      {
        id: 202,
        reviewer: 'Fitri Handayani',
        location: 'Pangkalpinang',
        rating: 5,
        date: '09 Nov 2026',
        comment: 'Jahitan halus dan warna Sage Green-nya cantik sekali.',
      },
    ],
  },
  3: {
    description:
      'Celana kulot berpotongan high-waist lebar dengan karet pinggang elastis di bagian belakang dan saku kanan-kiri fungsional untuk siluet kaki jenjang dan nyaman.',
    material: 'Linen Rami Premium Wash (Tidak Kaku)',
    sizeChart: [
      { label: 'Lingkar Pinggang', value: '66 – 98 cm (karet belakang)' },
      { label: 'Lingkar Paha', value: '68 cm' },
      { label: 'Panjang Celana', value: '98 cm' },
    ],
    rating: 4.9,
    reviewCount: 35,
    reviews: [
      {
        id: 301,
        reviewer: 'Dinda Maharani',
        location: 'Gerunggang',
        rating: 5,
        date: '13 Nov 2026',
        comment: 'Kulotnya super nyaman, panjangnya pas untuk tinggi 160 cm ke atas.',
      },
    ],
  },
  4: {
    description:
      'Hijab segiempat Bella Square berbahan polycotton lembut yang langsung tegak di dahi, ringan, dan tidak licin untuk aktivitas kuliah maupun harian.',
    material: 'Polycotton Double Hycon Fine',
    sizeChart: [
      { label: 'Ukuran', value: '115 × 115 cm' },
      { label: 'Finishing', value: 'Neci padat rapi' },
    ],
    rating: 4.9,
    reviewCount: 64,
    reviews: [
      {
        id: 401,
        reviewer: 'Nadjwa Nurfaiza',
        location: 'Kampus UBB',
        rating: 5,
        date: '16 Nov 2026',
        comment: 'Langganan beli di NZE ID, tegak di dahi dan harga sangat ramah mahasiswa.',
      },
    ],
  },
  5: {
    description:
      'Bergo instan harian dengan tali belakang fleksibel yang pas membingkai wajah tanpa terasa sesak, praktis untuk dipakai di rumah hingga keluar sebentar.',
    material: 'Diamond Crepe Stretch Premium',
    sizeChart: [
      { label: 'Panjang Depan', value: '72 cm' },
      { label: 'Panjang Belakang', value: '82 cm' },
      { label: 'Lingkar Wajah', value: '54 cm (tali adjust)' },
    ],
    rating: 4.8,
    reviewCount: 31,
  },
  6: {
    description:
      'Pashmina bertekstur crinkle sutra dengan kilau lembut elegan yang tidak perlu disetrika, menghadirkan kesan mewah instan untuk acara formal maupun Lebaran.',
    material: 'Cradenza Silk Crinkle Import',
    sizeChart: [
      { label: 'Panjang', value: '180 cm' },
      { label: 'Lebar', value: '75 cm' },
    ],
    rating: 4.9,
    reviewCount: 24,
  },
  7: {
    description:
      'Kemeja oversize berbahan linen natural dengan bukaan kancing penuh, saku dada, dan manset lipat yang santai namun tetap rapi dipakai ke kampus atau kafe.',
    material: 'Natural Linen Cotton Blend',
    sizeChart: [
      { label: 'Lingkar Dada', value: '116 cm' },
      { label: 'Panjang Depan / Belakang', value: '68 / 73 cm' },
      { label: 'Panjang Lengan', value: '55 cm' },
    ],
    rating: 4.8,
    reviewCount: 22,
  },
  8: {
    description:
      'Tunik panjang santun berbahan rayon twill premium yang dingin di kulit, jatuh lembut, serta busui-friendly dengan kancing depan tersembunyi.',
    material: 'Rayon Twill Viscose Premium',
    sizeChart: [
      { label: 'Lingkar Dada', value: '110 cm' },
      { label: 'Panjang Baju', value: '95 cm' },
      { label: 'Lingkar Ketiak', value: '50 cm' },
    ],
    rating: 4.9,
    reviewCount: 29,
  },
  9: {
    description:
      'Celana jeans potongan longgar high-waist warna light-wash klasik yang tidak membentuk lekuk tubuh, nyaman dipadukan dengan tunik maupun blouse.',
    material: 'Denim 12 oz Non-Stretch Lembut',
    sizeChart: [
      { label: 'Lingkar Pinggang (M / L)', value: '72 cm / 78 cm' },
      { label: 'Lingkar Paha', value: '62 cm / 66 cm' },
      { label: 'Panjang Celana', value: '100 cm' },
    ],
    rating: 4.8,
    reviewCount: 19,
  },
  10: {
    description:
      'Rok plisket lipit tajam dan konsisten yang tidak mudah kusut meski dicuci, dilengkapi pinggang full karet melar nyaman untuk berbagai ukuran tubuh.',
    material: 'Hyget Super Tebal & Jatuh',
    sizeChart: [
      { label: 'Lingkar Pinggang', value: '62 – 105 cm' },
      { label: 'Panjang Rok', value: '92 cm' },
      { label: 'Lebar Bawah', value: '240 cm' },
    ],
    rating: 4.9,
    reviewCount: 47,
  },
  11: {
    description:
      'Rok A-line berbahan silk satin mengilap lembut dengan resleting samping tersembunyi dan karet belakang, memberi siluet anggun untuk acara semi-formal.',
    material: 'Armani Silk Satin Tebal (Berfuring)',
    sizeChart: [
      { label: 'Lingkar Pinggang', value: '66 – 90 cm' },
      { label: 'Panjang Rok', value: '94 cm' },
    ],
    rating: 4.9,
    reviewCount: 21,
  },
  12: {
    description:
      'Cardigan rajut motif cable klasik dengan benang akrilik lembut yang hangat namun ringan, cocok sebagai outer kasual di ruangan ber-AC maupun perjalanan.',
    material: 'Rajut 7 Gauge Soft Acrylic Wool',
    sizeChart: [
      { label: 'Lingkar Dada', value: '112 cm' },
      { label: 'Panjang Outer', value: '62 cm' },
      { label: 'Panjang Lengan', value: '54 cm' },
    ],
    rating: 4.8,
    reviewCount: 26,
  },
  13: {
    description:
      'Blazer kasual bergaya Korea dengan potongan bahu rapi, kerah lapel modern, serta furing dalam halus yang mudah dipadupadankan untuk presentasi dan kerja.',
    material: 'Semi-Wool Blend Premium + Furing',
    sizeChart: [
      { label: 'Lingkar Dada', value: '104 cm' },
      { label: 'Lebar Bahu', value: '41 cm' },
      { label: 'Panjang Blazer', value: '70 cm' },
    ],
    rating: 4.9,
    reviewCount: 17,
  },
  14: {
    description:
      'Ciput rajut dua warna yang lentur mengikuti bentuk kepala tanpa menekan telinga sehingga bebas pusing meski berhijab seharian.',
    material: 'Benang Rajut Katun Elastis Breathable',
    sizeChart: [
      { label: 'Ukuran', value: 'All Size (Stretchable)' },
      { label: 'Panjang', value: '25 cm' },
    ],
    rating: 4.9,
    reviewCount: 73,
  },
  15: {
    description:
      'Scrunchie satin ukuran jumbo yang memberi volume cepol hijab seimbang dan natural tanpa menarik atau merusak helai rambut.',
    material: 'Silk Satin Glossy + Karet Kuat',
    sizeChart: [
      { label: 'Diameter', value: '16 cm (Jumbo)' },
      { label: 'Isi', value: '1 pcs' },
    ],
    rating: 5.0,
    reviewCount: 55,
  },
};

const CATEGORY_DEFAULTS: Record<ProductCategory, RichProductDetail> = {
  HIJAB: {
    description:
      'Koleksi hijab pilihan butik NZE ID berbahan ringan, sejuk, dan mudah dibentuk untuk pemakaian harian maupun acara spesial.',
    material: 'Bahan Premium Pilihan Butik NZE ID',
    careNote: 'Cuci lembut dengan tangan, hindari pemutih, setrika suhu rendah.',
    sizeChart: [
      { label: 'Ukuran Standar', value: '180 × 75 cm / 115 × 115 cm' },
      { label: 'Finishing', value: 'Jahit tepi rapi' },
    ],
    colors: DEFAULT_COLOR_OPTIONS,
    rating: 4.9,
    reviewCount: 24,
    reviews: [
      {
        id: 1,
        reviewer: 'Salsabila',
        location: 'Pangkalpinang',
        rating: 5,
        date: '15 Nov 2026',
        comment: 'Bahan bagus banget sesuai ulasan, pengiriman cepat!',
      },
      {
        id: 2,
        reviewer: 'Nadia R.',
        location: 'Sungailiat',
        rating: 5,
        date: '12 Nov 2026',
        comment: 'Adem dipakai seharian dan warnanya sangat manis.',
      },
    ],
  },
  BAJU: {
    description:
      'Atasan modest wear dengan potongan longgar modern, bahan sejuk menyerap keringat, dan jahitan kualitas butik.',
    material: 'Katun / Rayon Premium',
    careNote: 'Cuci terbalik dengan air dingin, jemur di tempat teduh.',
    sizeChart: [
      { label: 'Lingkar Dada', value: '106 – 112 cm' },
      { label: 'Panjang Baju', value: '68 – 90 cm' },
    ],
    colors: DEFAULT_COLOR_OPTIONS,
    rating: 4.8,
    reviewCount: 18,
    reviews: [
      {
        id: 3,
        reviewer: 'Maya Kartika',
        location: 'Balunijuk',
        rating: 5,
        date: '14 Nov 2026',
        comment: 'Bahan bagus banget sesuai ulasan, pengiriman cepat!',
      },
    ],
  },
  CELANA: {
    description:
      'Bawahan wanita berpotongan longgar high-waist yang nyaman bergerak sekaligus memberi siluet kaki jenjang.',
    material: 'Linen / Denim Pilihan',
    careNote: 'Cuci terpisah pada pencucian pertama, setrika suhu sedang.',
    sizeChart: [
      { label: 'Lingkar Pinggang', value: '68 – 96 cm' },
      { label: 'Panjang Celana', value: '98 – 100 cm' },
    ],
    colors: DEFAULT_COLOR_OPTIONS,
    rating: 4.9,
    reviewCount: 21,
    reviews: [
      {
        id: 4,
        reviewer: 'Dinda M.',
        location: 'Pangkalpinang',
        rating: 5,
        date: '13 Nov 2026',
        comment: 'Potongannya pas dan nyaman dipakai dari pagi sampai sore.',
      },
    ],
  },
  ROK: {
    description:
      'Rok modest panjang dengan jatuh kain anggun dan pinggang elastis nyaman untuk padu padan harian hingga pesta.',
    material: 'Satin / Hyget Premium',
    careNote: 'Gantung saat disimpan agar lipatan tetap rapi.',
    sizeChart: [
      { label: 'Lingkar Pinggang', value: '64 – 100 cm' },
      { label: 'Panjang Rok', value: '92 – 94 cm' },
    ],
    colors: DEFAULT_COLOR_OPTIONS,
    rating: 4.9,
    reviewCount: 26,
    reviews: [
      {
        id: 5,
        reviewer: 'Hana L.',
        location: 'Sungailiat',
        rating: 5,
        date: '14 Nov 2026',
        comment: 'Bahannya jatuh rapi dan tidak menerawang sama sekali.',
      },
    ],
  },
  OUTER: {
    description:
      'Outerwear stylish dengan potongan terstruktur namun santai, cocok melengkapi gaya hijab kasual maupun semi-formal.',
    material: 'Knit / Semi-Wool Blend',
    careNote: 'Cuci lembut atau dry clean untuk menjaga bentuk.',
    sizeChart: [
      { label: 'Lingkar Dada', value: '104 – 112 cm' },
      { label: 'Panjang Outer', value: '64 – 70 cm' },
    ],
    colors: DEFAULT_COLOR_OPTIONS,
    rating: 4.8,
    reviewCount: 16,
    reviews: [
      {
        id: 6,
        reviewer: 'Tiara W.',
        location: 'Pangkalpinang',
        rating: 5,
        date: '10 Nov 2026',
        comment: 'Cocok banget dipakai untuk kuliah atau kerja, bahannya berkualitas.',
      },
    ],
  },
  OTHER: {
    description:
      'Aksesori pelengkap hijab harian yang nyaman dipakai sepanjang hari dengan kualitas bahan premium.',
    material: 'Katun / Satin Halus',
    careNote: 'Cuci lembut dengan air dingin.',
    sizeChart: [{ label: 'Ukuran', value: 'All Size' }],
    colors: DEFAULT_COLOR_OPTIONS,
    rating: 4.9,
    reviewCount: 38,
    reviews: [
      {
        id: 7,
        reviewer: 'Putri A.',
        location: 'Balunijuk',
        rating: 5,
        date: '16 Nov 2026',
        comment: 'Nyaman dipakai seharian dan tidak bikin sakit kepala.',
      },
    ],
  },
};

export function getRichProductDetail(product: Product): RichProductDetail {
  const catDefault = CATEGORY_DEFAULTS[product.category] || CATEGORY_DEFAULTS.OTHER;
  const override = PRODUCT_DETAILS_BY_ID[product.product_id];
  if (!override) return catDefault;

  return {
    description: override.description ?? catDefault.description,
    material: override.material ?? catDefault.material,
    careNote: override.careNote ?? catDefault.careNote,
    sizeChart: override.sizeChart ?? catDefault.sizeChart,
    colors: override.colors ?? catDefault.colors,
    rating: override.rating ?? catDefault.rating,
    reviewCount: override.reviewCount ?? catDefault.reviewCount,
    reviews: override.reviews ?? catDefault.reviews,
  };
}
