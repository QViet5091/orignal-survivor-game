/**
 * Đo thời gian chạy của từng phần trong mỗi frame, lấy trung bình trượt để số liệu ổn định.
 * Dùng: perf.begin('tên'); ...mã cần đo...; perf.end('tên');
 * Chi phí đo rất nhỏ nên để bật thường xuyên trong lúc phát triển.
 */
class PerfMonitor {
    private started = new Map<string, number>();
    private avg = new Map<string, number>();

    begin(name: string): void {
        this.started.set(name, performance.now());
    }

    end(name: string): void {
        const t0 = this.started.get(name);
        if (t0 === undefined) return;
        const dt = performance.now() - t0;
        const prev = this.avg.get(name);
        this.avg.set(name, prev === undefined ? dt : prev * 0.9 + dt * 0.1);
    }

    /** Thời gian trung bình (ms) của một mục, 0 nếu chưa đo. */
    ms(name: string): number {
        return this.avg.get(name) ?? 0;
    }

    /** Bộ nhớ JavaScript đang dùng (MB). Chỉ Chrome có; nơi khác trả về null. */
    heapMB(): number | null {
        const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        return mem ? mem.usedJSHeapSize / 1048576 : null;
    }
}

export const perf = new PerfMonitor();