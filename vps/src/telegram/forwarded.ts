import { AppError } from '../shared/errors.ts';
import { actualImageMime, imageExtensions, MAX_PRODUCT_IMAGE_BYTES } from '../shared/image-policy.ts';
import { productLink } from '../shared/links.ts';
import { formatPrice } from '../shared/model.ts';
import { productInput } from '../shared/validation.ts';
import type { MediaStorage, UploadSpec } from '../media/storage.ts';
import { Catalog } from '../worker/catalog.ts';
import { isAdmin } from '../worker/security.ts';
import type { Database, Env, Fetcher } from '../worker/types.ts';
import { TelegramTransport } from './bot.ts';
import { parseProductPost, type TelegramChannelPost } from './importer.ts';

interface Forward extends TelegramChannelPost {
    from?: { id?: number };
    forward_origin?: { type?: string; date?: number; chat?: { id?: number }; message_id?: number; sender_user?: { id?: number }; sender_user_name?: string; sender_chat?: { id?: number } };
    forward_date?: number;
    forward_from_chat?: { id?: number };
    forward_from_message_id?: number;
    forward_from?: { id?: number };
    forward_sender_name?: string;
    photo?: { file_id?: string; file_unique_id?: string; width?: number; height?: number }[];
}
interface Part {
    receipt_key: string; source_key: string; group_key: string; message_id: number;
    caption: string; file_id: string; photo_key: string; product_id: string | null; imported: number;
}

// One Node process owns this SQLite connection. Serialize import mutations across awaits;
// durable receipt/source records, not this lock, provide restart/re-delivery protection.
const locks = new WeakMap<Database, Promise<unknown>>();
export async function importForward(message: Forward, env: Env, media: MediaStorage, request: Fetcher, now: number) {
    if (message.chat?.type !== 'private' || !Number.isSafeInteger(message.from?.id) || !isAdmin(String(message.from?.id), env)
        || message.chat.id !== message.from?.id || (!message.forward_origin && !message.forward_date))
        return { imported: false, ignored: true };
    const previous = locks.get(env.DB) ?? Promise.resolve();
    const work = previous.catch(() => undefined).then(() => processForward(message, env, media, request, now));
    locks.set(env.DB, work);
    try { return await work; }
    finally { if (locks.get(env.DB) === work) locks.delete(env.DB); }
}

