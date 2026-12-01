export interface GridItem {
    x: number;
    y: number;
    active: boolean;
}

/**
 * Lưới băm không gian: chia thế giới thành các ô vuông, mỗi ô giữ danh sách vật thể bên trong.
 * Muốn tìm vật thể gần một điểm thì chỉ cần xem vài ô quanh điểm đó thay vì duyệt tất cả.
 *
 * - Không cấp phát bộ nhớ mới mỗi frame (dùng mảng có sẵn và danh sách liên kết trong Int32Array).
 * - Các ô được băm vào một số lượng bucket cố định. Hai ô khác nhau có thể trùng bucket, nên kết quả
 *   truy vấn có thể THỪA vật thể: người gọi luôn phải kiểm tra khoảng cách chính xác.
 * - Mỗi frame: clear(), insert() cho mọi vật thể, rồi query()/nearest() bao nhiêu lần tùy ý.
 */
export class SpatialGrid<T extends GridItem> {
    private readonly cellSize: number;
    private readonly mask: number;
    private readonly head: Int32Array;
    private readonly stamp: Uint32Array;
    private next: Int32Array;
    private items: T[] = [];
    private stampId = 0;
    private bestItem: T | null = null;
    private bestD2 = 0;

    constructor(cellSize: number = 64, bucketBits: number = 12, capacity: number = 1024) {
        this.cellSize = cellSize;
        const size = 1 << bucketBits;
        this.mask = size - 1;
        this.head = new Int32Array(size).fill(-1);
        this.stamp = new Uint32Array(size);
        this.next = new Int32Array(capacity);
    }

    get size(): number {
        return this.items.length;
    }

    clear(): void {
        this.head.fill(-1);
        this.items.length = 0;
    }

    insert(item: T): void {
        const idx = this.items.length;
        this.items.push(item);
        if (idx >= this.next.length) {
            const bigger = new Int32Array(this.next.length * 2);
            bigger.set(this.next);
            this.next = bigger;
        }
        const b = this.bucket(Math.floor(item.x / this.cellSize), Math.floor(item.y / this.cellSize));
        this.next[idx] = this.head[b];
        this.head[b] = idx;
    }

    /**
     * Điền vào `out` các vật thể đang hoạt động ở những ô chạm hình vuông bao quanh vòng tròn (x, y, radius).
     * Trả về số phần tử hợp lệ trong `out` (chỉ đọc out[0] đến out[n - 1]). Mỗi vật thể xuất hiện tối đa một lần.
     * Vẫn cần kiểm tra khoảng cách chính xác.
     */
    query(x: number, y: number, radius: number, out: T[]): number {
        const cs = this.cellSize;
        const x0 = Math.floor((x - radius) / cs);
        const x1 = Math.floor((x + radius) / cs);
        const y0 = Math.floor((y - radius) / cs);
        const y1 = Math.floor((y + radius) / cs);

        if (this.stampId >= 0xfffffffe) {
            this.stamp.fill(0);
            this.stampId = 0;
        }
        const id = ++this.stampId;

        let n = 0;
        for (let gx = x0; gx <= x1; gx++) {
            for (let gy = y0; gy <= y1; gy++) {
                const b = this.bucket(gx, gy);
                if (this.stamp[b] === id) continue; // bucket này đã duyệt trong truy vấn này (do hai ô trùng bucket)
                this.stamp[b] = id;
                for (let i = this.head[b]; i !== -1; i = this.next[i]) {
                    const it = this.items[i];
                    if (it.active) out[n++] = it;
                }
            }
        }
        return n;
    }

    /** Vật thể đang hoạt động gần (x, y) nhất trong phạm vi maxDist, hoặc null. Tìm theo từng vòng ô từ gần ra xa. */
    nearest(x: number, y: number, maxDist: number): T | null {
        const cs = this.cellSize;
        const cx = Math.floor(x / cs);
        const cy = Math.floor(y / cs);
        const maxRing = Math.ceil(maxDist / cs) + 1;

        this.bestItem = null;
        this.bestD2 = maxDist * maxDist;

        for (let ring = 0; ring <= maxRing; ring++) {
            // Mọi vật thể ở vòng ring cách ít nhất (ring - 1) * cellSize: nếu đã có kết quả tốt hơn thì dừng
            if (this.bestItem !== null && ring >= 1) {
                const m = (ring - 1) * cs;
                if (m * m >= this.bestD2) break;
            }
            if (ring === 0) {
                this.scanCell(cx, cy, x, y);
                continue;
            }
            for (let gx = cx - ring; gx <= cx + ring; gx++) {
                this.scanCell(gx, cy - ring, x, y);
                this.scanCell(gx, cy + ring, x, y);
            }
            for (let gy = cy - ring + 1; gy <= cy + ring - 1; gy++) {
                this.scanCell(cx - ring, gy, x, y);
                this.scanCell(cx + ring, gy, x, y);
            }
        }
        return this.bestItem;
    }

    private scanCell(gx: number, gy: number, x: number, y: number): void {
        const b = this.bucket(gx, gy);
        for (let i = this.head[b]; i !== -1; i = this.next[i]) {
            const it = this.items[i];
            if (!it.active) continue;
            const dx = it.x - x;
            const dy = it.y - y;
            const d2 = dx * dx + dy * dy;
            if (d2 < this.bestD2) {
                this.bestD2 = d2;
                this.bestItem = it;
            }
        }
    }

    private bucket(cx: number, cy: number): number {
        return ((cx * 73856093) ^ (cy * 19349663)) & this.mask;
    }
}