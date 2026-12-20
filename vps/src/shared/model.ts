export type Availability = 'IN_STOCK' | 'SOLD';
export type Publication = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type View = 'available' | 'catalog';
export type Sort = 'manual' | 'newest' | 'price-asc' | 'price-desc';
export interface MediaAsset {
    id: string;
    provider: string;
    providerFileId: string;
    filePath: string;
    width: number;
    height: number;
    size: number;
    mime: string;
    alt: string;
    url: string;
    thumbnailUrl: string;
}
export interface Product {
    sellerUrl?: string;
    id: string;
    slug: string;
    title: string;
    description: string;
    priceMinor: number;
    categoryId: string | null;
    categoryTitle: string | null;
    size: string;
    sizeOptions: string[];
    brand: string;
    condition: string;
    status: Availability;
    publication: Publication;
    sortOrder: number;
    revision: number;
    createdAt: number;
    updatedAt: number;
    images: MediaAsset[];
}
export interface Category {
    id: string;
    title: string;
    sortOrder: number;
    revision: number;
}
export interface StoreSettings {
    storeTitle: string;
    description: string;
    channelUrl: string;
    reviewsUrl: string;
    managerUrl: string;
    purchaseTemplate: string;
    revision: number;
}
export interface StoreResponse {
    settings: StoreSettings;
    categories: Category[];
    botUsername: string;
}
export interface ProductList {
    products: Product[];
    nextCursor: string | null;
}
export interface ProductInput {
    id?: string;
    slug: string;
    title: string;
    description: string;
    priceMinor: number;
    categoryId: string | null;
    size: string;
    sizeOptions: string[];
    brand: string;
    condition: string;
    status: Availability;
    publication: Publication;
    sortOrder: number;
    revision: number;
    images?: {
        id: string;
        alt: string;
    }[];
}
export const defaultSettings: StoreSettings = {
    storeTitle: 'Паханы', description: '\u0412\u0438\u043d\u0442\u0430\u0436\u043d\u044b\u0435 \u0438 \u0440\u0435\u0434\u043a\u0438\u0435 \u0432\u0435\u0449\u0438',
    channelUrl: 'https://t.me/pahanywear', reviewsUrl: 'https://t.me/pahanyreviews', managerUrl: 'https://t.me/leonpivo',
    purchaseTemplate: '\u041f\u0440\u0438\u0432\u0435\u0442! \u0425\u043e\u0447\u0443 \u043a\u0443\u043f\u0438\u0442\u044c \u00ab{title}\u00bb\n\u0420\u0430\u0437\u043c\u0435\u0440: {size}\n\u0426\u0435\u043d\u0430: {price}\n\u0422\u043e\u0432\u0430\u0440: {url}', revision: 0,
};
export function formatPrice(minor: number) {
    return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100);
}
export function isPublic(p: Pick<Product, 'publication'>) { return p.publication === 'PUBLISHED'; }
export function isPurchasable(p: Pick<Product, 'publication' | 'status'>) { return isPublic(p) && p.status === 'IN_STOCK'; }
export function normalizeSearch(value: string) { return value.normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/\u0451/g, '\u0435'); }