async function identity(value: string) {
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
    bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    const hex = [...bytes].map(x => x.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

async function processForward(m: Forward, env: Env, media: MediaStorage, request: Fetcher, now: number) {
    const photo = m.photo?.at(-1);
    if (!photo?.file_id || !Number.isSafeInteger(m.message_id) || m.message_id! < 1)
        return { imported: false, ignored: true };
    const db = env.DB, catalog = new Catalog(db, media, now), transport = new TelegramTransport(env.BOT_TOKEN!, request);
    const origin = m.forward_origin;
    const channel = origin?.type === 'channel' ? origin.chat?.id : m.forward_from_chat?.id;
    const originalMessage = origin?.type === 'channel' ? origin.message_id : m.forward_from_message_id;
    const photoKey = photo.file_unique_id ?? photo.file_id;
    const sourceKey = channel && originalMessage ? `channel:${channel}:${originalMessage}` :
        `origin:${JSON.stringify([origin?.type ?? 'legacy', origin?.date ?? m.forward_date,
            origin?.sender_user?.id ?? origin?.sender_chat?.id ?? m.forward_from?.id ?? origin?.sender_user_name ?? m.forward_sender_name ?? channel, photoKey])}`;
    const receiptKey = `${m.chat!.id}:${m.message_id}`;
    const groupKey = `${m.chat!.id}:${m.media_group_id ? `album:${m.media_group_id}` : `message:${m.message_id}`}`;
    await db.prepare('INSERT OR IGNORE INTO forwarded_posts(receipt_key,source_key,group_key,message_id,caption,file_id,photo_key) VALUES(?,?,?,?,?,?,?)')
        .bind(receiptKey, sourceKey, groupKey, m.message_id!, String(m.caption ?? m.text ?? ''), photo.file_id, photoKey).run();
    const parts = (await db.prepare('SELECT * FROM forwarded_posts WHERE group_key=? ORDER BY message_id').bind(groupKey).all<Part>()).results;
    const known = await db.prepare('SELECT p.product_id,p.imported FROM forwarded_posts p WHERE p.source_key IN (SELECT source_key FROM forwarded_posts WHERE group_key=?) AND p.imported=1 ORDER BY p.product_id DESC LIMIT 1')
        .bind(groupKey).first<{ product_id: string | null; imported: number }>();
    // A manually deleted import remains a tombstone: forwarding it again cannot recreate it.
    if (known && !known.product_id) return { imported: false, ignored: true };
    let productId = known?.product_id ?? parts.find(p => p.product_id)?.product_id;
    const caption = parts.find(p => parseProductPost({ caption: p.caption, photo: [{ file_id: p.file_id }] }).isProduct);
    if (!productId && !caption) return { imported: false, pending: true };
    if (!productId) {
        const parsed = parseProductPost({ caption: caption!.caption, photo: [{ file_id: caption!.file_id }] });
        productId = await identity(`forward:${caption!.source_key}`);
        // Validate before creating. The draft only becomes visible after its saved photos succeed.
        const input = productInput({ id: productId, slug: `tg-${productId}`, title: parsed.title,
            description: parsed.description, size: parsed.size, priceMinor: parsed.priceMinor,
            categoryId: null, sizeOptions: [], brand: '', condition: '', status: 'IN_STOCK',
            publication: 'DRAFT', sortOrder: 0 }, true);
        await catalog.create(input);
    }
    await db.prepare('UPDATE forwarded_posts SET product_id=?,imported=1 WHERE group_key=?').bind(productId, groupKey).run();
    for (const part of parts) {
        if (await db.prepare('SELECT asset_id FROM forwarded_photos WHERE product_id=? AND photo_key=?').bind(productId, part.photo_key).first()) continue;
        const count = await db.prepare('SELECT count(*) n FROM product_images WHERE product_id=?').bind(productId).first<{ n: number }>();
        if (Number(count?.n) >= 10) throw new AppError(400, 'IMAGE_LIMIT', 'Telegram album exceeds ten photos');
        const bytes = await transport.downloadFile(await transport.getFile(part.file_id));
        const mime = actualImageMime(bytes);
        if (!mime || !imageExtensions.has(mime) || bytes.length > MAX_PRODUCT_IMAGE_BYTES)
            throw new AppError(400, 'IMAGE_INVALID', 'Invalid Telegram image');
        const assetId = crypto.randomUUID();
        const spec: UploadSpec = { id: assetId, filePath: `/kirka/${productId}/${assetId}.${imageExtensions.get(mime)}`, mime, size: bytes.length, expiresAt: now + 600000 };
        const image = await media.upload(spec, bytes);
        try {
            await media.verify(image, spec);
            await db.batch([
                db.prepare('INSERT INTO assets(id,product_id,provider,provider_file_id,file_path,width,height,size,mime,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
                    .bind(assetId, productId, image.provider, image.providerFileId, image.filePath, image.width, image.height, image.size, image.mime, now),
                db.prepare('INSERT INTO product_images(product_id,asset_id,sort_order,alt) VALUES(?,?,?,?)').bind(productId, assetId, part.message_id, ''),
                db.prepare('INSERT INTO forwarded_photos(product_id,photo_key,asset_id) VALUES(?,?,?)').bind(productId, part.photo_key, assetId),
            ]);
        } catch (error) { await media.delete(image.providerFileId).catch(() => undefined); throw error; }
    }
    // Only the initial publication is automatic. Never change status or undo admin edits.
    await db.batch([
        db.prepare("UPDATE products SET publication='PUBLISHED' WHERE id=? AND publication='DRAFT' AND NOT EXISTS(SELECT 1 FROM forwarded_notifications WHERE product_id=?)").bind(productId, productId),
        db.prepare('INSERT OR IGNORE INTO forwarded_notifications(product_id) VALUES(?)').bind(productId),
    ]);
    const claimed = await db.prepare("UPDATE forwarded_notifications SET state='SENDING' WHERE product_id=? AND state='READY'").bind(productId).run();
    if (claimed.meta.changes) {
        const product = await catalog.detail(productId, true, true);
        try {
            const result = await transport.call('sendMessage', { chat_id: m.chat!.id,
                text: `✅ Товар добавлен\n\n${product.title}\nРазмер: ${product.size || '—'}\nЦена: ${formatPrice(product.priceMinor)}`,
                reply_markup: { inline_keyboard: [[{ text: 'Открыть товар', url: productLink(product, env.APP_URL, env.MAIN_MINI_APP === 'true' ? env.BOT_USERNAME : '') }]] } });
            if (!result.ok) {
                // Explicit rejection is safe to retry; ambiguous delivery keeps the claim.
                await db.prepare("UPDATE forwarded_notifications SET state='READY' WHERE product_id=?").bind(productId).run();
                throw new AppError(503, 'TELEGRAM_REJECTED', 'Import saved; confirmation needs retry');
            }
        } catch (error) {
            if (!(error instanceof AppError) || error.code !== 'TELEGRAM_AMBIGUOUS') throw error;
        }
    }
    return { imported: true, productId };
}
